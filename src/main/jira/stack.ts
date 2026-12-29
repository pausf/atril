import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { InboxResult, WorkOn, WorkspaceView } from '../../preload/api'
import { columnOf, stateOf } from '../../preload/columns'
import { stageOf } from '../flow/stage'
import { readHistory } from '../history'
import { t } from '../lang'
import type { Handler } from '../mcp/door'
import { atrilHome } from '../paths'
import type { Runner } from '../run'
import { listWorkspacesOrNone, mainRef } from '../workspaces'
import { linkedWork } from './inbox'

export interface Piece {
  key: string
  onTop: boolean
}
/** Per split task, its sub-tasks in order: nothing else is kept, the rest is read from the works. */
export type Order = Record<string, Piece[]>

const file = (): string => join(atrilHome(), 'stacks.json')
const isOrder = (o: unknown): o is Order =>
  typeof o === 'object' && o !== null && !Array.isArray(o) && Object.values(o).every((l) => Array.isArray(l) && l.every((p) => typeof p?.key === 'string' && typeof p.onTop === 'boolean'))

/** The file that was set aside, told until Atril quits. */
let aside: string | undefined

type Read = { order: Order; aside?: string }

/** Null when the file is not an order. */
async function load(): Promise<Read | null> {
  let raw: string
  try {
    raw = await readFile(file(), 'utf8')
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return { order: {} }
    throw err
  }
  try {
    const order: unknown = JSON.parse(raw)
    return isOrder(order) ? { order } : null
  } catch {
    return null
  }
}

/** Only inside the queue: it reads again there, so that no one renames what another already set aside or wrote. */
async function loadOrSetAside(): Promise<Read> {
  const read = await load()
  if (read) return read
  aside = `stacks.damaged-${Date.now()}.json`
  await rename(file(), join(atrilHome(), aside))
  return { order: {}, aside }
}

let writing: Promise<unknown> = Promise.resolve()
function inTurn<T>(job: () => Promise<T>): Promise<T> {
  const mine = writing.then(job)
  writing = mine.catch(() => undefined)
  return mine
}

export async function readOrder(): Promise<Read> {
  return (await load()) ?? inTurn(loadOrSetAside)
}

/** I55: a key already there keeps its place and takes the new tick, a new one goes at the end. */
export const merge = (list: Piece[], made: Piece[]): Piece[] => [
  ...list.map((p) => made.find((m) => m.key === p.key) ?? p),
  ...made.filter((m) => !list.some((p) => p.key === m.key))
]

export function keepOrder(parent: string, made: Piece[]): Promise<void> {
  return inTurn(async () => {
    const { order } = await loadOrSetAside()
    order[parent] = merge(order[parent] ?? [], made)
    await mkdir(atrilHome(), { recursive: true })
    await writeFile(`${file()}.tmp`, JSON.stringify(order, null, 2))
    await rename(`${file()}.tmp`, file())
  })
}

/** I58: whether the Board would put a work in Test or Done. */
export type Finished = (w: WorkspaceView) => Promise<boolean>
const never: Finished = async () => false

/** What the Board looks at, asked of the window's own handlers. */
export function finishedBy(handlers: Map<string, Handler>, run: Runner): Finished {
  const ask = async <T>(channel: string, ...args: unknown[]): Promise<T | undefined> => {
    try {
      return (await handlers.get(`atril:${channel}`)?.({ sender: { id: 0 } } as never, ...(args as never[]))) as T | undefined
    } catch {
      return undefined
    }
  }
  return async (w) => {
    const [states, tried, report, flow] = await Promise.all([
      ask<Parameters<typeof stateOf>[0]>('status:list'),
      ask<{ live?: boolean }>('qa:status', w.id),
      ask<{ entries: unknown[] }>('qa:report', w.id),
      stageOf(w.path, w.baseCommit, run, !!w.on).catch(() => undefined)
    ])
    return columnOf({ merged: w.merged === true, state: stateOf(states ?? {}, w), stage: flow?.stage, live: tried?.live === true, tested: !!report?.entries.length }) !== 'doing'
  }
}

/** The open works and the closed ones, that I9 links by key or by branch. */
async function lived(run: Runner) {
  const [works, history] = await Promise.all([listWorkspacesOrNone(run), readHistory()])
  return { works: works.filter((w) => w.mode !== 'review'), closed: history.filter((e) => e.mode !== 'review') }
}

