import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { vi } from 'vitest'
import { Icon, type IconName } from './components/Icon'
import type { BackgroundTask, KeyKept, AsideAnswer, AutomationResult, ScriptTried, ScriptWritten, FoundFile, Asked, PodCompare, PodLeft, PodLogs, PodsProblem, PodRollout, PodUsage, PodBrief, PodChange, KubeState, PodWatch, PodWhy, DictationAnswer, DictationId, DictationModel, DictationState, Heard, DoorState, Clusters, PhoneDoor, PodDetail, PodList, PodThing, Line, WorkRefusal, BranchProject, ChatFinds, KeptAnswer, KeptMessage, AddressAnswer, CloneAnswer, ForgeRepos, BackList, BackResult, TeamMember, Tune, ActivityLine, ChatNews, ChatPage, ChatSaid, CodeChange, WorkFile, WorkMedia, AwaySummary, ContextReading, SubagentEntry, SubagentLine, AddRepoResult, Notice, FileChange, FlowBoxes, FlowDocs, NewTests, ToJiraResult, OutPlaces, SplitCreated, SplitError, SplitPiece, SplitProposal, ProofVideo, ForgeId, ForgeStatus, Given, Mode, MrDraft, PathProblem, MrDrafts, MrDraftsResult, MrFixCiResult, MrResolveResult, MrLists, MrMergeResult, MrPage, MrReply, MrScoreState, MrThreads, MrWork, NotifyPatch, RefineResult, NotifyPermission, SkillsList, SkillsUsage, NotifySettings, AgentState, StateProblem, QaBugResult, QaLaunchResult, QaLive, QaPointed, QaManualRequest, QaMr, QaPrepared, QaPublishResult, QaReport, QaPair, QaResult, QaStatus, QaTargets, AtrilApi, RemoveResult, QuickAnswer, AgentWait, RadarHit, FlowStage, HistoryEntry, IdeaJiraResult, IdeaResult, LinkCard, LibrettoCounts, LibrettoState, JiraIssue, JiraSettingsStatus, MenuAction, PlaceResult, NextItem, StartProposalResult, StartRequest, StartResult, RepoResult, RepoView, ToolReport, UiState, Spend, WorkCost, WorkReview, WorkspaceResult, WorkspaceView, WorkTree, HarnessResult, LessonsState, LibrettoInitResult, SpecCheck, BotResult, BotRoutine, Bots } from '../preload/api'
import type { DrawnFaces } from '../preload/bot-faces'
import type { BotLabel } from '../preload/bot-labels'

/** What a `Blank` block says, for its tests (W1821). */
export function blankSays(block: Element) {
  const texts = (from: Element, what: string): string[] => [...from.querySelectorAll(what)].map((e) => e.textContent ?? '')
  return {
    icon: block.querySelector('.blank-icon svg')?.innerHTML,
    words: texts(block, 'h2, p'),
    buttons: [...block.querySelectorAll('button')].map((b) => `${b.textContent} .${b.className}`),
    rows: [...block.querySelectorAll('li')].map((li) => [...li.querySelectorAll('b, small, .tag')].map((e) => (e.classList.contains('tag') ? `${e.textContent} [${e.className}]` : (e.textContent ?? ''))))
  }
}

/** An icon's drawing, to tell which one a block shows. */
export function drawn(name: IconName): string {
  const box = document.createElement('div')
  box.innerHTML = renderToStaticMarkup(createElement(Icon, { name }))
  return box.firstElementChild!.innerHTML
}

export const workspace = (id: string, branch: string, alive = true): WorkspaceView => ({
  id,
  repoId: 'web',
  branch,
  mode: 'worktree',
  path: `/tmp/${id}`,
  baseCommit: 'abc',
  agent: 'claude',
  session: `atril-${id}`,
  paneId: '%1',
  alive
})

export const issue = (key: string, group: JiraIssue['group'], summary = `Resumen de ${key}`): JiraIssue => ({
  key,
  summary,
  type: 'Story',
  status: group === 'todo' ? 'To Do' : group === 'doing' ? 'In Progress' : 'Code Review',
  statusId: group,
  project: 'PF',
  components: [],
  repoId: 'web',
  group
})

/** The three models of dictation, none here unless said. */
export const dictationState = (chosen: DictationState['chosen'] = null, over: { [id in DictationId]?: Partial<DictationModel> } = {}): DictationState => ({
  models: [
    { id: 'parakeet', name: 'Parakeet v3', good: 'La más rápida', by: 'NVIDIA · CC BY 4.0', size: 739_508_576, state: 'missing', ...over.parakeet },
    { id: 'whisper-small', name: 'Whisper small', good: 'La más ligera', size: 269_751_136, state: 'missing', ...over['whisper-small'] },
    { id: 'whisper-turbo', name: 'Whisper turbo', good: 'La más precisa', size: 886_381_728, state: 'missing', ...over['whisper-turbo'] }
  ],
  chosen
})

