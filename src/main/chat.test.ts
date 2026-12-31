import { appendFileSync, mkdirSync, renameSync, statSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatNews, ChatPage, ChatStep } from '../preload/api'
import { chatPage, followChat, further, serveChat, tailOf } from './chat'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'
import { until } from '../../test/wait'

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
  m.kind === 'did' ? `did ${m.steps.map((s) => `${s.name}(${s.arg})${s.failed ? '!' : ''}`).join(' ')}` : m.kind === 'cut' ? 'cut' : m.kind === 'event' ? `event ${m.what}` : `${m.kind} ${m.kind === 'person' && m.asked ? `[${m.asked}] ` : ''}${m.text}`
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
  // The file is real and the clock is held: a follower reads only when it is moved, and a round ends when it waits again.
  const holdClock = (): void => void vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  const round = async (every: number): Promise<void> => {
    await until(() => vi.getTimerCount() === 1, Boolean, { every: 1 })
    vi.advanceTimersByTime(every)
    await until(() => vi.getTimerCount() === 1, Boolean, { every: 1 })
  }
  afterEach(() => {
    vi.useRealTimers()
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
    // Written at the same moment: the last one listed.
    utimesSync(file, 1000, 1000)
    name(file, old)
    expect(await read()).toEqual(['agent older'])
    name(old, file)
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
      'event stopped',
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

  const did = async (cursor?: string): Promise<ChatStep[]> => ok(await chatPage('w1', cursor)).messages.flatMap((m) => (m.kind === 'did' ? m.steps : []))
  const gave = (id: string, content: unknown, isError = false): string => said([{ type: 'tool_result', tool_use_id: id, content, is_error: isError }])
  const bash = (id: string, command: unknown = id): Line => use(id, 'Bash', { command })
  const rows = (from: number, to: number): string => Array.from({ length: to - from + 1 }, (_, i) => `l${from + i}`).join('\n')

  it('a command comes whole, with the end of what it answered', async () => {
    const step = (command: string, more: object = {}) => ({ name: 'Bash', arg: command.replace(/\s+/g, ' ').trim(), failed: false, command, ...more })
    write(
      agent(bash('a', ' ls\n  -l '), bash('b'), bash('c'), bash('d'), bash('e'), bash('f'), use('r', 'Read', { file_path: 'x' }), use('n', 'Bash', { command: 5 }), use('o', 'Odd', { command: 'x' })),
      gave('a', '\x1b[32mgreen\x1b[0m\x1b]0;title\x07 \x1b]8;;u\x1b\\link\r\n10%\r20%\ttab\x07\n\n'),
      gave('b', [{ type: 'text', text: rows(1, 20) }, { type: 'image' }, { type: 'text', text: rows(21, 31) }], true),
      gave('c', `short\n${'x'.repeat(3000)}`),
      gave('d', ''),
      gave('e', undefined),
      gave('r', 'a file'),
      gave('n', 'x')
    )
    expect(await did()).toStrictEqual([
      step(' ls\n  -l ', { out: 'green link\n10%\n20%\ttab' }),
      step('b', { failed: true, out: rows(2, 31), more: 1 }),
      step('c', { out: 'x'.repeat(3000), more: 1 }),
      step('d', { out: '' }),
      step('e', { out: '' }),
      step('f'),
      { name: 'Read', arg: 'x', failed: false },
      { name: 'Bash', arg: '', failed: false },
      { name: 'Odd', arg: 'x', failed: false }
    ])
    write(agent(bash('w', 'w'.repeat(20_000)), bash('x', 'x'.repeat(20_001)), bash('y', `${'y'.repeat(19_990)} /Users/ana/x`)))
    expect((await did()).map((s) => [s.command!.length, s.cut])).toEqual([[20_000, undefined], [20_000, true], [19_991, true]])
  })

  it('an answer in a later page finds its command', async () => {
    const ids = Array.from({ length: 7 }, (_, i) => `c${i}`)
    // The page starts between the commands and what they answered.
    write(agent(...ids.map((id) => bash(id))), agent(use('r', 'Read', {})), ...Array.from({ length: 60 }, (_, i) => text(`t${i}`)), gave('c0', rows(1, 40)), gave('c1', `/Users/ana/x ${'y'.repeat(990)}`), ...ids.slice(2).map((id) => gave(id, id, id === 'c6')), gave('r', 'z'))
    const last = ok(await chatPage('w1'))
    const { outs, ended } = JSON.parse(last.cursor)
    expect([Object.keys(outs), ended]).toEqual([ids.slice(0, 5), ['c5', 'c6', 'r']])
    const before = ok(await chatPage('w1', last.cursor))
    expect((await did(last.cursor)).map((s) => ({ ...s, command: '', arg: '', name: '' }))).toStrictEqual([
      { failed: false, out: rows(11, 40), more: 10 },
      // Not «na/x».
      { failed: false, out: ` ${'y'.repeat(990)}` },
      ...ids.slice(2, 5).map((id) => ({ failed: false, out: id })),
      { failed: false, lost: true },
      { failed: true, lost: true },
      { failed: false }
    ].map((s) => ({ ...s, command: '', arg: '', name: '' })))
    // What found nobody goes no further back.
    expect(JSON.parse(before.cursor)).toMatchObject({ outs: {}, ended: [] })
    const from = { ino: statSync(file).ino, at: statSync(file).size }
    const loose = (cursor: object): Promise<ChatStep[]> => did(JSON.stringify({ ...from, at: JSON.parse(last.cursor).at, ...cursor }))
    expect((await loose({ outs: { c0: { out: 5 }, c1: { out: 'o', more: 'x' }, c2: { out: 'o', more: 3 }, c3: null }, ended: [4, 'c4'] })).slice(0, 5).map((s) => [s.out, s.more, s.lost])).toEqual([[undefined, undefined, undefined], ['o', undefined, undefined], ['o', 3, undefined], [undefined, undefined, undefined], [undefined, undefined, true]])
    expect((await loose({ outs: 'no', ended: 5 }))[0]!.out).toBeUndefined()
  })

  it('only what is still without its command goes to the page before', async () => {
    // Cut between two words nothing is missing from the first.
    expect([tailOf('ab cd', 1, 3), tailOf('ab cd', 1, 4)]).toEqual([{ out: ' cd' }, { out: ' cd' }])
    expect([further({ out: 'x', more: 3 }, 3), further({ out: 'x' }, 0)]).toStrictEqual([{ out: 'x', more: 6 }, { out: 'x' }])
    const far = Array.from({ length: 600 }, (_, i) => `f${i}`)
    write(agent(...far.map((id) => bash(id))), ...Array.from({ length: 60 }, (_, i) => text(`t${i}`)), agent(bash('near')), gave('near', 'x'), ...far.map((id) => gave(id, id)))
    const { outs, ended } = JSON.parse(ok(await chatPage('w1')).cursor)
    expect([Object.keys(outs), ended]).toEqual([far.slice(0, 5), far.slice(5, 500)])
  })

  it('a command that gets its answer comes again', async () => {
    write(said('go'), agent(bash('a')))
    const news: ChatNews[] = []
    holdClock()
    const stop = followChat('w1', (n) => news.push(n), 10)
    await round(10)
    appendFileSync(file, gave('a', 'done'))
    await round(10)
    await round(10)
    stop()
    const [first, then] = news as [{ page: Exclude<ChatPage, { unreadable: string }> }, { messages: ChatMessage[] }]
    expect(first.page.messages[1]).toMatchObject({ kind: 'did', steps: [{ command: 'a' }] })
    expect(then.messages).toEqual([{ ...first.page.messages[1], steps: [{ name: 'Bash', arg: 'a', failed: false, command: 'a', out: 'done' }] }])
    expect(news).toHaveLength(2)
  })

  it('a field of another type gives nothing', async () => {
    write(
      said('first'),
      agent(use('a', 'Bash', { command: ' ls  -l ' }), use('b', 'Read', {}), { type: 'text', text: 5 }, { type: 'other', text: 'no' }, use('c', 5 as never, {}), use(5 as never, 'Read', {}), { type: 'other', id: 'd', name: 'Read' }),
      said([{ type: 'other', tool_use_id: 'a', is_error: true }, { type: 'tool_result', tool_use_id: 5, is_error: true }, null, 'x', { type: 'image', text: 'no' }, { type: 'text', text: 5 }]),
      said([], { toolUseResult: { answers: 'yes' } }),
      said([], { toolUseResult: { answers: { 'Which?': ' ' } } }),
      said(5),
      said([{ type: 'text', text: 'not theirs' }], { origin: { kind: 'peer' } }),
      said([{ type: 'text', text: 'theirs' }], { origin: null }),
      L({ type: 'mode', subtype: 'compact_boundary' }),
      L({ type: 'system', subtype: 'other' }),
      text('between'),
      L({ type: 'system', subtype: 'compact_boundary' }),
      queued('only here'),
      text('last')
    )
    expect(await read()).toEqual(['person first', 'did Bash(ls -l) Read()', 'person theirs', 'agent between', 'cut', 'person only here', 'agent last'])
    expect('asked' in ok(await chatPage('w1')).messages[0]!).toBe(false)

    // Without an id or a time of its own, a line is known by its place.
    const bare = JSON.stringify({ type: 'user', message: { content: 'ñ' }, uuid: 5, timestamp: 5 }) + '\n'
    write(bare, bare, said('own', { uuid: 'mine' }))
    expect(ok(await chatPage('w1')).messages.map((m) => [m.id, m.at])).toEqual([
      ['@0:0', ''],
      [`@${Buffer.byteLength(bare)}:0`, ''],
      ['mine:0', at]
    ])
  })

  it('what is held at a time does not change what is read', async () => {
    const noise = (kb: number): string => L({ type: 'progress', data: 'x'.repeat(kb * 1024) })
    const mb = (n: number): string[] => Array.from({ length: n }, () => noise(1024))
    const pages = async (): Promise<string[][]> => {
      const out: string[][] = []
      for (let cursor: string | undefined, more = true; more; ) {
        const page = ok(await chatPage('w1', cursor))
        out.push(page.messages.map(brief))
        ;({ cursor, more } = page)
      }
      return out
    }
    // One message and nothing before it: there is no earlier page.
    write(...mb(6), text('only'))
    expect(await pages()).toEqual([['agent only']])
    write(text('a'), ...mb(5), text('b'))
    expect(await pages()).toEqual([['agent b'], ['agent a']])
    // A short page ends where 4 MB do, not at the first block.
    write(text('old'), text('older'), ...mb(5), text('a'), noise(300), text('b'), text('c'))
    expect((await pages())[0]).toEqual(['agent b', 'agent c'])
    // A line past the 16 MB is skipped whole.
    write(said('before'), text('y'.repeat(17 * 1024 * 1024)), text('after'))
    expect((await pages()).flat().sort()).toEqual(['agent after', 'person before'])
    // A stretch of tools longer than that is cut, not read to its start.
    write(...Array.from({ length: 9 }, (_, i) => agent(use(`${i}`, 'Read', { file_path: `${i}` })) + noise(1024)))
    const [last, ...rest] = await pages()
    expect(rest.length).toBeGreaterThan(0)
    expect(last!.length).toBe(1)
    expect([...rest.reverse().flat(), ...last!].join(' ').match(/Read\(\d\)/g)).toEqual(Array.from({ length: 9 }, (_, i) => `Read(${i})`))
  })

  it('a command reads as it was typed', async () => {
    write(
      said('<command-name>/deploy</command-name>\n<command-message>deploy</command-message>\n<command-args>to prod</command-args>'),
      said('<command-message>deploy</command-message>\n<command-name>/deploy</command-name>'),
      said('look at <command-name>/x</command-name>'),
      said(' \n<command-name> /a </command-name><command-args> b </command-args>'),
      said('<command-message>no name</command-message>')
    )
    expect(await read()).toEqual(['person /deploy to prod', 'person /deploy', 'person look at <command-name>/x</command-name>', 'person /a b'])
  })

  it('older pages join without gaps', async () => {
    const lines: string[] = []
    for (let i = 0; i < 130; i++) lines.push(said(`p${i}`), agent({ type: 'text', text: `a${i}` }, use(`t${i}`, 'Read', { file_path: `${i}` })), agent(use(`s${i}`, 'Read', { file_path: `s${i}` })), result(`t${i}`, i % 7 === 0), result(`s${i}`))
    // Two more, so that a page starts in the middle of a line that says two things.
    lines.push(said('p'), text('a'))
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
    expect(all.map(brief)).toEqual(Array.from({ length: 130 }, (_, i) => [`person p${i}`, `agent a${i}`, `did Read(${i})${i % 7 === 0 ? '!' : ''} Read(s${i})`]).flat().concat('person p', 'agent a'))

    // The result is in the later page, its tool in the older one.
    write(agent(use('late', 'Bash', { command: 'x' })), ...Array.from({ length: 60 }, (_, i) => text(`t${i}`)), result('late', true), text('end'))
    const last = ok(await chatPage('w1'))
    expect((await read(last.cursor)).slice(0, 1)).toEqual(['did Bash(x)!'])
    const failedIn = (cursor: string): string[] => JSON.parse(cursor).failed
    expect(failedIn(last.cursor)).toEqual(['late'])
    expect(failedIn(ok(await chatPage('w1', last.cursor)).cursor)).toEqual([])
    // A cursor is text from outside: only names are taken from it, and its place may be any inside the file.
    const from = { ino: statSync(file).ino, at: statSync(file).size }
    expect(failedIn(ok(await chatPage('w1', JSON.stringify({ ...from, failed: [5, 'z'] }))).cursor)).toEqual(['z', 'late'])
    expect(failedIn(ok(await chatPage('w1', JSON.stringify({ ...from, failed: 'no' }))).cursor)).toEqual(['late'])
    expect(JSON.parse(ok(await chatPage('w1', JSON.stringify({ ...from, at: 0 }))).cursor)).toMatchObject({ at: 0 })

    // An empty one asks for the last page; one of another file has nothing before it here (W1466 brings the new page).
    expect((await read('')).at(-1)).toBe('agent end')
    for (const bad of ['x', '{}', 'null', JSON.stringify({ ino: 1, at: 5, failed: [] }), JSON.stringify({ ...JSON.parse(last.cursor), at: -1 }), JSON.stringify({ ...JSON.parse(last.cursor), at: 1e9 })]) {
      expect(await chatPage('w1', bad)).toEqual({ messages: [], more: false, cursor: '' })
    }
    write(...Array.from({ length: 510 }, (_, i) => result(`f${i}`, true)), ...Array.from({ length: 61 }, (_, i) => text(`t${i}`)))
    const many = ok(await chatPage('w1')).cursor
    write(...Array.from({ length: 61 }, (_, i) => text(`t${i}`)), ...Array.from({ length: 510 }, (_, i) => result(`f${i}`, true)))
    expect([failedIn(many).length, failedIn(ok(await chatPage('w1')).cursor).length]).toEqual([0, 500])
  })

  it('the messages of one line are never in two pages', async () => {
    write(text('first'), agent({ type: 'text', text: 'one' }, { type: 'text', text: 'two' }), ...Array.from({ length: 59 }, (_, n) => text(`t${n}`)))
    const page = ok(await chatPage('w1'))
    expect([page.messages.length, brief(page.messages[0]!)]).toEqual([59, 'agent t0'])
    expect(await read(page.cursor)).toEqual(['agent first', 'agent one', 'agent two'])
  })

  it('new lines arrive by themselves', async () => {
    write(said('one'), agent(use('a', 'Read', { file_path: 'a' })))
    const got: ChatNews[] = []
    const seen = (): unknown[] => got.map((n) => ('page' in n ? ('unreadable' in n.page ? 'unreadable' : n.page.messages.map(brief)) : { add: n.messages.map(brief) }))
    holdClock()
    const news = (n: number): Promise<unknown> => until(() => round(10).then(() => got.length >= n))
    const stop = followChat('w1', (n) => got.push(n), 10)
    await news(1)
    // The same `did` grows under its id; a result marks its error; half a line waits for its end.
    appendFileSync(file, agent(use('b', 'Read', { file_path: 'b' })))
    await news(2)
    const half = text('twó')
    appendFileSync(file, result('b', true) + half.slice(0, 20))
    await news(3)
    appendFileSync(file, half.slice(20) + L({ type: 'progress' }))
    await news(4)
    await round(10)
    expect(seen()).toEqual([['person one', 'did Read(a)'], { add: ['did Read(a) Read(b)'] }, { add: ['did Read(a) Read(b)!'] }, { add: ['agent twó'] }])
    const ids = got.map((n) => ('page' in n ? ok(n.page).messages.at(-1)!.id : n.messages[0]!.id))
    expect(new Set(ids.slice(0, 3)).size).toBe(1)

    // Another file written last, the same path shorter, and the same path as a new file: each is a whole page again.
    got.length = 0
    const other = join(home, 'other.jsonl')
    writeFileSync(other, text('cleared'))
    utimesSync(other, Date.now() / 1000 + 10, Date.now() / 1000 + 10)
    name(file, other)
    await news(1)
    writeFileSync(other, L({ type: 'mode' }))
    utimesSync(other, Date.now() / 1000 + 10, Date.now() / 1000 + 10)
    await news(2)
    const next = join(home, 'next')
    writeFileSync(next, text('swapped for a longer one than it was before'))
    utimesSync(next, Date.now() / 1000 + 20, Date.now() / 1000 + 20)
    renameSync(next, other)
    await news(3)
    expect(seen()).toEqual([['agent cleared'], [], ['agent swapped for a longer one than it was before']])

    // What cannot be read is said once, and comes back by itself.
    got.length = 0
    name(join(home, 'gone.jsonl'))
    await news(1)
    await round(10)
    name(file)
    await news(2)
    expect(seen()).toEqual(['unreadable', ['person one', 'did Read(a) Read(b)!', 'agent twó']])
    stop()
    appendFileSync(file, text('nobody looks'))
    expect(vi.getTimerCount()).toBe(0)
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
      await until(() => byId.size === i + 250)
    }
    stop()
    expect([...byId.values()]).toEqual(Array.from({ length: 1001 }, (_, i) => `agent t${i}`))
    expect(sends).toBeLessThan(20)
  })

  it('a follower forgets what is far up, and says nothing when nothing is new', async () => {
    write(agent(use('a', 'Read', {})), text('x'), agent(use('b', 'Read', {})))
    const got: ChatNews[] = []
    holdClock()
    const stop = followChat('w1', (n) => got.push(n), 5)
    const next = async (...lines: string[]): Promise<string[]> => {
      const was = got.length
      appendFileSync(file, lines.join(''))
      await until(() => round(5).then(() => got.length > was))
      const news = got.at(-1)!
      return 'page' in news ? ok(news.page).messages.map(brief) : news.messages.map(brief)
    }
    await until(() => got.length === 1)
    // 600 in all, the 301st a tool: the first is still there.
    const texts = (n: number): string[] => Array.from({ length: n }, (_, i) => text(`t${i}`))
    await next(...texts(297), agent(use('c', 'Read', {})), ...texts(299))
    expect(await next(result('a', true))).toEqual(['did Read()!'])
    // One more and the first 300 are left behind; the 301st is not.
    await next(text('one more'))
    expect(await next(result('b', true), text('end'))).toEqual(['agent end'])
    expect(await next(result('c', true))).toEqual(['did Read()!'])
    const was = got.length
    appendFileSync(file, L({ type: 'progress' }))
    await round(5)
    expect(got.length).toBe(was)
    stop()
  })

  it('a followed line has the same name as in its page', async () => {
    const bare = (t: string): string => JSON.stringify({ type: 'user', message: { content: t } }) + '\n'
    write(bare('uno'))
    const ids: string[] = []
    const stop = followChat('w1', (n) => ids.push(...('page' in n ? ok(n.page).messages : n.messages).map((m) => m.id)), 5)
    await vi.waitFor(() => expect(ids).toHaveLength(1))
    appendFileSync(file, bare('dós') + bare('tres') + bare('cuatro'))
    await vi.waitFor(() => expect(ids).toHaveLength(4))
    stop()
    expect(ids).toEqual(ok(await chatPage('w1')).messages.map((m) => m.id))
  })

  it('a stopped follower leaves no clock', async () => {
    write(text('one'))
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    try {
      let got = 0
      const stop = followChat('w1', () => got++, 1000)
      await until(() => vi.getTimerCount() === 1)
      expect([got, vi.getTimerCount()]).toEqual([1, 1])
      stop()
      expect(vi.getTimerCount()).toBe(0)
      followChat('w1', () => got++, 1000)()
      // One that starts later has read it all: the stopped one had its time, and only this one tells and waits.
      let later = 0
      const other = followChat('w1', () => later++, 1000)
      await until(() => vi.getTimerCount() > 0)
      expect([got, later, vi.getTimerCount()]).toEqual([1, 1, 1])
      other()
    } finally {
      vi.useRealTimers()
    }
  })

  const served = () => {
    const on = new Map<string, (...a: unknown[]) => unknown>()
    const opened: string[] = []
    serveChat({ on: (c: string, f: never) => on.set(c, f), handle: (c: string, f: never) => on.set(c, f) } as never, async (url) => void opened.push(url))
    return { call: (c: string, ...a: unknown[]) => on.get(`atril:chat:${c}`)!(...a), opened }
  }

  it('a conversation can be searched and kept', async () => {
    const { call } = served()
    write(text('one'))
    expect(await call('find', { sender: { id: 7 } }, 'w1', 'one')).toMatchObject({ found: [{ match: 'one' }] })
    expect(await call('kept', null, 'w1')).toEqual([])
  })

  it('the files the words name are asked about', async () => {
    const { call } = served()
    expect(await call('where', null, 'w1', ['gone'])).toEqual([null])
  })

  it('a window follows one work at a time', async () => {
    write(text('one'))
    const sent: unknown[] = []
    const gone: Record<string, () => void> = {}
    const sender = { id: 7, once: vi.fn((e: string, f: () => void) => (gone[e] = f)), isDestroyed: () => false, send: (c: string, id: string) => c === 'atril:chat:news' && sent.push(id) }
    const { call } = served()
    holdClock()
    call('follow', { sender }, 'w1')
    call('follow', { sender }, 'w2')
    await round(1000)
    expect(sent).toEqual(['w2'])
    call('follow', { sender }, null)
    expect(vi.getTimerCount()).toBe(0)
    call('follow', { sender }, 'w1')
    await round(1000)
    expect(sent).toEqual(['w2', 'w1'])
    // One listener for the window's life, however many times it changes work.
    expect(sender.once).toHaveBeenCalledTimes(1)
    gone['destroyed']!()
    appendFileSync(file, text('two'))
    expect(vi.getTimerCount()).toBe(0)
    expect(sent).toEqual(['w2', 'w1'])
    call('follow', { sender }, null)
    expect(sender.once).toHaveBeenCalledTimes(2)
    write(text('one'))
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
    expect(await chatPage('w1')).toEqual({ unreadable: 'no known line' })
    // Followed, it says the same, whatever the reason.
    const folder = join(home, 'folder.jsonl')
    mkdirSync(folder)
    // Some disks say that an empty folder is a file of no bytes.
    writeFileSync(join(folder, 'x'), '')
    for (const [f, why] of [[file, 'no known line'], [folder, 'EISDIR'], [join(home, 'gone.jsonl'), 'ENOENT']] as const) {
      name(f)
      expect(await chatPage('w1')).toEqual({ unreadable: expect.stringContaining(why) })
      const got: ChatNews[] = []
      const stop = followChat('w1', (n) => got.push(n), 5)
      await vi.waitFor(() => expect(got).toEqual([{ page: { unreadable: expect.stringContaining(why) } }]))
      stop()
    }
    name()
    const none: ChatNews[] = []
    const stop = followChat('w1', (n) => none.push(n), 5)
    await vi.waitFor(() => expect(none).toEqual([{ page: { messages: [], more: false, cursor: '' } }]))
    stop()
    name(file)
    // Readable, but nobody has said anything yet.
    for (const quiet of ['', 'half a line', L({ type: 'mode' })]) {
      write(quiet)
      expect(await chatPage('w1')).toMatchObject({ messages: [], more: false })
    }
  })
})
