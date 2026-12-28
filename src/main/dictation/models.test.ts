import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, truncateSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { DictationId, DictationState } from '../../preload/api'
import { turn, until } from '../../../test/wait'
import { cleanTmp, tmp } from '../test-helpers'
import { patchUi, readUi } from '../ui'
import { createModels, MODELS, type Known } from './models'

const BYTES = Buffer.from('a model of two pieces')
const sha = (b: Buffer): string => createHash('sha256').update(b).digest('hex')
/** The real three, with what they hold and weigh changed for a few bytes. */
const small = (): Known[] => MODELS.map((m) => ({ ...m, size: BYTES.length, sha: sha(BYTES) }))

let told: DictationState[]
beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  told = []
})
afterEach(cleanTmp)

const dir = (): string => join(process.env['ATRIL_HOME']!, 'models')
const inDir = (): string[] => (existsSync(dir()) ? readdirSync(dir()) : [])
const put = (id: DictationId, bytes = BYTES): void => {
  mkdirSync(dir(), { recursive: true })
  writeFileSync(join(dir(), MODELS.find((m) => m.id === id)!.file), bytes)
}

/** An answer given piece by piece, as the test says. */
function served() {
  let to!: ReadableStreamDefaultController<Uint8Array>
  const body = new ReadableStream<Uint8Array>({ start: (c) => void (to = c) })
  const fetch = vi.fn(async (_url: string, { signal }: { signal: AbortSignal }) => {
    signal.addEventListener('abort', () => to.error(signal.reason))
    return new Response(body)
  })
  return { fetch, give: (b: Buffer) => to.enqueue(new Uint8Array(b)), end: () => to.close(), cut: () => to.error(new Error('the line fell')) }
}
const whole = (bytes = BYTES) => vi.fn(async () => new Response(new Uint8Array(bytes)))

const make = (over: Partial<Parameters<typeof createModels>[0]> = {}) => {
  const mine = told // what an earlier test says late does not land in the next one's
  return createModels({ fetch: whole() as never, prepare: async () => undefined, using: () => null, changed: (s) => void mine.push(s), known: small(), ...over })
}
const stateOf = (s: DictationState, id: DictationId) => s.models.find((m) => m.id === id)!

it('each model says what it is and whether it is here', async () => {
  const real = createModels({ fetch: whole() as never, prepare: async () => undefined, using: () => null, changed: () => undefined })
  const { models, chosen } = await real.state()
  expect(models.map((m) => [m.id, m.name, m.size, m.state])).toEqual([
    ['parakeet', 'Parakeet v3', 739_508_576, 'missing'],
    ['whisper-small', 'Whisper small', 269_751_136, 'missing'],
    ['whisper-turbo', 'Whisper turbo', 886_381_728, 'missing']
  ])
  expect(models.map((m) => m.good)).toEqual(['La más rápida, y entiende 25 idiomas', 'La más ligera, y se equivoca más', 'La que menos se equivoca, y tarda más'])
  expect([models.map((m) => m.by), chosen]).toEqual([['NVIDIA · CC BY 4.0', undefined, undefined], null])
  // Fixed addresses: an https one, at a revision, with the hash it must have.
  for (const m of MODELS) expect([m.url, m.sha]).toEqual([expect.stringMatching(/^https:\/\/huggingface\.co\/handy-computer\/[\w.-]+\/resolve\/[0-9a-f]{40}\/[\w.-]+\.gguf$/), expect.stringMatching(/^[0-9a-f]{64}$/)])

  put('parakeet')
  put('whisper-small', BYTES.subarray(1))
  const m = make()
  await patchUi({ dictation: 'parakeet' })
  const now = await m.state()
  expect([now.models.map((x) => x.state), now.chosen]).toEqual([['here', 'missing', 'missing'], 'parakeet'])
  // The chosen one, taken away or cut by hand, is chosen no more.
  truncateSync(join(dir(), MODELS[0]!.file), 3)
  expect([(await m.state()).chosen, await m.chosen()]).toEqual([null, null])
})

it('a model is kept whole and checked, or not at all', async () => {
  const s = served()
  const prepared: string[] = []
  let ready!: () => void
  const m = make({ fetch: s.fetch as never, prepare: (file) => (prepared.push(file), new Promise((r) => void (ready = r))) })
  expect(stateOf(await m.download('parakeet', false), 'parakeet')).toMatchObject({ state: 'coming', have: 0 })
  expect(s.fetch.mock.calls[0]![0]).toBe(MODELS[0]!.url)
  s.give(BYTES.subarray(0, 7))
  await until(async () => stateOf(await m.state(), 'parakeet').have, (n) => n === 7)
  expect(inDir()).toEqual([`${MODELS[0]!.file}.part`])
  // One at a time.
  expect(await m.download('whisper-small', true)).toMatchObject({ refused: 'busy' })
  expect(await m.remove('parakeet')).toMatchObject({ refused: 'busy' })
  expect(s.fetch).toHaveBeenCalledTimes(1)
  s.give(BYTES.subarray(7))
  s.end()
  await until(async () => stateOf(await m.state(), 'parakeet').state, (x) => x === 'preparing')
  expect([prepared, inDir(), readFileSync(join(dir(), MODELS[0]!.file)).equals(BYTES), (await m.state()).chosen]).toEqual([[join(dir(), MODELS[0]!.file)], [MODELS[0]!.file], true, null])
  // What is being prepared is here already: there is nothing to cancel.
  expect(stateOf(await m.cancel(), 'parakeet').state).toBe('preparing')
  ready()
  await until(() => told.at(-1), (x) => x?.chosen === 'parakeet')
  // Told in order, and the last is how it ends.
  expect([...new Set(told.map((x) => stateOf(x, 'parakeet').state))]).toEqual(['coming', 'preparing', 'here'])

  // Another does not take its place unless it was asked for to be used; and one that cannot be prepared is here.
  const more = make({ prepare: async () => Promise.reject(new Error('no memory')) })
  await more.download('whisper-small', false)
  await until(async () => stateOf(await more.state(), 'whisper-small').state, (x) => x === 'here')
  expect((await more.state()).chosen).toBe('parakeet')
  await more.download('whisper-turbo', true)
  await until(async () => (await more.state()).chosen, (x) => x === 'whisper-turbo')
  // One that is here is not brought again.
  const none = vi.fn()
  await make({ fetch: none as never }).download('whisper-small', true)
  await until(async () => (await readUi()).dictation, (x) => x === 'whisper-small')
  expect(none).not.toHaveBeenCalled()
})

