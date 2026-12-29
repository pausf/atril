import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import type { AgentState, ClaudeFailure, AutomationRun, Line, LineDraft, LineResult, LineTask, UsageResult } from '../preload/api'
import { EFFORTS, MODELS } from './agent'
import { t } from './lang'
import { atrilHome } from './paths'
import { unattended } from './workspaces'

const MAX_WAITING = 50
/** What was opened and is only read since. */
const KEEP = 50
const TICK_MS = 30_000
const SILENT_MS = 5 * 60_000
/** Kept numbers older than this say nothing of now. */
const STALE_MS = 30 * 60_000
/** AU14: percent of the plan's 5 hours. */
export const HOURS_LIMIT = 90

const file = (): string => join(atrilHome(), 'line.json')

/** AU11: the task with only its own fields, or what is wrong with it. */
export function taskOf(raw: unknown, repos: readonly string[]): LineDraft | { error: string } {
  const d = (typeof raw === 'object' && raw !== null ? raw : {}) as Record<string, unknown>
  const text = typeof d['text'] === 'string' ? d['text'].trim() : ''
  if (text === '' || text.length > 2000 || text.includes('\0')) return { error: t('The task text is not valid (max. 2000 characters).') }
  const repoId = repos.find((r) => r === d['repoId'])
  if (!repoId) return { error: t('Choose one of your projects.') }
  const branch = typeof d['branch'] === 'string' ? d['branch'].trim() : ''
  if (branch === '' || branch.length > 200) return { error: t('Give it a branch.') }
  const model = MODELS.find((m) => m === d['model'])
  const effort = EFFORTS.find((e) => e === d['effort'])
  return { text, repoId, branch, ...(model && { model }), ...(effort && { effort }), auto: unattended(d['auto']) }
}

interface Deps {
  repos: () => Promise<string[]>
  /** What git has against that name. */
  badBranch: (branch: string) => Promise<string | undefined>
  open: (task: LineTask) => Promise<{ id: string } | { error: string }>
  /** What that work's agent does; `silent` before its first sign, `shell` with only its own shell alive for long, null when the work is gone. */
  stateOf: (workspaceId: string) => Promise<LineState>
  usage: () => UsageResult
  /** Percent of the week, the automations' own. */
  limit: () => Promise<number>
  tell: (run: Pick<AutomationRun, 'id' | 'name' | 'lines'>) => void
  changed: () => void
  now?: () => number
}

/** `null`: it is gone. */
export type LineState = AgentState | ClaudeFailure | 'silent' | 'shell' | null

