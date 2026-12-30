import { useCallback, useEffect, useState } from 'react'
import type { Notice, NoticeKind, PodsAsked } from '../../preload/api'
import { labels, noticeWords } from '../../preload/notice-words'
import { podTarget } from '../../preload/pods-i18n'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT } from '../ui'
import { ScreenHeader } from '../components/ScreenHeader'
import { Blank } from '../components/Blank'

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
  // The last of its kind gone, its filter would leave a page with nothing and no way back in sight.
  if (filter && !kinds.includes(filter)) setFilter(null)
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
      <ul className="notices-list" aria-label={t('Notices')}>
        {shown.map((n) => {
          const { tag, words, detail } = noticeWords(t, n, locale)
          const ws = closable[n.id]
          return (
            <li key={n.id}>
              <button className={`mr-row notice-row${n.read ? '' : ' unread'}`} onClick={() => pick(n)}>
                <span className={`tag k-${n.kind}`}>{tag}</span>
                <span className="s" title={n.title}>
                  {words}
                  {detail && <span className="detail">{detail}</span>}
                  {n.vars?.['looks'] && <span className="detail">{n.vars['looks']}</span>}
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
