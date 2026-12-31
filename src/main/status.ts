import { existsSync, watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AgentState, AgentWait, ClaudeFailure, QuickAnswer, QuickChoice, QuickReplies, WaitKind, WaitQuestion, WorkspaceView, BackgroundTask } from '../preload/api'
import { atrilHome } from './paths'
import { run as defaultRun, type Runner } from './run'
import { CONTROL, hasSession, paneDead, paneListedDead, paneText, pasteText, pressKey, sendKey, sendText } from './tmux'
import { booted, dropTuning, retune } from './tune'
import { readSubagents } from './subagents'
import type { AgentSnapshot } from './nextup'
import { listWorkspaces, readRecords } from './workspaces'
import { orProblem, readState, StateError } from './state'
import { t } from './lang'
import { claudeFailed, localiseActivity } from '../preload/activity-i18n'
import { burst } from './burst'
import { needsThePerson } from './consent'
import { unmarked, isRecommended } from '../preload/recommended'
import { takesText } from '../preload/takes-text'
import { kindOf } from './notices'
import { openBoxes, proseQuestion } from '../../resources/keepgoing.mjs'
import { judgeTool } from '../../resources/permission.mjs'
import { keepAllowed } from './allowed'
import { stageOf } from './flow/stage'

export const stateDir = (): string => join(atrilHome(), 'state')
/** W86: one file per paused session, written by main; main (Reanudar) or the hook (W87) removes it. */
const pauseFile = (session: string): string => join(atrilHome(), 'paused', session)

/** One notification per entry into needs-you (W15, W27). */
export const shouldNotify = (prev: AgentState | undefined, next: AgentState): boolean =>
  (next === 'needs-you' || next === 'done') && prev !== next

/** V11: a state that leaves the wait behind marks its notices read; entering `done` does not (W15). */
export const leftWait = (state: AgentState): boolean => state !== 'needs-you' && state !== 'done'

interface HookFile {
  state?: string
  text?: string
  at?: number
  kind?: unknown
  questions?: unknown
  permission?: unknown
  several?: unknown
  idle?: unknown
  turn?: unknown
  waiting?: unknown
  repeat?: unknown
  why?: unknown
  box?: unknown
  said?: unknown
  background?: unknown
  /** W930: the hook's run of the same failing command. */
  stuck?: { cmd?: unknown; n?: unknown; key?: unknown; since?: unknown; at?: unknown }
  /** W218: written on every write by a hook that knows W220; absent from older files (W580). */
  blocks?: unknown
  /** Before W197: the first question's labels. */
  options?: unknown
  multiSelect?: unknown
}

async function hookFile(session: string): Promise<HookFile> {
  try {
    return JSON.parse(await readFile(join(stateDir(), `${session}.json`), 'utf8'))
  } catch {
    /* no hook has fired yet, or the file is mid-replace */
    return {}
  }
}

const str = (v: unknown): string => (typeof v === 'string' ? v : '')

/** W197: the hook's kind, else read from its text as before it wrote one. */
function kindOfWait(file: HookFile): WaitKind | undefined {
  if (file.kind === 'question' || file.kind === 'permission' || file.kind === 'turn-end') return file.kind
  const text = str(file.text)
  if (/^Te pregunta: Claude needs your permission/.test(text)) return 'permission'
  if (Array.isArray(file.options) || file.multiSelect === true) return 'question'
  if (text.startsWith('Claude dice: ') || text === 'Claude ha terminado') return 'turn-end'
  return undefined
}

/** W74: every stored question; a state from before W197 holds its first question's labels only. */
function questionsOf(file: HookFile): WaitQuestion[] {
  if (Array.isArray(file.questions))
    return file.questions.map((q: Record<string, unknown>) => ({
      question: str(q?.['question']),
      header: str(q?.['header']),
      options: Array.isArray(q?.['options']) ? q['options'].map((o: Record<string, unknown>) => ({ label: str(o['label']), description: str(o['description']), ...(str(o['preview']) && { preview: str(o['preview']) }) })) : [],
      multiSelect: q?.['multiSelect'] === true
    }))
  if (!Array.isArray(file.options) && file.multiSelect !== true) return []
  const labels = Array.isArray(file.options) ? file.options.filter((o): o is string => typeof o === 'string') : []
  return [{ question: str(file.text).replace(/^Te pregunta: /, ''), header: '', options: labels.map((label) => ({ label, description: '' })), multiSelect: file.multiSelect === true }]
}

/** W75: per session, the question answered next, kept with the state's time so a new entry starts at 0. */
const progress = new Map<string, { at: number | undefined; next: number }>()
const nextQuestion = (session: string, file: HookFile): number => {
  const p = progress.get(session)
  return p && p.at === file.at ? p.next : 0
}

/**
 * W460 (issue #11): the wait whose answer landed, by session. No hook fires between a grant and the end of the tool, so the
 * file keeps its needs-you; a wait with another `at` or kind stops matching and the file speaks for itself again.
 */
const answered = new Map<string, { at: number; kind: WaitKind | undefined }>()
const isAnswered = (session: string, file: HookFile): boolean => {
  const a = answered.get(session)
  return file.state === 'needs-you' && a !== undefined && file.at === a.at && kindOfWait(file) === a.kind
}

/** W1685: Claude ended the turn, and nothing goes on by itself. */
const failureOf = (file: HookFile): ClaudeFailure | undefined => (['limit', 'login', 'failed'] as const).find((w) => w === file.why)

