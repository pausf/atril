import type { Own, Style } from './own'
import type { SkillPlace } from './skill-steps'
import type { Model } from './models'
import type { Palette } from './themes'
import type { BotFace, DrawnFaces } from './bot-faces'
import type { BotNeed } from './bot-templates'
import type { BotLabel, OwnLabel } from './bot-labels'
import type { Lang, LangChoice } from './i18n'
import type { Change } from './suggestion'
export interface ToolReport {
  tool: string
  ok: boolean
  version?: string
  problem?: string
  /** W659: a doctor that could not check: the rejection, folded. */
  detail?: string
  /** W1438: on claude's row only; missing when that claude cannot say. */
  signedIn?: boolean
  install: string
}

export type DoctorReport = ToolReport[]

export type Mode = 'worktree' | 'in-place'

/** W154: `missing` the folder is gone, `not-git` git says it is not a repo. */
export type RepoHealth = 'ok' | 'missing' | 'not-git'

export interface RepoView {
  id: string
  path: string
  mode: Mode
  reason: string
  override?: Mode
  /** W480: ignored files copied into each new worktree. */
  carry?: string[]
  health: RepoHealth
  /** Where `origin` is, as `host/group/name` in lower case, to be compared with an MR's; none without it. */
  origin?: string
}

/** W280–W285: one thing a repo's agent harness can have. Language-free: the window writes the sentences. */
export type HarnessId = 'memory' | 'skills' | 'lint' | 'typecheck' | 'test' | 'precommit' | 'ci' | 'hooks' | 'permissions' | 'prepush'
export interface HarnessItem {
  id: HarnessId
  group: 'context' | 'verification' | 'guardrails'
  ok: boolean
  /** A file, script or folder name; `unreadable` for a settings file that is damaged or too large. */
  detail?: string
  /** Lines of the memory file, or how many skills. */
  n?: number
  /** The memory file is over 1 MB and was not read. */
  big?: true
  /** Main has a docs page for this item. */
  doc?: true
}

/** W285: what `harness.get` answers. */
export type HarnessResult = { items: HarnessItem[] } | { error: 'unknown' | 'missing' }

/** W144/W148: Atril's two state files; the window names one to reveal, never a path. */
export type StateFile = 'workspaces' | 'repos'
/** A state file that exists but cannot be used: nothing is written over it until the person fixes it. */
export interface StateProblem {
  error: string
  detail: string
  fix: 'reveal'
  file: StateFile
}
export type Listed<T> = T[] | { problem: StateProblem }

export type AddRepoResult =
  | { repo: RepoView }
  | StateProblem
  | { error: 'not-a-git-repo' }
  | { error: 'invalid-id' }
  | { error: 'id-taken'; suggested: string }

/** W440–W442: a typed path that cannot be added; `fix` names the one button that helps. */
export interface PathProblem {
  error: 'bad-path'
  what: string
  detail: string
  fix: 'pick' | 'git'
}

/** W285 */
export interface HarnessApi {
  get(repoId: string): Promise<HarnessResult>
  doc(id: string): Promise<boolean>
}

export interface ReposApi {
  list(): Promise<Listed<RepoView>>
  /** Opens the folder picker in main; null when the person cancels. */
  add(): Promise<(AddRepoResult & { path: string }) | null>
  addWithId(path: string, id: string): Promise<AddRepoResult>
  /** W440–W443: adds the folder the person typed; main expands `~` and decides what it is. */
  addPath(text: string): Promise<(AddRepoResult & { path: string }) | PathProblem>
  setOverride(id: string, mode: Mode | null): Promise<Listed<RepoView>>
  /** W157: forgets the repo; its folder is never touched. */
  remove(id: string): Promise<RepoResult>
  /** W158: main opens the folder picker; null when the person cancels. */
  relocate(id: string): Promise<RepoResult | null>
  /** W480: main validates the whole list; `{ error }` when it refuses it. */
  setCarry(id: string, files: string[]): Promise<Listed<RepoView> | { error: string }>
  /** W482: names of ignored files outside dependency and build folders. */
  carrySuggest(id: string): Promise<string[] | { error: string; detail: string }>
}

/** W1543: a git folder beside the projects there are. */
export interface NearFolder {
  path: string
  name: string
}
export interface OpenPlaces {
  near: NearFolder[]
  /** Where a clone goes unless another folder is chosen. */
  folder: string
}
export interface ForgeRepo {
  name: string
  url: string
  sshUrl: string
  /** ISO 8601; empty when nothing was ever pushed. */
  at: string
}
/** PH45: `path` and `folder` start at the home, `~`. */
export interface FileFound {
  path: string
  name: string
  folder: string
  /** Epoch seconds of its last change. */
  at: number
}
/** PH46: `picture`, as an address the page can show. */
export type FileRead = { text: string } | { picture: string } | { not: 'kind' | 'large' | 'gone' | 'denied' }
export type ForgeRepos = { repos: ForgeRepo[] } | { unconnected: true } | { error: string; detail: string; fix: NetFix }
/** W1546: the project's id; W1547: git's words in `detail`, and what to type to do it by hand. */
export type CloneAnswer = { id: string } | { error: string; detail?: string; command?: string }

/** W1545: what the address names, or why it is none. */
export type AddressAnswer = { name: string } | { error: string; detail?: never }

export interface OpenApi {
  places(): Promise<OpenPlaces>
  address(text: string): Promise<AddressAnswer>
  repos(forge: ForgeId): Promise<ForgeRepos>
  /** Answers when it is cloned and registered, however long it takes. */
  clone(address: string, folder: string | null): Promise<CloneAnswer>
  /** W1556: the project's conversation, opened if there was none. */
  talk(repoId: string): Promise<WorkspaceResult>
  /** W1557: Claude Code in Terminal, in that repo's folder. */
  claude(repoId: string): Promise<{ ok: true } | WorkRefusal>
  /** W1558: what was said in a talk, as the text of a task. */
  request(workspaceId: string): Promise<string>
}

/** AU2, AU3: local time; `day` as Date's, 0 is Sunday. */
/** AU28: `days` counts from the last run; `free`, fewer than so many GB free, only for `disk`. */
export type When = { every: 'hour' } | { every: 'weekdays'; at: number } | { every: 'week'; day: number; at: number } | { every: 'days'; days: number; at: number } | { free: number } | { on: 'merged' | 'ci' }
/** AU27: what a clean of the disk may look at; the closed list, never a path. */
export type DiskEntry = 'packages' | 'builds' | 'downloads' | 'snapshots' | 'emulators'
/** AU29: one thing it found; without `size`, known once done. */
export interface CleanLine {
  id: string
  text: string
  size?: number
}
/** AU1: what the form sends. `repo`, `stuck` and `disk` are free; `ask` uses the person's plan. */
export interface AutomationDraft {
  /** Set when editing. */
  id?: string
  name: string
  kind: 'repo' | 'stuck' | 'disk' | 'ask' | 'script'
  repoId?: string
  when: When
  text?: string
  /** AU38: of `script`, for `/bin/bash`; `text` is what was asked for. */
  script?: string
  /** AU27: of `disk`. */
  entries?: DiskEntry[]
  /** AU31: of `disk`, deletes by itself at its time. */
  erase?: boolean
  /** AU18: the bot a check wakes with what it finds, and what it is asked. */
  bot?: { id: string; name: string; ask: string }
  /** AU46: of `script`, opens a Claude with what it finds. */
  opens?: true
}
export interface Automation extends AutomationDraft {
  id: string
  on: boolean
  /** Epoch ms its next time is counted from: its last run, or when it was saved or turned on. */
  since: number
  /** AU6: the work of its last request; it waits while that is open. */
  workspaceId?: string
  /** BT7, AU46: what its bot, or a Claude, was last given. */
  sent?: string[]
  /** AU39: of a script, the person approved what is kept. On disk, the hash of what they saw. */
  approved?: string | true
  /** AU47: failures in a row of a script. */
  fails?: number
}
export interface AutomationRun {
  id: string
  automationId: string
  name: string
  repoId?: string
  at: number
  ms?: number
  /** `started`: a work of its own goes on with it; `skipped`: it did not run, and `lines` says why. */
  state: 'running' | 'fine' | 'found' | 'failed' | 'skipped' | 'started'
  lines: string[]
  workspaceId?: string
  /** BT7: the bot it woke. */
  botId?: string
  /** AU29: what a clean found, in the order of its first `lines`. */
  clean?: CleanLine[]
  /** AU30: the dates of the snapshots it counted. */
  snapshots?: string[]
  /** AU31: bytes, once deleted; null when the disk did not tell. */
  freed?: number | null
  /** AU31: its deletion began and has not ended. */
  erasing?: true
}
export interface Automations {
  items: Automation[]
  /** Newest first. */
  runs: AutomationRun[]
  /** AU6: percent of the week past which nothing that uses the plan starts. */
  limit: number
  /** Percent of the week spent; null when it cannot be read. */
  week: number | null
  /** The file was damaged and set aside with this name. */
  aside?: string
  /** AU33: a deletion is under way, so no other can begin. */
  deleting?: true
}
/** `id`: the one that `save` made. */
export type AutomationResult = { ok: true; id?: string } | { error: string; field?: 'name' | 'repoId' | 'when' | 'text' | 'bot' | 'entries' | 'script' }
/** AU44: what a script tried printed; `ok`, that it ended well. */
export type ScriptTried = { lines: string[]; ok: boolean } | { error: string }
/** AU43: what Claude writes a script from; `script` and `error`, of one that failed. */
export interface ScriptAsk {
  repoId: string
  text: string
  script?: string
  error?: string
}
export type ScriptWritten = { script: string } | { error: string; detail: string }

/** AU11: a task left in line, as «Nueva tarea» would start it. */
export interface LineDraft {
  text: string
  repoId: string
  branch: string
  model?: Model
  effort?: Effort
  auto?: boolean
}
export interface LineTask extends LineDraft {
  id: string
  /** When it was its turn; without it, it waits. */
  at?: number
  workspaceId?: string
  /** Why it could not be opened. */
  error?: string
}
export interface Line {
  /** Those that wait, in order, and then those opened, newest first. */
  tasks: LineTask[]
  on: boolean
  /** Why it stopped, or what it waits for. */
  why?: string
  /** The file was damaged and set aside with this name. */
  aside?: string
}
export type LineResult = Exclude<AutomationResult, { field?: string }> | Pick<Extract<AutomationResult, { field?: string }>, 'error'>

export interface AutomationsApi {
  get(): Promise<Automations>
  /** `andRun`: once kept, it runs there and then, as with `run`. */
  save(draft: AutomationDraft, andRun?: boolean): Promise<AutomationResult>
  turn(id: string, on: boolean): Promise<AutomationResult>
  remove(id: string): Promise<AutomationResult>
  /** Now, whatever its time. */
  run(id: string): Promise<AutomationResult>
  limit(percent: number): Promise<AutomationResult>
  /** AU30: deletes those lines, by their ids, of what that run found. */
  clean(run: string, ids: string[]): Promise<AutomationResult>
  /** AU39: only what is `shown`, and turns it on. */
  approve(id: string, shown: AutomationDraft): Promise<AutomationResult>
  /** AU44: runs a text once and keeps nothing. */
  tryScript(repoId: string, script: string): Promise<ScriptTried>
  /** AU43: Claude writes one, or mends the one given. It spends the plan, once. */
  writeScript(ask: ScriptAsk): Promise<ScriptWritten>
  line: {
    get(): Promise<Line>
    add(task: LineDraft): Promise<LineResult>
    move(id: string, by: -1 | 1): Promise<LineResult>
    remove(id: string): Promise<LineResult>
    turn(on: boolean): Promise<boolean>
  }
  onChange(cb: () => void): () => void
}

/** BT1: how it goes with a message sent from Atril; `lost`, OpenBot no longer knows of it. */
export type BotTurnState = 'queued' | 'running' | 'completed' | 'failed' | 'interrupted' | 'cancelled' | 'lost'
export interface BotTurn {
  id: string
  at: number
  /** Who began it: the person, one of its routines run from here, or an automation. */
  by: 'me' | 'routine' | 'auto'
  text: string
  state: BotTurnState
  answer?: string
  error?: string
}
export interface BotQuestion {
  id: string
  question: string
  detail?: string
  /** None: it takes text. */
  options: { label: string; description?: string }[]
  several: boolean
}
/** BT5: what waits for the person. `inOpenBot`, it only takes the answer there. */
export type BotWait =
  | { id: string; kind: 'ask'; questions: BotQuestion[]; inOpenBot?: false }
  | { id: string; kind: 'allow'; what: string; command?: string; cwd?: string; reason?: string; writes?: string; permissions?: string; inOpenBot?: false }
  | { id: string; kind: 'there'; inOpenBot: true }
