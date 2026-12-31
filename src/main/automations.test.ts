import { mkdirSync, readdirSync, readFileSync, rmdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { isMainThread } from 'node:worker_threads'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Automation, AutomationDraft, AutomationRun, When } from '../preload/api'
import { createAutomations, due, serveAutomations } from './automations'
import type { Findings } from './automations-checks'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  vi.unstubAllEnvs()
  cleanTmp()
})

const at = (text: string): number => new Date(text).getTime()
/** A Thursday. */
const NOW = at('2026-12-24T10:00:00')
const HOUR = 3_600_000
const repo: AutomationDraft = { name: 'Salud', kind: 'repo', repoId: 'shop', when: { every: 'hour' } }
const ask: AutomationDraft = { name: 'Revisión', kind: 'ask', repoId: 'shop', when: { every: 'hour' }, text: 'Mira lo de ayer' }
const fine: Findings = { found: [], unread: [] }

function set() {
  const s = { now: NOW, week: 10 as number | null, open: true, wake: { ok: true } as { ok: true } | { error: string }, answer: async (): Promise<Findings> => fine, room: null as number | null, asked: 0, work: { id: 'ws1' } as { id: string } | { error: string } }
  const told: AutomationRun[] = []
  const checked: string[] = []
  const opened: Automation[] = []
  const began: (string[] | undefined)[] = []
  const woken: unknown[][] = []
  const urls: (string | undefined)[] = []
  const changed = vi.fn()
  const a = createAutomations({
    repos: async () => ['shop', 'api'],
    check: async (x) => (checked.push(x.name), s.answer()),
    erase: async () => ({ freed: 0, left: [] }),
    room: async () => (s.asked++, s.room),
    wake: async (...w) => (woken.push(w), s.wake),
    open: async (x, url, found) => (opened.push(x), urls.push(url), began.push(found), s.work),
    isOpen: async (id) => s.open && id === 'ws1',
    week: () => s.week,
    tell: (r) => void told.push(r),
    changed,
    now: () => s.now
  })
  const one = async (): Promise<Automation> => (await a.get()).items[0]!
  const last = async (): Promise<AutomationRun> => (await a.get()).runs[0]!
  return { s, a, told, checked, opened, began, urls, woken, changed, one, last }
}
const disk: AutomationDraft = { name: 'Disco', kind: 'disk', entries: ['packages'], when: { every: 'days', days: 7, at: 10 } }
const settled = (a: ReturnType<typeof createAutomations>): Promise<void> => vi.waitFor(async () => expect((await a.get()).runs.filter((r) => r.state === 'running')).toEqual([]))

it('an automation is kept only when it is whole', async () => {
  const { a, changed } = set()
  expect(await a.get()).toEqual({ items: [], runs: [], limit: 50, week: 10 })
  const field = async (raw: unknown): Promise<unknown> => {
    const r = await a.save(raw)
    return 'error' in r ? r.field : 'ok'
  }
  const said = async (raw: unknown): Promise<unknown> => {
    const r = await a.save(raw)
    return 'error' in r && r.error
  }
  expect(await Promise.all([null, {}, { ...repo, name: ' ' }, { ...repo, name: 'x'.repeat(81) }, { ...repo, name: 7 }, { ...repo, kind: 'rm' }].map(field))).toEqual(Array(6).fill('name'))
  expect(await Promise.all([{ ...repo, repoId: undefined }, { ...ask, repoId: 'other' }].map(field))).toEqual(['repoId', 'repoId'])
  const never = [undefined, 'hour', {}, { every: 'day', day: 1, at: 9 }, { every: 'weekdays' }, { every: 'weekdays', at: 24 }, { every: 'weekdays', at: 1.5 }, { every: 'week', at: 9 }, { every: 'week', at: 9, day: 7 }, { every: 'week', day: 1, at: -1 }, { on: 'push' }]
  expect(await Promise.all(never.map((when) => field({ ...repo, when })))).toEqual(never.map(() => 'when'))
  expect(await field({ name: 'x', kind: 'stuck', when: { on: 'ci' } })).toBe('when')
  expect(await Promise.all([undefined, ' ', 'x'.repeat(2001), 'a\0b'].map((text) => field({ ...ask, text })))).toEqual(Array(4).fill('text'))
  expect(await Promise.all([{}, { ...repo, repoId: 'other' }, { ...repo, when: {} }, { ...ask, text: '' }].map(said))).toEqual([
    'Ponle un nombre de 80 caracteres como mucho.',
    'Elige uno de tus proyectos.',
    'Elige cuándo se ejecuta.',
    'Di qué tiene que hacer, en 2000 caracteres como mucho.'
  ])
  expect([(await a.get()).items, changed.mock.calls]).toEqual([[], []])

  // Only its own fields are kept; what spends begins off.
  await a.save({ ...repo, name: ' Salud ', text: 'no', on: false, since: 1, extra: 1 })
  await a.save({ ...ask, name: 'x'.repeat(80), text: 'y'.repeat(2000), when: { on: 'merged', at: 3 } })
  await a.save({ name: 'Atascados', kind: 'stuck', repoId: 'shop', when: { every: 'week', day: 6, at: 23 } })
  expect(changed).toHaveBeenCalledTimes(3)
  // The first hour and the first day are as good as any.
  for (const when of [{ every: 'weekdays', at: 0 }, { every: 'week', day: 0, at: 0 }]) {
    // Whoever makes one is told which it is.
    const made = await a.save({ ...repo, when })
    const { id, when: kept } = (await a.get()).items.at(-1)!
    expect(made).toEqual({ ok: true, id })
    expect(kept).toEqual(when)
    await a.remove(id)
  }
  const { items } = await a.get()
  expect(items).toEqual([
    { ...repo, id: expect.any(String), on: true, since: NOW },
    { name: 'x'.repeat(80), kind: 'ask', repoId: 'shop', when: { on: 'merged' }, text: 'y'.repeat(2000), id: expect.any(String), on: false, since: NOW },
    { name: 'Atascados', kind: 'stuck', when: { every: 'week', day: 6, at: 23 }, id: expect.any(String), on: true, since: NOW }
  ])
  expect(JSON.parse(readFileSync(join(home, 'automations.json'), 'utf8')).items).toEqual(items)

  // Edited in its place; turning into one that spends turns it off.
  const [first, second] = items as [Automation, Automation, Automation]
  await a.turn(second.id, true)
  await a.save({ ...second, name: 'Otra' })
  await a.save({ ...repo, id: first.id })
  expect((await a.get()).items[0]!.on).toBe(true)
  await a.save({ ...ask, id: first.id })
  expect((await a.get()).items.map((i) => [i.id, i.name, i.on])).toEqual([[first.id, 'Revisión', false], [second.id, 'Otra', true], [items[2]!.id, 'Atascados', true]])
  await a.remove(first.id)
  expect((await a.get()).items).toHaveLength(2)
  const gone = { error: 'Esa automatización ya no existe.' }
  expect([await a.remove(first.id), await a.turn('x', true), await a.run('x'), await a.save({ ...repo, id: 'x' })]).toEqual([gone, gone, gone, gone])
  expect([await a.limit(75), await a.limit(60), (await a.get()).limit]).toEqual([{ ok: true }, { error: 'Ese límite no es una de las opciones.' }, 75])

  // Read again by the next Atril; a file it cannot read is set aside, never written over.
  expect(await set().a.get()).toMatchObject({ limit: 75, items: [{ name: 'Otra' }, { name: 'Atascados' }] })
  for (const [i, bad] of ['{ no', '{"items":{},"runs":[]}', '{"items":[]}'].entries()) {
    writeFileSync(join(home, 'automations.json'), bad)
    const next = set()
    next.s.now = i
    expect(await next.a.get()).toEqual({ items: [], runs: [], limit: 50, week: 10, aside: `automations.damaged-${i}.json` })
    await next.a.save(repo)
    expect(readFileSync(join(home, `automations.damaged-${i}.json`), 'utf8')).toBe(bad)
  }
  writeFileSync(join(home, 'automations.json'), '{"items":[],"runs":[],"limit":3}')
  expect((await set().a.get()).limit).toBe(50)
  // Only read, it is left as it was.
  expect(readFileSync(join(home, 'automations.json'), 'utf8')).toBe('{"items":[],"runs":[],"limit":3}')
  // Not there and not readable are two things.
  process.env['ATRIL_HOME'] = join(home, 'other')
  mkdirSync(join(home, 'other', 'automations.json'), { recursive: true })
  const blind = set()
  await expect(blind.a.get()).rejects.toThrow('EISDIR')
  await expect(blind.a.save(repo)).rejects.toThrow()
  expect(readdirSync(join(home, 'other'))).toEqual(['automations.json'])
})

