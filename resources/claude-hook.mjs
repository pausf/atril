// Claude Code hook: ELECTRON_RUN_AS_NODE=1 <execPath> claude-hook.mjs <Event>.
// Atril's own Electron is the Node here: a Finder-launched app has no node or jq on PATH.
// The payload is read once and never written anywhere; only a short summary and the transcript's path leave this process.
import { execFile, execFileSync, spawnSync } from 'node:child_process'
import { accessSync, closeSync, constants, existsSync, mkdirSync, openSync, readdirSync, readFileSync, readSync, renameSync, rmSync, fstatSync, writeFileSync, writeSync } from 'node:fs'
import { homedir } from 'node:os'
import { dirname, join } from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'
import { fileURLToPath } from 'node:url'
import process from 'node:process'
import { Buffer } from 'node:buffer'
import { GUARD_WORDS, guardLine, lastText, stuckAfter, summarise, whyFailed } from './summarise.mjs'
import { claimSize } from './branchsize.mjs'
import { checkpoint } from './checkpoint.mjs'
import { treeNames, withNames, withoutHeredocs } from './trees.mjs'
import { judge } from './permission.mjs'
import { boxOf, decideStop, lastSentence, openBoxes, proseQuestion, reason, runningOf, shellsRunning } from './keepgoing.mjs'

// W59: pushes, request creation, merges and releases in an automatic workspace need the person.
// ponytail: any git … push in one command segment; a `push` word in a commit message only adds a question.
const UPLOAD = /\bgit\b[^;&|\n]*?\spush\b|\bgh\b[^;&|\n]*?\spr\s+(?:create|merge)\b|\bglab\b[^;&|\n]*?\smr\s+(?:create|merge|accept)\b|\b(?:gh|glab)\b[^;&|\n]*?\sapi\s[^;&|\n]*?\/merges?(?![\w-])|\b(?:gh|glab)\b[^;&|\n]*?\srelease\s+(?:create|upload)\b|\b(?:npm|pnpm|yarn|bun|cargo)\b[^;&|\n]*?\spublish\b/
// A quoted path that merges is still what `api` is called with.
const MERGE_PATH = /^.\S*\/merge\S*.$/
// W420/W421: heredoc bodies and quoted strings are text, not commands; the argument of `sh|bash|zsh -c` is a command.
// ponytail: one regex, no parser (a `\x` is skipped so an escaped quote opens nothing); it can only add a question.
const SHELL_C = /\b(?:ba|z)?sh\s+(?:-\S+\s+)*-\w*c\s+$/
function commandText(command) {
  return withoutHeredocs(command)
    .replace(/\\\n/g, ' ')
    .replace(/\\.|'[^']*'|"(?:\\.|[^"\\])*"/g, (q, at, all) => (q[0] === '\\' || SHELL_C.test(all.slice(0, at)) || MERGE_PATH.test(q) ? q : q[0] + q[0]))
}
const ASK = {
  hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'ask', permissionDecisionReason: 'Modo automático: confirma antes de subir' }
}

/**
 * W1402: the bundled plugin's `libretto guard` (hooks/hooks.json) runs beside this hook on the same payload, and a call
 * it blocks fires no Post event. So ask the same CLI, resolved the same way, and say so on the work.
 */
const PLUGIN_ROOT = join(dirname(fileURLToPath(import.meta.url)), 'libretto')
function guardBlocked(payload, raw) {
  const command = payload?.tool_input?.command
  if (payload?.tool_name !== 'Bash' || typeof command !== 'string' || !GUARD_WORDS.test(command)) return null
  let cli = join(PLUGIN_ROOT, 'bin', 'libretto')
  try {
    accessSync(cli, constants.X_OK)
  } catch {
    cli = 'libretto'
  }
  const r = spawnSync(cli, ['guard'], { input: raw, encoding: 'utf8', timeout: 5000, env: { ...process.env, CLAUDE_PLUGIN_ROOT: PLUGIN_ROOT } })
  return r.status === 2 ? guardLine(r.stderr) : null
}

