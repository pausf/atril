import { claudeFailed, localiseActivity } from '../../preload/activity-i18n'
import type { ActivityKind, ActivityLine, SubagentEntry } from '../../preload/api'
import { nameOf as subName, plain } from '../chat/Team'
import type { T } from '../ui'

export interface Told {
  work: string
  /** Absent for the work's own. */
  sub?: { id: string; name: string }
  kind: ActivityKind | 'answer'
  at: number
  text: string
}

const KEPT = 80
const TOLD: ActivityKind[] = ['prompt', 'says', 'asks', 'stuck']

/** The words in the language worn, without who is being quoted: the line says that. */
function words(text: string, t: T): string {
  const said = localiseActivity(text, t)
  const prefix = [t('Claude says: {detail}', { detail: '' }), t('You wrote: {detail}', { detail: '' }), t('Asks you: {detail}', { detail: '' })].find((p) => said.startsWith(p))
  return prefix ? said.slice(prefix.length) : said
}

const speaker = (l: Told): string => (l.kind === 'prompt' ? 'me' : (l.sub?.id ?? ''))

/** W1840: what matters of what the works say, the oldest first. `team`: what each subagent said, by work and id. */
export function heard(works: string[], lines: Record<string, ActivityLine[]>, subs: Record<string, SubagentEntry[]>, team: Record<string, Record<string, string>>, t: T): Told[] {
  const all = works
    .flatMap((work) => [
      // Activity comes newest first.
      ...[...(lines[work] ?? [])]
        .reverse()
        .filter((l) => TOLD.includes(l.kind) || (l.kind === 'fail' && claudeFailed(l.text)))
        .map((l): Told => ({ work, kind: l.kind, at: l.at, text: words(l.text, t) })),
      ...(subs[work] ?? []).flatMap((e): Told[] => {
        const text = plain(team[work]?.[e.id] ?? '')
        return e.endedAt !== undefined && text ? [{ work, sub: { id: e.id, name: subName(e) }, kind: 'answer', at: e.endedAt, text }] : []
      })
    ])
    // Stable: within one second they stay as put together above.
    .sort((a, b) => Math.floor(a.at) - Math.floor(b.at))
  return all
    .filter((l, i) => {
      const was = all[i - 1]
      return !was || was.text !== l.text || was.work !== l.work || speaker(was) !== speaker(l)
    })
    .slice(-KEPT)
}
