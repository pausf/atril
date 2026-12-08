import { useT } from '../ui'

/** W522: below 1240 px the Libretto panel is folded; this header button opens it as a drawer over the work. */
export function PanelButton({ open, onClick }: { open: boolean; onClick: () => void }) {
  const t = useT()
  return (
    <button type="button" className="btn panel-toggle" aria-expanded={open} aria-controls="flow-panel" aria-label={t('Libretto panel')} onClick={onClick}>
      Libretto
    </button>
  )
}