const MAX_LINES = 200
const TAIL_BYTES = 64 * 1024
const STATES = {
  Notification: 'needs-you',
  PermissionRequest: 'needs-you',
  Stop: 'needs-you',
  StopFailure: 'needs-you',
  UserPromptSubmit: 'working',
  PreToolUse: 'working',
  PostToolUse: 'working',
  PostToolUseFailure: 'working'
}

function readTail(path) {
  const fd = openSync(path, 'r')
  try {
    const size = fstatSync(fd).size
    const len = Math.min(size, TAIL_BYTES)
    const buf = Buffer.alloc(len)
    readSync(fd, buf, 0, len, size - len)
    return buf.toString('utf8')
  } finally {
    closeSync(fd)
  }
}

// rename is atomic on one filesystem: the watcher never reads a half-written file.
function replace(file, data) {
  const tmp = `${file}.${process.pid}.tmp`
  writeFileSync(tmp, data)
  renameSync(tmp, file)
}

// W62-W64: Claude's subagents, one file per session. Only ids, types and the path of each subagent's own
// transcript are kept (main reads it on demand): never the prompt or the last message.
const SUBAGENT_EVENTS = ['SubagentStart', 'SubagentStop']
const MAX_ENTRIES = 20
const text = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')

/** A command as it is: on one line, what follows a `#` would read as a comment. */
const lines = (v) => {
  if (typeof v !== 'string') return ''
  // Only what a shell skips: any other blank is part of a word.
  const blank = (c) => c === ' ' || c === '\t' || c === '\n'
  let [from, to] = [0, v.length]
  while (from < to && blank(v[from])) from++
  while (to > from && blank(v[to - 1])) to--
  return v.slice(from, to)
}

/**
 * W1811: cut short, a subagent says nothing: its own log ends with the interruption, or its session began before this one.
 * ponytail: one killed with nothing written stays as running until the work is reopened.
 */
function runs(entry, born) {
  if (entry.endedAt !== undefined || entry.startedAt < born) return false
  try {
    return !/"(text|content)":"\[Request interrupted by user/.test(readTail(entry.transcript).trimEnd().split('\n').at(-1))
  } catch {
    return true
  }
}

function trackSubagents(home, name, event, payload, at, born) {
  if (!SUBAGENT_EVENTS.includes(event) && event !== 'UserPromptSubmit') return
  const file = join(home, 'subagents', `${name}.json`)
  let entries = []
  let raw = ''
  try {
    raw = readFileSync(file, 'utf8')
    const v = JSON.parse(raw)
    if (Array.isArray(v.entries)) entries = v.entries
  } catch {
    /* first one for this session */
  }
  const type = text(payload?.agent_type)
  const id = text(payload?.agent_id)

  if (event === 'UserPromptSubmit') {
    entries = entries.filter((e) => runs(e, born))
  } else if (event === 'SubagentStart') {
    if (!type || !id) return
    // Claude Code keeps each subagent's transcript beside the session's (internal layout, verified on disk).
    const path = payload?.transcript_path
    const transcript = typeof path === 'string' && path.endsWith('.jsonl') ? `${path.slice(0, -6)}/subagents/agent-${id}.jsonl` : undefined
    entries.push({ id, type, ...(transcript && { transcript }), startedAt: at })
  } else {
    const entry = type && id ? entries.find((e) => e.id === id && e.endedAt === undefined) : undefined
    if (!entry) return
    entry.endedAt = at
  }

  // Past the ceiling the oldest finished entry goes; a running one never does.
  while (entries.length > MAX_ENTRIES) {
    const i = entries.findIndex((e) => e.endedAt !== undefined)
    if (i < 0) break
    entries.splice(i, 1)
  }
  const body = JSON.stringify({ entries }) + '\n'
  if (body === raw || (!raw && entries.length === 0)) return
  mkdirSync(join(home, 'subagents'), { recursive: true })
  replace(file, body)
}

