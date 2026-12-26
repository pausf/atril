import { useContext, useEffect, useState } from 'react'
import type { JiraSettingsStatus } from '../../preload/api'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'

const initials = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]!.toUpperCase())
    .join('')

/** `refreshOn` changes when the person may have saved or deleted the token (leaving Settings). */
export function SessionChip({ refreshOn }: { refreshOn?: unknown }) {
  const { openSettings } = useContext(NavigationContext)
  const t = useT()
  const [status, setStatus] = useState<JiraSettingsStatus | null>(null)

  useEffect(() => {
    window.atril.settings.jira
      .status()
      .then(setStatus)
      .catch(() => setStatus({ saved: false }))
  }, [refreshOn])

  // W720: with no token the sidebar's Jira card is the one that says so.
  if (status === null || !status.saved) return null
  const label = status.account || 'Jira'
  return (
    <button className="chip session" data-tour="session" onClick={openSettings} title={t('Your session · Settings')}>
      <span className="avatar" aria-hidden>
        {status.avatar ? <img src={status.avatar} alt="" /> : initials(label)}
      </span>
      <span className="who">{label}</span>
      <span className="tag">Jira</span>
    </button>
  )
}
