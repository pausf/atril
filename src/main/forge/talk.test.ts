import type { IpcMain } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { createActs, serveTalk } from './talk'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

it('the channels of a thread take only what they expect', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const d = { read: vi.fn(async () => ({ error: 'x' })), reply: vi.fn(async () => ({ error: 'r' })), resolve: vi.fn(async () => ({ resolved: true })), suggest: vi.fn(async () => ({ text: 's' })), react: vi.fn(async () => ({ reactions: [] })), fixThread: vi.fn(async () => ({ sent: 'b' })), commentLine: vi.fn(), fixLines: vi.fn(), applyChange: vi.fn(), approve: vi.fn(), newMr: {} as never, looks: {} as never }
  serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, d)
  const call = (ch: string, ...a: unknown[]) => on.get(`atril:mr:${ch}`)!({}, ...a)

  expect([await call('threads', 'u'), await call('threads', 7)]).toEqual([{ error: 'x' }, { error: 'x' }])
  expect(d.read.mock.calls).toEqual([['u', true], ['', true]])
  expect(await call('reply', 'u', '1', 'hola')).toEqual({ error: 'r' })
  expect(await call('resolve', 'u', '1', false)).toEqual({ resolved: true })
  expect(await call('suggest', 'u', '1', 'pista')).toEqual({ text: 's' })
  expect(await call('suggest', 'u', '1', 7)).toEqual({ text: 's' })
  expect(await call('fixThread', 'u', '1')).toEqual({ sent: 'b' })
  const right = [d.reply.mock.calls, d.resolve.mock.calls, d.suggest.mock.calls, d.fixThread.mock.calls]
  const seen = [[['u', '1', 'hola']], [['u', '1', false]], [['u', '1', 'pista'], ['u', '1', '']], [['u', '1']]]
  expect(right).toEqual(seen)

  expect(await call('react', 'u', '8', '👍', false)).toEqual({ reactions: [] })
  for (const a of [[1, '8', '👍', true], ['u', 8, '👍', true], ['u', '8', 1, true], ['u', '8', '👍', 'true']]) expect(await call('react', ...a)).toEqual({ error: 'Ese comentario no es de esta MR' })
  expect(d.react.mock.calls).toEqual([['u', '8', '👍', false]])

  const unknown = { error: 'Ese hilo no es de esta MR' }
  for (const a of [[1, '1', 'x'], ['u', 1, 'x'], ['u', '1', 1]]) expect(await call('reply', ...a)).toEqual({ error: 'Escribe una respuesta' })
  for (const a of [[1, '1', true], ['u', 1, true], ['u', '1', 'true']]) expect(await call('resolve', ...a)).toEqual(unknown)
  for (const a of [[1, '1', ''], ['u', 1, '']]) expect(await call('suggest', ...a)).toEqual(unknown)
  for (const a of [[1, '1'], ['u', 1]]) expect(await call('fixThread', ...a)).toEqual(unknown)
  expect(right).toEqual(seen)
})

it('the channels that act in your name take only what they expect', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const no = vi.fn()
  const read = vi.fn(async () => ({ threads: [], more: false }))
  const d = { read, reply: no, resolve: no, suggest: no, react: no, fixThread: no, commentLine: no, fixLines: no, applyChange: vi.fn(async () => ({ done: true as const })), approve: vi.fn(async () => ({ done: true as const })), newMr: {} as never, looks: {} as never }
  serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, d)
  const call = (ch: string, ...a: unknown[]) => on.get(`atril:mr:${ch}`)!({}, ...a)
  const what = { thread: 'd1', comment: '8', nth: 0, head: 'abc', change: { lines: ['a'] } }
  expect(await call('applyChange', 'u', { ...what, more: 1 }, true)).toEqual({ done: true })
  expect(await call('applyChange', 'u', { ...what, nth: 2 }, 'true')).toEqual({ done: true })
  expect(await call('approve', 'u', 'abc', true)).toEqual({ done: true })
  expect(await call('approve', 'u', 'abc', 1)).toEqual({ done: true })
  const wide = { ...what, change: { lines: [], above: 0, below: 2 } }
  expect(await call('applyChange', 'u', { ...wide, change: { ...wide.change, more: 1 } }, true)).toEqual({ done: true })
  const seen = [[['u', what, true], ['u', { ...what, nth: 2 }, false], ['u', wide, true]], [['u', 'abc', true], ['u', 'abc', false]]]
  expect([d.applyChange.mock.calls, d.approve.mock.calls]).toEqual(seen)

  const gone = { error: 'Esta MR ya no está en la lista: actualiza', fix: 'retry' }
  for (const bad of [null, undefined, 'x', {}, { ...what, thread: '../9' }, { ...what, comment: 8 }, { ...what, comment: '' }, { ...what, head: 'a/b' }, { ...what, nth: -1 }, { ...what, nth: 0.5 }, { ...what, nth: '0' }, { ...what, change: undefined }, { ...what, change: { lines: 'a' } }, { ...what, change: { lines: [1] } }, { ...what, change: { lines: [], above: 1 } }, { ...what, change: { lines: [], below: 1 } }, { ...what, change: { lines: [], above: -1, below: 0 } }, { ...what, change: { lines: [], above: 0, below: 0.5 } }]) expect(await call('applyChange', 'u', bad, true)).toEqual(gone)
  expect(await call('applyChange', 7, what, true)).toEqual(gone)
  for (const a of [[7, 'abc'], ['u', 7], ['u', 'x y'], ['u', '']]) expect(await call('approve', ...a, true)).toEqual(gone)
  expect([d.applyChange.mock.calls, d.approve.mock.calls]).toEqual(seen)
})

it('the two things done in your name ask for the mr to be listed', async () => {
  const acts = createActs({ list: () => undefined, target: () => undefined } as unknown as Parameters<typeof createActs>[0])
  const gone = { error: 'Esta MR ya no está en la lista: actualiza', fix: 'retry' }
  expect(await acts.approve('u', 'abc', true)).toEqual(gone)
  expect(await acts.applyChange('u', { thread: 'd1', comment: '8', nth: 0, head: 'abc', change: { lines: [] } }, true)).toEqual(gone)
})

it('the channels of a branch give the id as a text', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const b = { branches: vi.fn(async () => []), branch: vi.fn(async () => null), updateBranch: vi.fn(async () => ({ error: 'u' })), solveBranch: vi.fn(async () => ({ error: 's' })) }
  const [start, commits] = [vi.fn(), vi.fn()]
  serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, { newMr: { start }, looks: { commits } } as unknown as Parameters<typeof serveTalk>[1], b)
  on.get('atril:mr:newStart')!({}, 'a')
  expect(start.mock.calls).toEqual([['a']])
  on.get('atril:mr:commits')!({}, 'u')
  expect(commits.mock.calls).toEqual([['u']])
  const call = (ch: string, ...a: unknown[]) => on.get(`atril:mr:${ch}`)!({}, ...a)
  expect([await call('branches'), await call('branch', 'a'), await call('updateBranch', 'a'), await call('solveBranch', 7)]).toEqual([[], null, { error: 'u' }, { error: 's' }])
  expect([b.branch.mock.calls, b.updateBranch.mock.calls, b.solveBranch.mock.calls]).toEqual([[['a']], [['a']], [['7']]])
})
