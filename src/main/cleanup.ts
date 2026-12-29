import { existsSync } from 'node:fs'
import { lstat, readdir, readlink } from 'node:fs/promises'
import { join, relative } from 'node:path'
import type { Kept, RemoveResult, WorkspaceView } from '../preload/api'
import { BUILD_DIRS, readRepos } from './repos'
import { reading, run as defaultRun, TooSlow, type Runner } from './run'
import { agentState } from './status'
import { defaultRef, listWorkspaces, lockWorks, removeWorkspace, changeRecords, without } from './workspaces'

const MAX = 20
const lines = (out: string): string[] => out.split('\n').filter((l) => l.trim() !== '')
const skipped = (path: string): boolean => {
  const parts = path.split('/').filter(Boolean)
  return parts.at(-1) === '.DS_Store' || parts.some((p) => BUILD_DIRS.has(p))
}

/** W1203: same bytes by `cmp`, never read into Atril (as W483's carry); a link matches a link with the same target. */
async function sameIn(checkout: string, worktree: string, file: string, run: Runner): Promise<boolean> {
  const ours = await lstat(join(worktree, file))
  const theirs = await lstat(join(checkout, file)).catch(() => null)
  if (!theirs) return false
  if (ours.isSymbolicLink()) return theirs.isSymbolicLink() && (await readlink(join(worktree, file))) === (await readlink(join(checkout, file)))
  if (!theirs.isFile() || ours.size !== theirs.size) return false
  return (await run('cmp', ['-s', join(worktree, file), join(checkout, file)])).code === 0
}

/** W1203: ignored files of the work's own, outside dependency and build folders, that the checkout lacks or has otherwise. */
async function ownIgnored(path: string, checkout: string, run: Runner): Promise<string[] | Kept> {
  const r = await run('git', ['-C', path, 'ls-files', '-z', '--others', '--ignored', '--exclude-standard', '--directory'])
  if (r.code !== 0) return { why: 'ignored', detail: r.stderr.trim() }
  const files: string[] = []
  for (const entry of r.stdout.split('\0').filter((e) => e !== '' && !skipped(e))) {
    if (!entry.endsWith('/')) {
      files.push(entry)
      continue
    }
    for (const d of await readdir(join(path, entry), { recursive: true, withFileTypes: true })) {
      const file = relative(path, join(d.parentPath, d.name))
      if (!d.isDirectory() && !skipped(file)) files.push(file)
    }
  }
  const own: string[] = []
  for (const f of files.sort()) if (!(await sameIn(checkout, path, f, run))) own.push(f)
  return own
}

/** W1201–W1205: the first check that keeps a merged work's folder, in Pau's order; null when it may go. */
export async function keepReason(ws: WorkspaceView, checkout: string, ref: string | null, run: Runner = defaultRun): Promise<Kept | null> {
  const git = (...args: string[]) => run('git', ['-C', ws.path, ...args])
  if (!ref) return { why: 'ahead', detail: 'origin/HEAD, origin/main, origin/master: none' } // i18n-ignore: git's own terms, folded
  if ((await git('merge-base', '--is-ancestor', 'HEAD', ref)).code !== 0) {
    const log = await git('log', '--oneline', `${ref}..HEAD`)
    return { why: 'ahead', detail: [ref, ...lines(log.stdout + log.stderr).slice(0, MAX)].join('\n') }
  }
  const status = await git('status', '--porcelain')
  const dirty = lines(status.stdout)
  if (status.code !== 0 || dirty.length > 0) return { why: 'dirty', detail: (status.code !== 0 ? status.stderr.trim() : dirty.slice(0, MAX).join('\n')) }
  // A file that cannot be read keeps this work and never stops the sweep for the rest.
  const ignored = await ownIgnored(ws.path, checkout, run).catch((err: unknown): Kept => {
    // Not a reason the person can be told: nothing was seen.
    if (err instanceof TooSlow) throw err
    return { why: 'ignored', detail: err instanceof Error ? err.message : String(err) }
  })
  if (!Array.isArray(ignored)) return ignored
  if (ignored.length > 0) return { why: 'ignored', detail: ignored.slice(0, MAX).join('\n') }
  if ((await git('symbolic-ref', '-q', 'HEAD')).code !== 0) return { why: 'detached', detail: `HEAD ${(await git('rev-parse', 'HEAD')).stdout.trim()}` }
  // W332 reads every merged work as done: the session's own state is read with the mark dropped.
  const state = await agentState({ ...ws, merged: undefined }, run)
  if (state === 'working' || state === 'needs-you' || state === 'paused') return { why: 'session', detail: state }
  return null
}