interface Options {
  dictation?: DictationState
  ui?: Partial<UiState>
  workspaces?: WorkspaceView[]
  states?: Record<string, AgentState>
  issues?: JiraIssue[]
  /** Jira not connected: the inbox answers «unconfigured» (I3). */
  noJira?: boolean
  /** What flow.docs answers; tests mutate it and call pushFlow to simulate the agent writing. */
  docs?: FlowDocs | null
  /** The branch's changed files: only their lines feed the default total of flow.boxes. */
  changes?: FileChange[]
  /** What flow.boxes answers; without it, no boxes and the total of `changes`. */
  boxes?: FlowBoxes
  /** What flow.boxDiff answers. */
  boxDiff?: string
  tests?: NewTests | null
  /** Connected forges, by id; missing means not connected. */
  forges?: Partial<Record<ForgeId, ForgeStatus>>
  /** What the folder picker answers when the person adds a repo. */
  addRepo?: (AddRepoResult & { path: string }) | null
  /** What repos.addPath answers for the typed text; missing means a repo added at that text. */
  addPath?: (text: string) => Promise<(AddRepoResult & { path: string }) | PathProblem>
  repos?: RepoView[]
  /** What repos.carrySuggest answers per repo id; missing means none. */
  carrySuggest?: Record<string, string[] | { error: string; detail: string }>
  /** What repos.setCarry answers instead of saving (a refusal or a damaged file). */
  setCarry?: { error: string } | { problem: StateProblem }
  /** What harness.get answers per repo id; a function lets a test hold a reply back. Missing means unknown. */
  harness?: Record<string, HarnessResult> | ((repoId: string) => Promise<HarnessResult>)
  nextup?: NextItem[]
  /** What proposeStart answers; start answers with a workspace named after the key. */
  proposal?: StartProposalResult
  flow?: FlowStage
  /** What flow.get answers per workspace id; missing falls back to `flow`. */
  flows?: Record<string, FlowStage>
  /** Newest first, per workspace id. */
  activity?: Record<string, ActivityLine[]>
  /** W890: what away.visit answers; none means no card. */
  away?: (id: string | null) => Promise<AwaySummary | null>
  /** W1918: what away.last answers; none means none was ever open. */
  lastOpen?: (ids: string[]) => Promise<string | null>
  /** What status.wait answers per workspace id; missing means not waiting. */
  waits?: Record<string, AgentWait>
  background?: Record<string, BackgroundTask[]>
  /** What status.answer answers; missing means sent. */
  answer?: QuickAnswer
  /** Subagent entries per workspace id. */
  subagents?: Record<string, SubagentEntry[]>
  /** What radar.get answers; tests may mutate it between polls. Missing means no collisions. */
  radar?: Record<string, RadarHit[]>
  /** What radar.outside answers; tests may mutate it between polls. Missing means every work keeps to its plan. */
  outside?: Record<string, string[]>
  /** What cost.get answers per workspace id; missing means no transcript. */
  costs?: Record<string, WorkCost | null>
  /** What cost.spend answers; missing means nothing was used. */
  spend?: { today: Spend; week: Spend }
  /** What cost.context answers per workspace id; missing means no reading. */
  contexts?: Record<string, ContextReading | null>
  /** W1538: what each work can go back to. */
  back?: Record<string, BackList>
  /** What status.compact answers; missing means sent. */
  compact?: (id: string) => Promise<QuickAnswer>
  /** What history.list answers, newest first. */
  history?: HistoryEntry[]
  /** What qa.status answers per workspace id; missing means an unclassified project. */
  qa?: Record<string, QaStatus | null>
  /** What qa.launch answers; by default it succeeds and the QA pane lives. */
  qaLaunch?: QaLaunchResult
  /** What qa.report answers per workspace id; missing means the workspace is gone. */
  qaReports?: Record<string, QaReport | null>
  /** What qa.retest answers; by default it succeeds. */
  qaRetest?: QaResult
  /** What qa.bug answers; by default Jira makes QA-1. */
  qaBug?: QaBugResult
  /** What flow.proof answers per workspace id; missing means no MR. */
  reviews?: Record<string, WorkReview>
  proofs?: Record<string, ProofVideo>
  /** What qa.mrFor answers per workspace id; missing means no MR. */
  qaMrs?: Record<string, QaMr>
  /** What qa.publish answers; by default it reaches the workspace's MR. */
  qaPublish?: (id: string, token?: string) => Promise<QaPublishResult>
  /** What qa.preparePublish answers; by default no shots (no rows, no token). */
  qaPrepare?: (id: string) => Promise<QaPrepared>
  /** What subagents.team answers per workspace id. */
  team?: Record<string, TeamMember[]>
  /** What subagents.log answers per subagent id. */
  subagentLogs?: Record<string, SubagentLine[]>
  /** The last page of each work's conversation, and older pages by cursor. */
  chat?: Record<string, ChatPage>
  chatPages?: Record<string, ChatPage>
  /** What `chat.shot` and `chat.media` answer, by reference and by path. */
  shots?: Record<string, string>
  media?: Record<string, WorkMedia>
  /** What `chat.names` answers, by work. */
  names?: Record<string, string[]>
  /** The files a message names that are there. */
  found?: Record<string, FoundFile>
  /** Each work's changed files; what `code.file` answers, by path. */
  code?: Record<string, CodeChange[]>
  codeFiles?: Record<string, WorkFile>
  /** What mr.list answers; missing means no forge connected. */
  mrs?: MrLists
  /** What split.propose answers; missing means one piece. */
  split?: (key: string) => SplitProposal | SplitError | Promise<SplitProposal | SplitError>
  /** What refine.ask answers; a function answers per call; missing means three questions. */
  refine?: RefineResult | ((text: string) => Promise<RefineResult>)
  /** What mr.scoreOf answers per URL; missing means never scored. */
  scores?: Record<string, MrScoreState>
  /** What mr.threads answers per URL; missing means no threads. */
  threads?: Record<string, MrThreads>
  /** What mr.branches answers (M83). */
  branches?: BranchProject[]
  /** What mr.draftsOf answers per URL; missing means no review yet. The lens actions change it in place. */
  drafts?: Record<string, MrDrafts>
  /** What mr.review answers per URL (stored unless it is an error); missing means no findings. */
  review?: Record<string, MrDraftsResult>
  /** What mr.workFor answers per URL; missing means no registered repo. */
  work?: Record<string, MrWork>
  /** What mr.openWork answers per URL; missing means a new live workspace on branch «mr». */
  openWork?: Record<string, WorkspaceResult>
  /** What mr.page answers per URL; a function answers per call (it may throw); missing means an empty diff. */
  pages?: Record<string, MrPage | (() => Promise<MrPage>)>
  /** What mr.merge answers per URL; missing means merged. */
  merges?: Record<string, MrMergeResult | (() => Promise<MrMergeResult>)>
  /** What mr.ciAgent answers per URL (the agent's branch); missing means no agent. */
  ciAgents?: Record<string, string>
  /** What notices.closable answers per notice id; missing means no work to close. */
  closable?: Record<string, string>
  /** The stored notices, newest first; markRead changes them in place. */
  notices?: Notice[]
  /** What libretto.state answers per repo id; missing means a repo without Libretto. */
  libretto?: Record<string, LibrettoState>
  /** What libretto.queue and libretto.start answer; missing means done (start opens a live workspace on feat/<name>). */
  librettoQueue?: { name: string } | { error: string }
  librettoStart?: WorkspaceResult
  /** What libretto.specs answers per call; missing means «al día». */
  librettoSpecs?: SpecCheck | ((repoId: string) => Promise<SpecCheck>)
  /** What libretto.init answers; missing means done, and the repo then reads as an empty Libretto. */
  librettoInit?: LibrettoInitResult
  /** What libretto.lessons answers per repo id; missing means no lessons. */
  lessons?: Record<string, LessonsState>
  /** The stored notification settings over the defaults; notify.set merges into them as main does (V8). */
  notify?: Partial<NotifySettings>
  /** What notify.permission answers; missing means «no lo sé». */
  notifyPermission?: NotifyPermission
  /** What settings.jira.status answers; missing means a saved token. */
  jira?: JiraSettingsStatus
  /** What the doctor answers; missing means every tool is installed. */
  doctor?: ToolReport[]
  /** What workspaces.remove answers per workspace id; missing means removed. */
  remove?: Record<string, RemoveResult>
  /** What workspaces.reopen answers per id; missing means reopened (the work turns alive). */
  reopen?: Record<string, WorkspaceResult>
  tune?: (id: string, choice: Tune) => { ok: true } | { error: string }
  /** What workspaces.list answers when workspaces.json is damaged (W145). */
  wsProblem?: StateProblem
  /** What repos.list and setOverride answer when repos.json is damaged (S33). */
  reposProblem?: StateProblem
  /** What repos.remove answers per id; missing means removed. */
  removeRepo?: Record<string, RepoResult>
  /** What skills.list answers per repo id ('' without one), or a function of the repo id; missing means none. */
  skills?: Record<string, SkillsList> | ((repoId?: string) => Promise<SkillsList>)
  /** What skills.usage answers, or a function; missing means nothing used. */
  skillsUsage?: SkillsUsage | (() => Promise<SkillsUsage>)
  /** What repos.relocate answers per id; missing means found again (health turns ok). */
  relocateRepo?: Record<string, RepoResult | null>
}

