import { isDeepStrictEqual } from 'node:util'
import { getLang, t } from '../lang'
import { userHome } from '../paths'
import type { AgentState, AgentWait, ActivityLine, Bot, BotDraft, BotResult, Bots, ChatMessage, ChatPage, ChatStep, CloneAnswer, Clusters, CodeChange, ContextReading, FileChange, FileFound, FileRead, FlowStage, ForgeRepos, Listed, MrActResult, MrLists, MrPage, MrReply, MrScoreState, MrSuggestResult, MrThreads, Notice, PodList, PodState, QaEntry, QaReport, QaStatus, QuickAnswer, QuickChoice, RepoView, SubagentEntry, TeamMember, UiState, UsageResult, UsageWindow, WorkFile, WorkspaceResult, WorkspaceView } from '../../preload/api'
import { slugBranch } from '../../preload/branch'
import { filesIn, nearer } from '../../preload/words'
import { further, tailOf } from '../chat'
import { standing } from '../../preload/standing'
import { canMake, type BotLabel } from '../../preload/bot-labels'
import { columnOf, stateOf, type Column } from '../../preload/columns'
import { noticeWords } from '../../preload/notice-words'
import { podState, podsTrouble } from '../../preload/pods-i18n'
import { canAllow, type Part, type PhoneAnswer, type PhoneBot, type PhoneFile, type PhoneMember, type PhoneMore, type PhoneMr, type PhoneMrs, type PhoneNotice, type PhoneNow, type PhonePods, type PhoneProject, type PhoneRepos, type PhoneStarted, type PhoneStep, type PhoneSubs, type PhoneTalk, type PhoneTests } from '../../preload/phone'

/** Runs a handler of the window, by its channel without the prefix. */
export type Go = <T>(channel: string, ...args: unknown[]) => Promise<T>
interface Op {
  /** Whether these are the arguments it takes. */
  takes: (args: unknown[]) => boolean
  run: (go: Go, ...args: never[]) => Promise<unknown>
}

/** So long a step is taken for what it was, if the agent has done nothing since: reading it runs git. */
const STEP = 30_000
// ponytail: a closed work's step stays until Atril quits, a few bytes each
const steps = new Map<string, { of: string; at: number; step: PhoneStep | undefined }>()
async function stepOf(go: Go, id: string, of: string): Promise<PhoneStep | undefined> {
  const was = steps.get(id)
  if (was?.of === of && Date.now() - was.at < STEP) return was.step
  const flow = await go<FlowStage | null>('flow:get', id).catch(() => undefined)
  const parts = flow?.checklist
  const step = flow && flow.stage !== 'no-libretto' ? { stage: flow.stage, ...(parts?.total && { parts: { closed: parts.closed, total: parts.total } }) } : undefined
  steps.set(id, { of, at: Date.now(), step })
  return step
}

const SUBS = 4
/** PH53. */
async function subsOf(go: Go, id: string): Promise<PhoneSubs | undefined> {
  const all = await go<SubagentEntry[]>('subagents:get', id).catch(() => [])
  const running = all.filter((s) => !s.endedAt)
  if (!running.length) return undefined
  const first = Math.min(...running.map((s) => s.startedAt))
  const round = all.filter((s) => s.startedAt >= first)
  const kept = new Set([...round.filter((s) => s.endedAt), ...running].slice(-SUBS))
  return {
    running: running.length,
    list: round.filter((s) => kept.has(s)).map(({ id, type, description, endedAt }) => ({ id, type, ...(description && { ask: description }), ...(endedAt && { done: true as const }) })),
    more: round.length - kept.size
  }
}

/** A text without where a work's folder is on the Mac. */
function nearOf(path: string | undefined): (text: string) => string {
  const home = userHome()
  return (text) => {
    const said = (path ? nearer(text, path) : text).replaceAll(home, '~')
    // A long text is cut in main, maybe halfway through where the home is.
    const cut = [...home].findIndex((_, n) => n < home.length - '/Users/'.length && said.endsWith(home.slice(0, home.length - n)))
    return cut < 0 ? said : `${said.slice(0, cut - home.length)}~`
  }
}
async function nearTo(go: Go, work: string): Promise<(text: string) => string> {
  const works = await go<Listed<WorkspaceView>>('ws:list')
  return nearOf(Array.isArray(works) ? works.find((w) => w.id === work)?.path : undefined)
}

