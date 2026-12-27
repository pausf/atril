import { isDeepStrictEqual } from 'node:util'
import { t } from '../lang'
import type { AgentState, AgentWait, ActivityLine, ChatPage, Listed, QuickAnswer, QuickChoice, RepoView, UiState, WorkspaceResult, WorkspaceView } from '../../preload/api'
import { slugBranch } from '../../preload/branch'
import type { PhoneAnswer, PhoneNow, PhoneProject, PhoneStarted } from '../../preload/phone'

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
      const wait = states[id] === 'needs-you' ? await go<AgentWait | null>('status:wait', id) : null
      // Just answered: the states are looked at now and then, and what it waits for is known at once.
      const state = states[id] === 'needs-you' && !wait ? 'working' : states[id]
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

/** PH9: what is written also goes only to what was on screen: over a question its Enter would choose for the person. */
async function write(go: Go, work: string, seen: AgentWait | null, text: string): Promise<PhoneAnswer> {
  return (await same(go, work, seen)) === undefined ? { changed: true } : go<QuickAnswer>('status:compose', work, text)
}

async function projects(go: Go): Promise<PhoneProject[] | { error: string }> {
  const repos = await go<Listed<RepoView>>('repos:list')
  return Array.isArray(repos) ? repos.map(({ id, health }) => ({ id, ok: health === 'ok' })) : { error: repos.problem.error }
}

/** PH20: as «New task» does with nothing touched; `own`, in a folder of its own this once. */
async function start(go: Go, project: string, text: string, own: boolean): Promise<PhoneStarted> {
  const { model, effort } = (await go<UiState>('ui:get')).startWith ?? { model: 'default', effort: 'default' }
  const r = await go<WorkspaceResult>('ws:open', project, slugBranch(text) || 'task', 'claude', model, text, false, own, effort === 'default' ? undefined : effort)
  return 'error' in r ? { error: r.error, own: r.fix === 'worktree' } : { work: r.workspace.id }
}

const words = (n: number) => (args: unknown[]): boolean => args.length === n && args.every((a) => typeof a === 'string')
const thing = (v: unknown): boolean => typeof v === 'object' && v !== null
/** PH5: all that a phone can ask for. */
export const OPS: ReadonlyMap<unknown, Op> = new Map<unknown, Op>([
  ['now', { takes: words(0), run: now }],
  ['answer', { takes: ([work, seen, choice, ...rest]) => typeof work === 'string' && thing(seen) && thing(choice) && !rest.length, run: answer }],
  ['page', { takes: words(2), run: (go, work: string, cursor: string) => go<ChatPage>('chat:page', work, cursor) }],
  ['write', { takes: ([work, seen, text, ...rest]) => typeof work === 'string' && typeof seen === 'object' && typeof text === 'string' && !rest.length, run: write }],
  ['projects', { takes: words(0), run: projects }],
  ['start', { takes: ([own, ...rest]) => typeof own === 'boolean' && words(2)(rest), run: (go, own: boolean, project: string, text: string) => start(go, project, text, own) }],
  ['pause', { takes: words(1), run: (go, work: string) => go<QuickAnswer>('status:pause', work) }],
  ['resume', { takes: words(1), run: (go, work: string) => go<QuickAnswer>('status:resume', work) }]
])
