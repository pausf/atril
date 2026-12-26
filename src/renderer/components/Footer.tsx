import { useEffect, useState } from 'react'
import type { UsageResult, UsageWindow, WorkspaceView } from '../../preload/api'
import { SpendCard } from '../Spend'
import { useLocale, useT, type T } from '../ui'

/** W1518: what is left of a window, said in words too when it is little. */
function Left({ name, of }: { name: string; of: UsageWindow }) {
  const t = useT()
  const when = resetLabel(t, useLocale(), of.resetsAt)
  const n = Math.min(100, Math.max(0, 100 - of.pct))
  const refills = when ? t('refills {when}', { when }) : undefined
  return (
    <span className={`quota${n <= 10 ? ' bad' : n <= 25 ? ' low' : ''}`} title={refills}>
      <span>{name}</span>
      <span className="quota-bar" role="meter" aria-label={name} aria-valuemin={0} aria-valuemax={100} aria-valuenow={n}>
        <i style={{ width: `${n}%` }} />
      </span>
      <b>{n <= 10 ? t('{n} % left!', { n }) : n <= 25 ? t('Only {n} % left', { n }) : t('{n} % left', { n })}</b>
      {refills && <small>{refills}</small>}
    </span>
  )
}

// "hoy 14:00", "mañana 09:00", "el jueves 09:00": relative while it is near, a weekday after.
export function resetLabel(t: T, locale: string, iso: string | null, now = new Date()): string | null {
  if (!iso) return null
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return null
  // The endpoint resets at hh:59:59.x; show the hour the window really reopens.
  at.setTime(Math.round(at.getTime() / 60_000) * 60_000)
  const time = at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000)
  if (days === 0) return t('today {time}', { time })
  if (days === 1) return t('tomorrow {time}', { time })
  return t('on {day} {time}', { day: at.toLocaleDateString(locale, { weekday: 'long' }), time })
}

export function Footer({ works, onOpen }: { works: WorkspaceView[]; onOpen: (id: string) => void }) {
  const t = useT()
  const [usage, setUsage] = useState<UsageResult | null>(null)
  const [fixFailed, setFixFailed] = useState<string | null>(null)
  useEffect(() => {
    void window.atril.usage.get().then(setUsage)
    return window.atril.usage.onChange(setUsage)
  }, [])

  return (
    <footer className="foot" data-tour="usage">
      <span className="meter">
        <b>Claude</b>{' '}
        {!usage ? (
          '…'
        ) : 'error' in usage ? (
          <span className="foot-err">
            {fixFailed ?? usage.error}{' '}
            <button
              type="button"
              className="linklike"
              onClick={() =>
                void (usage.fix === 'claude'
                  ? window.atril.usage.fix().then((r) => setFixFailed('error' in r ? r.error : null))
                  : window.atril.usage.get().then(setUsage))
              }
            >
              {usage.fix === 'claude' ? t('Open Claude Code') : t('Check again')}
            </button>
            <details>
              <summary>{t('Show detail')}</summary>
              <code>{usage.detail}</code>
            </details>
          </span>
        ) : (
          <>
            <Left name={t('Now@@quota')} of={usage.fiveHour} />
            <Left name={t('Week@@quota')} of={usage.sevenDay} />
            {usage.stale && (
              <span className="stale" title={t('The usage API is not responding right now; Atril will try again later')}>
                {' '}
                {t('· data from {n} min ago', { n: Math.max(1, Math.round((Date.now() - usage.stale.since) / 60_000)) })}
              </span>
            )}
          </>
        )}
      </span>
      <SpendCard works={works} onOpen={onOpen} />
    </footer>
  )
}
