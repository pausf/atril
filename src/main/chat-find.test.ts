import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { ChatFinds, ChatMessage, ChatPage, ChatSaid } from '../preload/api'
import { chatPage } from './chat'
import { findIn, serveFind } from './chat-find'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
  writeFileSync(join(home, 'transcripts', sessionName('w1')), join(home, 's.jsonl') + '\n')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

let serial = 0
const line = (type: string, content: unknown, more: object = {}): string => JSON.stringify({ type, uuid: `u${++serial}`, timestamp: `2026-12-26T10:00:${String(serial % 60).padStart(2, '0')}.000Z`, message: { role: type, content }, ...more }) + '\n'
const person = (text: string): string => line('user', text)
const agent = (text: string): string => line('assistant', [{ type: 'text', text }])
const write = (...lines: string[]): void => {
  serial = 0
  writeFileSync(join(home, 's.jsonl'), lines.join(''))
}
const always = (): boolean => true
const find = (words: string): Promise<ChatFinds | null> => findIn(chatPage, 'w1', words, always, 100)
const pieces = async (words: string): Promise<string[]> => {
  const r = await find(words)
  if (!r || 'unreadable' in r) throw new Error('unreadable')
  return r.found.map((f) => `${f.who} ${f.before}[${f.match}]${f.after}`)
}

it('the words are found in the whole conversation', async () => {
  serial = 0
  write(
    person('Quita la SESIÓN\n\n  del   carrito'),
    agent('La sesio\u0301n ya no está'),
    line('user', [{ type: 'tool_result', tool_use_id: 't', content: 'out' }], { toolUseResult: { answers: { '¿Qué sesión?': 'la sesión de ana' } } }),
    line('assistant', [{ type: 'tool_use', id: 't', name: 'Bash', input: { command: 'echo sesion' } }]),
    person('Mira esto:\n\n- /private/sesion.png'),
    // More than a page of others.
    ...Array.from({ length: 130 }, (_, i) => agent(`nada ${i}`)),
    agent(`${'a'.repeat(70)} sesion ${'b'.repeat(70)}`)
  )
  expect(await pieces('  sesion ')).toEqual([`agent ${'a'.repeat(59)} [sesion] ${'b'.repeat(59)}`, 'person la [sesión] de ana', 'agent La [sesión] ya no está', 'person Quita la [SESIÓN] del carrito'])
  expect(await pieces('SESIÓN\n del')).toEqual(['person Quita la [SESIÓN del] carrito'])
  expect(await find('la sesión de a')).toEqual({ found: [{ id: 'u3:0', at: '2026-12-26T10:00:03.000Z', who: 'person', before: '', match: 'la sesión de a', after: 'na' }], more: false })
  // What Markdown puts in is not words, and may cut one.
  write(agent('## Las `rutas`\n\nla **se**sión #1'))
  expect(await pieces('sesion')).toEqual(['agent Las rutas la [sesión] #1'])
  expect(await pieces('**sesión** `#')).toEqual(['agent Las rutas la [sesión #]1'])

  // An agent's list of files is what it said, unlike the ones under the person's words.
  write(agent('He tocado:\n\n- ./src/sesion.ts'), person('Mira:\n\n- ./src/sesion.ts'))
  expect(await pieces('sesion')).toEqual(['agent He tocado: - ./src/[sesion].ts'])
  // Only accents: other scripts are not cut to their first piece.
  write(agent('\u{d55c}\u{ae00} \u{304c}\u{304e} Ça'))
  expect([await pieces('\u{d558}\u{ae00}'), await pieces('\u{304b}\u{304e}'), await pieces('ca')]).toEqual([[], [], ['agent \u{d55c}\u{ae00} \u{304c}\u{304e} [Ça]']])

  // Letters of two units before it do not move the place.
  write(agent('😀İ ñandú'))
  expect(await pieces('NANDU')).toEqual(['agent 😀İ [ñandú]'])

  // Too few, and too many: the first two hundred characters.
  expect([await find(' ñ '), await pieces('ña')]).toEqual([{ found: [], more: false }, ['agent 😀İ [ña]ndú']])
  write(agent('c'.repeat(200)))
  expect(await pieces('c'.repeat(200) + 'no')).toHaveLength(1)
  expect(await pieces('c'.repeat(199) + 'no')).toEqual([])

  write(...Array.from({ length: 100 }, (_, i) => agent(`uno ${i}`)))
  expect(await find('uno')).toMatchObject({ more: false })
  write(...Array.from({ length: 101 }, (_, i) => agent(`uno ${i}`)))
  const many = await find('uno')
  expect(many).toMatchObject({ more: true })
  expect([(many as { found: unknown[] }).found.length, (await pieces('uno'))[99]]).toEqual([100, 'agent [uno] 1'])

  writeFileSync(join(home, 'transcripts', sessionName('w1')), join(home, 'gone.jsonl') + '\n')
  expect(await find('uno')).toEqual(await chatPage('w1'))
})