it('each one runs at its time and once', async () => {
  const d = (when: When, since: string, now: string): boolean => due(when, at(since), at(now))
  const hour: When = { every: 'hour' }
  expect([d(hour, '2026-12-24T09:00:00', '2026-12-24T09:59:59'), d(hour, '2026-12-24T09:00:00', '2026-12-24T10:00:00')]).toEqual([false, true])
  // The 24th is a Thursday, the 26th and 27th the weekend.
  const nine: When = { every: 'weekdays', at: 9 }
  expect([
    d(nine, '2026-12-24T08:00:00', '2026-12-24T08:59:59'),
    d(nine, '2026-12-24T08:00:00', '2026-12-24T09:00:00'),
    d(nine, '2026-12-24T09:00:00', '2026-12-24T23:00:00'),
    d(nine, '2026-12-25T09:00:01', '2026-12-26T10:00:00'),
    d(nine, '2026-12-25T09:00:01', '2026-12-27T10:00:00'),
    d(nine, '2026-12-25T09:00:01', '2026-12-28T09:00:00'),
    d(nine, '2026-12-25T08:00:00', '2026-12-27T10:00:00')
  ]).toEqual([false, true, false, false, false, true, true])
  const friday: When = { every: 'week', day: 5, at: 10 }
  expect([d(friday, '2026-12-24T12:00:00', '2026-12-25T09:59:00'), d(friday, '2026-12-24T12:00:00', '2026-12-25T10:00:00'), d(friday, '2026-12-25T10:00:01', '2026-12-31T23:00:00'), d(friday, '2026-12-25T10:00:01', '2027-01-01T10:00:00')]).toEqual([false, true, false, true])
  expect(d({ on: 'ci' }, '2020-01-01T00:00:00', '2026-12-24T10:00:00')).toBe(false)

  const { s, a, checked, one, last } = set()
  await a.save(repo)
  await a.save({ ...repo, name: 'Off' })
  await a.turn((await a.get()).items[1]!.id, false)
  await a.tick()
  expect(checked).toEqual([])
  // Three days closed are one run.
  s.now += 72 * HOUR
  await a.tick()
  await a.tick()
  expect([checked, (await one()).since, (await last()).at]).toEqual([['Salud'], s.now, s.now])
  // The time of the other is its own.
  expect((await a.get()).items[1]!.since).toBe(NOW)
  // Turned on again, it waits for its next time.
  s.now += 5 * HOUR
  await a.turn((await one()).id, false)
  await a.turn((await one()).id, true)
  await a.tick()
  expect(checked).toHaveLength(1)
  // One that has not ended does not start again.
  let end: (f: Findings) => void = () => undefined
  s.answer = () => new Promise((done) => (end = done))
  s.now += HOUR
  const slow = a.tick()
  await vi.waitFor(() => expect(checked).toHaveLength(2))
  s.now += HOUR
  await a.tick()
  expect(await a.run((await one()).id)).toEqual({ error: 'Ya se está ejecutando.' })
  expect([checked.length, (await last()).state, (await last()).lines]).toEqual([2, 'running', []])
  end(fine)
  await slow
  expect((await last()).state).toBe('fine')

  vi.useFakeTimers()
  a.start()
  await vi.advanceTimersByTimeAsync(30_000)
  vi.useRealTimers()
  await vi.waitFor(() => expect(checked).toHaveLength(3))
  end(fine)
  await settled(a)
  // Stopped, its time comes and nothing runs.
  vi.useFakeTimers()
  a.start()
  a.stop()
  s.now += HOUR
  await vi.advanceTimersByTimeAsync(90_000)
  expect(vi.getTimerCount()).toBe(0)
  vi.useRealTimers()
  a.stop()
})

const d = (when: When, since: string, now: string): boolean => due(when, at(since), at(now))
it('the night the clocks go forward runs nothing twice', () => {
  // In Madrid the 28th, a Sunday, goes from 1:59 to 3:00.
  vi.stubEnv('TZ', 'Europe/Madrid')
  expect(new Date('2027-03-28T02:00:00').getHours()).toBe(3)
  const saturday: When = { every: 'week', day: 6, at: 2 }
  expect([d(saturday, '2027-03-27T02:00:10', '2027-03-28T10:00:00'), d(saturday, '2027-03-27T01:00:00', '2027-03-28T10:00:00')]).toEqual([false, true])
  // That day it is the next hour there is.
  const sunday: When = { every: 'week', day: 0, at: 2 }
  expect([d(sunday, '2027-03-27T12:00:00', '2027-03-28T01:59:00'), d(sunday, '2027-03-27T12:00:00', '2027-03-28T03:00:00'), d(sunday, '2027-03-28T03:00:01', '2027-03-30T10:00:00')]).toEqual([false, true, false])
  const weekdays: When = { every: 'weekdays', at: 2 }
  expect([d(weekdays, '2027-03-26T02:00:10', '2027-03-28T10:00:00'), d(weekdays, '2027-03-26T02:00:10', '2027-03-29T01:59:00'), d(weekdays, '2027-03-26T02:00:10', '2027-03-29T02:00:00')]).toEqual([false, false, true])
  const daily: When = { every: 'days', days: 1, at: 2 }
  expect([d(daily, '2027-03-27T02:00:10', '2027-03-28T01:59:00'), d(daily, '2027-03-27T02:00:10', '2027-03-28T03:00:00'), d(daily, '2027-03-28T03:00:10', '2027-03-29T01:59:00'), d(daily, '2027-03-28T03:00:10', '2027-03-29T02:00:00')]).toEqual([false, true, false, true])
})

