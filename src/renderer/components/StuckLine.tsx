import { useState } from 'react'
import type { ActivityLine } from '../../preload/api'
import { localiseActivity } from '../../preload/activity-i18n'
import { useT } from '../ui'

/** W933: «Atascado en …» with «Pausar» (W86); nothing happens to the agent until the person presses it. */
export function StuckLine({ workspaceId, line }: { workspaceId: string; line: ActivityLine | undefined }) {
  const t = useT()
  const [error, setError] = useState('')
  if (line?.kind !== 'stuck') return null
  const press = (): void => {
    setError('')
    void window.atril.status.pause(workspaceId).then((r) => setError('error' in r ? r.error : ''))
  }
  return (
    <div className="stuck-line">
      <span className="stuck-text" title={localiseActivity(line.text, t)}>
        {localiseActivity(line.text, t)}
      </span>
      <button type="button" className="quick-reply" onClick={press}>
        {t('Pause')}
      </button>
      {error && <span className="bad">{error}</span>}
    </div>
  )
}
