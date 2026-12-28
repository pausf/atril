import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { AgentState, Notice, NoticeKind, WorkspaceView } from '../../preload/api'
import { claudeFailed } from '../../preload/activity-i18n'
import { labels, PERMISSION } from '../../preload/notice-words'
import { stateOf } from '../agents'
import { ago } from '../flow/ActivityFeed'
import { nameOf } from '../projects'
import { useT, type T } from '../ui'
import type { NoticeTarget } from './Notices'

/** The same as main's W891: a shorter look elsewhere is not an absence. */
const AWAY_MS = 10 * 60_000
const ROWS = 6
type Group = 'wait' | 'bad' | 'done'
type Row = { key: string; group: Group; name: string; what: string; to: NoticeTarget; ids: string[] }
export type Absence = { since: number; ids: ReadonlySet<string> }

const WORK: ReadonlySet<NoticeKind> = new Set(['ask', 'agent', 'done', 'idle', 'stuck', 'stopped', 'qa'])
const MR: Partial<Record<NoticeKind, Group>> = { review: 'wait', comment: 'wait', ci: 'bad', cipass: 'done', merged: 'done' }
const RANK: readonly (Group | undefined)[] = ['wait', 'bad', 'done']

/** V22: what was stored, and nobody read, while the window was not in front.
 *  ponytail: leaving with the window in front and the Mac unlocked is not seen; a timer on the last key or click would. */
export function useAbsence(items: Notice[]): [Absence | null, () => void] {
  const [absence, setAbsence] = useState<Absence | null>(null)
  const now = useRef(items)
  now.current = items
  useEffect(() => {
    let left: number | null = null
    const leave = (): void => {
      left = Date.now()
    }
    const come = (): void => {
      const from = left
      left = null
      if (from === null || Date.now() - from < AWAY_MS) return
      const fresh = now.current.filter((n) => !n.read && n.at >= from).map((n) => n.id)
      setAbsence((was) => ({ since: was?.since ?? from, ids: new Set([...(was?.ids ?? []), ...fresh]) }))
    }
    window.addEventListener('blur', leave)
    window.addEventListener('focus', come)
    return () => {
      window.removeEventListener('blur', leave)
      window.removeEventListener('focus', come)
    }
  }, [])
  return [absence, useCallback(() => setAbsence(null), [])]
}

/** V23: one row per work and per MR, by how each is now. */
function rowsOf(t: T, notices: Notice[], workspaces: WorkspaceView[], states: Record<string, AgentState>): Row[] {
  const label = labels(t)
  // One listing can tell two things of an MR at the same moment: what waits goes before what failed.
  const newest = notices.filter((n) => (n.url ? MR[n.kind] : WORK.has(n.kind))).sort((a, b) => b.at - a.at || RANK.indexOf(MR[a.kind]) - RANK.indexOf(MR[b.kind]))
  const keyOf = (n: Notice): string | undefined => n.url ?? n.workspaceId
  return [...new Set(newest.map(keyOf))].flatMap((key): Row[] => {
    const mine = newest.filter((n) => keyOf(n) === key)
    const ids = mine.map((n) => n.id)
    const last = mine[0]!
    if (last.url) return [{ key: last.url, group: MR[last.kind]!, name: last.title, what: label[last.kind], to: { kind: last.kind === 'merged' ? 'forge' : 'mr', url: last.url }, ids }]
    const ws = workspaces.find((w) => w.id === key)
    if (!ws) return []
    const row = (group: Group, what: string, kind: 'workspace' | 'qa' = 'workspace'): Row[] => [{ key: ws.id, group, name: nameOf(ws), what, to: { kind, id: ws.id }, ids }]
    const state = stateOf(states, ws)
    const fails = Number(mine.find((n) => n.kind === 'qa')?.vars?.['f'] ?? 0)
    if (state === 'needs-you' && claudeFailed(mine.find((n) => n.kind === 'ask')?.detail)) return row('bad', label.stopped)
    if (state === 'needs-you') return row('wait', mine.some((n) => n.detail?.startsWith(PERMISSION)) ? t('Asks for permission') : label.ask)
    if (state === 'stopped') return row('bad', label.stopped)
    if (fails > 0) return row('bad', fails === 1 ? t('1 fails') : t('{f} fail', { f: fails }), 'qa')
    if (state === 'working' && mine.some((n) => n.kind === 'stuck')) return row('bad', label.stuck)
    if (state !== 'done' && state !== 'idle') return []
    return mine.every((n) => n.kind === 'qa') ? row('done', label.qa, 'qa') : row('done', label.done)
  })
}

