import { appendFileSync, mkdirSync, renameSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatNews, ChatPage } from '../preload/api'
import { chatPage, followChat, serveChat } from './chat'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

type Line = Record<string, unknown>
let serial = 0
const at = '2026-12-24T10:00:00.000Z'
const L = (o: Line): string => JSON.stringify({ uuid: `u${++serial}`, timestamp: at, ...o }) + '\n'
const said = (text: unknown, more: Line = {}): string => L({ type: 'user', message: { role: 'user', content: text }, ...more })
const agent = (...content: Line[]): string => L({ type: 'assistant', message: { role: 'assistant', content } })
const text = (t: string): string => agent({ type: 'text', text: t })
const use = (id: string, name: string, input: unknown): Line => ({ type: 'tool_use', id, name, input })
const result = (id: string, isError = false, more: Line = {}): string => said([{ type: 'tool_result', tool_use_id: id, content: 'out', is_error: isError }], more)
const queued = (prompt: unknown, more: Line = {}): string => L({ type: 'attachment', attachment: { type: 'queued_command', commandMode: 'prompt', prompt, origin: { kind: 'human' }, ...more } })

const brief = (m: ChatMessage): string =>
  m.kind === 'did' ? `did ${m.steps.map((s) => `${s.name}(${s.arg})${s.failed ? '!' : ''}`).join(' ')}` : m.kind === 'cut' ? 'cut' : `${m.kind} ${m.kind === 'person' && m.asked ? `[${m.asked}] ` : ''}${m.text}`
const ok = (p: ChatPage): Exclude<ChatPage, { unreadable: string }> => {
  if ('unreadable' in p) throw new Error(p.unreadable)
  return p
}