export async function failedBy(session: string): Promise<ClaudeFailure | undefined> {
  return failureOf(await hookFile(session))
}

/** W199: an end of turn, or done, while one of its subagents still runs is not a wait yet. */
async function behindSubagent(session: string, file: HookFile): Promise<boolean> {
  if (file.state !== 'done' && (file.state !== 'needs-you' || kindOfWait(file) !== 'turn-end' || failureOf(file))) return false
  return ((await readSubagents(session)) ?? []).some((e) => e.endedAt === undefined)
}


/** W205: what Automático decided, shown until the agent writes a newer line. */
const decided = new Map<string, { text: string; at?: number; line?: string }>()
/** The activity feed re-reads when Automático decides: no hook write may follow at once. */
const decidedListeners = new Set<() => void>()
export function onDecided(cb: () => void): () => void {
  decidedListeners.add(cb)
  return () => void decidedListeners.delete(cb)
}
async function newestLine(session: string): Promise<{ at?: number; line?: string }> {
  const { readLines } = await import('./activity')
  const first = (await readLines(session))[0]
  return first ? { at: first.at, line: first.text } : {}
}
export async function decidedLine(session: string, newest: { at: number; text: string } | undefined): Promise<{ at: number; text: string } | null> {
  const d = decided.get(session)
  if (!d || newest?.at !== d.at || newest?.text !== d.line) return null
  return { at: d.at ?? 0, text: d.text }
}

/** W199: the line the row shows instead of the turn's last words while a subagent runs. */
export async function waitingLine(session: string): Promise<{ at: number; text: string } | null> {
  const file = await hookFile(session)
  // W290: a stop behind its own background shell, written as working by the hook.
  if (file.state === 'working' && file.waiting === 'shell') return { at: file.at ?? 0, text: 'Esperando a una shell en segundo plano' } // i18n-ignore: an activity line, localised when shown
  return (await behindSubagent(session, file)) ? { at: file.at ?? 0, text: 'Esperando a un subagente' } : null // i18n-ignore: an activity line, localised when shown
}

/** W1936: what was still running at the agent's last stop. */
export async function backgroundOf(session: string): Promise<BackgroundTask[]> {
  const { background } = await hookFile(session)
  return (Array.isArray(background) ? background : []).flatMap((b: Partial<BackgroundTask> | null) => (typeof b?.id === 'string' && typeof b.text === 'string' ? [{ id: b.id, text: b.text }] : []))
}

/** W932: stuck-visible — no pause mark, the file says working with no wait of its own, the same command failed 3 times. */
function stuckOf(session: string, file: HookFile): { at: number; text: string; streak: string } | null {
  const st = file.stuck
  if (file.state !== 'working' || file.waiting !== undefined || !st || typeof st.n !== 'number' || st.n < 3 || existsSync(pauseFile(session))) return null
  return { at: typeof st.at === 'number' ? st.at : (file.at ?? 0), text: `Atascado en ${str(st.cmd)}`, streak: `${str(st.key)}|${String(st.since)}` } // i18n-ignore: an activity line, localised when shown
}

/** W932: the line on top of the feed while an agent runs the same failing command again and again. */
export async function stuckLine(session: string): Promise<{ at: number; text: string } | null> {
  const s = stuckOf(session, await hookFile(session))
  return s && { at: s.at, text: s.text }
}

/**
 * W580 (issue #21): a turn end written before W220 by a hook that wrote no `blocks`, with no question and nothing
 * open in its work, is what W220 would call done; an idle agent never sends the Stop that would rewrite it.
 */
async function finishedBefore220(session: string, file: HookFile): Promise<boolean> {
  if (file.state !== 'needs-you' || kindOfWait(file) !== 'turn-end' || Number.isInteger(file.blocks)) return false
  if (questionsOf(file).length > 0 || proseQuestion(str(file.text).replace(/^Claude dice: /, ''))) return false
  const rec = (await readRecords()).find((r) => r.session === session)
  // openBoxes cannot tell «nothing open» from «nothing to look at»: a work whose folder is gone keeps asking.
  return rec !== undefined && existsSync(rec.path) && openBoxes(rec.path).length === 0
}

/** W1161: before its change has a checklist nothing can be finished, so a `done` there is the person's turn. */
async function beforeChecklist(session: string): Promise<boolean> {
  const rec = (await readRecords()).find((r) => r.session === session)
  if (!rec || rec.mode === 'review' || !existsSync(rec.path)) return false
  const stage = (await stageOf(rec.path, rec.baseCommit, defaultRun, !!rec.on).catch(() => undefined))?.stage
  return stage === 'intake' || stage === 'spec' || stage === 'plan'
}

/** W220 or W580's `done`, and whether W1161 reads it as a turn end instead. */
async function finished(session: string, file: HookFile): Promise<{ early: boolean } | null> {
  if (file.state !== 'done' && !(await finishedBefore220(session, file))) return null
  return { early: await beforeChecklist(session) }
}

async function hookState(session: string): Promise<AgentState> {
  // W86: the mark outranks the hook's state until the hook removes it (UserPromptSubmit or needs-you) or Reanudar does.
  if (existsSync(pauseFile(session))) return 'paused'
  const file = await hookFile(session)
  if (isAnswered(session, file) || (await behindSubagent(session, file))) return 'working'
  const end = await finished(session, file)
  if (end) return end.early ? 'needs-you' : 'done'
  return file.state === 'needs-you' || file.state === 'working' || file.state === 'idle' ? file.state : 'working'
}

