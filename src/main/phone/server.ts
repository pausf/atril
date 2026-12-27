import { createHash, randomBytes } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http'
import { join } from 'node:path'
import { isDeepStrictEqual } from 'node:util'
import type { IpcMain, IpcMainInvokeEvent } from 'electron'
import type { PhoneDoor } from '../../preload/api'
import type { SecretStore } from '../credentials/store'
import type { heard } from '../mcp/door'
import { atrilHome } from '../paths'
import type { Network } from './network'
import { OPS, type Go } from './ops'
import { nonceOf, seal, unseal } from './seal'

/** PH1: always the same: the page kept on the phone's home screen has it written. */
const PORT = 47801
const MOST_IN = 256 * 1024
/** PH4: how far the two clocks may be. */
const APART = 60_000
const CODE_LASTS = 10 * 60_000
const LOOK_EVERY = 30_000
/** Whoever is on the same network can call: so many at once, and no more. */
const MOST_CALLS = 50

interface Phone {
  key: Buffer
  name: string
  since: number
  last?: number
}
interface Asked {
  at: number
  door: unknown
  op: unknown
  args: unknown[]
}
export interface PhoneDeps {
  handlers: ReturnType<typeof heard>
  store: Pick<SecretStore, 'saveSecret' | 'readSecret'>
  network: () => Promise<Network | null>
  /** The whole document, with its code and styles inside. */
  page: string
  icon: Buffer
  port?: number
}

const nameOf = (agent: string | undefined): string => /iPhone|iPad|Android/.exec(String(agent))?.[0] ?? 'Phone'
const askedOf = (v: unknown): Asked | undefined => {
  const { at, door, op, args } = (v ?? {}) as Partial<Asked>
  return typeof at === 'number' && Array.isArray(args) ? { at, door, op, args } : undefined
}
/** PH10: only what the page itself carries runs, and it talks to nobody else. */
export function policyOf(page: string): string {
  const of = (tag: string): string => [...page.matchAll(new RegExp(`<${tag}[^>]*>(.*?)</${tag}>`, 'gs'))].map((m) => `'sha256-${createHash('sha256').update(m[1]!).digest('base64')}'`).join(' ') || "'none'"
  return `default-src 'none'; script-src ${of('script')}; style-src ${of('style')}; connect-src 'self'; img-src 'self' data:; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`
}

