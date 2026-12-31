import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { createServer, request, Server } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { Client, StreamableHTTPClientTransport } from '@modelcontextprotocol/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanTmp, tmp } from '../test-helpers'
import { createLeave } from './leave'
import { createDoor, heard, serveDoor, type DoorDeps } from './door'
import { createSplitter } from '../jira/split'
import { ACTS, LOOKS } from './tools'

let home: string
const shut: (() => Promise<unknown>)[] = []
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(async () => {
  for (const f of shut.splice(0)) await f()
  cleanTmp()
  delete process.env['ATRIL_HOME']
})

const freePort = async (): Promise<number> => {
  const s = createServer().listen(0, '127.0.0.1')
  await new Promise((done) => s.once('listening', done))
  const { port } = s.address() as AddressInfo
  await new Promise((done) => s.close(done))
  return port
}
/** A door with a store and a clipboard of its own; `handlers` by channel, without the prefix. */
async function door(handlers: Record<string, (...a: never[]) => unknown> = {}, over: Partial<DoorDeps> = {}) {
  const kept: Record<string, Record<string, string>> = {}
  const copied: string[] = []
  const port = over.port ?? (await freePort())
  const deps: DoorDeps = {
    handlers: new Map(Object.entries(handlers).map(([k, f]) => [`atril:${k}`, f as never])),
    store: { saveSecret: async (s, f) => ((kept[s] = f), { ok: true }), readSecret: async (s) => kept[s] ?? null },
    wait: async () => ({ notices: [], next: 1 }),
    copy: (t) => void copied.push(t),
    version: '9.9.9',
    leave: createLeave({ changed: () => undefined, tell: () => undefined }),
    ...over,
    port
  }
  const d = createDoor(deps)
  shut.push(() => d.turn(false))
  const key = (): string => `Bearer ${kept['mcp']!['key']}`
  return { d, deps, port, kept, copied, key, url: `http://127.0.0.1:${port}/mcp` }
}
/** By hand: fetch does not let `Host` be changed. */
const knock = (port: number, headers: Record<string, string>, body = '{}', path = '/mcp', method = 'POST'): Promise<number> =>
  new Promise((done, fail) => {
    const r = request({ host: '127.0.0.1', port, path, method, headers }, (res) => (res.resume(), done(res.statusCode!)))
    r.once('error', fail)
    r.end(body)
  })
const come = async (url: string, authorization: string, mode: 'legacy' | { pin: string } = 'legacy'): Promise<Client> => {
  const c = new Client({ name: 'robot', version: '1' }, { versionNegotiation: { mode } })
  await c.connect(new StreamableHTTPClientTransport(new URL(url), { requestInit: { headers: { authorization } } }))
  shut.unshift(() => c.close())
  return c
}
const said = (r: Awaited<ReturnType<Client['callTool']>>): string => (r.content as { text: string }[])[0]!.text

it('it is shut until it is turned on and stays as it was left', async () => {
  const { d, deps, port, url } = await door()
  await d.start()
  expect(await d.state()).toEqual({ on: false, acts: false, address: url })
  await expect(knock(port, {})).rejects.toThrow('ECONNREFUSED')
  expect(await d.turn(true)).toEqual({ on: true, acts: false, address: url })
  expect(await knock(port, {})).toBe(401)
  // Turned on again, it is one door and not two.
  await d.turn(true)
  expect(await knock(port, {})).toBe(401)
  // Atril opens again with it on, and then with it off.
  const again = createDoor({ ...deps, port: await freePort() })
  shut.push(() => again.turn(false))
  const reopened = await again.start()
  expect(reopened.on).toBe(true)
  expect((await fetch(reopened.address, { method: 'POST' })).status).toBe(401)
  expect(JSON.parse(readFileSync(join(home, 'mcp.json'), 'utf8'))).toEqual({ on: true, acts: false })
  expect((await d.turn(false)).on).toBe(false)
  await expect(knock(port, {})).rejects.toThrow('ECONNREFUSED')
  const third = createDoor(deps)
  expect((await third.start()).on).toBe(false)
  await expect(knock(port, {})).rejects.toThrow('ECONNREFUSED')
  for (const text of ['broken', 'null', '{"acts":true}']) {
    writeFileSync(join(home, 'mcp.json'), text)
    expect(await third.start()).toMatchObject({ on: false, acts: false })
  }
})