/** BT13: only what the person changed. */
export interface BotProfile {
  name?: string
  title?: string
  description?: string
}
export interface Bot {
  id: string
  name: string
  /** BT12: the one chosen in Atril; without it, `faceOf` its id. */
  face?: BotFace
  /** BT23: what it takes care of, both or neither; `icon` is one of `ICONS`. */
  label?: string
  icon?: string
  waits: BotWait[]
  turns: BotTurn[]
}
/** BT25: a bot that is wanted; of its label, only what the person chose, and what Claude said. */
export interface BotDraft extends OwnLabel {
  name: string
  text: string
  face?: BotFace
  guess?: BotLabel
  /** BT36: a routine of its own, that is made once it is there. */
  schedule?: BotSchedule
  needs?: BotNeed
}
/** BT25, BT26: the one that waits to be made in OpenBot. `is`: a bot never met before, with another name. */
export interface NextBot extends BotLabel {
  name: string
  text: string
  face: BotFace
  schedule?: BotSchedule
  needs?: BotNeed
  is?: { id: string; name: string }
}
/** BT1, BT9: the bots, or why there are none. */
export type Bots = { next?: NextBot } & (
  | { state: 'ok'; bots: Bot[] }
  | { state: 'missing'; /** BT9: the app is on this Mac and was never opened. */ installed?: true }
  | { state: 'off' }
  | { state: 'error'; detail: string }
)
export type BotSchedule = { kind: 'hourly'; minute: number } | { kind: 'daily' | 'weekdays'; time: string } | { kind: 'weekly'; weekday: number; time: string }
export interface BotRoutine {
  id: string
  name: string
  instruction: string
  active: boolean
  /** Undefined: one of its other kinds, which Atril does not make. */
  schedule?: BotSchedule
}
export interface BotRoutineDraft {
  name: string
  instruction: string
  schedule: BotSchedule
}
/** `inOpenBot`: that one is only answered there. */
export type BotResult = { ok: true } | { error: string; detail?: string; inOpenBot?: true }
export interface BotsApi {
  get(): Promise<Bots>
  /** BT4: whether «Bots» is on screen. */
  watch(on: boolean): void
  send(botId: string, text: string): Promise<BotResult>
  answer(botId: string, requestId: string, answers: Record<string, string[]>): Promise<BotResult>
  allow(botId: string, requestId: string, yes: boolean): Promise<BotResult>
  routines(botId: string): Promise<BotRoutine[] | Exclude<BotResult, { ok: true }>>
  addRoutine(botId: string, draft: BotRoutineDraft): Promise<BotResult>
  turnRoutine(botId: string, routineId: string, on: boolean): Promise<BotResult>
  runRoutine(botId: string, routineId: string, name: string): Promise<BotResult>
  setFace(botId: string, face: BotFace): Promise<BotResult>
  /** BT23: an empty label keeps that it has neither. */
  label(botId: string, to: BotLabel): Promise<BotResult>
  /** BT24: asks Claude, so it spends the person's plan; null when it gives none of use. */
  guess(text: string): Promise<BotLabel | null>
  /** BT25: keeps it as the one that waits, copies what it has to do and opens OpenBot. */
  create(draft: BotDraft): Promise<BotResult>
  forgetNew(): Promise<BotResult>
  /** BT26: whether that bot is the one that waits. */
  isNew(botId: string, yes: boolean): Promise<BotResult>
  /** BT20: asks Claude, so it spends the person's plan. */
  draw(phrase: string): Promise<DrawnFaces>
  /** BT13: what is empty stays as OpenBot has it. */
  profile(botId: string, to: BotProfile): Promise<BotResult>
  instructions(botId: string): Promise<{ text: string } | Exclude<BotResult, { ok: true }>>
  /** BT14: `expected` is the text that was read. */
  instruct(botId: string, text: string, expected: string): Promise<BotResult>
  /** OpenBot itself, or its page when it does not open; `download` goes for the app instead. */
  open(download?: boolean): Promise<BotResult>
  onChange(listener: () => void): () => void
}

export type RepoResult = { ok: true } | { error: string } | StateProblem


export type Agent = 'claude'
export type { Model }
/** Claude Code's `--effort`; 'default' adds no flag (W137). */
export type Effort = 'default' | 'low' | 'medium' | 'high' | 'xhigh' | 'max'
/** W1530: `permanent` is the share of the week it may spend; `all` keeps the choice for new works too. */
export interface Tune {
  model: Model
  effort: Effort
  permanent?: number
  all?: boolean
}

/** W484: why a listed file was not carried, in check order. */
export type CarryFail = 'missing' | 'not-a-file' | 'outside' | 'exists' | 'not-ignored' | 'failed'
export interface Carried {
  copied: string[]
  failed: { file: string; why: CarryFail }[]
}

export interface WorkOn {
  key: string
  branch: string
}

export interface WorkspaceRecord {
  id: string
  repoId: string
  branch: string
  /** W1450: the first line of what was asked, or the Jira issue's summary; works without either have none. */
  title?: string
  /** `review`: a review session in the repo's own folder, no branch or worktree of Atril's (W90). */
  mode: Mode | 'review'
  /** W1556: a conversation with the project, that can only read; its `mode` is `review`. */
  talk?: true
  /** AU46: its agent asks before each command, whatever the person starts with. */
  asks?: true
  path: string
  baseCommit: string
  /** W300: origin's default branch the work started from (`origin/main`), or the branch below (`refs/heads/…`); a size is measured from where HEAD left it (W303). */
  baseRef?: string
  /** W1760: the sub-task branch it started from; dropped from what is read once the branch leaves it (W1763). */
  on?: WorkOn
  /** W306, W307: its branch has landed; sticky. */
  merged?: true
  previousBranch?: string
  agent: Agent
  model?: Model
  /** Set only for a level from the list, never 'default'. */
  effort?: Effort
  /** W1532, W1533: it goes on until all is done, up to this share of the week. */
  permanent?: number
  /** W1531: a new model or effort waits for the agent to be at its prompt. */
  tuning?: true
  jiraKey?: string
  /** Automatic: Libretto's attacca instead of flow; only `false` turns it off (W58). */
  auto?: boolean
  session: string
  paneId: string
  /** Epoch seconds; records older than W95 have none. */
  createdAt?: number
  /** W141: epoch ms of the last reopen; it changes even when the new tmux reuses the pane id (W1151). */
  openedAt?: number
  /** W483: set only when the repo had a carry list and the work got a new worktree. */
  carried?: Carried
  /** W1201–W1206: why the last sweep kept this merged work's folder. */
  kept?: Kept
  /** F56: the comment that holds each change's contract on the work's Jira task, by change name. */
  jiraComments?: Record<string, string>
}

/** W1201–W1206: the first check that kept a merged work's folder; `detail` is git's words, the files or the state. */
export type KeptWhy = 'ahead' | 'dirty' | 'ignored' | 'detached' | 'session' | 'failed'
export interface Kept {
  why: KeptWhy
  detail: string
}

export interface WorkspaceView extends WorkspaceRecord {
  alive: boolean
}

/**
 * W7/W8: `fix: 'worktree'` means opening again with `worktree: true` gets past it; `'terminal'` opens Terminal in the
 * folder (W131/W132); `'forget'` drops a work whose folder is gone (W133); `'reveal'` shows `file` in Finder (W147);
 * `'settings'` opens Settings (W155); `'git'` installs Xcode's tools (W156).
 * `detail` is git's or tmux's own output.
 */
export type WorkFix = 'trust' | 'worktree' | 'terminal' | 'forget' | 'reveal' | 'settings' | 'git'
/** W150: what fixes a failed request to Jira, GitHub or GitLab. */
/** `forge`: «Abrir en {forge} ↗», the MR's own page (M50). */
export type NetFix = 'settings' | 'retry' | 'forge'
export type WorkRefusal = { error: string; detail?: string; fix?: WorkFix; file?: StateFile }
export type WorkspaceResult = { workspace: WorkspaceView } | WorkRefusal
export type RemoveResult = { ok: true } | WorkRefusal

/** W1694: a worktree that a work's agent made for itself. */
export interface WorkTree {
  path: string
  name: string
  /** Of the checklist of its own change, when it has one. */
  closed?: number
  total?: number
  finished: boolean
  /** Epoch seconds of its latest commit, or of its making. */
  at: number
}

export interface WorkspacesApi {
  list(): Promise<Listed<WorkspaceView>>
  /** `task`: an own task's text; main turns it into the Libretto flow's request (W40). */
  open(repoId: string, branch: string, agent: Agent, model?: Model, task?: string, auto?: boolean, worktree?: boolean, effort?: Effort): Promise<WorkspaceResult>
  remove(id: string): Promise<RemoveResult>
  /** W133: drops a broken work's record, session and files; no git but `worktree prune`. */
  forget(id: string): Promise<RemoveResult>
  /** W141: starts a stopped work's agent again in its folder; `more` goes one effort level up. */
  reopen(id: string, more: boolean): Promise<WorkspaceResult>
  /** W1530: another model or effort for this work, or how far it goes by itself. */
  tune(id: string, choice: Tune): Promise<{ ok: true } | { error: string }>
  /** W134: Terminal in the repo's or the work's folder, looked up by id in main. */
  terminal(target: { repoId: string } | { id: string }): Promise<{ ok: true } | { error: string }>
  /** W1207: sweeps this merged work again; the list follows through `history.onChange`. */
  cleanup(id: string): Promise<void>
  /** W1693: by the id of their work. */
  trees(): Promise<Record<string, WorkTree[]>>
  /** W1698: shows it in Finder; false if it is no longer there. */
  revealTree(id: string, path: string): Promise<boolean>
}

export type TermAttach = { ok: boolean } | { error: string; detail: string }

export interface TermApi {
  /** W160: `ok: false` for an unknown or stopped work; never rejects. */
  attach(id: string, cols: number, rows: number): Promise<TermAttach>
  resize(id: string, cols: number, rows: number): void
  detach(id: string): void
  /** Returns the unsubscribe function. */
  onData(cb: (id: string, data: string) => void): () => void
}

export interface JiraIssue {
  key: string
  summary: string
  type: string
  status: string
  /** Jira's status id: what the picked board's columns list. */
  statusId: string
  project: string
  /** I39: Jira's own flag; a sub-task is never split. */
  subtask?: boolean
  components: string[]
  group: 'todo' | 'doing' | 'review'
  /** Set when a workspace record carries this key. */
  workspaceId?: string
  /** I41: the repo it goes to, or its work's. */
  repoId?: string
  /** W1766: what its work sits on. */
  on?: WorkOn
  /** I59: with no work yet, the task whose branch it will start from. */
  goesOn?: string
  /** I59: it is the next of its split, after the task `after`, whose open work is `workId`. */
  next?: { after: string; workId?: string }
}

export interface StartIssue {
  key: string
  components: string[]
  group?: JiraIssue['group']
}

export interface StartProposal {
  repoId?: string
  branch?: string
  mode?: Mode
  reason?: string
  /** Why the branch is not the bare key. */
  note?: string
  /** W766: the Libretto command Start sends to the agent (`/libretto:libretto-flow KEY`), built in main. */
  command: string
}
export type StartProposalResult = StartProposal | { error: string } | StateProblem

export interface StartRequest extends StartIssue {
  /** W1450: names the work. */
  summary?: string
  repoId: string
  branch: string
  model: Model
  effort?: Effort
  auto?: boolean
  /** W130: a worktree this once, even for an in-place repo. */
  worktree?: boolean
}
/** The workspace stays open when only the Jira transition failed. */
export type StartResult = { workspace: WorkspaceView; transitionError?: string } | WorkRefusal

/** One section of Tasks: a board column or a status category, already ordered and filtered in main. */
export interface InboxGroup {
  id: string
  title: string
  folded: boolean
  keys: string[]
}

export interface InboxNotice {
  text: string
  /** Shows a link that opens Settings. */
  settings?: boolean
  /** I18: the code, folded under «Ver detalle». */
  detail?: string
}

export type InboxResult =
  | { issues: JiraIssue[]; groups: InboxGroup[]; notice?: InboxNotice }
  /** I3: Jira not connected; a token Jira rejects is 'failed' (I29). */
  | { error: 'unconfigured' }
  | { error: 'failed'; message: string; detail: string; fix: NetFix }

/** The last list read, with its projects as they are now. */
export type PlaceResult = { list: InboxResult } | { error: string; detail?: string } | StateProblem

export interface JiraApi {
  inbox(): Promise<InboxResult>
  /** I42: the first choice places its Jira project and component; a later one, only that task. */
  place(issue: StartIssue, repoId: string): Promise<PlaceResult>
  proposeStart(issue: StartIssue, repoId?: string, model?: Model, auto?: boolean, effort?: Effort, branch?: string): Promise<StartProposalResult>
  start(req: StartRequest): Promise<StartResult>
}

export interface JiraSettingsStatus {
  saved: boolean
  account?: string
  site?: string
  /** data: URL, fetched by main. */
  avatar?: string
  board?: JiraBoard
}

export interface JiraBoard {
  id: number
  name: string
}

export type BoardSearchResult = Array<JiraBoard & { type: string }> | { error: string }

/** W662, W663: `token` points at the token page, `keychain` at Keychain Access. */
export type CredentialFix = 'token' | 'keychain'
export type JiraSaveResult = { account: string } | { error: string; detail?: string; fix?: CredentialFix }

/** Nothing here ever returns a token: it goes in once and never comes back. */
export interface SettingsApi {
  jira: {
    status(): Promise<JiraSettingsStatus>
    save(creds: { site: string; email: string; token: string }): Promise<JiraSaveResult>
    delete(): Promise<void>
    searchBoards(query: string): Promise<BoardSearchResult>
    /** null forgets the board. */
    pickBoard(board: JiraBoard | null): Promise<{ ok: true } | { error: string }>
  }
  /** Opens Atlassian's API token page in the default browser; nothing else. */
  openTokenPage(): Promise<void>
  /** W663: opens macOS's Keychain Access; nothing else. */
  openKeychain(): Promise<void>
  /** S20, S25: GitHub and GitLab tokens; the window sees saved, account and site only. */
  forge: {
    status(forge: ForgeId): Promise<ForgeStatus>
    save(forge: ForgeId, creds: { site?: string; token: string }): Promise<{ account: string } | { error: string; detail?: string; fix?: CredentialFix }>
    delete(forge: ForgeId): Promise<void>
    /** Opens the forge's new-token page with the scopes Atril needs. */
    openTokenPage(forge: ForgeId, site?: string): Promise<void>
  }
}

