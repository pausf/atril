import { existsSync } from 'node:fs'
import { mkdir, rename, stat, writeFile } from 'node:fs/promises'
import { basename, isAbsolute, join, resolve } from 'node:path'
import type { AddRepoResult, Listed, Mode, PathProblem, RepoHealth, RepoResult, RepoView, StateProblem } from '../preload/api'
import { createBranches } from './forge/branches'
import { userHome } from './paths'
import type { Runner } from './run'
import { orProblem, readState as readStrict, statePath } from './state'
import { t } from './lang'

export interface Repo {
  id: string
  path: string
  override?: Mode
  /** W480: ignored files copied into each new worktree, relative to the repo's root. */
  carry?: string[]
}
export interface Detected {
  mode: Mode
  reason: string
}

const DEP_DIRS = new Set(['node_modules', 'vendor'])
// ponytail: 2 GB of node_modules + vendor is a guess, not a measurement. Wrong for a repo whose
// install is slow but small; the per-repo override covers it until a better signal exists.
const HEAVY_DEPS_KB = 2 * 1024 * 1024
const ID_RE = /^[a-z0-9-]+$/

const segments = (entry: string): string[] => entry.split('/').filter(Boolean)

interface State {
  repos: Repo[]
  /** "<PROJECT>|<first component or ''>", or one task's key → repo id (I42) */
  jiraRepos: Record<string, string>
}

// W148: a damaged file throws StateError; nothing below writes over it.
async function readState(): Promise<State> {
  const raw = await readStrict('repos')
  return { repos: raw.repos, jiraRepos: raw.jiraRepos ?? {} }
}

async function writeState(state: State): Promise<void> {
  await readState()
  const file = statePath('repos')
  await mkdir(join(file, '..'), { recursive: true })
  const { jiraRepos, repos } = state
  // Same as workspaces.json: a reader during the write must see the old file or the new one, never half.
  const temp = `${file}.${process.pid}.${Date.now()}.tmp`
  await writeFile(temp, JSON.stringify(Object.keys(jiraRepos).length ? { repos, jiraRepos } : { repos }, null, 2) + '\n')
  await rename(temp, file)
}

export const readRepos = async (): Promise<Repo[]> => (await readState()).repos
// Rewriting the repo list must never drop the Jira memory that lives in the same file.
const writeRepos = async (repos: Repo[]): Promise<void> => writeState({ ...(await readState()), repos })

export const rememberedRepos = async (): Promise<Record<string, string>> => (await readState()).jiraRepos

let last: Promise<unknown> = Promise.resolve()
/** Who changes the file reads it first: two at once, and the second would write over the first. */
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const mine = last.then(job, job)
  last = mine
  return mine
}
const changing = <T>(job: () => Promise<T>): Promise<T | StateProblem> => inTurn(() => orProblem(job))

export const rememberRepo = (key: string, repoId: string): Promise<void> =>
  inTurn(async () => {
    const state = await readState()
    await writeState({ ...state, jiraRepos: { ...state.jiraRepos, [key]: repoId } })
  })

export async function detectMode(path: string, run: Runner): Promise<Detected> {
  const r = await run('git', ['-C', path, 'ls-files', '--others', '--ignored', '--exclude-standard', '--directory'])
  const ignored = r.stdout.split('\n').filter(Boolean)

  // W2: an ignored file never decides the mode; the ignored list is read only to size dependency folders (W3).
  const depDirs = ignored.filter((e) => DEP_DIRS.has(segments(e).at(-1) ?? '')).map((e) => join(path, e))
  if (depDirs.length > 0) {
    const du = await run('du', ['-sk', ...depDirs])
    // du may exit non-zero on a vanished dir yet still print the rest
    const kb = du.stdout
      .split('\n')
      .filter(Boolean)
      .reduce((sum, line) => sum + (parseInt(line, 10) || 0), 0)
    if (kb > HEAVY_DEPS_KB) {
      return { mode: 'in-place', reason: t('node_modules and vendor weigh {gb} GB', { gb: (kb / 1024 / 1024).toFixed(1) }) }
    }
  }
  return { mode: 'worktree', reason: t('no signal: each workspace in its own worktree') }
}

export function effectiveMode(repo: Repo, detected: Detected): Detected {
  return repo.override ? { mode: repo.override, reason: t('chosen by you') } : detected
}

