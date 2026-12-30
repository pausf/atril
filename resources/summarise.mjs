// Pure: turns one Claude Code hook payload into one short line. Nothing here may return file
// contents, command output or a whole prompt: only names, short prefixes and the agent's own words.
import { createHash } from 'node:crypto'
import { basename } from 'node:path'

const LINE = 200
const PROMPT = 80
const COMMAND = 60

const flat = (v) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim() : '')
const clip = (s, n) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
const done = (kind, text) => ({ kind, text: clip(text, LINE) })

const file = (input) => basename(flat(input?.file_path ?? input?.notebook_path))

const TOOLS = {
  AskUserQuestion: (i) => ({ kind: 'asks', text: `Te pregunta: ${flat(i?.questions?.[0]?.question) || 'Claude te necesita'}` }),
  Read: (i) => ({ kind: 'read', text: `Leyendo ${file(i)}` }),
  Edit: (i) => ({ kind: 'edit', text: `Editando ${file(i)}` }),
  MultiEdit: (i) => ({ kind: 'edit', text: `Editando ${file(i)}` }),
  Write: (i) => ({ kind: 'edit', text: `Escribiendo ${file(i)}` }),
  Bash: (i) => ({ kind: 'run', text: `Ejecutando ${flat(i?.command).slice(0, COMMAND)}` }),
  Grep: (i) => ({ kind: 'search', text: `Buscando ${flat(i?.pattern)}` }),
  Glob: (i) => ({ kind: 'search', text: `Buscando ${flat(i?.pattern)}` }),
  Task: (i) => ({ kind: 'agent', text: `Lanzando un subagente: ${clip(flat(i?.description), 80)}` }),
  Agent: (i) => ({ kind: 'agent', text: `Lanzando un subagente: ${clip(flat(i?.description), 80)}` })
}

// Claude reports a failed command as a non-zero code, an error or an interruption, whichever it has.
function failed(response) {
  if (!response || typeof response !== 'object') return false
  const code = response.exit_code ?? response.exitCode
  return (typeof code === 'number' && code !== 0) || Boolean(response.error) || response.interrupted === true}

/**
 * W930: the same failing Bash command in a row, by the main agent only. The command is kept as a hash and its first
 * 60 characters (A1); other tools leave the streak, a success or the person's prompt ends it.
 */
export function stuckAfter(prev, event, payload, now) {
  if (event === 'UserPromptSubmit') return undefined
  const p = payload && typeof payload === 'object' ? payload : {}
  if (p.tool_name !== 'Bash' || p.agent_id || (event !== 'PostToolUse' && event !== 'PostToolUseFailure')) return prev
  if (event === 'PostToolUse' && !failed(p.tool_response)) return undefined
  const command = flat(p.tool_input?.command)
  const key = createHash('sha1').update(command).digest('hex').slice(0, 16)
  // A Claude Code that reports one failure through both events counts it once.
  const id = typeof p.tool_use_id === 'string' && p.tool_use_id ? { id: p.tool_use_id } : {}
  if (prev?.key === key && id.id && prev.id === id.id) return prev
  if (prev?.key === key) return { ...prev, n: prev.n + 1, at: now, ...id }
  return { key, cmd: command.slice(0, COMMAND), n: 1, since: now, at: now, ...id }
}

// The tail may start mid-line, and one assistant turn spans several entries: take the newest one that has text.
/** The newest assistant text in a transcript tail, as written (W219); '' when there is none. */
export function lastText(tail) {
  const lines = tail.split('\n')
  for (let i = lines.length - 1; i >= 0; i--) {
    let entry
    try {
      entry = JSON.parse(lines[i])
    } catch {
      continue
    }
    const msg = entry?.message
    if ((msg?.role ?? entry?.type) !== 'assistant') continue
    const content = msg?.content
    const text =
      typeof content === 'string'
        ? content
        : Array.isArray(content)
          ? content.filter((b) => b?.type === 'text').map((b) => b.text).join('\n')
          : ''
    if (flat(text)) return text
  }
  return ''
}

/** W1402: the commands Libretto's guard can refuse name one of these; any other never asks it. */
export const GUARD_WORDS = /\b(?:gh|glab|git|rm)\b/