it('a new search stops the one before', async () => {
  const waits: ((p: ChatPage) => void)[] = []
  const page = vi.fn<(id: string, cursor?: string) => Promise<ChatPage>>(() => new Promise((r) => waits.push(r)))
  let ask: (e: { sender: { id: number } }, id: unknown, words: unknown) => Promise<ChatFinds | null> = () => Promise.resolve(null)
  serveFind({ handle: (ch: string, h: never) => void (ch === 'atril:chat:find' && (ask = h)) } as unknown as Pick<IpcMain, 'handle'>, page, async () => [])
  const says = (text: string, more: boolean): ChatPage => ({ messages: [{ kind: 'agent', id: text, at: '', text }], more, cursor: 'c' })
  const first = ask({ sender: { id: 1 } }, 'w1', 'uno')
  const other = ask({ sender: { id: 2 } }, 'w1', 'uno')
  const second = ask({ sender: { id: 1 } }, 'w1', 'dos')
  waits[0]!(says('uno', true))
  waits[1]!(says('uno', true))
  waits[2]!(says('dos', false))
  expect(await first).toBeNull()
  expect(await second).toMatchObject({ found: [{ id: 'dos' }], more: false })
  // Another window's goes on, from where the page before starts.
  await vi.waitFor(() => expect(page).toHaveBeenCalledTimes(4))
  expect(page.mock.lastCall).toEqual(['w1', 'c'])
  waits[3]!(says('uno', false))
  expect(await other).toMatchObject({ found: [{ id: 'uno' }, { id: 'uno' }] })
})

/** The search over every work, and how many conversations are being read at once. */
function everywhere(pages: Record<string, (cursor?: string) => ChatPage | Promise<ChatPage>>, ids = Object.keys(pages)) {
  let ask!: (e: { sender: { id: number } }, words: unknown) => Promise<ChatSaid[] | null>
  const seen = { now: 0, most: 0, asked: [] as string[] }
  const page = async (id: string, cursor?: string): Promise<ChatPage> => {
    seen.asked.push(`${id} ${cursor ?? ''}`)
    seen.most = Math.max(seen.most, ++seen.now)
    await Promise.resolve()
    seen.now--
    return pages[id]!(cursor)
  }
  serveFind({ handle: (ch: string, h: never) => void (ch === 'atril:chat:find-all' && (ask = h)) } as unknown as Pick<IpcMain, 'handle'>, page, async () => ids.map((id) => ({ id })))
  return { seen, ask: (words: unknown, window = 1) => ask({ sender: { id: window } }, words) }
}
/** `n` messages of a work, one a minute, the last one `from` minutes in. */
const talk = (work: string, n: number, from: number): ChatMessage[] => Array.from({ length: n }, (_, i) => ({ kind: 'agent', id: `${work}${i}`, at: new Date(Date.UTC(2026, 11, 26, 0, from - n + 1 + i)).toISOString(), text: `la sesión ${i}` }))
const page = (messages: ChatMessage[], cursor?: string): ChatPage => ({ messages, more: cursor !== undefined, cursor: cursor ?? '' })

it('what was said is found whatever the work', async () => {
  const { ask, seen } = everywhere({ a: () => page(talk('a', 7, 100)), b: () => page(talk('b', 1, 98)), c: () => page([{ kind: 'agent', id: 'c', at: '', text: 'nada' }]) })
  const r = (await ask(' SESION '))!
  // The latest first, whatever its work; at most five of each.
  expect(r.map((x) => `${x.work} ${x.id}`)).toEqual(['a a6', 'a a5', 'a a4', 'b b0', 'a a3', 'a a2'])
  expect(r[0]).toEqual({ work: 'a', id: 'a6', at: '2026-12-26T01:40:00.000Z', who: 'agent', before: 'la ', match: 'sesión', after: ' 6' })
  // Two letters are half the dictionary.
  seen.asked = []
  expect([await ask('se'), await ask('**se**'), seen.asked]).toEqual([[], [], []])
  expect(await ask('ses')).toHaveLength(6)

  // Thirty in all, and four conversations at a time.
  const ids = Array.from({ length: 9 }, (_, i) => `w${i}`)
  const many = everywhere(Object.fromEntries(ids.map((id, i) => [id, () => page(talk(id, 5, 10 * (i + 1)))])))
  const all = (await many.ask('sesion'))!
  expect([all.length, all[0]!.id, all[29]!.id, many.seen.most]).toEqual([30, 'w84', 'w30', 4])
})

it('a conversation that cannot be read does not stop the rest', async () => {
  const { ask } = everywhere({ gone: () => ({ unreadable: 'x' }), bad: () => Promise.reject(new Error('x')), half: (cursor) => (cursor ? { unreadable: 'x' } : page(talk('h', 1, 1), 'c')), ok: () => page(talk('o', 1, 5)) })
  expect((await ask('sesion'))!.map((x) => x.work)).toEqual(['ok'])
})

it('only the last words asked for go on', async () => {
  const waits: (() => void)[] = []
  const wait = (cursor?: string): ChatPage | Promise<ChatPage> => (cursor ? page(talk('a', 1, 1)) : new Promise((ok) => waits.push(() => ok(page([], 'c')))))
  const slow = everywhere({ a: wait, b: wait, c: wait, d: wait, e: () => page([]) })
  const [first, other] = [slow.ask('sesion'), slow.ask('sesion', 2)]
  await vi.waitFor(() => expect(waits).toHaveLength(8))
  const second = slow.ask('otra')
  await vi.waitFor(() => expect(waits).toHaveLength(12))
  waits.forEach((go) => go())
  expect([await first, await second, (await other)!.length]).toEqual([null, [], 4])
  // Nor did the first one read on, or start another conversation.
  expect(['a c', 'e '].map((x) => slow.seen.asked.filter((y) => y === x).length)).toEqual([2, 2])
})
