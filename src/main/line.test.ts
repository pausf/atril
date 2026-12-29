import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { LineTask, UsageResult } from '../preload/api'
import { createLine, serveLine, type LineState } from './line'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  vi.useRealTimers()
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const MIN = 60_000
const draft = (n: string, more = {}) => ({ text: `Haz ${n}`, repoId: 'shop', branch: n, ...more })
const spent = (week: number | null, hours: number | null): UsageResult =>
  ({ fiveHour: hours === null ? null : { pct: hours, resetsAt: null }, sevenDay: week === null ? null : { pct: week, resetsAt: null } }) as UsageResult

function set() {
  const s = { now: 1_000_000, usage: spent(10, 10), limit: 50, states: {} as Record<string, LineState>, fails: [] as string[], looking: async (): Promise<unknown> => undefined }
  const opened: LineTask[] = []
  const asked: string[] = []
  const told: { name: string; lines: string[] }[] = []
  const changed = vi.fn()
  const line = createLine({
    repos: async () => ['shop', 'api'],
    badBranch: async (b) => (b.includes(' ') ? `«${b}» no vale` : undefined),
    open: async (x) => {
      opened.push(x)
      if (s.fails.includes(x.branch)) return { error: 'La rama está en uso' }
      if (x.branch === 'boom') throw new Error('EACCES')
      s.states[`ws-${x.branch}`] ??= 'working'
      return { id: `ws-${x.branch}` }
    },
    stateOf: async (id) => (asked.push(id), await s.looking(), s.states[id] ?? null),
    usage: () => s.usage,
    limit: async () => s.limit,
    tell: (r) => void told.push(r),
    changed,
    now: () => s.now
  })
  const add = async (...names: string[]): Promise<void> => {
    for (const n of names) expect(await line.add(draft(n))).toEqual({ ok: true })
  }
  const branches = async (waiting = true): Promise<string[]> => (await line.get()).tasks.filter((x) => !x.at === waiting).map((x) => x.branch)
  const press = async (): Promise<void> => {
    line.turn(true)
    await line.tick()
  }
  return { s, line, opened, asked, told, changed, add, branches, press }
}

