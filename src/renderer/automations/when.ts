import type { AutomationDraft, When } from '../../preload/api'
import type { T } from '../ui'

/** Sunday, 3 January 2027, so that adding a Date's day gives that weekday. */
const dayName = (locale: string, day: number): string => new Date(2027, 0, 3 + day).toLocaleDateString(locale, { weekday: 'long' })
export const hourText = (at: number): string => `${at}:00`
/** Monday first. */
export const DAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 0]

export const every = (t: T, locale: string, day: number): string => t('Every {day}', { day: dayName(locale, day) })

export function whenText(t: T, locale: string, w: When): string {
  if ('on' in w) return w.on === 'merged' ? t('When an MR is merged') : t('When CI fails')
  if (w.every === 'hour') return t('Every hour')
  return w.every === 'weekdays' ? t('Monday to Friday at {time}', { time: hourText(w.at) }) : t('{every} at {time}', { every: every(t, locale, w.day), time: hourText(w.at) })
}

export interface Template extends AutomationDraft {
  /** What it does, in a line. */
  about: string
}

export const about = (t: T, kind: AutomationDraft['kind']): string =>
  kind === 'repo'
    ? t('Dependencies with holes, and MRs of yours that are red, in conflict or stuck')
    : t('Agents left waiting, commits that are only on this Mac and forgotten folders')

export const templates = (t: T): Template[] => [
  { name: t('Repo health'), kind: 'repo', when: { every: 'weekdays', at: 9 }, about: about(t, 'repo') },
  { name: t('Stuck works'), kind: 'stuck', when: { every: 'hour' }, about: about(t, 'stuck') },
  {
    name: t('Daily review'),
    kind: 'ask',
    when: { every: 'weekdays', at: 8 },
    text: t('Look at what was merged into the main branch since yesterday. Tell me the bugs you see, with the file and the line, and what has no test. If all is fine, say so in one line.'),
    about: t('Looks for bugs in what was merged yesterday')
  },
  {
    name: t('Release summary'),
    kind: 'ask',
    when: { every: 'week', day: 5, at: 10 },
    text: t('Look at what has changed since the last published version. Tell me what goes into the next one, in words anyone can read, and what risk each thing has.'),
    about: t('What goes into the next version, and its risk')
  }
]