/** What a needs-you agent waits for (W200–W202); null otherwise. */
export async function waitOf(session: string): Promise<AgentWait | null> {
  const file = await hookFile(session)
  if (isAnswered(session, file) || (await behindSubagent(session, file))) return null
  const end = await finished(session, file)
  if (end ? !end.early : file.state !== 'needs-you') return null
  const kind = end ? 'turn-end' : kindOfWait(file)
  return {
    ...(kind && { kind }),
    ...(typeof file.text === 'string' && file.text && { text: plainWait(file.text) }),
    questions: questionsOf(file),
    next: nextQuestion(session, file),
    ...(kind === 'permission' && askedFor(file)),
    idle: file.idle === true,
    ...(typeof file.at === 'number' && { since: file.at }),
    ...(kind === 'turn-end' && reasonOf(file))
  }
}

/** W198, W1712–W1714: what a permission is for and what it does; when several wait, only that. */
function askedFor(file: HookFile): Pick<AgentWait, 'permission' | 'several' | 'judged'> {
  if (file.several === true) return { several: true }
  const p = file.permission as { tool?: unknown; summary?: unknown } | undefined
  const tool = str(p?.tool)
  const summary = str(p?.summary)
  if (!tool) return {}
  const judged = judgeTool(tool, summary)
  return { permission: { tool, ...(summary && { summary }) }, ...(judged && { judged }) }
}

/** W293: why a turn end shows, read from the hook's W291–W292 fields. */
function reasonOf(file: HookFile): Pick<AgentWait, 'why' | 'box' | 'said'> {
  const failure = failureOf(file)
  if (failure) return { why: failure }
  const stuck = file.why === 'stuck'
  const loop = Number.isInteger(file.repeat) && (file.repeat as number) >= 1
  const cap = stuck || (!loop && file.why === 'cap')
  return {
    ...(loop && { why: 'loop' as const }),
    ...(cap && { why: stuck ? ('stuck' as const) : ('cap' as const), ...(str(file.box) && { box: str(file.box) }) }),
    ...(str(file.said) && { said: str(file.said) })
  }
}

/** W203: the hook's English wait messages, in Atril's words, for text written before the hook said them itself. */
export function plainWait(text: string): string {
  const tool = /^Te pregunta: Claude needs your permission to use (.+)$/.exec(text) // i18n-ignore: matches Claude Code's English, never shown
  if (tool) return `Te pregunta: ¿Puede usar ${tool[1]}?` // i18n-ignore: a hook line, localised when shown
  if (/^Te pregunta: Claude needs your permission/.test(text)) return 'Te pregunta: ¿Puede seguir?' // i18n-ignore: a hook line, localised when shown
  if (/^Te pregunta: Claude is waiting for your input/.test(text)) return 'Claude te necesita' // i18n-ignore: a hook line, localised when shown
  return text
}

/** The agent's own words written with the state change (A4), else today's body. */
export async function notificationBody(ws: WorkspaceView): Promise<string> {
  const { text } = await hookFile(ws.session)
  return typeof text === 'string' && text ? localiseActivity(plainWait(text), t) : t('{branch} needs you', { branch: ws.branch })
}

export async function agentState(ws: WorkspaceView, run: Runner = defaultRun): Promise<AgentState> {
  // W332: a merged PR outranks whatever an older hook left in the state file (issue #4), as W313 does in the window.
  if (ws.merged) return 'done'
  if (!ws.alive || (await paneListedDead(ws.paneId, run))) return 'stopped'
  return hookState(ws.session)
}

// Functions, not constants: the text must be in the language of the moment it is shown (W48).
export const replyPlaceholder = (): string => t('Reply to Claude…')
export const replyGone = (): string => t('Could not send: that workspace is gone')
/** W660: the same words, so N3 still reads it as gone, and the way back. */
const gone = (): QuickAnswer => ({ error: replyGone(), fix: 'reopen' })

export type ReplyPlan = { kind: 'send'; paneId: string; text: string } | { kind: 'ignore' } | { kind: 'gone' }

/** N3: what a notification reply does, decided from the record and the pane alone. */
export function planReply(text: string, ws: Pick<WorkspaceView, 'paneId' | 'alive'> | undefined, paneIsDead: boolean): ReplyPlan {
  // One line: a newline typed into the pane would submit it before the Enter we send.
  const line = text.replace(/[\r\n]+/g, ' ').trim()
  if (line === '') return { kind: 'ignore' }
  if (!ws?.alive || !/^%\d+$/.test(ws.paneId) || paneIsDead) return { kind: 'gone' }
  return { kind: 'send', paneId: ws.paneId, text: line }
}

/** W74: how many options the question due now offers; 0 for none. */
export async function optionCount(session: string): Promise<number> {
  return (await quickReplies(session)).options.length
}

/** The question a numbered reply from the Mac answers (N3). */
async function dueQuestion(session: string): Promise<number> {
  return nextQuestion(session, await hookFile(session))
}

/** N3: a reply from the Mac notification; with options, a number from 1 to their count answers that option (W75). */
export type NoticeReply = 'sent' | 'ignored' | 'gone' | { error: string }

