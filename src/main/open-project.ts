import type { IpcMain } from 'electron'
import { existsSync } from 'node:fs'
import { mkdir, mkdtemp, readdir, rename, rm, stat } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { AddressAnswer, CloneAnswer, ForgeId, ForgeRepo, ForgeRepos, NearFolder, OpenPlaces } from '../preload/api'
import { FORGE_NAME, FORGES, forgeApi } from './credentials/forge'
import type { SecretStore } from './credentials/store'
import { gitEnv, registerClone, validRepoName } from './forge/create'
import { t } from './lang'
import { netProblem } from './net-problem'
import { userHome } from './paths'
import { serveFiles } from './phone/files'
import { gitBroken, readRepos } from './repos'
import type { Runner } from './run'
import { serveTalk } from './talk'

const MAX = 100

/** W1543: beside the most projects, or a folder of its own for the first one. */
async function cloneFolder(): Promise<string> {
  const count = new Map<string, number>()
  for (const { path } of await readRepos()) count.set(dirname(path), (count.get(dirname(path)) ?? 0) + 1)
  const [most] = [...count].sort((a, b) => b[1] - a[1])
  return most?.[0] ?? join(userHome(), 'Projects')
}

/** W1543: the git folders beside the projects there are, the last touched first. */
async function near(): Promise<NearFolder[]> {
  const known = new Set((await readRepos()).map((r) => r.path))
  const found: { path: string; at: number }[] = []
  for (const parent of new Set([...known].map((p) => dirname(p))))
    for (const name of await readdir(parent).catch(() => [])) {
      const path = join(parent, name)
      // A worktree's `.git` is a file: its repo is another folder.
      const git = known.has(path) ? null : await stat(join(path, '.git')).catch(() => null)
      if (git?.isDirectory()) found.push({ path, at: git.mtimeMs })
    }
  return found.sort((a, b) => b.at - a.at).slice(0, MAX).map(({ path }) => ({ path, name: basename(path) }))
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** W1544: the latest ones there; the token rides only in the headers. */
export async function forgeRepos(store: SecretStore, forge: ForgeId, fetchImpl: typeof fetch = fetch): Promise<ForgeRepos> {
  const secret = await store.readSecret(forge)
  if (!secret?.['token']) return { unconnected: true }
  const { base, headers } = forgeApi(forge, secret['site'] ?? 'https://gitlab.com', secret['token'])
  const path = forge === 'github' ? `/user/repos?sort=pushed&per_page=${MAX}` : `/projects?membership=true&simple=true&order_by=last_activity_at&per_page=${MAX}`
  try {
    const res = await fetchImpl(new URL(base + path), { headers, redirect: 'error', signal: AbortSignal.timeout(20_000) })
    if (!res.ok) return netProblem(FORGE_NAME[forge], { status: res.status })
    const list = (await res.json()) as Record<string, unknown>[]
    return {
      repos: list.map((r): ForgeRepo =>
        forge === 'github'
          ? { name: str(r['full_name']), url: str(r['clone_url']), sshUrl: str(r['ssh_url']), at: str(r['pushed_at']) }
          : { name: str(r['path_with_namespace']), url: str(r['http_url_to_repo']), sshUrl: str(r['ssh_url_to_repo']), at: str(r['last_activity_at']) }
      )
    }
  } catch (err) {
    return netProblem(FORGE_NAME[forge], { error: err })
  }
}

interface Address {
  protocol: 'https' | 'ssh'
  /** As git takes it: `host:port` over HTTPS, `user@host:port` over SSH. */
  at: string
  host: string
  path: string
  /** As it was pasted: not every forge takes `.git`. */
  dot: '.git' | ''
  /** `git@host:path`: from the home there, not from the root as in a URL. */
  scp?: true
}

/** They end in the command the person pastes in a shell: nothing there but names. */
const PLACE = /^(\w[\w.-]*@)?[a-z0-9][\w.-]*(:\d+)?$/i
const NAMES = /^[\w.-]+(\/[\w.-]+)+$/

/** W1545: the repo an address names, whatever page of it was copied; null when it is none. */
export function addressOf(raw: string): Address | null {
  const text = raw.trim()
  const scp = /^([\w.-]+)@([\w.-]+):(?!\/)(.+)$/.exec(text)
  let a: Omit<Address, 'dot'>
  if (scp) a = { protocol: 'ssh', at: `${scp[1]}@${scp[2]}`, host: scp[2]!, path: scp[3]!, scp: true }
  else {
    const url = URL.canParse(text) ? new URL(text) : null
    if (!url?.hostname || url.password || !['https:', 'ssh:'].includes(url.protocol)) return null
    const ssh = url.protocol === 'ssh:'
    // A user in an HTTPS address is half a credential, and may be a token.
    if (!ssh && url.username) return null
    a = { protocol: ssh ? 'ssh' : 'https', at: ssh ? `${url.username || 'git'}@${url.host}` : url.host, host: url.hostname, path: url.pathname }
  }
  let path = a.path.replace(/^\/+|\/+$/g, '')
  if (a.host === 'github.com') path = path.split('/').slice(0, 2).join('/')
  path = path.split('/-/')[0]!
  const dot = path.endsWith('.git') ? '.git' : ''
  if (dot) path = path.slice(0, -4)
  if (!PLACE.test(a.at) || !NAMES.test(path) || path.split('/').some((s) => !validRepoName(s))) return null
  return { ...a, host: a.host.toLowerCase(), path, dot }
}

const written = (a: Address): string => (a.scp ? `${a.at}:` : `${a.protocol}://${a.at}/`) + a.path + a.dot

/** The other protocol of the same repo; a port is of one protocol only, so it is not carried over. */
const other = (a: Address): Address => (a.protocol === 'https' ? { ...a, protocol: 'ssh', at: `git@${a.host}` } : { ...a, protocol: 'https', at: a.host, scp: undefined })

const same = (a: Address, b: Address | null): boolean => b !== null && a.host === b.host && a.path.toLowerCase() === b.path.toLowerCase()

async function originOf(path: string, run: Runner): Promise<Address | null> {
  const r = await run('git', ['-C', path, 'config', '--get', 'remote.origin.url'])
  // Refused in what is pasted, a user is fine in what git already has.
  return addressOf(r.stdout.replace(/https:\/\/[^/@]*@/, 'https://'))
}

const byHand = (a: Address, dest: string): string => `git clone ${written(a)} '${dest.replace(/'/g, "'\\''")}'`

/** W1546, W1547: the one there is, or a new one from the first address that lets the person in. */
async function clone(a: Address, folder: string, run: Runner): Promise<CloneAnswer> {
  for (const r of await readRepos()) if (same(a, await originOf(r.path, run))) return { id: r.id }
  const dest = join(folder, basename(a.path))
  const command = byHand(a, dest)
  if (existsSync(dest)) {
    const top = await run('git', ['-C', dest, 'rev-parse', '--show-prefix'])
    if (gitBroken(top)) return { error: t('git does not work on this Mac.'), detail: top.stderr.trim(), command }
    if (top.stdout.trim() !== '' || !same(a, await originOf(dest, run))) return { error: t('The folder {detail} already exists and is not this repo: choose another place.', { detail: dest }), command }
  } else {
    await mkdir(folder, { recursive: true })
    // Hidden and with a name of its own: cut halfway, it is never taken for the repo.
    const half = await mkdtemp(join(folder, '.atril-clone-'))
    const env = gitEnv()
    // The key may be chosen there, and the variable would win over it.
    const ssh = (await run('git', ['config', '--get', 'core.sshCommand'])).stdout.trim()
    if (ssh) env['GIT_SSH_COMMAND'] = `${ssh} -o BatchMode=yes`
    const said: string[] = []
    let broken = false
    try {
      for (const url of [written(a), written(other(a))]) {
        // No timeout, which would leave half a repo: git ends by itself when nothing arrives.
        const r = await run('git', ['-c', 'http.lowSpeedLimit=1000', '-c', 'http.lowSpeedTime=60', 'clone', '--', url, join(half, 'repo')], { env })
        if (r.code === 0) {
          said.length = 0
          await rename(join(half, 'repo'), dest)
          break
        }
        broken = gitBroken(r)
        said.push(`${url}\n${r.stderr.trim().slice(-600)}`)
      }
    } finally {
      await rm(half, { recursive: true, force: true })
    }
    if (said.length) return { error: broken ? t('git does not work on this Mac.') : t('git could not clone {name}: check that you can reach it from this Mac.', { name: a.path }), detail: said.join('\n\n'), command }
  }
  const id = await registerClone(dest, run)
  return id === null ? { error: t('Cloned into {detail}, but it could not be added to Atril.', { detail: dest }), command } : { id }
}

export function serveOpenProject(ipc: Pick<IpcMain, 'handle'>, { run, store, picked }: { run: Runner; store: SecretStore; picked: (folder: string) => boolean }): void {
  serveTalk(ipc, run)
  serveFiles(ipc, run)
  // ponytail: never emptied, a few lines per clone until Atril closes; what has ended is not waited for.
  const going: { a: Address; dest: string; answer: Promise<CloneAnswer> }[] = []
  const offered = new Set<string>()
  const offer = async (): Promise<string> => {
    const folder = await cloneFolder()
    offered.add(folder)
    return folder
  }
  ipc.handle('atril:open:places', async (): Promise<OpenPlaces> => ({ near: await near(), folder: await offer() }))
  ipc.handle('atril:open:repos', (_e, forge: unknown) => {
    const known = FORGES.find((f) => f === forge)
    return known ? forgeRepos(store, known) : { unconnected: true }
  })
  const refused = (): { error: string } => ({ error: t('That is not the address of a repo: it looks like https://github.com/acme/shop, with no user or password.') })
  ipc.handle('atril:open:address', (_e, address: unknown): AddressAnswer => {
    const a = typeof address === 'string' ? addressOf(address) : null
    return a ? { name: a.path } : refused()
  })
  ipc.handle('atril:open:clone', async (_e, address: unknown, folder: unknown): Promise<CloneAnswer> => {
    const a = typeof address === 'string' ? addressOf(address) : null
    if (!a) return refused()
    // None: sent before the window was told where it goes.
    const into = folder ?? (await offer())
    if (typeof into !== 'string' || !(picked(into) || offered.has(into))) return { error: t('Choose the folder where it goes.') }
    const dest = join(into, basename(a.path))
    // The same repo on its way goes first, and this one finds it there; another to the same folder too, and this one finds it taken.
    const before = going.filter((g) => same(a, g.a) || g.dest.toLowerCase() === dest.toLowerCase()).map((g) => g.answer)
    const answer = Promise.all(before)
      .then(() => clone(a, into, run))
      .catch((err: unknown): CloneAnswer => ({ error: t('I could not save {name} in {folder}.', { name: a.path, folder: into }), detail: err instanceof Error ? err.message : String(err), command: byHand(a, dest) }))
    going.push({ a, dest, answer })
    return answer
  })
}