export type ForgeId = 'github' | 'gitlab'

export interface CreateRepoRequest {
  forge: ForgeId
  name: string
  description: string
  public: boolean
  /** The «Entiendo que cualquiera podrá verlo» tick; main refuses public without it. */
  confirmPublic?: boolean
}
export type CreateRepoResult =
  | { url: string; sshUrl: string; path: string; registered?: string; cloneError?: string; cloneCommand?: string }
  | { error: string }

export interface ForgeApi {
  /** W50, W51: creates the repo; with `clone`, clones it into that folder and registers it. */
  create(req: CreateRepoRequest, clone?: string): Promise<CreateRepoResult>
  /** Opens an https link in the browser; anything else is ignored. */
  open(url: string): Promise<void>
  /** The folder picker; null when cancelled. */
  pickFolder(): Promise<string | null>
}
/** M4: what a row shows as CI; a row whose details were not fetched has none (shown «—»). */
export type CiState = 'pass' | 'fail' | 'running' | 'none'

/** One MR row; foreign text (title, project, author) is shown as the forge sends it. Never a token. */
export interface MrItem {
  forge: ForgeId
  url: string
  title: string
  project: string
  author: string
  ci?: CiState
  /** GitHub only: GitLab's API gives no line counts per MR. */
  added?: number
  removed?: number
  files?: number
  /** ISO 8601. */
  updatedAt: string
  /** The head commit, when the listing knew it (M13). */
  head?: string
  /** Comments as the listing counts them: GitHub's search `comments`, GitLab's `user_notes_count`. */
  notes?: number
  /** GitHub only: comments on lines, that `notes` leaves out. */
  lineNotes?: number
  /** M71: threads that wait for you; unset when it could not be read. */
  waiting?: number
  /** The source branch (GitHub `head.ref` from the detail call, GitLab `source_branch`). */
  branch?: string
  /** M39, from the detail call: the target branch, and whether the forge says it merges or conflicts; unknown is unset. */
  target?: string
  mergeable?: true
  conflict?: true
}

export type MrListName = 'mine' | 'review' | 'following'
/** M33: how an MR opens in Atril. `review` and `continue` take one press; `existing` is a record of that same kind. */
export type MrWork = { kind: 'review' } | { kind: 'continue' } | { kind: 'existing'; workspaceId: string } | { kind: 'none'; reason: string }

export interface MrLists {
  /** Forges with a saved token; empty means nothing to list (M7). */
  connected: ForgeId[]
  mine: MrItem[]
  review: MrItem[]
  following: MrItem[]
  /** Per list, the forges that had more than the 50 rows shown (M8). */
  more: Record<MrListName, ForgeId[]>
  /** One per failing forge (M6): the W150 sentence in the person's language, its code and its fix. */
  errors: Array<{ forge: ForgeId; error: string; detail: string; fix: NetFix }>
}

export type MrSize = 'S' | 'M' | 'L' | 'XL'

/** M10: what Atril measures from the diff alone, without Claude. */
export interface MrMetrics {
  added: number
  removed: number
  files: number
  tests: boolean
  size: MrSize
}

/** M11: Claude's view, as its schema allows it. Never translated. */
export interface MrAiScore {
  difficulty: number
  risk: number
  what: string
  why: string
  where: string[]
}

/** M13: one score, kept per MR and head commit. */
export interface MrScore {
  head?: string
  metrics: MrMetrics
  ai: MrAiScore
  /** The language Claude answered in. */
  lang: Lang
  /** KB, when the diff Claude saw was cut (M15). */
  cut?: { seen: number; total: number }
  /** ISO 8601. */
  at: string
}

export type MrScoreState =
  | { state: 'none' }
  | { state: 'queued' }
  | { state: 'running' }
  | { state: 'done'; score: MrScore }
  | { state: 'error'; text: string }

/** One comment as the forge sent it; never translated, shown as plain text. */
export interface MrComment {
  id: string
  author: string
  /** ISO 8601. */
  at: string
  body: string
  /** M79, GitLab only: how it says each proposed change is, in their order. */
  changes?: Array<'open' | 'applied' | 'closed'>
  /** M103: absent when they could not be read; `canReact` when the forge lets the person. */
  reactions?: MrReaction[]
  canReact?: true
}

/** M18: one discussion. `id` 'general' holds the comments on no line; GitLab alone says `resolved`. */
export interface MrThread {
  id: string
  forge: ForgeId
  file?: string
  line?: number
  /** M78: GitHub's first line, in a thread over several. */
  from?: number
  /** M78, GitHub only: its first line is a number of the old side, so no change of it can be placed. */
  mixed?: true
  /** M18: `old` when the line is a number of the old side (GitHub `LEFT`, GitLab `old_line` alone). */
  side?: 'old'
  /** M18: GitHub's `line` is null, so `line` is the original one and no longer in the diff. */
  outdated?: true
  /** GitHub only: the code line the comment points at. */
  code?: string
  resolved?: boolean
  /** Oldest first. */
  comments: MrComment[]
  /** M20. */
  yourTurn: boolean
}

/** M103: `who` at most 5, without the person. */
export interface MrReaction {
  emoji: string
  n: number
  mine: boolean
  who: string[]
}
/** M104: the comment's, as they stand after it. */
export type MrReactResult = { reactions: MrReaction[] } | MrRefusal

/** M100: what happened in the MR besides its comments. */
export type MrEvent = { id: string; who: string; at: string } & MrHappened
/** `people`: persons or teams; `body`: a reviewer's words. */
export type MrHappened = { kind: 'commits'; n: number; body?: undefined } | { kind: 'asked'; people: string[]; body?: undefined } | { kind: 'forced' | 'approved' | 'unapproved' | 'changes' | 'reviewed' | 'draft' | 'ready'; body?: string }

/** `more`: an endpoint had more than the 3 pages read (M19). `events`: absent when they were not asked for or could not be read. Errors are already in the person's language. */
export type MrThreads = { threads: MrThread[]; more: boolean; events?: MrEvent[]; eventsCut?: true } | { error: string }
/** `detail` and `fix` when the forge itself failed (W150). */
export type MrReply = { comment: MrComment } | { error: string; detail?: string; fix?: NetFix }

/** M59–M61: what a thread's own actions answer; `none`: no agent of Atril's is on the MR's branch. */
type MrRefusal = Exclude<MrReply, { comment: MrComment }>
export type MrResolveResult = { resolved: boolean } | MrRefusal
export type MrSuggestResult = { text: string } | MrRefusal
export type MrLineResult = { posted: true } | MrRefusal
/** M76: a comment for one line of the diff; `old` is that line's number before the change, on a line it does not touch. */
export interface MrLineNote {
  head: string
  file: string
  oldFile: string
  line: number
  old?: number
  body: string
}
/** M77: what the agent is told about some lines. */
export interface MrLinesFix {
  file: string
  from: number
  to: number
  code: string
  words: string
}
/** M79: one change of one comment, and the head that was on screen. */
export interface MrChangeRef {
  thread: string
  comment: string
  nth: number
  head: string
  /** As it was on screen: a comment can be edited. */
  change: Change
}
export type MrActResult = { done: true } | Exclude<MrMergeResult, { merged: true }>
export type MrFixThreadResult = { sent: string } | (MrRefusal & { none?: true })

export type LensName = 'intent' | 'security' | 'design' | 'reliability' | 'tests'
/** M53: Libretto's three words for a finding. */
export type LensSeverity = 'blocks' | 'should-fix' | 'nit'
export type LensFrequency = 'always' | 'sometimes' | 'rare'
export type LensHealing = 'self-heals' | 'sticks'

/** M26: one finding of the lens review. Claude's words, never translated, shown as text. */
export interface MrDraft {
  id: string
  lens: LensName
  severity: LensSeverity
  /** Absent on drafts stored before M53 (M55). */
  frequency?: LensFrequency
  healing?: LensHealing
  file?: string
  line?: number
  text: string
  state: 'open' | 'published' | 'sent'
  /** M37: why a published draft went to the general comment instead of its line. */
  note?: string
}

/** `head` is set once a review is stored (zero findings included); `stale` when the MR has a newer head (M26). */
export interface MrDrafts {
  head?: string
  stale: boolean
  drafts: MrDraft[]
  /** M28: exactly one live workspace on the MR's branch in a repo of its project. */
  canSend: boolean
}
export type MrDraftsResult = MrDrafts | { error: string }

/** M46: one diff line; `old`/`new` are its numbers on each side (an added line has no old one). */
export interface MrPageLine {
  kind: 'context' | 'added' | 'removed'
  old?: number
  new?: number
  text: string
}
/** M46: one file of the MR's diff. `cut`: past the 1 MB shown; `tooLarge`: GitLab did not send it. Both carry no lines. */
export interface MrPageFile {
  path: string
  oldPath: string
  added: number
  removed: number
  lines: MrPageLine[]
  cut?: true
  tooLarge?: true
}
export interface MrReviewer {
  name: string
  state: 'approved' | 'changes' | 'commented' | 'pending'
}
/** M46: what the page reads when it opens. `cut`: GitHub would not send the diff at all; a failed reviewers request is its own problem. */
export type MrPage =
  | { files: MrPageFile[]; /** The commit these files are of. */ head?: string; cut?: true; reviewers: MrReviewer[] | { error: string; detail?: string; fix?: NetFix }; /** M81: the person approved it, and nobody asked them again. */ approved?: true; about?: { body: string; at: string }; contract?: string }
  | { error: string; detail?: string; fix?: NetFix }
export type MrFixCiResult = { sent: string } | { error: string }
/** M41, M50: `list` when the merge went through but listing again did not. A refusal never rejects. */
export type MrMergeResult = { merged: true; list?: { error: string; detail: string; fix: NetFix } } | { error: string; detail?: string; fix: NetFix }

/** M83–M85: where the branch of an open work stands against origin's default one. */
export type BranchCard = { id: string; title: string; branch: string } & (
  | {
      why?: undefined
      base: string
      ahead: number
      behind: number
      /** Its own newest ones, by their first line. */
      commits: string[]
      dirty: number
      /** The files that clash; null when this git cannot tell. */
      clash: string[] | null
      state: AgentState
      /** Nothing of the agent's can touch its files now. */
      rest: boolean
    }
  /** Why it cannot be compared; `on` is the branch its folder is on now, empty for none. */
  | { why: 'origin' | 'main' | 'unread' }
  | { why: 'elsewhere'; on: string }
)
export interface BranchProject {
  id: string
  /** Where `origin` is, as `host/group/name` in lower case; none without it. */
  origin?: string
  /** The fetch failed: the cards show what was last fetched. */
  stale: boolean
  cards: BranchCard[]
}
/** M86, M87: the card as it is after the press, or why not. */
export type BranchActResult = { card: BranchCard } | { error: string; detail?: string; fix?: 'terminal'; card?: BranchCard }

/** M94: somebody the forge says can review; `id` is what it asks them by. */
export interface NewMrPerson {
  id: string
  name: string
}
export type NewMrRefusal = { error: string; detail?: string; fix?: 'settings' | 'retry' }
/** M89, M90: what the page of a new MR starts with. */
export interface NewMrStart {
  branch: string
  base: string
  /** The commit it was read at: the one that goes up. */
  head: string
  title: string
  body: string
  forge?: ForgeId
  /** M93: without a forge, why no MR can be made here. */
  no?: NewMrRefusal
  /** None when nothing was tested. */
  qa?: { pass: number; fail: number; of: number }
  clash: string[] | null
  dirty: number
}
export interface NewMrAsk {
  head: string
  title: string
  body: string
  draft: boolean
  reviewers: NewMrPerson[]
}
/** M92–M94: `missing` are the ones that were asked and the forge does not name. */
export type NewMrResult = { created: string; missing: string[] } | { already: string } | (NewMrRefusal & { pushed?: true })

/** M95. `at` is when it was committed. */
export interface MrCommit {
  sha: string
  title: string
  author: string
  at: string
  url: string
}
export interface MrUnread {
  error: string
  detail?: string
  fix?: NetFix
}
export type MrCommits = { commits: MrCommit[]; more?: true } | MrUnread
/** M96: `group` is GitHub's app or GitLab's stage. */
export interface MrCheck {
  name: string
  group?: string
  state: 'failed' | 'running' | 'waiting' | 'passed' | 'skipped'
  seconds?: number
  optional?: true
  url: string
}
export type MrChecks = { checks: MrCheck[]; more?: true } | MrUnread

