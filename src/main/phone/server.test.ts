import { randomBytes } from 'node:crypto'
import { readFile, writeFile } from 'node:fs/promises'
import { createServer } from 'node:http'
import type { AddressInfo } from 'node:net'
import { join } from 'node:path'
import { gcm } from '@noble/ciphers/aes.js'
import { managedNonce } from '@noble/ciphers/utils.js'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cleanTmp, tmp } from '../test-helpers'
import { network, type Network } from './network'
import { nonceOf, seal, unseal } from './seal'
import { createPhones, policyOf, servePhones, type PhoneDeps } from './server'

const HOME: Network = { address: '127.0.0.1', router: 'aa:bb' }
const PAGE = '<html><head><style>b{}</style></head><body><script type="module">go()</script></body></html>'
const shut: (() => Promise<unknown>)[] = []
beforeEach(() => void (process.env['ATRIL_HOME'] = tmp()))
afterEach(async () => {
  vi.useRealTimers()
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
const WORK = { id: 'w1', repoId: 'shop-web', branch: 'fix/cart', path: '/Users/me/shop', session: 'tm-1', paneId: '%1', alive: true, createdAt: 5, jiraComments: { a: '1' } }
const HANDLERS: Record<string, (...a: never[]) => unknown> = { 'ws:list': async () => [WORK], 'status:list': () => ({ w1: 'working' }), 'status:wait': async () => null, 'activity:latest': () => ({}), 'ui:get': () => ({ lang: 'es' }) }

async function door(over: Partial<PhoneDeps> = {}) {
  const kept: Record<string, Record<string, string>> = {}
  const at: { now: Network | null } = { now: HOME }
  const port = over.port ?? (await freePort())
  const deps: PhoneDeps = {
    handlers: new Map(Object.entries(HANDLERS).map(([k, f]) => [`atril:${k}`, f as never])),
    store: { saveSecret: async (s, f) => ((kept[s] = f), { ok: true }), readSecret: async (s) => kept[s] ?? null },
    network: async () => at.now,
    page: PAGE,
    icon: Buffer.from('an icon'),
    ...over,
    port
  }
  const make = () => {
    const p = createPhones(deps)
    shut.push(() => p.turn(false))
    return p
  }
  return { p: make(), make, deps, port, kept, at, url: `http://127.0.0.1:${port}` }
}
interface Who {
  id: string
  key: Buffer
}
const post = (url: string, body: Buffer | string, agent = 'iPhone'): Promise<Response> => fetch(`${url}/ask`, { method: 'POST', body: new Uint8Array(Buffer.from(body)), headers: { 'user-agent': `Mozilla (${agent}; x)` } })
/** That of the Mac when it was last asked, as the page keeps it. */
let known = ''
const sealed = ({ id, key }: Who, op: unknown, args: unknown = [], at = Date.now()): Buffer => Buffer.concat([Buffer.from(`${id}\n`), seal(key, id, { at, door: known, op, args })])
const read = async ({ id, key }: Who, sent: Buffer, r: Response): Promise<unknown> => unseal(key, `${id}\n${nonceOf(sent.subarray(id.length + 1))}`, Buffer.from(await r.arrayBuffer()))
const ask = async (url: string, who: Who, op: unknown, args?: unknown, agent?: string): Promise<unknown> => {
  const sent = sealed(who, op, args)
  const r = (await read(who, sent, await post(url, sent, agent))) as { door?: string }
  if (!r.door) return r
  known = r.door
  return ask(url, who, op, args, agent)
}
const codeOf = (url = ''): Who => {
  const [, id, key] = /#c\.(\w{32})\.(\w{64})$/.exec(url)!
  return { id: id!, key: Buffer.from(key!, 'hex') }
}
const pair = async ({ p, url }: Awaited<ReturnType<typeof door>>, agent?: string): Promise<Who> => {
  const { ok } = (await ask(url, codeOf((await p.code()).code?.url), 'hello', [], agent)) as { ok: { id: string; key: string } }
  return { id: ok.id, key: Buffer.from(ok.key, 'hex') }
}

it('it opens where the person said and nowhere else', async () => {
  const d = await door()
  expect(await d.p.start()).toEqual({ on: false, phones: [] })
  await expect(fetch(d.url)).rejects.toThrow()
  expect(await d.p.code()).toEqual({ on: false, phones: [] })
  expect(await d.p.turn(true)).toEqual({ on: true, phones: [] })
  expect((await fetch(d.url)).status).toBe(200)
  // Of this Mac's addresses, only that one.
  await expect(fetch(`http://[::1]:${d.port}`)).rejects.toThrow()

  // Shut, and as it was left when Atril starts.
  const again = d.make()
  const file = join(process.env['ATRIL_HOME']!, 'phone.json')
  const on = await readFile(file)
  expect(await d.p.turn(false)).toEqual({ on: false, phones: [] })
  await expect(fetch(d.url)).rejects.toThrow()
  await again.start()
  await expect(fetch(d.url)).rejects.toThrow()
  await writeFile(file, on)
  expect(await again.start()).toEqual({ on: true, phones: [] })
  expect((await fetch(d.url)).status).toBe(200)
  await again.turn(false)
  await d.p.turn(true)
  await d.p.turn(true)
  expect((await fetch(d.url)).status).toBe(200)
})

it('the network is the first of the Mac, with its router', async () => {
  const v4 = (address: string, internal = false) => ({ family: 'IPv4', address, internal }) as never
  const run = vi.fn(async (cmd: string, args: string[]) => ({ code: 0, stderr: '', stdout: cmd === 'route' ? `   gateway: 10.0.0.1\n interface: ${args[3]}\n` : args[1] === '10.0.0.1' ? '? (10.0.0.1) at a:bb:c on en1 ifscope [ethernet]\n' : '' }))
  const all = { lo0: [v4('127.0.0.1', true)], utun3: [v4('10.8.0.2')], en0: [v4('83.1.2.3'), { family: 'IPv6', address: 'fe80::1', internal: false } as never], en1: [v4('10.0.0.7')] }
  expect(await network(run as never, all)).toEqual({ address: '10.0.0.7', router: 'a:bb:c' })
  expect(run.mock.calls).toEqual([['route', ['-n', 'get', '-ifscope', 'en1', 'default']], ['arp', ['-n', '10.0.0.1']]])
  for (const [address, is] of [['172.16.0.2', true], ['172.31.0.2', true], ['172.32.0.2', false], ['172.15.0.2', false], ['192.168.1.2', true], ['192.169.1.2', false], ['110.0.0.1', false]] as const)
    expect((await network(run as never, { en0: [v4(address)] }))?.address, address).toBe(is ? address : undefined)
  expect(await network((async () => ({ code: 1, stdout: '', stderr: 'not in table' })) as never, all)).toBeNull()
  expect(await network(run as never, { en5: undefined })).toBeNull()
  // The router has not been seen yet.
  run.mockImplementation(async (cmd) => ({ code: 0, stderr: '', stdout: cmd === 'route' ? 'gateway: 10.0.0.2\n' : '' }))
  expect(await network(run as never, all)).toBeNull()
})

it('why it does not open is told', async () => {
  const d = await door()
  const other = createServer().listen(d.port, '127.0.0.1')
  await new Promise((done) => other.once('listening', done))
  expect(await d.p.turn(true)).toEqual({ on: true, phones: [], trouble: { why: 'taken', detail: expect.stringContaining('EADDRINUSE') } })
  expect(await d.p.code()).not.toHaveProperty('code')
  // By itself it is not tried again, as what holds it does not go with the network.
  await new Promise((done) => other.close(done))
  expect((await d.p.look()).trouble?.why).toBe('taken')
  expect(await d.p.turn(true)).toEqual({ on: true, phones: [] })

  d.at.now = null
  expect(await d.p.turn(true)).toEqual({ on: true, phones: [], trouble: { why: 'no-network', detail: '' } })
  await expect(fetch(d.url)).rejects.toThrow()

  const no = await door({ store: { saveSecret: async () => ({ error: 'no Keychain' }), readSecret: async () => null } })
  expect(await no.p.turn(true)).toEqual({ on: true, phones: [], trouble: { why: 'keychain', detail: 'no Keychain' } })
  await expect(fetch(no.url)).rejects.toThrow()
  const locked = await door({ store: { saveSecret: async () => ({ ok: true }), readSecret: async () => Promise.reject(new Error('locked')) } })
  expect((await locked.p.turn(true)).trouble).toEqual({ why: 'keychain', detail: 'Error: locked' })
})

it('in another network it closes, and opens when back', async () => {
  const d = await door()
  await d.p.turn(true)
  const phone = await pair(d)
  await d.p.look()
  // In the same one nothing moves: it is the same door.
  const same = sealed(phone, 'now')
  expect(await read(phone, same, await post(d.url, same))).toHaveProperty('ok')
  // The same address of another router is another network.
  d.at.now = { ...HOME, router: 'cc:dd' }
  expect((await d.p.look()).trouble).toEqual({ why: 'moved', detail: '127.0.0.1' })
  await expect(fetch(d.url)).rejects.toThrow()
  d.at.now = HOME
  expect((await d.p.look()).trouble).toBeUndefined()
  d.at.now = null
  expect((await d.p.look()).trouble).toEqual({ why: 'no-network', detail: '' })
  d.at.now = HOME
  expect((await d.p.look()).trouble).toBeUndefined()
  expect(await ask(d.url, phone, 'now')).toHaveProperty('ok')

  // Atril starts somewhere else: shut until the person opens it there.
  await d.p.turn(true)
  const next = d.make()
  d.at.now = { ...HOME, router: 'cc:dd' }
  expect((await next.start()).trouble?.why).toBe('moved')
  await d.p.look()
  await expect(fetch(d.url)).rejects.toThrow()
  expect((await next.turn(true)).trouble).toBeUndefined()
  expect((await fetch(d.url)).status).toBe(200)
})

it('a code pairs one phone, once', async () => {
  const d = await door()
  await d.p.turn(true)
  const old = codeOf((await d.p.code()).code?.url)
  const { code } = await d.p.code()
  expect(code?.url).toMatch(new RegExp(`^http://127\\.0\\.0\\.1:${d.port}/#c\\.`))
  expect(code!.until - Date.now()).toBeGreaterThan(9.9 * 60_000)
  // The one before is no longer good.
  expect((await post(d.url, sealed(old, 'hello'))).status).toBe(401)
  const who = codeOf(code?.url)
  expect(await ask(d.url, who, 'now')).toEqual({ error: 'Say hello first' })
  const { ok } = (await ask(d.url, who, 'hello')) as { ok: { id: string; key: string } }
  expect(ok.id).toMatch(/^\w{32}$/)
  expect(ok.key).toMatch(/^\w{64}$/)
  expect(ok.key).not.toBe(who.key.toString('hex'))
  const { phones, code: left } = await d.p.state()
  expect(left).toBeUndefined()
  expect(phones).toEqual([{ id: ok.id, name: 'iPhone', since: expect.any(Number), last: expect.any(Number) }])
  expect((await post(d.url, sealed(who, 'hello'))).status).toBe(401)
  for (const [agent, name] of [['iPad', 'iPad'], ['Linux; Android 16', 'Android'], ['X11', 'Phone']]) {
    const { id } = await pair(d, agent)
    expect((await d.p.state()).phones.find((p) => p.id === id)?.name).toBe(name)
  }

  // Ten minutes, and it is gone.
  const { code: last } = await d.p.code()
  const late = codeOf(last!.url)
  vi.useFakeTimers({ toFake: ['Date'], now: last!.until })
  expect((await post(d.url, sealed(late, 'hello'))).status).toBe(401)
  expect((await d.p.state()).code).toBeUndefined()
})

it('a code is not spent on a phone that could not be kept', async () => {
  let full = false
  const kept: Record<string, Record<string, string>> = {}
  const d = await door({ store: { readSecret: async (s) => kept[s] ?? null, saveSecret: async (s, f) => (full ? Promise.reject(new Error('disk full')) : ((kept[s] = f), { ok: true })) } })
  await d.p.turn(true)
  const phone = await pair(d)
  full = true
  expect(await ask(d.url, codeOf((await d.p.code()).code?.url), 'hello')).toEqual({ error: 'Error: disk full' })
  expect((await d.p.state()).phones).toHaveLength(1)
  await expect(d.p.remove(phone.id)).rejects.toThrow('disk full')
  expect((await d.p.state()).phones).toHaveLength(1)
})

it('what is forged, old, repeated or too big runs nothing', async () => {
  const ran = vi.fn(async () => [])
  const d = await door()
  d.deps.handlers.set('atril:ws:list', ran as never)
  await d.p.turn(true)
  const me = await pair(d)
  const status = async (body: Buffer | string): Promise<number> => (await post(d.url, body)).status
  expect(await status(sealed({ id: 'a'.repeat(32), key: me.key }, 'now'))).toBe(401)
  expect(await status(sealed({ id: me.id, key: randomBytes(32) }, 'now'))).toBe(401)
  // Sealed about another phone, cut short, of another shape, or nothing at all.
  expect(await status(Buffer.concat([Buffer.from(`${me.id}\n`), seal(me.key, 'other', { at: Date.now(), op: 'now', args: [] })]))).toBe(401)
  expect(await status(sealed(me, 'now').subarray(0, 40))).toBe(401)
  expect(await status(Buffer.concat([Buffer.from(`${me.id}\n`), seal(me.key, me.id, null)]))).toBe(401)
  expect(await status(sealed(me, 'now', 'args'))).toBe(401)
  expect(await status(sealed(me, 'now', [], 'soon' as never))).toBe(401)
  expect(await status('')).toBe(401)
  expect(ran).not.toHaveBeenCalled()

  const once = sealed(me, 'now')
  expect(await status(once)).toBe(200)
  expect(await status(once)).toBe(401)
  expect(ran).toHaveBeenCalledTimes(1)

  for (const at of [Date.now() - 61_000, Date.now() + 65_000]) {
    const sent = sealed(me, 'now', [], at)
    expect(await read(me, sent, await post(d.url, sent))).toEqual({ late: expect.any(Number) })
  }
  expect(ran).toHaveBeenCalledTimes(1)
  expect(await status(Buffer.alloc(256 * 1024))).toBe(401)
  const big = await post(d.url, Buffer.alloc(256 * 1024 + 1))
  expect([big.status, big.headers.get('connection')]).toEqual([413, 'close'])
  expect((await fetch(`${d.url}/other`)).status).toBe(404)
  expect((await fetch(`${d.url}/ask`)).status).toBe(404)
  expect((await fetch(d.url, { method: 'POST' })).status).toBe(404)
  expect(ran).toHaveBeenCalledTimes(1)
})

it('what was used is remembered for as long as it could be of use', async () => {
  const d = await door()
  await d.p.turn(true)
  const me = await pair(d)
  const T = Date.now()
  vi.useFakeTimers({ toFake: ['Date'], now: T })
  // By a clock a minute ahead, it is good for two.
  const first = sealed(me, 'now', [], T + 60_000)
  const say = async (sent: Buffer): Promise<unknown> => {
    const r = await post(d.url, sent)
    if (r.status !== 200) return r.status
    expect([r.headers.get('content-type'), r.headers.get('cache-control')]).toEqual(['application/octet-stream', 'no-store'])
    return read(me, sent, r)
  }
  expect(await say(first)).toHaveProperty('ok')
  for (const at of [T, T + 120_000]) {
    vi.setSystemTime(at)
    expect(await say(sealed(me, 'now'))).toHaveProperty('ok')
    expect(await say(first)).toBe(401)
  }
  vi.setSystemTime(T + 120_001)
  expect(await say(sealed(me, 'now'))).toHaveProperty('ok')
  expect(await say(first)).toHaveProperty('late')
})

it('what was recorded before it opened again runs nothing', async () => {
  const d = await door()
  await d.p.turn(true)
  const me = await pair(d)
  const sent = sealed(me, 'now')
  expect((await post(d.url, sent)).status).toBe(200)
  await d.p.turn(false)
  const next = d.make()
  await next.turn(true)
  // A phone whose clock is ahead: by its time, this was sealed after it opened.
  const ahead = sealed(me, 'now', [], Date.now() + 30_000)
  const ran = vi.fn(async () => [])
  d.deps.handlers.set('atril:ws:list', ran as never)
  for (const old of [sent, ahead]) expect(await read(me, old, await post(d.url, old))).toEqual({ door: expect.stringMatching(/^\w{16}$/) })
  expect(ran).not.toHaveBeenCalled()
  expect(await ask(d.url, me, 'now')).toHaveProperty('ok')
})

it('only what is on the list is run', async () => {
  const d = await door()
  await d.p.turn(true)
  const me = await pair(d)
  expect(await ask(d.url, me, 'ws:remove', ['w1'])).toEqual({ error: 'There is nothing called ws:remove for a phone' })
  expect(await ask(d.url, me, 'now', ['more'])).toHaveProperty('error')
  expect(await ask(d.url, me, 'hello')).toHaveProperty('error')
  d.deps.handlers.set('atril:ws:list', (() => Promise.reject(new Error('it broke'))) as never)
  expect(await ask(d.url, me, 'now')).toEqual({ error: 'it broke' })
  d.deps.handlers.set('atril:ws:list', (() => Promise.reject('no reason')) as never)
  expect(await ask(d.url, me, 'now')).toEqual({ error: 'no reason' })
})

it('a key is never told twice', async () => {
  const d = await door()
  await d.p.turn(true)
  const me = await pair(d)
  expect(JSON.stringify(await d.p.state())).not.toContain(me.key.toString('hex'))
  expect(JSON.stringify(await ask(d.url, me, 'now'))).not.toContain(me.key.toString('hex'))
  expect(Object.keys(d.kept)).toEqual(['phones'])
  // Turned on again, when each was last here is still known.
  expect((await d.p.turn(true)).phones[0]?.last).toBeGreaterThan(0)
  // Those that were there come in after a restart, without having to pair again.
  await d.p.turn(false)
  const next = d.make()
  expect((await next.turn(true)).phones).toEqual([{ id: me.id, name: 'iPhone', since: expect.any(Number) }])
  expect(await ask(d.url, me, 'now')).toHaveProperty('ok')
  expect((await next.state()).phones[0]?.last).toBeGreaterThan(Date.now() - 5000)
})

it('a removed phone is out at once', async () => {
  const d = await door()
  await d.p.turn(true)
  const [me, other] = [await pair(d), await pair(d)]
  expect((await d.p.remove(me.id)).phones.map((p) => p.id)).toEqual([other.id])
  expect((await post(d.url, sealed(me, 'now'))).status).toBe(401)
  expect(await ask(d.url, other, 'now')).toHaveProperty('ok')
  await d.p.turn(false)
  await d.make().turn(true)
  expect((await post(d.url, sealed(me, 'now'))).status).toBe(401)
  expect(await ask(d.url, other, 'now')).toHaveProperty('ok')
})

it('one that comes in while another is removed does not bring it back', async () => {
  const kept: Record<string, Record<string, string>> = {}
  let free: (() => void) | undefined
  let slow = false
  const saveSecret = async (s: string, f: Record<string, string>) => {
    if (slow) {
      slow = false
      await new Promise<void>((done) => (free = done))
    }
    kept[s] = f
    return { ok: true as const }
  }
  const d = await door({ store: { readSecret: async (s) => kept[s] ?? null, saveSecret } })
  await d.p.turn(true)
  const me = await pair(d)
  const code = codeOf((await d.p.code()).code?.url)
  slow = true
  const out = d.p.remove(me.id)
  await vi.waitFor(() => expect(free).toBeDefined())
  const came = ask(d.url, code, 'hello') as Promise<{ ok: { id: string } }>
  // Its code is spent as soon as it is heard, before anything is kept.
  await vi.waitFor(async () => expect((await d.p.state()).code).toBeUndefined())
  free!()
  await out
  const { ok } = await came
  expect(Object.keys(kept['phones']!)).toEqual([ok.id])
  expect((await d.p.state()).phones.map((p) => p.id)).toEqual([ok.id])
})

it('the icon is served beside the page', async () => {
  const d = await door()
  await d.p.turn(true)
  const r = await fetch(`${d.url}/icon.png`)
  expect([r.status, r.headers.get('content-type'), await r.text()]).toEqual([200, 'image/png', 'an icon'])
  expect((await fetch(`${d.url}/icon.png`, { method: 'POST' })).status).toBe(404)
  expect((await fetch(`${d.url}/other.png`)).status).toBe(404)
  // The page names it, and gives the bar of the phone its own colour.
  const [html, css] = await Promise.all(['index.html', 'page.css'].map((f) => readFile(`src/renderer/phone/${f}`, 'utf8')))
  const grounds = [...css!.matchAll(/--bg: (#\w+)/g)].map((m) => m[1])
  expect([...html!.matchAll(/theme-color" content="(#\w+)"/g)].map((m) => m[1])).toEqual(grounds)
  expect(grounds).toHaveLength(2)
  expect(await readFile('electron.vite.config.ts', 'utf8')).toContain('<link rel="apple-touch-icon" href="/icon.png">')
})

it('the page only runs its own code', async () => {
  const d = await door()
  await d.p.turn(true)
  const r = await fetch(d.url)
  expect(await r.text()).toBe(PAGE)
  expect(r.headers.get('content-type')).toBe('text/html; charset=utf-8')
  expect(r.headers.get('cache-control')).toBe('no-store')
  expect(r.headers.get('referrer-policy')).toBe('no-referrer')
  expect(r.headers.get('x-content-type-options')).toBe('nosniff')
  expect(r.headers.get('content-security-policy')).toBe(
    "default-src 'none'; script-src 'sha256-5KYv+PUboo5h+0+YAtGRPbwv5d/QxzHslP4YGnUaxRw='; style-src 'sha256-7yqHVAesot11p6HczDsgKRipvI5UPgs97z80zNXlans='; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'"
  )
  expect(policyOf('<style>a</style><style>b</style>')).toMatch(/style-src 'sha256-[^' ]+' 'sha256-[^' ]+';/)
  expect(policyOf('<p>')).toContain("script-src 'none'; style-src 'none'")
})

it("the page's envelope and the Mac's are the same", () => {
  const key = randomBytes(32)
  const about = new TextEncoder().encode('id')
  const theirs = managedNonce(gcm)(key, about)
  expect(unseal(key, 'id', Buffer.from(theirs.encrypt(new TextEncoder().encode('{"a":1}'))))).toEqual({ a: 1 })
  expect(new TextDecoder().decode(theirs.decrypt(new Uint8Array(seal(key, 'id', { b: 2 }))))).toBe('{"b":2}')
})

it('the window asks for it by its own channels', async () => {
  const d = await door()
  const said = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>()
  const wake: (() => void)[] = []
  vi.useFakeTimers({ toFake: ['setInterval'] })
  servePhones({ handle: (c, f) => void said.set(c, f as never) }, d.deps, (cb) => void wake.push(cb))
  const say = (c: string, ...a: unknown[]): Promise<{ on: boolean; phones: { id: string }[]; code?: { url: string } }> => said.get(`atril:phone:${c}`)!({}, ...a) as never
  shut.push(() => say('turn', false))
  expect((await say('turn', 'yes')).on).toBe(false)
  expect((await say('turn', true)).on).toBe(true)
  const { ok } = (await ask(d.url, codeOf((await say('code')).code?.url), 'hello')) as { ok: { id: string } }
  expect((await say('get')).phones).toHaveLength(1)
  expect((await say('remove', ok.id)).phones).toEqual([])
  d.at.now = null
  wake[0]!()
  await vi.waitFor(() => expect(fetch(d.url)).rejects.toThrow())
  // And by itself every so often.
  d.at.now = HOME
  vi.advanceTimersByTime(60_000)
  await vi.waitFor(async () => expect((await fetch(d.url)).status).toBe(200))
})
