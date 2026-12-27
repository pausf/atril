import type { AgentState, AgentWait, ActivityLine, Listed, UiState, WorkspaceView } from '../../preload/api'
import type { PhoneNow } from '../../preload/phone'

/** Runs a handler of the window, by its channel without the prefix. */
export type Go = <T>(channel: string, ...args: unknown[]) => Promise<T>
interface Op {
  /** Whether these are the arguments it takes. */
  takes: (args: unknown[]) => boolean
  run: (go: Go, ...args: never[]) => Promise<unknown>
}

/** PH8. */
async function now(go: Go): Promise<PhoneNow | { error: string }> {
  const [works, states, lines, ui] = await Promise.all([
    go<Listed<WorkspaceView>>('ws:list'),
    go<Record<string, AgentState>>('status:list'),
    go<Record<string, ActivityLine>>('activity:latest'),
    go<UiState>('ui:get')
  ])
  if (!Array.isArray(works)) return { error: works.problem.error }
  const shown = await Promise.all(
    works.map(async ({ id, repoId, title, branch, alive, createdAt }) => {
      const state = states[id]
      const wait = state === 'needs-you' ? await go<AgentWait | null>('status:wait', id) : null
      const line = lines[id]
      return { id, project: repoId, title: title ?? branch, alive, ...(state && { state }), ...(wait && { wait }), ...(line && { line: line.text }), at: line?.at ?? createdAt ?? 0 }
    })
  )
  return { works: shown, lang: ui.lang ?? 'en' }
}

/** PH5: all that a phone can ask for. */
export const OPS: ReadonlyMap<unknown, Op> = new Map([['now', { takes: (args) => args.length === 0, run: now }]])