// A thread, as Stryker's, cannot change its zone; the suite runs in processes, that can.
it.runIf(isMainThread)('an hour that a day ends without is the first of the next', () => {
  // In Nuuk that hour is the last of the Saturday, and the next there is, the Sunday.
  vi.stubEnv('TZ', 'America/Nuuk')
  expect(new Date('2027-03-27T23:00:00').getDate()).toBe(28)
  const last: When = { every: 'week', day: 6, at: 23 }
  expect([d(last, '2027-03-27T12:00:00', '2027-03-27T22:59:00'), d(last, '2027-03-27T12:00:00', '2027-03-28T00:00:00'), d(last, '2027-03-28T00:00:01', '2027-04-02T10:00:00')]).toEqual([false, true, false])
  // Looked at in that hour of the next day, the Saturday is still the day before.
  expect(d({ every: 'week', day: 6, at: 10 }, '2027-03-26T12:00:00', '2027-03-28T23:30:00')).toBe(true)
  expect(d({ every: 'days', days: 1, at: 10 }, '2027-03-26T23:30:00', '2027-03-27T10:00:00')).toBe(true)
})

/** Nothing can be written meanwhile: where it would be is a folder. */
const full = (): (() => void) => {
  const tmp = join(home, 'automations.json.tmp')
  mkdirSync(tmp)
  return () => rmdirSync(tmp)
}

it('a write that fails on opening loses nothing', async () => {
  const path = join(home, 'automations.json')
  const item = { ...repo, id: 'i1', on: true, since: NOW }
  const was = { automationId: 'i1', name: 'Salud', at: NOW, lines: [] }
  const text = JSON.stringify({ items: [item], runs: [{ ...was, id: 'r1', state: 'running' }, { ...was, id: 'r2', state: 'running', erasing: true }, { ...was, id: 'r3', state: 'fine' }], limit: 75 })
  writeFileSync(path, text)
  const empty = full()
  for (const { a, told } of [set(), set()]) {
    const { items, runs, limit, aside } = await a.get()
    expect([items, runs.map((r) => r.state), limit, aside]).toEqual([[item], ['failed', 'failed', 'fine'], 75, undefined])
    expect(told.map((r) => r.id)).toEqual(['r1', 'r2'])
    expect([readFileSync(path, 'utf8'), readdirSync(home).sort()]).toEqual([text, ['automations.json', 'automations.json.tmp']])
  }
  // The next change writes it all.
  const { a, told } = set()
  await a.get()
  empty()
  await a.limit(25)
  const kept = JSON.parse(readFileSync(path, 'utf8'))
  expect([kept.items, kept.runs.map((r: AutomationRun) => r.state), kept.limit, told.length]).toEqual([[item], ['failed', 'failed', 'fine'], 25, 2])
})

it('a run whose beginning cannot be written does not stay running', async () => {
  const why = 'No he podido guardar el cambio. EISDIR'
  const { a, s, woken, told, opened, checked, changed } = set()
  await a.save({ ...repo, bot: ADA })
  await a.save({ ...disk, name: 'Limpia' })
  await a.save(ask)
  const [check, clean, request] = (await a.get()).items.map((i) => i.id) as [string, string, string]
  const go = async (id: string): Promise<AutomationRun> => {
    expect(await a.run(id)).toEqual({ ok: true })
    await settled(a)
    return (await a.get()).runs[0]!
  }
  const found: Findings = { found: ['CI'], unread: [] }
  const line = { id: 'l1', name: 'npm', bytes: 1 } as unknown as NonNullable<Findings['clean']>[number]
  s.answer = async () => found
  let empty = full()
  changed.mockClear()
  // A check goes on, tells no bot, says so, and is told.
  const one = await go(check)
  expect(one).toMatchObject({ state: 'found', lines: ['CI', expect.stringContaining(`No he podido avisar a Ada: ${why}`)] })
  expect(one).not.toHaveProperty('botId')
  expect([woken, told.map((r) => r.state)]).toEqual([[], ['found']])
  // The window hears of it, though nothing is on disk.
  expect(changed.mock.calls.length).toBeGreaterThanOrEqual(2)
  // With nothing for the bot, nothing is said of it.
  s.answer = async () => fine
  expect(await go(check)).toMatchObject({ state: 'fine', lines: [] })
  // The one that would make room goes on too.
  s.answer = async () => ({ ...found, clean: [line] })
  expect(await go(clean)).toMatchObject({ state: 'found', lines: ['CI'], clean: [line] })
  // A request does not start.
  const no = await go(request)
  expect(no).toMatchObject({ state: 'failed', lines: [expect.stringContaining(why)] })
  expect(no).not.toHaveProperty('workspaceId')
  expect([opened, told.map((r) => r.state), checked]).toEqual([[], ['found', 'found', 'failed'], ['Salud', 'Salud', 'Limpia']])

  // Written again, the bot is told what it was not.
  empty()
  s.answer = async () => found
  expect(await go(check)).toMatchObject({ state: 'found', lines: ['CI'], botId: 'ada' })
  expect(woken).toHaveLength(1)
  expect((await go(request)).state).toBe('started')

  // Only its end: the notice is given all the same, and only if it is news.
  told.length = 0
  s.answer = async () => ((empty = full()), { found: ['Red'], unread: [] })
  expect(await go(check)).toMatchObject({ state: 'found', lines: ['Red'], botId: 'ada' })
  expect(told).toMatchObject([{ state: 'found', lines: ['Red'] }])
  empty()
  await go(check)
  empty()
  expect(told).toHaveLength(1)
})

it('one can be tried as it is kept', async () => {
  // AU17: new or old, on or off; nothing runs when it is refused or when it is only kept.
  const { a, s, checked, opened, last } = set()
  expect(await a.save(repo)).toEqual({ ok: true, id: expect.any(String) })
  expect(await a.save({ ...repo, name: ' ' }, true)).toMatchObject({ field: 'name' })
  expect(await a.save({ ...repo, name: 'No' }, 'yes')).toEqual({ ok: true, id: expect.any(String) })
  await settled(a)
  expect([checked, (await a.get()).runs]).toEqual([[], []])
  expect(await a.save({ ...ask, name: 'Nueva' }, true)).toEqual({ ok: true, id: expect.any(String) })
  await settled(a)
  expect([opened.map((x) => x.name), (await last()).state]).toEqual([['Nueva'], 'started'])
  const first = (await a.get()).items[0]!
  expect(await a.save({ ...repo, id: first.id, name: 'Otra' }, true)).toEqual({ ok: true })
  await settled(a)
  expect(checked).toEqual(['Otra'])
  // While it runs, nothing of it changes: what is said is what is kept.
  let end!: (f: Findings) => void
  s.answer = () => new Promise((r) => (end = r))
  await a.run(first.id)
  await vi.waitFor(() => expect(checked).toHaveLength(2))
  expect(await a.save({ ...repo, id: first.id, name: 'Tarde' }, true)).toEqual({ error: 'Ya se está ejecutando.' })
  expect((await a.get()).items[0]!.name).toBe('Otra')
  // Only kept, it can be changed meanwhile.
  expect(await a.save({ ...repo, id: first.id, name: 'Otra' })).toEqual({ ok: true })
  end(fine)
  await settled(a)
  // The limit holds here too.
  s.week = 80
  await a.save({ ...ask, name: 'Cara' }, true)
  await settled(a)
  expect([opened.length, (await last()).state]).toEqual([1, 'skipped'])
})

