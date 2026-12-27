import { isDeepStrictEqual } from 'node:util'
import { t } from '../lang'
import type { AgentState, AgentWait, ActivityLine, Listed, QuickAnswer, QuickChoice, UiState, WorkspaceView } from '../../preload/api'
import type { PhoneAnswer, PhoneNow } from '../../preload/phone'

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

/** What is the same wait: as it goes to the phone, and whether it was reminded of it or not. */
const asSeen = (wait: unknown): unknown => (wait ? (JSON.parse(JSON.stringify({ ...wait, idle: undefined })) as unknown) : null)
/** PH9: whether that work still waits for what the phone had on screen; null is nothing. */
async function same(go: Go, work: string, seen: unknown): Promise<AgentWait | null | undefined> {
  const wait = await go<AgentWait | null>('status:wait', work)
  return isDeepStrictEqual(asSeen(wait), asSeen(seen)) ? wait : undefined
}

async function answer(go: Go, work: string, seen: AgentWait, choice: QuickChoice): Promise<PhoneAnswer> {
  const wait = await same(go, work, seen)
  if (wait === undefined) return { changed: true }
  if ('allow' in choice && !wait?.permission?.summary) return { error: t('Atril only knows the name of the tool: look at it on your Mac before you allow it.') }
  return go<QuickAnswer>('status:answer', work, choice)
}

const thing = (v: unknown): boolean => typeof v === 'object' && v !== null
/** PH5: all that a phone can ask for. */
export const OPS: ReadonlyMap<unknown, Op> = new Map<unknown, Op>([
  ['now', { takes: (args) => args.length === 0, run: now }],
  ['answer', { takes: ([work, seen, choice, ...rest]) => typeof work === 'string' && thing(seen) && thing(choice) && !rest.length, run: answer }]
])