/** N3: only a vanished work reads as gone; any other refusal keeps its own sentence. */
export const fromAnswer = (r: { ok: true } | { error: string }): NoticeReply => ('ok' in r ? 'sent' : r.error === replyGone() ? 'gone' : { error: r.error })

export async function replyFromNotice(id: string, text: string, run: Runner = defaultRun): Promise<NoticeReply> {
  const line = text.trim()
  if (line === '') return 'ignored'
  const rec = (await readRecords()).find((r) => r.id === id)
  if (rec) {
    const n = Number(line)
    if (Number.isInteger(n) && n >= 1 && n <= (await optionCount(rec.session))) return fromAnswer(await answerAgent(id, { option: n - 1, question: await dueQuestion(rec.session) }, run))
    const over = await overPrompt(rec.session)
    if (over === 'question') return fromAnswer(await answerAgent(id, { question: await dueQuestion(rec.session), other: line }, run))
    if (over) return fromAnswer(await composeAgent(id, line, run))
  }
  return replyToAgent(id, text, run)
}

/** W163: an action asks tmux directly whether the session exists; the 1-second snapshot is only for showing state. */
async function actingWorkspace(id: string, run: Runner): Promise<WorkspaceView | undefined> {
  const rec = (await readRecords()).find((r) => r.id === id)
  return rec && { ...rec, alive: await hasSession(id, run) }
}

/** Resolves the workspace's own pane from its record and types the reply there; nothing else is touched. */
export async function replyToAgent(id: string, text: string, run: Runner = defaultRun): Promise<'sent' | 'ignored' | 'gone'> {
  if (text.trim() === '') return 'ignored'
  const ws = await actingWorkspace(id, run)
  const plan = planReply(text, ws, ws ? await paneDead(ws.paneId, run) : true)
  if (plan.kind !== 'send') return plan.kind === 'gone' ? 'gone' : 'ignored'
  const over = ws && (await overPrompt(ws.session))
  if (over === 'question' || (over && !(await stepAside(ws!, run)))) return 'ignored'
  return ws && (await say(ws, plan.text, run, sendText)) ? 'sent' : 'gone'
}

/** The question due now, as the row's options (W74); multiSelect offers nothing. */
export async function quickReplies(session: string): Promise<QuickReplies> {
  const wait = await waitOf(session)
  const q = wait?.questions[wait.next]
  return q ? { options: q.options.map((o) => o.label), multiSelect: q.multiSelect, question: wait.next } : { options: [], multiSelect: false, question: 0 }
}

// W75, W206: never a bare «sí»: it was read as approval of whatever Claude had last offered.
export const CONTINUE = 'Sigue con el plan; no hagas nada que no esté en él.' // i18n-ignore: words for Claude, not the person

const isChoice = (c: unknown): c is QuickChoice => {
  if (typeof c !== 'object' || c === null) return false
  const v = c as Record<string, unknown>
  const keys = Object.keys(c).sort().join(',')
  if (keys === 'option,question') return Number.isInteger(v['option']) && Number.isInteger(v['question'])
  if (keys === 'other,question') return typeof v['other'] === 'string' && Number.isInteger(v['question'])
  if (keys === 'always') return typeof v['always'] === 'string'
  return (keys === 'allow' || keys === 'deny' || keys === 'continue') && v[keys] === true
}

const MAX_ANSWER = 2000
/** W641: what gets typed: one trimmed line, line breaks a space, no control byte but tab; the literal `-l` send does not drop them. */
const oneLine = (text: string): string => text.replace(/[\r\n]+/g, ' ').replace(CONTROL, '').trim()
const squash = (text: string): string => text.replace(/\s+/g, '')

/** W648: per session, the line a free-text answer typed, with the wait and question it was for, until that answer lands. */
const typed = new Map<string, { at: number | undefined; question: number; line: string }>()

