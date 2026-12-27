import { execFileSync } from 'node:child_process'
import { copyFileSync, mkdirSync, realpathSync, symlinkSync, truncateSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { ChatMessage, ChatPage } from '../preload/api'
import { chatPage, serveChat } from './chat'
import { serveMedia, shot, typeOf, workMedia } from './media'
import { givenDir } from './paths'
import { LONGEST } from './transcript'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

const { find } = vi.hoisted(() => ({ find: vi.fn() }))
vi.mock('./workspaces', () => ({ flowWorkspace: find, readRecords: vi.fn() }))

type Line = Record<string, unknown>
let serial = 0
const L = (o: Line): string => JSON.stringify({ uuid: `u${++serial}`, timestamp: '', ...o }) + '\n'
const image = (data: string, media_type = 'image/png', type = 'base64'): Line => ({ type: 'image', source: { type, media_type, data } })
const user = (content: unknown, more: Line = {}): string => L({ type: 'user', message: { role: 'user', content }, ...more })
const agent = (...content: Line[]): string => L({ type: 'assistant', message: { role: 'assistant', content } })
const use = (id: string): Line => ({ type: 'tool_use', id, name: 'Read', input: { file_path: `${id}.png` } })
const gave = (id: string, ...content: Line[]): string => user([{ type: 'tool_result', tool_use_id: id, content }])
const shots = (m: ChatMessage): string[] | undefined => (m.kind === 'person' || m.kind === 'did' ? m.shots : undefined)
const ok = (p: ChatPage): Exclude<ChatPage, { unreadable: string }> => {
  if ('unreadable' in p) throw new Error(p.unreadable)
  return p
}
const PNG = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex')
const MP4 = Buffer.concat([Buffer.from([0, 0, 0, 32]), Buffer.from('ftypisom0000')])
const MB25 = 25 * 1024 * 1024

describe('pictures of a conversation', () => {
  let home: string
  let file: string
  const write = (...lines: string[]): void => writeFileSync(file, lines.join(''))
  const messages = async (cursor?: string): Promise<ChatMessage[]> => ok(await chatPage('w1', cursor)).messages
  const seen = async (refs: string[] | undefined): Promise<(string | null)[]> => Promise.all((refs ?? []).map((r) => shot('w1', r)))
  beforeEach(() => {
    home = tmp()
    process.env['ATRIL_HOME'] = home
    mkdirSync(join(home, 'transcripts'))
    file = join(home, 's.jsonl')
    writeFileSync(join(home, 'transcripts', sessionName('w1')), file + '\n')
  })
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })

  it('a message tells its pictures without carrying them', async () => {
    write(
      user([image('QUFB'), { type: 'text', text: 'mira esto' }, image('QkJC', 'image/jpeg')]),
      user([image('Q0ND', 'image/webp')]),
      user('sin fotos'),
      // Not a person's, not a picture shown here, not base64.
      user([image('RERE')], { origin: { kind: 'system' } }),
      user([{ type: 'text', text: 'raras' }, image('PHN2Zz4=', 'image/svg+xml'), image('https://example.com/a.png', 'image/png', 'url'), { type: 'image' }, { ...image('RERE'), type: 'document' }, { type: 'image', source: { type: 'base64', media_type: 'image/png', data: 5 } }]),
      agent(use('t1'), use('t2')),
      gave('t1', { type: 'text', text: 'ya' }, image('RUVF', 'image/gif')),
      agent(use('t3')),
      gave('t2', image('RkZG'), image('R0dH')),
      gave('t3'),
      user([{ type: 'tool_result', content: [image('RERE')] }]),
      agent({ type: 'text', text: 'listo' })
    )
    const all = await messages()
    expect(all.map((m) => `${m.kind} ${'text' in m ? m.text : ''}`.trim())).toEqual(['person mira esto', 'person', 'person sin fotos', 'person raras', 'did', 'agent listo'])
    expect(await seen(shots(all[0]!))).toEqual(['data:image/png;base64,QUFB', 'data:image/jpeg;base64,QkJC'])
    expect(await seen(shots(all[1]!))).toEqual(['data:image/webp;base64,Q0ND'])
    expect(all.map((m) => shots(m)?.length)).toEqual([2, 1, undefined, undefined, 3, undefined])
    expect(await seen(shots(all[4]!))).toEqual(['data:image/gif;base64,RUVF', 'data:image/png;base64,RkZG', 'data:image/png;base64,R0dH'])
    expect(JSON.stringify(all)).not.toMatch(/QUFB|RUVF/)

    // Sent while the agent was busy, once though it is written twice.
    const queued = (prompt: unknown): string => L({ type: 'attachment', attachment: { type: 'queued_command', prompt, origin: { kind: 'human' } } })
    const both = [{ type: 'text', text: 'y esta' }, image('SUlJ')]
    write(agent({ type: 'text', text: 'voy' }), queued(both), user(both), queued([image('SkpK')]), queued([{ type: 'text', text: ' ' }]))
    const sent = await messages()
    expect(sent.map((m) => ('text' in m ? m.text : ''))).toEqual(['voy', 'y esta', ''])
    expect(await seen([...shots(sent[1]!)!, ...shots(sent[2]!)!])).toEqual(['data:image/png;base64,SUlJ', 'data:image/png;base64,SkpK'])

    // Two different pictures with no words, one after the other, are two.
    write(queued([image('QUFB')]), user([image('QkJC')]))
    expect(await messages()).toHaveLength(2)

    // Two tools whose results are in different pages keep the order of the file.
    const long = 'x'.repeat(5 * 1024 * 1024)
    write(agent(use('a'), use('b')), gave('a', image('QUFB')), user('uno'), L({ type: 'progress', data: long }), user('dos'), gave('b', image('QkJC')), ...Array.from({ length: 59 }, (_, i) => agent({ type: 'text', text: `t${i}` })))
    let first = ok(await chatPage('w1'))
    while (first.more) first = ok(await chatPage('w1', first.cursor))
    expect(await seen(shots(first.messages[0]!))).toEqual(['data:image/png;base64,QUFB', 'data:image/png;base64,QkJC'])

    // The tool in one page and its picture in the next: the older page tells it.
    write(agent(use('old')), user('uno'), gave('old', image('SEhI')), ...Array.from({ length: 60 }, (_, i) => agent({ type: 'text', text: `t${i}` })))
    const last = ok(await chatPage('w1'))
    expect(last.messages).toHaveLength(60)
    const older = await messages(last.cursor)
    expect(await seen(shots(older[0]!))).toEqual(['data:image/png;base64,SEhI'])
    // A page's place carries only what has no tool in it, and not without end.
    const texts = Array.from({ length: 60 }, (_, i) => agent({ type: 'text', text: `t${i}` }))
    const carried = async (): Promise<string[]> => Object.keys(JSON.parse(ok(await chatPage('w1')).cursor).shots)
    write(user('uno'), ...texts, agent(use('t')), gave('t', image('QUFB')), user([image('QUFB')]), gave('old', image('QUFB')), agent({ type: 'text', text: 'fin' }))
    expect(await carried()).toEqual(['old'])
    write(user('uno'), ...texts, ...Array.from({ length: 510 }, (_, i) => gave(`f${i}`, image('QUFB'))), agent({ type: 'text', text: 'fin' }))
    expect(await carried()).toHaveLength(500)
  })

  it('pictures do not leave a page short', async () => {
    const mb = (n: number): string => 'QUJD'.repeat(256 * 1024 * n)
    const words = (n: number): string => agent({ type: 'text', text: `t${n}` })
    // Twelve captures of 1 MB: past the 4 MB of a page, and all on it.
    write(...Array.from({ length: 12 }, (_, i) => user([image(mb(1))]) + words(i)))
    expect([(await messages()).length, ok(await chatPage('w1')).more]).toEqual([24, false])
    // The same when a tool gave them.
    write(...Array.from({ length: 12 }, (_, i) => agent(use(`p${i}`)) + gave(`p${i}`, image(mb(1))) + words(i)))
    expect([(await messages()).length, ok(await chatPage('w1')).more]).toEqual([24, false])
    // Words that long do count.
    write(...Array.from({ length: 12 }, (_, i) => user('x'.repeat(1024 * 1024)) + words(i)))
    expect(ok(await chatPage('w1')).more).toBe(true)
    // Past 32 MB it stops, and goes on when asked.
    write(...Array.from({ length: 12 }, (_, i) => user([image(mb(4))]) + words(i)))
    const last = ok(await chatPage('w1'))
    expect([last.messages.length > 12, last.messages.length < 24, last.more]).toEqual([true, true, true])
  })

  it('a picture is read again from its place', async () => {
    const wide = 'QUJD'.repeat(1024 * 700)
    write(user('hola, ñandú'), user([image('QUFB'), image(wide)]), user([image('QkJC')]))
    const [, first, second] = await messages()
    expect(await seen(shots(first!))).toEqual(['data:image/png;base64,QUFB', `data:image/png;base64,${wide}`])
    const ref = shots(second!)![0]!
    expect(await shot('w1', ref)).toBe('data:image/png;base64,QkJC')
    const [ino, from] = ref.split(':')
    // Inside a line, past the end, another picture, another file, or no reference at all.
    for (const bad of [`${ino}:${Number(from) + 1}:0`, `${ino}:${Number(from) - 1}:0`, `${ino}:999999999:0`, `${ino}:${from}:1`, `1:${from}:0`, `${ino}:${from}`, `${ino}:-1:0`, '', 'x', `${ref}:0`, `x${ref}`]) expect(await shot('w1', bad), bad).toBeNull()
    expect(await shot('otro', ref)).toBeNull()
    // The eleventh of a line; a line that ends right where a block of 1 MB does; what is not a line's start, though it reads well.
    write(user(Array.from({ length: 11 }, (_, i) => image(`QUF${i}`))))
    expect(await shot('w1', `${ino}:0:10`)).toBe('data:image/png;base64,QUF10')
    const MB = 1024 * 1024
    const edge = (n: number): string => user([image('A'.repeat(n))])
    write(edge(MB - (Buffer.byteLength(edge(1000)) - 1001)))
    expect((await shot('w1', `${ino}:0:0`))?.slice(0, 26)).toBe('data:image/png;base64,AAAA')
    for (const [text, from] of [[' ' + user([image('QUFB')]), 1], ['\n' + user([image('QUFB')]), 0], ['no es json\n', 0]] as const) {
      write(text)
      expect(await shot('w1', `${ino}:${from}:0`), text.slice(0, 12)).toBeNull()
    }
    // The work went on to another conversation.
    const next = join(home, 'n.jsonl')
    copyFileSync(file, next)
    utimesSync(file, 1, 1)
    writeFileSync(join(home, 'transcripts', sessionName('w1')), `${file}\n${next}\n`)
    expect(await shot('w1', ref)).toBeNull()

    writeFileSync(join(home, 'transcripts', sessionName('w1')), file + '\n')
    // The longest line there is, one longer, and one cut short, which is not a line yet.
    const bare = Buffer.byteLength(user([image('')]))
    const fits = user([image('A'.repeat(LONGEST - bare - 100))])
    const over = user([image('A'.repeat(LONGEST + 4))])
    write(user([{ type: 'text', text: 'antes' }]), fits, over, user([image('QUFB')]).slice(0, -1))
    const start = Buffer.byteLength(user([{ type: 'text', text: 'antes' }]))
    const at = (n: number): string => `${ino}:${n}:0`
    expect((await shot('w1', at(start)))?.length).toBe(LONGEST - bare - 100 + 22)
    expect(await shot('w1', at(start + Buffer.byteLength(fits)))).toBeNull()
    expect(await shot('w1', at(start + Buffer.byteLength(fits) + Buffer.byteLength(over)))).toBeNull()
    write(user([{ type: 'text', text: 'antes' }]), fits, agent({ type: 'text', text: 'luego' }))
    const page = ok(await chatPage('w1'))
    expect([...(await messages(page.cursor)), ...page.messages].map((m) => shots(m)?.length ?? ('text' in m ? m.text : ''))).toEqual(['antes', 1, 'luego'])
  })

  it('a file is shown only from inside the work and for what it is', async () => {
    const root = tmp()
    const out = tmp()
    const put = (name: string, data: Buffer | string): void => writeFileSync(join(root, name), data)
    mkdirSync(join(root, 'fotos'))
    put('fotos/a.png', PNG)
    put('v.mov', MP4)
    put('notas.png', 'no soy una foto, solo lo dice mi nombre')
    put('vacia.png', '')
    writeFileSync(join(out, 'fuera.png'), PNG)
    symlinkSync(join(out, 'fuera.png'), join(root, 'enlace.png'))
    symlinkSync(out, join(root, 'otra'))
    symlinkSync(join(root, 'fotos/a.png'), join(root, 'dentro.png'))
    const png = { kind: 'image', src: `data:image/png;base64,${PNG.toString('base64')}` }
    for (const good of ['fotos/a.png', './fotos/../fotos/a.png', join(root, 'fotos/a.png'), join(realpathSync(root), 'fotos/a.png'), 'dentro.png']) expect(await workMedia(root, good), good).toEqual(png)
    expect(await workMedia(root, 'v.mov')).toEqual({ kind: 'video', src: `data:video/mp4;base64,${MP4.toString('base64')}` })
    for (const bad of ['notas.png', 'vacia.png', 'nada.png', 'fotos', '', '.', join(out, 'fuera.png'), 'enlace.png', 'otra/fuera.png', `../${out.split('/').pop()}/fuera.png`, 'a\0b.png']) expect(await workMedia(root, bad), bad).toBeNull()
    execFileSync('mkfifo', [join(root, 'pipe.png')])
    expect(await workMedia(root, 'pipe.png')).toBeNull()
    // A folder whose name only begins like the work's.
    mkdirSync(`${root}-2`)
    writeFileSync(`${root}-2/a.png`, PNG)
    expect(await workMedia(root, `${root}-2/a.png`)).toBeNull()

    truncateSync(join(root, 'v.mov'), MB25)
    expect(await workMedia(root, 'v.mov')).toMatchObject({ kind: 'video' })
    truncateSync(join(root, 'v.mov'), MB25 + 1)
    expect(await workMedia(root, 'v.mov')).toEqual({ big: true })
    truncateSync(join(root, 'notas.png'), MB25 + 1)
    expect(await workMedia(root, 'notas.png')).toBeNull()

    const kinds: [string | null, string][] = [
      ['image/jpeg', '\xff\xd8\xff\xe0'], ['image/gif', 'GIF87a'], ['image/gif', 'GIF89a'], ['image/webp', 'RIFF\x01\x02\n\x04WEBP'], ['video/webm', '\x1a\x45\xdf\xa3\x9fB\x82\x84webm'], [null, '\x1a\x45\xdf\xa3\x9fB\x82\x88matroska'], ['video/mp4', '\0\0\0 ftypqt  '], ['video/mp4', '\0\0\0 ftypmp42'],
      [null, '\0\0\0 ftypheic'], [null, '\0\0\0 ftypavif'], [null, '\0\0\0 ftypM4A '], [null, 'GIF88a'], [null, 'RIFF1234WAVE'], [null, '%PDF-1.7'], [null, '<svg xmlns='], [null, ' GIF89a'], [null, 'xx\0\0\0 ftypisom'], [null, 'xRIFF1234WEBP'], [null, 'a webm']
    ]
    for (const [type, head] of kinds) expect(typeOf(Buffer.from(head, 'latin1')), head).toBe(type)

    const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
    const handle = (name: string, fn: unknown): void => void handlers.set(name, fn as never)
    serveChat({ on: () => undefined, handle } as never, async () => undefined)
    expect([...handlers.keys()]).toEqual(expect.arrayContaining(['atril:chat:shot', 'atril:chat:media', 'atril:chat:give', 'atril:chat:names']))
    handlers.clear()
    serveMedia({ handle } as never)
    find.mockImplementation(async (id: string) => (id === 'w1' ? { path: root } : undefined))
    const ask = (id: unknown, name: unknown): Promise<unknown> => handlers.get('atril:chat:media')!(null, id, name)
    expect(await ask('w1', 'fotos/a.png')).toEqual(png)
    for (const [id, name] of [['w2', 'fotos/a.png'], ['w1', undefined], ['w1', 7]]) expect(await ask(id, name)).toBeNull()
    write(user([image('QUFB')]))
    const [one] = await messages()
    expect(await handlers.get('atril:chat:shot')!(null, 'w1', shots(one!)![0])).toBe('data:image/png;base64,QUFB')
    expect(await handlers.get('atril:chat:shot')!(null, undefined, 3)).toBeNull()
  })

  it('a picture given is read only for its work', async () => {
    const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
    serveMedia({ handle: (name: string, fn: unknown) => void handlers.set(name, fn as never) } as never)
    const root = tmp()
    find.mockImplementation(async (id: string) => (id === 'w1' || id === 'w2' ? { path: root } : undefined))
    const given = (id: string): string => {
      mkdirSync(join(givenDir(), id), { recursive: true })
      writeFileSync(join(givenDir(), id, 'a.png'), Buffer.from('\x89PNG\r\n\x1a\n', 'latin1'))
      return join(givenDir(), id, 'a.png')
    }
    const [one, two] = [given('w1'), given('w2')]
    const ask = (id: string, name: string): Promise<unknown> => handlers.get('atril:chat:media')!(null, id, name)
    expect([await ask('w1', one), await ask('w1', two), await ask('w1', join(givenDir(), 'w1', '..', 'w2', 'a.png')), await ask('w9', one)]).toEqual([expect.objectContaining({ kind: 'image' }), null, null, null])
  })
})