describe('chat', () => {
  let home: string
  let file: string
  const name = (...files: string[]): void => writeFileSync(join(home, 'transcripts', sessionName('w1')), files.map((f) => f + '\n').join(''))
  const write = (...lines: string[]): void => writeFileSync(file, lines.join(''))
  const read = async (cursor?: string): Promise<string[]> => ok(await chatPage('w1', cursor)).messages.map(brief)
  beforeEach(() => {
    home = tmp()
    process.env['ATRIL_HOME'] = home
    mkdirSync(join(home, 'transcripts'))
    file = join(home, 's.jsonl')
    name(file)
  })
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })

  it('a conversation is read from its end', async () => {
    write(...Array.from({ length: 61 }, (_, i) => text(`t${i}`)))
    const page = ok(await chatPage('w1'))
    expect([page.messages.length, page.more, brief(page.messages[0]!), brief(page.messages[59]!)]).toEqual([60, true, 'agent t1', 'agent t60'])
    write(...Array.from({ length: 60 }, (_, i) => text(`t${i}`)))
    expect(ok(await chatPage('w1'))).toMatchObject({ more: false, messages: { length: 60 } })

    // Nothing to say for more than one block, and past the 4 MB held at a time: it goes on until it has a message.
    const noise = L({ type: 'progress', data: 'x'.repeat(1024 * 1024) })
    write(said('at the start'), ...Array.from({ length: 6 }, () => noise))
    expect(await read()).toEqual(['person at the start'])
    // One line longer than what is held is skipped, and what is before it still reads.
    write(said('before'), L({ type: 'progress', data: 'x'.repeat(17 * 1024 * 1024) }), text('after'))
    const cut = ok(await chatPage('w1'))
    expect([cut.messages.map(brief), cut.more, await read(cut.cursor)]).toEqual([['agent after'], true, ['person before']])
    // Accents cut by a block's edge.
    write(text('ñ'.repeat(200_000)), text('é'.repeat(100_001)))
    expect((await read()).map((m) => m.length)).toEqual([200_006, 100_007])

    // The most recently written one, not the last listed; a missing one does not hide the others.
    const old = join(home, 'old.jsonl')
    writeFileSync(old, text('older'))
    write(text('newer'))
    utimesSync(old, 1000, 1000)
    name(file, old, join(home, 'gone.jsonl'))
    expect(await read()).toEqual(['agent newer'])

    // Nothing named, or an unknown work.
    const none = { messages: [], more: false, cursor: '' }
    expect(await chatPage('w2')).toEqual(none)
    name()
    expect(await chatPage('w1')).toEqual(none)
  })

  it('only what was said and done becomes messages', async () => {
    write(
      said('hello', { origin: { kind: 'human' } }),
      'not json {\n',
      'null\n',
      said([{ type: 'text', text: 'two' }, { type: 'image' }, { type: 'text', text: 'blocks' }]),
      said('meta', { isMeta: true }),
      said('summary', { isCompactSummary: true }),
      said('side', { isSidechain: true }),
      said('notice', { origin: { kind: 'task-notification' } }),
      ...['[Request interrupted by user for tool use]', '<task-notification>x', '<local-command-stdout>x', '<bash-input>x', '<command-foo>x', '  '].map((t) => said(t)),
      said([{ type: 'text', text: '[Request interrupted by user]' }]),
      agent({ type: 'thinking', thinking: '' }, { type: 'text', text: 'I look' }, use('a', 'Read', { file_path: '/x/a.ts' })),
      result('a'),
      agent(use('b', 'Bash', { command: `echo\n  ${'y'.repeat(300)}` })),
      result('b', true),
      agent(use('c', 'Odd', null)),
      agent({ type: 'text', text: ' \n' }),
      L({ type: 'system', subtype: 'compact_boundary' }),
      L({ type: 'system', subtype: 'other' }),
      agent(use('d', 'Glob', { pattern: '*.ts' })),
      agent(use('q', 'AskUserQuestion', { questions: [] })),
      result('q', false, { toolUseResult: { questions: [], answers: { 'Which one?': 'The first', 'And then?': 3 }, annotations: {} } }),
      agent(use('e', 'Glob', { pattern: 'z' })),
      queued('while busy'),
      said('while busy', { origin: { kind: 'human' } }),
      said('while busy'),
      queued('from a peer', { origin: { kind: 'peer' } }),
      queued('meta', { isMeta: true }),
      queued([{ type: 'text', text: 'in a block' }]),
      queued('a bash', { type: 'other' }),
      agent({ type: 'text', text: 'done' }),
      text('unfinished').trimEnd()
    )
    expect(await read()).toEqual([
      'person hello',
      'person two\nblocks',
      'agent I look',
      `did Read(/x/a.ts) Bash(echo ${'y'.repeat(195)})! Odd()`,
      'cut',
      'did Glob(*.ts)',
      'person [Which one?] The first',
      'did Glob(z)',
      'person while busy',
      'person while busy',
      'person in a block',
      'agent done'
    ])
    const { messages } = ok(await chatPage('w1'))
    expect(new Set(messages.map((m) => m.id)).size).toBe(messages.length)
    expect(messages.every((m) => m.at === at)).toBe(true)
  })

  it('a command reads as it was typed', async () => {
    write(
      said('<command-name>/deploy</command-name>\n<command-message>deploy</command-message>\n<command-args>to prod</command-args>'),
      said('<command-message>deploy</command-message>\n<command-name>/deploy</command-name>'),
      said('look at <command-name>/x</command-name>')
    )
    expect(await read()).toEqual(['person /deploy to prod', 'person /deploy', 'person look at <command-name>/x</command-name>'])
  })

  it('older pages join without gaps', async () => {
    const lines: string[] = []
    for (let i = 0; i < 130; i++) lines.push(said(`p${i}`), agent({ type: 'text', text: `a${i}` }, use(`t${i}`, 'Read', { file_path: `${i}` })), agent(use(`s${i}`, 'Read', { file_path: `s${i}` })), result(`t${i}`, i % 7 === 0), result(`s${i}`))
    write(...lines)
    const all: ChatMessage[] = []
    let cursor: string | undefined
    let pages = 0
    for (;;) {
      const page = ok(await chatPage('w1', cursor))
      expect(page.messages.length).toBeGreaterThan(0)
      all.unshift(...page.messages)
      cursor = page.cursor
      pages++
      if (!page.more) break
    }
    expect(pages).toBe(7)
    expect(all.map(brief)).toEqual(Array.from({ length: 130 }, (_, i) => [`person p${i}`, `agent a${i}`, `did Read(${i})${i % 7 === 0 ? '!' : ''} Read(s${i})`]).flat())

    // The result is in the later page, its tool in the older one.
    write(agent(use('late', 'Bash', { command: 'x' })), ...Array.from({ length: 60 }, (_, i) => text(`t${i}`)), result('late', true), text('end'))
    const last = ok(await chatPage('w1'))
    expect((await read(last.cursor)).slice(0, 1)).toEqual(['did Bash(x)!'])

    // An empty one asks for the last page; one of another file has nothing before it here (W1466 brings the new page).
    expect((await read('')).at(-1)).toBe('agent end')
    for (const bad of ['x', '{}', 'null', JSON.stringify({ ino: 1, at: 5, failed: [] }), JSON.stringify({ ...JSON.parse(last.cursor), at: -1 }), JSON.stringify({ ...JSON.parse(last.cursor), at: 1e9 })]) {
      expect([await read(bad), ok(await chatPage('w1', bad)).more]).toEqual([[], false])
    }
  })

  it('new lines arrive by themselves', async () => {
    write(said('one'), agent(use('a', 'Read', { file_path: 'a' })))
    const got: ChatNews[] = []
    const seen = (): unknown[] => got.map((n) => ('page' in n ? ('unreadable' in n.page ? 'unreadable' : n.page.messages.map(brief)) : { add: n.messages.map(brief) }))
    const until = (n: number): Promise<void> => vi.waitFor(() => expect(got.length).toBeGreaterThanOrEqual(n), { timeout: 2000, interval: 5 })
    const quiet = (): Promise<void> => new Promise((r) => setTimeout(r, 60))
    const stop = followChat('w1', (n) => got.push(n), 10)
    await until(1)
    // The same `did` grows under its id; a result marks its error; half a line waits for its end.
    appendFileSync(file, agent(use('b', 'Read', { file_path: 'b' })))
    await until(2)
    const half = text('twó')
    appendFileSync(file, result('b', true) + half.slice(0, 20))
    await until(3)
    appendFileSync(file, half.slice(20) + L({ type: 'progress' }))
    await until(4)
    await quiet()
    expect(seen()).toEqual([['person one', 'did Read(a)'], { add: ['did Read(a) Read(b)'] }, { add: ['did Read(a) Read(b)!'] }, { add: ['agent twó'] }])
    const ids = got.map((n) => ('page' in n ? ok(n.page).messages.at(-1)!.id : n.messages[0]!.id))
    expect(new Set(ids.slice(0, 3)).size).toBe(1)

    // Another file written last, the same path shorter, and the same path as a new file: each is a whole page again.
    got.length = 0
    const other = join(home, 'other.jsonl')
    writeFileSync(other, text('cleared'))
    utimesSync(other, Date.now() / 1000 + 10, Date.now() / 1000 + 10)
    name(file, other)
    await until(1)
    writeFileSync(other, L({ type: 'mode' }))
    utimesSync(other, Date.now() / 1000 + 10, Date.now() / 1000 + 10)
    await until(2)
    const next = join(home, 'next')
    writeFileSync(next, text('swapped for a longer one than it was before'))
    utimesSync(next, Date.now() / 1000 + 20, Date.now() / 1000 + 20)
    renameSync(next, other)
    await until(3)
    expect(seen()).toEqual([['agent cleared'], [], ['agent swapped for a longer one than it was before']])

    // What cannot be read is said once, and comes back by itself.
    got.length = 0
    name(join(home, 'gone.jsonl'))
    await until(1)
    await quiet()
    name(file)
    await until(2)
    expect(seen()).toEqual(['unreadable', ['person one', 'did Read(a) Read(b)!', 'agent twó']])
    stop()
    appendFileSync(file, text('nobody looks'))
    await quiet()
    expect(got.length).toBe(2)
  })

  it('a long follow keeps every message once', async () => {
    write(text('t0'))
    const byId = new Map<string, string>()
    let sends = 0
    const stop = followChat('w1', (n) => {
      sends++
      for (const m of 'page' in n ? ok(n.page).messages : n.messages) byId.set(m.id, brief(m))
    }, 5)
    await vi.waitFor(() => expect(byId.size).toBe(1))
    for (let i = 1; i <= 1000; i += 250) {
      appendFileSync(file, Array.from({ length: 250 }, (_, k) => text(`t${i + k}`)).join(''))
      await vi.waitFor(() => expect(byId.size).toBe(i + 250), { timeout: 2000, interval: 5 })
    }
    stop()
    expect([...byId.values()]).toEqual(Array.from({ length: 1001 }, (_, i) => `agent t${i}`))
    expect(sends).toBeLessThan(20)
  })

  const served = () => {
    const on = new Map<string, (...a: unknown[]) => unknown>()
    const opened: string[] = []
    serveChat({ on: (c: string, f: never) => on.set(c, f), handle: (c: string, f: never) => on.set(c, f) } as never, async (url) => void opened.push(url))
    return { call: (c: string, ...a: unknown[]) => on.get(`atril:chat:${c}`)!(...a), opened }
  }

  it('a window follows one work at a time', async () => {
    write(text('one'))
    const sent: unknown[] = []
    let gone = (): void => undefined
    const sender = { id: 7, once: vi.fn((_e: string, f: () => void) => (gone = f)), isDestroyed: () => false, send: (_c: string, id: string) => sent.push(id) }
    const { call } = served()
    call('follow', { sender }, 'w1')
    call('follow', { sender }, 'w2')
    await vi.waitFor(() => expect(sent).toEqual(['w2']))
    call('follow', { sender }, null)
    call('follow', { sender }, 'w1')
    await vi.waitFor(() => expect(sent).toEqual(['w2', 'w1']))
    // One listener for the window's life, however many times it changes work.
    expect(sender.once).toHaveBeenCalledTimes(1)
    gone()
    expect(await call('page', {}, 'w1', '')).toMatchObject({ messages: { length: 1 } })
  })

  it('a link of the conversation opens only over http', async () => {
    const { call, opened } = served()
    for (const url of ['https://example.com/a', 'http://localhost:3000', 'file:///etc/passwd', 'javascript:alert(1)', 'x', undefined]) await call('open', {}, url)
    expect(opened).toEqual(['https://example.com/a', 'http://localhost:3000/'])
  })

  it('a transcript that cannot be read says so', async () => {
    name(join(home, 'gone.jsonl'))
    expect(await chatPage('w1')).toEqual({ unreadable: expect.stringContaining('ENOENT') })
    name(file)
    write('nothing\n', '{"kind":1}\n')
    expect(await chatPage('w1')).toEqual({ unreadable: expect.any(String) })
    // Readable, but nobody has said anything yet.
    for (const quiet of ['', 'half a line', L({ type: 'mode' })]) {
      write(quiet)
      expect(await chatPage('w1')).toMatchObject({ messages: [], more: false })
    }
  })
})