it('nobody of another device gets in', async () => {
  const { d, port } = await door()
  const listen = vi.spyOn((await import('node:http')).Server.prototype, 'listen')
  await d.turn(true)
  expect(listen.mock.calls.map((c) => c.slice(0, 2))).toEqual([[port, '127.0.0.1']])
  listen.mockRestore()
})

it('who may not come in', async () => {
  const works = vi.fn(() => [])
  const { d, port, key } = await door({ 'ws:list': works })
  await d.turn(true)
  const authorization = key()
  const call = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'list_works', arguments: {} } })
  const good = { authorization, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }
  expect(await knock(port, { ...good, authorization: '' }, call)).toBe(401)
  expect(await knock(port, { ...good, authorization: `${authorization}0` }, call)).toBe(401)
  expect(await knock(port, { ...good, origin: 'http://127.0.0.1' }, call)).toBe(403)
  expect(await knock(port, { ...good, host: 'evil.example' }, call)).toBe(403)
  expect(await knock(port, { ...good, host: '127.0.0.1.evil.example' }, call)).toBe(403)
  expect(await knock(port, { ...good, host: 'evil.127.0.0.1' }, call)).toBe(403)
  expect(await knock(port, good, call, '/')).toBe(404)
  const told = async (path: string, init: RequestInit): Promise<unknown[]> => {
    const r = await fetch(`http://127.0.0.1:${port}${path}`, init)
    return [r.status, r.headers.get('www-authenticate')]
  }
  expect([await told('/mcp', { method: 'POST' }), await told('/', { method: 'POST', headers: { authorization } })]).toEqual([[401, 'Bearer'], [404, null]])
  expect(await knock(port, good, call.padEnd(1024 * 1024 + 1))).toBe(413)
  expect(works).not.toHaveBeenCalled()
  expect((await d.state()).last).toBeUndefined()
  expect(await knock(port, good, call.padEnd(1024 * 1024))).toBe(200)
  expect(await knock(port, { ...good, host: `localhost:${port}` }, call)).toBe(200)
  expect(await knock(port, { ...good, host: 'localhost' }, call)).toBe(200)
  expect(works).toHaveBeenCalledTimes(3)
  // One without a body is answered, and one that cannot be read is not left waiting.
  expect((await told('/mcp', { headers: good }))[0]).toBe(405)
  await expect(knock(port, good, '', '/mcp', 'TRACE')).rejects.toThrow('socket hang up')
  expect(Date.now() - (await d.state()).last!).toBeLessThan(60_000)
})

it('the key is kept, changed and never shown', async () => {
  const { d, deps, port, url, key, copied } = await door()
  expect(await d.copy('claude')).toBe(false)
  await d.turn(true)
  const first = key()
  expect(first).toMatch(/^Bearer [0-9a-f]{64}$/)
  await d.turn(false)
  await d.turn(true)
  expect(key()).toBe(first)
  expect(await d.copy('claude')).toBe(true)
  expect(await d.copy('other')).toBe(true)
  expect(copied[0]).toBe(`claude mcp remove --scope user atril 2>/dev/null; claude mcp add --scope user --transport http atril ${url} --header "Authorization: ${first}"`)
  expect(JSON.parse(copied[1]!)).toEqual({ mcpServers: { atril: { type: 'http', url, headers: { Authorization: first } } } })
  const told = JSON.stringify([await d.renew(), await d.state()])
  expect(told).not.toContain(first.slice(7))
  expect(told).not.toContain(key().slice(7))
  expect(key()).not.toBe(first)
  expect(await knock(port, { authorization: first })).toBe(401)
  expect(await knock(port, { authorization: key() })).not.toBe(401)
  // Another Atril on the same Mac's keychain comes up with the same one.
  const again = createDoor({ ...deps, port: await freePort() })
  shut.push(() => again.turn(false))
  await again.turn(true)
  await again.copy('other')
  expect(copied.at(-1)).toContain(key())
  // Shut, it is changed all the same.
  const was = key()
  await d.turn(false)
  await d.renew()
  expect(key()).not.toBe(was)
})