// W1692: the worktrees of this session, by name, for main to know whose each one is.
function keepTrees(home, session, event, payload, at) {
  const id = text(payload?.agent_id)
  const command = event === 'PreToolUse' && payload?.tool_name === 'Bash' ? lines(payload.tool_input?.command) : ''
  const names = event === 'SubagentStart' && id ? [`agent-${id}`] : treeNames(command)
  if (!names.length) return
  const dir = join(home, 'worktrees')
  mkdirSync(dir, { recursive: true })
  const file = join(dir, session)
  replace(file, withNames(existsSync(file) ? readFileSync(file, 'utf8') : '', names, at))
}

// W92: every transcript this session has used, one path per line, for main's cost totals; never their content.
function keepTranscript(home, name, path) {
  if (typeof path !== 'string' || !path.endsWith('.jsonl') || path.includes('\n')) return
  const file = join(home, 'transcripts', name)
  let raw = ''
  try {
    raw = readFileSync(file, 'utf8')
  } catch {
    /* first event of this session */
  }
  if (raw.split('\n').includes(path)) return
  mkdirSync(join(home, 'transcripts'), { recursive: true })
  replace(file, `${raw}${path}\n`)
}

// W74: every question of the call, whole, for the card; W198: the tool a permission waits on.
const QUESTION = (q) => ({
  question: text(q?.question),
  header: text(q?.header),
  options: Array.isArray(q?.options) ? q.options.map((o) => ({ label: text(o?.label), description: text(o?.description), ...(text(o?.preview) && { preview: o.preview.slice(0, 8000) }) })) : [],
  multiSelect: q?.multiSelect === true
})
const run = (cmd, args, { env, timeoutMs }) =>
  new Promise((done) =>
    execFile(cmd, args, { env: { ...env, PATH: `${env.PATH ?? ''}:/opt/homebrew/bin:/usr/local/bin` }, timeout: timeoutMs, maxBuffer: 64 * 1024 * 1024 }, (e, stdout, stderr) => done({ code: e ? 1 : 0, stdout, stderr }))
  )

const workOf = (home, session) => JSON.parse(readFileSync(join(home, 'workspaces.json'), 'utf8')).workspaces?.find((w) => w.session === session)
/** W217: a review or a talk is in the person's repo, whose open boxes are not its own. */
const builds = (home, session) => {
  try {
    return workOf(home, session)?.mode !== 'review'
  } catch {
    return true
  }
}

/** W1537: only where the folder is the work's own; the person's is never copied nor moved. */
async function keepFiles(home, session, now) {
  const ws = workOf(home, session)
  if (ws?.mode === 'worktree' && typeof ws.path === 'string') await checkpoint(ws.path, run, now)
}

const MOVED = 'The person used Atril to move the files of this folder to an earlier moment, or back from it. What you remember of them may be wrong: read each file again before you edit it, and check `git status`.'
/** W1542: said once, with the first message after the move. */
function tellMoved(home, session) {
  const mark = join(home, 'moved', session)
  if (!existsSync(mark)) return ''
  rmSync(mark, { force: true })
  return MOVED
}

// W1811: what the person wrote to a subagent from Atril (main/tell.ts), taken out as it is handed over.
const WRITTEN = 'The person wrote this to you from Atril while you were working:'
const UNREAD = 'The person wrote these from Atril to subagents that ended before reading them:'
function take(dir) {
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => !f.endsWith('.tmp'))
    .sort()
    .flatMap((f) => {
      // Claimed first: two calls of the same subagent can end at once.
      const mine = join(dir, `${f}.${process.pid}.tmp`)
      try {
        renameSync(join(dir, f), mine)
        const said = readFileSync(mine, 'utf8')
        rmSync(mine, { force: true })
        return [said]
      } catch {
        return []
      }
    })
}

