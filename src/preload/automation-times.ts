import type { When } from './api'

/** AU48: when it runs after `since` and up to `to`, in local time, each one on time; none for every hour, an event or the free room. */
export function times(when: When, since: number, to: number): number[] {
  if (!('at' in when)) return []
  const found: number[] = []
  const step = when.every === 'days' ? when.days : 1
  // A damaged file: it would never end.
  if (!(since < to) || !(step >= 1)) return []
  const d = new Date(since)
  // What counts its days begins on the next; the others may still run today.
  for (let ahead = when.every === 'days' ? step : 0; ; ahead += step) {
    // The calendar, not 24 h, and each day by itself, from noon, that every day has: an hour that one does not have moves no other.
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() + ahead, 12)
    const fits = when.every === 'days' || (when.every === 'week' ? day.getDay() === when.day : day.getDay() % 6 !== 0)
    day.setHours(when.at, 0, 0, 0)
    if (day.getTime() > to) return found
    if (fits && day.getTime() > since) found.push(day.getTime())
  }
}