/** W154: a git that cannot run leaves `ok`; only git's own «not a git repository» says the folder is not one. */
export async function repoHealth(path: string, run: Runner): Promise<RepoHealth | { broken: string }> {
  if (!existsSync(path)) return 'missing'
  const r = await run('git', ['-C', path, 'rev-parse', '--git-dir'])
  if (r.code === 0) return 'ok'
  if (gitBroken(r)) return { broken: r.stderr.trim() }
  return r.stderr.includes('not a git repository') ? 'not-git' : 'ok'
}

/** W156: git missing (127) or only the Xcode stub answering. */
export const gitBroken = (r: { code: number; stderr: string }): boolean => r.code === 127 || r.stderr.includes('xcode-select')

async function view(repo: Repo, run: Runner): Promise<RepoView> {
  const h = await repoHealth(repo.path, run)
  const health = typeof h === 'string' ? h : 'ok'
  if (health !== 'ok') return { ...repo, mode: repo.override ?? 'worktree', reason: '', health }
  const eff = effectiveMode(repo, repo.override ? { mode: repo.override, reason: '' } : await detectMode(repo.path, run))
  const origin = await createBranches(run).origin(repo.path)
  return { ...repo, ...eff, health, ...(origin && { origin }) }
}

export const registerRepo = (path: string, run: Runner, opts: { id?: string } = {}): Promise<AddRepoResult> => changing(() => register(path, run, opts))

const badPath = (what: string, detail: string, fix: PathProblem['fix'] = 'pick'): PathProblem => ({ error: 'bad-path', what, detail, fix })

/** W440: `~` and `~/x` are the person's home; `~name` stays as typed and fails the absolute check. */
function expandPath(text: string): string {
  const s = text.trim()
  return s === '~' ? userHome() : s.startsWith('~/') ? join(userHome(), s.slice(2)) : s
}

/** W440–W443: the window sends text only; everything it means is decided here, before git writes anything. */
export async function addRepoByPath(raw: unknown, run: Runner): Promise<(AddRepoResult & { path: string }) | PathProblem> {
  if (typeof raw !== 'string' || raw.trim() === '' || raw.includes('\0')) return badPath(t('Type the path of a folder first.'), '')
  const text = raw.trim()
  const expanded = expandPath(text)
  if (!isAbsolute(expanded)) return badPath(t('{text} is not a full path: start it with / or ~/.', { text }), text)
  const path = resolve(expanded)
  const info = await stat(path).catch(() => null)
  if (!info) return badPath(t('There is no folder at {path}.', { path }), path)
  if (!info.isDirectory()) return badPath(t('{path} is a file, not a folder.', { path }), path)
  // ponytail: one more rev-parse than registerRepo needs, so the refusal carries git's own stderr; if a second caller wants it, move it into registerRepo.
  const top = await run('git', ['-C', path, 'rev-parse', '--show-toplevel'])
  if (top.code !== 0) {
    const detail = top.stderr.trim()
    if (gitBroken(top)) return badPath(t('git does not work on this Mac.'), detail, 'git')
    return top.stderr.includes('not a git repository')
      ? badPath(t('{path} is not a git repository.', { path }), detail)
      : badPath(t('git could not read {path}.', { path }), detail)
  }
  return { ...(await registerRepo(path, run)), path }
}

async function register(path: string, run: Runner, opts: { id?: string }): Promise<AddRepoResult> {
  const top = await run('git', ['-C', path, 'rev-parse', '--show-toplevel'])
  if (top.code !== 0) return { error: 'not-a-git-repo' }
  const toplevel = top.stdout.trim()

  const repos = await readRepos()
  const existing = repos.find((r) => r.path === toplevel)
  if (existing) return { repo: await view(existing, run) }

  if (opts.id !== undefined && !ID_RE.test(opts.id)) return { error: 'invalid-id' }
  const id = opts.id ?? basename(toplevel).toLowerCase().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '')
  if (!ID_RE.test(id)) return { error: 'invalid-id' }
  if (repos.some((r) => r.id === id)) {
    let n = 2
    while (repos.some((r) => r.id === `${id}-${n}`)) n++
    return { error: 'id-taken', suggested: `${id}-${n}` }
  }

  const repo: Repo = { id, path: toplevel }
  await writeRepos([...repos, repo])
  return { repo: await view(repo, run) }
}

export const setOverride = async (id: string, mode: Mode | null): Promise<StateProblem | undefined> =>
  changing(async () => {
    const repos = await readRepos()
    await writeRepos(
      repos.map((r) => {
        if (r.id !== id) return r
        // W481: every other field (the carry list) survives a change of mode.
        const next: Repo = { ...r }
        delete next.override
        return mode ? { ...next, override: mode } : next
      })
    )
    return undefined
  })

