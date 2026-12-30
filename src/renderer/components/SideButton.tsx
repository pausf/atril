import { Icon } from './Icon'
import { useT } from '../ui'

/** W1573: hides and brings back the sidebar; off where there is no room or place for it. `dock`: it opens over the window (W1880). */
export function SideButton({ open, fits, onClick, dock }: { open: boolean; fits: boolean; onClick: () => void; dock?: boolean }) {
  const t = useT()
  const name = dock ? t('Projects') : t('Sidebar')
  return (
    <button type="button" className="ibtn side-toggle" aria-expanded={open} aria-label={name} title={`${name} ⌘B`} disabled={!fits} onClick={onClick}>
      <Icon name={dock ? 'folder' : 'panel'} size={dock ? 18 : 16} />
    </button>
  )
}