/** W75: re-reads the state, then turns the choice into keys for that workspace's pane. */
export async function answerAgent(id: string, choice: QuickChoice, run: Runner = defaultRun): Promise<QuickAnswer> {
  const noOption = { error: t('That option no longer exists.') }
  if (!isChoice(choice)) return noOption
  const ws = await actingWorkspace(id, run)
  if (!ws?.alive || !/^%\d+$/.test(ws.paneId) || (await paneDead(ws.paneId, run))) return gone()
  const file = await hookFile(ws.session)
  // W1161: a `done` before the checklist is a turn end the person (or Automático) answers.
  const waits = file.state === 'needs-you' || (await finished(ws.session, file))?.early === true
  const late = { error: t('That agent is no longer waiting for an answer.') }
  if (!waits || isAnswered(ws.session, file)) return late
  const sent = (ok: boolean): QuickAnswer => (ok ? { ok: true } : gone())
  // The Enter of these words would choose for the person.
  if ('continue' in choice) return (await overPrompt(ws.session)) ? noOption : sent(await say(ws, CONTINUE, run))
  if ('always' in choice) {
    // W1715: judged again here; who asks never decides what is safe.
    if (kindOfWait(file) !== 'permission') return late
    const { permission, judged } = askedFor(file)
    if (permission?.summary && permission.summary !== choice.always) return late
    if (!judged?.kind) return { error: t('This one is always asked: you can allow it just this time.') }
    if (!(await keepAllowed(ws.session, judged.kind))) return { error: t("I could not keep it in Atril's folder, so I allowed nothing. You can allow it just this time.") }
    return sent(await sendKey(ws.paneId, '1', run))
  }
  if ('allow' in choice || 'deny' in choice) {
    if (kindOfWait(file) !== 'permission') return noOption
    // «1» is «Sí» in Claude Code's permission prompt; Escape refuses it.
    return sent('allow' in choice ? await sendKey(ws.paneId, '1', run) : await pressKey(ws.paneId, 'Escape', run))
  }
  const questions = questionsOf(file)
  const q = questions[choice.question]
  if (choice.question !== nextQuestion(ws.session, file) || !q || q.multiSelect) return noOption
  if ('other' in choice) {
    const line = oneLine(choice.other)
    if (line === '') return { error: t('There is nothing to send.') }
    if (line.length > MAX_ANSWER) return { error: t('That answer is too long.') }
    if (!takesText(q)) return { error: t('That question is only answered with one of its options.') }
    // W650/W651: only a line main typed itself, for this wait and question, and can see again is confirmed with Enter alone.
    const before = typed.get(ws.session)
    typed.set(ws.session, { at: file.at, question: choice.question, line })
    const again = before !== undefined && before.at === file.at && before.question === choice.question && before.line === line
    const onScreen = again && squash(await paneText(ws.paneId, run)).includes(squash(line))
    // The digit alone opens the free-text field (measured on a real selector); the typed line brings its own Enter, and the last question needs a second one to submit.
    const ok = onScreen ? await pressKey(ws.paneId, 'Enter', run) : (await pressKey(ws.paneId, String(q.options.length + 1), run)) && (await sendText(ws.paneId, line, run))
    // W648: the submit Enter belongs before `progress` moves, so a failure at any key leaves the question next.
    if (!ok || (choice.question === questions.length - 1 && !(await pressKey(ws.paneId, 'Enter', run)))) return gone()
    progress.set(ws.session, { at: file.at, next: choice.question + 1 })
    return { ok: true }
  }
  if (choice.option < 0 || choice.option >= q.options.length) return noOption
  if (!(await sendKey(ws.paneId, String(choice.option + 1), run))) return gone()
  progress.set(ws.session, { at: file.at, next: choice.question + 1 })
  // After the call's last question, Claude Code waits for its answers to be submitted.
  return choice.question === questions.length - 1 ? sent(await pressKey(ws.paneId, 'Enter', run)) : { ok: true }
}

const landing = new Set<string>()

/**
 * W339: a card's answer counts once the agent left the prompt: its hook moved on, or its pane changed after the keys.
 * Issue #6: keys sent to a 90x1 window were taken by tmux and ignored by Claude Code, and the card said «Sent».
 */
export async function answerLanded(id: string, choice: QuickChoice, run: Runner = defaultRun, { tries = 8, every = 500 } = {}): Promise<QuickAnswer> {
  if (landing.has(id)) return { error: t('An answer to that agent is already on its way.') }
  landing.add(id)
  try {
    const ws = await actingWorkspace(id, run)
    const asked = ws && (await hookFile(ws.session))
    const before = ws && asked && { at: asked.at, text: await paneText(ws.paneId, run) }
    const r = await answerAgent(id, choice, run)
    if (!('ok' in r) || !ws || !asked || !before) return r
    // W460: Allow and a call's last question start work the hook will not report; Deny (Escape interrupts, no Stop follows), an earlier question and a go-on do not (W463).
    const final = 'allow' in choice || 'always' in choice || (('option' in choice || 'other' in choice) && choice.question + 1 >= questionsOf(asked).length)
    const landed = (file: HookFile): QuickAnswer => {
      typed.delete(ws.session)
      // Only while the file still shows the answered wait: a hook that already moved on needs no memory.
      if (final && typeof asked.at === 'number' && file.state === 'needs-you' && file.at === asked.at) answered.set(ws.session, { at: asked.at, kind: kindOfWait(asked) })
      return r
    }
    // ponytail: any change of the pane counts, so text left typed in the input or a ticking timer reads as landed; reading Claude Code's prompt would tie Atril to its wording.
    for (let i = 0; i < tries; i++) {
      await new Promise((done) => setTimeout(done, every))
      const file = await hookFile(ws.session)
      if (file.state !== 'needs-you' || file.at !== before.at || (await paneText(ws.paneId, run)) !== before.text) return landed(file)
    }
    // W648: the words went but nothing moved: the question stays next, so the same answer is accepted again and not refused as stale.
    if ('other' in choice) progress.set(ws.session, { at: asked.at, next: choice.question })
    return { error: t('The answer did not reach the agent: its prompt is still on screen.') }
  } finally {
    landing.delete(id)
  }
}

/**
 * W1572: what stands where a message would land, whose Enter would choose for the person: a question answered another way
 * (`question`), or one of several answers or a permission, which the message takes the place of (`refusable`).
 */
async function overPrompt(session: string): Promise<'question' | 'refusable' | null> {
  const wait = await waitOf(session)
  if (wait?.kind === 'permission') return 'refusable'
  const q = wait?.kind === 'question' ? wait.questions[wait.next] : undefined
  if (!q || q.options.length === 0) return null
  return q.multiSelect ? 'refusable' : 'question'
}

/** W1572: Escape closes that prompt; nothing is written until the pane shows it did. */
async function stepAside(ws: WorkspaceView, run: Runner): Promise<boolean> {
  const before = await paneText(ws.paneId, run)
  await pressKey(ws.paneId, 'Escape', run)
  for (let i = 0; i < 8; i++) {
    await new Promise((done) => setTimeout(done, 250))
    if ((await paneText(ws.paneId, run)) !== before) return true
  }
  return false
}