/**
 * W1200, W1206, W1207: closes each merged worktree work whose checks pass through `close` («Cerrar trabajo»'s path) and
 * marks the rest with why they stay. `only` narrows the sweep to one work. True when it looked at any work.
 */
export async function sweepMerged(close: (id: string) => Promise<RemoveResult>, only?: string, run: Runner = defaultRun): Promise<boolean> {
  const all = (await listWorkspaces(run)).filter((w) => w.merged && w.mode === 'worktree' && (only === undefined || w.id === only))
  const gone = new Set(all.filter((w) => w.kept && !existsSync(w.path)).map((w) => w.id))
  // W1207: a folder that went is W133's case; the reason it was kept is no longer true.
  if (gone.size > 0) await changeRecords((recs) => recs.map((r) => (gone.has(r.id) ? without(r, 'kept') : r)))
  const works = all.filter((w) => existsSync(w.path))
  if (works.length === 0) return gone.size > 0
  const repos = await readRepos()
  const refs = new Map<string, Promise<string | null>>()
  const marks = new Map<string, Kept>()
  for (const ws of works) {
    const repo = repos.find((r) => r.id === ws.repoId)
    if (!repo) continue
    // The fetch has its own limit, and one out of time there only says «as last fetched».
    const read = reading(run)
    if (!refs.has(repo.id)) refs.set(repo.id, defaultRef(repo.path, (cmd, args, o) => (args.includes('fetch') ? run : read)(cmd, args, o)).then((d) => d?.ref ?? null))
    let kept: Kept | null
    try {
      kept = await keepReason(ws, repo.path, await refs.get(repo.id)!, read)
    } catch (err) {
      // W1795: nothing is said of it; the next sweep asks again.
      if (err instanceof TooSlow) continue
      throw err
    }
    if (kept) {
      marks.set(ws.id, kept)
      continue
    }
    const r = await close(ws.id).catch((err: unknown): RemoveResult => ({ error: err instanceof Error ? err.message : String(err) }))
    if ('error' in r) marks.set(ws.id, { why: 'failed', detail: [r.error, r.detail].filter(Boolean).join('\n') })
  }
  if (marks.size > 0) {
    // Re-read: a work closed or opened meanwhile is kept as it is now.
    await changeRecords((recs) => recs.map((r) => (marks.has(r.id) ? { ...r, kept: marks.get(r.id)! } : r)))
  }
  return true
}

/** W1211: sweeps asked for at once run one after another; `after` follows each, a failed one too. */
export function createSweeper(close: (id: string) => Promise<RemoveResult>, after: () => void, run: Runner = defaultRun): (only?: string) => Promise<void> {
  let chain = Promise.resolve()
  return (only) =>
    (chain = chain.then(() =>
      sweepMerged(close, only, run)
        .catch(() => undefined)
        .then(after)
    ))
}

/**
 * W1211: «Cerrar trabajo» and the merged sweep close a work the same way: `before` lets go of the work, `after` follows
 * every attempt, `changed` a removal that appended its history line (W96). The sweep runs now and every 5 minutes,
 * which picks up an agent that stopped since.
 */
export function createClosing(d: { before: (id: string) => Promise<void>; after: () => void; changed: () => void }, run: Runner = defaultRun) {
  const closing = new Set<string>()
  const close = async (id: string): Promise<RemoveResult> => {
    closing.add(id)
    await d.before(id)
    const r = await removeWorkspace(id, run).finally(() => {
      closing.delete(id)
      d.after()
    })
    if ('ok' in r) d.changed()
    return r
  }
  const sweep = createSweeper(close, d.changed, run)
  // W1420: older works are locked before the first sweep can unlock one.
  void lockWorks(run).then(() => sweep())
  setInterval(() => void sweep(), 5 * 60_000)
  return { close, sweep, closing }
}
