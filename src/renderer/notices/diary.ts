import { claudeFailed } from '../../preload/activity-i18n'
import type { Notice, NoticeKind } from '../../preload/api'
import type { T } from '../ui'

/** V32: what a notice means for the person. */
export type Group = 'waits' | 'failed' | 'finished' | 'news'
const GROUPS: Partial<Record<NoticeKind, Group>> = {
  ask: 'waits', agent: 'waits', idle: 'waits', review: 'waits', comment: 'waits', leave: 'waits', bot: 'waits', auto: 'waits', quota: 'waits',
  ci: 'failed', stuck: 'failed', stopped: 'failed', radar: 'failed', pod: 'failed',
  done: 'finished', cipass: 'finished', merged: 'finished', qa: 'finished'
}

export function groupOf(n: Notice): Group {
  if (claudeFailed(n.detail) || n.vars?.['stuck'] || (n.kind === 'qa' && Number(n.vars?.['f']) > 0)) return 'failed'
  if (n.kind === 'pod' && n.vars?.['ahead']) return 'waits'
  return GROUPS[n.kind] ?? 'news'
}

/** V32: what one opens it for. */
export function verb(t: T, n: Notice): string {
  const group = groupOf(n)
  if (group === 'failed') return t('See why')
  if (n.kind === 'ask' || n.kind === 'agent' || n.kind === 'idle' || n.kind === 'comment') return t('Answer')
  return n.kind === 'review' || n.kind === 'done' || n.kind === 'qa' ? t('Review') : t('Open')
}

/** V31: each work and each MR once, by its newest; newest first. */
export function summary(t: T, locale: string, sorted: Notice[]): string {
  const seen = new Set<string>()
  const by: Record<Group, number> = { waits: 0, failed: 0, finished: 0, news: 0 }
  for (const n of sorted) {
    const key = n.workspaceId ?? n.url ?? n.id
    if (n.read || seen.has(key)) continue
    seen.add(key)
    by[groupOf(n)]++
  }
  const { waits, failed, finished, news } = by
  const said = [
    waits > 0 && (waits === 1 ? t('1 thing waits for you') : t('{n} things wait for you', { n: waits })),
    failed > 0 && (failed === 1 ? t('1 has failed') : t('{n} have failed', { n: failed })),
    finished > 0 && (finished === 1 ? t('1 has finished') : t('{n} have finished', { n: finished }))
  ].filter((s) => s !== false)
  if (said.length) return `${new Intl.ListFormat(locale).format(said)}.`
  if (news === 0) return t('You are up to date.')
  return news === 1 ? t('There is 1 piece of news.') : t('There are {n} pieces of news.', { n: news })
}

/** V30: the local day a notice is of. */
export function dayOf(t: T, locale: string, at: number, now: number): string {
  const day = new Date(at)
  const before = new Date(now)
  if (day.toDateString() === before.toDateString()) return t('Today')
  before.setDate(before.getDate() - 1)
  if (day.toDateString() === before.toDateString()) return t('Yesterday')
  return day.toLocaleDateString(locale, { weekday: 'long', day: 'numeric', month: 'long' })
}
