import { Icon } from './Icon'
import { useT } from '../ui'

/** W522: shows and hides the Libretto panel: its column from 1240 px up, a drawer over the work below. */
export function PanelButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const t = useT()
  return (
    <button type="button" className="ibtn panel-toggle" aria-expanded={open} aria-controls="flow-panel" aria-label={t('Libretto panel')} title={`${t('Libretto panel')} ⌘J`} onClick={onClick}>
      <Icon name="panel" size={18} />
    </button>
  )
}
