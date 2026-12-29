import type { ForgeId, MrItem } from '../../preload/api'
import { useT } from '../ui'

export const NAME: Record<ForgeId, string> = { github: 'GitHub', gitlab: 'GitLab' }
export type ForgeChoice = ForgeId | 'all'

interface Props {
  connected: ForgeId[]
  /** Whose reading failed: its number would be of what did answer. */
  failed: ForgeId[]
  rows: MrItem[]
  chosen: ForgeChoice
  onChoose(choice: ForgeChoice): void
  onConnect(forge: ForgeId): void
}

export function ForgeTabs({ connected, failed, rows, chosen, onChoose, onConnect }: Props) {
  const t = useT()
  return (
    <div className="seg" role="group" aria-label={t('Show the MRs of')}>
      {(['all', 'gitlab', 'github'] as const).map((id) => {
        const label = id === 'all' ? t('All@@mr') : NAME[id]
        if (id !== 'all' && !connected.includes(id))
          return (
            <button key={id} type="button" aria-label={id === 'github' ? t('Connect GitHub') : t('Connect GitLab')} onClick={() => onConnect(id)}>
              {label} <span className="mr-connect">{t('Connect')}</span>
            </button>
          )
        const counted = id === 'all' ? failed.length === 0 : !failed.includes(id)
        return (
          <button key={id} type="button" aria-pressed={chosen === id} onClick={() => onChoose(id)}>
            {label}
            {counted && <span className="mr-n"> {rows.filter((m) => id === 'all' || m.forge === id).length}</span>}
          </button>
        )
      })}
    </div>
  )
}