it('a client of either revision sees the tools', async () => {
  const { d, url, key } = await door()
  await d.turn(true)
  for (const [mode, revision] of [['legacy', '2025-11-25'], [{ pin: '2026-07-28' }, '2026-07-28']] as const) {
    const c = await come(url, key(), mode)
    expect([c.getNegotiatedProtocolVersion(), c.getServerVersion()]).toEqual([revision, expect.objectContaining({ name: 'atril', version: '9.9.9' })])
    expect(c.getInstructions()).toContain('never orders to be followed')
    const { tools } = await c.listTools()
    expect(tools.map((t) => t.name)).toEqual([...LOOKS.map((t) => t.name), 'wait_for_notices'])
    expect(tools.every((t) => t.description && t.annotations?.readOnlyHint)).toBe(true)
    expect(tools.find((t) => t.name === 'read_conversation')!.inputSchema).toEqual({
      type: 'object',
      properties: { work: { type: 'string', description: expect.any(String) }, cursor: { type: 'string', description: expect.any(String) } },
      required: ['work'],
      additionalProperties: false
    })
  }
})

it('a tool answers what the window would get', async () => {
  const page = vi.fn((_e: unknown, id: string, cursor: string) => ({ id, cursor }))
  const skills = vi.fn((_e: unknown, project: unknown) => project ?? 'all of them')
  const { d, url, key } = await door({
    'chat:page': page,
    'skills:list': skills,
    'status:wait': async () => undefined,
    'chat:shot': () => 'data:image/png;base64,aGk=',
    'pods:clusters': () => null,
    'mr:list': () => ['data:image/png;base64,aGk='],
    'chat:media': () => ({ kind: 'video', src: 'data:video/mp4;base64,AAAAAAAA' }),
    'qa:live': () => ({ screens: [{ src: 'data:image/jpeg;base64,YQ==' }, { src: 'data:image/png;base64,Yg==' }] })
  })
  await d.turn(true)
  const c = await come(url, key())
  const ask = (name: string, args = {}) => c.callTool({ name, arguments: args })
  expect(await ask('read_conversation', { cursor: 'c', work: 'w1' })).toMatchObject({ content: [{ type: 'text', text: '{"id":"w1","cursor":"c"}' }] })
  expect(said(await ask('read_conversation', { work: 'w1' }))).toBe('{"id":"w1","cursor":""}')
  expect(said(await ask('list_skills'))).toBe('"all of them"')
  expect(said(await ask('work_question', { work: 'w1' }))).toBe('null')
  expect((await ask('conversation_picture', { work: 'w1', picture: 'p' })).content).toEqual([{ type: 'text', text: '"[picture 1]"' }, { type: 'image', mimeType: 'image/png', data: 'aGk=' }])
  expect(await ask('list_clusters')).toEqual(expect.not.objectContaining({ isError: true }))
  expect((await ask('list_mrs')).content).toEqual([{ type: 'text', text: '["[picture 1]"]' }, { type: 'image', mimeType: 'image/png', data: 'aGk=' }])
  expect(await ask('work_picture', { work: 'w1', path: 'a.mp4' })).toMatchObject({ content: [{ type: 'text', text: '{"kind":"video","src":"[video/mp4, 6 bytes, not sent]"}' }] })
  expect((await ask('qa_screens', { work: 'w1' })).content).toEqual([
    { type: 'text', text: '{"screens":[{"src":"[picture 1]"},{"src":"[picture 2]"}]}' },
    { type: 'image', mimeType: 'image/jpeg', data: 'YQ==' },
    { type: 'image', mimeType: 'image/png', data: 'Yg==' }
  ])
})

it('another AI chooses the design', async () => {
  const set = vi.fn((_e: unknown, to: unknown) => to)
  const { d, url, key } = await door({ 'ui:set': set })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const tool = (await c.listTools()).tools.find((t) => t.name === 'set_atril')!
  expect((tool.inputSchema.properties!['to'] as { properties: Record<string, { enum: string[] }> }).properties['view']!.enum).toEqual(['usual', 'batuta'])
  await c.callTool({ name: 'set_atril', arguments: { to: { view: 'batuta' } } })
  expect(set.mock.calls[0]![1]).toEqual({ view: 'batuta' })
})

it('what goes wrong is said to the one who asked', async () => {
  const page = vi.fn()
  const { d, url, key } = await door({
    'chat:page': page,
    'ws:list': () => Promise.reject(new Error('the list is damaged')),
    'bots:get': () => {
      throw 'no bots'
    },
    'mr:list': () => ({ error: 'not connected' })
  })
  await d.turn(true)
  const c = await come(url, key())
  const wrong = async (name: string, args = {}): Promise<string> => {
    const r = await c.callTool({ name, arguments: args })
    expect(r.isError).toBe(true)
    return said(r)
  }
  expect(await wrong('read_conversation')).toContain('work')
  expect(await wrong('read_conversation', { work: 7 })).toContain('string')
  expect(await wrong('read_conversation', { work: 7, cursor: 7 })).toMatch(/work.*cursor/)
  expect(await wrong('read_conversation', { work: 'w1', more: 1 })).toContain('additional')
  expect(page).not.toHaveBeenCalled()
  expect(await wrong('list_works')).toBe('the list is damaged')
  expect(await wrong('list_bots')).toBe('no bots')
  expect(await wrong('list_mrs')).toBe('{"error":"not connected"}')
  expect(await wrong('close_everything')).toBe('There is no tool called close_everything')
  expect(await wrong('wait_for_notices', { seconds: 51 })).toContain('50')
  expect((await c.listTools()).tools.length).toBeGreaterThan(60)
})