export function createPhones({ handlers, store, network, page, icon, port = PORT }: PhoneDeps) {
  const file = (): string => join(atrilHome(), 'phone.json')
  const phones = new Map<string, Phone>()
  /** The nonces each one has used, and when. */
  const used = new Map<string, number>()
  let code: { id: string; key: Buffer; until: number } | undefined
  let http: Server | undefined
  let where: Network | undefined
  /** PH4: another each time it opens: what was recorded before is not for this one, whatever the clocks say. */
  let door: string | undefined
  let trouble: PhoneDoor['trouble']
  let caller = 0
  let queue: Promise<unknown> = Promise.resolve()

  const kept = async (): Promise<{ on: boolean; at?: Network }> => {
    const s = await readFile(file()).then((text) => JSON.parse(String(text)) as { on?: unknown; at?: Network } | null).catch(() => undefined)
    return { on: s?.on === true, ...(s?.at && { at: s.at }) }
  }
  const keep = async (what: { on: boolean; at?: Network }): Promise<void> => {
    await mkdir(atrilHome(), { recursive: true })
    await writeFile(`${file()}.tmp`, JSON.stringify(what))
    await rename(`${file()}.tmp`, file())
  }
  /** PH6: why the phones could not be kept, or nothing. */
  const save = async (all: Map<string, Phone>): Promise<string | undefined> => {
    const fields = Object.fromEntries([...all].map(([id, { key, name, since }]) => [id, JSON.stringify({ key: key.toString('hex'), name, since })]))
    const r = await store.saveSecret('phones', fields).catch((e: unknown) => ({ error: String(e) }))
    return 'error' in r ? r.error : undefined
  }
  const load = async (): Promise<string | undefined> => {
    let saved: Record<string, string> | null
    try {
      saved = await store.readSecret('phones')
    } catch (e) {
      return String(e)
    }
    // None yet, or a Keychain that does not open: keeping them tells which.
    if (!saved) return save(phones)
    for (const [id, text] of Object.entries(saved)) {
      const { key, name, since } = JSON.parse(text) as { key: string; name: string; since: number }
      phones.set(id, { key: Buffer.from(key, 'hex'), name, since, last: phones.get(id)?.last })
    }
  }

  const go: Go = async (channel, ...args) => handlers.get(`atril:${channel}`)!({ sender: { id: --caller } } as IpcMainInvokeEvent, ...(args as never[])) as never

  /** One change at a time: two that keep the phones would each leave out what the other did. */
  const inTurn = <R>(fn: () => Promise<R>): Promise<R> => {
    const next = queue.then(fn)
    queue = next.catch(() => undefined)
    return next
  }
  /** PH3: the code is spent before anything is waited for: two at once do not both come in. */
  const hello = async (name: string): Promise<unknown> => {
    code = undefined
    const id = randomBytes(16).toString('hex')
    const phone = { key: randomBytes(32), name, since: Date.now(), last: Date.now() }
    return inTurn(async () => {
      const error = await save(new Map([...phones, [id, phone]]))
      if (error) return { error }
      phones.set(id, phone)
      return { ok: { id, key: phone.key.toString('hex') } }
    })
  }
  const answer = async ({ op, args }: Asked): Promise<unknown> => {
    const known = OPS.get(op)
    if (!known?.takes(args)) return { error: `There is nothing called ${String(op)} for a phone` }
    try {
      return { ok: await known.run(go, ...(args as never[])) }
    } catch (e) {
      return { error: e instanceof Error ? e.message : String(e) }
    }
  }

  const listen = async (req: IncomingMessage, res: ServerResponse): Promise<void> => {
    const { method, url } = req
    if (method === 'GET' && url === '/')
      return void res
        .writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'content-security-policy': policyOf(page), 'cache-control': 'no-store', 'referrer-policy': 'no-referrer', 'x-content-type-options': 'nosniff' })
        .end(page)
    // PH34: an iPhone takes no icon written inside the page.
    if (method === 'GET' && url === '/icon.png') return void res.writeHead(200, { 'content-type': 'image/png' }).end(icon)
    if (method !== 'POST' || url !== '/ask') return void res.writeHead(404).end()
    const parts: Buffer[] = []
    let size = 0
    for await (const part of req as AsyncIterable<Buffer>) {
      size += part.length
      if (size > MOST_IN) return void res.writeHead(413, { connection: 'close' }).end()
      parts.push(part)
    }
    const body = Buffer.concat(parts)
    const now = Date.now()
    const line = body.indexOf('\n')
    const id = body.subarray(0, line).toString()
    const sealed = body.subarray(line + 1)
    const phone = phones.get(id)
    const key = phone?.key ?? (code?.id === id && now < code.until ? code.key : undefined)
    const nonce = `${id} ${nonceOf(sealed)}`
    const asked = key && !used.has(nonce) && askedOf(unseal(key, id, sealed))
    if (!asked) return void res.writeHead(401).end()
    for (const [n, at] of used) if (now - at > 2 * APART) used.delete(n)
    used.set(nonce, now)
    if (phone) phone.last = now
    const said = Math.abs(now - asked.at) > APART ? { late: now } : asked.door !== door ? { door } : phone ? await answer(asked) : asked.op === 'hello' ? await hello(nameOf(req.headers['user-agent'])) : { error: 'Say hello first' }
    res.writeHead(200, { 'content-type': 'application/octet-stream', 'cache-control': 'no-store' }).end(seal(key, `${id}\n${nonceOf(sealed)}`, said))
  }

  const shut = async (): Promise<void> => {
    const was = http
    http = where = code = undefined
    if (was) await new Promise<void>((done) => (was.close(() => done()), was.closeAllConnections()))
  }
  const open = async (at: Network): Promise<void> => {
    await shut()
    const detail = await load()
    if (detail !== undefined) return void (trouble = { why: 'keychain', detail })
    door = randomBytes(8).toString('hex')
    const server = createServer((req, res) => void listen(req, res).catch(() => res.destroy()))
    server.maxConnections = MOST_CALLS
    trouble = await new Promise((done) => {
      server.once('error', (e: NodeJS.ErrnoException) => done({ why: 'taken', detail: e.message }))
      server.listen(port, at.address, () => done(undefined))
    })
    if (trouble) return
    http = server
    where = at
  }
  /** PH2: open where it was turned on, and shut anywhere else. */
  const look = async (): Promise<void> => {
    const { on, at } = await kept()
    if (!on) return
    const here = await network()
    if (http && isDeepStrictEqual(here, where)) return
    if (here && isDeepStrictEqual(here, at)) return !trouble || trouble.why === 'moved' || trouble.why === 'no-network' ? open(here) : undefined
    await shut()
    trouble = here ? { why: 'moved', detail: here.address } : { why: 'no-network', detail: '' }
  }

  const state = async (): Promise<PhoneDoor> => {
    if (code && Date.now() >= code.until) code = undefined
    return {
      on: (await kept()).on,
      ...(trouble && { trouble }),
      phones: [...phones].map(([id, { name, since, last }]) => ({ id, name, since, last })),
      ...(code && where && { code: { url: `http://${where.address}:${port}/#c.${code.id}.${code.key.toString('hex')}`, until: code.until } })
    }
  }
  const change = (fn: () => Promise<void>): Promise<PhoneDoor> => inTurn(fn).then(state)

  return {
    state,
    start: (): Promise<PhoneDoor> => change(look),
    /** The network may be another: only what depends on it is tried again. */
    look: (): Promise<PhoneDoor> => change(look),
    turn: (on: boolean): Promise<PhoneDoor> =>
      change(async () => {
        trouble = undefined
        const at = on ? await network() : null
        await keep({ on, ...(at && { at }) })
        if (at) return open(at)
        await shut()
        if (on) trouble = { why: 'no-network', detail: '' }
      }),
    code: (): Promise<PhoneDoor> => change(async () => void (http && (code = { id: randomBytes(16).toString('hex'), key: randomBytes(32), until: Date.now() + CODE_LASTS }))),
    /** PH7: out at once, and only told as gone if it will not come back. */
    remove: (id: string): Promise<PhoneDoor> =>
      change(async () => {
        const rest = new Map([...phones].filter(([k]) => k !== id))
        const why = await save(rest)
        if (why !== undefined) throw new Error(why)
        phones.delete(id)
      })
  }
}

export function servePhones(ipc: Pick<IpcMain, 'handle'>, deps: PhoneDeps, onWake: (cb: () => void) => void): void {
  const phones = createPhones(deps)
  void phones.start()
  const look = (): void => void phones.look()
  setInterval(look, LOOK_EVERY).unref()
  onWake(look)
  ipc.handle('atril:phone:get', () => phones.state())
  ipc.handle('atril:phone:turn', (_e, on: unknown) => phones.turn(on === true))
  ipc.handle('atril:phone:code', () => phones.code())
  ipc.handle('atril:phone:remove', (_e, id: unknown) => phones.remove(String(id)))
}