const STEPS = 40
/** PH56. */
async function team(go: Go, work: string): Promise<PhoneMember[]> {
  const [entries, members, near] = await Promise.all([go<SubagentEntry[]>('subagents:get', work), go<TeamMember[]>('subagents:team', work), nearTo(go, work)])
  const all = entries.map(({ id, type, startedAt, endedAt, description }): PhoneMember => {
    const m = members.find((x) => x.id === id)
    const steps = (m?.steps ?? []).map((s) => ({ ...s, arg: near(s.arg) }))
    return { id, type, startedAt, ...(endedAt && { endedAt }), ask: near(description ?? ''), prompt: near(m?.ask ?? ''), steps: steps.slice(-STEPS), count: steps.length, said: near(m?.said ?? ''), ...(m?.branch && { branch: m.branch }) }
  })
  return all.sort((a, b) => Number(!!a.endedAt) - Number(!!b.endedAt) || b.startedAt - a.startedAt)
}

/** What a phone knows a bot by. */
const known = ({ id, name, face, label, icon }: Bot): Pick<PhoneBot, 'id' | 'name' | 'face' | 'label' | 'icon'> => ({ id, name, ...(face && { face }), ...(label && { label }), ...(icon && { icon }) })

const TURNS = 30
/** PH59. */
async function bot(go: Go, id: string): Promise<PhoneTalk> {
  const all = await go<Bots>('bots:get')
  if (all.state !== 'ok') return { error: t('OpenBot is closed, or no bot lets Atril in.') }
  const one = all.bots.find((b) => b.id === id)
  return one ? { ...known(one), waits: one.waits, turns: one.turns.slice(-TURNS) } : { gone: true }
}

const WORDS = 300
const allBots = (go: Go): Promise<Bots | undefined> => go<Bots>('bots:get').catch(() => undefined)
// ponytail: a face with a picture (100 KB at most) goes in every look; by its own op if a phone is ever far from the Mac
function botsOf(all: Bots | undefined): PhoneBot[] {
  if (all?.state !== 'ok') return []
  return all.bots.map((b) => {
    const { waits, turns } = b
    const busy = turns.findLast((x) => x.state === 'queued' || x.state === 'running')
    const last = busy ?? turns.at(-1)
    const said = last && (busy ? last.text : (standing(t, last) ?? last.answer!))
    return { ...known(b), waits, ...(last && { last: { state: last.state, words: said!.slice(0, WORDS), at: last.at } }) }
  })
}
/** PH52: only what the phone could see. */
async function allow(go: Go, bot: string, request: string, yes: boolean): Promise<BotResult> {
  if (yes) {
    const wait = botsOf(await allBots(go)).find((b) => b.id === bot)?.waits.find((w) => w.id === request)
    if (wait?.kind !== 'allow') return { error: t('That no longer waits for an answer.') }
    if (!canAllow(wait)) return { error: t('Atril only knows the name of the tool: look at it on your Mac before you allow it.') }
  }
  return go<BotResult>('bots:allow', bot, request, yes)
}

/** PH68: when the plan refills, as its conversation says it. */
async function refillsAt(go: Go, id: string): Promise<string | undefined> {
  const p = await go<ChatPage>('chat:page', id, '').catch(() => undefined)
  return p && 'messages' in p ? p.messages.flatMap((m) => (m.kind === 'event' && m.what === 'limit' ? [m.until] : [])).at(-1) : undefined
}