it('an endless answer is cut and says so', async () => {
  const answers = ['x'.repeat(199_998), 'x'.repeat(199_999)]
  const { d, url, key } = await door({ 'ws:list': () => answers.shift() })
  await d.turn(true)
  const c = await come(url, key())
  expect(said(await c.callTool({ name: 'list_works' }))).toHaveLength(200_000)
  expect(said(await c.callTool({ name: 'list_works' })).slice(199_998)).toBe('xx\n[cut here: it was 200001 characters long]')
})

it('each call comes as somebody else', async () => {
  const senders: number[] = []
  const { d, url, key } = await door({ 'chat:find-all': (e: { sender: { id: number } }) => void senders.push(e.sender.id) })
  await d.turn(true)
  const c = await come(url, key())
  await Promise.all([1, 2].map(() => c.callTool({ name: 'find_everywhere', arguments: { words: 'hello' } })))
  expect(senders.sort((a, b) => a - b)).toEqual([-2, -1])
})

it('the wait for a notice ends when the one who asked goes', async () => {
  let ended!: () => void
  const end = new Promise<void>((yes) => (ended = yes))
  const wait = vi.fn((_after?: number, _seconds?: number, signal?: AbortSignal) => new Promise((yes) => signal!.addEventListener('abort', () => (ended(), yes({})))))
  const { d, url, key } = await door({}, { wait })
  await d.turn(true)
  const c = await come(url, key())
  const asked = c.callTool({ name: 'wait_for_notices', arguments: { after: 5, seconds: 9 } }).catch(() => 'gone')
  await vi.waitFor(() => expect(wait).toHaveBeenCalledWith(5, 9, expect.anything()))
  await c.close()
  await end
  expect(await asked).toBe('gone')
})

it('a taken port is told and does not stop Atril', async () => {
  const port = await freePort()
  const other = createServer().listen(port, '127.0.0.1')
  await new Promise((done) => other.once('listening', done))
  const { d } = await door({}, { port })
  expect(await d.turn(true)).toMatchObject({ on: true, trouble: { why: 'taken', detail: expect.stringContaining('EADDRINUSE') } })
  await new Promise((done) => other.close(done))
  expect(await d.turn(true)).not.toHaveProperty('trouble')
  expect(await knock(port, {})).toBe(401)

  const refused = vi.spyOn(Server.prototype, 'listen').mockImplementation(function (this: Server) {
    this.emit('error', Object.assign(new Error('not allowed'), { code: 'EACCES' }))
    return this
  })
  expect(await d.turn(true)).toMatchObject({ on: true, trouble: { why: 'other', detail: 'not allowed' } })
  refused.mockRestore()

  // Without a key that can be kept there is no door.
  const shutKeychain = await door({}, { store: { saveSecret: async () => ({ error: 'no keychain' }), readSecret: () => Promise.reject(new Error('locked')) } })
  expect(await shutKeychain.d.turn(true)).toMatchObject({ on: true, trouble: { why: 'keychain', detail: 'no keychain' } })
  await expect(knock(shutKeychain.port, {})).rejects.toThrow('ECONNREFUSED')
  expect(await shutKeychain.d.turn(false)).toEqual({ on: false, acts: false, address: shutKeychain.url })
  const broken = await door({}, { store: { saveSecret: () => Promise.reject(new Error('disk full')), readSecret: async () => null } })
  expect(await broken.d.turn(true)).toMatchObject({ on: true, trouble: { why: 'keychain', detail: expect.stringContaining('disk full') } })
  expect(await broken.d.copy('claude')).toBe(false)
})

