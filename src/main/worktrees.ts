import { readFile, realpath, stat } from 'node:fs/promises'
import { basename, join, resolve, sep } from 'node:path'
import type { IpcMain } from 'electron'
import type { WorkspaceRecord, WorkTree } from '../preload/api'
import { pool } from './forge/mrs'
import { AT_ONCE, oneRound, reading, TooSlow, type Runner } from './run'
import { checklistSource, parseBoxes } from './flow/checklist'
import { changeFolders } from './flow/stage'
import { atrilHome } from './paths'
import { readRepos } from './repos'
import { readSubagents } from './subagents'
import { readRecordsOrNone } from './workspaces'

interface Listed {
  path: string
  head: string
  branch?: string
}
interface Named {
  name: string
  at: number
}

/** The worktrees git has. */
async function listed(repo: string, run: Runner): Promise<Listed[]> {
  const { stdout } = await run('git', ['-C', repo, 'worktree', 'list', '--porcelain'])
  return stdout.split('\n\n').flatMap((block) => {
    const of = (word: string): string | undefined => new RegExp(`^${word} (.+)$`, 'm').exec(block)?.[1]
    const [path, head, branch] = [of('worktree'), of('HEAD'), of('branch')?.replace('refs/heads/', '')]
    return path && head ? [{ path, head, ...(branch && { branch }) }] : []
  })
}

/** W1707: the branch a folder is on, read without git; none when it is on none or is gone. */
export async function branchIn(folder: string): Promise<string | undefined> {
  try {
    const at = (await readFile(join(folder, '.git'), 'utf8')).slice('gitdir: '.length).trim()
    const head = (await readFile(resolve(folder, at, 'HEAD'), 'utf8')).trim()
    const on = 'ref: refs/heads/'
    if (head.startsWith(on)) return head.slice(on.length)
  } catch {
    // Gone, or no folder of git's: it is on none.
  }
  return
}

/** W1692: what its agent named, by the hook. */
async function namedBy(session: string): Promise<Named[]> {
  const raw = await readFile(join(atrilHome(), 'worktrees', session), 'utf8').catch(() => '')
  return raw.split('\n').flatMap((l) => {
    const [at, name] = l.split(' ')
    return name ? [{ name: name.normalize(), at: Number(at) }] : []
  })
}

/** Whether a folder is the one made for that subagent: it may carry only the start of its id. */
const ofAgent = (folder: string): boolean => /^agent-[0-9a-f]{7,}$/.test(folder)
export const madeFor = (folder: string, id: string): boolean => ofAgent(folder) && `agent-${id}`.startsWith(folder)
const isNamed = (tree: Listed, name: string): boolean => [basename(tree.path), tree.branch].some((n) => n?.normalize() === name) || madeFor(basename(tree.path), name.replace('agent-', ''))

/** W1694: the change it works on by itself: the latest of those that are not as they were when it was cut. */
async function changeOf(tree: string, run: Runner): Promise<{ name: string; closed?: number; total?: number } | undefined> {
  const root = join('.agents', 'changes')
  const names = await changeFolders(join(tree, root))
  if (!names.length) return
  const gitDir = (await readFile(join(tree, '.git'), 'utf8')).slice('gitdir: '.length).trim()
  // The first line of its own log is where it was cut.
  const cut = (await readFile(resolve(tree, gitDir, 'logs', 'HEAD'), 'utf8').catch(() => '')).split(' ')[1] ?? 'HEAD'
  const git = async (...args: string[]): Promise<string[]> => (await run('git', ['-C', tree, ...args, '--', root])).stdout.split('\0')
  const touched = [...(await git('diff', '--name-only', '-z', cut)), ...(await git('ls-files', '--others', '-z'))]
  const name = names.find((n) => touched.some((f) => f.startsWith(join(root, n) + sep)))
  if (name === undefined) return
  const source = await checklistSource(join(tree, root, name))
  return { name, ...(source && parseBoxes(source.text, source.file === 'proposal.md')) }
}