export interface MrApi {
  /** M95: read when its tab is opened. */
  commits(url: string): Promise<MrCommits>
  /** M96. */
  checks(url: string): Promise<MrChecks>
  /** M89: what a new MR of that work starts with. */
  newStart(id: string): Promise<NewMrStart | NewMrRefusal>
  /** M91: Claude writes the title and the description. */
  newWrite(id: string, short: boolean): Promise<{ title: string; body: string } | NewMrRefusal>
  /** M94. */
  newPeople(id: string, query: string): Promise<{ people: NewMrPerson[] } | NewMrRefusal>
  /** M92: pushes that commit and creates the MR. */
  newCreate(id: string, ask: NewMrAsk, confirmed: boolean): Promise<NewMrResult>
  list(): Promise<MrLists>
  /** Opens an MR of the latest listing in the browser; anything else is ignored (W52). */
  open(url: string): Promise<void>
  /** Queues a score for an MR of Mías or Me toca revisar; resolves when it is done (M14, M17). */
  score(url: string): Promise<MrScoreState>
  /** The state of each URL: queued, running, stored or failed. */
  scoreOf(urls: string[]): Promise<Record<string, MrScoreState>>
  onScoreChange(cb: (url: string, state: MrScoreState) => void): () => void
  /** The threads of an MR of the latest listing (M18, M22). */
  threads(url: string): Promise<MrThreads>
  /** Posts one reply to a thread of that MR as the person (M21). */
  reply(url: string, threadId: string, body: string): Promise<MrReply>
  /** M59. */
  resolve(url: string, threadId: string, resolved: boolean): Promise<MrResolveResult>
  /** M60: Claude's words for a reply, `new` for a comment on no thread; posts nothing. */
  /** M104: puts a reaction on a comment, or takes it away. */
  react(url: string, commentId: string, emoji: string, on: boolean): Promise<MrReactResult>
  suggest(url: string, threadId: string, hint: string): Promise<MrSuggestResult>
  /** M61: types the thread into the one agent on the MR's branch. */
  fixThread(url: string, threadId: string): Promise<MrFixThreadResult>
  /** M76: posts one comment on a line, only while the MR is still at `head`. */
  commentLine(url: string, note: MrLineNote): Promise<MrLineResult>
  /** M77: types the person's words about some lines into the one agent on the MR's branch. */
  fixLines(url: string, fix: MrLinesFix): Promise<MrFixThreadResult>
  /** M79: puts a proposed change in the branch of an own MR, only with `confirmed` true. */
  applyChange(url: string, change: MrChangeRef, confirmed: boolean): Promise<MrActResult>
  /** M81: approves an MR of Me toca revisar at `head`, only with `confirmed` true. */
  approve(url: string, head: string, confirmed: boolean): Promise<MrActResult>
  /** M83: fetches once per project. */
  branches(): Promise<BranchProject[]>
  /** M84: one card again, without a fetch; null when its work is gone. */
  branch(id: string): Promise<BranchCard | null>
  /** M86: brings origin's default branch into a work's own. */
  updateBranch(id: string): Promise<BranchActResult>
  /** M87: asks the work's agent to solve what clashes. */
  solveBranch(id: string): Promise<BranchActResult>
  /** Runs the lens review of an MR of Mías or Me toca revisar; resolves with its drafts when done (M25). */
  review(url: string): Promise<MrDraftsResult>
  /** The stored drafts of an MR (M26). */
  draftsOf(url: string): Promise<MrDraftsResult>
  /** Posts an open draft once as the MR's general comment (M27). */
  publishDraft(url: string, id: string): Promise<MrDraftsResult>
  /** Types an open draft into the one agent on the MR's branch (M28). */
  sendDraft(url: string, id: string): Promise<MrDraftsResult>
  /** M31: the branch of the one agent working on this MR, or null. */
  ciAgent(url: string): Promise<string | null>
  /** M30: asks that agent to fix the MR's failing CI. */
  fixCi(url: string): Promise<MrFixCiResult>
  discardDraft(url: string, id: string): Promise<MrDraftsResult>
  /** M46: the diff as files, the reviewers and the contract of an MR of the latest listing. */
  page(url: string): Promise<MrPage>
  /** M41: merges an MR of Mías that the forge says can merge; main refuses without `confirmed === true`. */
  merge(url: string, confirmed: boolean): Promise<MrMergeResult>
  /** M33: how an MR of the latest listing opens in Atril. */
  workFor(url: string): Promise<MrWork>
  /** M34: opens it as review session or continued workspace; a record of that kind already there is returned. */
  openWork(url: string): Promise<WorkspaceResult>
}

/** `agent` is a notice stored before `ask` and `done` were apart. */
export type NoticeKind = 'review' | 'comment' | 'ci' | 'cipass' | 'following' | 'opened' | 'gone' | 'merged' | 'closed' | 'agent' | 'ask' | 'done' | 'stuck' | 'stopped' | 'idle' | 'radar' | 'qa' | 'quota' | 'auto' | 'bot' | 'leave' | 'pod'

/** One notice; `title` is the MR's title or the work's name (its Jira key, else its branch), never translated. */
export interface Notice {
  id: string
  kind: NoticeKind
  /** Epoch ms. */
  at: number
  read: boolean
  title: string
  url?: string
  workspaceId?: string
  forge?: ForgeId
  /** The agent's own words as the hook wrote them (V3). */
  detail?: string
  /** An MR's source branch and project (W187). */
  branch?: string
  project?: string
  /** A work's repo, the Mac notification's subtitle (W177). */
  repo?: string
  /** What qa, radar, idle and quota notices fill in at the moment of showing (W48). */
  vars?: Record<string, string | number | null>
}

/** The notice types of Settings → Notificaciones; `merged` also rules `closed` and `gone`, `ask` the legacy `agent`. */
export type NotifyType = 'ask' | 'done' | 'stopped' | 'idle' | 'radar' | 'qa' | 'review' | 'comment' | 'ci' | 'cipass' | 'merged' | 'following' | 'opened' | 'quota' | 'auto' | 'bot' | 'leave' | 'pod'
/** Mac: Notices and the Mac; list: only Notices; mute: neither. */
export type NotifyRoute = 'mac' | 'list' | 'mute'
export type Weekday = 'mon' | 'tue' | 'wed' | 'thu' | 'fri' | 'sat' | 'sun'
/** V7: `$ATRIL_HOME/notifications.json`. */
export interface NotifySettings {
  types: Record<NotifyType, NotifyRoute>
  /** 5–120, a multiple of 5. */
  idleMinutes: number
  focus: boolean
  group: boolean
  /** `from`/`to` as HH:MM; `days` are quiet all day. */
  quiet: { on: boolean; from: string; to: string; days: Weekday[] }
}
export interface NotifyPatch {
  types?: Partial<Record<NotifyType, NotifyRoute>>
  idleMinutes?: number
  focus?: boolean
  group?: boolean
  quiet?: Partial<NotifySettings['quiet']>
}

/** W194: what a Mac notification asks the window to open. */
export type NotifyTarget = { kind: 'mr'; url: string } | { kind: 'notices' } | { kind: 'fixCi'; url: string } | { kind: 'close'; id: string } | { kind: 'auto'; id: string } | { kind: 'bot'; id: string } | ({ kind: 'pod' } & PodsAsked)
export type NotifyPermission = 'allowed' | 'blocked' | 'unknown'
export interface NotifyApi {
  /** V7. */
  get(): Promise<NotifySettings>
  /** V8: the stored settings after merging, or why they could not be saved. */
  set(patch: NotifyPatch): Promise<NotifySettings | { error: string; detail: string }>
  /** W193: that type's example on the Mac, past every rule. */
  test(type: NotifyType): Promise<'shown' | 'blocked'>
  /** W192. */
  permission(): Promise<NotifyPermission>
  /** W192: Settings del Sistema → Notificaciones. */
  openSystem(): Promise<void>
  /** Returns the unsubscribe function. */
  onOpen(cb: (target: NotifyTarget) => void): () => void
}

export interface NoticesApi {
  /** Newest first. */
  list(): Promise<Notice[]>
  /** Returns the list after marking. */
  markRead(ids: string[] | 'all'): Promise<Notice[]>
  /** V21: the person opened that workspace; its agent notices are read. */
  seen(workspaceId: string): Promise<Notice[]>
  /** V15: the work a merged or closed MR's notice can close (W187's match), or null. */
  closable(id: string): Promise<string | null>
  /** Returns the unsubscribe function. */
  onChange(cb: (items: Notice[]) => void): () => void
}

export type ForgeStatus = { saved: false } | { saved: true; account?: string; site?: string }

/** `idle` (W1162): at its prompt with nothing given since it started. */
export type AgentState = 'working' | 'needs-you' | 'done' | 'paused' | 'stopped' | 'idle'

/** W75: an option of the question due now, the person's own words for it (W640), or one of main's own actions; main chooses the keys. `always` (W1715): with which command, that main judges again. */
export type QuickChoice = { option: number; question: number } | { question: number; other: string } | { allow: true } | { always: string } | { deny: true } | { continue: true }
/** The question due now as numbers a Mac reply can answer (N3). */
export interface QuickReplies {
  options: string[]
  multiSelect: boolean
  question: number
}
export interface WaitQuestion {
  question: string
  header: string
  /** `preview`: what the agent sent to compare it by, as it came (W74). */
  options: { label: string; description: string; preview?: string }[]
  multiSelect: boolean
}
/** W1714: `say`, in English, is the key of its text. */
export interface Fact {
  sort: 'good' | 'bad' | 'neutral'
  say: string
  with?: Record<string, string>
}
/** W1714: `kind`, what «Always allow» would keep of it: only of what looks safe. */
export interface Judged {
  verdict: 'safe' | 'careful' | 'unknown'
  facts: Fact[]
  kind?: string
}
export type WaitKind = 'question' | 'permission' | 'turn-end'
/** W197–W202: what a needs-you agent waits for, as the card shows it. */
/** W1684: Claude ended the turn, not the agent. */
export type ClaudeFailure = 'limit' | 'login' | 'failed'
export interface AgentWait {
  /** Missing when the hook's text says nothing known (read by its prefix, as before W197). */
  kind?: WaitKind
  /** The hook's text, in Atril's words (W203). */
  text?: string
  questions: WaitQuestion[]
  /** The question main will answer next (W75). */
  next: number
  permission?: { tool: string; summary?: string }
  /** W1713: more than one permission is asked for, and nobody knows which is on screen. */
  several?: true
  /** W1714; none when only the name of the tool is known. */
  judged?: Judged
  idle: boolean
  /** W1425: when the wait began, in seconds; the idle reminder keeps it (W195). */
  since?: number
  /** W293: why a turn end shows: the same stop again, or the keep-going cap with the box it is on. */
  why?: 'loop' | 'cap' | 'stuck' | ClaudeFailure
  /** W1781: of a `limit`, when the plan refills. */
  until?: string
  box?: string
  /** W293: the agent's own last sentence. */
  said?: string
  /** W870: the flow's stop before code; absent for any other wait. */
  stop?: ApprovalStop
}
/** W870: the question due now and its options' indexes that approve and stop. */
export interface ApprovalStop {
  question: number
  approve: number
  halt: number
}
/** W660: `fix: 'reopen'` when the agent was gone; the window offers «Volver a abrir». */
export type QuickAnswer = { ok: true } | { error: string; fix?: 'reopen'; /** W1810: the subagent is no longer there. */ ended?: true }

export interface StatusApi {
  list(): Promise<Record<string, AgentState>>
  /** What that workspace's agent waits for; null while it is not needs-you. */
  wait(workspaceId: string): Promise<AgentWait | null>
  /** W1936: what the agent left running when it last stopped. */
  background(workspaceId: string): Promise<BackgroundTask[]>
  /** W204: the composer's text, pasted into that workspace's agent pane, then Enter. */
  compose(workspaceId: string, text: string): Promise<QuickAnswer>
  /** W1810: kept for a subagent that runs; nothing is typed. */
  tell(workspaceId: string, agentId: string, text: string): Promise<QuickAnswer>
  /** Sends one answer to that workspace's agent (W75). */
  answer(workspaceId: string, choice: QuickChoice): Promise<QuickAnswer>
  /** W1716: the kinds of command that work no longer asks for. */
  allowed(workspaceId: string): Promise<string[]>
  /** W1716: takes one of them out. */
  askAgain(workspaceId: string, kind: string): Promise<QuickAnswer>
  /** Escape into a working agent and marks it paused (W86). */
  pause(workspaceId: string): Promise<QuickAnswer>
  /** Asks a paused agent to go on and clears the mark (W87). */
  resume(workspaceId: string): Promise<QuickAnswer>
  /** W913: types `/compact` into an agent waiting at its prompt. */
  compact(workspaceId: string): Promise<QuickAnswer>
  /** Returns the unsubscribe function. */
  onChange(cb: (id: string, state: AgentState) => void): () => void
  /** A notification was clicked: select that workspace. */
  onOpen(cb: (id: string) => void): () => void
}

export type ActivityKind = 'prompt' | 'read' | 'edit' | 'run' | 'fail' | 'search' | 'agent' | 'tool' | 'says' | 'asks' | 'stuck' | 'tells'

export interface ActivityLine {
  /** Epoch seconds. */
  at: number
  kind: ActivityKind
  text: string
  /** W1845: whom it tells: the agent of a work, or its own without one, or a subagent by id or name. */
  to?: { work?: string; sub?: string }
  /** The subagent that tells it; the work's own agent without it. */
  by?: string
  /** The same in a few words, by who tells it. */
  brief?: string
}

/** W891: what happened in a work while it was not the selected one. */
export interface AwaySummary {
  /** The stamp it is measured from, epoch ms. */
  since: number
  /** Newest first, the work's own (`workBase..HEAD`). */
  commits: { sha: string; subject: string }[]
  /** Texts of the current change's boxes closed by those commits, in checklist order. */
  boxes: string[]
  asked: number
  answered: number
}

export interface AwayApi {
  /** W890: the window selected this work (or none); the summary when it was left for 10 min or more. */
  visit(workspaceId: string | null): Promise<AwaySummary | null>
  /** W1918: the one of these that was open last. */
  last(workspaceIds: string[]): Promise<string | null>
}

export interface ActivityApi {
  /** Newest first. */
  get(workspaceId: string): Promise<ActivityLine[]>
  /** The newest line of every workspace that has one. */
  latest(): Promise<Record<string, ActivityLine>>
  /** Returns the unsubscribe function; `lines` is newest first. */
  onChange(cb: (workspaceId: string, lines: ActivityLine[]) => void): () => void
}

export interface SubagentEntry {
  id: string
  type: string
  /** From the subagent's meta file (or stored by an older hook), cut at 120 characters; absent without one. */
  description?: string
  /** Epoch seconds. */
  startedAt: number
  /** Epoch seconds; absent while it runs. */
  endedAt?: number
}

