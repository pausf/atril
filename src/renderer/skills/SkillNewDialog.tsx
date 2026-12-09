import { useEffect, useRef, useState } from 'react'
import { Problem, rejection } from '../components/Problem'
import { useT } from '../ui'

/** K21/K25: same rule as main; main still decides. */
const NAME = /^[a-z][a-z0-9-]{0,63}$/

export function SkillNewDialog({ origin, create, onNo }: { origin: 'personal' | 'project'; create: (name: string) => Promise<void>; onNo: () => void }) {
  const t = useT()
  const input = useRef<HTMLInputElement>(null)
  const [name, setName] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  useEffect(() => input.current?.focus(), [])
  useEffect(() => {
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') onNo()
    }
    document.addEventListener('keydown', key)
    return () => document.removeEventListener('keydown', key)
  }, [onNo])
  const go = async (): Promise<void> => {
    if (!NAME.test(name) || busy) return
    setBusy(true)
    setError(null)
    try {
      await create(name)
    } catch (e) {
      // W656: main's words, plain or not, go folded; the sentence is the dialog's own.
      setError(rejection(e))
    } finally {
      setBusy(false)
    }
  }
  const title = origin === 'personal' ? t('New personal skill') : t('New project skill')
  return (
    <div className="skw-back">
      <form
        className="skw"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onSubmit={(e) => {
          e.preventDefault()
          void go()
        }}
      >
        <h2>{title}</h2>
        <label>
          {t('Name')}
          <input ref={input} type="text" value={name} onChange={(e) => setName(e.target.value)} aria-describedby="sk-new-rule" autoComplete="off" spellCheck={false} />
        </label>
        <p id="sk-new-rule" className="where">
          {t('Lowercase letters, numbers and hyphens.')}
        </p>
        {error !== null && <Problem what={t("I couldn't create the skill.")} cant={t('Nothing was created.')} fix={t('Try again')} onFix={() => void go()} busy={busy} detail={error} />}
        <div className="skw-act">
          <button type="button" className="btn" onClick={onNo}>
            {t('Cancel')}
          </button>
          <button type="submit" className="btn primary" disabled={!NAME.test(name) || busy}>
            {t('Create')}
          </button>
        </div>
      </form>
    </div>
  )
}