/** W204: the composer's trimmed text as a bracketed paste, then Enter, into that workspace's own pane. */
export async function composeAgent(id: string, text: string, run: Runner = defaultRun): Promise<QuickAnswer> {
  const line = text.trim()
  if (!line) return { error: t('There is nothing to send.') }
  const ws = await liveWorkspace(id, run)
  if (!ws) return gone()
  const over = await overPrompt(ws.session)
  if (over === 'question') return { error: t('Answer its question first.') }
  if (over === 'refusable' && !(await stepAside(ws, run))) return { error: t('The answer did not reach the agent: its prompt is still on screen.') }
  return (await say(ws, line, run)) ? { ok: true } : gone()
}

export async function liveWorkspace(id: string, run: Runner): Promise<WorkspaceView | undefined> {
  const ws = await actingWorkspace(id, run)
  return ws?.alive && /^%\d+$/.test(ws.paneId) && !(await paneDead(ws.paneId, run)) ? ws : undefined
}

/** W86: Escape in that workspace's pane, offered only while it works; the session stays alive. */
export async function pauseAgent(id: string, run: Runner = defaultRun): Promise<QuickAnswer> {
  const blocked = await orProblem(() => readState('workspaces'))
  if ('error' in blocked) return { error: blocked.error }
  const ws = await liveWorkspace(id, run)
  if (!ws) return gone()
  const state = await hookState(ws.session)
  // W294: a turn end is already stopped: only the mark, no Escape.
  const turnEnd = state === 'needs-you' && kindOfWait(await hookFile(ws.session)) === 'turn-end'
  if (state !== 'working' && !turnEnd) return { error: t('That agent is not working.') }
  if (!turnEnd && !(await pressKey(ws.paneId, 'Escape', run))) return gone()
  await mkdir(join(atrilHome(), 'paused'), { recursive: true })
  await writeFile(pauseFile(ws.session), String(Math.floor(Date.now() / 1000)))
  return { ok: true }
}

/** W87: asks a paused agent to go on with main's own words, then forgets the pause. */
export async function resumeAgent(id: string, run: Runner = defaultRun): Promise<QuickAnswer> {
  const blocked = await orProblem(() => readState('workspaces'))
  if ('error' in blocked) return { error: blocked.error }
  const ws = await liveWorkspace(id, run)
  if (!ws) return gone()
  if ((await hookState(ws.session)) !== 'paused') return { error: t('That agent is not paused.') }
  if (!(await say(ws, t('Carry on where you left off.'), run, sendText))) return gone()
  await rm(pauseFile(ws.session), { force: true })
  return { ok: true }
}

const atPrompt = async (ws: WorkspaceView, state: AgentState | null): Promise<boolean> => state === 'done' || state === 'idle' || (state === 'needs-you' && kindOfWait(await hookFile(ws.session)) === 'turn-end')

/** W1535: until when what Atril typed may still be on its way to a hook; no hook says that a `/compact` ended. */
const held = new Map<string, number>()
const TYPED_MS = 5_000
const COMPACTING_MS = 120_000
/** Works with something typed while the agent worked: its next turn starts by itself just after this one ends. */
const queued = new Set<string>()

/** W1535: read from the hook, not from the state shown: a merged work reads `done` whatever its agent does. */
async function waitsForTune(ws: WorkspaceView): Promise<boolean> {
  const file = await hookFile(ws.session)
  const state = await hookState(ws.session)
  if (file.waiting === 'shell' || !(state === 'paused' || (await atPrompt(ws, state)))) return false
  if (!queued.has(ws.id)) return true
  if (Date.now() - (file.at ?? 0) * 1000 < TYPED_MS) return false
  queued.delete(ws.id)
  return true
}
/** W1535: a work whose agent waits takes its new model and effort; false while it cannot. */
const takesTune = async (ws: WorkspaceView, run: Runner, prompt?: string): Promise<boolean> =>
  (await waitsForTune(ws)) && Date.now() > (held.get(ws.id) ?? 0) && (await retune(ws.id, run, prompt))

/** W1541: works whose files are being moved, until they are; what is said to their agent waits for it. */
const moves = new Map<string, Promise<unknown>>()
/** Works with words on their way: none of their files move. */
const typing = new Map<string, number>()
/** W1541: `act` with the agent at rest and nothing said to it meanwhile; else why not. */
export async function whileAtRest<R>(ws: WorkspaceView, run: Runner, act: () => Promise<R>): Promise<R | 'moving' | 'busy'> {
  if (moves.has(ws.id)) return 'moving'
  // Told before it is asked: whoever types from here on waits, and whoever was typing is seen.
  const doing = (async () => (!typing.get(ws.id) && (await atRest(ws, run, true)) ? act() : ('busy' as const)))()
  moves.set(ws.id, doing.catch(() => undefined))
  return doing.finally(() => moves.delete(ws.id))
}

