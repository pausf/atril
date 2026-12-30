import { useEffect, useRef, useState } from 'react'
import type { ActivityKind, ActivityLine } from '../../preload/api'
import { Icon, type IconName } from '../components/Icon'
import { useT, type T } from '../ui'
import { localiseActivity } from '../../preload/activity-i18n'

export const ACTIVITY_ICON: Record<ActivityKind, IconName> = {
  prompt: 'a-prompt',
  read: 'a-read',
  edit: 'a-edit',
  run: 'a-run',
  fail: 'a-fail',
  search: 'a-search',
  agent: 'a-agent',
  tool: 'a-tool',
  says: 'a-says',
  tells: 'a-says',
  asks: 'needs-you',
  stuck: 'needs-you'
}

export function ago(t: T, at: number, now: number): string {
  const s = Math.max(0, Math.floor(now / 1000 - at))
  if (s < 60) return t('now')
  if (s < 3600) return t('{n} min ago', { n: Math.floor(s / 60) })
  if (s < 86400) return t('{n} h ago', { n: Math.floor(s / 3600) })
  return t('{n} d ago', { n: Math.floor(s / 86400) })
}

export function ActivityFeed({ workspaceId }: { workspaceId: string | null }) {
  const t = useT()
  const [lines, setLines] = useState<ActivityLine[]>([])
  const [now, setNow] = useState(Date.now())

  useEffect(() => {
    let live = true
    setLines([])
    if (workspaceId) void window.atril.activity.get(workspaceId).then((l) => live && setLines(l))
    const off = window.atril.activity.onChange((id, l) => id === workspaceId && setLines(l))
    return () => {
      live = false
      off()
    }
  }, [workspaceId])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  if (!workspaceId) return <div className="empty">{t('Pick a workspace to see what its agent is doing.')}</div>
  return (
    <>
      <Allowed key={workspaceId} workspaceId={workspaceId} lines={lines} />
      {lines.length === 0 ? (
        <div className="empty">{t('No activity yet: it shows up when the agent does something.')}</div>
      ) : (
        <ul className="feed" aria-label={t('Agent activity, most recent first')}>
          {lines.map((l, i) => (
            <li className={`act ${l.kind}`} key={`${l.at}-${i}`}>
              <Icon name={ACTIVITY_ICON[l.kind]} size={16} />
              <span className="act-text">{localiseActivity(l.text, t)}</span>
              <time className="act-at" dateTime={new Date(l.at * 1000).toISOString()}>
                {ago(t, l.at, now)}
              </time>
            </li>
          ))}
        </ul>
      )}
    </>
  )
}

/** W1716: what the person said «always» to in this work, and the way back. */
function Allowed({ workspaceId, lines }: { workspaceId: string; lines: ActivityLine[] }) {
  const t = useT()
  const [kinds, setKinds] = useState<string[]>([])
  const [failed, setFailed] = useState('')
  const [taken, setTaken] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    let live = true
    void window.atril.status.allowed(workspaceId).then((k) => live && setKinds(k))
    return () => {
      live = false
    }
  }, [workspaceId, lines, taken])
  if (kinds.length === 0) return null
  const again = async (kind: string): Promise<void> => {
    // The button pressed goes away: the focus stays here.
    box.current!.focus()
    const r = await window.atril.status.askAgain(workspaceId, kind)
    setFailed('error' in r ? r.error : '')
    setTaken((n) => n + 1)
  }
  return (
    <div ref={box} className="allowed" role="group" tabIndex={-1} aria-label={t('Does not ask for')}>
      <p>{t('Does not ask for')}</p>
      <ul>
        {kinds.map((kind) => (
          <li key={kind}>
            <code>{kind}</code>
            <button type="button" className="btn" aria-label={t('Ask again for {kind}', { kind })} onClick={() => void again(kind)}>
              {t('Ask again')}
            </button>
          </li>
        ))}
      </ul>
      {failed && <p role="alert">{failed}</p>}
    </div>
  )
}