it('an event runs those of its project', async () => {
  const { a, checked, opened, urls } = set()
  for (const [name, repoId, when] of [['ci', 'shop', { on: 'ci' }], ['merged', 'shop', { on: 'merged' }], ['other', 'api', { on: 'ci' }], ['hour', 'shop', { every: 'hour' }], ['off', 'shop', { on: 'ci' }]] as const) await a.save({ ...repo, name, repoId, when })
  await a.turn((await a.get()).items[4]!.id, false)
  await a.event('ci', 'shop', 'https://x/1')
  expect(checked).toEqual(['ci'])
  await a.event('merged', 'shop', 'https://x/1')
  await a.event('merged', 'api', 'https://x/1')
  expect(checked).toEqual(['ci', 'merged'])
  expect([await a.waitsFor('merged'), await a.waitsFor('ci')]).toEqual([true, true])
  await a.turn((await a.get()).items[1]!.id, false)
  expect(await a.waitsFor('merged')).toBe(false)
  // The agent is told of which one; when somebody else starts it there is none.
  await a.save({ ...ask, when: { on: 'merged' } })
  const { id } = (await a.get()).items.at(-1)!
  await a.turn(id, true)
  await a.event('merged', 'shop', 'https://x/2')
  await a.run(id)
  await settled(a)
  expect([opened.length, urls, (await a.get()).runs[0]!.state]).toEqual([1, ['https://x/2'], 'skipped'])
})

it('a request spends only within the limit', async () => {
  const { s, a, opened, told, one, last, checked } = set()
  await a.save(ask)
  await a.save({ ...repo, name: 'Libre' })
  await a.turn((await a.get()).items[1]!.id, false)
  s.now += HOUR
  await a.tick()
  expect(opened).toEqual([])
  await a.turn((await one()).id, true)
  s.now += HOUR
  // Its time comes before the first reading: it waits, and nothing is said.
  s.week = null
  await a.tick()
  expect((await a.get()).runs).toEqual([])
  // One that spends nothing does not wait for it.
  const free = (await a.get()).items[1]!.id
  await a.turn(free, true)
  s.now += HOUR
  await a.tick()
  expect(checked).toEqual(['Libre'])
  await a.remove(free)
  await a.save({ ...ask, name: 'Vecina' })
  s.week = 49
  await a.tick()
  expect(opened).toEqual([expect.objectContaining({ text: 'Mira lo de ayer', repoId: 'shop' })])
  expect(await last()).toMatchObject({ state: 'started', lines: [], workspaceId: 'ws1' })
  expect((await a.get()).items.map((i) => i.workspaceId)).toEqual(['ws1', undefined])
  // Edited, it is still the same work.
  const before = await one()
  await a.save({ ...ask, id: before.id })
  expect(await one()).toEqual({ ...before, since: s.now })

  // While that work is open there is no other, however many times it did not start.
  for (const n of [2, 3]) {
    s.now += HOUR
    await a.tick()
    expect((await a.get()).runs).toHaveLength(n + 1)
    expect(await last()).toMatchObject({ state: 'skipped', lines: ['El trabajo de su última ejecución sigue abierto: ciérralo y volverá a ejecutarse.'] })
  }
  s.open = false
  s.week = 50
  s.now += HOUR
  await a.tick()
  expect((await last()).lines).toEqual(['Llevas gastado un 50 % de la semana y el límite es el 50 %.'])
  // Pressed, off or not, within the same limits.
  await a.turn((await one()).id, false)
  s.week = null
  expect(await a.run((await one()).id)).toEqual({ ok: true })
  await settled(a)
  expect((await last()).lines).toEqual(['No puedo leer cuánto llevas gastado de la semana, así que no la he empezado.'])
  expect([opened.length, told]).toEqual([1, []])
  s.week = 10
  s.work = { error: 'git no funciona en este Mac.' }
  await a.run((await one()).id)
  await settled(a)
  expect(await last()).toMatchObject({ state: 'failed', lines: ['git no funciona en este Mac.'] })
  expect(told).toHaveLength(1)
})

it('every run is kept and only news is told', async () => {
  const { s, a, told, one, last } = set()
  await a.save(repo)
  const go = async (answer: () => Promise<Findings>): Promise<AutomationRun> => {
    s.answer = async () => {
      s.now += 1500
      return answer()
    }
    s.now += HOUR
    await a.tick()
    return last()
  }
  expect(await go(async () => fine)).toEqual({ id: expect.any(String), automationId: (await one()).id, name: 'Salud', repoId: 'shop', at: NOW + HOUR, ms: 1500, state: 'fine', lines: [] })
  expect(told).toEqual([])
  const red = async (): Promise<Findings> => ({ found: ['Red'], unread: ['tus MR'] })
  expect(await go(red)).toMatchObject({ state: 'found', lines: ['Red', 'No he podido mirar tus MR.'] })
  await go(red)
  // The same in another order is the same.
  await go(async () => ({ found: ['No he podido mirar tus MR.', 'Red'], unread: [] }))
  expect(told).toEqual([expect.objectContaining({ name: 'Salud', state: 'found' })])
  await go(async () => ({ found: ['Red', 'Clash'], unread: [] }))
  expect(told).toHaveLength(2)
  // Fine in between makes it news again.
  await go(async () => fine)
  await go(async () => ({ found: ['Red', 'Clash'], unread: [] }))
  expect(told).toHaveLength(3)
  expect(await go(async () => ({ found: [], unread: ['tus MR'] }))).toMatchObject({ state: 'failed' })
  expect(await go(() => Promise.reject(new Error('boom')))).toMatchObject({ state: 'failed', lines: ['boom'] })
  expect(told).toHaveLength(5)

  const file = join(home, 'automations.json')
  const kept = JSON.parse(readFileSync(file, 'utf8'))
  expect(kept.runs.map((r: AutomationRun) => r.state)).toEqual(['failed', 'failed', 'found', 'fine', 'found', 'found', 'found', 'found', 'fine'])
  const old = Array.from({ length: 200 }, (_, i) => ({ ...kept.runs[0], id: `r${i}`, state: i ? 'fine' : 'running' }))
  writeFileSync(file, JSON.stringify({ ...kept, runs: old }))
  const next = set()
  expect((await next.a.get()).runs[0]).toMatchObject({ id: 'r0', state: 'failed', lines: ['Atril se cerró mientras se ejecutaba.'] })
  // Told once: the next Atril finds it ended.
  expect([next.told.map((r) => r.id), (await set().a.get()).runs[0]!.state, JSON.parse(readFileSync(file, 'utf8')).runs[0].state]).toEqual([['r0'], 'failed', 'failed'])
  const after = set()
  await after.a.get()
  expect(after.told).toEqual([])
  await next.a.run(kept.items[0].id)
  await settled(next.a)
  const { runs } = await next.a.get()
  expect([runs.length, runs[1]!.id, runs.at(-1)!.id]).toEqual([200, 'r0', 'r198'])

  // One that runs little keeps its last, whatever the others do since: it is what it is compared with.
  const other = (i: number, automationId: string, state = 'found') => ({ ...kept.runs[0], id: `o${i}`, automationId, state, lines: ['Red'] })
  const weekly = { ...kept.items[0], id: 'weekly' }
  writeFileSync(file, JSON.stringify({ ...kept, items: [kept.items[0], weekly], runs: [...old.slice(1), other(1, 'weekly', 'skipped'), other(2, 'weekly'), other(3, 'weekly'), other(4, 'deleted')] }))
  const later = set()
  later.s.answer = async () => ({ found: ['Red'], unread: [] })
  await later.a.run(kept.items[0].id)
  await settled(later.a)
  expect((await later.a.get()).runs.slice(199).map((r) => r.id)).toEqual(['r199', 'o2'])
  await later.a.run('weekly')
  await settled(later.a)
  expect(later.told.map((r) => r.automationId)).toEqual([kept.items[0].id])
})

