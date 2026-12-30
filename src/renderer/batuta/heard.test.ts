// @vitest-environment jsdom
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'
import { afterEach, expect, it, vi } from 'vitest'
import type { ActivityKind, ActivityLine, SubagentEntry, TeamMember } from '../../preload/api'
import { mockApi } from '../mockApi'
import { heard, type Told } from './heard'
import { useHeard } from './HeardPanel'

afterEach(cleanup)

const t = (text: string, vars?: Record<string, string | number>): string => text.replace(/\{(\w+)\}/g, (all, k: string) => String(vars?.[k] ?? all))
const line = (at: number, text: string, kind: ActivityKind = 'says'): ActivityLine => ({ at, kind, text })
const sub = (id: string, endedAt?: number, description = `Do ${id}`): SubagentEntry => ({ id, type: 'builder', description, startedAt: 1, ...(endedAt !== undefined && { endedAt }) })
const member = (id: string, said: string): TeamMember => ({ id, ask: '', steps: [], said, tokens: 0, model: null })
/** Newest first, as activity gives them. */
const newest = (...l: ActivityLine[]): ActivityLine[] => [...l].reverse()
const shown = (all: Told[]): string[] => all.map((l) => `${l.work}${l.sub ? `/${l.sub.name}` : ''} ${l.text}`)

it('what was said goes in order', async () => {
  const kinds = heard(['a'], {
    a: newest(
      line(1, 'Le has escrito: go', 'prompt'),
      line(2, 'Claude dice: done'),
      line(3, 'Te pregunta: which?', 'asks'),
      line(4, 'Atascado en the tests', 'stuck'),
      line(5, 'Se ha parado por un error', 'fail'),
      line(6, '✗ pnpm test falló', 'fail'),
      line(7, 'Bloqueado: borraría un cambio sin commit', 'fail'),
      line(8, 'Leyendo a.ts', 'read'),
      line(9, 'Ejecutando ls', 'run'),
      line(10, 'Se ha parado a leer', 'read')
    )
  }, {}, {}, t)
  expect(shown(kinds)).toEqual(['a go', 'a done', 'a which?', 'a Stuck on the tests', 'a It has stopped because of an error'])

  // By second; within one, the works as they stand, each before its subagents, oldest first.
  const order = heard(
    ['b', 'a'],
    { a: newest(line(10, 'a one'), line(10, 'a two'), line(5, 'a early')), b: [line(10, 'b one')] },
    { b: [sub('s1', 10), sub('s2', 10), sub('run'), sub('mute', 10), sub('s0', 7)], a: [sub('s3', 10)] },
    { b: { s1: '\n## **First** line\nsecond', s2: 'two', run: 'not yet', mute: '  \n', s0: 'zero' }, a: { s3: 'three' } },
    t
  )
  expect(shown(order)).toEqual(['a a early', 'b/Do s0 zero', 'b b one', 'b/Do s1 First line', 'b/Do s2 two', 'a a one', 'a a two', 'a/Do s3 three'])
  expect(order.find((l) => l.sub?.id === 's0')).toMatchObject({ at: 7, kind: 'answer' })

  // Two subagents with the same words are two speakers; with nothing read of its team, one says nothing yet.
  expect(heard(['a'], {}, { a: [sub('x', 1), sub('y', 1)] }, { a: { x: 'done', y: 'done' } }, t)).toHaveLength(2)
  expect(heard(['a'], {}, { a: [sub('s', 1)] }, {}, t)).toEqual([])

  // A repeat: the same words, speaker and work, right after.
  const repeats = heard(
    ['a', 'b'],
    {
      a: newest(line(1, 'Claude dice: yes'), line(2, 'Te pregunta: yes', 'asks'), line(3, 'Le has escrito: yes', 'prompt'), line(4, 'no'), line(5, 'yes'), line(8, 'yes')),
      b: [line(6, 'yes')]
    },
    { a: [sub('s', 7)] },
    { a: { s: 'yes' } },
    t
  )
  expect(repeats.map((l) => [l.at, l.work])).toEqual([[1, 'a'], [3, 'a'], [4, 'a'], [5, 'a'], [6, 'b'], [7, 'a'], [8, 'a']])

  // The newest 80, counted once the repeats are out.
  const many = Array.from({ length: 90 }, (_, i) => line(i + 1, `n${i + 1}`))
  const cut = heard(['a'], { a: newest(...many, line(91, 'n90')) }, {}, {}, t)
  expect([cut.length, cut[0]!.text, cut.at(-1)!.text]).toEqual([80, 'n11', 'n90'])

  // As its sources have it: an answer or a push takes the place of what there was.
  const api = mockApi({ team: { a: [member('s1', 'first')], b: [member('s9', 'other')] } })
  let answer: (l: ActivityLine[]) => void = () => undefined
  const get = vi.spyOn(window.atril.activity, 'get').mockImplementation((id) =>
    id === 'broken' ? Promise.reject(new Error('x')) : id === 'late' ? new Promise((r) => (answer = r)) : Promise.resolve([line(1, `from ${id}`)])
  )
  const team = vi.mocked(window.atril.subagents.team)
  let subs: Record<string, SubagentEntry[]> = { a: [sub('s1', 2), sub('s2')], b: [sub('s9', 2)] }
  team.mockImplementationOnce(async () => [member('s1', 'first')]).mockImplementationOnce(() => Promise.reject(new Error('x')))
  const hook = renderHook(({ works, subs }) => useHeard(works, subs), { initialProps: { works: ['a', 'b', 'broken', 'late'], subs } })
  const said = (): string[] => shown(heard(['a', 'b', 'broken', 'late'], hook.result.current.lines, subs, hook.result.current.team, t))
  await waitFor(() => expect(said()).toEqual(['a from a', 'b from b', 'a/Do s1 first']))
  expect(hook.result.current.ready).toBe(false)
  act(() => api.pushActivity('late', [line(3, 'pushed')]))
  await waitFor(() => expect(hook.result.current.ready).toBe(true))
  // What a late answer holds is older than the push.
  await act(async () => answer([line(1, 'stale')]))
  expect(said()).toEqual(['a from a', 'b from b', 'a/Do s1 first', 'late pushed'])
  act(() => api.pushActivity('a', [line(4, 'again')]))
  expect(said()).toEqual(['b from b', 'a/Do s1 first', 'late pushed', 'a again'])

  // The team is asked when the ended ones change, and only then.
  expect(team.mock.calls.map(([id]) => id)).toEqual(['a', 'b'])
  subs = { ...subs, a: [sub('s1', 2), sub('s2')] }
  hook.rerender({ works: ['a', 'b', 'broken', 'late'], subs })
  expect(team).toHaveBeenCalledTimes(2)
  team.mockImplementationOnce(async () => [member('s1', 'first'), member('s2', 'second')])
  subs = { ...subs, a: [sub('s1', 2), sub('s2', 5)] }
  hook.rerender({ works: ['a', 'b', 'broken', 'late'], subs })
  await waitFor(() => expect(said().at(-1)).toBe('a/Do s2 second'))
  expect(team.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'a'])
  expect(get.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'broken', 'late'])
  // The lines go when their sources drop them.
  subs = {}
  hook.rerender({ works: ['a', 'b', 'broken', 'late'], subs })
  act(() => api.pushActivity('a', []))
  expect(said()).toEqual(['b from b', 'late pushed'])
})