it('a task in line is kept only when it is whole', async () => {
  const { line, add, branches, changed } = set()
  expect(await line.get()).toEqual({ tasks: [], on: false })
  const text = { error: 'El texto de la tarea no es válido (máx. 2000 caracteres).' }
  expect(await Promise.all([null, 7, {}, draft('a', { text: ' ' }), draft('a', { text: 'x'.repeat(2001) }), draft('a', { text: 'a\0b' })].map(line.add))).toEqual(Array(6).fill(text))
  expect(await Promise.all([draft('a', { repoId: 'other' }), draft('a', { repoId: undefined })].map(line.add))).toEqual(Array(2).fill({ error: 'Elige uno de tus proyectos.' }))
  expect(await Promise.all([draft(' '), draft('x'.repeat(201)), draft('a', { branch: 7 })].map(line.add))).toEqual(Array(3).fill({ error: 'Ponle una rama.' }))
  // The name git would refuse at its turn, at night, is refused now.
  expect(await line.add(draft('mi rama'))).toEqual({ error: '«mi rama» no vale' })
  expect([(await line.get()).tasks, changed.mock.calls]).toEqual([[], []])

  // Only its own fields, and of those only what Atril knows.
  await line.add(draft(' a ', { text: ` ${'x'.repeat(2000)} `, model: 'opus', effort: 'high', auto: true, workspaceId: 'w', at: 1 }))
  await line.add(draft('b', { model: 'gpt', effort: 'huge', auto: false }))
  expect((await line.get()).tasks).toEqual([
    { id: expect.any(String), text: 'x'.repeat(2000), repoId: 'shop', branch: 'a', model: 'opus', effort: 'high', auto: true },
    { id: expect.any(String), text: 'Haz b', repoId: 'shop', branch: 'b', auto: false }
  ])
  expect(await line.add(draft('b'))).toEqual({ error: 'Otra tarea de la fila ya tiene la rama b.' })
  expect(await line.add(draft('b', { repoId: 'api', auto: 'no' }))).toEqual({ ok: true })
  // Anything but `false` is automatic.
  expect((await line.get()).tasks[2]!.auto).toBe(true)
  await line.remove((await line.get()).tasks[2]!.id)
  expect(await line.add(draft('x'.repeat(200)))).toEqual({ ok: true })
  await line.remove((await line.get()).tasks[2]!.id)

  await add('c')
  const id = async (b: string): Promise<string> => (await line.get()).tasks.find((x) => x.branch === b)!.id
  await line.move(await id('c'), -1)
  expect(await branches()).toEqual(['a', 'c', 'b'])
  await line.move(await id('a'), 1)
  expect(await branches()).toEqual(['c', 'a', 'b'])
  // At the ends there is nowhere to go.
  await line.move(await id('c'), -1)
  await line.move(await id('b'), 1)
  expect(await branches()).toEqual(['c', 'a', 'b'])
  expect(await line.move('nobody', 1)).toEqual({ error: 'Esa tarea ya no espera.' })
  expect(JSON.parse(readFileSync(join(home, 'line.json'), 'utf8')).tasks.map((x: LineTask) => x.branch)).toEqual(['c', 'a', 'b'])
  for (let i = 3; i < 50; i++) await add(`n${i}`)
  expect(await line.add(draft('one-more'))).toEqual({ error: 'Ya hay 50 tareas en la fila.' })

  // Damaged: set aside, never written over. Not readable: said, and read again next time.
  writeFileSync(join(home, 'line.json'), '{"tasks":')
  const next = set()
  expect(await next.line.get()).toEqual({ tasks: [], on: false, aside: 'line.damaged-1000000.json' })
  await next.add('z')
  expect(readFileSync(join(home, 'line.damaged-1000000.json'), 'utf8')).toBe('{"tasks":')
  writeFileSync(join(home, 'line.json'), '{"tasks":{}}')
  expect((await set().line.get()).aside).toBeTruthy()
  mkdirSync(join(home, 'line.json'))
  const blocked = set()
  await expect(blocked.line.get()).rejects.toThrow('EISDIR')
  process.env['ATRIL_HOME'] = tmp()
  expect((await blocked.line.get()).tasks).toEqual([])
  expect(readdirSync(home)).not.toContain('line.json.tmp')
})

it('the line does not spend its tasks while Claude fails', async () => {
  for (const [states, opened, reason] of [
    [['login'], 1, 'Claude necesita que vuelvas a iniciar sesión'],
    [['limit'], 1, 'Has llegado al límite de tu plan'],
    [['failed', 'failed'], 2, 'Claude ha fallado dos veces seguidas'],
    [['failed'], 1, undefined],
    [['failed', 'done', 'failed'], 3, undefined],
    [['failed', 'login'], 2, 'Claude necesita que vuelvas a iniciar sesión']
  ] as const) {
    rmSync(join(home, 'line.json'), { force: true })
    const it = set()
    await it.add('a', 'b', 'c', 'd')
    it.line.turn(true)
    for (const [i, state] of states.entries()) {
      await it.line.tick()
      it.s.now += 1
      it.s.states[`ws-${'abcd'[i]}`] = state
    }
    expect(it.opened.length).toBe(states.length)
    await it.line.tick()
    const now = await it.line.get()
    expect([it.opened.length, now.on, now.why]).toEqual(reason ? [opened, false, reason] : [opened + 1, true, undefined])
    // Pressed again, what failed before is no reason.
    if (!reason) continue
    it.s.now += 1
    await it.press()
    expect(it.opened.length).toBe(opened + 1)
    it.line.turn(false)
  }
})