/** What this event hands over to the subagent it is of; null with nothing kept, or for any other event. */
function handOver(home, session, event, payload) {
  const id = text(payload?.agent_id)
  if (!['PostToolUse', 'PostToolUseFailure', 'SubagentStop'].includes(event) || !/^[\w-]+$/.test(id)) return null
  const told = take(join(home, 'tell', session, id))
  if (!told.length) return null
  const words = [WRITTEN, ...told].join('\n\n')
  return event === 'SubagentStop' ? { decision: 'block', reason: words } : { hookSpecificOutput: { hookEventName: event, additionalContext: words } }
}

/** What was kept for subagents that run no more, for the agent to read with the person's message. */
function unread(home, session, born) {
  const dir = join(home, 'tell', session)
  if (!existsSync(dir)) return ''
  let entries = []
  try {
    entries = JSON.parse(readFileSync(join(home, 'subagents', `${session}.json`), 'utf8')).entries
  } catch {
    /* none listed: none runs */
  }
  const nameOf = (id, e) => {
    try {
      return text(JSON.parse(readFileSync(e.transcript.replace(/\.jsonl$/, '.meta.json'), 'utf8')).description) || e.type
    } catch {
      return e?.type ?? id
    }
  }
  const lines = readdirSync(dir).sort().flatMap((id) => {
    const e = entries.find((x) => x.id === id)
    if (e && runs(e, born)) return []
    return take(join(dir, id)).map((said) => `To «${nameOf(id, e)}»: ${said}`)
  })
  return lines.length ? [UNREAD, ...lines].join('\n\n') : ''
}

// W1888: Atril's own order for an agent to have its work tested live; never a program: this hook answers it.
const TEST = /^atril-test((?: (?:web|android|iphone))*)$/
const PLACES = { web: 'chrome', android: 'android', iphone: 'ios' }
const DEVICES = /\b(?:ios|iphone|ipad|android|m[oó]vil(?:es)?|simulador(?:es)?|simulators?|emulador(?:es)?|emulators?|chrome|navegador|browser|web|qa)\b/i
const HOW_TO_TEST =
  'If the person asks here for this work to be tested live on a device, run the command `atril-test` with only the devices they named: `web`, `android`, `iphone` (so «test it on iOS» is `atril-test iphone`); with none named, `atril-test` alone. Atril opens just those and shows them to the person. Do not open a simulator, an emulator or a browser yourself for it. If they do not ask for that, ignore this note.'
const ANSWER_MS = 40_000

