import { isMainThread } from 'node:worker_threads'
import { expect, it } from 'vitest'
import type { When } from './api'
import { times } from './automation-times'

const at = (s: string): number => new Date(s).getTime()
const read = (when: When, since: string, to: string): string[] =>
  times(when, at(since), at(to)).map((x) => new Date(x).toLocaleString('sv-SE').slice(5, 16))

it('the times of a week', () => {
  const [mon, sun] = ['2026-12-28T00:00', '2027-01-03T23:59']
  expect(read({ every: 'weekdays', at: 9 }, mon, sun)).toEqual(['12-28 09:00', '12-29 09:00', '12-30 09:00', '12-31 09:00', '01-01 09:00'])
  expect(read({ every: 'week', day: 0, at: 18 }, mon, sun)).toEqual(['01-03 18:00'])
  expect(read({ every: 'week', day: 6, at: 8 }, mon, sun)).toEqual(['01-02 08:00'])
  // After the first moment, and up to the last.
  expect(read({ every: 'weekdays', at: 9 }, '2026-12-30T09:00', '2026-12-31T09:00')).toEqual(['12-31 09:00'])
  expect(read({ every: 'weekdays', at: 9 }, '2026-12-30T08:59', '2026-12-31T08:59')).toEqual(['12-30 09:00'])
  // From the day of its last run, whatever its hour.
  expect(read({ every: 'days', days: 2, at: 10 }, '2026-12-28T23:30', sun)).toEqual(['12-30 10:00', '01-01 10:00', '01-03 10:00'])
  expect(read({ every: 'days', days: 1, at: 10 }, '2026-12-28T01:00', '2026-12-30T10:00')).toEqual(['12-29 10:00', '12-30 10:00'])
  // What a damaged file may hold ends too.
  expect(times({ every: 'weekdays', at: 9 }, NaN, at(sun))).toEqual([])
  for (const days of [0, undefined, NaN]) expect(times({ every: 'days', days, at: 9 } as When, at(mon), at(sun))).toEqual([])
  for (const when of [{ every: 'hour' }, { on: 'ci' }, { free: 10 }] as When[]) expect(read(when, mon, sun)).toEqual([])
})

it.runIf(isMainThread)('an hour that a day does not have moves no other day', () => {
  const zone = process.env['TZ']
  process.env['TZ'] = 'Europe/Madrid'
  try {
    expect(read({ every: 'days', days: 1, at: 2 }, '2027-03-26T12:00', '2027-03-29T12:00')).toEqual(['03-27 02:00', '03-28 03:00', '03-29 02:00'])
  } finally {
    if (zone === undefined) delete process.env['TZ']
    else process.env['TZ'] = zone
  }
})
