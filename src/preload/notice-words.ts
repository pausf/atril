import { claudeFailed, localiseActivity } from './activity-i18n'
import type { Notice, NoticeKind } from './api'
import { podNews } from './pods-i18n'

type T = (text: string, vars?: Record<string, string | number>) => string

/** W1196: a permission arrives as an `ask` whose stored detail is Claude Code's own permission line (as activity-i18n reads it). */
export const PERMISSION = 'Te pregunta: Claude needs your permission' // i18n-ignore: matches the stored hook text, never shown
function isPermission(n: Notice): boolean {
  return n.kind === 'ask' && (n.detail?.startsWith(PERMISSION) ?? false)
}

/** V14: a work's notice reads as a sentence about it; an MR's shows its title. */
function lineOf(t: T, n: Notice): string {
  const work = n.title
  switch (n.kind) {
    case 'agent':
      return t('{branch} needs you', { branch: work })
    case 'ask':
      if (claudeFailed(n.detail)) return t('{work} has stopped', { work })
      return t('{work} asks you', { work })
    case 'done':
      return t('{work} finished its turn', { work })
    case 'stuck':
      return t('{work} is stuck', { work })
    case 'stopped':
      return t('{work} has stopped', { work })
    case 'idle':
      return t('{work} is waiting for you', { work })
    case 'radar':
      return t('{work} clashes with another work', { work })
    case 'qa':
      return t('QA finished in {work}', { work })
    case 'quota':
      if (n.vars?.['share'] !== undefined) return t('{work} has spent its share of the week', { work: String(n.vars['work']) })
      return t('Claude quota at 80 %')
    case 'leave':
      return t(n.title)
    case 'pod':
      return podNews(t, n.title, n.vars).title
    default:
      return n.title
  }
}

/** What each kind is called, here and in the card of an absence (V23). */
export const labels = (t: T): Record<NoticeKind, string> => ({
  review: t('Review requested'),
  comment: t('New comment'),
  ci: t('CI is failing'),
  following: t('New MR in what you follow'),
  opened: t('You opened an MR'),
  gone: t('No longer open'),
  agent: t('Agent'),
  cipass: t('CI passes again'),
  merged: t('MR merged'),
  closed: t('MR closed'),
  ask: t('Asks you something'),
  done: t('Finished its turn'),
  stuck: t('Stuck'),
  stopped: t('Has stopped'),
  idle: t('Waiting for you'),
  radar: t('Clashes with another work'),
  qa: t('QA finished'),
  quota: t('Claude quota'),
  pod: t('Pod down'),
  auto: t('Automation'),
  bot: t('Bot'),
  leave: t('Another AI asks for permission')
})

function detailOf(t: T, { kind, detail, title, vars }: Notice, lang: string): string | undefined {
  if (kind === 'pod') return podNews(t, title, vars, lang).body
  if (!detail) return undefined
  if (kind === 'bot') return detail
  if (kind === 'auto') return detail.split('\n').join(' · ')
  return kind === 'ask' || kind === 'done' || kind === 'stuck' ? localiseActivity(detail, t) : undefined
}
/** What a notice says, on the Mac and on a phone. */
export function noticeWords(t: T, n: Notice, lang: string): { tag: string; words: string; detail: string | undefined } {
  const kind = claudeFailed(n.detail) ? 'stopped' : n.vars?.['stuck'] ? 'stuck' : n.kind
  return { tag: isPermission(n) ? t('Asks for permission') : n.vars?.['ahead'] ? t('Before it falls') : labels(t)[kind], words: lineOf(t, n), detail: detailOf(t, n, lang) }
}