/** V22–V25: what waits, what failed and what is finished since the person left. */
export function Back({
  absence,
  opened,
  items,
  workspaces,
  states,
  onOpen,
  onRead,
  onAll,
  onClose
}: {
  absence: Absence | null
  /** The work on screen; opening one by any way is having seen its row. */
  opened: string | null
  items: Notice[]
  workspaces: WorkspaceView[]
  states: Record<string, AgentState>
  /** What to say when it cannot be opened, as in Notices. */
  onOpen: (to: NoticeTarget) => string | null
  onRead: (ids: string[]) => void
  onAll: () => void
  onClose: () => void
}) {
  const t = useT()
  // The list of now, not a copy: a notice read or answered elsewhere takes its row away.
  const rows = absence ? rowsOf(t, items.filter((n) => !n.read && absence.ids.has(n.id)), workspaces, states) : []
  const [said, setSaid] = useState<string | null>(null)
  const on = rows.length > 0 ? absence : null
  useEffect(() => {
    if (absence && !on) onClose()
  }, [absence, on, onClose])
  const now = useRef({ rows, onRead })
  now.current = { rows, onRead }
  useEffect(() => {
    const seen = now.current.rows.find((r) => r.key === opened)
    if (seen) now.current.onRead(seen.ids)
  }, [opened])
  // It goes away under whoever pressed it: the focus goes to the screen's place in the rail, not to nowhere.
  const box = useRef<HTMLElement>(null)
  const within = box.current?.contains(document.activeElement) ?? false
  useLayoutEffect(() => {
    if (within && document.activeElement === document.body) (box.current?.querySelector('button') ?? document.querySelector<HTMLElement>('.rail [aria-current="page"]'))?.focus()
  })
  // Always there, so that a screen reader hears it fill.
  const told = (
    <p className="sr-only" aria-live="polite">
      {on && t('While you were away')}
    </p>
  )
  if (!on) return told
  const groups: [Group, string][] = [
    ['wait', t('They wait for you')],
    ['bad', t('Has failed@@back')],
    ['done', t('Has finished@@back')]
  ]
  const order = groups.flatMap(([g]) => rows.filter((r) => r.group === g))
  const shown = order.slice(0, ROWS)
  return (
    <>
    {told}
    <section
      className="away sumup"
      aria-label={t('While you were away')}
      ref={box}
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <div className="away-head">
        <b>{t('While you were away')}</b>
        <span className="m">{t('since {ago}', { ago: ago(t, on.since / 1000, Date.now()) })}</span>
      </div>
      {groups.map(([g, title]) => {
        const all = rows.filter((r) => r.group === g)
        const here = shown.filter((r) => r.group === g)
        if (here.length === 0) return null
        return (
          <div key={g} className="sumup-g" role="group" aria-label={title}>
            <h2>
              {title} <span className="m">{all.length}</span>
            </h2>
            {here.map((r) => (
              <button
                key={r.key}
                type="button"
                className="sumup-r"
                title={r.name}
                onClick={() => {
                  const why = onOpen(r.to)
                  setSaid(why)
                  if (!why) onRead(r.ids)
                }}
              >
                <b>{r.name}</b> <span className="m">{r.what}</span>
              </button>
            ))}
          </div>
        )
      })}
      {said && (
        <p className="m" role="status">
          {said}
        </p>
      )}
      <div className="sumup-foot">
        <button type="button" className="linklike" onClick={onAll}>
          {rows.length > ROWS ? t('and {n} more', { n: rows.length - ROWS }) : t('See notices')}
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => {
            onRead(rows.flatMap((r) => r.ids))
            onClose()
          }}
        >
          {t('Understood')}
        </button>
      </div>
    </section>
    </>
  )
}