/** PH8. */
async function now(go: Go): Promise<PhoneNow | { error: string }> {
  const [works, states, lines, ui, all] = await Promise.all([
    go<Listed<WorkspaceView>>('ws:list'),
    go<Record<string, AgentState>>('status:list'),
    go<Record<string, ActivityLine>>('activity:latest'),
    go<UiState>('ui:get'),
    allBots(go)
  ])
  if (!Array.isArray(works)) return { error: works.problem.error }
  const shown = await Promise.all(
    works.map(async ({ id, repoId, title, branch, alive, createdAt, merged, mode, model, effort, permanent }) => {
      // Whatever its state: one that was paused may be waiting too, and `same` will find it.
      const wait = await go<AgentWait | null>('status:wait', id)
      // Just answered: the states are looked at now and then, and what it waits for is known at once.
      const state = states[id] === 'needs-you' && !wait ? 'working' : states[id]
      const line = lines[id]
      const step = await stepOf(go, id, `${state} ${line?.at} ${line?.text}`)
      const subs = state === 'working' && (await subsOf(go, id))
      const until = wait?.why === 'limit' && (await refillsAt(go, id))
      return { id, project: repoId, title: title ?? branch, alive, ...(state && { state }), ...(wait && { wait }), ...(until && { until }), ...(line && { line: line.text }), ...(step && { step }), ...(ui.reviewed?.[id] && { accepted: true as const }), ...(merged && { merged }), ...(subs && { subs }), ...(mode !== 'review' && { runs: { model, effort, permanent } }), at: line?.at ?? createdAt ?? 0 }
    })
  )
  return { works: shown, bots: botsOf(all), ...(all && canMake(all) && { asks: true as const }), ...(all?.next && { next: all.next }), lang: ui.lang ?? 'en' }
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
  return Array.isArray(repos) ? repos.map(({ id, health, mode }) => ({ id, ok: health === 'ok', own: mode === 'worktree' })) : { error: repos.problem.error }
}

/** PH20: as «New task» does with nothing touched; `own`, in a folder of its own this once. */
async function start(go: Go, project: string, text: string, own: boolean): Promise<PhoneStarted> {
  const { model, effort } = (await go<UiState>('ui:get')).startWith ?? { model: 'default', effort: 'default' }
  const r = await go<WorkspaceResult>('ws:open', project, slugBranch(text) || 'task', 'claude', model, text, undefined, own, effort === 'default' ? undefined : effort)
  return 'error' in r ? { error: r.error, own: r.fix === 'worktree' } : { work: r.workspace.id }
}

const OUTS = 3
const OUT_LINES = 8
const MAX_OUT = 1000
/** PH61: each look brings them all again, so of what a command answered only the end, and of a few. */
function commands(steps: ChatStep[], near: (text: string) => string): ChatStep[] {
  const latest = new Set(steps.filter((s) => s.command !== undefined).slice(-OUTS))
  return steps.map((one) => {
    const { command, out, more = 0, ...s } = one
    const bare = { ...s, arg: '' }
    if (command === undefined) return bare
    const run = { ...bare, command: near(command) }
    if (out === undefined) return run
    return latest.has(one) || one.failed ? { ...run, ...further(tailOf(near(out), OUT_LINES, MAX_OUT), more) } : { ...run, lost: true }
  })
}
/** PH5: what the phone draws of a message, without where its files and pictures are on the Mac. */
function drawn(m: ChatMessage, near: (text: string) => string): ChatMessage {
  if (m.kind === 'agent' || m.kind === 'cut') return m
  if (m.kind === 'event') return { ...m, text: near(m.text), ...(m.command !== undefined && { command: near(m.command) }) }
  const shots = m.shots && { shots: m.shots.map(() => '') }
  if (m.kind === 'did') return { ...m, steps: commands(m.steps, near), ...shots }
  const { words, paths } = filesIn(m.text)
  return { ...m, text: paths.length ? `${words}\n\n${paths.map((p) => `- ./${p.split('/').at(-1)}`).join('\n')}` : words, ...shots }
}
async function page(go: Go, work: string, cursor: string): Promise<ChatPage> {
  const p = await go<ChatPage>('chat:page', work, cursor)
  if ('unreadable' in p) return { unreadable: '' }
  const near = await nearTo(go, work)
  return { ...p, messages: p.messages.map((m) => drawn(m, near)) }
}

/** PH25. */
async function mrs(go: Go): Promise<PhoneMrs> {
  const lists = await go<MrLists>('mr:list')
  const states = await go<Record<string, MrScoreState>>('mr:scoreOf', [...lists.mine, ...lists.review].map((m) => m.url))
  return { lists, scores: Object.fromEntries(Object.entries(states).flatMap(([url, s]) => (s.state === 'done' ? [[url, s.score]] : []))) }
}
/** PH28: without the review contract of its repo, that nothing shows there. */
async function mr(go: Go, url: string): Promise<PhoneMr> {
  const [read, said] = await Promise.all([go<MrPage>('mr:page', url), go<MrThreads>('mr:threads', url)])
  return { page: { ...read, contract: undefined } as MrPage, said }
}

