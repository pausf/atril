import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { ActivityLine } from '../preload/api'
import { atrilHome } from './paths'
import { run as defaultRun, type Runner } from './run'
import { listWorkspacesOrNone } from './workspaces'
import { burst } from './burst'
import { decidedLine, onDecided, stateDir, stuckLine, waitingLine } from './status'

export const activityDir = (): string => join(atrilHome(), 'activity')

/** Newest first; a half-written or foreign line is skipped, never thrown. W199 puts «Esperando a un subagente» on top while it holds, W932 «Atascado en …». */
export async function readActivity(session: string): Promise<ActivityLine[]> {
  const waiting = await waitingLine(session)
  const lines = await readLines(session)
  // W932: «Atascado en …» below W199/W290's waiting line, above Automático's decision.
  const stuck = waiting ? null : await stuckLine(session)
  const top = waiting ?? stuck ?? (await decidedLine(session, lines[0]))
  return top ? [{ ...top, kind: waiting ? 'agent' : stuck ? 'stuck' : 'says' }, ...lines] : lines
}

// W622: what older hooks wrote for the idle reminder; it is no activity.
const IDLE_REMINDER = new Set(['Claude te necesita', 'Te pregunta: Claude is waiting for your input'])

export async function readLines(session: string): Promise<ActivityLine[]> {
  let raw: string
  try {
    raw = await readFile(join(activityDir(), `${session}.jsonl`), 'utf8')
  } catch {
    return []
  }
  const lines: ActivityLine[] = []
  for (const l of raw.split('\n')) {
    try {
      const v = JSON.parse(l) as Partial<ActivityLine>
      if (typeof v.at === 'number' && typeof v.kind === 'string' && typeof v.text === 'string' && !(v.kind === 'asks' && IDLE_REMINDER.has(v.text))) {
        const word = (x: unknown): string | undefined => (typeof x === 'string' && x ? x : undefined)
        const [work, sub, by, brief] = [word(v.to?.work), word(v.to?.sub), word(v.by), word(v.brief)]
        lines.push({ at: v.at, kind: v.kind as ActivityLine['kind'], text: v.text, ...((work || sub) && { to: { ...(work && { work }), ...(sub && { sub }) } }), ...(by && { by }), ...(brief && { brief }) })
      }
    } catch {
      /* skip */
    }
  }
  return lines.reverse()
}

export interface ActivityOptions {
  run?: Runner
  emit: (id: string, lines: ActivityLine[]) => void
}

export function createActivity({ run = defaultRun, emit }: ActivityOptions) {
  const known = new Map<string, ActivityLine[]>()
  let watcher: FSWatcher | undefined
  let states: FSWatcher | undefined
  let paused: FSWatcher | undefined
  let offDecided = (): void => {}

  // One pass at a time: an older pass finishing last would emit a line that is already gone (W932's pause).
  let queue: Promise<void> = Promise.resolve()
  const refresh = (): Promise<void> => (queue = queue.catch(() => undefined).then(pass))

  async function pass(): Promise<void> {
    for (const ws of await listWorkspacesOrNone(run)) {
      const lines = await readActivity(ws.session)
      const prev = known.get(ws.id)
      // The whole of it: with a line that stays on top and the log full, a new one changes neither the first nor how many.
      if (JSON.stringify(prev) === JSON.stringify(lines)) continue
      known.set(ws.id, lines)
      emit(ws.id, lines)
    }
  }

  const api = {
    refresh,
    get: async (id: string): Promise<ActivityLine[]> => {
      const ws = (await listWorkspacesOrNone(run)).find((w) => w.id === id)
      return ws ? readActivity(ws.session) : []
    },
    latest: async (): Promise<Record<string, ActivityLine>> => {
      const out: Record<string, ActivityLine> = {}
      for (const ws of await listWorkspacesOrNone(run)) {
        const first = (await readActivity(ws.session))[0]
        if (first) out[ws.id] = first
      }
      return out
    },
    async start(): Promise<void> {
      await mkdir(activityDir(), { recursive: true })
      // Like the watcher's: a damaged workspaces.json (W145) must not reject the app's start.
      await refresh().catch(() => undefined)
      watcher = watch(activityDir(), poke)
      // W199: a turn end that waits on a subagent changes the line without a new activity write.
      await mkdir(stateDir(), { recursive: true })
      states = watch(stateDir(), poke)
      // W932: a pause mark writes no hook event; the feed drops «Atascado en …» when it appears.
      await mkdir(join(atrilHome(), 'paused'), { recursive: true })
      paused = watch(join(atrilHome(), 'paused'), poke)
      offDecided = onDecided(poke)
    },
    stop(): void {
      watcher?.close()
      states?.close()
      paused?.close()
      offDecided()
      poke.cancel()
    }
  }
  // Through `api` so a test can count what a burst of activity writes costs.
  const poke = burst(() => void api.refresh().catch(() => undefined))
  return api
}