/** One line of a subagent's own transcript, Claude Code style; `more` is how many result lines were hidden. */
export interface SubagentLine {
  kind: 'prompt' | 'text' | 'tool' | 'result' | 'thinking'
  text: string
  more?: number
}

/** W1522: one listed subagent, told whole from its transcript; empty fields when there is none to read. */
export interface TeamMember {
  id: string
  ask: string
  steps: ChatStep[]
  /** The last thing it said: its answer, once it ended. */
  said: string
  tokens: number
  model: string | null
  /** W1707: its own: the last one it made, or that of the folder made for it. */
  branch?: string
}

export interface SubagentsApi {
  /** In file order (oldest first). */
  get(workspaceId: string): Promise<SubagentEntry[]>
  /** The subagent's transcript as lines, read in main from the path the hook stored; [] when there is none. */
  log(workspaceId: string, agentId: string): Promise<SubagentLine[]>
  /** W1522: in the order of `get`. */
  team(workspaceId: string): Promise<TeamMember[]>
  /** Returns the unsubscribe function. */
  onChange(cb: (workspaceId: string, entries: SubagentEntry[]) => void): () => void
}

/** W93: a workspace's usage at API prices; `usd` is null when no model in it has a price. */
export interface WorkCost {
  tokens: number
  usd: number | null
  /** Models seen without a price, so their tokens count and their cost does not. */
  unpriced: string[]
}

/** W1516: what the messages of one local day used, by what it was. */
export interface DaySpend {
  /** The conversation gone over again (cache read). */
  reread: number
  /** Read for the first time (input and cache write). */
  fresh: number
  written: number
  /** At API prices; null when no message had one. */
  usd: number | null
  /** Some message's model has no price, so the money falls short. */
  unpriced: boolean
}

/** W1517: from most to least; a closed work has no id. */
export interface Spend extends DaySpend {
  works: { id?: string; name: string; tokens: number }[]
}

/** W911: how full the agent's context window is, from its newest answer. */
export interface ContextReading {
  percent: number
  window: number
}

export interface CostApi {
  /** Null when the hook has not said where the workspace's transcript is. */
  get(workspaceId: string): Promise<WorkCost | null>
  /** W1517: today and the last 7 local days, today with them. */
  spend(): Promise<{ today: Spend; week: Spend }>
  /** W912: null when no answer in the transcript's tail says it. */
  context(workspaceId: string): Promise<ContextReading | null>
  /** W912: pushed with the cost poll, only when it changed. Returns the unsubscribe function. */
  onContext(cb: (workspaceId: string, reading: ContextReading | null) => void): () => void
  /** Main reads at most every 30 s and pushes only a changed total. Returns the unsubscribe function. */
  onChange(cb: (workspaceId: string, cost: WorkCost | null) => void): () => void
}

/** W95: one line of $ATRIL_HOME/history.jsonl per workspace removed; never content. */
export interface HistoryEntry {
  branch: string
  repoId: string
  jiraKey?: string
  mode: WorkspaceRecord['mode']
  stage?: StageName
  change?: string
  createdAt?: number
  closedAt: number
  cost: WorkCost | null
  /** W306: it was marked merged when it closed. */
  merged?: true
  /** W172: seconds in each Libretto step; a step whose ends are unknown is absent. */
  steps?: HistorySteps
  /** W1517: by local day (`YYYY-MM-DD`), the last 7 when it closed. */
  days?: Record<string, DaySpend>
}

export interface HistorySteps {
  spec?: number
  plan?: number
  build?: number
  wrapup?: number
}

export interface HistoryApi {
  /** Every line of the file (at most 200), newest first. */
  list(): Promise<HistoryEntry[]>
  /** Main pushes the whole list after each line it appends. Returns the unsubscribe function. */
  onChange(cb: (entries: HistoryEntry[]) => void): () => void
}

export type QaKind = 'expo' | 'react-native' | 'flutter' | 'android' | 'ios' | 'web'

/** W120: what QA can open a project in. */
export type QaPlatform = 'chrome' | 'safari' | 'android' | 'ios'

/** W120–W122: one way to test a workspace; `key` is `platform:dir`, `dir` relative to the workspace ('' for its root). */
export interface QaTarget {
  key: string
  platform: QaPlatform
  dir: string
  command: string
  why: string
  source: 'detected' | 'file' | 'manual'
  /** W1630: the phones that can be tested along with it, and which are chosen; absent when none can. */
  others?: Array<{ platform: QaPlatform; on: boolean }>
}

export interface QaTargets {
  targets: QaTarget[]
  /** The repo's chosen key, else the first target's; null with no targets. */
  chosen: string | null
  /** W121's line when .atril/qa.json could not be used. */
  note: string | null
}

export interface QaManualRequest {
  platform: QaPlatform
  dir: string
  command: string
}

/** One screenshot of a QA run: `src` is a data URL, so the window never opens a local file. */
export interface QaShot {
  name: string
  /** mtime in ms. */
  at: number
  src: string
}

export interface QaStatus {
  /** The repo's chosen target; null when none is known (screenshots still come). */
  target: QaTarget | null
  /** The QA pane is still in tmux. */
  live: boolean
  /** Newest first, the 12 newest of at most 2 MB each. */
  shots: QaShot[]
}

export type QaResult = { ok: true } | { error: string }
export type QaTargetsResult = QaTargets | { error: string }

/** W125: the fixes main knows; the window sends only one of these names. */
export type QaFix = 'pick-manual' | 'install-node' | 'install-android-studio' | 'create-avd' | 'update-xcode' | 'open-xcode' | 'open-workspace'

/** W125: why QA cannot launch, what that stops, its one fix and the technical detail. */
export interface QaProblem {
  what: string
  cant: string
  fix: QaFix
  detail: string
}

export type QaLaunchResult = { ok: true } | { error: string; problem?: QaProblem }

/** `open`: the workspace the window should open («Ver el otro QA»). */
export type QaFixResult = { ok: true; open?: string } | { error: string }

export interface QaCriterion {
  id: string
  text: string
}

export interface QaStep {
  text: string
  ms?: number
  /** A bare file name in the workspace's QA folder, with its mtime in `shotAt`. */
  shot?: string
  shotAt?: number
  /** W240: the screen this step shows, as a slug the QA agent names. */
  view?: string
}

export interface QaEntry {
  id: string
  status: 'pass' | 'fail' | 'untested'
  note: string
  steps: QaStep[]
}

/** W113/W114: the current change's criteria and what the QA agent's report.json said about them, validated by main. */
export interface QaReport {
  change: string | null
  criteria: QaCriterion[]
  entries: QaEntry[]
  /** report.json's mtime in ms; 0 when there is none. */
  at: number
  /** W123: the chosen target, every target and W121's line. */
  target: QaTarget | null
  targets: QaTarget[]
  note: string | null
  branch: string
  head: string
}

export interface QaBugRequest {
  to: 'jira' | 'agent'
  title: string
  body: string
}

export type QaBugResult = { key: string } | { ok: true } | { error: string }

/** W174: the work's own MR, null when it has none. */
export type QaMr = { url: string } | null

/** W242/W243: why a picture does not go to the MR. */
export type QaPictureReason = 'not-png' | 'too-big' | 'too-many' | 'unreadable' | 'token' | 'email' | 'host' | 'path' | 'machine'

/** W241: one criterion's picture as main would send it; `src` is the cleaned PNG, only on a `send` row. */
export interface QaPictureRow {
  id: string
  status: QaEntry['status']
  view?: string
  verdict: 'send' | 'blocked'
  reason?: QaPictureReason
  src?: string
}

/** W170/W171: the MR it reached, or W150's sentence with its fix and folded code. */
export type QaPublishResult = { url: string } | { error: string; detail?: string; fix?: NetFix | 'recheck' }

/** W241: no rows and no token when no criterion has a shot. */
export type QaPrepared = { rows: QaPictureRow[]; token: string | null } | { error: string; detail?: string; fix?: NetFix | 'recheck' }

/** W1622: `src` is missing while there is nothing to see yet. */
export interface QaLive {
  /** One QA of the work, told from the one before. */
  run: string
  /** W1828: when this run was launched, in ms. */
  since: number
  held: boolean
  screens: QaScreen[]
}
/** W1633: `src` only when it was asked for and gave one. */
export interface QaScreen {
  platform: QaPlatform
  device?: string
  src?: string
}
/** W1624: `press` in parts of the picture, from 0 to 1. */
export type QaTouch = { press: [number, number] } | { write: string } | { enter: true } | { scroll: 'up' | 'down' }

/** W1656: an element of the page under test. All of it is said by the page. */
export interface QaPlace {
  path: string
  selector: string
  tag: string
  words: string
  w: number
  h: number
}
/** W1656, W1658: the picture kept, and where in the page; a phone has no page. */
export type QaPointed = { picture: string; place?: QaPlace } | Exclude<QaResult, { ok: true }>

/** W1638: the same screen, by the run before and by this one; two data URLs. */
export interface QaPair {
  before: string
  now: string
}

export interface QaApi {
  /** null: nothing of that work can be seen live. */
  /** W1830: `none` says who is being tested without looking at any device. */
  live(workspaceId: string, only?: QaPlatform | 'none'): Promise<QaLive | null>
  take(workspaceId: string): Promise<QaResult>
  give(workspaceId: string): Promise<QaResult>
  touch(workspaceId: string, platform: QaPlatform, act: QaTouch): Promise<QaResult>
  /** W1656: what is at a point of the picture, in parts from 0 to 1; it touches nothing. */
  point(workspaceId: string, platform: QaPlatform, at: [number, number]): Promise<QaPointed>
  /** Brings the Simulator to the front, for an iPhone. */
  simulator(workspaceId: string): Promise<QaResult>
  /** null: no such workspace. */
  report(workspaceId: string): Promise<QaReport | null>
  /** `criterion` null: test them all again (W116). */
  retest(workspaceId: string, criterion: string | null): Promise<QaLaunchResult>
  /** null: that criterion ends on no screen that changed. */
  before(workspaceId: string, criterion: string): Promise<QaPair | null>
  bug(workspaceId: string, req: QaBugRequest): Promise<QaBugResult>
  /** null: no such workspace. */
  status(workspaceId: string): Promise<QaStatus | null>
  /** `key`: the target to launch; the repo's chosen one when absent. */
  launch(workspaceId: string, key?: string): Promise<QaLaunchResult>
  /** W125: runs the named fix; `pick-manual` is the window's own. */
  fix(workspaceId: string, fix: QaFix): Promise<QaFixResult>
  stop(workspaceId: string): Promise<QaResult>
  /** W123: the tab pressed, remembered for the repo. */
  choose(workspaceId: string, key: string): Promise<QaTargetsResult>
  /** W122: «Elegir a mano»; refused with a sentence. */
  manual(workspaceId: string, req: QaManualRequest): Promise<QaTargetsResult>
  unmanual(workspaceId: string, key: string): Promise<QaTargetsResult>
  /** W1630: one more device for the chosen target, or one less. */
  other(workspaceId: string, platform: QaPlatform, on: boolean): Promise<QaTargetsResult>
  /** W174: the work's MR among the person's own (Mías), by repo and branch. */
  mrFor(workspaceId: string): Promise<QaMr>
  /** W170: one general comment with the QA's result on that MR. */
  /** W241: the pictures that would go, checked on this Mac; nothing is written anywhere. */
  preparePublish(workspaceId: string): Promise<QaPrepared>
  /** W170 without a token; W245–W249 with the token preparePublish gave. */
  publish(workspaceId: string, token?: string): Promise<QaPublishResult>
}

export type StageName = 'no-libretto' | 'intake' | 'spec' | 'plan' | 'build' | 'done' | 'landed'

export interface Checklist {
  file: string
  total: number
  closed: number
  firstOpen?: string
}

export interface FlowStage {
  stage: StageName
  change?: string
  others: string[]
  checklist?: Checklist
}

export interface FlowDoc {
  name: string
  text: string
  mtimeMs: number
}

/** W1493: a changed file and when it was last written, in ms; none for a deleted one. */
export type CodeChange = FileChange & { at?: number }
/** W1494: a whole file with its changes in place. `binary` and `cut` (over 1 MB) carry no lines. */
export interface WorkFile {
  path: string
  lines: MrPageLine[]
  binary?: true
  cut?: true
}
export interface CodeApi {
  /** The files that differ from the work's base, Libretto's documents aside. */
  list(workspaceId: string): Promise<CodeChange[]>
  /** Null for a path git does not list in that work. */
  file(workspaceId: string, path: string): Promise<WorkFile | null>
  /** Opens it in the Mac's text editor; false when it could not. */
  edit(workspaceId: string, path: string): Promise<boolean>
}
/** W1539: a file that going back would change, remove, or bring back. */
export interface BackFile {
  path: string
  how: 'changed' | 'gone' | 'back'
}
/** `seen` stands for the files of now: `go` takes it back, and refuses if they are others by then. */
export type BackResult = { files: BackFile[]; seen: string } | { error: string; detail?: string }
/** W1538: when each of the person's messages left its files kept, and what the last move left to undo. */
export interface BackList {
  at: number[]
  undo: string | null
}
export interface BackApi {
  /** Nothing while the agent does not rest. */
  list(workspaceId: string): Promise<BackList>
  /** What going back to it would do. */
  look(workspaceId: string, to: string): Promise<BackResult>
  go(workspaceId: string, to: string, seen: string): Promise<BackResult>
  /** Gives up undoing: the files stay as they are. */
  settle(workspaceId: string): Promise<void>
}
export interface FileChange {
  path: string
  status: 'A' | 'M' | 'D'
  added: number
  removed: number
}