const AROUND = 3
/** PH39. */
async function changes(go: Go, work: string): Promise<FileChange[]> {
  return (await go<CodeChange[]>('code:list', work)).map(({ path, status, added, removed }) => ({ path, status, added, removed }))
}
async function file(go: Go, work: string, path: string): Promise<PhoneFile> {
  const got = await go<WorkFile | null>('code:file', work, path)
  if (!got) return { gone: true }
  const { lines, binary, cut } = got
  const near = new Set(lines.flatMap((l, i) => (l.kind === 'context' ? [] : Array.from({ length: 2 * AROUND + 1 }, (_, n) => i - AROUND + n))))
  return { lines: lines.filter((_, i) => near.has(i)), ...(binary && { binary }), ...(cut && { cut }) }
}

/** PH43. */
async function repos(go: Go, forge: string): Promise<PhoneRepos> {
  const got = await go<ForgeRepos>('open:repos', forge)
  if ('repos' in got) return { repos: got.repos.map(({ name, url, at }) => ({ name, url, at })) }
  return 'error' in got ? { error: got.error } : got
}
async function open(go: Go, address: string): Promise<{ id: string } | { error: string }> {
  const got = await go<CloneAnswer>('open:clone', address, null)
  return 'id' in got ? got : { error: got.error.replaceAll(userHome(), '~') }
}

/** PH65: that part, or why not: one that fails or takes too long leaves the rest. */
const LONGEST = 15_000
async function part<R>(what: Promise<R>): Promise<Part<R>> {
  let timer: ReturnType<typeof setTimeout> | undefined
  const late = new Promise<{ why: string }>((done) => (timer = setTimeout(() => done({ why: t('It takes too long to answer.') }), LONGEST)))
  try {
    return await Promise.race([what, late])
  } catch (e) {
    return { why: (e as Error).message.replaceAll(userHome(), '~') }
  } finally {
    clearTimeout(timer)
  }
}
/** The same reading for all who ask while it goes on. */
function shared<R>(read: (go: Go) => Promise<R>): (go: Go) => Promise<R> {
  let going: Promise<R> | undefined
  return (go) => (going ??= read(go).finally(() => (going = undefined)))
}

/** PH65: of the cluster chosen in Atril, else kubectl's; its words go without its detail, that says where things are. */
const pods = shared(async (go): Promise<PhonePods> => {
  const [all, { podsCluster }] = await Promise.all([go<Clusters>('pods:clusters'), go<UiState>('ui:get')])
  if ('trouble' in all) {
    const words = podsTrouble(t, all.trouble, 'kubectl')
    if (all.trouble === 'no-kubectl' || all.trouble === 'no-cluster') return { none: words }
    throw new Error(words)
  }
  const cluster = all.names.find((n) => n === podsCluster) ?? all.current
  if (!cluster) return { none: t('No cluster is chosen: choose one in Atril, on your Mac.') }
  const got = await go<PodList>('pods:list', cluster)
  if ('trouble' in got) throw new Error(podsTrouble(t, got.trouble, cluster))
  return { cluster, pods: got.pods.map((p) => ({ ns: p.ns, name: p.name, state: p.state, words: podState(t, p), restarts: p.restarts })) }
})

/** The open works that are theirs, as the board has them: not the reviews. */
async function ownWorks(go: Go): Promise<WorkspaceView[]> {
  const works = await go<Listed<WorkspaceView>>('ws:list')
  if (!Array.isArray(works)) throw new Error(works.problem.error)
  return works.filter((w) => w.mode !== 'review')
}
function reportOf(go: Go, w: WorkspaceView): Promise<QaReport | null> {
  return go<QaReport | null>('qa:report', w.id)
}

