import type { AutomationDraft, When } from '../../preload/api'
import type { T } from '../ui'

/** Sunday, 3 January 2027, so that adding a Date's day gives that weekday. */
const dayName = (locale: string, day: number): string => new Date(2027, 0, 3 + day).toLocaleDateString(locale, { weekday: 'long' })
export const hourText = (at: number): string => `${at}:00`
/** Monday first. */
export const DAYS: readonly number[] = [1, 2, 3, 4, 5, 6, 0]

export const every = (t: T, locale: string, day: number): string => t('Every {day}', { day: dayName(locale, day) })

export function whenText(t: T, locale: string, w: When): string {
  if ('on' in w) return w.on === 'merged' ? t('When an MR is merged') : t('When CI turns red')
  if (w.every === 'hour') return t('Every hour')
  return w.every === 'weekdays' ? t('Monday to Friday at {time}', { time: hourText(w.at) }) : t('{every} at {time}', { every: every(t, locale, w.day), time: hourText(w.at) })
}

export interface Template extends AutomationDraft {
  /** What it does, in a line. */
  about: string
}
export interface TemplateGroup {
  title: string
  items: Template[]
}

export const about = (t: T, kind: AutomationDraft['kind']): string =>
  kind === 'repo'
    ? t('npm and Composer dependencies with holes, and MRs of yours that are red, in conflict or stuck')
    : t('Agents left waiting, commits that are only on this Mac and forgotten folders')

/** AU17: by what they are for; the free ones first. */
export function templates(t: T): TemplateGroup[] {
  const ask = (name: string, about: string, when: When, text: string): Template => ({ name, kind: 'ask', when, text, about })
  const free = (name: string, kind: 'repo' | 'stuck', when: When): Template => ({ name, kind, when, about: about(t, kind) })
  const weekdays = (at: number): When => ({ every: 'weekdays', at })
  const week = (day: number, at: number): When => ({ every: 'week', day, at })
  return [
    {
      title: t('Free'),
      items: [
        free(t('Repo health'), 'repo', weekdays(9)),
        free(t('Stuck works'), 'stuck', { every: 'hour' })
      ]
    },
    {
      title: t('Review the code'),
      items: [
        ask(t('Daily review'), t('Looks for bugs in what was merged since the last working day'), weekdays(8), t('Look at what was merged into the main branch since the morning of the last working day. Tell me the bugs you see, with the file and the line, and what has no test. If all is fine, say so in one line.')),
        ask(t('Security review'), t('Secrets, permissions and data that gets in unchecked'), week(1, 9), t('Look for security problems in what changed in the last seven days: secrets in the code, permissions nobody checks, data from outside used as it comes. Give me only the ones you can show, with the file, the line and how it would be abused.')),
        ask(t('What has no test'), t('The three places where a test is worth most'), week(3, 10), t('Find the three places in this project where a missing test is most dangerous. For each one, tell me what could break and the test you would write.')),
        ask(t('What is too slow'), t('Repeated queries, big loads and slow screens'), week(4, 10), t('Look for what makes this project slow: repeated queries, loads bigger than needed, work done on every screen. Give me at most five, the most worthwhile first, and how to measure each.'))
      ]
    },
    {
      title: t('Publish'),
      items: [
        ask(t('Release summary'), t('What goes into the next version, and its risk'), week(5, 10), t('Look at what has changed since the last published version. Tell me what goes into the next one, in words anyone can read, and what risk each thing has.')),
        ask(t('The week in five lines'), t('To tell the team on Friday'), week(5, 14), t('Sum up in five lines what was finished in this project this week, for somebody who does not code. No file names and no jargon.'))
      ]
    },
    {
      title: t('Keep it tidy'),
      items: [
        ask(t('Dependencies to update'), t('Which are worth it and what each one breaks'), week(1, 10), t('Look at which dependencies are behind. Tell me which are worth updating now, in what order, and what each one changes that affects this project. Do not update any.')),
        ask(t('Out-of-date docs'), t('What the docs say and the code no longer does'), week(2, 10), t('Compare the README and the docs with the code. Tell me what they say that is no longer true, with the line of each and the text you would put.')),
        ask(t('Code nobody uses'), t('Files, functions and dependencies to delete'), week(4, 9), t('Look for code nobody uses: files, functions, dependencies and options. Give me only what you are sure of, with how you checked it. Do not delete anything.')),
        ask(t('Forgotten to-dos'), t('The TODOs in the code, the ones that matter first'), week(2, 9), t('Gather the TODO and FIXME comments of this project. Tell me which still matter, which are already done and which can go, the most important first.'))
      ]
    },
    {
      title: t('When something happens'),
      items: [
        ask(t('Why CI failed'), t('Reads the failure and says what to change'), { on: 'ci' }, t('The CI of one of my MRs is red. If none is named below, take the newest one that is. Read its failure and tell me the cause and the smallest change that would fix it. Say if it looks like a test that fails now and then, and if you cannot read the failure say what is missing.')),
        ask(t('After merging'), t('What to watch and whom to tell'), { on: 'merged' }, t('One of my MRs has been merged. If none is named below, take the last one. Tell me what to watch once it is live, whom it affects and what was left for later.'))
      ]
    }
  ]
}