/** W1693: whose each one is. */
async function shared(works: WorkspaceRecord[], repo: string, run: Runner): Promise<[WorkspaceRecord, Listed][]> {
  const real = (path: string): Promise<string> => realpath(path).catch(() => path)
  const own = await real(repo)
  const all = await Promise.all(works.map(async (work) => ({ work, path: await real(work.path), names: await namedBy(work.session) })))
  const taken = new Set([own, ...all.map((w) => w.path)])
  return (await listed(repo, run))
    .filter((tree) => !taken.has(tree.path))
    .flatMap((tree) => {
      const last = (names: Named[]): number => Math.max(0, ...names.filter((n) => isNamed(tree, n.name)).map((n) => n.at))
      const by = all.map((w) => ({ work: w.work, at: last(w.names) })).toSorted((a, b) => b.at - a.at)[0]!
      const holds = all.filter((w) => w.path !== own && tree.path.startsWith(w.path + sep)).toSorted((a, b) => b.path.length - a.path.length)[0]
      const work = by.at ? by.work : holds?.work
      return work ? [[work, tree] as [WorkspaceRecord, Listed]] : []
    })
}

type Trees = Record<string, WorkTree[]>

/** W1693, W1694: the worktrees of each work, by its id. `last` serves only for a project that cannot be read in time (W1792). */
export async function treesOf(run: Runner, last = new Map<string, Trees>()): Promise<Trees> {
  const read = reading(run)
  const [works, repos] = await Promise.all([readRecordsOrNone(), readRepos()])
  const live = works.filter((w) => !w.merged)
  const out: Record<string, WorkTree[]> = {}
  for (const id of last.keys()) if (!repos.some((r) => r.id === id) || !live.some((w) => w.repoId === id)) last.delete(id)
  await pool(repos, AT_ONCE, async (repo) => {
    const mine = live.filter((w) => w.repoId === repo.id)
    if (!mine.length) return
    try {
      const found = await ofRepo(mine, repo.path, read)
      last.set(repo.id, found)
      Object.assign(out, found)
    } catch (err) {
      if (!(err instanceof TooSlow)) throw err
      for (const { id } of mine) if (last.get(repo.id)?.[id]) out[id] = last.get(repo.id)![id]!
    }
  })
  return out
}

async function ofRepo(mine: WorkspaceRecord[], path: string, run: Runner): Promise<Trees> {
  const out: Trees = {}
  const theirs = await shared(mine, path, run)
  if (!theirs.length) return out
  const { stdout } = await run('git', ['-C', path, 'log', '--no-walk', '--format=%H %ct', ...new Set(theirs.map(([, t]) => t.head).filter((h) => h !== '0'.repeat(h.length)))])
  const dates = new Map(stdout.split('\n').map((l) => l.split(' ') as [string, string]))
  for (const [work, tree] of theirs) {
    const folder = basename(tree.path)
    const [change, made, team] = await Promise.all([changeOf(tree.path, run).catch((err: unknown) => {
      if (err instanceof TooSlow) throw err
      return undefined
    }), stat(join(tree.path, '.git')).catch(() => undefined), readSubagents(work.session)])
    // Taken away without git knowing, or while it was read.
    if (!made) continue
    // Whoever ended is forgotten in time, and who runs never is.
    const ended = ofAgent(folder) && team !== null && !team.some((s) => madeFor(folder, s.id) && s.endedAt === undefined)
    const { closed = 0, total = 0 } = change ?? {}
    ;(out[work.id] ??= []).push({
      path: tree.path,
      name: change?.name ?? tree.branch ?? folder,
      ...(total && { closed, total }),
      finished: ended || (total > 0 && closed === total),
      at: Math.max(Number(dates.get(tree.head) ?? 0), Math.floor(made.birthtimeMs / 1000))
    })
  }
  return out
}

export function serveTrees(ipc: Pick<IpcMain, 'handle'>, run: Runner, show: (path: string) => void): void {
  const last = new Map<string, Trees>()
  const look = oneRound(() => treesOf(run, last))
  ipc.handle('atril:ws:trees', look)
  // W1698: never a path because the window says so.
  ipc.handle('atril:ws:tree-reveal', async (_e, id: unknown, path: unknown) => {
    const tree = (await look())[String(id)]?.find((w) => w.path === path)
    if (tree) show(tree.path)
    return !!tree
  })
}
