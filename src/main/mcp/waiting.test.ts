import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { Notice } from '../../preload/api'
import { cleanTmp, tmp } from '../test-helpers'
import { createNotices } from '../notices'
import { createWaiting } from './waiting'

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  vi.useFakeTimers({ now: 1_000_000 })
})
afterEach(() => {
  vi.useRealTimers()
  cleanTmp()
  delete process.env['ATRIL_HOME']
})
const notice = (at: number, over: Partial<Notice> = {}): Notice => ({ id: `n${at}`, kind: 'stopped', at, read: false, title: 'PF-1', ...over })
function feed(...first: Notice[]) {
  let items = first
  const list = vi.fn(async () => items)
  const w = createWaiting(list)
  return { ...w, list, put: (...n: Notice[]) => ((items = [...n, ...items]), w.changed()) }
}
const later = (ms: number) => vi.advanceTimersByTimeAsync(ms)

it('a notice is told as it comes', async () => {
  const f = feed(notice(5, { url: 'https://x/1', kind: 'merged' }), notice(3), notice(1))
  // Those already there, the oldest first, in the Mac's words.
  expect(await f.wait(1)).toEqual({
    next: 5,
    notices: [
      { id: 'n3', kind: 'stopped', at: 3, read: false, title: 'PF-1 se ha parado', body: 'Su terminal se ha cerrado.' },
      { id: 'n5', kind: 'merged', at: 5, read: false, title: 'MR fusionada', body: expect.any(String), url: 'https://x/1' }
    ]
  })
  // Without `after`, only what comes from then on, this very millisecond included.
  const told = vi.fn()
  void f.wait().then(told)
  await later(49_000)
  // A change that brings nothing new wakes nobody.
  f.changed()
  await later(0)
  expect(told).not.toHaveBeenCalled()
  f.put(notice(1_000_000, { workspaceId: 'w1' }))
  await later(0)
  expect(told).toHaveBeenCalledWith({ next: 1_000_000, notices: [expect.objectContaining({ id: 'n1000000', workspaceId: 'w1' })] })

  // With none, an empty list and the same `next`, at 50 s or at those said.
  const none = vi.fn()
  void f.wait(1_000_000).then(none)
  await later(49_999)
  expect(none).not.toHaveBeenCalled()
  await later(1)
  expect(none).toHaveBeenCalledWith({ notices: [], next: 1_000_000 })
  expect(await f.wait(1_000_000, 0)).toEqual({ notices: [], next: 1_000_000 })
  // The one who goes away is not waited for.
  const left = new AbortController()
  const gone = vi.fn()
  const forgotten = vi.spyOn(left.signal, 'removeEventListener')
  void f.wait(1_000_000, 50, left.signal).then(gone)
  await later(10)
  left.abort()
  await later(0)
  expect([gone.mock.calls.length, vi.getTimerCount(), forgotten.mock.calls.map((c) => c[0])]).toEqual([1, 0, ['abort', 'abort']])
})

it('none is lost between two calls', async () => {
  let changed = (): void => undefined
  const notices = createNotices(() => changed())
  const w = createWaiting(notices.list)
  changed = w.changed
  const quota = (pct: number) => notices.onQuota({ pct, window: 'fiveHour', resetsAt: '' })
  // Two in the same millisecond, one told before the other came.
  await quota(80)
  const first = await w.wait(0)
  expect(first.next).toBe(1_000_000)
  await quota(95)
  const second = await w.wait(first.next, 0)
  expect([first.notices.length, second.notices.map((n) => n.body)]).toEqual([1, [expect.stringContaining('95')]])
  // One that comes while the list is being read.
  let slow!: (n: Notice[]) => void
  const items = [notice(2_000_000)]
  const list = vi.fn(async () => items).mockImplementationOnce(() => new Promise((yes) => (slow = yes)))
  const s = createWaiting(list)
  const got = s.wait(1_500_000)
  s.changed()
  slow([])
  expect((await got).notices).toHaveLength(1)
})