it('the next begins when the one before stops working', async () => {
  const { s, line, opened, add, branches, press, changed } = set()
  await add('a', 'b', 'c', 'd', 'e', 'f')
  // Two looks at once open one.
  line.turn(true)
  await Promise.all([line.tick(), line.tick()])
  expect(opened.map((x) => x.branch)).toEqual(['a'])
  expect((await line.get()).tasks.at(-1)).toMatchObject({ branch: 'a', at: 1_000_000, workspaceId: 'ws-a' })
  await line.tick()
  expect(opened).toHaveLength(1)
  // Whatever it stopped for; one that is gone holds nothing.
  s.states['ws-a'] = 'needs-you'
  await line.tick()
  expect(opened.map((x) => x.branch)).toEqual(['a', 'b'])
  s.states['ws-b'] = null
  s.states['ws-c'] = 'silent'
  await line.tick()
  expect(opened).toHaveLength(3)
  // No sign yet: five minutes, and no more.
  s.now += 5 * MIN - 1
  await line.tick()
  expect(opened).toHaveLength(3)
  s.now += 1
  s.states['ws-d'] = 'idle'
  await line.tick()
  expect(opened).toHaveLength(4)
  await line.tick()
  expect(opened).toHaveLength(4)
  s.states['ws-d'] = 'shell'
  // One that does not open says why, and the line goes on at once.
  s.fails = ['e']
  await line.tick()
  expect(opened.map((x) => x.branch).slice(4)).toEqual(['e', 'f'])
  expect((await line.get()).tasks.find((x) => x.branch === 'e')).toMatchObject({ text: 'Haz e', at: s.now, error: 'La rama está en uso' })
  expect([await branches(), await branches(false)]).toEqual([[], expect.arrayContaining(['a', 'f'])])
  expect(changed).toHaveBeenCalled()

  // Those of before still count after Atril was closed; one removed while it opened keeps its work.
  const next = set()
  next.s.states = { 'ws-f': 'working' }
  await next.add('g')
  await next.press()
  expect(next.opened).toEqual([])
  next.s.states = {}
  const g = (await next.line.get()).tasks[0]!.id
  const going = next.line.tick()
  await next.line.remove(g)
  await going
  expect((await next.line.get()).tasks.filter((x) => x.branch === 'g').length).toBeLessThanOrEqual(1)
  await press()

  // Taken out, or moved, while it looked at the others.
  process.env['ATRIL_HOME'] = tmp()
  const late = set()
  await late.add('p', 'q', 'r')
  await late.press()
  late.s.states = {}
  const id = async (b: string): Promise<string> => (await late.line.get()).tasks.find((x) => x.branch === b)!.id
  const q = await id('q')
  late.s.looking = () => late.line.remove(q)
  await late.line.tick()
  expect(late.opened.map((x) => x.branch)).toEqual(['p', 'r'])
  process.env['ATRIL_HOME'] = home

  // The newest 50 of those that had their turn.
  const old = Array.from({ length: 50 }, (_, i) => ({ id: `o${i}`, ...draft(`o${i}`), at: i + 1 }))
  writeFileSync(join(home, 'line.json'), JSON.stringify({ tasks: old }))
  const many = set()
  await many.add('boom')
  await many.press()
  const { tasks } = await many.line.get()
  expect([tasks.length, tasks[0], tasks.at(-1)!.id]).toEqual([50, expect.objectContaining({ branch: 'boom', error: 'EACCES' }), 'o1'])
})