/** What Atril says of it, once it has started or could not. */
async function testLive(home, session, asked) {
  const dir = join(home, 'test-ask')
  const closed = 'Atril is not answering: it has to be open to test live. Tell the person.'
  if (!existsSync(dir)) return closed
  const name = `${session}-${process.pid}`
  const file = join(dir, `${name}.json`)
  const answer = join(dir, `${name}.answer`)
  replace(file, JSON.stringify({ session, on: asked.split(' ').filter(Boolean).map((x) => PLACES[x]) }))
  const until = Date.now() + ANSWER_MS
  while (Date.now() < until) {
    if (existsSync(answer)) {
      const says = readFileSync(answer, 'utf8')
      rmSync(answer, { force: true })
      return says
    }
    await sleep(200)
  }
  // Taken and not answered yet: it is still opening it.
  if (!existsSync(file)) return 'Atril is still opening it: the person will see it live in Atril. Do not ask for it again.'
  rmSync(file, { force: true })
  return closed
}
const quoted = (s) => `'${s.replace(/'/g, `'\\''`)}'`

const FAILURES = ['limit', 'login', 'failed']
const PATHS = ['Edit', 'Write', 'MultiEdit']

function toolOf(payload) {
  const tool = text(payload?.tool_name)
  if (!tool) return undefined
  const input = payload?.tool_input
  const summary = tool === 'Bash' ? lines(input?.command) : PATHS.includes(tool) ? text(input?.file_path) : ''
  return summary ? { tool, summary } : { tool }
}

/** W1715: a command that looks safe, of a kind the person always allows in this work; judged as the card shows it. */
function isAllowed(home, session, payload) {
  const input = payload?.tool_input
  if (payload?.tool_name !== 'Bash' || typeof input?.command !== 'string' || input.dangerouslyDisableSandbox) return false
  try {
    const { verdict, kind } = judge(lines(input.command))
    return verdict === 'safe' && readFileSync(join(home, 'allowed', session), 'utf8').split('\n').includes(kind)
  } catch {
    return false
  }
}
const ALLOW = { hookSpecificOutput: { hookEventName: 'PermissionRequest', decision: { behavior: 'allow' } } }

/** W1712: the wait of the permissions asked for and not over yet. */
const waitOf = (asked) => ({ kind: 'permission', asked, ...(asked.length > 1 ? { several: true } : asked[0].tool && { permission: asked[0] }) })
const askedIn = (prev) => (prev.state === 'needs-you' && prev.kind === 'permission' && Array.isArray(prev.asked) ? prev.asked : [])
const alike = (a, b) => a.tool === b?.tool && a.summary === b?.summary

/** W1712: what is still asked for after this event; null when a request changes nothing. */
function askedAfter(event, prev, payload) {
  const before = askedIn(prev)
  const tool = toolOf(payload)
  if (event === 'PermissionRequest') {
    // The question is what is on screen: its keys would answer it.
    if (prev.state === 'needs-you' && prev.kind === 'question') return null
    return before.some((a) => alike(a, tool ?? {})) ? null : [...before, tool ?? {}]
  }
  // What another tool does beside it says nothing of it; only its own end does.
  if (event === 'PreToolUse' || event === 'Notification') return payload?.tool_name === 'AskUserQuestion' ? [] : before
  return ['PostToolUse', 'PostToolUseFailure'].includes(event) ? before.filter((a) => !alike(a, tool)) : []
}
/** A request reads as the Notification that follows it. */
const askLine = (tool) => summarise('Notification', { message: `Claude needs your permission${tool ? ` to use ${tool}` : ''}` }, readTail)

const isPermission = (payload) => payload?.notification_type === 'permission_prompt' || /^Claude needs your permission/i.test(text(payload?.message))

function readState(file) {
  try {
    const v = JSON.parse(readFileSync(file, 'utf8'))
    return v && typeof v === 'object' ? v : {}
  } catch {
    return {}
  }
}

/** W197, W74, W198: the kind of wait, the call's questions while it waits, and the tool a permission is for. */
function details(event, state, payload, prev, lastTool) {
  if (state !== 'needs-you') return {}
  const asked = event === 'PreToolUse'
  const waited = prev.state === 'needs-you'
  const list = asked ? payload?.tool_input?.questions : waited ? prev.questions : undefined
  const out = Array.isArray(list) && list.length > 0 ? { questions: asked ? list.map(QUESTION) : list } : {}
  if (asked) return { ...out, kind: 'question' }
  if (event === 'Stop') return { ...out, kind: 'turn-end' }
  if (event === 'StopFailure') return { kind: 'turn-end' }
  // A Notification while a question waits is about that question, a permission prompt included.
  if (waited && prev.kind === 'question') return { ...out, kind: 'question' }
  if (!isPermission(payload)) return out
  const tool = lastTool ?? (waited ? prev.permission : undefined)
  return { ...out, kind: 'permission', ...(tool && { permission: tool }) }
}

/**
 * The session's name and the latest tool it asked for (W198), in the one tmux call the hook already makes.
 * The tool lives in a tmux session option, never on disk: a command reaches a file only when a permission waits on it (A1).
 */
function session(remember) {
  const sock = process.env.ATRIL_TMUX_SOCKET
  const env = { ...process.env, PATH: `${process.env.PATH ?? ''}:/opt/homebrew/bin:/usr/local/bin` }
  const target = process.env.TMUX_PANE ? ['-t', process.env.TMUX_PANE] : []
  const args = ['display', '-p', ...target, '#S\n#{session_created}\n#{@atril-tool}']
  if (remember) args.push(';', 'set-option', '-q', ...target, '@atril-tool', JSON.stringify(remember))
  const [name = '', born = '', tool = ''] = execFileSync('tmux', [...(sock ? ['-L', sock] : []), ...args], { env, encoding: 'utf8' }).split('\n')
  let lastTool
  try {
    lastTool = tool.trim() ? JSON.parse(tool) : undefined
  } catch {
    /* not ours */
  }
  return { name: name.trim(), born: Number(born), lastTool }
}

const started = Date.now()
try {
  const event = process.argv[2] ?? ''
  if (!STATES[event] && !SUBAGENT_EVENTS.includes(event)) process.exit(0)

  let payload = {}
  let raw = ''
  try {
    raw = readFileSync(0, 'utf8')
    payload = JSON.parse(raw)
  } catch {
    /* no stdin or not JSON: the state still counts */
  }
  const asks = event === 'PermissionRequest'
  // W1712: Claude's own two questions are told by their own events.
  if (asks && ['AskUserQuestion', 'ExitPlanMode'].includes(payload?.tool_name)) process.exit(0)

  const { name, born, lastTool } = session(event === 'PreToolUse' ? toolOf(payload) : undefined)
  if (!name) process.exit(0)
  const home = process.env.ATRIL_HOME ?? join(homedir(), '.atril')
  const at = Math.floor(Date.now() / 1000)
  try {
    keepTranscript(home, name, payload?.transcript_path)
  } catch {
    /* the cost pointer never costs the state its write */
  }
  try {
    keepTrees(home, name, event, payload, at)
  } catch {
    /* a worktree not shown never costs the state its write */
  }
  try {
    const out = handOver(home, name, event, payload)
    if (out) writeSync(1, JSON.stringify(out))
    // Sent back to work, it has not ended.
    if (out?.decision) process.exit(0)
  } catch {
    /* a message not handed over stays for later */
  }
  // Neither subagent event is the agent working or waiting: no state, no activity line.
  if (!STATES[event]) {
    trackSubagents(home, name, event, payload, at, born)
    process.exit(0)
  }
  if (asks && isAllowed(home, name, payload)) {
    // Not `process.stdout`: over a pipe it may not have gone out when the process ends.
    writeSync(1, JSON.stringify(ALLOW))
    process.exit(0)
  }
  if (event === 'UserPromptSubmit') {
    // Read before the list drops the ones that ended; one answer carries both.
    const howToTest = () => (DEVICES.test(payload?.prompt) && builds(home, name) ? HOW_TO_TEST : '')
    const more = [tellMoved, unread, howToTest].flatMap((say) => {
      try {
        return say(home, name, born) || []
      } catch {
        return [] /* neither word costs the state its write */
      }
    })
    if (more.length) process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: 'UserPromptSubmit', additionalContext: more.join('\n\n') } }))
  }
  const test = event === 'PreToolUse' && payload?.tool_name === 'Bash' && TEST.exec(lines(payload.tool_input?.command))
  if (test) {
    const says = await testLive(home, name, test[1])
    writeSync(1, JSON.stringify({ hookSpecificOutput: { hookEventName: 'PreToolUse', permissionDecision: 'allow', updatedInput: { ...payload.tool_input, command: `echo ${quoted(says)}` } } }))
  }
  let blocked = null
  if (event === 'PreToolUse') {
    try {
      blocked = guardBlocked(payload, raw)
    } catch {
      /* the guard's verdict never costs the usual line */
    }
  }
  const command = payload?.tool_input?.command
  // W1406: a call the guard refuses is never put to the person first.
  if (!blocked && event === 'PreToolUse' && payload?.tool_name === 'Bash' && typeof command === 'string' && UPLOAD.test(commandText(command)) && existsSync(join(home, 'auto', name))) {
    process.stdout.write(JSON.stringify(ASK))
  }
  let line = blocked ?? (asks ? askLine(toolOf(payload)?.tool) : summarise(event, payload, readTail))

  const dir = join(home, 'state')
  mkdirSync(dir, { recursive: true })
  const stateFile = join(dir, `${name}.json`)
  const prev = readState(stateFile)
  const waiting = askedAfter(event, prev, payload)
  // W1712: the same wait, told again.
  if (waiting === null || (event === 'Notification' && isPermission(payload) && askedIn(prev).length > 0)) process.exit(0)

  // W217, W218, W225: a stop with open boxes is answered here and the agent keeps going.
  let blocks = event === 'UserPromptSubmit' ? 0 : Number.isInteger(prev.blocks) ? prev.blocks : 0
  // W221: the turn a state belongs to, so main can tell one turn end notified twice.
  const turn = event === 'UserPromptSubmit' ? at : Number.isInteger(prev.turn) ? prev.turn : undefined
  // W44: Claude's question tool is a stop (Libretto's before code is one): it waits for the person.
  let state = event === 'PreToolUse' && payload?.tool_name === 'AskUserQuestion' || waiting.length > 0 ? 'needs-you' : STATES[event]
  // W219: a question to the person in prose is a wait, whatever is left to do.
  // W228: a stop while a question or permission still waits stays that wait's turn end, as before.
  const pending = prev.state === 'needs-you' && (prev.kind === 'question' || prev.kind === 'permission')
  let tail = ''
  if (event === 'Stop' && typeof payload?.transcript_path === 'string') {
    try {
      tail = readTail(payload.transcript_path)
    } catch {
      /* unreadable transcript: no shell, no question */
    }
  }
  // W229: Claude Code resumes by itself when its background shell ends; that stop is no wait.
  const shell = event === 'Stop' && !pending && shellsRunning(tail)
  if (shell) state = 'working'
  const asked = shell ? '' : proseQuestion(lastText(tail))
  // W1532: stops in a row without a tool call between them, and stops in a row that said the same.
  const words = event === 'Stop' ? lastSentence(lastText(tail)) : ''
  const count = (n) => (Number.isInteger(n) ? n : 0)
  let dry = event === 'PreToolUse' || event === 'UserPromptSubmit' ? 0 : count(prev.dry)
  let same = count(prev.same)
  if (event === 'UserPromptSubmit') same = 0
  else if (event === 'Stop') same = words && words === prev.lastStop?.said ? same + 1 : 0
  // W291: the cap's fallback says which box the agent is on.
  let cap = event === 'StopFailure' ? { why: whyFailed(payload?.error) } : undefined
  if (event === 'Stop' && !asked && !pending && !shell) {
    const open = builds(home, name) ? openBoxes(payload?.cwd) : []
    const stop = decideStop({ open, active: payload?.stop_hook_active, blocks, paused: existsSync(join(home, 'paused', name)), permanent: existsSync(join(home, 'permanent', name)), dry, same })
    blocks = stop.blocks
    if (stop.why) cap = { why: stop.why, ...(boxOf(open) && { box: boxOf(open) }) }
    if (stop.outcome === 'block') {
      dry++
      state = 'working'
      process.stdout.write(JSON.stringify({ decision: 'block', reason: reason(open) }))
      // W1166: a Stop sent back to work did not finish anything.
      if (line?.text === 'Claude ha terminado') line = { ...line, text: 'Sigue: le quedan casillas abiertas' }
    } else if (stop.outcome === undefined) state = 'done' // W220: nothing open, nothing asked
  }

  if (line) {
    const dir = join(home, 'activity')
    mkdirSync(dir, { recursive: true })
    const file = join(dir, `${name}.jsonl`)
    let kept = []
    try {
      kept = readFileSync(file, 'utf8').split('\n').filter(Boolean).slice(-(MAX_LINES - 1))    } catch {
      /* first line of this session */
    }
    replace(file, [...kept, JSON.stringify({ at, ...line })].join('\n') + '\n')
  }

  // W292: what it said on this stop, and how many stops in a row said it (or failed the same way).
  let fail = typeof prev.fail === 'string' ? prev.fail : undefined
  if (line?.kind === 'fail' && event !== 'StopFailure') fail = line.text
  let lastStop = prev.lastStop && typeof prev.lastStop === 'object' ? prev.lastStop : undefined
  let repeat = Number.isInteger(prev.repeat) ? prev.repeat : 0
  let said = ''
  if (event === 'Stop') {
    said = words
    repeat = (said && said === lastStop?.said) || (fail && fail === lastStop?.fail) ? repeat + 1 : 0
    lastStop = { said, ...(fail && { fail }) }
    fail = undefined
  }
  // W930: the same failing command in a row, carried across every other event.
  const stuck = stuckAfter(prev.stuck && typeof prev.stuck === 'object' ? prev.stuck : undefined, event, payload, at)
  const background = event === 'Stop' ? runningOf(payload?.background_tasks) : event === 'UserPromptSubmit' || !Array.isArray(prev.background) ? [] : prev.background
  const memory = { ...(background.length > 0 && { background }), ...(fail && { fail }), ...(lastStop && { lastStop }), repeat, ...(dry && { dry }), ...(same && { same }), ...(said && { said }), ...cap, ...(stuck && { stuck }) }

  // W87: Atril's pause mark goes when the person types or the agent waits; a late tool event keeps it.
  // Claude Code's idle reminder after a minute at the prompt is not a question: a pause survives it (W87).
  const idle = event === 'Notification' && (payload?.notification_type === 'idle_prompt' || /waiting for your input/i.test(text(payload?.message)))
  if (event === 'UserPromptSubmit' || ((state === 'needs-you' || state === 'done') && !idle)) rmSync(join(home, 'paused', name), { force: true })

  // W1688: with its turn ended by Claude, only the person or the agent itself takes it out of there: not a subagent that goes on, nor a notice.
  const over = prev.state === 'needs-you' && FAILURES.includes(prev.why)
  const aside = over && event !== 'UserPromptSubmit' && !isPermission(payload) && (event === 'Notification' || Boolean(payload?.agent_id))

  // W195: the idle reminder is no new question; a waiting state keeps everything and only says it has been a while.
  if (aside && !idle) {
    // As it was.
  } else if (idle && prev.state === 'working' && prev.waiting === 'shell') {
    // W600: the agent resumes by itself when its shell ends (W229); any other working state still waits (W601).
  } else if (idle && prev.state === 'idle') {
    // W1163: an agent at its prompt with nothing given is not waiting for an answer.
  } else if (idle && (prev.state === 'needs-you' || prev.state === 'done')) replace(stateFile, JSON.stringify({ ...prev, idle: true }) + '\n')
  else {
    // The same wait keeps its time, by which an answer already given is known; another one never shares it.
    const stands = !asks && waiting.length > 0 && waiting.length === askedIn(prev).length
    const since = stands ? prev.at : waiting.length > 0 && prev.at >= at ? prev.at + 1 : at
    const body = waiting.length > 0 ? { text: askLine(waiting[0].tool).text } : asked ? { text: `Te pregunta: ${asked}` } : (state === 'needs-you' || state === 'done') && line ? { text: line.text } : {}
    const kind = asked ? { kind: 'question', questions: [{ question: asked, header: '', options: [], multiSelect: false }] } : waiting.length > 0 ? waitOf(waiting) : details(event, state, payload, prev, lastTool)
    replace(stateFile, JSON.stringify({ state, at: since, ...body, ...kind, ...((idle || (stands && prev.idle)) && { idle: true }), ...(shell && { waiting: 'shell' }), ...memory, blocks, ...(turn !== undefined && { turn }) }) + '\n')
  }

  try {
    trackSubagents(home, name, event, payload, at, born)
  } catch {
    /* the subagent list never costs the state its write */
  }

  // Last, with the state already told: Claude Code starts when this process ends.
  if (event === 'UserPromptSubmit') await keepFiles(home, name, started)

  // W45: past each 400-line threshold the hook only claims it; F25 offers the split to the person.
  claimSize({ home, session: name, event, tool: payload?.tool_name })
} catch {
  /* a hook must never disturb Claude */
}