const ADA = { id: 'ada', name: 'Ada', ask: 'Mira por qué' }

it('a bot is named with what it is asked', async () => {
  const { a, one } = set()
  const bad = [{ ...ADA, id: 1 }, { ...ADA, name: undefined }, { ...ADA, ask: ' ' }, { ...ADA, ask: 'x'.repeat(2001) }, { ...ADA, ask: 3 }].map((bot) => ({ ...repo, bot }))
  for (const d of [...bad, { ...ask, bot: ADA }]) expect(await a.save(d)).toEqual({ error: 'Di qué pedirle al bot, en 2000 caracteres como mucho.', field: 'bot' })
  // Naming one is not the yes: its switch is.
  await a.save({ ...repo, bot: { ...ADA, ask: ' Mira por qué ', more: 1 } })
  expect(await one()).toMatchObject({ on: false, bot: ADA })
  expect((await one()).bot).toEqual(ADA)
  const { id } = await one()
  const after = async (bot: unknown): Promise<boolean> => {
    await a.turn(id, true)
    await a.save({ ...repo, id, bot })
    return (await one()).on
  }
  expect([await after(ADA), await after({ ...ADA, name: 'Ada 2' }), await after({ ...ADA, ask: 'otra' }), await after({ ...ADA, id: 'otto' }), await after(undefined), await after(ADA)]).toEqual([true, true, false, false, true, false])
  expect(await a.save({ ...repo, id, bot: { ...ADA, ask: 'x'.repeat(2000) } })).not.toHaveProperty('error')
})

it('a bot is woken only by news', async () => {
  const { a, s, woken, told, one, last } = set()
  const go = async (answer: Findings): Promise<AutomationRun> => {
    s.answer = async () => answer
    await a.run((await one()).id)
    await settled(a)
    return last()
  }
  await a.save({ ...repo, bot: ADA })
  expect(await go({ found: ['CI', 'Hueco'], unread: ['GitLab'] })).toMatchObject({ state: 'found', botId: 'ada' })
  expect(woken).toEqual([['ada', 'Mira por qué', ['CI', 'Hueco']]])
  // The same in another order, less of it, or what could not be looked at, is no news.
  expect(await go({ found: ['Hueco'], unread: ['GitLab'] })).not.toHaveProperty('botId')
  expect(await go({ found: ['Hueco', 'CI'], unread: [] })).not.toHaveProperty('botId')
  await go({ found: [], unread: ['GitLab'] })
  s.answer = async () => Promise.reject(new Error('x'))
  await a.run((await one()).id)
  await settled(a)
  await go({ found: ['CI', 'Hueco'], unread: [] })
  expect(woken).toHaveLength(1)
  // Another thing is, but one that did not arrive is tried again.
  s.wake = { error: 'cerrado' }
  expect(await go({ found: ['Hueco', 'MR'], unread: [] })).toMatchObject({ state: 'found', lines: ['Hueco', 'MR', 'No he podido avisar a Ada: cerrado'] })
  s.wake = { ok: true }
  await go({ found: ['Hueco', 'MR'], unread: [] })
  await go({ found: ['Hueco', 'MR'], unread: [] })
  // One that went away and is back is news; one that only could not be seen is not.
  await go({ found: ['Hueco'], unread: [] })
  expect(woken).toHaveLength(3)
  await go({ found: ['Hueco', 'MR'], unread: [] })
  expect(woken).toHaveLength(4)
  // Once it was fine, the same again is news; and so it is for another bot.
  await go(fine)
  await go({ found: ['CI'], unread: [] })
  expect(woken).toHaveLength(5)
  const { id } = await one()
  await a.save({ ...repo, id, name: 'Otro nombre', bot: ADA })
  await go({ found: ['CI'], unread: [] })
  expect(woken).toHaveLength(5)
  await a.save({ ...repo, id, bot: { ...ADA, id: 'otto' } })
  await go({ found: ['CI'], unread: [] })
  expect(woken.at(-1)![0]).toBe('otto')
  // Without one, nobody.
  await a.save({ ...repo, id })
  await go({ found: ['Nuevo'], unread: [] })
  expect(woken).toHaveLength(6)
  expect(told.length).toBeGreaterThan(0)
})

it('the window reaches each action', async () => {
  const handlers: Record<string, (...a: unknown[]) => unknown> = {}
  const a = { get: vi.fn(), save: vi.fn(), turn: vi.fn(), remove: vi.fn(), run: vi.fn(), limit: vi.fn() }
  serveAutomations({ handle: (n: string, fn: never) => void (handlers[n] = fn) } as never, a as never, async () => fine, async () => ({ script: '' }))
  for (const [name, args] of [['get', []], ['save', [repo, true]], ['turn', ['x', true]], ['remove', ['x']], ['run', ['x']], ['limit', [25]]] as const) {
    handlers[`atril:auto:${name}`]!({}, ...args)
    expect(a[name]).toHaveBeenCalledWith(...args)
  }
})

it('what one told its bot is not taken as told by another', async () => {
  const { a, s, woken } = set()
  s.answer = async () => ({ found: ['CI'], unread: [] })
  await a.save({ ...repo, bot: ADA })
  await a.save({ ...repo, name: 'Otra', bot: ADA })
  for (const { id } of (await a.get()).items) {
    await a.run(id)
    await settled(a)
  }
  expect(woken).toHaveLength(2)
})

it('what is read is already kept', async () => {
  const { a, s, checked, one } = set()
  await a.save(repo)
  const { id } = await one()
  // Something else is still being written when it starts.
  let end!: (f: Findings) => void
  s.answer = () => new Promise((r) => (end = r))
  void a.turn(id, true)
  await a.run(id)
  expect((await a.get()).runs).toEqual([expect.objectContaining({ state: 'running' })])
  await vi.waitFor(() => expect(checked).toHaveLength(1))
  end(fine)
  s.answer = async () => fine
  // Read as finished, it can be run again at once.
  for (let n = 2; n <= 20; n++) {
    await settled(a)
    expect(await a.run(id)).toEqual({ ok: true })
  }
  await settled(a)
  expect(checked).toHaveLength(20)
})