/** F52: what proved a closed box, as its closing line in the checklist says. */
export interface BoxProof {
  evidence: string
  mutation?: string
}

/** F36: one checklist box with the code of its range; pending boxes carry none. */
export interface FlowBox {
  /** Position in the current checklist, from 0. */
  index: number
  text: string
  state: 'closed' | 'current' | 'pending'
  /** Short id of the commit that closed it; absent when it was ticked without one. */
  commit?: string
  files?: FileChange[]
  /** Only on the current box: the criterion ids its `Closes:` names, with the text of each when a document defines it. */
  closes?: { id: string; text?: string }[]
  proof?: BoxProof
}

export interface FlowBoxes {
  boxes: FlowBox[]
  /** Added plus removed lines of the whole branch (F25). */
  total: number
}

/** W1123: what the agent's own test runs showed for a new test file. */
export type TestSeen = 'red-green' | 'green' | 'red'
export interface NewTest {
  path: string
  seen: TestSeen | null
}
/** W1124: the work's new test files, or why they could not be listed. */
export type NewTests = { files: NewTest[] } | { error: string; detail: string }
/** W1131: the work's open MR and whether its description has a «Demo» video; null without one. */
export type ProofVideo = { url: string; forge: ForgeId; video: boolean } | { error: string; detail: string; fix?: NetFix | 'recheck' } | null

/** W1441: a criterion of the change, with its `Proof:` lines. */
export interface ReviewCriterion {
  id: string
  text: string
  tests: string[]
}
/** W1441: a box of the checklist seen as a part of what was promised. */
export interface ReviewPoint {
  text: string
  closed: boolean
  proof?: BoxProof
  criteria: ReviewCriterion[]
}
export interface WorkReview {
  change: string
  /** The change folder is gone: it was read from the commit that deleted it (W1442). */
  landed: boolean
  /** The full commit id «Aceptar» remembers. */
  head: string
  /** Paths not committed. */
  dirty: number
  points: ReviewPoint[]
  /** Criteria no box names. */
  loose: ReviewCriterion[]
  /** The text of proposal.md. */
  doc: string
}

export interface FlowDocs {
  change: string
  files: FlowDoc[]
}

export interface LibrettoQueued {
  name: string
  /** YYYY-MM-DD from the `Queued:` line. */
  date: string
  /** The request as written, without the quote marks; what «Editar» opens. */
  ask: string
  reading?: string
  /** A local branch feat/<name> exists. */
  started: boolean
}
/** `total` 0 means the folder has no checklist. */
export interface LibrettoInFlight {
  name: string
  closed: number
  total: number
  firstOpen?: string
}
/** `untracked`: `.agents/` exists but git holds none of it and does not ignore it (W1193); `fix` a missing folder (W1183). */
export type LibrettoState = { none: true } | { queued: LibrettoQueued[]; inFlight: LibrettoInFlight[]; untracked?: true } | { error: string; fix?: 'settings' }

/** What each repo card on the Libretto screen counts; `none` is a repo without `.agents/changes/`. */
export interface LibrettoCounts {
  none: boolean
  queued: number
  inFlight: number
}
/** W652: a git step that failed carries git's words in `detail` and Terminal as its fix. */
export type IdeaResult = { ok: true } | { error: string; detail?: string; fix?: 'terminal' }
/** `key` with `error`: the issue exists but the idea could not be removed. */
export type IdeaJiraResult = { key: string; error?: string; detail?: string; fix?: 'terminal' } | { error: string }

/** W952: the criteria of one spec (or change) file, under the folder's name. */
export interface SpecGroup {
  capability: string
  file: string
  criteria: string[]
}
/** W952/W953/W957: what «Comprobar specs» answers; `error` carries its own sentences and one fix. */
export type SpecCheck =
  | { clear: true }
  | { none: true }
  | { orphans: string[]; unproven: SpecGroup[]; notEars: SpecGroup[] }
  | { error: string; cant: string; detail?: string; fix: 'ripgrep' | 'retry' }

/** W1080: one entry of `.agents/lessons.md`, from its `## date · change · seam` heading. */
export interface Lesson {
  date: string
  change: string
  /** `''` when the heading has fewer than three parts. */
  seam: string
  text: string
  /** A body line starts with `Resolved:` (the retro spent it). */
  resolved: boolean
  /** W1719: `libretto lessons` names it: no working check catches it. */
  noCheck?: true
}
export interface LessonGroup {
  seam: string
  lessons: Lesson[]
}
/** `groups` empty: no lessons file, a linked one, or one with no entry. */
export type LessonsState = { groups: LessonGroup[] } | { error: string; detail?: string }

export interface LibrettoApi {
  state(repoId: string): Promise<LibrettoState>
  /** Counts for every registered repo, by id. */
  repos(): Promise<Record<string, LibrettoCounts>>
  queue(repoId: string, text: string): Promise<{ name: string } | { error: string; detail?: string; fix?: 'terminal' }>
  start(repoId: string, name: string): Promise<WorkspaceResult>
  edit(repoId: string, name: string, text: string): Promise<IdeaResult>
  drop(repoId: string, name: string): Promise<IdeaResult>
  jira(repoId: string, name: string): Promise<IdeaJiraResult>
  /** W951: runs the bundled spec-drift in the repo, no Claude. */
  specs(repoId: string): Promise<SpecCheck>
  /** W955: shows a repo-relative file in Finder; false when main refuses it. */
  openFile(repoId: string, file: string): Promise<boolean>
  /** W1060: runs the person's `libretto init` in that repo. */
  init(repoId: string): Promise<LibrettoInitResult>
  lessons(repoId: string): Promise<LessonsState>
  /** W1082: a new work whose agent runs `/libretto:libretto-retro`; only ever on the person's press. */
  retro(repoId: string): Promise<WorkspaceResult>
}

export type LibrettoInitResult = { ok: true } | { error: string; detail?: string; fix?: 'terminal' | 'settings' }

/** W1645: the work's task, and its MR as the lists know it. */
export interface OutPlaces {
  task?: string
  mr?: { url: string; ref: string }
}

/** A part of the page, in its own pixels. */
export interface OutPart {
  x: number
  y: number
  width: number
  height: number
}

export type ToJiraResult = { key: string } | { error: string; detail?: string; fix?: NetFix }

export interface FlowApi {
  /** Also starts watching that workspace (and stops watching any other); null stops all. */
  get(workspaceId: string | null): Promise<FlowStage | null>
  /** Returns the unsubscribe function. */
  onChange(cb: (workspaceId: string, stage: FlowStage) => void): () => void
  /** The current change's proposal.md and spec-*.md (F13). */
  docs(workspaceId: string): Promise<FlowDocs | null>
  /** F16: main re-reads the agent state and the file's mtime before writing. */
  save(workspaceId: string, change: string, name: string, text: string, mtimeMs: number): Promise<{ mtimeMs: number } | { error: string } | { conflict: true }>
  /** F36: the checklist boxes of the current change, each with the code of its range. */
  boxes(workspaceId: string): Promise<FlowBoxes>
  /** F37: one file's diff over one box's range; empty for anything outside it. */
  boxDiff(workspaceId: string, index: number, path: string): Promise<string>
  /** W1041: main builds the work report and writes the clipboard; the window never receives the text. */
  report(workspaceId: string): Promise<{ copied: true } | { error: string; detail?: string }>
  /** W1443: what the work promised and proved; null when there is nothing to review. */
  review(workspaceId: string): Promise<WorkReview | null>
  /** F56: posts the contract as a comment on the work's Jira task, or updates the one it posted. */
  toJira(workspaceId: string): Promise<ToJiraResult>
  /** W1124: new test files and whether the agent's runs showed them red, then green; null outside the flow. */
  tests(workspaceId: string): Promise<NewTests | null>
  /** W1131, W1132: `fresh` lists the forges again («Volver a comprobar»). */
  proof(workspaceId: string, fresh: boolean): Promise<ProofVideo>
}

export interface UsageWindow {
  pct: number
  /** ISO timestamp, null when the endpoint omits it. */
  resetsAt: string | null
}

export type UsageResult =
  | { fiveHour: UsageWindow; sevenDay: UsageWindow; /** Set when the latest read failed: these values are from `since`. */ stale?: { since: number } }
  | { error: string; detail: string; fix: 'retry' | 'claude' }

export interface UsageApi {
  get(): Promise<UsageResult>
  /** W20: opens Terminal running `claude`, where the person signs in again. */
  fix(): Promise<{ ok: true } | { error: string }>
  /** Returns the unsubscribe function. */
  onChange(cb: (u: UsageResult) => void): () => void
}

/** One entry of «Qué me toca», already ordered by main. */
export type NextItem = { kind: 'agent'; id: string; stop?: true } | { kind: 'task'; key: string }

export interface NextUpApi {
  get(): Promise<NextItem[]>
  /** Returns the unsubscribe function. */
  onChange(cb: (items: NextItem[]) => void): () => void
}

export type MenuAction =
  | { kind: 'focus'; target: 'sidebar' | 'flow' }
  | { kind: 'next' }
  | { kind: 'select'; index: number }
  | { kind: 'tutorial' }
  | { kind: 'palette' }
  | { kind: 'sidebar' }
  | { kind: 'focusMode' }
  | { kind: 'back' }
  | { kind: 'overview' }
  | { kind: 'bigCode' }
  | { kind: 'code' }
  | { kind: 'find' }

export type Theme = 'light' | 'dark' | 'auto'
export type { Palette }

export interface BackgroundTask {
  id: string
  text: string
}

/** W1463: one tool the agent used. */
export interface ChatStep {
  name: string
  arg: string
  failed: boolean
  /** W1709: of a `Bash`, as it was run; `cut`, longer than what comes. */
  command?: string
  cut?: true
  /** The end of what it answered, none until it does, and how many lines are before; `lost`, it ended and that is all that is known. */
  out?: string
  more?: number
  lost?: true
  /** W1937: the name of the automation it kept. */
  automation?: string
  /** W1942: the service whose page to sign in it was given. */
  signIn?: { server: string; url: string }
}
/** W1943 */
export type AsideAnswer = { answer: string } | Exclude<QuickAnswer, { ok: true }>
/** W1939: how keeping a key went; `taken`, there is one with that name. */
export type KeyKept = 'kept' | 'taken' | 'refused' | 'failed'
/** W1463: what was said and done in a work, read from its transcript. `at` is ISO, or '' when the line had none. */
/** W1674: something that happened in the conversation and nobody said; `text` is Claude Code's own words. */
export interface ChatEvent {
  what: 'limit' | 'login' | 'slept' | 'failed' | 'stopped' | 'background' | 'ran' | 'recap' | 'scheduled' | 'killed' | 'note' | 'hook'
  text: string
  /** When the plan refills. */
  until?: string
  bad?: true
  /** What the person ran with `!`. */
  command?: string
}
export type ChatMessage = { id: string; at: string } & (
  | { kind: 'person'; text: string; asked?: string; /** A slash command, as W1464 gives it back. */ command?: true; /** W1504: what `shot` gives each picture for. */ shots?: string[] }
  | { kind: 'agent'; text: string }
  | { kind: 'did'; steps: ChatStep[]; shots?: string[] }
  | { kind: 'cut'; /** W1676: how many tokens it had, and has. */ tokens?: [number, number] }
  | ({ kind: 'event' } & ChatEvent)
)
/** `cursor` is given back as is to ask for what is before. */
export type ChatPage = { messages: ChatMessage[]; more: boolean; cursor: string } | { unreadable: string }
/** W1466: a whole last page in place of what there was, or messages to add, or to replace by id. */
export type ChatNews = { page: ChatPage } | { messages: ChatMessage[] }

/** W1646: a message with the words looked for, and what is around them. */
export interface ChatFound {
  id: string
  at: string
  who: 'person' | 'agent'
  before: string
  match: string
  after: string
}
/** `more`: there were others further back. */
export type ChatFinds = { found: ChatFound[]; more: boolean } | { unreadable: string }
/** W1662: the same, in which work. */
export type ChatSaid = ChatFound & { work: string }
/** W1649: a copy, as Claude Code deletes its conversations. */
export interface KeptMessage {
  id: string
  at: string
  who: 'person' | 'agent'
  text: string
}
/** The latest message first; `full` at 200. */
export type KeptAnswer = { kept: KeptMessage[] } | { refused: 'full' | 'disk' }

/** W1506: a picture or a video as a `data:` address; `big` is over 25 MB. */
export type WorkMedia = { kind: 'image' | 'video'; src: string } | { big: true }

/** W1606: a picture kept for an agent, or why it was not. */
export type Given = { path: string } | { refused: 'gone' | 'kind' | 'big' | 'disk' }
/** W1641: what a link of the conversation is, by its address and what Atril has already read. */
export interface LinkCard {
  url: string
  kind: 'mr' | 'task' | 'figma'
  ref: string
  title?: string
  /** In the person's language, or as Jira says it. */
  state?: string
  tone?: 'bad' | 'ok'
  /** An MR of the lists: it opens in its screen. */
  here?: true
}

/** W1892: `opens`: with its own program, for it only shows it. */
export interface FoundFile {
  opens: boolean
}
export type FileWay = 'finder' | 'open' | 'copy'

