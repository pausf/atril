import { appendFileSync, mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { ChatMessage, ChatNews } from '../preload/api'
import { chatPage, followChat } from './chat'
import { toldBy } from './chat-events'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'
import { until } from '../../test/wait'

type Line = Record<string, unknown>
let serial = 0
const L = (o: Line): string => JSON.stringify({ uuid: `u${++serial}`, timestamp: '2026-12-27T10:00:00.000Z', ...o }) + '\n'
const user = (content: unknown, more: Line = {}): string => L({ type: 'user', message: { role: 'user', content }, ...more })
const agent = (content: unknown, more: Line = {}): string => L({ type: 'assistant', message: { role: 'assistant', content }, ...more })
const text = (t: string): Line => ({ type: 'text', text: t })
const system = (subtype: string, more: Line = {}): string => L({ type: 'system', subtype, ...more })
const attached = (attachment: Line): string => L({ type: 'attachment', attachment })
const failed = (more: Line, said = 'API Error'): string => agent([text(said)], { isApiErrorMessage: true, ...more })
const TASK = { kind: 'task-notification' }
const task = (summary: string, status = 'completed'): string => `<task-notification>\n<task-id>b1</task-id>\n<status>${status}</status>\n<summary>${summary}</summary>\n</task-notification>`

let file: string
const bare = (m: ChatMessage): object => Object.fromEntries(Object.entries(m).filter(([k, v]) => k !== 'id' && k !== 'at' && v !== undefined))
async function read(...lines: string[]): Promise<object[]> {
  writeFileSync(file, lines.join(''))
  const page = await chatPage('w1')
  if ('unreadable' in page) throw new Error(page.unreadable)
  return page.messages.map(bare)
}
const event = (what: string, said = '', more: Line = {}): object => ({ kind: 'event', what, text: said, ...more })

beforeEach(() => {
  const home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
  file = join(home, 's.jsonl')
  writeFileSync(join(home, 'transcripts', sessionName('w1')), file + '\n')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('whatever happens becomes an event', async () => {
  const at = 1797443400
  const until = new Date(at * 1000).toISOString()
  // The API fails: what Claude Code writes as the agent's is not the agent's.
  expect(
    await read(
      failed({ error: 'rate_limit', quotaLimits: { resetsAt: at } }, 'You have hit your limit'),
      failed({ error: 'rate_limit', apiErrorParams: { rate_limit_info: { resetsAt: at + 60 } } }),
      failed({ error: 'authentication_failed' }, 'Login expired'),
      failed({ error: 'server_error', apiError: 'computer_slept' }, 'Your Mac slept'),
      failed({ error: 'rate_limit' }, 'Overloaded'),
      failed({}, ''),
      agent([text('Two'), text('lines')], { isApiErrorMessage: true })
    )
  ).toEqual([
    event('limit', 'You have hit your limit', { until }),
    event('limit', 'API Error', { until: new Date((at + 60) * 1000).toISOString() }),
    event('login', 'Login expired'),
    event('slept', 'Your Mac slept'),
    event('failed', 'Overloaded'),
    event('failed'),
    event('failed', 'Two\nlines')
  ])
  // The person stops it.
  expect(await read(user([text('[Request interrupted by user for tool use]')]), agent([text('Vale')]), user('[Request interrupted by user]'))).toEqual([event('stopped'), { kind: 'agent', text: 'Vale' }, event('stopped')])
  // What was left running ends, told in a line of its own or while the agent works.
  expect(await read(user(task('Tests ended'), { origin: TASK }), attached({ type: 'queued_command', prompt: task('Build ended', 'failed'), origin: TASK }), user(task('Old Claude Code')))).toEqual([
    event('background', 'Tests ended'),
    event('background', 'Build ended', { bad: true }),
    event('background', 'Old Claude Code')
  ])
  // What the person runs, and what it prints.
  expect(
    await read(
      user('<bash-input> git status</bash-input>'),
      user('<bash-stdout>\u001b[32mclean\u001b[0m</bash-stdout><bash-stderr>warning: x</bash-stderr>'),
      user('<bash-input>true</bash-input>'),
      user('<bash-stdout>(no content)</bash-stdout><bash-stderr></bash-stderr>'),
      user('<bash-input>ls</bash-input>'),
      user('<local-command-stdout>Set model to Opus</local-command-stdout>'),
      user('<local-command-stdout>Second</local-command-stdout>'),
      system('local_command', { content: '<local-command-stderr>No such thing</local-command-stderr>' }),
      system('local_command', { content: '<command-name>/status</command-name><command-args></command-args>' })
    )
  ).toEqual([
    event('ran', 'clean\nwarning: x', { command: 'git status' }),
    event('ran', '', { command: 'true' }),
    event('ran', 'Set model to Opus', { command: 'ls' }),
    event('ran', 'Second'),
    event('ran', 'No such thing'),
    { kind: 'person', text: '/status', command: true }
  ])
  // What Claude Code tells, a kind it does not have today included.
  expect(
    await read(
      system('away_summary', { content: 'While you were away…' }),
      system('scheduled_task_fire', { content: 'Running scheduled task' }),
      system('agents_killed'),
      system('informational', { content: 'Compacted while away' }),
      system('something_new', { content: ' Read me ' }),
      attached({ type: 'hook_blocking_error', blockingError: { blockingError: 'Two boxes left' } }),
      attached({ type: 'hook_system_message', content: 'Skills loaded' })
    )
  ).toEqual([
    event('recap', 'While you were away…'),
    event('scheduled', 'Running scheduled task'),
    event('killed'),
    event('note', 'Compacted while away'),
    event('note', 'Read me'),
    event('hook', 'Two boxes left', { bad: true }),
    event('hook', 'Skills loaded')
  ])
  const long = 'x'.repeat(4001)
  expect(await read(system('informational', { content: long }), system('local_command', { content: `<local-command-stdout>${long}</local-command-stdout>` }))).toEqual([event('note', long.slice(1)), event('ran', long.slice(1))])
})

it('what is for Claude alone is left out', async () => {
  const noise = [
    system('turn_duration', { content: 'x' }),
    system('stop_hook_summary', { content: 'x' }),
    system('informational', { content: 'x', isMeta: true }),
    system('informational', { content: 7 }),
    system('informational', { content: '  ' }),
    system('away_summary'),
    system('local_command', { content: 'plain' }),
    system('local_command', { content: 7 }),
    L({ type: 'progress', attachment: { type: 'hook_system_message', content: 'x' } }),
    user('[Request interrupted by user]', { origin: { kind: 'human' } }),
    attached({ type: 'hook_success', content: 'x' }),
    attached({ type: 'hook_cancelled', content: 'x' }),
    attached({ type: 'hook_other', blockingError: { blockingError: 'x' } }),
    attached({ type: 'hook_system_message', content: ['x'] }),
    attached({ type: 'hook_blocking_error', blockingError: 'x' }),
    attached({ type: 'queued_command', prompt: [task('x')], origin: TASK }),
    attached({ type: 'queued_command', prompt: task('x'), origin: { kind: 'peer' } }),
    user(task('x'), { origin: { kind: 'peer' } }),
    user('<task-notification><status>completed</status></task-notification>'),
    user('<local-command-stdout></local-command-stdout>'),
    user('<local-command-caveat>x</local-command-caveat>'),
    failed({ isSidechain: true })
  ]
  expect(await read(user('hola'), ...noise)).toEqual([{ kind: 'person', text: 'hola' }])
  // The mark of an error is a boolean, and a time is a number.
  expect(await read(agent([text('Hecho')], { isApiErrorMessage: 'no' }), failed({ quotaLimits: { resetsAt: '5pm' } }), agent([{ type: 'text', text: 7 }], { isApiErrorMessage: true, quotaLimits: { resetsAt: 1e300 } }))).toEqual([
    { kind: 'agent', text: 'Hecho' },
    event('failed', 'API Error'),
    event('failed')
  ])
  // The same twice in a row is said once; the same words of another kind, or another command, are not the same.
  const note = system('informational', { content: 'Igual' })
  const limit = (resetsAt: number): string => failed({ quotaLimits: { resetsAt } })
  expect((await read(limit(1), limit(1), limit(2))).length).toBe(2)
  const run = (c: string): string => user(`<bash-input>${c}</bash-input>`)
  expect(await read(note, note, attached({ type: 'hook_system_message', content: 'Igual' }), run('a'), run('b'), run('b'), agent([text('b')]), note)).toEqual([
    event('note', 'Igual'),
    event('hook', 'Igual'),
    event('ran', '', { command: 'a' }),
    event('ran', '', { command: 'b' }),
    { kind: 'agent', text: 'b' },
    event('note', 'Igual')
  ])

  // Followed, what a command printed comes into the one already there.
  writeFileSync(file, run('git log'))
  const news: ChatNews[] = []
  const stop = followChat('w1', (n) => void news.push(n), 5)
  try {
    await until(() => news.length, (n) => n === 1)
    appendFileSync(file, user('<bash-stdout>abc</bash-stdout>'))
    await until(() => news.length, (n) => n === 2)
  } finally {
    stop()
  }
  const [first, then] = news as [{ page: { messages: ChatMessage[] } }, { messages: ChatMessage[] }]
  expect(then.messages).toEqual([{ ...first.page.messages[0], text: 'abc' }])
})

it('a text tells something only by how it begins', () => {
  const OUT = '<bash-stdout>a</bash-stdout>'
  expect([toldBy(' [Request interrupted by user]'), toldBy(`\n${OUT}`)]).toEqual([{ what: 'stopped', text: '' }, { what: 'ran', text: 'a' }])
  for (const said of ['Why [Request interrupted by user]?', 'x[Request interrupted by user]', `x ${OUT}`, `x${OUT}`, `<other>${OUT}`, `<my-bash-stdout>${OUT}`, `<bash-stdout-x>${OUT}`]) expect(toldBy(said), said).toBeNull()
})

it('a compaction says how much it freed', async () => {
  expect(
    await read(
      system('compact_boundary', { content: 'Conversation compacted', compactMetadata: { preTokens: 255119, postTokens: 44646 } }),
      system('compact_boundary', { compactMetadata: { preTokens: 255119 } }),
      system('compact_boundary', { compactMetadata: { preTokens: '9', postTokens: 1 } }),
      system('compact_boundary')
    )
  ).toEqual([{ kind: 'cut', tokens: [255119, 44646] }, { kind: 'cut' }, { kind: 'cut' }, { kind: 'cut' }])
})

it('a step always says what it was used on', async () => {
  const use = (name: string, input: unknown): Line => ({ type: 'tool_use', id: `t${++serial}`, name, input })
  expect(await read(agent([use('WebSearch', { query: 'festivos 2027' }), use('mcp__maps__route', { stops: 2, from: 'Sants', to: 'Vic' }), use('Task', { subject: 'x', description: 'Known first' }), use('Agent', { subagent_type: 'explore', prompt: 'Look for it' }), use('Clock', { n: 1 }), use('ExitPlanMode', { plan: ' ' })]), agent([use('ExitPlanMode', { plan: '# Plan\n1. Festivos' })]))).toEqual([
    {
      kind: 'did',
      steps: [
        { name: 'WebSearch', arg: 'festivos 2027', failed: false },
        { name: 'mcp__maps__route', arg: 'Sants', failed: false },
        { name: 'Task', arg: 'Known first', failed: false },
        { name: 'Agent', arg: 'Look for it', failed: false },
        { name: 'Clock', arg: '', failed: false },
        { name: 'ExitPlanMode', arg: '', failed: false }
      ]
    },
    { kind: 'agent', text: '# Plan\n1. Festivos' }
  ])
})