it('a clean of the disk is kept only when it is whole', async () => {
  const { a, one } = set()
  const field = async (raw: unknown): Promise<unknown> => {
    const r = await a.save(raw)
    return 'error' in r ? r.field : 'ok'
  }
  const bad = [undefined, 'packages', [], ['trash'], ['packages', 'trash'], ['packages', '/Users/x'], [1]].map((entries) => ({ ...disk, entries }))
  expect(await Promise.all(bad.map(field))).toEqual(bad.map(() => 'entries'))
  expect(await a.save({ ...disk, entries: [] })).toEqual({ error: 'Elige qué puede borrar.', field: 'entries' })
  expect(await Promise.all([{ on: 'ci' }, { on: 'merged' }].map((when) => field({ ...disk, when })))).toEqual(['when', 'when'])
  expect((await a.get()).items).toEqual([])
  // No project; each entry once, in one order; deleting by itself only when it says so.
  await a.save({ ...disk, repoId: 'shop', entries: ['emulators', 'packages', 'packages'], erase: 'yes', text: 'no' })
  expect(await one()).toEqual({ id: expect.any(String), name: 'Disco', kind: 'disk', when: disk.when, entries: ['packages', 'emulators'], erase: false, on: true, since: NOW })
  // The others are not given entries.
  await a.save({ ...repo, entries: ['packages'], erase: true })
  expect((await a.get()).items[1]).toEqual({ ...repo, id: expect.any(String), on: true, since: NOW })

  // One that deletes by itself is off when made, and again when what it says changes.
  await a.save({ ...disk, erase: true })
  const { id } = (await a.get()).items[2]!
  const after = async (more: object): Promise<boolean> => {
    await a.turn(id, true)
    await a.save({ ...disk, erase: true, id, ...more })
    return (await a.get()).items[2]!.on
  }
  expect((await a.get()).items[2]!.on).toBe(false)
  expect([await after({ name: 'Otra' }), await after({ entries: ['packages', 'builds'] }), await after({ entries: ['builds', 'packages'] }), await after({ erase: false }), await after({ erase: true })]).toEqual([true, false, true, true, false])
  // It may tell a bot, as the other checks.
  await a.save({ ...disk, bot: ADA })
  expect((await a.get()).items[3]).toMatchObject({ on: false, bot: ADA })
})

it('it runs every so many days, or when little room is left', async () => {
  const d = (days: number, since: string, now: string): boolean => due({ every: 'days', days, at: 10 }, at(since), at(now))
  expect([
    d(7, '2026-12-01T23:00:00', '2026-12-08T09:59:59'),
    d(7, '2026-12-01T23:00:00', '2026-12-08T10:00:00'),
    d(1, '2026-12-01T09:00:00', '2026-12-01T10:00:00'),
    d(1, '2026-12-01T10:00:00', '2026-12-02T10:00:00'),
    d(60, '2026-12-01T10:00:00', '2027-01-29T12:00:00'),
    d(60, '2026-12-01T10:00:00', '2027-01-30T10:00:00'),
    // Across the change of hour it is still days of the calendar.
    d(1, '2027-03-27T10:00:00', '2027-03-28T10:00:00')
  ]).toEqual([false, true, false, true, false, true, true])
  expect(due({ free: 10 }, 0, NOW)).toBe(false)

  const { s, a, checked } = set()
  const field = async (raw: unknown): Promise<unknown> => {
    const r = await a.save(raw)
    return 'error' in r ? r.field : 'ok'
  }
  const never = [{ every: 'days' }, { every: 'day', days: 1, at: 9 }, { every: 'days', days: 0, at: 9 }, { every: 'days', days: 61, at: 9 }, { every: 'days', days: 1.5, at: 9 }, { every: 'days', days: 7, at: 24 }, { free: 30 }, { free: '10' }]
  expect(await Promise.all(never.map((when) => field({ ...disk, when })))).toEqual(never.map(() => 'when'))
  expect(await field({ ...repo, when: { free: 10 } })).toBe('when')
  for (const when of [{ every: 'days', days: 1, at: 0 }, { every: 'days', days: 60, at: 23 }, { free: 10 }, { free: 100 }]) expect(await field({ ...disk, when })).toBe('ok')
  expect(await field({ ...repo, when: { every: 'days', days: 3, at: 9 } })).toBe('ok')
  for (const { id } of (await a.get()).items) await a.remove(id)

  await a.save({ ...disk, when: { free: 20 } })
  // Room that cannot be read, or enough of it, runs nothing.
  for (const room of [null, 20e9, 50e9]) {
    s.room = room
    await a.tick()
  }
  expect(checked).toEqual([])
  s.room = 19e9
  await a.tick()
  expect(checked).toEqual(['Disco'])
  s.now += 24 * HOUR - 1
  await a.tick()
  expect(checked).toHaveLength(1)
  s.now += 1
  await a.tick()
  expect(checked).toHaveLength(2)
})

it('the days are counted from its last run', async () => {
  const { s, a, checked, one } = set()
  const DAY = 24 * HOUR
  const draft: AutomationDraft = { ...disk, when: { every: 'days', days: 7, at: 10 } }
  await a.save(draft)
  const { id } = await one()
  const at = async (days: number): Promise<number> => {
    s.now = NOW + days * DAY
    await a.tick()
    return checked.length
  }
  // With none, from when it was saved or turned on.
  await a.turn(id, false)
  s.now = NOW + DAY
  await a.turn(id, true)
  expect([await at(7), await at(8)]).toEqual([0, 1])
  await settled(a)
  // Renamed, or off and on: the days go on.
  s.now = NOW + 11 * DAY
  await a.save({ ...draft, id, name: 'Otro' })
  await a.turn(id, false)
  await a.turn(id, true)
  expect([await at(14), await at(15)]).toEqual([1, 2])
  await settled(a)
  // Another number of days counts from the last run too.
  s.now = NOW + 17 * DAY
  await a.save({ ...draft, id, when: { every: 'days', days: 3, at: 10 } })
  expect([await at(17), await at(18)]).toEqual([2, 3])
  await settled(a)
  // The other times are as they were.
  await a.save({ ...repo, name: 'Semanal', when: { every: 'weekdays', at: 9 } })
  const weekly = (await a.get()).items[1]!.id
  await a.turn(id, false)
  await a.run(weekly)
  await settled(a)
  s.now += 7 * DAY
  await a.turn(weekly, false)
  await a.turn(weekly, true)
  await a.tick()
  expect(checked).toHaveLength(4)
})

it('who is outside is refused as the change is made', async () => {
  const { a, one } = set()
  await a.save(disk)
  const { id } = await one()
  const steps = async (n: number): Promise<void> => {
    for (let i = 0; i < n; i++) await null
  }
  const on: number[] = []
  const lost: number[] = []
  // The window makes it delete by itself while each thing from outside is on its way.
  for (let n = 0; n < 12; n++) {
    await a.save({ ...disk, id })
    const window = a.save({ ...disk, id, erase: true })
    await steps(n)
    await Promise.all([window, a.turn(id, true, true)])
    if ((await one()).on && (await one()).erase) on.push(n)
    await a.save({ ...disk, id })
    const again = a.save({ ...disk, id, erase: true })
    await steps(n)
    await Promise.all([again, a.save({ ...disk, id }, false, true)])
    if (!(await one()).erase) lost.push(n)
  }
  expect([on, lost]).toEqual([[], []])
})

it('the room is asked only for one that waits for it, and counted from its own last run', async () => {
  const { s, a, checked } = set()
  await a.save({ ...disk, name: 'Poco', when: { free: 20 } })
  await a.save({ ...disk, name: 'Semana' })
  const [low, weekly] = (await a.get()).items.map((i) => i.id) as [string, string]
  await a.turn(low, false)
  await a.tick()
  expect(s.asked).toBe(0)
  await a.turn(low, true)
  await a.run(weekly)
  await settled(a)
  s.room = 19e9
  await a.tick()
  expect(checked).toEqual(['Semana', 'Poco'])
})