async function countPods(go: Go): Promise<{ well: number; down: number } | { none: string }> {
  const got = await pods(go)
  if ('none' in got) return got
  const count = (state: PodState): number => got.pods.filter((p) => p.state === state).length
  return { well: count('well'), down: count('down') }
}
/** Each work with its report, that both the tests and the board look at: read once. */
type Reports = Promise<{ w: WorkspaceView; said: Promise<QaReport | null> }[]>
async function countTests(reports: Reports): Promise<{ works: number; pass: number; fail: number }> {
  const all = (await Promise.all((await reports).map((r) => r.said))).flatMap((r) => (r?.entries.length ? [r.entries] : []))
  const count = (status: QaEntry['status']): number => all.flat().filter((e) => e.status === status).length
  return { works: all.length, pass: count('pass'), fail: count('fail') }
}
async function columns(go: Go, reports: Reports): Promise<{ at: Record<string, Exclude<Column, 'todo'>> }> {
  const states = await go<Record<string, AgentState>>('status:list')
  const placed = (await reports).map(async ({ w, said: reading }) => {
    const none = (): undefined => undefined
    const [tried, said, flow] = await Promise.all([go<QaStatus | null>('qa:status', w.id).catch(none), reading.catch(none), go<FlowStage | null>('flow:get', w.id).catch(none)])
    return [w.id, columnOf({ merged: w.merged === true, state: stateOf(states, w), stage: flow?.stage, live: tried?.live === true, tested: !!said?.entries.length })] as const
  })
  return { at: Object.fromEntries(await Promise.all(placed)) }
}
async function plan(go: Go): Promise<{ now: UsageWindow; week: UsageWindow; since?: number }> {
  const got = await go<UsageResult>('usage:last')
  if ('error' in got) throw new Error(got.error)
  return { now: got.fiveHour, week: got.sevenDay, ...(got.stale && { since: got.stale.since }) }
}
/** PH65. */
const more = shared(async (go): Promise<PhoneMore> => {
  const reports = ownWorks(go).then((all) => all.map((w) => ({ w, said: reportOf(go, w) })))
  const [unread, tests, board, left] = await Promise.all([
    part(go<Notice[]>('notices:list').then((all) => ({ unread: all.filter((n) => !n.read).length }))),
    part(countTests(reports)),
    part(columns(go, reports)),
    part(plan(go))
  ])
  return { notices: unread, tests, board, plan: left }
})

const NOTICES = 50
/** PH66. */
async function notices(go: Go): Promise<PhoneNotice[]> {
  const [all, works] = await Promise.all([go<Notice[]>('notices:list'), go<Listed<WorkspaceView>>('ws:list')])
  const open = Array.isArray(works) ? works : []
  return all
    .toSorted((a, b) => b.at - a.at)
    .slice(0, NOTICES)
    .map((n) => {
      const { tag, words, detail: how } = noticeWords(t, n, getLang())
      // P38: with why it fell, once Claude has looked.
      const detail = [how, n.vars?.['looks']].filter(Boolean).join('. ')
      const path = open.find((w) => w.id === n.workspaceId)?.path
      // Of a work that is closed it is not known where it was: only the names of its files.
      const near = (text: string): string => (path ? nearOf(path)(text) : nearOf(path)(text).replace(/~\/(?:[^\s/]+\/)+/g, '…/'))
      return { id: n.id, at: n.at, read: n.read, tag, words: near(words), ...(detail && { detail: near(detail) }), ...(n.workspaceId && { work: n.workspaceId }), ...(n.url && { mr: n.url }) }
    })
}

function worst({ status }: QaEntry): number {
  return status === 'fail' ? 0 : status === 'untested' ? 1 : 2
}
async function tests(go: Go): Promise<PhoneTests[]> {
  const all = await Promise.all((await ownWorks(go)).map(async (w) => ({ w, said: await reportOf(go, w) })))
  return all.flatMap(({ w, said }) => {
    if (!said?.entries.length) return []
    const near = nearOf(w.path)
    const { target, criteria, entries } = said
    return [
      {
        work: w.id,
        title: w.title ?? w.branch,
        project: w.repoId,
        on: target ? [target.platform, ...(target.others ?? []).filter((o) => o.on).map((o) => o.platform)] : [],
        entries: entries.toSorted((a, b) => worst(a) - worst(b)).map(({ id, status, note }) => ({ id, status, text: near(criteria.find((c) => c.id === id)?.text ?? ''), note: near(note) }))
      }
    ]
  })
}