const MAX_CARRY = 20
/** W480: a plain relative path inside the repo; the reason in the window names the entry as given. */
const carryEntryOk = (f: unknown): f is string =>
  typeof f === 'string' && f.length >= 1 && f.length <= 300 && !f.includes('\0') && !f.startsWith('/') && !f.startsWith('~') &&
  f.split('/').every((seg) => seg !== '' && seg !== '.' && seg !== '..')

export const setCarry = (id: string, files: unknown): Promise<RepoResult> =>
  changing(async () => {
    if (!Array.isArray(files)) return { error: t('{entry} is not a file path inside the repo.', { entry: String(files) }) }
    if (files.length > MAX_CARRY) return { error: t('Up to 20 files.') }
    const bad = files.find((f) => !carryEntryOk(f))
    if (bad !== undefined) return { error: t('{entry} is not a file path inside the repo.', { entry: String(bad) }) }
    const repos = await readRepos()
    if (!repos.some((r) => r.id === id)) return { error: t('There is no repo “{id}”', { id }) }
    const carry = [...new Set(files as string[])]
    await writeRepos(
      repos.map((r) => {
        if (r.id !== id) return r
        const rest: Repo = { ...r }
        delete rest.carry
        return carry.length ? { ...rest, carry } : rest
      })
    )
    return { ok: true as const }
  })

export const BUILD_DIRS = new Set(['node_modules', 'vendor', 'dist', 'build', 'out', 'target', 'coverage', '.next', '.nuxt', '.svelte-kit', '.venv', 'venv', '__pycache__', '.cache', '.turbo', '.gradle', 'Pods', 'DerivedData'])

/** W482: names only, from git's index of ignored files; no file is opened. */
export async function suggestCarry(id: string, run: Runner): Promise<string[] | { error: string; detail: string }> {
  const repo = (await readRepos()).find((r) => r.id === id)
  if (!repo) return { error: t('There is no repo “{id}”', { id }), detail: '' }
  const r = await run('git', ['-C', repo.path, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'])
  if (r.code !== 0) return { error: t('git could not list the ignored files of {repo}.', { repo: id }), detail: r.stderr.trim() }
  return r.stdout
    .split('\0')
    .filter((e) => e !== '' && !e.endsWith('/'))
    .filter((e) => segments(e).at(-1) !== '.DS_Store' && !segments(e).some((s) => BUILD_DIRS.has(s)))
    .sort()
    .slice(0, MAX_CARRY)
}

/** W157: only the entry goes; the folder, its branches and the Jira memory stay. */
export const removeRepo = (id: string): Promise<RepoResult> =>
  changing(async () => {
    const works = (await readStrict('workspaces')).workspaces
    const state = await readState()
    if (!state.repos.some((r) => r.id === id)) return { error: t('There is no repo “{id}”', { id }) }
    if (works.some((w) => w.repoId === id)) return { error: t('{repo} has open works: close them first.', { repo: id }) }
    await writeState({ ...state, repos: state.repos.filter((r) => r.id !== id) })
    return { ok: true as const }
  })

/** W158: `pick` is main's folder dialog; null (cancelled) changes nothing. */
export async function relocateRepo(id: string, pick: () => Promise<string | null>, run: Runner): Promise<RepoResult | null> {
  const path = await pick()
  if (path === null) return null
  return changing(async () => {
    const top = await run('git', ['-C', path, 'rev-parse', '--show-toplevel'])
    if (top.code !== 0) return { error: t('That folder is not a git repository.') }
    const toplevel = top.stdout.trim()
    const state = await readState()
    if (!state.repos.some((r) => r.id === id)) return { error: t('There is no repo “{id}”', { id }) }
    const taken = state.repos.find((r) => r.path === toplevel && r.id !== id)
    if (taken) return { error: t('That folder is already the repo {id}.', { id: taken.id }) }
    await writeState({ ...state, repos: state.repos.map((r) => (r.id === id ? { ...r, path: toplevel } : r)) })
    return { ok: true as const }
  })
}

export async function listRepos(run: Runner): Promise<Listed<RepoView>> {
  const repos = await orProblem(readRepos)
  return Array.isArray(repos) ? Promise.all(repos.map((r) => view(r, run))) : { problem: repos }
}