const script: AutomationDraft = { name: 'Pagos', kind: 'script', repoId: 'shop', when: { every: 'hour' }, text: 'Avisa si falla el pago', script: 'echo hola\n' }
/** As the window does: kept, and the one in sight approved. */
const approved = async ({ a }: ReturnType<typeof set>, draft: AutomationDraft = script): Promise<string> => {
  const { id } = (await a.save(draft)) as { id: string }
  expect(await a.approve(id, draft)).toEqual({ ok: true })
  return id
}
const NOT_YET = 'Lee su script y apruébalo antes, en Atril.'

it('a script is kept off and not approved', async () => {
  const { a, one } = set()
  const field = async (raw: object): Promise<unknown> => {
    const r = await a.save({ ...script, ...raw })
    return 'error' in r ? [r.field, r.error] : 'ok'
  }
  const text = 'Di qué hay que vigilar, en 2000 caracteres como mucho.'
  const body = 'Escribe el script, de 20.000 caracteres como mucho.'
  expect(await Promise.all([undefined, ' ', 'x'.repeat(2001), 'a\0b'].map((x) => field({ text: x })))).toEqual(Array(4).fill(['text', text]))
  expect(await Promise.all([undefined, ' \n', 'x'.repeat(20_001), 'a\0b', 7].map((x) => field({ script: x })))).toEqual(Array(5).fill(['script', body]))
  expect(await field({ repoId: 'other' })).toEqual(['repoId', 'Elige uno de tus proyectos.'])
  expect(await field({ when: { free: 20 } })).toEqual(['when', 'Elige cuándo se ejecuta.'])
  expect(await a.save({ ...script, script: 'x'.repeat(20_000), when: { on: 'ci' } })).toMatchObject({ ok: true })
  expect(await one()).toEqual({ ...script, script: 'x'.repeat(20_000), when: { on: 'ci' }, id: expect.any(String), on: false, since: NOW })
  // Whoever says it is approved is not heard, and another kind has no script.
  await a.save({ ...script, approved: true })
  await a.save({ ...repo, script: 'echo' })
  expect((await a.get()).items.slice(1).map((i) => [i.approved, i.script, i.on])).toEqual([[undefined, 'echo hola\n', false], [undefined, undefined, true]])
})

it('only the text approved runs', async () => {
  const x = set()
  const { a, s, checked, one } = x
  const { id } = (await a.save(script)) as { id: string }
  const kept = async (): Promise<unknown> => [(await one()).approved, (await one()).on]
  expect([await a.turn(id, true), await a.run(id), await kept()]).toEqual([{ error: NOT_YET }, { error: NOT_YET }, [undefined, false]])
  expect(await a.turn(id, false)).toEqual({ ok: true })
  // What it approves is what it was shown: the script, its project and who it wakes.
  const other = 'Ha cambiado desde que lo viste: léelo otra vez.'
  const bot = { id: 'b1', name: 'Vigía', ask: 'Mira' }
  for (const shown of [{ ...script, script: 'echo adios' }, { ...script, repoId: 'api' }, { ...script, bot }, null, 7]) expect(await a.approve(id, shown)).toEqual({ error: other })
  expect(await a.approve('gone', script)).toEqual({ error: 'Esa automatización ya no existe.' })
  // Only a script has a yes to give.
  const { id: asks } = (await a.save(ask)) as { id: string }
  expect(await a.approve(asks, ask)).toEqual({ error: other })
  await a.remove(asks)
  expect(await kept()).toEqual([undefined, false])
  s.now += HOUR
  await a.tick()
  expect(checked).toEqual([])
  expect(await a.approve(id, script)).toEqual({ ok: true })
  expect(await kept()).toEqual([true, true])
  s.now += HOUR
  await a.tick()
  expect(checked).toEqual(['Pagos'])
  expect(await a.run(id)).toEqual({ ok: true })
  await settled(a)
  // Another name or time is the same yes; anything it approved is not.
  await a.save({ ...script, id, name: 'Cobros', when: { every: 'weekdays', at: 9 } })
  expect(await kept()).toEqual([true, true])
  for (const change of [{ script: 'echo adios' }, { repoId: 'api' }, { bot }]) {
    await a.save({ ...script, id })
    await a.approve(id, script)
    await a.save({ ...script, id, ...change })
    expect(await kept()).toEqual([undefined, false])
  }
  // Of a bot, which one and what it is asked.
  for (const changed of [{ ...bot, ask: 'Borra' }, { ...bot, id: 'b2' }]) {
    await a.save({ ...script, id, bot })
    await a.approve(id, { ...script, bot })
    await a.save({ ...script, id, bot: changed })
    expect(await kept()).toEqual([undefined, false])
  }
  // Turned off by hand it is still approved.
  await a.save({ ...script, id })
  await a.approve(id, script)
  await a.turn(id, false)
  expect(await kept()).toEqual([true, false])
  expect(await a.turn(id, true)).toEqual({ ok: true })
})

it('a file changed by hand approves nothing', async () => {
  const x = set()
  const id = await approved(x)
  const file = join(home, 'automations.json')
  const raw = JSON.parse(readFileSync(file, 'utf8')) as { items: Automation[] }
  expect(raw.items[0]!.approved).toMatch(/^[0-9a-f]{64}$/)
  raw.items[0]!.script = 'rm -rf x'
  writeFileSync(file, JSON.stringify(raw))
  const y = set()
  y.s.now += HOUR
  await y.a.tick()
  await y.a.event('ci', 'shop', 'u')
  expect([y.checked, (await y.one()).approved, await y.a.run(id)]).toEqual([[], undefined, { error: NOT_YET }])
})

it('a script that fails says its last words', async () => {
  const x = set()
  const id = await approved(x)
  x.s.answer = async () => ({ found: [], unread: [], failed: ['no hay red'] })
  await x.a.run(id)
  await settled(x.a)
  expect(await x.last()).toMatchObject({ state: 'failed', lines: ['no hay red'] })
  expect(x.told).toHaveLength(1)
})

it('from outside a script is neither approved nor tried', async () => {
  const handlers: Record<string, (e: unknown, ...args: unknown[]) => unknown> = {}
  const { a, one } = set()
  const tried: unknown[] = []
  const wrote: unknown[] = []
  serveAutomations({ handle: (name: string, fn: never) => void (handlers[name] = fn) } as never, a, async (...x) => (tried.push(x), { found: ['hola'], unread: [] }), async (x) => (wrote.push(x), { script: 'echo' }))
  const outside = { sender: { id: -1 } }
  const inside = { sender: { id: 3 } }
  const { id } = (await handlers['atril:auto:save']!(outside, script)) as { id: string }
  const only = 'Solo tú puedes, y en la ventana de Atril.'
  expect([await handlers['atril:auto:approve']!(outside, id, script), await handlers['atril:auto:try']!(outside, 'shop', 'echo')]).toEqual([{ error: only }, { error: only }])
  expect([tried, (await one()).approved]).toEqual([[], undefined])
  expect(await handlers['atril:auto:try']!(inside, 'shop', 'echo hola')).toEqual({ lines: ['hola'], ok: true })
  expect(tried).toEqual([['shop', 'echo hola']])
  expect(await handlers['atril:auto:approve']!(inside, id, script)).toEqual({ ok: true })
  expect(await handlers['atril:auto:try']!(inside, 'shop', ' ')).toEqual({ error: 'Escribe el script, de 20.000 caracteres como mucho.' })
  // Claude's hand is the person's plan.
  expect([await handlers['atril:auto:write']!(outside, { text: 'x' }), wrote]).toEqual([{ error: only }, []])
  expect([await handlers['atril:auto:write']!(inside, { text: 'x' }), wrote]).toEqual([{ script: 'echo' }, [{ text: 'x' }]])
})