const words = (n: number) => (args: unknown[]): boolean => args.length === n && args.every((a) => typeof a === 'string')
const thing = (v: unknown): boolean => typeof v === 'object' && v !== null
/** PH5: all that a phone can ask for. */
export const OPS: ReadonlyMap<unknown, Op> = new Map<unknown, Op>([
  ['now', { takes: words(0), run: now }],
  ['answer', { takes: ([work, seen, choice, ...rest]) => typeof work === 'string' && thing(seen) && thing(choice) && !rest.length, run: answer }],
  ['page', { takes: words(2), run: page }],
  ['write', { takes: ([work, seen, text, ...rest]) => typeof work === 'string' && typeof seen === 'object' && typeof text === 'string' && !rest.length, run: write }],
  ['projects', { takes: words(0), run: projects }],
  ['start', { takes: ([own, ...rest]) => typeof own === 'boolean' && words(2)(rest), run: (go, own: boolean, project: string, text: string) => start(go, project, text, own) }],
  ['pause', { takes: words(1), run: (go, work: string) => go<QuickAnswer>('status:pause', work) }],
  ['resume', { takes: words(1), run: (go, work: string) => go<QuickAnswer>('status:resume', work) }],
  ['context', { takes: words(1), run: (go, work: string) => go<ContextReading | null>('cost:context', work) }],
  ['compact', { takes: words(1), run: (go, work: string) => go<QuickAnswer>('status:compact', work) }],
  ['changes', { takes: words(1), run: changes }],
  ['file', { takes: words(2), run: file }],
  ['repos', { takes: words(1), run: repos }],
  ['open', { takes: words(1), run: open }],
  ['find', { takes: words(1), run: (go, name: string) => go<FileFound[]>('files:find', name) }],
  ['read', { takes: words(1), run: (go, path: string) => go<FileRead>('files:read', path) }],
  ['bot-answer', { takes: ([answers, ...rest]) => thing(answers) && Object.values(answers as object).every((a) => Array.isArray(a) && words(a.length)(a)) && words(2)(rest), run: (go, answers: Record<string, string[]>, bot: string, request: string) => go<BotResult>('bots:answer', bot, request, answers) }],
  ['bot-allow', { takes: ([yes, ...rest]) => typeof yes === 'boolean' && words(2)(rest), run: (go, yes: boolean, bot: string, request: string) => allow(go, bot, request, yes) }],
  ['bot', { takes: words(1), run: bot }],
  ['bot-say', { takes: words(2), run: (go, bot: string, text: string) => go<BotResult>('bots:send', bot, text) }],
  // PH63: on the Mac it is copied and OpenBot opens, as when it is asked for there.
  ['bot-new', { takes: ([draft, ...rest]) => thing(draft) && !rest.length, run: (go, draft: BotDraft) => go<BotResult>('bots:new', draft) }],
  ['bot-forget', { takes: words(0), run: (go) => go<BotResult>('bots:forget-new') }],
  ['bot-guess', { takes: words(1), run: (go, text: string) => go<BotLabel | null>('bots:guess', text) }],
  ['team', { takes: words(1), run: team }],
  ['more', { takes: words(0), run: more }],
  // Apart: a cluster that does not answer keeps nothing else waiting.
  ['pods-count', { takes: words(0), run: (go) => part(countPods(go)) }],
  ['notices', { takes: words(0), run: notices }],
  ['read-notices', { takes: ([ids, ...rest]) => Array.isArray(ids) && words(ids.length)(ids) && !rest.length, run: async (go, ids: string[]) => !!(await go<Notice[]>('notices:markRead', ids)) }],
  ['pods', { takes: words(0), run: pods }],
  ['tests', { takes: words(0), run: tests }],
  ['mrs', { takes: words(0), run: mrs }],
  ['mr', { takes: words(1), run: mr }],
  ['reply', { takes: words(3), run: (go, url: string, thread: string, text: string) => go<MrReply>('mr:reply', url, thread, text) }],
  ['suggest', { takes: words(3), run: (go, url: string, thread: string, hint: string) => go<MrSuggestResult>('mr:suggest', url, thread, hint) }],
  // PH32: the page has asked, and this is the yes.
  ['approve', { takes: words(2), run: (go, url: string, head: string) => go<MrActResult>('mr:approve', url, head, true) }]
])