export function createLine({ repos, badBranch, open, stateOf, usage, limit, tell, changed, now = Date.now }: Deps) {
  let aside: string | undefined
  let tasks: Promise<LineTask[]> | undefined
  let queue: Promise<unknown> = Promise.resolve()
  // AU13: only in memory, so no file and no restart can turn it on.
  let on = false
  let why: string | undefined
  let opened = 0
  /** When the person last pressed: what failed before is no reason. */
  let since = 0
  let missed = 0

  async function load(): Promise<LineTask[]> {
    let raw: string
    try {
      raw = await readFile(file(), 'utf8')
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
    try {
      const { tasks } = JSON.parse(raw) as { tasks?: LineTask[] }
      if (Array.isArray(tasks)) return tasks
    } catch {
      // No JSON: set aside as well.
    }
    aside = `line.damaged-${now()}.json`
    await rename(file(), join(atrilHome(), aside))
    return []
  }
  const read = (): Promise<LineTask[]> =>
    (tasks ??= load().catch((err: unknown) => {
      // A failed read is not kept: the next one tries again.
      tasks = undefined
      throw err
    }))
  /** One change at a time, on disk before the next begins. */
  const change = (fn: (all: LineTask[]) => LineTask[] | { error: string }): Promise<LineResult> => {
    const next = queue.then(async (): Promise<LineResult> => {
      const all = fn(await read())
      if ('error' in all) return all
      const waiting = all.filter((x) => !x.at)
      const kept = [...waiting, ...all.filter((x) => x.at).sort((a, b) => b.at! - a.at!).slice(0, KEEP)]
      await mkdir(atrilHome(), { recursive: true })
      await writeFile(`${file()}.tmp`, JSON.stringify({ tasks: kept }, null, 2))
      await rename(`${file()}.tmp`, file())
      tasks = Promise.resolve(kept)
      changed()
      return { ok: true }
    })
    queue = next.catch(() => undefined)
    return next
  }

  /** AU15: it turns itself off, and says it once. */
  async function end(reason?: string): Promise<void> {
    on = false
    why = reason
    const left = (await read()).filter((x) => !x.at).length
    tell({
      id: 'line',
      name: reason ? t('The line has stopped') : t('The line has ended'),
      lines: [...(reason ? [reason] : []), opened === 1 ? t('It opened 1 task.') : t('It opened {n} tasks.', { n: opened }), ...(missed ? [missed === 1 ? t('1 could not be opened.') : t('{n} could not be opened.', { n: missed })] : []), ...(left ? [left === 1 ? t('1 still waits.') : t('{n} still wait.', { n: left })] : [])]
    })
    changed()
  }

  /** AU14: what stops it now, `null` for a use nobody can read. */
  async function spent(): Promise<string | null | undefined> {
    const u = usage()
    if ('error' in u || (u.stale && now() - u.stale.since > STALE_MS)) return null
    const week = u.sevenDay?.pct ?? null
    const hours = u.fiveHour?.pct ?? null
    if (week === null || hours === null) return null
    const max = await limit()
    if (week >= max) return t('{n} % of your week is spent and the limit is {limit} %.', { n: week, limit: max })
    if (hours >= HOURS_LIMIT) return t('{n} % of your 5 hours is spent.', { n: hours })
    return undefined
  }

  /** AU20: Claude is failing for all, not for one: the session or the limit once, any other error twice in a row. */
  async function failing(): Promise<string | undefined> {
    // The last one first, as they are kept.
    const [one, two] = (await read()).filter((x) => x.workspaceId && x.at! >= since)
    const last = one && (await stateOf(one.workspaceId!))
    if (last === 'login') return t('Claude needs you to sign in again')
    if (last === 'limit') return t("You have used up your plan's limit")
    return last === 'failed' && two && (await stateOf(two.workspaceId!)) === 'failed' ? t('Claude has failed twice in a row') : undefined
  }

  /** AU12: whether a work the line opened is still at it. */
  async function busy(x: LineTask): Promise<boolean> {
    const state = await stateOf(x.workspaceId!)
    return state === 'working' || ((state === 'silent' || state === 'idle') && now() - x.at! < SILENT_MS)
  }

  async function step(): Promise<void> {
    if (!on) return
    if ((await Promise.all((await read()).filter((x) => x.workspaceId).map(busy))).some(Boolean)) return
    const stop = (await failing()) ?? (await spent())
    // The person may have stopped it, or changed what waits, while it looked.
    await queue
    const first = (await read()).find((x) => !x.at)
    if (!on) return
    if (!first) return end()
    if (stop) return end(stop)
    const waits = stop === null ? t('I cannot read how much you have spent, so for now it waits.') : undefined
    if (why !== waits) {
      why = waits
      changed()
    }
    if (stop === null) return
    const r = await open(first).catch((err: unknown) => ({ error: err instanceof Error ? err.message : String(err) }))
    if ('id' in r) opened++
    else missed++
    const done: LineTask = { ...first, at: now(), ...('id' in r ? { workspaceId: r.id } : { error: r.error }) }
    // Kept even if it was removed while it opened: its work exists.
    await change((s) => [...s.filter((x) => x.id !== first.id), done])
    // One that did not open leaves its place at once.
    if ('error' in r) return step()
  }
  let ticking: Promise<void> | undefined
  const tick = (): Promise<void> => (ticking ??= step().finally(() => (ticking = undefined)))

  let timer: NodeJS.Timeout | undefined
  return {
    tick,
    get: async (): Promise<Line> => ({ tasks: await read(), on, ...(why && { why }), ...(aside && { aside }) }),
    add: async (raw: unknown): Promise<LineResult> => {
      const d = taskOf(raw, await repos())
      if ('error' in d) return d
      const bad = await badBranch(d.branch)
      if (bad) return { error: bad }
      return change((all) => {
        const waiting = all.filter((x) => !x.at)
        if (waiting.length >= MAX_WAITING) return { error: t('There are already {n} tasks in line.', { n: MAX_WAITING }) }
        if (waiting.some((x) => x.repoId === d.repoId && x.branch === d.branch)) return { error: t('Another task in line already has the branch {branch}.', { branch: d.branch }) }
        return [...all, { ...d, id: randomUUID() }]
      })
    },
    move: (id: unknown, by: unknown): Promise<LineResult> =>
      change((all) => {
        const waiting = all.filter((x) => !x.at)
        const i = waiting.findIndex((x) => x.id === id)
        const j = i + (by === -1 ? -1 : 1)
        if (i < 0) return { error: t('That task is no longer waiting.') }
        if (waiting[j]) [waiting[i], waiting[j]] = [waiting[j], waiting[i]!]
        return [...waiting, ...all.filter((x) => x.at)]
      }),
    remove: (id: unknown): Promise<LineResult> => change((all) => all.filter((x) => x.id !== id)),
    turn: (to: unknown): Line['on'] => {
      if (!on) {
        opened = missed = 0
        since = now()
      }
      on = to === true
      why = undefined
      changed()
      void tick().catch(() => undefined)
      return on
    },
    start: (): void => {
      timer = setInterval(() => void tick().catch(() => undefined), TICK_MS)
    },
    stop: (): void => clearInterval(timer)
  }
}

export function serveLine(ipc: Pick<IpcMain, 'handle'>, line: ReturnType<typeof createLine>): void {
  ipc.handle('atril:line:get', () => line.get())
  ipc.handle('atril:line:add', (_e, task: unknown) => line.add(task))
  ipc.handle('atril:line:move', (_e, id: unknown, by: unknown) => line.move(id, by))
  ipc.handle('atril:line:remove', (_e, id: unknown) => line.remove(id))
  ipc.handle('atril:line:turn', (_e, on: unknown) => line.turn(on))
}