it('only a press starts the line', async () => {
  const { line, opened, add, press, s } = set()
  await add('a', 'b')
  writeFileSync(join(home, 'line.json'), JSON.stringify({ ...JSON.parse(readFileSync(join(home, 'line.json'), 'utf8')), on: true }))
  await line.tick()
  const again = set()
  await again.line.tick()
  expect([opened, again.opened, (await again.line.get()).on]).toEqual([[], [], false])
  // What is not `true` is no press.
  expect(line.turn('yes')).toBe(false)
  await line.tick()
  expect(opened).toEqual([])
  await press()
  expect([opened.length, (await line.get()).on]).toEqual([1, true])
  expect(line.turn(false)).toBe(false)
  s.states = {}
  await line.tick()
  expect([opened.length, (await line.get()).tasks.length]).toEqual([1, 2])

  // Stopped while it was looking.
  const slow = set()
  slow.line.turn(true)
  slow.line.turn(false)
  await slow.line.tick()
  expect(slow.opened).toEqual([])

  vi.useFakeTimers({ toFake: ['setInterval', 'clearInterval'] })
  const timed = set()
  await timed.add('c')
  timed.line.start()
  timed.line.turn(true)
  await timed.line.tick()
  timed.s.states = {}
  const before = timed.opened.length
  vi.advanceTimersByTime(30_000)
  await vi.waitFor(() => expect(timed.opened.length).toBe(before + 1))
  timed.line.stop()
  expect(vi.getTimerCount()).toBe(0)
})

it('the line stops at the limit', async () => {
  const { s, line, opened, told, add, press } = set()
  await add('a', 'b')
  // Nobody can read it: it waits, and says so once.
  for (const usage of [{ error: 'x', detail: '', fix: 'retry' } as UsageResult, spent(null, 10), spent(10, null)]) {
    s.usage = usage
    await press()
    expect([(await line.get()).why, (await line.get()).on, opened.length]).toEqual(['No puedo leer cuánto llevas gastado, así que de momento espera.', true, 0])
  }
  // Numbers of half an hour ago are as good as none: it can be a night of tasks.
  s.usage = { ...spent(10, 10), stale: { since: s.now - 30 * MIN - 1 } } as UsageResult
  await line.tick()
  expect([(await line.get()).why, opened.length]).toEqual(['No puedo leer cuánto llevas gastado, así que de momento espera.', 0])
  s.usage = { ...spent(49, 89), stale: { since: s.now - 30 * MIN } } as UsageResult
  await line.tick()
  expect([opened.length, (await line.get()).why]).toEqual([1, undefined])
  // It is looked at when a task is about to open, not while one works.
  s.usage = spent(50, 10)
  await line.tick()
  expect((await line.get()).on).toBe(true)
  s.states = {}
  await line.tick()
  expect(await line.get()).toMatchObject({ on: false, why: 'Llevas gastado un 50 % de la semana y el límite es el 50 %.' })
  s.usage = spent(10, 90)
  await press()
  expect((await line.get()).why).toBe('Llevas gastado el 90 % de tus 5 horas.')
  expect([opened.length, told.length]).toEqual([1, 2])
  // The next press starts clean.
  s.usage = spent(10, 10)
  await press()
  expect([opened.length, (await line.get()).why]).toEqual([2, undefined])
})

it('the end of the line is told once', async () => {
  const { s, line, told, add, press } = set()
  await add('a', 'b', 'c')
  s.fails = ['b']
  await press()
  s.states = {}
  await line.tick()
  expect(told).toEqual([])
  s.states = {}
  await line.tick()
  await line.tick()
  expect([told, (await line.get()).on]).toEqual([[{ id: 'line', name: 'La fila ha terminado', lines: ['Ha abierto 2 tareas.', 'Una no se ha podido abrir.'] }], false])
  // Stopped by the person while it looked: nothing to tell.
  line.turn(true)
  s.looking = async () => line.turn(false)
  await line.tick()
  s.looking = async () => undefined
  expect([told.length, (await line.get()).why]).toEqual([1, undefined])
  // Counted from the press.
  await add('d', 'e', 'f')
  await press()
  s.states = {}
  s.usage = spent(60, 1)
  await line.tick()
  expect(told[1]).toEqual({ id: 'line', name: 'La fila se ha parado', lines: ['Llevas gastado un 60 % de la semana y el límite es el 50 %.', 'Ha abierto 1 tarea.', 'Aún esperan 2.'] })
  await press()
  expect(told[2]!.lines.slice(1)).toEqual(['Ha abierto 0 tareas.', 'Aún esperan 2.'])
  await line.remove((await line.get()).tasks[0]!.id)
  await press()
  expect(told[3]!.lines.at(-1)).toBe('Aún espera 1.')
  s.usage = spent(1, 1)
  s.fails = ['f', 'g']
  await add('g')
  await press()
  expect(told[4]!.lines).toEqual(['Ha abierto 0 tareas.', '2 no se han podido abrir.'])
})

