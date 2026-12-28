import { Icon } from '../components/Icon'
import { useT } from '../ui'

/** The same as the phone's own gesture. */
export function Back() {
  const t = useT()
  return (
    <button type="button" className="ph-round" aria-label={t('Back')} onClick={() => history.back()}>
      <Icon name="back" size={22} />
    </button>
  )
}