/** W1535: words for the agent: the first message of a process about to change, else typed once its prompt is there. */
async function say(ws: WorkspaceView, text: string, run: Runner, type = pasteText): Promise<boolean> {
  while (moves.has(ws.id)) await moves.get(ws.id)
  typing.set(ws.id, (typing.get(ws.id) ?? 0) + 1)
  try {
    return await sayNow(ws, text, run, type)
  } finally {
    typing.set(ws.id, typing.get(ws.id)! - 1)
  }
}
async function sayNow(ws: WorkspaceView, text: string, run: Runner, type: typeof pasteText): Promise<boolean> {
  // A leading dash would read as a flag.
  if (ws.tuning && (await takesTune(ws, run, text.startsWith('-') ? ` ${text}` : text))) return true
  held.set(ws.id, Math.max(held.get(ws.id) ?? 0, Date.now() + (/^\/compact\b/.test(text) ? COMPACTING_MS : TYPED_MS)))
  if ((await hookState(ws.session)) === 'working') queued.add(ws.id)
  await booted(ws.id)
  return type(ws.paneId, text, run)
}

/** W1538: nothing of the agent's can touch its files; `sure` also waits for what was just typed to reach a hook. */
export async function atRest(ws: WorkspaceView, run: Runner, sure = false): Promise<boolean> {
  if (!ws.alive || (await paneListedDead(ws.paneId, run))) return true
  if ((await readSubagents(ws.session))?.some((e) => e.endedAt === undefined)) return false
  const file = await hookFile(ws.session)
  if (file.waiting === 'shell') return false
  const state = await hookState(ws.session)
  const prose = state === 'needs-you' && kindOfWait(file) === 'question' && questionsOf(file).every((q) => q.options.length === 0)
  if (!(state === 'paused' || prose || (await atPrompt(ws, state)))) return false
  return !sure || (Date.now() > (held.get(ws.id) ?? 0) && !(queued.has(ws.id) && Date.now() - (file.at ?? 0) * 1000 < TYPED_MS))
}

/** W913: `/compact` typed into an agent that waits at its prompt; never on its own. */
export async function compactAgent(id: string, run: Runner = defaultRun): Promise<QuickAnswer> {
  const blocked = await orProblem(() => readState('workspaces'))
  if ('error' in blocked) return { error: blocked.error }
  const ws = await liveWorkspace(id, run)
  if (!ws) return gone()
  const state = await hookState(ws.session)
  if (!(await atPrompt(ws, state))) return { error: t('That agent is not waiting at its prompt: compact it when its turn ends.') }
  return (await say({ ...ws, tuning: undefined }, '/compact', run, sendText)) ? { ok: true } : gone()
}

export interface StatusOptions {
  run?: Runner
  onChange: (id: string, state: AgentState) => void
  /** W15, W176: an entry into needs-you, or a question after an end of turn in the same wait; `text` is the hook's. */
  notify: (ws: WorkspaceView, kind: 'ask' | 'done', text: string | undefined) => void
  /** W178, W179: the workspaces that stopped in one pass. */
  stopped?: (list: WorkspaceView[]) => void
  /** W180: once per entry, after `idleMinutes` of main's clock. */
  idle?: (ws: WorkspaceView, minutes: number) => void
  idleMinutes?: () => Promise<number>
  /** W934: once per streak of the same failing command, never on the first pass. */
  stuck?: (ws: WorkspaceView, text: string) => void
  /** V11: a workspace that left the list. */
  left?: (id: string) => void
  /** W178: a workspace Atril is closing does not count as a stop. */
  closing?: (id: string) => boolean
  now?: () => number
}