export interface ChatApi {
  /** Follows one work, or none: its last page comes first through `onNews`. */
  follow(workspaceId: string | null): void
  /** The page before `cursor`. */
  page(workspaceId: string, cursor: string): Promise<ChatPage>
  /** W1505: a picture of the conversation, by its reference. */
  shot(workspaceId: string, ref: string): Promise<string | null>
  /** W1506: a file a message names, from inside the work's folder. */
  media(workspaceId: string, path: string): Promise<WorkMedia | null>
  /** W1614: the files of the work, from its folder. */
  names(workspaceId: string): Promise<string[]>
  /** W1892: which of the files messages name are there, in the same order. */
  where(workspaceId: string, names: string[]): Promise<(FoundFile | null)[]>
  /** W1892: does that with one; false when it could not. */
  file(workspaceId: string, name: string, way: FileWay): Promise<boolean>
  /** W1606: keeps a picture where the work's agent can open it. */
  give(workspaceId: string, bytes: Uint8Array): Promise<Given>
  /** Where a file dropped, pasted or picked is; '' for one that is not on the disk. */
  pathOf(file: File): string
  /** W1641: up to six, and nothing is asked of anybody. */
  links(urls: string[]): Promise<LinkCard[]>
  /** W1930: the MRs and then the tasks Atril last read; nobody is asked. */
  known(): Promise<LinkCard[]>
  /** W1646: null when the same window has asked for others since. */
  find(workspaceId: string, words: string): Promise<ChatFinds | null>
  /** W1662: in every work, the latest first; null as above. */
  findAll(words: string): Promise<ChatSaid[] | null>
  /** W1939 */
  key(name: string, key: string, replace: boolean): Promise<KeyKept>
  /** W1943 */
  aside(workspaceId: string, question: string): Promise<AsideAnswer>
  kept(workspaceId: string): Promise<KeptMessage[]>
  /** W1649: keeps a message, or takes it away. */
  keep(workspaceId: string, message: KeptMessage, on: boolean): Promise<KeptAnswer>
  /** W1645: where a message of the work can be posted. */
  places(workspaceId: string): Promise<OutPlaces>
  /** W1643: opens the Mac's own menu under that part of the page; false when it did not. */
  share(text: string, under: OutPart): Promise<boolean>
  /** W1644: that part of the page as a picture in the clipboard; false when there is none. */
  picture(part: OutPart): Promise<boolean>
  /** F60: one new comment in the work's Jira task. */
  toTask(workspaceId: string, words: string): Promise<ToJiraResult>
  /** Opens an http(s) address in the person's browser; anything else does nothing. */
  open(url: string): Promise<void>
  /** W1928: the address where a page an agent proposes is served; it fails when it is empty or too large. */
  trial(page: string): Promise<string>
  onNews(cb: (workspaceId: string, news: ChatNews) => void): () => void
}

/** What the app remembers about itself in ~/.atril/ui.json. */
/** P4: the first of these that a pod is. */
export type PodState = 'leaving' | 'finished' | 'down' | 'starting' | 'well'
/** P3: `container` is the one that speaks for the pod (P15), empty when it has none yet; `before`, its words are of the run before. */
export interface Pod {
  ns: string
  name: string
  /** P16: `<kind>/<name>` of what it belongs to, which is what is watched. */
  of: string
  born: string
  state: PodState
  /** kubectl's own word, e.g. `CrashLoopBackOff`; empty when all is well. */
  reason: string
  restarts: number
  since: string
  container: string
  before: boolean
}
export type PodAsk = Pick<Pod, 'ns' | 'name' | 'container' | 'before'>
export interface PodEvent {
  at: string
  bad: boolean
  text: string
  times: number
}
/** P6: either half can fail on its own, with kubectl's words. */
export interface PodDetail {
  lines: string[] | { why: string }
  events: PodEvent[] | { why: string }
}
/** P7: why a cluster cannot be read. */
export type PodsTrouble = 'no-kubectl' | 'no-cluster' | 'signed-out' | 'silent' | 'not-allowed' | 'other'
export interface PodsProblem {
  trouble: PodsTrouble
  detail: string
  /** P46: it can be signed in to; the pods then come back by themselves, or with a press. */
  way?: 'back' | 'press'
}
/** P45: connected, not asked yet, or what is wrong. */
export type KubeState = 'in' | 'unasked' | PodsProblem
export type Clusters = { names: string[]; current: string | null } | PodsProblem
/** P5: `only` when they are those of one namespace, for want of leave to see the rest. */
export type PodList = { pods: Pod[]; only: boolean } | PodsProblem
/** P17: something whose pods are watched. */
export interface PodThing {
  cluster: string
  ns: string
  of: string
}
/** P29: what a notice opens «Pods» on; without `of`, its cluster. */
export interface PodsAsked {
  cluster: string
  ns?: string
  of?: string
}
/** P38: what is watched, and whether Claude looks into why it falls. */
export interface PodWatch {
  things: PodThing[]
  why: boolean
}
/** P32: what it looks like and what to look at first; or why there is no answer. */
export type PodWhy = { looks: string; first: string } | { error: string; detail: string }
/** P55: what there is between two versions, in the one project that has both. */
export interface PodCommits {
  project: string
  commits: { title: string; url?: string }[]
  more: boolean
}
/** P98: what only the first of two versions has, and what only the second. */
export interface PodLeft {
  project: string
  ahead: Omit<PodCommits, 'project'>
  behind: Omit<PodCommits, 'project'>
}
/** P96: an environment: a cluster, or one of its namespaces. */
export interface PodSide {
  cluster: string
  ns?: string
}
/** P96, P97: a Deployment in two environments; an empty namespace is a side that does not have it. */
export interface PodVersions {
  name: string
  ns: [from: string, to: string]
  same: boolean
  /** Those that are not the same or, when all are, all of them. */
  images: { name: string; from: string; to: string }[]
  /** The two images to ask `left` for: only with one that is not the same, on both sides. */
  ask?: [from: string, to: string]
}
/** P96: the namespaces of each side and whether it only sees one; or which side could not be read. */
export type PodCompare = { spaces: [string[], string[]]; only: [boolean, boolean]; rows: PodVersions[] } | (PodsProblem & { side: 0 | 1 })
/** P52, P53: the last deployment against the one before; null for what is not a Deployment. */
export type PodChange =
  | {
      at: string
      /** It went back to an earlier version: `at` says nothing. */
      back: boolean
      /** Something else changed too: never what (P54). */
      other: boolean
      images: { name: string; from: string; to: string }[]
      /** `nowhere`: no single project here has both; missing when it was not looked up. */
      found?: PodCommits | 'nowhere'
    }
  | { alone: true }
  | { why: string }
  | null
/** When (ms), the CPU in thousandths of a core and the memory in bytes. */
export type PodMeasure = [at: number, cpu: number, memory: number]
/** P66: of each container measured, its limits if it has them and what was seen of it, the earliest first. */
export interface PodUsage {
  containers: { name: string; cpu?: number; memory?: number; measures: PodMeasure[] }[]
  /** P67: `none`, a cluster that does not measure. */
  wrong?: { why: 'none' | 'not-allowed' | 'other'; detail: string }
}
/** P74, P75: a Deployment that is changing its pods, or has just done it. */
export interface PodRollout {
  ns: string
  name: string
  state: 'going' | 'stuck' | 'paused' | 'done'
  /** How many pods it wants, how many have the new version and how many do not answer yet. */
  total: number
  updated: number
  silent: number
  /** Its last progress; empty when the cluster has not said. */
  since: string
}
/** P83: `at` as the cluster says it. */
export interface PodLine {
  at: string
  pod: string
  text: string
}
/** P85: errors that say the same, told by the last one. */
export interface PodFault {
  says: string
  text: string
  trace: string[]
  times: number
  pods: number
  first: string
  last: string
}
/** What the pods of a service said lately; `more` when lines were left out, `wrong` why some could not be read. */
export interface PodLogs {
  pods: number
  read: number
  more: boolean
  wrong: string[]
  /** How many different errors there were: `groups` are the ones that happen most. */
  kinds: number
  groups: PodFault[]
  lines: PodLine[]
}
/** P60: what to write in a new task. */
export interface PodBrief {
  project?: string
  text: string
}
/** The person's Kubernetes clusters, read with their own kubectl: it only asks (P1). */
export interface PodsApi {
  clusters(): Promise<Clusters>
  /** P51: `pressed` asks also one that would not be asked again by itself. */
  list(cluster: string, pressed?: boolean): Promise<PodList>
  /** P45. */
  check(cluster: string, pressed: boolean): Promise<KubeState>
  /** P44: it goes on in the Terminal. */
  signIn(cluster: string): Promise<void>
  detail(cluster: string, pod: PodAsk): Promise<PodDetail>
  watched(): Promise<PodWatch>
  watch(thing: PodThing, on: boolean): Promise<PodWatch>
  onWatched(cb: (now: PodWatch) => void): () => void
  /** P38. */
  turnWhy(on: boolean): Promise<PodWatch>
  /** P32: sends what the pod said to Claude. */
  why(cluster: string, ns: string, name: string): Promise<PodWhy>
  /** P52: `of` as in `Pod`. */
  change(cluster: string, ns: string, of: string, pressed: boolean): Promise<PodChange>
  /** P66: what a pod uses. */
  usage(cluster: string, ns: string, name: string): Promise<PodUsage>
  /** P75: none when they cannot be read. */
  rollouts(cluster: string): Promise<PodRollout[]>
  compare(from: PodSide, to: PodSide): Promise<PodCompare>
  left(from: string, to: string): Promise<PodLeft | 'nowhere'>
  /** P82: `of` as in `Pod`; `minutes`, 15, 60 or 360. */
  logs(cluster: string, ns: string, of: string, minutes: number): Promise<PodLogs | PodsProblem>
  /** P60: `said`, what Claude answered, if it did. */
  brief(cluster: string, ns: string, name: string, said?: string): Promise<PodBrief>
  /** The page that says how to install kubectl. */
  install(): Promise<void>
}

/** MC1, MC11: the door for another AI. */
export interface DoorState {
  on: boolean
  /** MC13: those who come in may also do things. */
  acts: boolean
  address: string
  /** MC12: turned on and yet shut. */
  trouble?: { why: 'taken' | 'keychain' | 'other'; detail: string }
  /** Epoch ms of the last time somebody asked for something since Atril opened. */
  last?: number
}
export type DoorCopy = 'claude' | 'other'
/** MC19: what another AI wants to do. */
export interface Asked {
  id: number
  /** An English key, for `t()`. */
  title: string
  args: Record<string, unknown>
  seen?: unknown
  /** Epoch ms. */
  at: number
  /** The person let it be done and it could not: why, or `changed`. */
  failed?: string
}
export interface LeaveApi {
  list(): Promise<Asked[]>
  /** A no to one that failed takes it away. */
  answer(id: number, yes: boolean): Promise<void>
  onChange(cb: (asked: Asked[]) => void): () => void
}
export interface DoorApi {
  get(): Promise<DoorState>
  turn(on: boolean): Promise<DoorState>
  acts(on: boolean): Promise<DoorState>
  /** A new key: whoever had the one before stays out. */
  renew(): Promise<DoorState>
  /** Main writes it in the clipboard, key and all: the window never sees it. */
  copy(what: DoorCopy): Promise<boolean>
}

/** PH1–PH7: the door by which the person's phone comes in. */
export interface PhoneDoor {
  on: boolean
  /** PH2: turned on and yet shut. */
  trouble?: { why: 'taken' | 'keychain' | 'no-network' | 'moved'; detail: string }
  /** `since` and `last` are epoch ms; no `last`: it has not come since Atril opened. */
  phones: { id: string; name: string; since: number; last?: number }[]
  /** PH3: the address to be scanned, and until when. */
  code?: { url: string; until: number }
}
export interface PhoneApi {
  get(): Promise<PhoneDoor>
  turn(on: boolean): Promise<PhoneDoor>
  code(): Promise<PhoneDoor>
  remove(id: string): Promise<PhoneDoor>
}

export interface UiState {
  tutorialSeen: boolean
  /** «Ya lo tengo» on «Primeros pasos» (W97); missing reads as not dismissed. */
  setupDismissed?: boolean
  /** The repo last picked on the Libretto screen (W104). */
  librettoRepo?: string
  theme: Theme
  /** Independent of the theme; missing reads as Original. */
  palette?: Palette
  /** W1800: how the agents are seen; missing reads as the usual design. */
  view?: 'batuta'
  /** W1876: how the whole window looks; missing reads as the usual design. */
  look?: 'dock'
  /** W1895: what the person has changed of how Atril looks and speaks; missing reads as it comes. */
  own?: Own
  /** W1899: the looks they have saved, by name. */
  styles?: Record<string, Style>
  /** W1849: how wide the person left a project's column, in px; a project without one shares the room. */
  batutaWidths?: Record<string, number>
  /** M115: the forge the MRs open on; missing reads as all of them. */
  mrForge?: ForgeId
  /** Section id to folded; a missing id means the section's own default. */
  folded: Record<string, boolean>
  /** The person's choice (S14); missing reads as Sistema. */
  language?: LangChoice
  /** The language main resolved from it; main sets it, the window only reads it (W48). */
  lang?: Lang
  /** W1534: what new works start with; missing reads as Claude Code's own. */
  startWith?: { model: Model; effort: Effort }
  /** P13: the cluster chosen in «Pods»; missing reads as kubectl's current one. */
  podsCluster?: string
  /** P103: the two environments last compared. */
  podsCompare?: { from: PodSide; to: PodSide }
  /** DC2: the model that writes down what is said. */
  dictation?: DictationId
  /** W1550: the requests the person keeps, name to text; merges by name, an empty text deletes. */
  asks?: Record<string, string>
  /** F25: per workspace, the branch-size threshold the person chose «Dejarla así» for; merges key by key. */
  bigDismissed?: Record<string, number>
  /** W852/W854: `<change>\n<question>` of each «(assumed)» decision the person reviewed; merges key by key. */
  assumedOk?: Record<string, true>
  /** W1447: per work, the commit the person accepted on «Por revisar»; merges key by key. */
  reviewed?: Record<string, string>
  /** M80: per MR, the files marked as seen and what each held; an MR's files replace each other, the last 200 MRs stay. */
  seen?: Record<string, Record<string, string>>
  /** K16: the person ticked «No volver a preguntar» on the first skills write; only `true` is kept. */
  skillsWriteOk?: true
  /** W1923: the step the person chose for a skill, by its full name; merges by name, `null` in a patch forgets one. */
  skillSteps?: Record<string, SkillPlace | null>
  /** W1923: the full names already seen in the factory, by repo or `*`; merges repo by repo. */
  skillsSeen?: Record<string, string[]>
  /** W216: «Enviar los fallos a GitHub como PR» (crash R6); only `'on'` is kept, anything else reads as off. */
  crashReports?: 'on'
  /** crash R3/R7: the last send, with the PR's URL or why it failed; main writes it. */
  crashLast?: CrashLast
}

