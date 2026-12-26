import { useEffect, useRef, useState } from 'react'
import type { CrashLast } from '../../preload/api'
import { Problem } from '../components/Problem'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

function ConsentDialog({ onYes, onNo }: { onYes: () => void; onNo: () => void }) {
  const t = useT()
  const yes = useRef<HTMLButtonElement>(null)
  useEffect(() => yes.current?.focus(), [])
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onNo()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onNo])
  return (
    <div className="skw-back">
      <div className="skw" role="dialog" aria-modal="true" aria-label={t('Send failures to GitHub?')}>
        <h2>{t('Send failures to GitHub?')}</h2>
        <p>{t('What is sent: the error, its stack trace, the Atril and macOS versions. Your paths, tokens, e-mails, server addresses, Jira keys and anything in quotes are removed; the cleaning is automatic and may miss something. It goes with your GitHub account as an issue on pausf/atril, which is public: anyone can read it; the project turns it into a PR.')}</p>
        <div className="skw-act">
          <button type="button" className="btn" onClick={onNo}>
            {t('Cancel')}
          </button>
          <button ref={yes} type="button" className="btn primary" onClick={onYes}>
            {t('Turn on')}
          </button>
        </div>
      </div>
    </div>
  )
}

/** crash R6: off by default; turning it on says what leaves the Mac first. */
export function Crashes() {
  const t = useT()
  const [on, setOn] = useState(false)
  const [last, setLast] = useState<CrashLast | undefined>()
  const [github, setGithub] = useState<boolean | null>(null)
  const [asking, setAsking] = useState(false)

  useEffect(() => {
    let live = true
    void window.atril.ui.get().then((u) => {
      if (!live) return
      setOn(u.crashReports === 'on')
      setLast(u.crashLast)
    })
    void window.atril.settings.forge.status('github').then((s) => live && setGithub(s.saved))
    // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=settings-crashes opens the consent dialog for a photo.
    void window.atril.snapshotView().then((v) => live && v === 'settings-crashes' && setAsking(true))
    return () => {
      live = false
    }
  }, [])

  const save = (next: boolean): void => {
    setOn(next)
    setAsking(false)
    void window.atril.ui.set({ crashReports: next ? 'on' : undefined })
  }

  return (
    <section className="scard" aria-labelledby="crashes-h">
      <h3 id="crashes-h">{t('Failures')}</h3>
      <p className="hint2">{t('If Atril fails in a way it did not expect, it can open a PR on the project with the error, without your data.')}</p>
      <div className="arow">
        <span id="crashes-sw">{t('Send failures to GitHub as a PR')}</span>
        <button type="button" role="switch" className="sw" aria-checked={on} aria-labelledby="crashes-sw" onClick={() => (on ? save(false) : setAsking(true))} />
      </div>
      {github === false && <p className="hint2">{t('Connect GitHub in Connections to send them.')}</p>}
      {last && 'url' in last && (
        <p className="hint2">
          <button type="button" className="linklike" onClick={() => void window.atril.crash.openLast()}>
            {t('Last failure sent: {hace}', { hace: ago(t, last.at / 1000, Date.now()) })}
          </button>
        </p>
      )}
      {last && 'error' in last && <Problem what={t('I could not send the last failure: {error}.', { error: last.error })} detail="" />}
      {asking && <ConsentDialog onYes={() => save(true)} onNo={() => setAsking(false)} />}
    </section>
  )
}