// Loose on purpose: tests keep their own stubs, which may answer partial shapes or stub a member the
// API no longer has (term.input) to prove nobody calls it.
type DeepPartial<T> = { [K in keyof T]?: T[K] extends (...a: never[]) => unknown ? (...a: never[]) => unknown : DeepPartial<T[K]> } & Record<string, unknown>

const isPlain = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** `over` laid on `base`: objects merge, anything else (functions included) replaces. */
function merge(base: object, over: object): Record<string, unknown> {
  const out: Record<string, unknown> = { ...base }
  for (const [k, v] of Object.entries(over)) {
    const was = out[k]
    out[k] = isPlain(v) && isPlain(was) ? merge(was, v) : v
  }
  return out
}

/** ui.json lives in `stored`; pass the same object to a second mock to simulate a restart.
 * `over` replaces single members of the full mock, for a test that needs its own stubs. */
const NO_SPEND: Spend = { reread: 0, fresh: 0, written: 0, usd: null, unpriced: false, works: [] }

export function mockApi(o: Options = {}, stored: UiState = { tutorialSeen: true, theme: 'auto', folded: {} }, over?: DeepPartial<AtrilApi>) {
  Object.assign(stored, o.ui)
  // W1470: most tests are about the terminal; the chat's own ask for it.
  if (!o.chat) stored.folded = { terminal: false, ...stored.folded }
  const menu = new Set<(a: MenuAction) => void>()
  let notified: ((id: string) => void) | undefined
  const stateListeners = new Set<(id: string, state: AgentState) => void>()
  const activityListeners = new Set<(id: string, lines: ActivityLine[]) => void>()
  const subagentListeners = new Set<(id: string, entries: SubagentEntry[]) => void>()
  const chatListeners = new Set<(id: string, news: ChatNews) => void>()
  const leaveListeners = new Set<(asked: Asked[]) => void>()
  const dictationListeners = new Set<(state: DictationState) => void>()
  const dictation = o.dictation ?? dictationState()
  const costListeners = new Set<(id: string, cost: WorkCost | null) => void>()
  const contextListeners = new Set<(id: string, reading: ContextReading | null) => void>()
  const historyListeners = new Set<(entries: HistoryEntry[]) => void>()
  const flowListeners = new Set<(id: string, stage: FlowStage) => void>()
  const scoreListeners = new Set<(url: string, state: MrScoreState) => void>()
  const drafts = new Map(Object.entries(o.drafts ?? {}))
  const opened: WorkspaceView[] = []
  const gone = new Set<string>()
  const revived = new Set<string>()
  const reposGone = new Set<string>()
  const relocated = new Set<string>()
  const changeDrafts = (url: string, f: (d: MrDraft[]) => MrDraft[]): MrDraftsResult => {
    const next: MrDrafts = { ...(drafts.get(url) ?? { stale: false, canSend: false, drafts: [] }), drafts: [] }
    next.drafts = f(drafts.get(url)?.drafts ?? [])
    drafts.set(url, next)
    return next
  }
  const noticeListeners = new Set<(items: Notice[]) => void>()
  let notices = o.notices ?? []
  const notifySettings: NotifySettings = {
    idleMinutes: 15,
    focus: true,
    group: true,
    quiet: { on: false, from: '19:00', to: '09:00', days: ['sat', 'sun'] },
    ...o.notify,
    types: { ask: 'mac', done: 'mac', stopped: 'mac', idle: 'list', radar: 'list', qa: 'mac', review: 'list', comment: 'list', ci: 'mac', cipass: 'list', merged: 'list', following: 'list', opened: 'list', quota: 'mac', auto: 'mac', bot: 'mac', ...o.notify?.types, leave: 'mac', pod: 'mac' }
  }
  // The mock is a Spanish Mac: Sistema resolves to Spanish, as main would there.
  const withLang = (): UiState => ({ ...stored, folded: { ...stored.folded }, lang: stored.language === 'en' ? 'en' : 'es' })
  const ui = {
    get: vi.fn(async () => withLang()),
    set: vi.fn(async (p: Partial<UiState>) => {
      Object.assign(stored, p, { folded: { ...stored.folded, ...p.folded } }, p.bigDismissed && { bigDismissed: { ...stored.bigDismissed, ...p.bigDismissed } }, p.assumedOk && { assumedOk: { ...stored.assumedOk, ...p.assumedOk } }, p.reviewed && { reviewed: { ...stored.reviewed, ...p.reviewed } }, p.seen && { seen: { ...stored.seen, ...p.seen } })
      return withLang()
    })
  }
  const off = (): void => {}
  const qa = new Map(Object.entries(o.qa ?? {}))
  const reports = new Map(Object.entries(o.qaReports ?? {}))
  const targetsOf = (id: string): QaTargets => {
    const r = reports.get(id)
    return { targets: r?.targets ?? [], chosen: r?.target?.key ?? null, note: r?.note ?? null }
  }
  const setLive = (id: string, live: boolean): void => {
    const q = qa.get(id)
    if (q) qa.set(id, { ...q, live })
  }
  const api = {
    zoom: vi.fn(),
    ui,
    menu: {
      setState: vi.fn(),
      setNext: vi.fn(),
      setFocus: vi.fn(),
      setOverview: vi.fn(),
      setBig: vi.fn(),
      onAction: vi.fn((cb: (a: MenuAction) => void) => {
        menu.add(cb)
        return () => {
          menu.delete(cb)
          off()
        }
      })
    },
    doctor: async () => o.doctor ?? [],
    installTool: vi.fn(async () => ({ ok: true as const })),
    workspaces: {
      list: async () => o.wsProblem ? { problem: o.wsProblem } : [...(o.workspaces ?? []), ...opened].filter((w) => !gone.has(w.id)).map((w) => (revived.has(w.id) ? { ...w, alive: true } : w)),
      open: vi.fn(async (_repo: string, branch: string): Promise<WorkspaceResult> => ({ workspace: workspace('own00001', branch) })),
      remove: vi.fn(async (id: string): Promise<RemoveResult> => {
        const r = o.remove?.[id] ?? { ok: true }
        if ('ok' in r) gone.add(id)
        return r
      }),
      forget: vi.fn(async (id: string): Promise<RemoveResult> => {
        gone.add(id)
        return { ok: true }
      }),
      tune: vi.fn(async (id: string, choice: Tune): Promise<{ ok: true } | { error: string }> => (o.tune ? o.tune(id, choice) : { ok: true })),
      reopen: vi.fn(async (id: string): Promise<WorkspaceResult> => {
        const r = o.reopen?.[id] ?? { workspace: { ...(o.workspaces ?? []).find((w) => w.id === id)!, alive: true } }
        if ('workspace' in r) revived.add(id)
        return r
      }),
      terminal: vi.fn(async () => ({ ok: true as const })),
      cleanup: vi.fn(async (): Promise<void> => undefined),
      trees: vi.fn(async (): Promise<Record<string, WorkTree[]>> => ({})),
      revealTree: vi.fn(async () => true)
    },
    harness: {
      get: vi.fn(async (repoId: string): Promise<HarnessResult> =>
        typeof o.harness === 'function' ? o.harness(repoId) : (o.harness?.[repoId] ?? { error: 'unknown' })
      ),
      doc: vi.fn(async () => true)
    },
    repos: {
      list: async () =>
        o.reposProblem ? { problem: o.reposProblem } : (o.repos ?? []).filter((r) => !reposGone.has(r.id)).map((r) => (relocated.has(r.id) ? { ...r, health: 'ok' as const } : r)),
      remove: vi.fn(async (id: string): Promise<RepoResult> => {
        const r = o.removeRepo?.[id] ?? { ok: true as const }
        if ('ok' in r) reposGone.add(id)
        return r
      }),
      relocate: vi.fn(async (id: string): Promise<RepoResult | null> => {
        const r = o.relocateRepo?.[id] === undefined ? { ok: true as const } : o.relocateRepo[id]
        if (r && 'ok' in r) relocated.add(id)
        return r
      }),
      add: vi.fn(async () => o.addRepo ?? null),
      addWithId: vi.fn(async (path: string, id: string): Promise<AddRepoResult> => ({ repo: { id, path, mode: 'worktree', reason: '', health: 'ok' } })),
      addPath: vi.fn(async (text: string) =>
        o.addPath ? o.addPath(text) : { repo: { id: 'added', path: text, mode: 'worktree' as const, reason: '', health: 'ok' as const }, path: text }
      ),
      setOverride: vi.fn(async (id: string, mode: Mode | null): Promise<RepoView[]> =>
        (o.repos ?? []).map((r) => (r.id === id ? { ...r, ...(mode ? { override: mode } : { override: undefined }) } : r))
      ),
      setCarry: vi.fn(async (id: string, files: string[]) => {
        if (o.setCarry) return o.setCarry
        o.repos = (o.repos ?? []).map((r) => (r.id === id ? { ...r, carry: files } : r))
        return o.repos
      }),
      carrySuggest: vi.fn(async (id: string) => o.carrySuggest?.[id] ?? [])
    },
    nextup: { get: async () => o.nextup ?? [], onChange: () => off },
    jira: {
      place: vi.fn(async (): Promise<PlaceResult> => ({ error: 'no' })),
      proposeStart: vi.fn(async () => o.proposal ?? { command: 'claude' }),
      start: vi.fn(async (req: StartRequest): Promise<StartResult> => ({ workspace: workspace('started1', req.branch) })),
      inbox: async () => {
        if (o.noJira) return { error: 'unconfigured' }
        const issues = o.issues ?? []
        const titles = { todo: 'Por empezar', doing: 'En curso', review: 'En revisión y despliegue' }
        const groups = (['todo', 'doing', 'review'] as const).map((id) => ({ id, title: titles[id], folded: id === 'review', keys: issues.filter((i) => i.group === id).map((i) => i.key) }))
        return { issues, groups: groups.filter((g) => g.keys.length > 0) }
      }
    },
    automations: {
      get: vi.fn(async () => ({ items: [], runs: [], limit: 50, week: 10 })),
      save: vi.fn(async () => ({ ok: true as const })),
      turn: vi.fn(async () => ({ ok: true as const })),
      remove: vi.fn(async () => ({ ok: true as const })),
      run: vi.fn(async () => ({ ok: true as const })),
      limit: vi.fn(async () => ({ ok: true as const })),
      clean: vi.fn(async () => ({ ok: true as const })),
      approve: vi.fn(async (): Promise<AutomationResult> => ({ ok: true })),
      tryScript: vi.fn(async (): Promise<ScriptTried> => ({ ok: true, lines: [] })),
      writeScript: vi.fn(async (): Promise<ScriptWritten> => ({ script: 'echo' })),
      line: {
        get: vi.fn(async (): Promise<Line> => ({ tasks: [], on: false })),
        add: vi.fn(async () => ({ ok: true as const })),
        move: vi.fn(async () => ({ ok: true as const })),
        remove: vi.fn(async () => ({ ok: true as const })),
        turn: vi.fn(async (on: boolean) => on)
      },
      onChange: vi.fn(() => () => {})
    },
    bots: {
      get: vi.fn(async (): Promise<Bots> => ({ state: 'missing' })),
      watch: vi.fn(),
      send: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      answer: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      allow: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      routines: vi.fn(async (): Promise<BotRoutine[] | { error: string }> => []),
      addRoutine: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      turnRoutine: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      runRoutine: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      setFace: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      label: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      guess: vi.fn<(text: string) => Promise<BotLabel | null>>(async () => null),
      create: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      forgetNew: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      isNew: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      draw: vi.fn<(phrase: string) => Promise<DrawnFaces>>(async () => ({ faces: [] })),
      profile: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      instructions: vi.fn(async (): Promise<{ text: string } | { error: string }> => ({ text: '' })),
      instruct: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      open: vi.fn(async (): Promise<BotResult> => ({ ok: true })),
      onChange: vi.fn(() => () => {})
    },
    leave: {
      list: vi.fn(async (): Promise<Asked[]> => []),
      answer: vi.fn(async () => undefined),
      onChange: vi.fn((cb: (asked: Asked[]) => void) => (leaveListeners.add(cb), () => void leaveListeners.delete(cb)))
    },
    dictation: {
      get: vi.fn(async (): Promise<DictationState> => dictation),
      download: vi.fn(async (): Promise<DictationAnswer> => dictation),
      cancel: vi.fn(async (): Promise<DictationAnswer> => dictation),
      use: vi.fn(async (): Promise<DictationAnswer> => dictation),
      remove: vi.fn(async (): Promise<DictationAnswer> => dictation),
      hear: vi.fn(async (): Promise<Heard> => ({ text: '' })),
      discard: vi.fn(async () => undefined),
      openPrivacy: vi.fn(async () => undefined),
      onChange: vi.fn((cb: (state: DictationState) => void) => (dictationListeners.add(cb), () => void dictationListeners.delete(cb)))
    },
    mcp: {
      get: vi.fn(async (): Promise<DoorState> => ({ on: false, acts: false, address: 'http://127.0.0.1:47800/mcp' })),
      turn: vi.fn(async (on: boolean): Promise<DoorState> => ({ on, acts: false, address: 'http://127.0.0.1:47800/mcp' })),
      acts: vi.fn(async (acts: boolean): Promise<DoorState> => ({ on: true, acts, address: 'http://127.0.0.1:47800/mcp' })),
      renew: vi.fn(async (): Promise<DoorState> => ({ on: true, acts: false, address: 'http://127.0.0.1:47800/mcp' })),
      copy: vi.fn(async () => true)
    },
    phone: {
      get: vi.fn(async (): Promise<PhoneDoor> => ({ on: false, phones: [] })),
      turn: vi.fn(async (on: boolean): Promise<PhoneDoor> => ({ on, phones: [] })),
      code: vi.fn(async (): Promise<PhoneDoor> => ({ on: true, phones: [] })),
      remove: vi.fn(async (): Promise<PhoneDoor> => ({ on: true, phones: [] }))
    },
    pods: {
      clusters: vi.fn(async (): Promise<Clusters> => ({ trouble: 'no-kubectl', detail: '' })),
      list: vi.fn(async (): Promise<PodList> => ({ pods: [], only: false })),
      detail: vi.fn(async (): Promise<PodDetail> => ({ lines: [], events: [] })),
      check: vi.fn(async (): Promise<KubeState> => 'in'),
      signIn: vi.fn(async () => undefined),
      watched: vi.fn(async (): Promise<PodWatch> => ({ things: [], why: false })),
      watch: vi.fn(async (thing: PodThing, on: boolean): Promise<PodWatch> => ({ things: on ? [thing] : [], why: false })),
      turnWhy: vi.fn(async (why: boolean): Promise<PodWatch> => ({ things: [], why })),
      why: vi.fn(async (): Promise<PodWhy> => ({ looks: 'Falta DB_POOL_MAX.', first: 'Mira su configuración.' })),
      onWatched: vi.fn(() => () => undefined),
      change: vi.fn(async (): Promise<PodChange> => null),
      usage: vi.fn(async (): Promise<PodUsage> => ({ containers: [] })),
      rollouts: vi.fn(async (): Promise<PodRollout[]> => []),
      compare: vi.fn(async (): Promise<PodCompare> => ({ spaces: [[], []], only: [false, false], rows: [] })),
      left: vi.fn(async (): Promise<PodLeft | 'nowhere'> => 'nowhere'),
      logs: vi.fn(async (): Promise<PodLogs | PodsProblem> => ({ pods: 1, read: 1, more: false, wrong: [], kinds: 0, groups: [], lines: [] })),
      brief: vi.fn(async (): Promise<PodBrief> => ({ text: 'api' })),
      install: vi.fn(async () => undefined)
    },
    open: {
      places: vi.fn(async () => ({ near: [], folder: '/r' })),
      repos: vi.fn(async (): Promise<ForgeRepos> => ({ unconnected: true })),
      address: vi.fn(async (): Promise<AddressAnswer> => ({ name: 'acme/shop' })),
      clone: vi.fn(async (): Promise<CloneAnswer> => ({ id: 'cloned' })),
      talk: vi.fn(async (): Promise<WorkspaceResult> => ({ error: '' })),
      claude: vi.fn(async (): Promise<{ ok: true } | WorkRefusal> => ({ ok: true })),
      request: vi.fn(async () => '')
    },
    forge: {
      create: vi.fn(async (req: { name: string; forge: ForgeId }) => ({ url: `https://${req.forge}.com/pau/${req.name}`, sshUrl: `git@x:pau/${req.name}.git`, path: req.name })),
      open: vi.fn(async () => undefined),
      pickFolder: vi.fn(async () => '/Users/pau/gitrepos')
    },
    mr: {
      list: vi.fn(async (): Promise<MrLists> => o.mrs ?? { connected: [], mine: [], review: [], following: [], more: { mine: [], review: [], following: [] }, errors: [] }),
      open: vi.fn(async () => undefined),
      score: vi.fn(async (): Promise<MrScoreState> => ({ state: 'queued' })),
      scoreOf: vi.fn(async (urls: string[]) => Object.fromEntries(urls.map((u) => [u, o.scores?.[u] ?? { state: 'none' }]))),
      onScoreChange: (cb: (url: string, state: MrScoreState) => void) => {
        scoreListeners.add(cb)
        return () => scoreListeners.delete(cb)
      },
      threads: vi.fn(async (url: string): Promise<MrThreads> => o.threads?.[url] ?? { threads: [], more: false }),
      reply: vi.fn(async (_url: string, _id: string, body: string): Promise<MrReply> => ({ comment: { id: 'new', author: 'pau', at: new Date().toISOString(), body } })),
      resolve: vi.fn(async (_url: string, _id: string, resolved: boolean): Promise<MrResolveResult> => ({ resolved })),
      react: vi.fn<AtrilApi['mr']['react']>(async (_url, _id, emoji, on) => ({ reactions: on ? [{ emoji, n: 1, mine: true, who: [] }] : [] })),
      suggest: vi.fn<AtrilApi['mr']['suggest']>(async () => ({ text: 'Tienes razón, lo miro.' })),
      commentLine: vi.fn<AtrilApi['mr']['commentLine']>(async () => ({ posted: true })),
      applyChange: vi.fn<AtrilApi['mr']['applyChange']>(async () => ({ done: true })),
      approve: vi.fn<AtrilApi['mr']['approve']>(async () => ({ done: true })),
      commits: vi.fn<AtrilApi['mr']['commits']>(async () => ({ commits: [] })),
      checks: vi.fn<AtrilApi['mr']['checks']>(async () => ({ checks: [] })),
      newStart: vi.fn<AtrilApi['mr']['newStart']>(async () => ({ error: 'x' })),
      newWrite: vi.fn<AtrilApi['mr']['newWrite']>(async () => ({ error: 'x' })),
      newPeople: vi.fn<AtrilApi['mr']['newPeople']>(async () => ({ people: [] })),
      newCreate: vi.fn<AtrilApi['mr']['newCreate']>(async () => ({ error: 'x' })),
      branches: vi.fn<AtrilApi['mr']['branches']>(async () => o.branches ?? []),
      branch: vi.fn<AtrilApi['mr']['branch']>(async () => null),
      updateBranch: vi.fn<AtrilApi['mr']['updateBranch']>(async () => ({ error: 'x' })),
      solveBranch: vi.fn<AtrilApi['mr']['solveBranch']>(async () => ({ error: 'x' })),
      fixLines: vi.fn<AtrilApi['mr']['fixLines']>(async () => ({ sent: 'feat/x' })),
      fixThread: vi.fn<AtrilApi['mr']['fixThread']>(async (url) => (o.ciAgents?.[url] ? { sent: o.ciAgents[url]! } : { error: 'No hay un único trabajo de esta MR abierto en Atril.', none: true })),
      review: vi.fn(async (url: string): Promise<MrDraftsResult> => {
        const r = o.review?.[url] ?? { head: 'h1', stale: false, canSend: false, drafts: [] }
        if (!('error' in r)) drafts.set(url, r)
        return r
      }),
      draftsOf: vi.fn(async (url: string): Promise<MrDraftsResult> => drafts.get(url) ?? { stale: false, canSend: false, drafts: [] }),
      publishDraft: vi.fn(async (url: string, id: string) => changeDrafts(url, (ds) => ds.map((d) => (d.id === id ? { ...d, state: 'published' as const } : d)))),
      sendDraft: vi.fn(async (url: string, id: string) => changeDrafts(url, (ds) => ds.map((d) => (d.id === id ? { ...d, state: 'sent' as const } : d)))),
      discardDraft: vi.fn(async (url: string, id: string) => changeDrafts(url, (ds) => ds.filter((d) => d.id !== id))),
      ciAgent: vi.fn(async (url: string): Promise<string | null> => o.ciAgents?.[url] ?? null),
      fixCi: vi.fn(async (url: string): Promise<MrFixCiResult> => (o.ciAgents?.[url] ? { sent: o.ciAgents[url]! } : { error: 'No hay un único trabajo de esta MR abierto en Atril.' })),
      page: vi.fn(async (url: string): Promise<MrPage> => {
        const p = o.pages?.[url]
        return typeof p === 'function' ? p() : (p ?? { files: [], reviewers: [] })
      }),
      merge: vi.fn(async (url: string): Promise<MrMergeResult> => {
        const r = o.merges?.[url]
        return typeof r === 'function' ? r() : (r ?? { merged: true })
      }),
      workFor: vi.fn(async (url: string): Promise<MrWork> => o.work?.[url] ?? { kind: 'none', reason: 'Añade el repo en Ajustes' }),
      openWork: vi.fn(async (url: string): Promise<WorkspaceResult> => {
        const r = o.openWork?.[url] ?? { workspace: workspace('mr', 'mr') }
        if ('workspace' in r) opened.push(r.workspace)
        return r
      })
    },
    notify: {
      get: vi.fn(async () => structuredClone(notifySettings)),
      set: vi.fn(async (p: NotifyPatch) => {
        Object.assign(notifySettings, { ...p, types: { ...notifySettings.types, ...p.types }, quiet: { ...notifySettings.quiet, ...p.quiet } })
        return structuredClone(notifySettings)
      }),
      test: vi.fn(async () => 'shown' as const),
      permission: vi.fn(async (): Promise<NotifyPermission> => o.notifyPermission ?? 'unknown'),
      openSystem: vi.fn(async () => undefined),
      onOpen: () => () => undefined
    },
    notices: {
      list: vi.fn(async () => notices),
      markRead: vi.fn(async (ids: string[] | 'all') => {
        notices = notices.map((n) => (ids === 'all' || ids.includes(n.id) ? { ...n, read: true } : n))
        return notices
      }),
      // As main does: the agent notices of that workspace are read and every window hears it.
      seen: vi.fn(async (id: string) => {
        notices = notices.map((n) => (n.workspaceId === id && ['ask', 'done', 'idle', 'stuck', 'agent'].includes(n.kind) ? { ...n, read: true } : n))
        noticeListeners.forEach((l) => l(notices))
        return notices
      }),
      closable: vi.fn(async (id: string) => o.closable?.[id] ?? null),
      onChange: (cb: (items: Notice[]) => void) => {
        noticeListeners.add(cb)
        return () => noticeListeners.delete(cb)
      }
    },
    settings: {
      jira: { status: async () => o.jira ?? { saved: true, account: 'Pau Sánchez', site: 'https://x.atlassian.net' } },
      forge: {
        status: vi.fn(async (f: ForgeId): Promise<ForgeStatus> => o.forges?.[f] ?? { saved: false }),
        save: vi.fn(async () => ({ account: 'pau' })),
        delete: vi.fn(async () => undefined),
        openTokenPage: vi.fn(async () => undefined)
      },
      openTokenPage: vi.fn(async () => undefined),
      openKeychain: vi.fn(async () => undefined)
    },
    status: {
      list: async () => o.states ?? {},
      wait: async (id: string) => o.waits?.[id] ?? null,
      background: vi.fn(async (id: string) => o.background?.[id] ?? []),
      compose: vi.fn(async (): Promise<QuickAnswer> => ({ ok: true })),
      tell: vi.fn(async (): Promise<QuickAnswer> => ({ ok: true })),
      answer: vi.fn(async (): Promise<QuickAnswer> => o.answer ?? { ok: true }),
      allowed: vi.fn(async (): Promise<string[]> => []),
      askAgain: vi.fn(async (): Promise<QuickAnswer> => ({ ok: true })),
      pause: vi.fn(async (): Promise<QuickAnswer> => ({ ok: true })),
      compact: vi.fn(async (id: string): Promise<QuickAnswer> => (o.compact ? o.compact(id) : { ok: true })),
      resume: vi.fn(async (): Promise<QuickAnswer> => ({ ok: true })),
      onChange: (cb: (id: string, state: AgentState) => void) => {
        stateListeners.add(cb)
        return () => stateListeners.delete(cb)
      },
      onOpen: (cb: (id: string) => void) => {
        notified = cb
        return off
      }
    },
    away: { visit: (id: string | null) => o.away?.(id) ?? Promise.resolve(null), last: vi.fn(async (ids: string[]) => o.lastOpen?.(ids) ?? null) },
    activity: {
      get: async (id: string) => o.activity?.[id] ?? [],
      latest: async () => Object.fromEntries(Object.entries(o.activity ?? {}).flatMap(([id, l]) => (l[0] ? [[id, l[0]]] : []))),
      onChange: (cb: (id: string, lines: ActivityLine[]) => void) => {
        activityListeners.add(cb)
        return () => activityListeners.delete(cb)
      }
    },
    subagents: {
      get: async (id: string) => o.subagents?.[id] ?? [],
      log: async (_id: string, agentId: string) => o.subagentLogs?.[agentId] ?? [],
      team: vi.fn(async (id: string) => structuredClone(o.team?.[id] ?? [])),
      onChange: (cb: (id: string, entries: SubagentEntry[]) => void) => {
        subagentListeners.add(cb)
        return () => subagentListeners.delete(cb)
      }
    },
    back: {
      list: vi.fn(async (id: string) => o.back?.[id] ?? { at: [], undo: null }),
      look: vi.fn(async (): Promise<BackResult> => ({ files: [], seen: 'now' })),
      go: vi.fn(async (): Promise<BackResult> => ({ files: [], seen: 'now' })),
      settle: vi.fn(async () => undefined)
    },
    code: {
      list: vi.fn(async (id: string) => o.code?.[id] ?? []),
      file: vi.fn(async (_id: string, path: string) => o.codeFiles?.[path] ?? null),
      edit: vi.fn(async () => true)
    },
    chat: {
      follow: vi.fn((id: string | null) => {
        const page = id === null ? undefined : (o.chat?.[id] ?? { messages: [], more: false, cursor: '' })
        if (page) queueMicrotask(() => chatListeners.forEach((cb) => cb(id!, { page })))
      }),
      page: vi.fn(async (_id: string, cursor: string) => o.chatPages?.[cursor] ?? { messages: [], more: false, cursor: '' }),
      links: vi.fn(async (): Promise<LinkCard[]> => []),
      known: vi.fn(async (): Promise<LinkCard[]> => []),
      find: vi.fn(async (): Promise<ChatFinds | null> => ({ found: [], more: false })),
      findAll: vi.fn(async (): Promise<ChatSaid[] | null> => []),
      kept: vi.fn(async (): Promise<KeptMessage[]> => []),
      keep: vi.fn(async (_id: string, m: KeptMessage, on: boolean): Promise<KeptAnswer> => ({ kept: on ? [m] : [] })),
      places: vi.fn(async (): Promise<OutPlaces> => ({})),
      share: vi.fn(async () => true),
      picture: vi.fn(async () => true),
      toTask: vi.fn(async (): Promise<ToJiraResult> => ({ key: 'WEB-1' })),
      open: vi.fn(async () => undefined),
      key: vi.fn(async (): Promise<KeyKept> => 'kept'),
      aside: vi.fn(async (): Promise<AsideAnswer> => ({ answer: 'Because.' })),
      shot: vi.fn(async (_id: string, ref: string) => o.shots?.[ref] ?? null),
      media: vi.fn(async (_id: string, path: string) => o.media?.[path] ?? null),
      names: vi.fn(async (id: string) => o.names?.[id] ?? []),
      where: vi.fn(async (_id: string, names: string[]) => names.map((n) => o.found?.[n] ?? null)),
      file: vi.fn(async () => true),
      give: vi.fn(async (id: string): Promise<Given> => ({ path: `/given/${id}/1.png` })),
      pathOf: vi.fn((file: File) => (file.type.startsWith('image/') ? '' : `/disk/${file.name}`)),
      onNews: (cb: (id: string, news: ChatNews) => void) => {
        chatListeners.add(cb)
        return () => chatListeners.delete(cb)
      }
    },
    history: {
      list: async () => o.history ?? [],
      onChange: (cb: (entries: HistoryEntry[]) => void) => {
        historyListeners.add(cb)
        return () => historyListeners.delete(cb)
      }
    },
    radar: {
      get: vi.fn(async () => structuredClone(o.radar ?? {})),
      outside: vi.fn(async () => structuredClone(o.outside ?? {}))
    },
    cost: {
      get: async (id: string) => o.costs?.[id] ?? null,
      spend: vi.fn(async () => structuredClone(o.spend ?? { today: NO_SPEND, week: NO_SPEND })),
      context: async (id: string) => o.contexts?.[id] ?? null,
      onContext: (cb: (id: string, reading: ContextReading | null) => void) => {
        contextListeners.add(cb)
        return () => contextListeners.delete(cb)
      },
      onChange: (cb: (id: string, cost: WorkCost | null) => void) => {
        costListeners.add(cb)
        return () => costListeners.delete(cb)
      }
    },
    qa: {
      status: vi.fn(async (id: string) => qa.get(id) ?? null),
      live: vi.fn(async (): Promise<QaLive | null> => null),
      point: vi.fn(async (): Promise<QaPointed> => ({ picture: '/given/w/1.png' })),
      take: vi.fn(async (): Promise<QaResult> => ({ ok: true })),
      give: vi.fn(async (): Promise<QaResult> => ({ ok: true })),
      touch: vi.fn(async (): Promise<QaResult> => ({ ok: true })),
      simulator: vi.fn(async (): Promise<QaResult> => ({ ok: true })),
      launch: vi.fn(async (id: string): Promise<QaLaunchResult> => {
        if (o.qaLaunch) return o.qaLaunch
        setLive(id, true)
        return { ok: true }
      }),
      stop: vi.fn(async (id: string): Promise<QaResult> => {
        setLive(id, false)
        return { ok: true }
      }),
      report: vi.fn(async (id: string) => reports.get(id) ?? null),
      retest: vi.fn(async (): Promise<QaLaunchResult> => o.qaRetest ?? { ok: true }),
      before: vi.fn(async (): Promise<QaPair | null> => null),
      bug: vi.fn(async (): Promise<QaBugResult> => o.qaBug ?? { key: 'QA-1' }),
      // The choice is the repo's: every report listing that key opens on it.
      choose: vi.fn(async (id: string, key: string) => {
        for (const [w, r] of reports) {
          const found = r?.targets.find((x) => x.key === key)
          if (r && found) reports.set(w, { ...r, target: found })
        }
        return targetsOf(id)
      }),
      manual: vi.fn(async (id: string, req: QaManualRequest) => {
        const r = reports.get(id)
        const key = `${req.platform}:${req.dir}`
        if (r) reports.set(id, { ...r, targets: [...r.targets.filter((x) => x.key !== key), { key, ...req, why: 'Lo elegiste a mano', source: 'manual' }] })
        return targetsOf(id)
      }),
      unmanual: vi.fn(async (id: string, key: string) => {
        const r = reports.get(id)
        if (r) {
          const targets = r.targets.filter((x) => x.key !== key)
          reports.set(id, { ...r, targets, target: r.target?.key === key ? (targets[0] ?? null) : r.target })
        }
        return targetsOf(id)
      }),
      other: vi.fn(async (id: string) => targetsOf(id)),
      fix: vi.fn(async () => ({ ok: true as const })),
      mrFor: vi.fn(async (id: string): Promise<QaMr> => o.qaMrs?.[id] ?? null),
      preparePublish: vi.fn(async (id: string): Promise<QaPrepared> => (o.qaPrepare ? o.qaPrepare(id) : { rows: [], token: null })),
      publish: vi.fn(async (id: string, token?: string): Promise<QaPublishResult> => (o.qaPublish ? o.qaPublish(id, token) : { url: o.qaMrs?.[id]?.url ?? '' }))
    },
    flow: {
      get: async (id: string | null) => (id && o.flows?.[id]) || o.flow || null,
      onChange: (cb: (id: string, stage: FlowStage) => void) => {
        flowListeners.add(cb)
        return () => flowListeners.delete(cb)
      },
      docs: vi.fn(async () => o.docs ?? null),
      save: vi.fn(async (): Promise<{ mtimeMs: number } | { error: string } | { conflict: true }> => ({ mtimeMs: 2 })),
      boxes: vi.fn(async (): Promise<FlowBoxes> => o.boxes ?? { boxes: [], total: (o.changes ?? []).reduce((n, f) => n + f.added + f.removed, 0) }),
      boxDiff: vi.fn(async () => o.boxDiff ?? ''),
      tests: vi.fn(async (): Promise<NewTests | null> => o.tests ?? { files: [] }),
      proof: vi.fn(async (id: string): Promise<ProofVideo> => o.proofs?.[id] ?? null),
      report: vi.fn(async (): Promise<{ copied: true } | { error: string; detail?: string }> => ({ copied: true })),
      review: vi.fn(async (id: string): Promise<WorkReview | null> => o.reviews?.[id] ?? null),
      toJira: vi.fn(async (): Promise<ToJiraResult> => ({ key: 'WEB-1' }))
    },
    libretto: {
      state: vi.fn(async (id: string): Promise<LibrettoState> => o.libretto?.[id] ?? { none: true }),
      queue: vi.fn(async () => o.librettoQueue ?? { name: 'idea' }),
      start: vi.fn(async (_id: string, name: string): Promise<WorkspaceResult> => o.librettoStart ?? { workspace: workspace('lib00001', `feat/${name}`) }),
      repos: vi.fn(async (): Promise<Record<string, LibrettoCounts>> =>
        Object.fromEntries(
          (o.repos ?? []).map((r) => {
            const s = o.libretto?.[r.id]
            return [r.id, s && 'queued' in s ? { none: false, queued: s.queued.length, inFlight: s.inFlight.length } : { none: true, queued: 0, inFlight: 0 }]
          })
        )
      ),
      specs: vi.fn(async (id: string): Promise<SpecCheck> => (typeof o.librettoSpecs === 'function' ? o.librettoSpecs(id) : (o.librettoSpecs ?? { clear: true }))),
      openFile: vi.fn(async () => true),
      init: vi.fn(async (id: string): Promise<LibrettoInitResult> => {
        const r = o.librettoInit ?? { ok: true }
        if ('ok' in r) o.libretto = { ...o.libretto, [id]: { queued: [], inFlight: [] } }
        return r
      }),
      edit: vi.fn(async (): Promise<IdeaResult> => ({ ok: true })),
      drop: vi.fn(async (): Promise<IdeaResult> => ({ ok: true })),
      jira: vi.fn(async (): Promise<IdeaJiraResult> => ({ key: 'WEB-9' })),
      lessons: vi.fn(async (id: string): Promise<LessonsState> => o.lessons?.[id] ?? { groups: [] }),
      retro: vi.fn(async (): Promise<WorkspaceResult> => ({ workspace: workspace('retro001', 'retro/2026-12-14') }))
    },
    usage: {
      get: async () => ({ fiveHour: { pct: 20, resetsAt: null }, sevenDay: { pct: 40, resetsAt: null } }),
      onChange: () => off,
      fix: vi.fn(async () => ({ ok: true as const }))
    },
    term: { onData: () => off, input: vi.fn(), attach: vi.fn(async () => ({ ok: true })), resize: vi.fn(), detach: vi.fn() },
    split: {
      propose: vi.fn(async (key: string): Promise<SplitProposal | SplitError> => (o.split ? o.split(key) : { title: key, criteria: ['Se ve'], pieces: [], why: 'Es pequeña', existing: [], cut: false })),
      create: vi.fn(async (_key: string, _criteria: string[], pieces: SplitPiece[]): Promise<SplitCreated> => ({ created: pieces.map((_, piece) => ({ key: `WEB-${piece + 100}`, piece })) }))
    },
    refine: {
      ask: vi.fn(async (text: string): Promise<RefineResult> =>
        typeof o.refine === 'function' ? o.refine(text) : (o.refine ?? { questions: ['¿Para quién es?', '¿Qué pasa si no hay datos?', '¿Hay un diseño?'] })
      )
    },
    skills: {
      list: vi.fn(async (repoId?: string): Promise<SkillsList> =>
        typeof o.skills === 'function' ? o.skills(repoId) : (o.skills?.[repoId ?? ''] ?? { items: [], warnings: [] })
      ),
      set: vi.fn(async (req: { repoId?: string }): Promise<SkillsList> =>
        typeof o.skills === 'function' ? o.skills(req.repoId) : (o.skills?.[req.repoId ?? ''] ?? { items: [], warnings: [] })
      ),
      usage: vi.fn(async (): Promise<SkillsUsage> => (typeof o.skillsUsage === 'function' ? o.skillsUsage() : (o.skillsUsage ?? { usage: {} }))),
      reveal: vi.fn(async () => undefined),
      read: vi.fn(async () => ''),
      save: vi.fn(async () => ({ list: { items: [], warnings: [] } })),
      create: vi.fn(async () => ({ items: [], warnings: [] })),
      setMany: vi.fn(async () => ({ items: [], warnings: [] })),
      trash: vi.fn(async () => ({ list: { items: [], warnings: [] } })),
      untrash: vi.fn(async () => ({ items: [], warnings: [] })),
      copy: vi.fn(async () => ({ list: { items: [], warnings: [] }, path: '' })),
      catalog: vi.fn(async () => ({ catalog: { installed: [], available: [] } })),
      plugin: vi.fn(async () => ({ list: { items: [], warnings: [] } })),
      marketplace: vi.fn(async () => ({ catalog: { installed: [], available: [] } })),
      pluginTerminal: vi.fn(async () => ({ ok: true as const }))
    },
    crash: { report: vi.fn(), openLast: vi.fn(async () => undefined) },
    diagnostics: { copy: vi.fn(async () => ({ copied: true as const })) },
    revealState: vi.fn(async () => true),
    snapshotView: async () => null,
    snapshotWorkspace: async () => false
  } as unknown as AtrilApi
  window.atril = over ? (merge(api, over) as unknown as AtrilApi) : api
  const { menu: menuApi, jira, workspaces: ws, repos: reposApi, flow: flowApi, forge: forgeApi, mr: mrApi, notices: noticesApi, status: statusApi, qa: qaApi, libretto: librettoApi, radar: radarApi, refine } = window.atril
  return { ui, chat: window.atril.chat, qaApi, radarApi, setQa: (id: string, q: QaStatus | null) => qa.set(id, q), setReport: (id: string, r: QaReport | null) => reports.set(id, r), stored, menuApi, jira, ws, reposApi, flowApi, forgeApi, mrApi, noticesApi, statusApi, librettoApi, refine,
    pushNotices: (items: Notice[]) => {
      notices = items
      noticeListeners.forEach((cb) => cb(items))
    }, menu: (a: MenuAction) => menu.forEach((cb) => cb(a)), clickNotification: (id: string) => notified?.(id),
    pushDictation: (state: DictationState) => dictationListeners.forEach((cb) => cb(state)),
    pushLeave: (asked: Asked[]) => leaveListeners.forEach((cb) => cb(asked)),
    pushState: (id: string, state: AgentState) => stateListeners.forEach((cb) => cb(id, state)),
    pushChat: (id: string, news: ChatNews) => chatListeners.forEach((cb) => cb(id, news)),
    chatHeard: () => chatListeners.size,
    pushActivity: (id: string, lines: ActivityLine[]) => activityListeners.forEach((cb) => cb(id, lines)),
    pushSubagents: (id: string, entries: SubagentEntry[]) => subagentListeners.forEach((cb) => cb(id, entries)),
    pushHistory: (entries: HistoryEntry[]) => historyListeners.forEach((cb) => cb(entries)),
    pushCost: (id: string, cost: WorkCost | null) => costListeners.forEach((cb) => cb(id, cost)),
    pushContext: (id: string, reading: ContextReading | null) => contextListeners.forEach((cb) => cb(id, reading)),
    pushFlow: (id: string, stage: FlowStage) => flowListeners.forEach((cb) => cb(id, stage)),
    pushScore: (url: string, state: MrScoreState) => scoreListeners.forEach((cb) => cb(url, state))
  }
}

/** jsdom has no matchMedia: this one reports `dark` and fires `change` like the system does. */
/** `wide`: what a width query answers; false is the drawer's side of 1240 px. */
export function mockSystemTheme(dark: boolean, wide = false): { setDark(v: boolean): void; setWide(v: boolean): void } {
  let isDark = dark
  const listeners = new Set<(e: MediaQueryListEvent) => void>()
  window.matchMedia = ((q: string) => ({
    get matches() {
      return q.includes('width') ? wide : isDark
    },
    media: q,
    addEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
    removeEventListener: (_: string, cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb),
    // xterm.js still uses the legacy API.
    addListener: (cb: (e: MediaQueryListEvent) => void) => listeners.add(cb),
    removeListener: (cb: (e: MediaQueryListEvent) => void) => listeners.delete(cb)
  })) as unknown as typeof window.matchMedia
  return {
    setDark(v) {
      isDark = v
      // A copy, as a browser does: xterm.js takes its own off and on again while it is told.
      Array.from(listeners).forEach((cb) => cb({ matches: v } as MediaQueryListEvent))
    },
    setWide(v) {
      wide = v
      Array.from(listeners).forEach((cb) => cb({ matches: isDark } as MediaQueryListEvent))
    }
  }
}
