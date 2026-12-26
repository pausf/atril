import { useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import type { MrCheck, MrCommit, MrItem, MrUnread } from '../../preload/api'
import { fixLabel, Problem } from '../components/Problem'
import { duration } from '../flow/Subagents'
import { ago } from '../flow/ActivityFeed'
import { NavigationContext } from '../settings/navigation'
import { useT, type T } from '../ui'

const AGAIN_MS = 15_000

type Rows<R> = { rows: R[]; more: boolean }

/** M97: read when it is opened and when asked; M99: and every 15 s while `follow` says so and somebody can see it. */
function useRows<R>(read: () => Promise<Rows<R> | MrUnread>, follow: (r: R) => boolean) {
  const t = useT()
  const [got, setGot] = useState<Rows<R> | null>(null)
  const [failed, setFailed] = useState<MrUnread | null>(null)
  const [reading, setReading] = useState(true)
  const live = useRef(true)
  const how = useRef(read)
  const look = useCallback(async (): Promise<void> => {
    setReading(true)
    const r = await how.current().catch((): MrUnread => ({ error: t('Atril could not do it. Try again.') }))
    if (!live.current) return
    setReading(false)
    if ('error' in r) return setFailed(r)
    setFailed(null)
    setGot(r)
  }, [t])
  useEffect(() => {
    live.current = true
    void look()
    return () => {
      live.current = false
    }
  }, [look])
  const on = !reading && !failed && !!got?.rows.some(follow)
  useEffect(() => {
    if (!on) return
    let timer = document.hidden ? undefined : setTimeout(() => void look(), AGAIN_MS)
    const seen = (): void => {
      clearTimeout(timer)
      timer = undefined
      if (!document.hidden) void look()
    }
    document.addEventListener('visibilitychange', seen)
    return () => {
      clearTimeout(timer)
      document.removeEventListener('visibilitychange', seen)
    }
    // Each answer counts from its own time.
  }, [on, got, look])
  return { got, failed, reading, look }
}

function Pane<R>({ m, s, wait, none, cant, row }: { m: MrItem; s: ReturnType<typeof useRows<R>>; wait: string; none: string; cant: string; row: (r: R) => ReactNode }) {
  const t = useT()
  const { openSettings } = useContext(NavigationContext)
  const { got, failed, reading, look } = s
  const again = (): void => void look()
  return (
    <div role="tabpanel" className="mr-pane">
      {failed && <Problem what={failed.error} cant={cant} fix={fixLabel(t, failed.fix ?? 'retry')} onFix={failed.fix === 'settings' ? openSettings : again} detail={failed.detail ?? ''} />}
      {!got && reading && !failed && <div className="empty">{wait}</div>}
      {got && (
        <>
          {got.rows.length === 0 ? <p className="f-note">{none}</p> : <ul className="mr-rows">{got.rows.map(row)}</ul>}
          {got.more && (
            <p className="f-note">
              {t('They are not all here.')}{' '}
              <button type="button" className="linklike" onClick={() => void window.atril.mr.open(m.url)}>
                {t('Open in {forge} ↗', { forge: m.forge === 'github' ? 'GitHub' : 'GitLab' })}
              </button>
            </p>
          )}
          {!failed && (
            <button type="button" className="btn mr-again" disabled={reading} onClick={again}>
              {t('Check again')}
            </button>
          )}
        </>
      )}
    </div>
  )
}

/** The way a comment's links go: a web address or nothing (M63). */
const Go = ({ to, what, name }: { to: string; what: string; name: string }) => (
  <button type="button" className="btn" aria-label={`${what}: ${name}`} onClick={() => void window.atril.chat.open(to)}>
    {what}
  </button>
)

const never = (): boolean => false
export function Commits({ m }: { m: MrItem }) {
  const t = useT()
  const s = useRows<MrCommit>(async () => {
    const r = await window.atril.mr.commits(m.url)
    return 'error' in r ? r : { rows: r.commits, more: !!r.more }
  }, never)
  return (
    <Pane
      m={m}
      s={s}
      wait={t('Reading the commits…')}
      none={t('This MR has no commits.')}
      cant={t("I cannot show you this MR's commits.")}
      row={(c) => (
        <li key={c.sha}>
          <div>
            <b>{c.title}</b>
            <span className="sub">
              {[c.author, c.at && ago(t, Date.parse(c.at) / 1000, Date.now())].filter(Boolean).map((x) => `${x} · `).join('')}<span className="mono">{c.sha.slice(0, 7)}</span>
            </span>
          </div>
          <Go to={c.url} what={t('See commit')} name={c.title} />
        </li>
      )}
    />
  )
}

/** As the CI's own state is told in the listing. */
const TONE: Record<MrCheck['state'], string> = { failed: 'tag ci-fail', running: 'tag ci-running', waiting: 'tag', passed: 'tag ci-pass', skipped: 'tag' }
const said = (t: T): Record<MrCheck['state'], string> => ({ failed: t('Failing'), running: t('In progress'), waiting: t('Waiting@@check'), passed: t('Passing'), skipped: t('Skipped@@check') })
const goes = (c: MrCheck): boolean => c.state === 'running' || c.state === 'waiting'

export function Checks({ m }: { m: MrItem }) {
  const t = useT()
  const s = useRows<MrCheck>(async () => {
    const r = await window.atril.mr.checks(m.url)
    return 'error' in r ? r : { rows: r.checks, more: !!r.more }
  }, goes)
  return (
    <Pane
      m={m}
      s={s}
      wait={t('Reading the checks…')}
      none={t('This MR has no checks.')}
      cant={t("I cannot show you this MR's checks.")}
      row={(c) => (
        <li key={c.url}>
          <span className={TONE[c.state]}>{said(t)[c.state]}</span>
          <div>
            <b>{c.name}</b>
            <span className="sub">{[c.group, c.seconds !== undefined && duration(t, c.seconds), c.optional && t('may fail')].filter(Boolean).join(' · ')}</span>
          </div>
          <Go to={c.url} what={t('See log')} name={c.name} />
        </li>
      )}
    />
  )
}
