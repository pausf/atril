import { useEffect, useState } from 'react'
import type { UsageResult, UsageWindow, WorkspaceView } from '../../preload/api'
import { SpendCard } from '../Spend'
import { leftOf, resetLabel } from '../quota'
import { useLocale, useT } from '../ui'

/** W1518: what is left of a window, said in words too when it is little. */
function Left({ name, of }: { name: string; of: UsageWindow }) {
  const t = useT()
  const when = resetLabel(t, useLocale(), of.resetsAt)
  const n = leftOf(of)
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

/** `inBar`: in the title bar (W1878). */
export function Footer({ works, onOpen, inBar }: { works: WorkspaceView[]; onOpen: (id: string) => void; inBar?: boolean }) {
  const t = useT()
  const [usage, setUsage] = useState<UsageResult | null>(null)
  const Tag = inBar ? 'div' : 'footer'
  const [fixFailed, setFixFailed] = useState<string | null>(null)
  useEffect(() => {
    void window.atril.usage.get().then(setUsage)
    return window.atril.usage.onChange(setUsage)
  }, [])

  return (
    <Tag className={inBar ? 'foot in-bar' : 'foot'} data-tour="usage">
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
    </Tag>
  )
}
