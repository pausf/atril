import type { ChatEvent } from '../preload/api'
import { list, obj, type Obj } from './transcript'

const MAX = 4000

export const tag = (text: string, name: string): string => new RegExp(`<${name}>([\\s\\S]*?)</${name}>`).exec(text)?.[1]!.trim() ?? ''

const words = (v: unknown): string => (typeof v === 'string' ? v.trim().slice(0, MAX) : '')
const event = (what: ChatEvent['what'], text = '', more: Partial<ChatEvent> = {}): ChatEvent => ({ what, text, ...more })

function apiError(line: Obj): ChatEvent {
  const text = words(list(obj(line['message'])['content']).map((b) => b['text']).filter((x) => typeof x === 'string').join('\n'))
  const at = [obj(line['quotaLimits'])['resetsAt'], obj(obj(line['apiErrorParams'])['rate_limit_info'])['resetsAt']].find((x) => Number.isFinite(x))
  // Too far for a date, it is no time.
  const until = new Date(Number(at) * 1000)
  if (!Number.isNaN(until.getTime())) return event('limit', text, { until: until.toISOString() })
  return event(line['error'] === 'authentication_failed' ? 'login' : line['apiError'] === 'computer_slept' ? 'slept' : 'failed', text)
}

/** What a command printed, without its colours; '' for nothing. */
const printed = (text: string): string => {
  const out = ['bash-stdout', 'bash-stderr', 'local-command-stdout', 'local-command-stderr'].map((n) => tag(text, n)).filter(Boolean).join('\n')
  // eslint-disable-next-line no-control-regex
  const plain = words(out.replace(/\x1b\[[0-9;?]*[A-Za-z]/g, ''))
  return plain === '(no content)' ? '' : plain
}

/** W1674: what a text that nobody typed tells; null when it tells nothing. */
export function toldBy(text: string): ChatEvent | null {
  if (/^\s*\[Request interrupted by user/.test(text)) return event('stopped')
  const start = /^\s*<([a-z-]+)>/.exec(text)?.[1]
  if (start === 'bash-input') {
    const command = words(tag(text, 'bash-input'))
    return command ? event('ran', '', { command }) : null
  }
  if (start === 'task-notification') {
    const summary = words(tag(text, 'summary'))
    return summary ? event('background', summary, tag(text, 'status') === 'failed' ? { bad: true } : {}) : null
  }
  const out = start && /^(bash|local-command)-std(out|err)$/.test(start) ? printed(text) : ''
  return out ? event('ran', out) : null
}

/** For Claude Code's own accounts, or read elsewhere. */
const SILENT = new Set(['turn_duration', 'stop_hook_summary', 'compact_boundary'])

/** W1674: what a line of another type tells; null when it is for Claude alone, or is not as expected. */
export function eventOf(line: Obj): ChatEvent | null {
  if (line['type'] === 'assistant') return line['isApiErrorMessage'] === true ? apiError(line) : null
  if (line['type'] === 'system') {
    const sub = line['subtype']
    const text = words(line['content'])
    if (sub === 'agents_killed') return event('killed')
    if (sub === 'local_command') return typeof line['content'] === 'string' ? toldBy(line['content']) : null
    if (text === '' || SILENT.has(String(sub))) return null
    return event(sub === 'away_summary' ? 'recap' : sub === 'scheduled_task_fire' ? 'scheduled' : 'note', text)
  }
  if (line['type'] !== 'attachment') return null
  const a = obj(line['attachment'])
  if (a['type'] !== 'hook_blocking_error' && a['type'] !== 'hook_system_message') return null
  const text = words(a['type'] === 'hook_system_message' ? a['content'] : obj(a['blockingError'])['blockingError'])
  return text ? event('hook', text, a['type'] === 'hook_blocking_error' ? { bad: true } : {}) : null
}
