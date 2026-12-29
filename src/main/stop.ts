import type { AgentState, AgentWait, ApprovalStop, FlowStage, WorkspaceView } from '../preload/api'
import { stageOf } from './flow/stage'
import type { Runner } from './run'
import { unmarked, isRecommended } from '../preload/recommended'
import { waitOf } from './status'
import { chatPage } from './chat'

// The skill's «stop here» option, in the words Claude tends to use for it (review-spec, «The stop»).
const STOP_WORD = /^(stop|halt|parar|para|detener|detente)(?![\p{L}])/iu

/** W870: the flow's one stop before code — a stop-worded question while the checklist is written and untouched. */
export function stopOf(wait: AgentWait, flow: FlowStage | null | undefined): ApprovalStop | undefined {
  if (wait.kind !== 'question' || flow?.stage !== 'build' || !flow.checklist) return undefined
  if (flow.checklist.total < 1 || flow.checklist.closed !== 0) return undefined
  const q = wait.questions[wait.next]
  if (!q || q.multiSelect) return undefined
  const halt = q.options.findIndex((o) => STOP_WORD.test(unmarked(o.label).trim()))
  if (halt < 0) return undefined
  const marked = q.options.findIndex((o) => isRecommended(o.label))
  const approve = marked < 0 ? 0 : marked
  return approve === halt ? undefined : { question: wait.next, approve, halt }
}

/** W1781: when the plan refills, as the conversation says it (W1677). */
async function refillsAt(id: string): Promise<string | undefined> {
  const page = await chatPage(id)
  const last = 'messages' in page ? page.messages.findLast((m) => m.kind === 'event' && m.what === 'limit') : undefined
  return last?.kind === 'event' ? last.until : undefined
}

/** The work's wait with W870's `stop` and W1781's `until`; the change folder is read only for a question. */
export async function waitWithStop(ws: Pick<WorkspaceView, 'id' | 'session' | 'path' | 'baseCommit' | 'on'>, run: Runner): Promise<AgentWait | null> {
  const wait = await waitOf(ws.session)
  if (wait?.why === 'limit') {
    const until = await refillsAt(ws.id)
    return until ? { ...wait, until } : wait
  }
  if (wait?.kind !== 'question') return wait
  const stop = stopOf(wait, await stageOf(ws.path, ws.baseCommit, run, !!ws.on).catch(() => undefined))
  return stop ? { ...wait, stop } : wait
}

/** W870: the works whose agent waits at the stop; each reads its own change folder. */
export async function atStop(states: readonly { id: string; state: AgentState }[], works: readonly WorkspaceView[], run: Runner): Promise<Set<string>> {
  const waits = works.filter((w) => states.some((s) => s.id === w.id && s.state === 'needs-you'))
  const stops = await Promise.all(waits.map(async (w) => ((await waitWithStop(w, run).catch(() => undefined))?.stop ? [w.id] : [])))
  return new Set(stops.flat())
}
