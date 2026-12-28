// @vitest-environment node
import { randomBytes } from 'node:crypto'
import { afterEach, expect, it, vi } from 'vitest'
import { nonceOf, seal, unseal } from '../../main/phone/seal'
import { ask, keyIn } from './ask'

const id = 'ab'.repeat(16)
const key = randomBytes(32)
const own = keyIn(`#${id}.${key.toString('hex')}`)!
afterEach(() => vi.unstubAllGlobals())

/** A Mac that answers with what `answer` makes of what came. */
function mac(answer: (sent: Buffer, asked: unknown) => { status?: number; body?: Uint8Array }) {
  const fetch = vi.fn(async (_url: string, { body }: { body: Blob; signal: AbortSignal }) => {
    const [head, ...rest] = [Buffer.from(await body.arrayBuffer())].flatMap((b) => [b.subarray(0, id.length + 1), b.subarray(id.length + 1)])
    expect(head!.toString()).toBe(`${id}\n`)
    const { status = 200, body: said } = answer(rest[0]!, unseal(key, id, rest[0]!))
    return new Response(said && new Uint8Array(said), { status })
  })
  vi.stubGlobal('fetch', fetch)
  return fetch
}

it('the address carries a key or a code, and nothing else is one', () => {
  expect(own).toEqual({ id, key: new Uint8Array(key), code: false })
  expect(keyIn(`#c.${id}.${key.toString('hex')}`)?.code).toBe(true)
  for (const no of ['', '#', `#${id}`, `#${id}.zz`, `#${id}.${key.toString('hex')}0`, `x#${id}.${key.toString('hex')}`, `#d.${id}.${key.toString('hex')}`]) expect(keyIn(no), no).toBeNull()
})

it('only the answer to this question is believed', async () => {
  const about = (sent: Buffer) => `${id}\n${nonceOf(sent)}`
  const fetch = mac((sent, asked) => ({ body: seal(key, about(sent), { ok: asked }) }))
  const before = Date.now()
  const r = (await ask(own, 'now', ['a'])) as { ok: { at: number } }
  expect(r).toEqual({ ok: { at: expect.any(Number), door: '', op: 'now', args: ['a'] } })
  expect(r.ok.at - before).toBeLessThan(5000)
  expect(fetch.mock.lastCall![0]).toBe('/ask')
  expect(fetch.mock.lastCall![1]).toMatchObject({ method: 'POST' })
  expect(await ask(own, 'now')).toMatchObject({ ok: { args: [] } })

  // In the clear, with another key, or the answer to another request: as if nobody had answered.
  mac(() => ({ body: Buffer.from('{"ok":"believe me"}') }))
  expect(await ask(own, 'now')).toEqual({ silent: true })
  mac((sent) => ({ body: seal(randomBytes(32), about(sent), { ok: 1 }) }))
  expect(await ask(own, 'now')).toEqual({ silent: true })
  mac(() => ({ body: seal(key, `${id}\n${'0'.repeat(24)}`, { ok: 1 }) }))
  expect(await ask(own, 'now')).toEqual({ silent: true })
  mac(() => ({ status: 500 }))
  expect(await ask(own, 'now')).toEqual({ silent: true })
  mac(() => ({ status: 401 }))
  expect(await ask(own, 'now')).toEqual({ out: true })
  vi.stubGlobal('fetch', vi.fn(async () => Promise.reject(new TypeError('no network'))))
  expect(await ask(own, 'now')).toEqual({ silent: true })
})

it('when the Mac opened again it is asked once more', async () => {
  const about = (sent: Buffer) => `${id}\n${nonceOf(sent)}`
  let open = 'd1'
  const fetch = mac((sent, asked) => ({ body: seal(key, about(sent), (asked as { door: string }).door === open ? { ok: 'done' } : { door: open }) }))
  expect(await ask(own, 'now')).toEqual({ ok: 'done' })
  expect(fetch).toHaveBeenCalledTimes(2)
  // Known by now, until it opens again.
  expect(await ask(own, 'now')).toEqual({ ok: 'done' })
  expect(fetch).toHaveBeenCalledTimes(3)
  open = 'd2'
  expect(await ask(own, 'now')).toEqual({ ok: 'done' })
  expect(fetch).toHaveBeenCalledTimes(5)
  // One that never has enough is not asked for ever.
  const never = mac((sent) => ({ body: seal(key, about(sent), { door: 'other' }) }))
  expect(await ask(own, 'now')).toEqual({ silent: true })
  expect(never).toHaveBeenCalledTimes(2)
})
