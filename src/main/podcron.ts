const DAY = 86_400_000
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC']
const DAYS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const NAMED: Record<string, string> = { '@yearly': '0 0 1 1 *', '@annually': '0 0 1 1 *', '@monthly': '0 0 1 * *', '@weekly': '0 0 * * 0', '@daily': '0 0 * * *', '@midnight': '0 0 * * *', '@hourly': '0 * * * *' }

interface Field {
  has: Set<number>
  /** It said any: then the other of the two days decides alone. */
  any: boolean
}

/** One field; undefined when it is not understood. */
function field(text: string, min: number, max: number, names: string[] = []): Field | undefined {
  const has = new Set<number>()
  let any = false
  const value = (v: string): number => {
    const named = names.indexOf(v.toUpperCase())
    return named >= 0 ? named + min : /^\d+$/.test(v) ? Number(v) : NaN
  }
  for (const part of text.split(',')) {
    const [range, step = '1', ...more] = part.split('/') as [string, ...string[]]
    const [from, to, ...rest] = range.split('-') as [string, ...string[]]
    const all = range === '*' || range === '?'
    const first = all ? min : value(from)
    const last = all ? max : to !== undefined ? value(to) : part.includes('/') ? max : first
    const by = value(step)
    if (more.length + rest.length > 0 || !(first >= min && last <= max && first <= last && by >= 1)) return undefined
    for (let n = first; n <= last; n += by) has.add(n)
    any ||= all && by === 1
  }
  return { has, any }
}

/** How far the clock of a zone is from UTC at a moment. */
function clockOf(zone: string): (at: number) => number {
  const f = new Intl.DateTimeFormat('en-US', { timeZone: zone, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric' })
  return (at) => {
    const p = Object.fromEntries(f.formatToParts(at).map(({ type, value }) => [type, Number(value)])) as Record<string, number>
    return Date.UTC(p['year']!, p['month']! - 1, p['day'], p['hour'], p['minute']) - Math.floor(at / 60_000) * 60_000
  }
}

/** P91: the last time a timetable was due after one moment and up to another; null when none was, undefined when it is not understood. */
export function lastDue(schedule: string, zone: string, after: number, upTo: number): number | null | undefined {
  const fields = (NAMED[schedule.trim()] ?? schedule).trim().split(/\s+/)
  if (fields.length !== 5) return undefined
  const [minutes, hours, dates, months, days] = [field(fields[0]!, 0, 59), field(fields[1]!, 0, 23), field(fields[2]!, 1, 31), field(fields[3]!, 1, 12, MONTHS), field(fields[4]!, 0, 6, DAYS)]
  if (!minutes || !hours || !dates || !months || !days) return undefined
  let clock: (at: number) => number
  try {
    clock = clockOf(zone)
  } catch {
    return undefined
  }
  const down = (f: Field): number[] => [...f.has].sort((a, b) => b - a)
  const times = down(hours).flatMap((h) => down(minutes).map((m) => (h * 60 + m) * 60_000))
  // By days of that zone's calendar, written as if they were UTC.
  for (let day = Math.floor((upTo + clock(upTo)) / DAY) * DAY; day > after - 2 * DAY; day -= DAY) {
    const d = new Date(day)
    const [byDate, byDay] = [dates.has.has(d.getUTCDate()), days.has.has(d.getUTCDay())]
    if (!months.has.has(d.getUTCMonth() + 1) || !(dates.any || days.any ? byDate && byDay : byDate || byDay)) continue
    // The day the clock changes has two; the greater gives the first of an hour that comes twice.
    const offsets = [...new Set([clock(day - DAY), clock(day + 2 * DAY)])].sort((a, b) => b - a)
    for (const time of times) {
      const at = offsets.map((o) => [day + time - o, o] as const).find(([t, o]) => clock(t) === o)?.[0]
      if (at === undefined || at > upTo) continue
      return at > after ? at : null
    }
  }
  return null
}