export type CrashLast = { at: number; url: string } | { at: number; error: string }

export interface UiApi {
  get(): Promise<UiState>
  /** `folded` merges key by key; returns the stored state. */
  set(patch: Partial<UiState>): Promise<UiState>
}

export interface MenuApi {
  /** Tells main which workspace the menu's split items act on, and how many exist. */
  setState(selected: string | null, count: number): void
  /** Whether «Siguiente» (⌘↩) is enabled: Trabajo or Tasks shown and something waiting. */
  setNext(enabled: boolean): void
  /**
   * Whether the window is in focus mode, so main keeps needs-you notifications quiet while it is in front (W78),
   * and whether it could be turned on (Trabajo shown with a workspace selected, W77).
   */
  setFocus(on: boolean, available: boolean): void
  /** Trabajo shown with at least one workspace: «Todos» can be toggled (W81). */
  setOverview(available: boolean): void
  /** F40: Trabajo shows «Uno» with a workspace selected, so the code can be enlarged. */
  setBig(available: boolean): void
  /** Returns the unsubscribe function. */
  onAction(cb: (a: MenuAction) => void): () => void
}

/** W166: another work of the same repo changing the same files; `files` relative to the repo, sorted. */
export interface RadarHit {
  id: string
  branch: string
  files: string[]
  /** W310: criterion ids both works own; main always sends it, older fixtures may not. */
  ids?: string[]
}

export interface RadarApi {
  /** Per work id (reviews left out), its collisions; empty when it shares no file. */
  get(): Promise<Record<string, RadarHit[]>>
  /** W1837: per work id, the paths it changes that its plan does not cover, sorted. */
  outside(): Promise<Record<string, string[]>>
}

/** W208–W209: Haiku's questions about a request, or why there are none. */
export type RefineResult = { questions: string[] } | { error: string; detail: string; fix: 'retry' }

/** I35: `criteria` are positions in the proposal's own list. */
export interface SplitPiece {
  title: string
  criteria: number[]
  /** I54: it builds on the one before; unsaid, it does. */
  onTop?: boolean
}
export interface SplitProposal {
  title: string
  criteria: string[]
  /** Empty: the task is one piece. */
  pieces: SplitPiece[]
  why: string
  /** The sub-tasks the task already has in Jira. */
  existing: { key: string; title: string }[]
  /** Claude only read the start of the task. */
  cut: boolean
}
export type SplitError = { error: string; detail?: string; fix?: NetFix }
/** I38: on an error, `created` holds what was made before it. */
export type SplitCreated = { created: { key: string; piece: number }[]; unordered?: string[]; unsaved?: true } & Partial<SplitError>

export interface SplitApi {
  /** One Claude call per press (I35); nothing is written to Jira. */
  propose(key: string): Promise<SplitProposal | SplitError>
  /** I38: creates the approved pieces as sub-tasks of `key`; one that is already there is never made twice. */
  create(key: string, criteria: string[], pieces: SplitPiece[]): Promise<SplitCreated>
}

export interface RefineApi {
  /** Only when the person presses «Que Claude me pregunte» (I31); one at a time. */
  ask(text: string): Promise<RefineResult>
}

/** K1: where Claude Code loads a skill or command from. */
export type SkillOrigin = 'personal' | 'project' | 'plugin' | 'atril'
/** K3: `skillOverrides` values in Claude Code's settings; absent = `on`. */
export type SkillState = 'on' | 'name-only' | 'user-invocable-only' | 'off'

export interface SkillItem {
  name: string
  kind: 'skill' | 'command'
  origin: SkillOrigin
  /** `name@marketplace` for plugin items, `libretto` for Atril's. */
  plugin?: string
  path: string
  description?: string
  whenToUse?: string
  argumentHint?: string
  allowedTools?: string[]
  model?: string
  effort?: string
  disableModelInvocation?: boolean
  userInvocable?: boolean
  body: string
  broken?: true
  state: SkillState
  /** Plugin and Atril items: whether the plugin is on (K3). */
  enabled?: boolean
  /** K4: why it is not loaded. */
  shadowedBy?: 'personal' | 'skill'
  /** K12: the settings file a change to this item is written to (personal, project and plugin items). */
  writesTo?: string
  /** K12: the repo-relative settings file that fixes its key over `writesTo`, so a change would do nothing. */
  lockedBy?: string
}

/** K13: one item (never a plugin's, never Atril's) with its new state, or a whole plugin on or off. */
export type SkillSet =
  | { origin: SkillOrigin; name: string; repoId?: string; state: SkillState }
  | { plugin: string; enabled: boolean; repoId?: string }
/** K51: one of many, never a plugin's. */
export interface SkillTo {
  origin: SkillOrigin
  name: string
  state: SkillState
}
/** K17: enough to recompute `writesTo` in main; the renderer never sends a path. */
export interface SkillRef {
  origin: SkillOrigin
  name: string
  kind?: 'skill' | 'command'
  plugin?: string
  repoId?: string
}

export interface SkillsList {
  items: SkillItem[]
  warnings: string[]
}

/** K26: a listed personal or project item, by its `path`. */
export interface SkillFileRef {
  path: string
  repoId?: string
}
/** K19: `base` is the text the person opened; main compares it with the disk, never a date. */
export interface SkillSave extends SkillFileRef {
  base: string
  text: string
  force?: boolean
  allowBroken?: boolean
}
/** K48: `undo` only when there is a copy to come back from. */
export type SkillTrashed = { list: SkillsList; undo?: string }
/** K50: any listed item; the copy is always personal. */
export type SkillCopied = { list: SkillsList; path: string }
export type SkillSaved = { list: SkillsList } | { conflict: true; disk: string } | { brokenHeader: true }
/** K21 */
export interface SkillCreate {
  origin: 'personal' | 'project'
  repoId?: string
  name: string
}

/** K27: what `claude plugin list --available --json` says, reduced to the fields Atril reads. */
export interface PluginCatalog {
  installed: { pluginId: string; scope: string; projectPath?: string }[]
  available: {
    pluginId: string
    name: string
    marketplace: string
    description?: string
    version?: string
    /** K53: only when this Mac already holds the plugin's folder; `runs`: it can start programs. */
    brings?: { skills: number; commands: number; agents: number; runs: boolean }
    by?: string
    page?: string
  }[]
}
/** K28/K31 */
export interface PluginRequest {
  action: 'install' | 'uninstall' | 'update'
  plugin: string
  scope: 'user' | 'local'
  repoId?: string
}
/** K30: main never rejects for these; `code` says which clause. */
export type PluginFailure = { error: string; code: 'invalid' | 'busy' | 'missing' | 'timeout' | 'failed' }
export type PluginCatalogResult = { catalog: PluginCatalog } | PluginFailure
export type PluginActionResult = { list: SkillsList } | PluginFailure

/** K35: one name's uses in the last 30 days: the newest `timestamp` and uses per local day, index 0 today. */
export interface SkillUse {
  last: string
  days: number[]
}
/** K39: main never rejects; with no sessions folder the answer is `{ usage: {} }`. */
export type SkillsUsage = { usage: Record<string, SkillUse> } | { error: string }

export interface SkillsApi {
  /** K35: what was invoked, read from Claude Code's sessions on this Mac; never Claude. */
  usage(): Promise<SkillsUsage>
  /** K27: the plugins the added marketplaces offer and what is installed, from the Claude Code CLI. */
  catalog(repoId?: string): Promise<PluginCatalogResult>
  /** K28: installs, updates or removes one plugin through the CLI; answers the new list. */
  plugin(req: PluginRequest): Promise<PluginActionResult>
  /** K29: adds a marketplace by its source; answers the new catalog. */
  marketplace(req: { source: string; repoId?: string }): Promise<PluginCatalogResult>
  /** K31: the same action, typed in Terminal where the person can read and accept it. */
  pluginTerminal(req: PluginRequest): Promise<{ ok: true } | { error: string }>
  /** Read-only: folders and settings, never Claude (K1). */
  list(repoId?: string): Promise<SkillsList>
  /** K13/K14: writes one key in one settings file and answers the new list; rejects naming the file or the reason. */
  set(req: SkillSet): Promise<SkillsList>
  /** K51: up to 1200 at once, each settings file written once; one refusal refuses all. */
  setMany(repoId: string | undefined, items: SkillTo[]): Promise<SkillsList>
  /** K17: shows the item's `writesTo` in Finder (its folder when the file does not exist). */
  reveal(ref: SkillRef): Promise<void>
  /** K48: to the Mac's Trash; `untrash` with its `undo` puts back the last one. */
  trash(ref: SkillFileRef): Promise<SkillTrashed>
  untrash(undo: string): Promise<SkillsList>
  /** K50: a personal copy of any listed item, and where its file is. */
  copy(ref: SkillFileRef): Promise<SkillCopied>
  /** K26: the whole file of a listed personal or project item, header included. */
  read(ref: SkillFileRef): Promise<string>
  /** K19/K20: saves the file unless it changed underneath; a conflict or a broken header is an answer, not a throw. */
  save(req: SkillSave): Promise<SkillSaved>
  /** K21: a new `skills/<name>/SKILL.md` with an empty description; answers the new list. */
  create(req: SkillCreate): Promise<SkillsList>
}

/** crash R5/R6: the window's own failures to main, and the last sent PR opened in the browser. */
export interface CrashApi {
  report(r: { message: string; stack: string }): void
  /** Opens `crashLast.url` when it is a PR of the official repo; anything else opens nothing. */
  openLast(): Promise<void>
}

/** The Diagnostics card: main builds the report and writes the clipboard; the window never receives the text. */
export interface DiagnosticsApi {
  copy(): Promise<{ copied: true } | { error: string; detail?: string }>
}

export type DictationId = 'parakeet' | 'whisper-small' | 'whisper-turbo'
/** DC1. */
export interface DictationModel {
  id: DictationId
  name: string
  good: string
  /** Who must be named beside it, and its licence. */
  by?: string
  /** In bytes, as `have`. */
  size: number
  state: 'missing' | 'coming' | 'preparing' | 'here'
  have?: number
  /** Why it did not come the last time. */
  failed?: { why: 'cancelled' | 'broken' | 'wrong'; detail: string }
}
/** The first is the recommended one. */
export interface DictationState {
  models: DictationModel[]
  chosen: DictationId | null
}
export type DictationAnswer = DictationState & { refused?: 'busy' | 'using' | 'missing' }
/** DC4. */
export type Heard = { text: string } | { refused: 'none' | 'long' | 'busy' } | { failed: string }
export interface DictationApi {
  get(): Promise<DictationState>
  /** Answers at once; how it goes comes by `onChange`. */
  download(id: DictationId, use: boolean): Promise<DictationAnswer>
  /** Also forgets why the last one did not come. */
  cancel(): Promise<DictationAnswer>
  use(id: DictationId): Promise<DictationAnswer>
  remove(id: DictationId): Promise<DictationAnswer>
  /** The sound, at 16 kHz and with one channel. */
  hear(sound: Float32Array): Promise<Heard>
  discard(): Promise<void>
  openPrivacy(): Promise<void>
  onChange(cb: (state: DictationState) => void): () => void
}

export interface AtrilApi {
  /** W1896: how large the whole window is drawn. */
  zoom(factor: number): void
  dictation: DictationApi
  menu: MenuApi
  crash: CrashApi
  diagnostics: DiagnosticsApi
  ui: UiApi
  usage: UsageApi
  flow: FlowApi
  code: CodeApi
  back: BackApi
  libretto: LibrettoApi
  forge: ForgeApi
  mr: MrApi
  notices: NoticesApi
  notify: NotifyApi
  status: StatusApi
  nextup: NextUpApi
  activity: ActivityApi
  away: AwayApi
  subagents: SubagentsApi
  chat: ChatApi
  cost: CostApi
  radar: RadarApi
  history: HistoryApi
  qa: QaApi
  refine: RefineApi
  split: SplitApi
  skills: SkillsApi
  doctor(): Promise<DoctorReport>
  installTool(tool: string): Promise<{ ok: true } | { error: string }>
  repos: ReposApi
  open: OpenApi
  automations: AutomationsApi
  bots: BotsApi
  pods: PodsApi
  mcp: DoorApi
  phone: PhoneApi
  leave: LeaveApi
  harness: HarnessApi
  workspaces: WorkspacesApi
  /** W147: shows that state file in Finder (Atril's folder if it is missing); any other name shows nothing. */
  revealState(file: StateFile): Promise<boolean>
  term: TermApi
  jira: JiraApi
  settings: SettingsApi
  /** Dev snapshot only: the workspace to select on startup. */
  snapshotWorkspace(): Promise<boolean>
  /** Dev snapshot only: the screen to show on startup. */
  snapshotView(): Promise<string | null>
}