it('each source is asked when there is something new to ask', async () => {
  mockApi()
  const get = vi.spyOn(window.atril.activity, 'get').mockImplementation(async () => [])
  const asked: { id: string; answer: (all: TeamMember[]) => void }[] = []
  const team = vi.mocked(window.atril.subagents.team).mockImplementation((id) => new Promise((answer) => asked.push({ id, answer })))
  const hook = renderHook(({ works, subs }) => useHeard(works, subs), { initialProps: { works: ['a', 'b'], subs: { a: [sub('x', 2)] } as Record<string, SubagentEntry[]> } })
  // The lines are there, the team of one that has ended is not.
  await waitFor(() => expect(Object.keys(hook.result.current.lines)).toEqual(['a', 'b']))
  expect(hook.result.current.ready).toBe(false)
  await act(async () => asked[0]!.answer([member('x', 'done')]))
  expect(hook.result.current.ready).toBe(true)

  // The same id, now ended in another work.
  hook.rerender({ works: ['a', 'b'], subs: { b: [sub('x', 2)] } })
  expect(asked.map((q) => q.id)).toEqual(['a', 'b'])

  // An answer to an earlier question comes after the one to the last.
  hook.rerender({ works: ['a', 'b'], subs: { b: [sub('x', 2), sub('y', 3)] } })
  hook.rerender({ works: ['a', 'b'], subs: { b: [sub('x', 2), sub('y', 3), sub('z', 4)] } })
  await act(async () => asked[3]!.answer([member('z', 'new')]))
  await act(async () => asked[2]!.answer([member('z', 'old')]))
  expect(hook.result.current.team.b).toEqual({ z: 'new' })

  // With none ended there is no team to ask for.
  hook.rerender({ works: ['a', 'b'], subs: {} })
  expect(team).toHaveBeenCalledTimes(4)

  // A work that arrives is read, and those there already are not read again.
  await act(async () => hook.rerender({ works: ['a', 'b', 'c'], subs: {} }))
  expect(get.mock.calls.map(([id]) => id)).toEqual(['a', 'b', 'c'])
})
