import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { burst } from './burst'

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

describe('burst', () => {
  it('a burst of pokes runs once, after the quiet wait or the max wait', () => {
    const fn = vi.fn()
    const poke = burst(fn, 200, 1000)
    // Pokes closer than the wait run once, 200 ms after the last.
    poke()
    vi.advanceTimersByTime(150)
    poke()
    vi.advanceTimersByTime(199)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(1)
    expect(fn).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(5000)
    expect(fn).toHaveBeenCalledTimes(1)

    // A steady stream still runs at the max wait, counted from the first poke, then starts over.
    fn.mockClear()
    for (let t = 0; t < 1000; t += 100) {
      poke()
      vi.advanceTimersByTime(100)
    }
    expect(fn).toHaveBeenCalledTimes(1)
    poke()
    vi.advanceTimersByTime(199)
    expect(fn).toHaveBeenCalledTimes(1)
    vi.advanceTimersByTime(1)
    expect(fn).toHaveBeenCalledTimes(2)
  })

  it('cancel drops a pending run and the next poke waits in full', () => {
    const fn = vi.fn()
    const poke = burst(fn, 200, 1000)
    for (let t = 0; t < 900; t += 100) {
      poke()
      vi.advanceTimersByTime(100)
    }
    poke.cancel()
    vi.advanceTimersByTime(5000)
    expect(fn).not.toHaveBeenCalled()
    // The max wait starts over: 900 ms of the cancelled burst do not count.
    poke()
    vi.advanceTimersByTime(150)
    poke()
    vi.advanceTimersByTime(150)
    expect(fn).not.toHaveBeenCalled()
    vi.advanceTimersByTime(50)
    expect(fn).toHaveBeenCalledTimes(1)
  })
})
