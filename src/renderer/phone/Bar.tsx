import { Icon } from '../components/Icon'
import { useT } from '../ui'

/** PH24: the places of the phone, and a new task between them. The works are the first step of the history, and the MRs one over it. */
export function Bar({ mrs, waiting, onMrs, onNew }: { mrs: boolean; waiting: number; onMrs: () => void; onNew: () => void }) {
  const t = useT()
  return (
    <nav className="ph-bar">
      <button type="button" aria-current={mrs ? undefined : 'page'} onClick={() => mrs && history.back()}>
        <Icon name="work" size={22} />
        {t('Works')}
        {waiting > 0 && (
          <b>
            {waiting}
            <span className="ph-only">{waiting === 1 ? t(' waits for you') : t(' wait for you')}</span>
          </b>
        )}
      </button>
      <button type="button" className="ph-new" onClick={onNew}>
        <i>
          <Icon name="plus" size={24} />
        </i>
        {t('New task')}
      </button>
      <button type="button" aria-current={mrs ? 'page' : undefined} onClick={() => mrs || onMrs()}>
        <Icon name="mr" size={22} />
        {t('MR')}
      </button>
    </nav>
  )
}
