import { afterEach, describe, expect, it, vi } from 'vitest'
import { turn, until } from './wait'

afterEach(() => void vi.useRealTimers())

describe('waits', () => {
  it('until answers what it was waiting for', async () => {
    let n = 0
    expect(await until(() => ++n, (v) => v === 3)).toBe(3)
    expect(n).toBe(3)
    // Truthy when no condition is given, and a reading may be a promise.
    expect(await until(async () => (++n > 4 ? 'here' : ''))).toBe('here')
  })

  it('until says what it last saw', async () => {
    // Its own clock: on a busy Mac 30 real ms go by before the second reading.
    let n = 0
    let ms = 0
    await expect(until(() => `reading ${++n}`, () => false, { ms: 30, every: 1, now: () => (ms += 10) })).rejects.toThrow('nothing after 30 ms; last seen: "reading 4"')
    // With no limit named, it is 15 s: still waiting just before, over just after.
    let now = 0
    const clock = vi.fn(() => now)
    let failed = ''
    const long = until(() => 'no', () => false, { every: 1, now: clock }).catch((e: Error) => (failed = e.message))
    now = 14_999
    await until(() => clock.mock.calls.length > 20, Boolean, { ms: Infinity, every: 1 })
    expect(failed).toBe('')
    now = 15_001
    await long
    expect(failed).toBe('nothing after 15000 ms; last seen: "no"')
  })

  it('a held clock does not hold a wait', async () => {
    vi.useFakeTimers()
    let ran = false
    void Promise.resolve().then(() => Promise.resolve()).then(() => (ran = true))
    await turn()
    expect(ran).toBe(true)
    let n = 0
    expect(await until(() => ++n, (v) => v === 3)).toBe(3)
    await expect(until(() => 'no', () => false, { ms: 10, every: 1 })).rejects.toThrow('nothing after 10 ms')
  })
})
