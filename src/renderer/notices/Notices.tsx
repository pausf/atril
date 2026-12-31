import { useCallback, useEffect, useState, type ReactNode } from 'react'
import type { Notice, NoticeKind, PodsAsked } from '../../preload/api'
import { labels, noticeWords } from '../../preload/notice-words'
import { podTarget } from '../../preload/pods-i18n'
import { useLatestActivity } from '../agents'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT } from '../ui'
import { ScreenHeader } from '../components/ScreenHeader'
import { Blank } from '../components/Blank'
import { AgentCard, useAsking } from '../components/AgentCard'
import { dayOf, groupOf, summary, verb } from './diary'

/** V14: the filter's order; only the kinds stored show. */
const KINDS: readonly NoticeKind[] = ['ask', 'done', 'stuck', 'stopped', 'idle', 'radar', 'qa', 'agent', 'review', 'comment', 'ci', 'cipass', 'following', 'opened', 'merged', 'closed', 'gone', 'quota', 'auto', 'bot', 'leave', 'pod']

export interface NoticesState {
  items: Notice[]
  /** False until the first reading: nothing read is not nothing there. */
  loaded: boolean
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
  const [read, setItems] = useState<Notice[] | null>(null)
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
  const items = read ?? []
  return { items, loaded: read !== null, unread: badgeCount(items), markRead }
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

interface Props {
  notices: NoticesState
  /** Answers with what to say when the notice's MR or workspace is gone, else null. */
  open: (to: NoticeTarget) => string | null
  /** V30: the works that wait for the person; only with the dock, that tells the page as a diary. */
  waiting?: ReadonlySet<string> | undefined
}

export function Notices({ notices, open, waiting }: Props) {
  const t = useT()
  const [filter, setFilter] = useState<NoticeKind | null>(null)
  const [said, setSaid] = useState<string | null>(null)
  const [closable, setClosable] = useState<Record<string, string>>({})
  const locale = useLocale()
  const label = labels(t)
  const [asking, markAsking] = useAsking()
  const latest = useLatestActivity()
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
  // The last of its kind gone, its filter would leave a page with nothing and no way back in sight.
  if (filter && !kinds.includes(filter)) setFilter(null)
  const sorted = [...notices.items].sort((a, b) => b.at - a.at)
  const shown = sorted.filter((n) => !filter || n.kind === filter)
  const pick = (n: Notice): void => {
    if (!n.read) notices.markRead([n.id])
    const to = noticeTarget(n)
    setSaid(to && open(to))
  }
  const row = (n: Notice, card?: string): ReactNode => {
    const { tag, words, detail } = noticeWords(t, n, locale)
    const ws = closable[n.id]
    return (
      <li key={n.id} className={waiting && `is-${groupOf(n)}`}>
        <button className={`mr-row notice-row${n.read ? '' : ' unread'}`} onClick={() => pick(n)}>
          {waiting && <time dateTime={new Date(n.at).toISOString()}>{new Date(n.at).toLocaleTimeString(locale, { hour: 'numeric', minute: '2-digit' })}</time>}
          <span className={`tag k-${n.kind}`}>{tag}</span>
          <span className="s" title={n.title}>
            {words}
            {detail && !(card && asking.has(card)) && <span className="detail">{detail}</span>}
            {n.vars?.['looks'] && <span className="detail">{n.vars['looks']}</span>}
          </span>
          {waiting ? noticeTarget(n) && <span className="go">{verb(t, n)}</span> : <span className="age">{ago(t, n.at / 1000, Date.now())}</span>}
        </button>
        {ws && (
          <button type="button" className="btn notice-close" onClick={() => setSaid(open({ kind: 'close', id: ws }))}>
            {t('Close its work')}
          </button>
        )}
        {card && <AgentCard workspaceId={card} activityAt={latest[card]?.at} onShown={(on) => markAsking(card, on)} skipMultiSelect />}
      </li>
    )
  }
  /** V30, V33: by days, and each work that waits with its card once, in its newest. */
  const diary = (): ReactNode => {
    const days = new Map<string, ReactNode[]>()
    const carded = new Set<string>()
    for (const n of shown) {
      const own = AGENT.has(n.kind) && n.workspaceId && waiting!.has(n.workspaceId) && !carded.has(n.workspaceId) ? n.workspaceId : undefined
      if (own) carded.add(own)
      const day = dayOf(t, locale, n.at, Date.now())
      days.set(day, [...(days.get(day) ?? []), row(n, own)])
    }
    return [...days].map(([day, rows]) => (
      <section key={day} className="notices-day" aria-label={day}>
        <h2>{day}</h2>
        <ul className="notices-list">{rows}</ul>
      </section>
    ))
  }
  const told = waiting && notices.items.length > 0
  return (
    <section className={waiting ? 'tasks-screen notices diary' : 'tasks-screen notices'} data-tour="notices">
      <ScreenHeader title={told && notices.unread > 0 ? t('While you were away') : t('Notices')} lead={told ? summary(t, locale, sorted) : t('What changed in your MRs and your agents since last time.')}>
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
      {notices.loaded && notices.items.length === 0 && (
        <Blank
          icon="notices"
          title={t('What needs you, in one place')}
          example={[
            { title: t('Save the address for next time'), sub: t('The agent asks you a question'), tag: { text: label.agent, tone: 'k-agent' } },
            { title: t('New filter by brand'), sub: `shop-web · ${t('2 new comments')}`, tag: { text: label.comment, tone: 'k-comment' } },
            { title: t('Delivery date skips the holidays'), sub: `shop-web · ${t('The tests do not pass')}`, tag: { text: label.ci, tone: 'k-ci' } }
          ]}
        >
          <p>{t('Here you will be told of agents that need you, reviews and comments on your MRs, CI failures, finished QA runs and the pods you watch when they go down.')}</p>
        </Blank>
      )}
      {waiting ? (
        diary()
      ) : (
        <ul className="notices-list" aria-label={t('Notices')}>
          {shown.map((n) => row(n))}
        </ul>
      )}
    </section>
  )
}
