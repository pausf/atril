import { useCallback, useEffect, useState } from 'react'
import type { Notice, NoticeKind, PodsAsked } from '../../preload/api'
import { claudeFailed, localiseActivity } from '../../preload/activity-i18n'
import { podNews, podTarget } from '../../preload/pods-i18n'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT, type T } from '../ui'
import { ScreenHeader } from '../components/ScreenHeader'

/** V14: the filter's order; only the kinds stored show. */
const KINDS: readonly NoticeKind[] = ['ask', 'done', 'stuck', 'stopped', 'idle', 'radar', 'qa', 'agent', 'review', 'comment', 'ci', 'cipass', 'following', 'opened', 'merged', 'closed', 'gone', 'quota', 'auto', 'bot', 'leave', 'pod']

export interface NoticesState {
  items: Notice[]
  unread: number
  markRead: (ids: string[] | 'all') => void
}

const AGENT: ReadonlySet<NoticeKind> = new Set(['ask', 'done', 'idle', 'stuck', 'agent'])
/** V20: a workspace's unread agent notices count once; every other unread notice counts itself. */
export function badgeCount(items: Notice[]): number {
  const unread = items.filter((n) => !n.read)
  const waiting = new Set(unread.filter((n) => AGENT.has(n.kind) && n.workspaceId).map((n) => n.workspaceId))
  return waiting.size + unread.filter((n) => !(AGENT.has(n.kind) && n.workspaceId)).length
}

// One reader for the whole app: the rail counter and the screen share it.
export function useNotices(): NoticesState {
  const [items, setItems] = useState<Notice[]>([])
  useEffect(() => {
    let live = true
    void window.atril.notices.list().then((l) => live && setItems(l), () => undefined)
    const off = window.atril.notices.onChange(setItems)
    return () => {
      live = false
      off()
    }
  }, [])
  const markRead = useCallback((ids: string[] | 'all') => {
    void window.atril.notices.markRead(ids).then(setItems, () => undefined)
  }, [])
  return { items, unread: badgeCount(items), markRead }
}

/** V6: where a notice leads; `forge` opens the MR in the browser, `close` the work's close confirmation (V15). */
export type NoticeTarget = { kind: 'mr'; url: string } | { kind: 'forge'; url: string } | { kind: 'workspace'; id: string } | { kind: 'qa'; id: string } | { kind: 'close'; id: string } | { kind: 'auto'; id: string } | { kind: 'bot'; id: string } | ({ kind: 'pod' } & PodsAsked)

export function noticeTarget(n: Notice): NoticeTarget | null {
  if (n.kind === 'merged' || n.kind === 'closed' || n.kind === 'gone') return n.url ? { kind: 'forge', url: n.url } : null
  if (n.kind === 'auto') return { kind: 'auto', id: String(n.vars!['run']) }
  if (n.kind === 'bot') return { kind: 'bot', id: String(n.vars!['bot']) }
  if (n.kind === 'pod') return podTarget(n)
  if (n.url) return { kind: 'mr', url: n.url }
  if (!n.workspaceId) return null
  return n.kind === 'qa' ? { kind: 'qa', id: n.workspaceId } : { kind: 'workspace', id: n.workspaceId }
}

/** W1196: a permission arrives as an `ask` whose stored detail is Claude Code's own permission line (as activity-i18n reads it). */
export const PERMISSION = 'Te pregunta: Claude needs your permission' // i18n-ignore: matches the stored hook text, never shown
const isPermission = (n: Notice): boolean => n.kind === 'ask' && (n.detail?.startsWith(PERMISSION) ?? false)

