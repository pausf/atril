import { useId } from 'react'
import { type T, useT } from '../ui'

/** W1733: what Automatic does, said on its own, where no card names it. */
export function goesAlone(t: T): string {
  return t('What you start goes on alone, taking the recommended answers; asks before pushing, opening a request or merging')
}

/** W61: Manual stops at the spec and plan; Automático, the default, does not stop. Each option carries its own line. */
export function ModePicker({ auto, onChange, disabled }: { auto: boolean; onChange: (auto: boolean) => void; disabled?: boolean }) {
  const t = useT()
  const id = useId()
  const options = [
    { value: false, title: t('Manual'), line: t('Stops once the spec and plan are written and asks you') },
    { value: true, title: t('Auto'), line: t('Goes on alone, taking the recommended answers; asks before pushing, opening a request or merging') }
  ]
  return (
    <div className="f">
      <span className="lbl">{t('Mode')}</span>
      <span className="modes" role="radiogroup" aria-label={t('Mode')}>
        {options.map((o) => (
          <label key={String(o.value)} className="mode-card">
            <input
              type="radio"
              name="start-mode"
              checked={auto === o.value}
              disabled={disabled}
              aria-labelledby={`${id}-${String(o.value)}-t`}
              aria-describedby={`${id}-${String(o.value)}`}
              onChange={() => onChange(o.value)}
            />
            <b id={`${id}-${String(o.value)}-t`}>{o.title}</b>
            <span id={`${id}-${String(o.value)}`}>{o.line}</span>
          </label>
        ))}
      </span>
    </div>
  )
}