it('a model that does not come says why and leaves nothing', async () => {
  const why = async (m: ReturnType<typeof make>) => (await until(async () => stateOf(await m.state(), 'parakeet'), (x) => x.failed !== undefined)).failed!
  const cancelled = served()
  const m = make({ fetch: cancelled.fetch as never })
  await m.download('parakeet', true)
  cancelled.give(BYTES.subarray(0, 7))
  await until(async () => stateOf(await m.state(), 'parakeet').have, (n) => n === 7)
  await m.cancel()
  expect([(await why(m)).why, inDir()]).toEqual(['cancelled', []])
  // Cancelling with nothing coming forgets it.
  expect(stateOf(await m.cancel(), 'parakeet')).toMatchObject({ state: 'missing' })
  expect(stateOf(await m.state(), 'parakeet').failed).toBeUndefined()

  const fallen = served()
  const cut = make({ fetch: fallen.fetch as never })
  await cut.download('parakeet', true)
  fallen.give(BYTES.subarray(0, 7))
  fallen.cut()
  expect([await why(cut), inDir()]).toEqual([{ why: 'broken', detail: 'Error: the line fell' }, []])
  const gone = make({ fetch: vi.fn(async () => new Response('no', { status: 404 })) as never })
  await gone.download('parakeet', true)
  expect(await why(gone)).toEqual({ why: 'broken', detail: 'Error: HTTP 404' })

  // Of the same size and other bytes, or longer than it should be.
  for (const bytes of [Buffer.from(BYTES.toString().toUpperCase()), Buffer.concat([BYTES, BYTES])]) {
    const fetch = whole(bytes)
    const other = make({ fetch: fetch as never })
    await other.download('parakeet', true)
    expect([await why(other), inDir(), (await other.state()).chosen]).toEqual([{ why: 'wrong', detail: bytes.length > BYTES.length ? 'Error: longer than it should be' : `Error: SHA-256 ${sha(bytes)}` }, [], null])
    // Asked for again, what it said goes.
    fetch.mockImplementation(() => new Promise(() => undefined))
    expect(stateOf(await other.download('parakeet', true), 'parakeet').failed).toBeUndefined()
  }

  // Cancelled when all of it had come already: it is not kept either.
  const late = make()
  await late.download('parakeet', true)
  await late.cancel()
  expect([(await why(late)).why, inDir()]).toEqual(['cancelled', []])

  // What Atril left halfway when it closed goes when it opens.
  mkdirSync(dir(), { recursive: true })
  writeFileSync(join(dir(), `${MODELS[1]!.file}.part`), 'half')
  make()
  expect(inDir()).toEqual([])
})

it('how much has come is told at every MB', async () => {
  const s = served()
  const m = make({ fetch: s.fetch as never, known: small().map((k) => ({ ...k, size: 4e6 })) })
  await m.download('parakeet', true)
  const after: number[] = []
  let have = 0
  for (const [n, want] of [[999_999, 1], [1, 2], [999_999, 2], [1, 3]] as const) {
    s.give(Buffer.alloc(n))
    have += n
    await until(async () => stateOf(await m.state(), 'parakeet').have, (x) => x === have)
    // It is told a little after it has come; then a turn, for one too many.
    await until(() => told.length, (x) => x >= want)
    await turn()
    after.push(told.length)
  }
  expect(after).toEqual([1, 2, 2, 3])
  await m.cancel()
  await until(async () => stateOf(await m.state(), 'parakeet').failed, (x) => x !== undefined)
})

it('a model is deleted', async () => {
  put('parakeet')
  put('whisper-small')
  let hearing: string | null = join(dir(), MODELS[0]!.file)
  const m = make({ using: () => hearing })
  expect(await m.use('parakeet')).toMatchObject({ chosen: 'parakeet' })
  expect(await m.use('whisper-turbo')).toMatchObject({ refused: 'missing', chosen: 'parakeet' })
  expect(await m.remove('parakeet')).toMatchObject({ refused: 'using', chosen: 'parakeet' })
  // Another one can go meanwhile, and the chosen one stays.
  const after = await m.remove('whisper-small')
  expect([after.refused, after.chosen, stateOf(after, 'whisper-small').state]).toEqual([undefined, 'parakeet', 'missing'])
  hearing = null
  const last = await m.remove('parakeet')
  expect([last.chosen, inDir(), (await readUi()).dictation, told.at(-1)]).toEqual([null, [], undefined, { models: last.models, chosen: null }])
  // One that somebody deleted by hand.
  expect(stateOf(await m.remove('whisper-turbo'), 'whisper-turbo').state).toBe('missing')
  // Nothing that is not one of the three.
  for (const id of ['../ui.json', undefined]) for (const f of [m.use, m.remove, (x: DictationId) => m.download(x, true)]) expect(await f(id as DictationId)).toMatchObject({ refused: 'missing' })
})