/** V14: a work's notice reads as a sentence about it; an MR's shows its title. */
function line(t: T, n: Notice): string {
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

/** `open` answers with what to say when the notice's MR or workspace is gone, else null. */
export function Notices({ notices, open }: { notices: NoticesState; open: (to: NoticeTarget) => string | null }) {
  const t = useT()
  const [filter, setFilter] = useState<NoticeKind | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [closable, setClosable] = useState<Record<string, string>>({})
  const locale = useLocale()
  const label = labels(t)
  // V15: main says which merged or closed MR still has a work open on its branch.
  const ends = notices.items
    .filter((n) => n.kind === 'merged' || n.kind === 'closed')
    .map((n) => n.id)
    .join(' ')
  useEffect(() => {
    let live = true
    const ids = ends ? ends.split(' ') : []
    void Promise.all(ids.map((id) => window.atril.notices.closable(id).then((ws) => [id, ws] as const, () => [id, null] as const))).then(
      (pairs) => live && setClosable(Object.fromEntries(pairs.filter((p): p is readonly [string, string] => p[1] !== null)))
    )
    return () => {
      live = false
    }
  }, [ends])
  const kinds = KINDS.filter((k) => notices.items.some((n) => n.kind === k))
  const shown = [...notices.items].sort((a, b) => b.at - a.at).filter((n) => !filter || n.kind === filter)
  const pick = (n: Notice): void => {
    if (!n.read) notices.markRead([n.id])
    const to = noticeTarget(n)
    setSaid(to && open(to))
  }
  return (
    <section className="tasks-screen notices" data-tour="notices">
      <ScreenHeader title={t('Notices')} lead={t('What changed in your MRs and your agents since last time.')}>
        {notices.items.length > 0 && (
          <button className="refresh" onClick={() => notices.markRead('all')} disabled={notices.unread === 0}>
            {t('Mark all read')}
          </button>
        )}
      </ScreenHeader>
      {notices.items.length > 0 && (
        <div className="seg notices-filter" role="group" aria-label={t('Filter by kind')}>
          <button type="button" aria-pressed={filter === null} onClick={() => setFilter(null)}>
            {t('All')}
          </button>
          {kinds.map((k) => (
            <button key={k} type="button" aria-pressed={filter === k} onClick={() => setFilter(k)}>
              {label[k]}
            </button>
          ))}
        </div>
      )}
      {said && (
        <p className="notice" role="status">
          {said}
        </p>
      )}
      {shown.length === 0 && <div className="empty">{t('Nothing yet. Here you will see agents that need you, MR reviews and comments, CI failures, finished QA runs and the pods you watch that go down.')}</div>}
      <ul className="notices-list" aria-label={t('Notices')}>
        {shown.map((n) => {
          const detail = n.kind === 'pod' ? podNews(t, n.title, n.vars, locale).body : !n.detail ? null : n.kind === 'bot' ? n.detail : n.kind === 'auto' ? n.detail.split('\n').join(' · ') : n.kind === 'ask' || n.kind === 'done' || n.kind === 'stuck' ? localiseActivity(n.detail, t) : null
          const ws = closable[n.id]
          return (
            <li key={n.id}>
              <button className={`mr-row notice-row${n.read ? '' : ' unread'}`} onClick={() => pick(n)}>
                <span className={`tag k-${n.kind}`}>{isPermission(n) ? t('Asks for permission') : claudeFailed(n.detail) ? label.stopped : n.vars?.['stuck'] ? t('Stuck') : n.vars?.['ahead'] ? t('Before it falls') : label[n.kind]}</span>
                <span className="s" title={n.title}>
                  {line(t, n)}
                  {detail && <span className="detail">{detail}</span>}
                  {n.kind === 'pod' && n.vars?.['looks'] && <span className="detail">{n.vars['looks']}</span>}
                </span>
                <span className="age">{ago(t, n.at / 1000, Date.now())}</span>
              </button>
              {ws && (
                <button type="button" className="btn notice-close" onClick={() => setSaid(open({ kind: 'close', id: ws }))}>
                  {t('Close its work')}
                </button>
              )}
            </li>
          )
        })}
      </ul>
    </section>
  )
}