/** W1402: the line for a call `libretto guard` refused, from the reason it printed; the evidence floor's refusal also names `## Demo`. */
export const guardLine = (stderr) => {
  const why = String(stderr)
  if (why.includes('## Evidence')) return done('fail', 'Bloqueado: la MR no lleva sus evidencias')
  return done('fail', why.includes('## Demo') ? 'Bloqueado: la MR no lleva vídeo de prueba' : 'Bloqueado: borraría un cambio sin commit')
}

const lastSaid = (tail) => flat(lastText(tail))

/** W1684: why Claude ended the turn; an error it adds tomorrow is just a failure. */
export const whyFailed = (error) => (error === 'rate_limit' ? 'limit' : error === 'authentication_failed' ? 'login' : 'failed')

/** W1845: what one agent has just told another: through Atril's own tool, or to one of the same session with Claude Code's. */
function tells(p) {
  const i = p.tool_input
  const atril = /^mcp__\w*atril\w*__write_to_agent$/.test(flat(p.tool_name))
  if (!atril && p.tool_name !== 'SendMessage') return null
  const to = atril ? { work: flat(i?.work), ...(flat(i?.subagent) && { sub: flat(i.subagent) }) } : { sub: flat(i?.to) }
  const said = flat(atril ? i?.text : i?.message)
  const brief = clip(flat(i?.summary), PROMPT)
  // Asked for is not sent: Atril answers ok once it is, and otherwise that it waits for the person's yes.
  const answer = JSON.stringify(p.tool_response ?? null)
  if (atril ? !/\bok\\*":\s*true/.test(answer) : /\bsuccess\\*":\s*false/.test(answer)) return null
  if (!said || !(to.work || (!atril && to.sub))) return null
  return { ...done('tells', `Le dice a otro agente: ${clip(said, PROMPT)}`), to, ...(flat(p.agent_id) && { by: flat(p.agent_id) }), ...(brief && { brief }) }
}

/** @returns {{kind: string, text: string} | null} null when the event leaves no line. */
export function summarise(event, payload, readTranscriptTail) {
  const p = payload && typeof payload === 'object' ? payload : {}
  switch (event) {
    case 'UserPromptSubmit': {
      const prompt = flat(p.prompt).slice(0, PROMPT)
      return prompt ? done('prompt', `Le has escrito: ${prompt}`) : null
    }
    case 'PreToolUse': {
      const name = flat(p.tool_name)
      if (!name) return null
      const line = TOOLS[name]?.(p.tool_input)
      return line ? done(line.kind, line.text) : done('tool', name)
    }
    case 'PostToolUse': {
      const told = tells(p)
      if (told) return told
      if (p.tool_name !== 'Bash' || !failed(p.tool_response)) return null
      return done('fail', `✗ ${flat(p.tool_input?.command).slice(0, COMMAND)} falló`)
    }
    case 'PostToolUseFailure':
      return p.tool_name === 'Bash' ? done('fail', `✗ ${flat(p.tool_input?.command).slice(0, COMMAND)} falló`) : null
    case 'Notification': {
      // W203: Claude Code's own English wait messages never reach the person.
      const message = flat(p.message)
      // W620: the idle reminder is no new question, so it leaves no line (W195, W87).
      if (p.notification_type === 'idle_prompt' || /waiting for your input/i.test(message)) return null
      const tool = /^Claude needs your permission to use (.+)$/i.exec(message)
      if (tool) return done('asks', `Te pregunta: ¿Puede usar ${tool[1]}?`)
      if (/^Claude needs your permission/i.test(message) || p.notification_type === 'permission_prompt') return done('asks', 'Te pregunta: ¿Puede seguir?')
      if (!message) return done('asks', 'Claude te necesita')
      return done('asks', `Te pregunta: ${message}`)
    }
    case 'StopFailure': {
      const why = whyFailed(p.error)
      if (why === 'limit') return done('fail', 'Se ha parado: has llegado al límite de Claude')
      if (why === 'login') return done('fail', 'Se ha parado: Claude necesita que vuelvas a iniciar sesión')
      const said = flat(p.last_assistant_message)
      return done('fail', said ? `Se ha parado por un error: ${said}` : 'Se ha parado por un error')
    }
    case 'Stop': {
      let said = ''
      try {
        said = typeof p.transcript_path === 'string' ? lastSaid(readTranscriptTail(p.transcript_path)) : ''
      } catch {
        /* unreadable transcript: fall back */
      }
      return done('says', said ? `Claude dice: ${said}` : 'Claude ha terminado')
    }
    default:
      return null
  }
}
