import { useState } from 'react'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

type Answer = { copied: true } | { error: string; detail?: string }

export function Diagnostico() {
  const t = useT()
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<Answer | null>(null)

  const copy = async (): Promise<void> => {
    setBusy(true)
    setAnswer(null)
    try {
      setAnswer(await window.atril.diagnostics.copy())
    } catch (err) {
      setAnswer({ error: t('I could not copy the diagnostics.'), detail: rejection(err) })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="scard" aria-labelledby="diag-h">
      <h3 id="diag-h">{t('Diagnostics')}</h3>
      <p className="hint2">{t("A plain-text report for whoever helps you: versions, which tools answer, your works' sessions, which services are connected (yes or no) and your language and theme. It never holds tokens, addresses, e-mails or account names.")}</p>
      <button type="button" className="btn" disabled={busy} onClick={() => void copy()}>
        {t('Copy diagnostics')}
      </button>
      {answer && 'copied' in answer && (
        <span role="status" className="hint2 diag-ok">
          {t('Copied')}
        </span>
      )}
      {answer && 'error' in answer && <Problem what={answer.error} fix={t('Try again')} onFix={() => void copy()} detail={answer.detail ?? ''} />}
    </section>
  )
}
