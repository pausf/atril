import { Icon } from './Icon'
import { useT } from '../ui'

/** W1573: hides and brings back the sidebar; off where there is no room or place for it. */
export function SideButton({ open, fits, onClick }: { open: boolean; fits: boolean; onClick: () => void }) {
  const t = useT()
  return (
    <button type="button" className="ibtn side-toggle" aria-expanded={open} aria-label={t('Sidebar')} title={`${t('Sidebar')} ⌘B`} disabled={!fits} onClick={onClick}>
      <Icon name="panel" size={16} />
    </button>
  )
}