it('three failures in a row turn a script off', async () => {
  const x = set()
  const { a, s, told, one, last } = x
  const id = await approved(x)
  const bad = async (): Promise<Findings> => ({ found: [], unread: [], failed: ['no hay red'] })
  const go = async (answer = bad): Promise<void> => {
    s.answer = answer
    expect(await a.run(id)).toEqual({ ok: true })
    await settled(a)
  }
  await go()
  await go()
  // One that ends well begins the count again; a rename does not.
  await go(async () => fine)
  await go()
  await go()
  await a.save({ ...script, id, name: 'Cobros' })
  expect([(await one()).on, told.length]).toEqual([true, 2])
  await go()
  expect(await one()).toMatchObject({ on: false, approved: true })
  expect(await last()).toMatchObject({ state: 'failed', lines: ['Ha fallado 3 veces seguidas, así que la he apagado.', 'no hay red'] })
  // Told, though the failure is the one it already told.
  expect(told.map((r) => r.lines[0])).toEqual(['no hay red', 'no hay red', 'Ha fallado 3 veces seguidas, así que la he apagado.'])
  // Off, it says it no more; on, or approved again, it counts from nothing.
  await go()
  expect((await last()).lines).toEqual(['no hay red'])
  await a.turn(id, true)
  await go()
  await go()
  expect((await one()).on).toBe(true)
  await a.approve(id, script)
  await go()
  await go()
  expect((await one()).on).toBe(true)
  await go()
  expect((await one()).on).toBe(false)
  // One cut by closing Atril is not a failure: it is left as it was, for the next start to say so.
  await a.approve(id, script)
  let cut!: (f: Findings) => void
  s.answer = () => new Promise((r) => (cut = r))
  expect(await a.run(id)).toEqual({ ok: true })
  await vi.waitFor(() => expect(cut).toBeTruthy())
  a.stop()
  cut(await bad())
  // It can run again, so that one is over.
  await vi.waitFor(async () => expect(await a.run(id)).toEqual({ ok: true }))
  expect([(await one()).fails, (await a.get()).runs.slice(0, 2).map((r) => r.state)]).toEqual([0, ['running', 'running']])
})

it('each script counts its own failures', async () => {
  const x = set()
  await x.a.save(repo)
  const id = await approved(x)
  x.s.answer = async () => ({ found: [], unread: [], failed: ['mal'] })
  await x.a.run(id)
  await settled(x.a)
  expect((await x.a.get()).items.map((i) => i.fails)).toEqual([undefined, 1])
})

it('one changed to do another thing meanwhile has told nothing', async () => {
  const x = set()
  const { a, s, one } = x
  const id = await approved(x, { ...script, opens: true })
  let end!: (f: Findings) => void
  s.answer = () => new Promise((r) => (end = r))
  await a.run(id)
  await vi.waitFor(() => expect(x.checked).toHaveLength(1))
  await a.save({ ...script, id })
  end({ found: ['uno'], unread: [] })
  await settled(a)
  expect((await one()).sent).toBeUndefined()
})

it('a run of the script there was counts nothing against the new one', async () => {
  const x = set()
  const { a, s, one } = x
  const id = await approved(x)
  let end!: (f: Findings) => void
  s.answer = () => new Promise((r) => (end = r))
  await a.run(id)
  await vi.waitFor(() => expect(x.checked).toHaveLength(1))
  const other = { ...script, script: 'echo otro' }
  await a.save({ ...other, id })
  await a.approve(id, other)
  end({ found: [], unread: [], failed: ['mal'] })
  await settled(a)
  expect([(await one()).on, (await one()).fails]).toEqual([true, undefined])
  // One removed meanwhile still says how it ended.
  await a.run(id)
  await vi.waitFor(() => expect(x.checked).toHaveLength(2))
  await a.remove(id)
  end({ found: [], unread: [], failed: ['mal'] })
  await settled(a)
  expect((await x.last()).state).toBe('failed')
})

it('what it finds opens a Claude once', async () => {
  const x = set()
  const { a, s, opened, began, last, told } = x
  const opens: AutomationDraft = { ...script, opens: true }
  // One thing or the other, and only of a script.
  expect(await a.save({ ...opens, bot: { id: 'b1', name: 'Vigía', ask: 'Mira' } })).toEqual({ error: 'O avisa a un bot o abre un Claude, pero no las dos cosas.', field: 'bot' })
  await a.save({ ...repo, opens: true })
  expect((await a.get()).items[0]!.opens).toBeUndefined()
  await a.remove((await a.get()).items[0]!.id)
  const id = await approved(x, opens)
  const go = async (...found: string[]): Promise<AutomationRun> => {
    s.answer = async () => ({ found, unread: [] })
    expect(await a.run(id)).toEqual({ ok: true })
    await settled(a)
    return last()
  }
  expect(await go()).toMatchObject({ state: 'fine', lines: [] })
  expect(opened).toHaveLength(0)
  // Why it does not start is said, and it stays news for the next time.
  s.week = 60
  expect(await go('uno')).toMatchObject({ state: 'found', lines: ['uno', 'No he abierto a Claude: Llevas gastado un 60 % de la semana y el límite es el 50 %.'] })
  expect([opened, told.length]).toEqual([[], 1])
  s.week = 10
  s.work = { error: 'sin rama' }
  expect((await go('uno')).lines).toEqual(['uno', 'No he abierto a Claude: sin rama'])
  s.work = { id: 'ws1' }
  expect(await go('uno')).toMatchObject({ state: 'found', lines: ['uno'], workspaceId: 'ws1' })
  expect(began).toEqual([['uno'], ['uno']])
  // The same, or less, opens nothing; something new waits for that work to be closed.
  s.open = false
  await go('uno')
  expect(opened).toHaveLength(2)
  s.open = true
  expect((await go('uno', 'dos')).lines[2]).toMatch(/sigue abierto/)
  s.open = false
  expect(await go('uno', 'dos')).toMatchObject({ workspaceId: 'ws1' })
  expect(began[2]).toEqual(['uno', 'dos'])
  // It is another yes: what it does, and what is asked with it.
  const yes = async (): Promise<unknown> => (await a.get()).items[0]!.approved
  await a.save({ ...opens, id, name: 'Otra' })
  expect(await yes()).toBe(true)
  await a.save({ ...opens, id, text: 'Borra todo' })
  expect(await yes()).toBeUndefined()
  await a.save({ ...opens, id })
  await a.approve(id, opens)
  await a.save({ ...script, id })
  expect(await yes()).toBeUndefined()
  await a.approve(id, script)
  await a.save({ ...script, id, text: 'Con otras palabras' })
  expect(await yes()).toBe(true)
  // What one did with what it found is not remembered by one that does another thing.
  await a.save({ ...opens, id })
  await a.approve(id, opens)
  await go('tres')
  expect((await a.get()).items[0]!.sent).toEqual(['tres'])
  await a.save({ ...script, id })
  expect((await a.get()).items[0]!.sent).toBeUndefined()
})