/**
 * I57, I58: what a sub-task would sit on and what the start dialog says of it. `branch` is the one the start was
 * given: one that is already there is used as it is, so it sits on nothing.
 */
export async function sitsOn(
  key: string,
  repo: { id: string; path: string },
  run: Runner,
  finished: Finished = never,
  branch?: string
): Promise<{ on?: WorkOn; note?: string }> {
  // An order that cannot be read never stops a start: the task list is what says it.
  const { order } = await readOrder().catch(() => ({ order: {} as Order }))
  const list = Object.values(order).find((l) => l.some((p) => p.key === key)) ?? []
  const at = list.findIndex((p) => p.key === key)
  if (at < 1 || !list[at]!.onTop) return {}
  const tip = async (b: string): Promise<string | undefined> => {
    const r = await run('git', ['-C', repo.path, 'rev-parse', '--verify', '--quiet', `refs/heads/${b}`])
    return r.code === 0 ? r.stdout.trim() : undefined
  }
  if (branch !== undefined && (await tip(branch))) return {}

  const under = list[at - 1]!.key
  const { works, closed } = await lived(run)
  const work = linkedWork(under, works)
  const open = linkedWork(under, works.filter((w) => w.repoId === repo.id))
  const gone = open ? undefined : linkedWork(under, closed.filter((e) => e.repoId === repo.id))
  const source = open ?? gone
  // Marked merged, open or closed, it is in the main branch whatever git sees of its commits (squashed, not fetched).
  let there = !!source && !source.merged && !!(await tip(source.branch))
  // Unmarked: git says whether the main branch has all of it. One with no commit of its own has nothing to sit on.
  if (there) {
    const main = await mainRef(repo.path, run)
    there = !main || (await run('git', ['-C', repo.path, 'merge-base', '--is-ancestor', `refs/heads/${source!.branch}`, main.sha])).code !== 0
  }
  const on = there ? { key: under, branch: source!.branch } : undefined
  const done = work ? await finished(work) : !!linkedWork(under, closed)
  const note = done
    ? on && t('It goes on top of {key}', { key: under })
    : !work
      ? t('{key} has not started: this one starts from main', { key: under })
      : on
        ? t('It goes on top of {key}, which is not finished yet', { key: under })
        : t('{key} is not finished yet: this one starts from main', { key: under })
  return { ...(on && { on }), ...(note && { note }) }
}

/** I59, W1766: each task says what its work sits on, and the one that is next says after which. */
export async function markStacks(result: InboxResult, run: Runner, finished: Finished): Promise<InboxResult> {
  if (!('issues' in result)) return result
  const told = (text: string, detail?: string): InboxResult => ({ ...result, notice: result.notice ?? { text, ...(detail && { detail }) } })
  let kept: Awaited<ReturnType<typeof readOrder>>
  try {
    kept = await readOrder()
  } catch (err) {
    return told(t("Atril couldn't read the order of your splits."), (err as NodeJS.ErrnoException).code)
  }
  const { works, closed } = await lived(run)
  const nexts = new Map<string, { after: string; workId?: string }>()
  const goes = new Map<string, string>()
  const started = (key: string): boolean => !!linkedWork(key, works) || !!linkedWork(key, closed)
  for (const list of Object.values(kept.order)) {
    list.forEach((p, at) => {
      const under = list[at - 1]?.key
      // Below one marked merged it will start from main.
      if (under && p.onTop && !started(p.key) && !(linkedWork(under, works) ?? linkedWork(under, closed))?.merged) goes.set(p.key, under)
    })
    const first = list.findIndex((p) => !started(p.key))
    if (first < 1) continue
    const under = list[first - 1]!.key
    const work = linkedWork(under, works)
    // With no work, it is below the first one not started because it was closed.
    if (work ? await finished(work) : true) nexts.set(list[first]!.key, { after: under, ...(work && { workId: work.id }) })
  }
  const marked = {
    ...result,
    issues: result.issues.map((i) => {
      const on = works.find((w) => w.id === i.workspaceId)?.on
      const next = i.workspaceId ? undefined : nexts.get(i.key)
      const goesOn = i.workspaceId ? undefined : goes.get(i.key)
      return { ...i, ...(on && { on }), ...(goesOn && { goesOn }), ...(next && { next }) }
    })
  }
  const damaged = kept.aside ?? aside
  return damaged && !marked.notice ? { ...marked, notice: { text: t('I set aside the order of your splits, which could not be read ({file}).', { file: damaged }) } } : marked
}
