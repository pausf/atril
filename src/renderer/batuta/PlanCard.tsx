import { useEffect, useState } from 'react'
import { useT } from '../ui'
import { planOf } from './plan'

/** W1827: read once when `when` stops being null and again when it changes; null while it does not apply, or if it fails. */
export function useRead<T>(when: string | null, read: () => Promise<T | null>): T | null {
  const [got, setGot] = useState<T | null>(null)
  useEffect(() => {
    if (when === null) return setGot(null)
    let live = true
    void read().then(
      (value) => live && setGot(() => value),
      () => live && setGot(null)
    )
    return () => {
      live = false
    }
  }, [when])
  return when === null ? null : got
}

/** W1825: what the work will do, before it writes code. */
export function Plan({ id, when }: { id: string; when: string | null }) {
  const t = useT()
  const plan = useRead(when, () => window.atril.flow.docs(id).then((d) => d && planOf(d.files)))
  if (!plan) return null
  const { will, wont, checks, parts } = plan
  const count = [checks > 0 && (checks === 1 ? t('1 thing to check') : t('{n} things to check', { n: checks })), parts > 0 && (parts === 1 ? t('1 part') : t('{n} parts', { n: parts }))].filter(Boolean).join(' · ')
  if (!will && !wont && !count) return null
  const says = (label: string, text: string) =>
    text && (
      <p className="bt-two" title={text}>
        <span>
          <b>{label}</b> {text}
        </span>
      </p>
    )
  return (
    <div className="bt-plan">
      {says(t('It will'), will)}
      {says(t('It will not'), wont)}
      {count && <p>{count}</p>}
    </div>
  )
}