export function createStatus({ run = defaultRun, onChange, notify, stopped = () => {}, idle = () => {}, idleMinutes = async () => 15, closing = () => false, left = () => {}, stuck = () => {}, now = Date.now }: StatusOptions) {
  const known = new Map<string, AgentState>()
  const since = new Map<string, number>()
  /** Per session in needs-you: main's clock at the entry, the hook text last seen, whether W180 fired. */
  const waits = new Map<string, { at: number; text: string | undefined; reminded: boolean }>()
  /** W934: per workspace, the streak already seen. */
  const streaks = new Map<string, string>()
  /** W221: per workspace, the turn, kind and text of the last entry notified. */
  const notified = new Map<string, string>()
  const fresh = (ws: WorkspaceView, file: HookFile, next: AgentState): boolean => {
    if (!Number.isInteger(file.turn)) return true
    const key = `${file.turn}|${next === 'done' ? 'done' : (kindOfWait(file) ?? '')}|${str(file.text)}`
    if (notified.get(ws.id) === key) return false
    notified.set(ws.id, key)
    return true
  }
  let busy = false
  let seeded = false
  let timer: NodeJS.Timeout | undefined
  let watcher: FSWatcher | undefined

  async function refresh(): Promise<void> {
    if (busy) return
    busy = true
    try {
      let list: WorkspaceView[]
      try {
        list = await listWorkspaces(run)
      } catch (err) {
        // W145: the poll is fired with `void`; a damaged list waits for the person, states as last seen.
        if (err instanceof StateError) return
        throw err
      }
      const stops: WorkspaceView[] = []
      const minutes = await idleMinutes()
      // All asked at once, from one reading of tmux: two that stopped together are told together.
      const states = await Promise.all(list.map((ws) => agentState(ws, run)))
      for (const [i, ws] of list.entries()) {
        const next = await automatic(ws, states[i]!)
        // In Automático, `working` over a wait is its «Sigue» on the way.
        if (ws.tuning && (!ws.alive || (await paneListedDead(ws.paneId, run)))) await dropTuning(ws.id)
        else if (ws.tuning && next !== 'working') await takesTune(ws, run)
        const prev = known.get(ws.id)
        const going = next === 'working' ? stuckOf(ws.session, await hookFile(ws.session)) : null
        if (going && streaks.get(ws.id) !== going.streak) {
          streaks.set(ws.id, going.streak)
          if (seeded) stuck(ws, going.text)
        }
        if (prev !== next) {
          known.set(ws.id, next)
          const file = await hookFile(ws.session)
          since.set(ws.id, file.at ?? 0)
          onChange(ws.id, next)
          if (next === 'needs-you') {
            const text = typeof file.text === 'string' ? plainWait(file.text) : undefined
            waits.set(ws.id, { at: now(), text, reminded: false })
            // The first pass only records: reopening Atril must not announce what was already waiting.
            if (seeded && shouldNotify(prev, next) && fresh(ws, file, next)) notify(ws, kindOf(text), text)
          } else {
            waits.delete(ws.id)
            // W335: the merge itself is not a finished turn.
            if (next === 'done' && !ws.merged && seeded && shouldNotify(prev, next) && fresh(ws, file, next)) notify(ws, 'done', typeof file.text === 'string' ? file.text : undefined)
          }
          if (seeded && next === 'stopped' && prev !== undefined && !closing(ws.id)) stops.push(ws)
          continue
        }
        const wait = next === 'needs-you' ? waits.get(ws.id) : undefined
        if (!wait) continue
        const { text, at = 0 } = await hookFile(ws.session)
        // W1712: another wait straight after the last: what is on screen reads it again.
        if (at !== since.get(ws.id)) {
          since.set(ws.id, at)
          onChange(ws.id, next)
        }
        const now_ = typeof text === 'string' ? plainWait(text) : undefined
        // W176, W1688: a question after an end of turn, or Claude failing, in the same wait, is news.
        if (seeded && ((wait.text?.startsWith('Claude dice: ') && now_?.startsWith('Te pregunta: ')) || (claudeFailed(now_) && now_ !== wait.text))) notify(ws, 'ask', now_)
        wait.text = now_
        if (seeded && !wait.reminded && now() - wait.at >= minutes * 60_000) {
          wait.reminded = true
          idle(ws, minutes)
        }
      }
      for (const id of known.keys())
        if (!list.some((w) => w.id === id)) {
          known.delete(id)
          since.delete(id)
          waits.delete(id)
          notified.delete(id)
          streaks.delete(id)
          left(id)
        }
      if (stops.length) stopped(stops)
      seeded = true
    } finally {
      busy = false
    }
  }

  /** Per automatic workspace: the wait it already answered, its «Sigue» in a row, and since when it works (W206). */
  const autos = new Map<string, { answered?: number; count: number; workingSince?: number }>()

  /** W205–W207: in Automático, a question or an end of turn is answered here and reads as working. */
  async function automatic(ws: WorkspaceView, state: AgentState): Promise<AgentState> {
    if (ws.auto !== true) return state
    const a = autos.get(ws.id) ?? { count: 0 }
    autos.set(ws.id, a)
    if (state !== 'needs-you') {
      if (state !== 'working') a.workingSince = undefined
      else if (a.workingSince === undefined) a.workingSince = now()
      else if (now() - a.workingSince >= 30_000) a.count = 0
      return state
    }
    a.workingSince = undefined
    const file = await hookFile(ws.session)
    if (file.at !== undefined && a.answered === file.at) return 'working'
    const kind = kindOfWait(file)
    if (kind === 'question') {
      const questions = questionsOf(file)
      if (questions.length === 0 || questions.some((q) => q.multiSelect || q.options.length === 0) || needsThePerson(questions)) return state
      const picks = questions.map((q) => Math.max(0, q.options.findIndex((o) => isRecommended(o.label))))
      for (const [question, option] of picks.entries())
        if ('error' in (await answerAgent(ws.id, { option, question }, run))) return state
      a.answered = file.at
      decided.set(ws.session, { text: `Decidió: ${picks.map((o, i) => unmarked(questions[i]!.options[o]!.label)).join(' · ')}`, ...(await newestLine(ws.session)) }) // i18n-ignore: an activity line, localised when shown
      decidedListeners.forEach((cb) => cb())
      return 'working'
    }
    // W1532: one that goes round is for the person: «Sigue» would start the round again.
    if (kind === 'turn-end' && file.why !== 'stuck' && !failureOf(file) && a.count < 3) {
      // W1535: its «Sigue» is the first message of the new process, never typed in one that starts.
      if (ws.tuning) {
        if (!(await takesTune(ws, run, CONTINUE))) return 'working'
      } else if ('error' in (await answerAgent(ws.id, { continue: true }, run))) return state
      a.count++
      a.answered = file.at
      return 'working'
    }
    return state
  }

  const api = {
    refresh,
    states: (): Record<string, AgentState> => Object.fromEntries(known),
    snapshot: (): AgentSnapshot[] => [...known].map(([id, state]) => ({ id, state, at: since.get(id) ?? 0 })),
    async start(): Promise<void> {
      await mkdir(stateDir(), { recursive: true })
      watcher = watch(stateDir(), poke)
      timer = setInterval(() => void refresh(), 2000)
      await refresh()
    },
    stop(): void {
      watcher?.close()
      poke.cancel()
      clearInterval(timer)
    }
  }
  // Through `api` so a test can count what a burst of hook writes costs.
  const poke = burst(() => void api.refresh())
  return api
}