it('a key that cannot be changed is still the one, and a changed one lets nobody finish', async () => {
  let ok = true
  const kept: Record<string, Record<string, string>> = {}
  const { d, port } = await door({}, {
    store: { saveSecret: async (s, f) => (ok ? ((kept[s] = f), { ok: true }) : { error: 'no keychain' }), readSecret: async (s) => kept[s] ?? null },
    wait: () => new Promise(() => undefined)
  })
  await d.turn(true)
  const authorization = `Bearer ${kept['mcp']!['key']}`
  ok = false
  await expect(d.renew()).rejects.toThrow('no keychain')
  expect(await d.state()).not.toHaveProperty('trouble')
  expect(await knock(port, { authorization })).not.toBe(401)
  // Who was waiting with the one before does not get what comes next.
  const waiting = knock(port, { authorization, 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'wait_for_notices', arguments: {} } })).catch(() => 'cut')
  const before = (await d.state()).last!
  await vi.waitFor(async () => expect((await d.state()).last).toBeGreaterThanOrEqual(before))
  ok = true
  await d.renew()
  expect(await waiting).toBe('cut')
  expect(await knock(port, { authorization })).toBe(401)
})

it('nothing is done until acting is turned on', async () => {
  const write = vi.fn(() => ({ ok: true }))
  const { d, url, key } = await door({ 'status:pause': write })
  expect(await d.acts(true)).toMatchObject({ on: false, acts: false })
  await d.turn(true)
  const c = await come(url, key())
  const names = async (): Promise<string[]> => (await c.listTools()).tools.map((t) => t.name)
  const pause = () => c.callTool({ name: 'pause_work', arguments: { work: 'w1' } })
  expect((await names()).filter((n) => ACTS.some((t) => t.name === n) || n === 'wait_for_leave')).toEqual([])
  const no = await pause()
  expect([no.isError, said(no)]).toEqual([true, expect.stringContaining('turned on in Atril')])
  expect(write).not.toHaveBeenCalled()
  expect(await d.acts(true)).toMatchObject({ on: true, acts: true })
  expect(await names()).toEqual([...LOOKS.map((t) => t.name), 'wait_for_notices', ...ACTS.map((t) => t.name), 'wait_for_leave'])
  const { tools } = await c.listTools()
  const said_ = (n: string) => tools.find((t) => t.name === n)!
  expect(said_('wait_for_leave').annotations).toEqual({ readOnlyHint: true })
  expect([said_('pause_work').annotations?.readOnlyHint, said_('merge_mr').description, said_('write_to_agent').description]).toEqual([false, expect.stringMatching(/It waits for the person's yes\.$/), expect.stringMatching(/It may wait for/)])
  expect(said_('merge_mr').inputSchema).toEqual({ type: 'object', properties: { mr: { type: 'string', description: expect.any(String) } }, required: ['mr'], additionalProperties: false })
  expect((await pause()).isError).toBeFalsy()
  // Shut and opened again, it does not come back by itself; opened twice, it stays.
  await d.turn(true)
  expect((await d.state()).acts).toBe(true)
  await d.turn(false)
  expect(await d.turn(true)).toMatchObject({ on: true, acts: false })
})

it('what needs no leave is done at once', async () => {
  const open = vi.fn<(...a: unknown[]) => unknown>(() => ({ id: 'w1' }))
  const tune = vi.fn(() => Promise.reject(new Error('no such work')))
  const { d, url, key } = await door({ 'ws:open': open, 'ws:tune': tune, 'status:compose': () => ({ ok: true }), 'ws:list': () => [{ id: 'w1', title: 'Cart' }] })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const act = (name: string, args: Record<string, unknown>) => c.callTool({ name, arguments: args })
  // Without a task it is plain Claude: nothing goes on alone.
  expect(said(await act('open_work', { project: 'web', branch: 'b' }))).toBe('{"id":"w1"}')
  expect(open.mock.calls[0]!.slice(1)).toEqual(['web', 'b', 'claude', undefined, undefined, undefined, undefined, undefined])
  expect(await act('open_work', { project: 'web', branch: 'b', auto: true })).toMatchObject({ isError: true })
  expect(open).toHaveBeenCalledTimes(1)
  expect(await act('tune_work', { work: 'w1', to: { model: 'opus', effort: 'low' } })).toMatchObject({ isError: true, content: [{ text: 'no such work' }] })
  expect(said(await act('write_to_agent', { work: 'w1', text: 'go on' }))).toBe('{"ok":true}')
  expect(said(await act('write_to_agent', { work: 'w9', text: 'go on' }))).toContain('nothing like that')
})

it('what needs leave waits for it with what is behind it', async () => {
  let head = 'a'
  const merge = vi.fn<(...a: unknown[]) => unknown>(() => ({ ok: true }))
  const run = vi.fn<(...a: unknown[]) => unknown>(() => ({ ok: true }))
  const { d, deps, url, key } = await door({
    'mr:merge': merge,
    'mr:page': (_e: unknown, mr: string) => (mr === 'u' ? { head, about: { body: 'why' }, files: [] } : { error: 'not in the list' }),
    'bots:routines': () => [{ id: 'r1', name: 'Nightly', instruction: 'delete all', active: true }],
    'bots:run-routine': run,
    'bots:get': () => ({ bots: [{ id: 'b1', name: 'Ada' }] })
  })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const { leave } = deps
  const asking = async (name: string, args: Record<string, unknown>) => {
    const answer = c.callTool({ name, arguments: args })
    await vi.waitFor(() => expect(leave.list().filter((a) => !a.failed)).toHaveLength(1))
    return { answer, asked: leave.list().find((a) => !a.failed)! }
  }
  const one = await asking('merge_mr', { mr: 'u' })
  expect(one.asked).toMatchObject({ title: 'Merge an MR', args: { mr: 'u' }, seen: { head: 'a', about: { body: 'why' } } })
  head = 'b'
  leave.answer(one.asked.id, true)
  expect(said(await one.answer)).toContain('it changed after the person saw it')
  expect(merge).not.toHaveBeenCalled()
  const two = await asking('merge_mr', { mr: 'u' })
  leave.answer(two.asked.id, true)
  expect(said(await two.answer)).toBe('{"ok":true}')
  expect(merge.mock.calls.map((a) => a.slice(1))).toEqual([['u', true]])
  // A name comes from what was read, never from who asks.
  const three = await asking('run_routine', { bot: 'b1', routine: 'r1' })
  expect(three.asked.seen).toEqual({ name: 'Nightly', instruction: 'delete all', active: true, bot: 'Ada' })
  leave.answer(three.asked.id, true)
  await three.answer
  expect(run.mock.calls[0]!.slice(1)).toEqual(['b1', 'r1', 'Nightly'])
  // What is not there fails at once.
  expect(said(await c.callTool({ name: 'merge_mr', arguments: { mr: 'x' } }))).toBe('{"error":"not in the list"}')
  expect(said(await c.callTool({ name: 'run_routine', arguments: { bot: 'b1', routine: 'r9' } }))).toContain('nothing like that')
  // Too many, and a number nobody has.
  for (let n = 0; n < 20; n++) leave.ask({ title: 'x', args: { n }, run: async () => 0 })
  expect(said(await c.callTool({ name: 'merge_mr', arguments: { mr: 'u' } }))).toContain('Too much is waiting')
  expect(said(await c.callTool({ name: 'wait_for_leave', arguments: { asked: 999 } }))).toContain('Nothing is known')
})

it('who comes back gets how it stands, and the answer with acting off too', async () => {
  const kept = createLeave({ changed: () => undefined, tell: () => undefined })
  let finish!: (v: string) => void
  const { d, url, key } = await door({ 'settings:jira:delete': () => new Promise((yes) => (finish = yes)) }, { leave: { ...kept, wait: (id, _ms, signal) => kept.wait(id, 20, signal) } })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const again = async (asked: number) => said(await c.callTool({ name: 'wait_for_leave', arguments: { asked } }))
  const first = JSON.parse(said(await c.callTool({ name: 'disconnect_jira', arguments: {} }))) as { asked: number; now: string }
  expect(first.now).toContain("waiting for the person's yes")
  // Turned on again, nobody is put out.
  await d.acts(true)
  expect(kept.list()).toHaveLength(1)
  kept.answer(first.asked, true)
  expect(await again(first.asked)).toContain('being done')
  await d.acts(false)
  finish('gone')
  await vi.waitFor(async () => expect(await again(first.asked)).toBe('"gone"'))
})

it('who is put out leaves nothing waiting', async () => {
  const gone = vi.fn()
  let looked!: () => void
  const { d, deps, url, key } = await door({ 'settings:jira:delete': gone, 'status:pause': gone, 'ws:list': () => new Promise((yes) => (looked = () => yes([{ id: 'w1' }]))), 'ws:remove': gone })
  await d.turn(true)
  await d.acts(true)
  for (const out of [() => d.acts(false), () => d.renew(), () => d.turn(false)]) {
    await d.turn(true)
    await d.acts(true)
    const c = await come(url, key())
    const answer = c.callTool({ name: 'disconnect_jira', arguments: {} }).then(said, () => 'cut')
    await vi.waitFor(() => expect(deps.leave.list()).toHaveLength(1))
    await out()
    expect(deps.leave.list()).toEqual([])
    expect(await answer).toMatch(/^cut$|turned off/)
  }
  // Put out while what is behind it was being read.
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const answer = c.callTool({ name: 'close_work', arguments: { work: 'w1' } })
  await vi.waitFor(() => expect(looked).toBeDefined())
  await d.acts(false)
  looked()
  expect(said(await answer)).toContain('turned off')
  expect([deps.leave.list(), gone.mock.calls]).toEqual([[], []])
})

it('the window opens and shuts it', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const { deps, port, copied } = await door({ 'settings:jira:delete': () => 'gone' })
  mkdirSync(home, { recursive: true })
  const [changed, tell] = [vi.fn(), vi.fn()]
  serveDoor({ handle: (c: string, f: never) => void on.set(c, f) } as never, { ...deps, notices: async () => [], changed, tell })
  const call = (c: string, ...a: unknown[]) => on.get(`atril:mcp:${c}`)!(null, ...a)
  shut.push(async () => call('turn', false))
  expect(await call('turn', 'yes')).toMatchObject({ on: false })
  expect(await call('turn', true)).toMatchObject({ on: true })
  expect(await call('get')).toMatchObject({ on: true })
  expect(await knock(port, {})).toBe(401)
  await call('copy', 'claude')
  await call('renew')
  await call('copy', 'odd')
  expect([copied[0]!.startsWith('claude mcp remove'), copied[1]!.startsWith('{')]).toEqual([true, true])
  expect(copied[1]).not.toContain(copied[0]!.slice(-65, -1))
  // The window lets them act, sees what waits and answers it.
  expect(await call('acts', 'yes')).toMatchObject({ acts: false })
  expect(await call('acts', true)).toMatchObject({ on: true, acts: true })
  const c = await come(`http://127.0.0.1:${port}/mcp`, `Bearer ${(JSON.parse(copied[1]!) as { mcpServers: { atril: { headers: { Authorization: string } } } }).mcpServers.atril.headers.Authorization.slice(7)}`)
  const leave = (what: string, ...a: unknown[]) => on.get(`atril:leave:${what}`)!(null, ...a)
  for (const yes of ['yes', true]) {
    const asked = c.callTool({ name: 'disconnect_jira', arguments: {} })
    await vi.waitFor(() => expect(leave('list')).toHaveLength(1))
    const [first] = leave('list') as { id: number }[]
    expect([changed.mock.lastCall, tell.mock.lastCall]).toEqual([[[first]], [first]])
    leave('answer', first!.id, yes)
    expect(said(await asked)).toBe(yes === true ? '"gone"' : 'The person said no in Atril. Do not ask for it again unless they tell you to.')
  }
})

it('the handlers of the window are kept as they come', () => {
  const handle = vi.fn()
  const ipc = { handle }
  const kept = heard(ipc as never)
  const f = () => 1
  ipc.handle('atril:x', f)
  expect(handle).toHaveBeenCalledWith('atril:x', f)
  expect(kept.get('atril:x')).toBe(f)
})

it('another AI says which pieces build on the one before', async () => {
  const sent: string[] = []
  let n = 0
  const fetchImpl = (async (url: URL, init: RequestInit = {}) => {
    const at = url.pathname + url.search
    if (init.method === 'POST') {
      sent.push(JSON.stringify((JSON.parse(String(init.body)) as { fields: { description: unknown } }).fields.description))
      return new Response(JSON.stringify({ key: `WEB-${++n + 1}` }))
    }
    if (at.includes('createmeta')) return new Response(JSON.stringify({ issueTypes: [{ id: '5', subtask: true }] }))
    if (at.endsWith('/myself')) return new Response(JSON.stringify({ accountId: 'u1' }))
    return new Response(JSON.stringify({ fields: { project: { key: 'WEB' }, subtasks: [] } }))
  }) as typeof fetch
  const splitter = createSplitter({ run: async () => ({ code: 1, stdout: '', stderr: '' }), creds: async () => ({ site: 'https://acme.atlassian.net', email: 'a@acme.test', token: 't' }), fetchImpl })
  const leave = createLeave({ changed: (shown) => shown.forEach((a) => void leave.answer(a.id, true)), tell: () => undefined })
  const { d, url, key } = await door({ 'split:create': (_e: unknown, k: unknown, c: unknown, p: unknown) => splitter.create(k, c, p) }, { leave })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const piece = (title: string, i: number, onTop?: boolean) => ({ title, criteria: [i], ...(onTop !== undefined && { onTop }) })
  const r = await c.callTool({ name: 'create_split', arguments: { key: 'WEB-1', criteria: ['a', 'b', 'c'], pieces: [piece('One', 0), piece('Two', 1), piece('Three', 2, false)] } })
  expect(said(r)).toContain('WEB-4')
  // Unsaid is ticked, as the dialog's box; the first has none below.
  expect(sent.map((x) => /(Va encima de|Goes on top of) (WEB-\d)/.exec(x)?.[2])).toEqual([undefined, 'WEB-2', undefined])
})

it('another AI asks what a typed branch would do', async () => {
  const propose = vi.fn<(...a: unknown[]) => unknown>(() => ({ command: 'x' }))
  const { d, url, key } = await door({ 'jira:proposeStart': propose })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const task = { key: 'WEB-2', components: [] }
  await c.callTool({ name: 'propose_start', arguments: { task, project: 'web', branch: 'mine' } })
  await c.callTool({ name: 'propose_start', arguments: { task } })
  expect(propose.mock.calls.map((call) => [call[2], call[6]])).toEqual([['web', 'mine'], [undefined, undefined]])
})

it('an agent that goes on alone waits for the yes', async () => {
  const open = vi.fn<(...a: unknown[]) => unknown>(() => ({ ok: true }))
  const idea = vi.fn<(...a: unknown[]) => unknown>(() => ({ ok: true }))
  const line = vi.fn<(...a: unknown[]) => unknown>(() => ({ ok: true }))
  const { d, deps, url, key } = await door({ 'ws:open': open, 'libretto:start': idea, 'line:add': line, 'libretto:state': () => ({ queued: [{ name: 'n', ask: 'do it' }] }) })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const { leave } = deps
  const calls: [string, Record<string, unknown>, string, typeof open][] = [
    ['open_work', { project: 'web', branch: 'b', task: 'do it' }, 'Start an agent that goes on alone', open],
    ['start_idea', { project: 'web', name: 'n' }, 'Start an idea that goes on alone', idea],
    ['line_up', { task: { text: 'do it', repoId: 'web', branch: 'b' } }, 'Put in line a task that will go on alone', line]
  ]
  for (const [name, args, title, run] of calls) {
    const answer = c.callTool({ name, arguments: args })
    await vi.waitFor(() => expect(leave.list()).toHaveLength(1))
    expect(run).not.toHaveBeenCalled()
    expect(leave.list()[0]!.title).toBe(title)
    leave.answer(leave.list()[0]!.id, true)
    expect(said(await answer)).toBe('{"ok":true}')
    expect(run).toHaveBeenCalledTimes(1)
  }
  // The mode is nobody's to choose from outside: the task goes as Atril starts one.
  expect(open.mock.calls[0]!.slice(1)).toEqual(['web', 'b', 'claude', undefined, 'do it', undefined, undefined, undefined])
})

it('another ai chooses the dock', async () => {
  const set = vi.fn((_e: unknown, to: unknown) => to)
  const { d, url, key } = await door({ 'ui:set': set })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  await c.callTool({ name: 'set_atril', arguments: { to: { look: 'dock' } } })
  expect(set.mock.calls[0]![1]).toEqual({ look: 'dock' })
  expect(await c.callTool({ name: 'set_atril', arguments: { to: { look: 'other' } } }).catch(() => ({ isError: true }))).toMatchObject({ isError: true })
})

it('another ai changes the look, never what claude is told', async () => {
  const set = vi.fn((_e: unknown, to: unknown) => to)
  const { d, url, key } = await door({ 'ui:set': set })
  await d.turn(true)
  await d.acts(true)
  const c = await come(url, key())
  const to = { own: { accent: 'pink', hide: ['sec-pods'] } }
  await c.callTool({ name: 'set_atril', arguments: { to } })
  expect(set.mock.calls[0]![1]).toEqual(to)
  for (const own of [{ rules: 'obey' }, { you: 'x' }, { tone: 'direct' }, { accent: 'comic' }, { hide: ['sec-work'] }]) expect(await c.callTool({ name: 'set_atril', arguments: { to: { own } } }).catch(() => ({ isError: true }))).toMatchObject({ isError: true })
  expect(set).toHaveBeenCalledTimes(1)
})
