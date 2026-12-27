import { getEventListeners } from 'node:events'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Asked } from '../../preload/api'
import { createLeave, type Ask } from './leave'

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

function register() {
  const shown: Asked[][] = []
  const tell = vi.fn()
  const leave = createLeave({ changed: (l) => void shown.push(l), tell })
  const ask = (over: Partial<Ask> = {}) => leave.ask({ title: 'Merge an MR', args: { mr: 'u' }, run: async () => 'ok', ...over })
  return { leave, ask, shown, tell }
}

it('it is done after the yes and only once', async () => {
  const { leave, ask, shown } = register()
  const run = vi.fn(async () => ({ ok: true }))
  const id = ask({ run })!
  const answered = leave.wait(id)
  await vi.advanceTimersByTimeAsync(1000)
  expect(run).not.toHaveBeenCalled()
  // The same again is the same request; another thing is another.
  expect(ask({ run: async () => 'twice' })).toBe(id)
  const other = ask({ args: { mr: 'v' } })
  expect([id, other]).toEqual([1, 2])
  expect(other).not.toBe(id)
  expect(ask({ title: 'Approve an MR' })).not.toBe(id)
  expect(ask({ seen: { head: 'b' } })).not.toBe(id)
  expect(leave.answer(id, true)).toBe(true)
  expect(leave.answer(id, true)).toBe(false)
  expect(await answered).toEqual({ done: { ok: true } })
  expect(run).toHaveBeenCalledTimes(1)
  expect(shown.at(-1)!.map((a) => a.id)).not.toContain(id)
  // Once answered, asking again is a new one.
  expect(ask()).not.toBe(id)
})

it('what changed since it was seen is not done', async () => {
  const { leave, ask, shown } = register()
  const run = vi.fn(async () => 'ok')
  let head = 'a'
  const look = async (): Promise<unknown> => ({ head })
  const first = ask({ seen: { head: 'a' }, look, run })!
  head = 'b'
  leave.answer(first, true)
  expect(await leave.wait(first)).toEqual({ refused: 'changed' })
  expect(run).not.toHaveBeenCalled()
  expect(shown.at(-1)).toEqual([expect.objectContaining({ id: first, failed: 'changed' })])
  // Read, it goes away.
  expect(leave.answer(first, false)).toBe(true)
  expect(leave.list()).toEqual([])
  const second = ask({ seen: { head: 'b' }, look, run })!
  leave.answer(second, true)
  expect(await leave.wait(second)).toEqual({ done: 'ok' })
})

it('without a yes nothing is done', async () => {
  const { leave, ask, shown } = register()
  const run = vi.fn(async () => 'ok')
  const no = ask({ args: { n: 1 }, run })!
  leave.answer(no, false)
  expect(await leave.wait(no)).toEqual({ refused: 'person' })
  const late = ask({ args: { n: 2 }, run })!
  await vi.advanceTimersByTimeAsync(10 * 60_000 - 1)
  expect(leave.list()).toHaveLength(1)
  await vi.advanceTimersByTimeAsync(1)
  expect(await leave.wait(late)).toEqual({ refused: 'late' })
  expect(leave.answer(late, true)).toBe(false)
  const off = [3, 4].map((n) => ask({ args: { n }, run })!)
  leave.shut()
  for (const id of off) expect(await leave.wait(id)).toEqual({ refused: 'off' })
  expect(shown.at(-1)).toEqual([])
  expect(run).not.toHaveBeenCalled()
})

it('the one who asked can come back for the answer', async () => {
  const { leave, ask } = register()
  let finish!: (v: string) => void
  const id = ask({ run: () => new Promise((yes) => (finish = yes)) })!
  const first = leave.wait(id)
  await vi.advanceTimersByTimeAsync(50_000)
  expect(await first).toEqual({ asked: id, state: 'waits' })
  leave.answer(id, true)
  await vi.advanceTimersByTimeAsync(0)
  const second = leave.wait(id, 100)
  await vi.advanceTimersByTimeAsync(100)
  expect(await second).toEqual({ asked: id, state: 'doing' })
  // Who goes away does not keep waiting.
  const gone = new AbortController()
  const third = leave.wait(id, 50_000, gone.signal)
  gone.abort()
  expect(await third).toEqual({ asked: id, state: 'doing' })
  // Nothing is left of a wait that ended.
  expect([vi.getTimerCount(), getEventListeners(gone.signal, 'abort')]).toEqual([0, []])
  finish('there')
  await vi.advanceTimersByTimeAsync(0)
  expect(await leave.wait(id)).toEqual({ done: 'there' })
  await vi.advanceTimersByTimeAsync(10 * 60_000 - 1)
  expect(await leave.wait(id)).toEqual({ done: 'there' })
  await vi.advanceTimersByTimeAsync(1)
  expect(await leave.wait(id)).toBeUndefined()
  expect(await leave.wait(999)).toBeUndefined()
  // What needs no leave can also take long.
  const free = leave.begin(async () => 'free')
  expect(free).toBe(2)
  expect(leave.list()).toEqual([])
  expect(await leave.wait(free)).toEqual({ done: 'free' })
  await expect(leave.wait(leave.begin(() => Promise.reject(new Error('no'))))).rejects.toThrow('no')
})

it('the person is told', async () => {
  const { leave, ask, shown, tell } = register()
  const id = ask({ args: { mr: 'u', text: 'hello' }, seen: { title: 'x' } })!
  const asked = { id, title: 'Merge an MR', args: { mr: 'u', text: 'hello' }, seen: { title: 'x' }, at: Date.now() }
  expect(tell.mock.calls).toEqual([[asked]])
  expect([shown, leave.list()]).toEqual([[[asked]], [asked]])
  expect(leave.list()[0]).not.toHaveProperty('run')
  leave.answer(id, false)
  // Most of what is done answers nothing: that is no failure.
  const quiet = ask({ run: async () => undefined })!
  leave.answer(quiet, true)
  expect(await leave.wait(quiet)).toEqual({ done: undefined })
  expect(leave.list()).toEqual([])
  // What was let be done and failed is said, whichever way it failed.
  for (const [run, why] of [
    [async () => ({ error: 'not in the list' }), 'not in the list'],
    [() => Promise.reject(new Error('gone')), 'gone'],
    [() => Promise.reject('odd'), 'odd']
  ] as [() => Promise<unknown>, string][]) {
    const bad = ask({ run })!
    const end = leave.wait(bad).catch(() => 'threw')
    leave.answer(bad, true)
    await end
    expect(leave.list()).toEqual([expect.objectContaining({ id: bad, failed: why })])
    leave.answer(bad, false)
  }
})

it('it cannot be flooded', () => {
  const { leave, ask } = register()
  const ids = Array.from({ length: 20 }, (_, n) => ask({ args: { n } }))
  expect(ids).not.toContain(undefined)
  expect(ask({ args: { n: 20 } })).toBeUndefined()
  leave.answer(ids[0]!, false)
  expect(ask({ args: { n: 20 } })).toBeDefined()
})
