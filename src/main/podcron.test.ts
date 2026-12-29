import { expect, it } from 'vitest'
import { lastDue } from './podcron'

const at = (iso: string): number => Date.parse(iso)
/** What was last due up to a moment, since long before. */
const due = (schedule: string, upTo: string, zone = 'UTC', after = '2020-01-01T00:00:00Z'): string | null | undefined => {
  const t = lastDue(schedule, zone, at(after), at(upTo))
  return typeof t === 'number' ? new Date(t).toISOString().slice(0, 16) : t
}

it('when a task was due', () => {
  // 27 December 2026 is a Sunday.
  const now = '2026-12-27T10:07:30Z'
  const cases: [string, string | null][] = [
    ['* * * * *', '2026-12-27T10:07'],
    ['*/15 * * * *', '2026-12-27T10:00'],
    ['8/20 * * * *', '2026-12-27T09:48'],
    ['7 10 * * *', '2026-12-27T10:07'],
    ['8 10 * * *', '2026-12-26T10:08'],
    ['0 3 * * *', '2026-12-27T03:00'],
    ['  30   1,22  * * * ', '2026-12-27T01:30'],
    ['0 9-17/4 * * *', '2026-12-27T09:00'],
    ['0 0 * * mon-FRI', '2026-12-25T00:00'],
    ['0 0 * * 6', '2026-12-26T00:00'],
    ['0 0 1 */3 *', '2026-10-01T00:00'],
    ['0 0 29 feb ?', '2024-02-29T00:00'],
    ['0 0 31 2 *', null],
    // Of both days one is enough, unless one of them says any.
    ['0 0 24 * 1', '2026-12-24T00:00'],
    ['0 0 1-31/1 * 1', '2026-12-27T00:00'],
    ['0 0 */2 * 0', '2026-12-27T00:00'],
    ['0 0 */1 * 5', '2026-12-25T00:00'],
    ['@hourly', '2026-12-27T10:00'],
    ['@daily', '2026-12-27T00:00'],
    ['@midnight', '2026-12-27T00:00'],
    ['@weekly', '2026-12-27T00:00'],
    ['@monthly', '2026-12-01T00:00'],
    ['@yearly', '2026-01-01T00:00'],
    ['@annually', '2026-01-01T00:00'],
    ['  @daily  ', '2026-12-27T00:00'],
    // The first of its names, and a step is not any.
    ['0 0 * * sun', '2026-12-27T00:00'],
    ['0 0 1 jan *', '2026-01-01T00:00'],
    ['0 0 */2 * 1', '2026-12-27T00:00']
  ]
  for (const [schedule, last] of cases) expect(due(schedule, now), schedule).toBe(last)
  // Not what was due before, nor at that very moment.
  expect([due('0 3 * * *', now, 'UTC', '2026-12-27T03:00:00Z'), due('0 3 * * *', now, 'UTC', '2026-12-27T02:59:59Z')]).toEqual([null, '2026-12-27T03:00'])
  expect(due('7 10 * * *', '2026-12-27T10:07:00Z')).toBe('2026-12-27T10:07')
  // By the clock of its zone.
  expect(due('0 3 * * *', now, 'Europe/Madrid')).toBe('2026-12-27T02:00')
  expect(due('0 23 * * 6', now, 'America/New_York')).toBe('2026-12-27T04:00')
  expect(due('0 1 28 12 *', '2026-12-27T14:00:00Z', 'Pacific/Kiritimati', '2026-01-01T00:00:00Z')).toBe('2026-12-27T11:00')
  // The hour that does not exist is not due; the one that comes twice, the first time.
  expect(due('30 2 * * *', '2026-03-29T12:00:00Z', 'Europe/Madrid')).toBe('2026-03-28T01:30')
  expect(due('30 2 * * *', '2026-10-25T12:00:00Z', 'Europe/Madrid')).toBe('2026-10-25T00:30')
  expect(due('30 4 * * *', '2026-10-25T12:00:00Z', 'Europe/Madrid')).toBe('2026-10-25T03:30')
  for (const odd of ['', '* * * *', '* * * * * *', '@every 5m', '60 * * * *', '* 24 * * *', '* * 0 * *', '* * * 13 *', '* * * * 7', '* * L * *', '5-1 * * * *', '*/0 * * * *', '1-2-3 * * * *', '1/2/3 * * * *', 'x * * * *', '* * * * MON#2', '-1 * * * *', '1, * * * *', '+5 * * * *', '1.5 * * * *', '5. * * * *']) expect(due(odd, now), odd).toBeUndefined()
  expect(due('* * * * *', now, 'Mars/Base')).toBeUndefined()
})