it('each call reaches the line', async () => {
  const handlers: Record<string, (...a: unknown[]) => unknown> = {}
  const { line } = set()
  serveLine({ handle: (n: string, fn: never) => void (handlers[n] = fn) } as never, line)
  const call = (n: string, ...a: unknown[]): unknown => handlers[`atril:line:${n}`]!({}, ...a)
  await call('add', draft('a'))
  await call('add', draft('b'))
  const [a, b] = ((await call('get')) as { tasks: LineTask[] }).tasks
  await call('move', a!.id, 1)
  expect(((await call('get')) as { tasks: LineTask[] }).tasks).toEqual([b, a])
  await call('remove', b!.id)
  expect(((await call('get')) as { tasks: LineTask[] }).tasks).toEqual([a])
  expect([call('turn', true), call('turn', false)]).toEqual([true, false])
})

it('moving a task leaves those that had their turn as they were', async () => {
  const { s, line, add, press, branches } = set()
  await add('a', 'b', 'c', 'd')
  await press()
  s.states = {}
  await line.tick()
  const last = (await line.get()).tasks.find((x) => x.branch === 'd')!.id
  await line.move(last, -1)
  expect([await branches(), (await branches(false)).sort()]).toEqual([['d', 'c'], ['a', 'b']])
  // The first that waits goes no higher than the ones that wait.
  await line.move(last, -1)
  expect([await branches(), (await branches(false)).sort()]).toEqual([['d', 'c'], ['a', 'b']])
})

it('the line asks only about the works it opened, and only while it goes', async () => {
  const { s, line, add, press, asked, opened } = set()
  await add('a', 'b', 'c')
  // One that stops at once still leaves the next for the next look.
  s.states['ws-a'] = 'needs-you'
  await press()
  expect([opened.map((x) => x.branch), asked]).toEqual([['a'], []])
  s.states['ws-b'] = 'working'
  await line.tick()
  await line.tick()
  expect([opened.length, new Set(asked)]).toEqual([2, new Set(['ws-a', 'ws-b'])])
  line.turn(false)
  await line.tick()
  const before = asked.length
  await line.tick()
  expect(asked.length).toBe(before)
})

it('the screen is told of each change, and of nothing else', async () => {
  const { s, line, add, press, changed } = set()
  const news = async (what: () => unknown): Promise<number> => {
    changed.mockClear()
    await what()
    return changed.mock.calls.length
  }
  expect(await news(() => add('a'))).toBe(1)
  s.usage = spent(null, null)
  // The press, and then that it waits; looking again says nothing new.
  expect(await news(press)).toBe(2)
  expect(await news(line.tick)).toBe(0)
  s.usage = spent(1, 1)
  // It no longer waits, and what it opened.
  expect(await news(line.tick)).toBe(2)
  s.states = {}
  expect(await news(line.tick)).toBe(1)
  expect(await news(async () => (line.turn(false), await line.tick()))).toBe(1)
})

it('a second press does not begin the count again', async () => {
  const { s, line, told, add, press } = set()
  await add('a')
  await press()
  await press()
  s.states = {}
  await line.tick()
  expect(told.map((x) => x.lines)).toEqual([['Ha abierto 1 tarea.']])
})
