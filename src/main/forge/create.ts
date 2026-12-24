import type { IpcMain } from 'electron'
import { existsSync } from 'node:fs'
import { join } from 'node:path'
import process from 'node:process'
import type { CreateRepoRequest } from '../../preload/api'
import { FORGE_NAME, FORGES, forgeApi, type ForgeId } from '../credentials/forge'
import { netProblem } from '../net-problem'
import type { SecretStore } from '../credentials/store'
import { t } from '../lang'
import { registerRepo } from '../repos'
import type { Runner } from '../run'
import type { createForgeGuards } from './guards'

export interface CreateRequest {
  forge: ForgeId
  name: string
  description: string
  public: boolean
  /** S23 enforced in main too: public without this is refused. */
  confirmPublic?: boolean
}
export type Created = { url: string; sshUrl: string; path: string }

const NAME_RE = /^[A-Za-z0-9._-]{1,100}$/

/** W49: what both forges accept as a plain repo name; anything stranger is refused before a request. */
export const validRepoName = (name: string): boolean => NAME_RE.test(name) && name !== '.' && name !== '..'

/** The forge's own words for a refusal: GitHub nests them under errors[], GitLab under message. */
function reason(body: unknown, status: number, forge: string): string {
  const b = (body ?? {}) as { message?: unknown; errors?: { message?: unknown }[] }
  const nested = b.errors?.map((e) => e.message).find((m) => typeof m === 'string')
  const text =
    typeof nested === 'string'
      ? nested
      : typeof b.message === 'string'
        ? b.message
        : b.message && typeof b.message === 'object'
          ? Object.entries(b.message).map(([k, v]) => `${k} ${Array.isArray(v) ? v.join(', ') : String(v)}`).join('; ')
          : netProblem(forge, { status }).error
  return text.slice(0, 200)
}

/** W50: a personal repo with a README, private unless confirmed public. */
export async function createRepo(store: SecretStore, req: CreateRequest, fetchImpl: typeof fetch = fetch): Promise<Created | { error: string }> {
  const name = req.name
  if (!validRepoName(name)) return { error: t('Invalid repo name') }
  if (req.public && req.confirmPublic !== true) return { error: t('A public repo needs your confirmation.') }
  const forgeName = FORGE_NAME[req.forge]
  const secret = await store.readSecret(req.forge)
  if (!secret?.['token']) return { error: t('Connect {forge} in Settings before creating a repo.', { forge: forgeName }) }
  const { base, headers } = forgeApi(req.forge, secret['site'] ?? 'https://gitlab.com', secret['token'])
  const body =
    req.forge === 'github'
      ? { name, description: req.description, private: !req.public, auto_init: true }
      : { name, description: req.description, visibility: req.public ? 'public' : 'private', initialize_with_readme: true }
  try {
    const res = await fetchImpl(new URL(`${base}${req.forge === 'github' ? '/user/repos' : '/projects'}`), {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
      // A redirect would carry the token to another host.
      redirect: 'error',
      signal: AbortSignal.timeout(20_000)
    })
    const data = (await res.json().catch(() => ({}))) as Record<string, unknown>
    if (!res.ok) return { error: t('{forge} did not create the repo: {detail}', { forge: forgeName, detail: reason(data, res.status, forgeName) }) }
    const url = String(data['html_url'] ?? data['web_url'] ?? '')
    const sshUrl = String(data['ssh_url'] ?? data['ssh_url_to_repo'] ?? '')
    const path = String(data['name'] && req.forge === 'github' ? data['name'] : (data['path'] ?? name))
    return { url, sshUrl, path }
  } catch (err) {
    // W150: the cause in words; the code never reaches the sentence.
    return { error: netProblem(forgeName, { error: err }).error }
  }
}

/** Only what git and ssh need: no credential-like variable from the person's shell rides along. */
export function gitEnv(): NodeJS.ProcessEnv {
  const env: NodeJS.ProcessEnv = { GIT_TERMINAL_PROMPT: '0', GIT_SSH_COMMAND: 'ssh -o BatchMode=yes -o ConnectTimeout=20 -o ServerAliveInterval=15' }
  for (const k of ['PATH', 'HOME', 'USER', 'LANG', 'SSH_AUTH_SOCK', 'TMPDIR']) if (process.env[k]) env[k] = process.env[k]
  return env
}

/** The id a freshly cloned repo gets, with another when its name gives none or is taken; null when it cannot be added. */
export async function registerClone(dest: string, run: Runner): Promise<string | null> {
  let reg = await registerRepo(dest, run)
  if ('error' in reg && reg.error === 'invalid-id') reg = await registerRepo(dest, run, { id: 'repo' })
  // Another may take the name suggested before this one does.
  while ('suggested' in reg) reg = await registerRepo(dest, run, { id: reg.suggested })
  return 'error' in reg ? null : reg.repo.id
}

export type CloneResult = { registered: string } | { cloneError: string; cloneCommand: string }

/**
 * W51: clone the forge's SSH URL into <folder>/<path> and register it. No credential ever goes
 * into the command or its environment; BatchMode makes a missing key fail instead of prompting.
 */
export async function cloneAndRegister(created: Created, folder: string, run: Runner): Promise<CloneResult> {
  const dest = join(folder, created.path)
  const cloneCommand = `git clone ${created.sshUrl} ${dest}`
  if (existsSync(dest)) return { cloneError: t('The folder {detail} already exists: nothing was cloned.', { detail: dest }), cloneCommand }
  const r = await run('git', ['clone', '--', created.sshUrl, dest], { env: gitEnv() })
  if (r.code !== 0) {
    const detail = r.stderr.trim().split('\n').at(-1)?.slice(0, 160) ?? ''
    return { cloneError: t('Could not clone over SSH ({detail}). Do it by hand:', { detail }), cloneCommand }
  }
  const id = await registerClone(dest, run)
  if (id === null) return { cloneError: t('Cloned into {detail}, but it could not be added to Atril.', { detail: dest }), cloneCommand }
  return { registered: id }
}

export function serveCreate(ipc: Pick<IpcMain, 'handle'>, { run, store, guards }: { run: Runner; store: SecretStore; guards: Pick<ReturnType<typeof createForgeGuards>, 'created' | 'cloneFolder'> }): void {
  ipc.handle('atril:forge:create', async (_e, req: Partial<CreateRepoRequest> | null, clone?: unknown) => {
    const forge = FORGES.find((f) => f === req?.forge)
    if (!req || !forge || typeof req.name !== 'string') return { error: t('Invalid repo name') }
    const created = await createRepo(store, {
      forge,
      name: req.name,
      description: typeof req.description === 'string' ? req.description : '',
      public: req.public === true,
      confirmPublic: req.confirmPublic === true
    })
    if ('error' in created) return created
    guards.created(created.url)
    if (typeof clone !== 'string' || !guards.cloneFolder(clone)) return created
    return { ...created, ...(await cloneAndRegister(created, clone, run)) }
  })
}
