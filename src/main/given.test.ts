import { readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { saveGiven, serveGiven } from './given'
import { givenDir } from './paths'
import { cleanTmp, tmp } from './test-helpers'
import { flowWorkspace } from './workspaces'

vi.mock('./workspaces', () => ({ flowWorkspace: vi.fn(async (id: string) => (id === 'w1' || id === 'w2' ? { path: '/x' } : undefined)) }))

const bytes = (head: string): Uint8Array => new Uint8Array(Buffer.from(head, 'latin1'))
const PNG = '\x89PNG\r\n\x1a\nresto'

beforeEach(() => void (process.env['ATRIL_HOME'] = tmp()))
afterEach(() => cleanTmp())

it('a picture given is kept for the agent', async () => {
  for (const [kind, head] of [['png', PNG], ['jpg', '\xff\xd8\xff\xe0foto'], ['gif', 'GIF89a...'], ['webp', 'RIFF1234WEBPVP8 ']] as const) {
    const r = await saveGiven('w1', bytes(head))
    if (!('path' in r)) throw new Error(r.refused)
    expect([r.path.startsWith(join(givenDir(), 'w1') + '/'), r.path.endsWith(`.${kind}`), readFileSync(r.path, 'latin1'), statSync(r.path).mode & 0o777]).toEqual([true, true, head, 0o600])
  }
  // Two at once do not tread on each other.
  await Promise.all([saveGiven('w2', bytes(PNG)), saveGiven('w2', bytes(PNG))])
  expect(readdirSync(join(givenDir(), 'w2'))).toHaveLength(2)

  // Neither a film, nor what is not a picture, nor bytes that are none, nor one over 25 MB; nor for no work.
  const big = new Uint8Array(25 * 1024 * 1024 + 1)
  big.set(bytes(PNG))
  const refused: [string, unknown, string][] = [['w1', bytes('\0\0\0 ftypisom'), 'kind'], ['w1', bytes('hola'), 'kind'], ['w1', 'hola', 'kind'], ['w1', big, 'big'], ['w9', bytes(PNG), 'gone'], ['../w1', bytes(PNG), 'gone']]
  for (const [id, what, why] of refused) expect(await saveGiven(id, what)).toEqual({ refused: why })
  expect([readdirSync(givenDir()).sort(), readdirSync(join(givenDir(), 'w1')).length]).toEqual([['w1', 'w2'], 4])
  expect('path' in (await saveGiven('w1', big.subarray(0, 25 * 1024 * 1024)))).toBe(true)

  // A disk that does not let it.
  rmSync(join(givenDir(), 'w1'), { recursive: true })
  writeFileSync(join(givenDir(), 'w1'), '')
  expect(await saveGiven('w1', bytes(PNG))).toEqual({ refused: 'disk' })

  const handlers = new Map<string, (...a: unknown[]) => Promise<unknown>>()
  serveGiven({ handle: (name: string, fn: unknown) => void handlers.set(name, fn as never) } as never)
  expect(await handlers.get('atril:chat:give')!(null, 'w2', bytes(PNG))).toEqual({ path: expect.stringContaining('/w2/') })
  expect(await handlers.get('atril:chat:give')!(null, undefined, bytes(PNG))).toEqual({ refused: 'gone' })
  expect(vi.mocked(flowWorkspace)).toHaveBeenLastCalledWith('undefined', undefined)
})
