import { Icon, type IconName } from '../components/Icon'
import { useT } from '../ui'

export type Place = 'home' | 'mrs' | 'more'
/** PH24: the places of the phone, and a new task beside them. The home is the first step of the history, and the other two one over it: from one to the other, in its place. */
export function Bar({ at, waiting, onGo, onNew }: { at: Place; waiting: number; onGo: (to: 'mrs' | 'more', instead: boolean) => void; onNew: () => void }) {
  const t = useT()
  const go = (to: Place): void => {
    if (to === at) return
    if (to === 'home') history.back()
    else onGo(to, at !== 'home')
  }
  const place = (to: Place, icon: IconName, name: string) => (
    <button type="button" aria-current={at === to ? 'page' : undefined} onClick={() => go(to)}>
      <Icon name={icon} size={22} />
      {name}
      {to === 'home' && waiting > 0 && (
        <b>
          {waiting}
          <span className="ph-only">{waiting === 1 ? t(' waits for you') : t(' wait for you')}</span>
        </b>
      )}
    </button>
  )
  return (
    <nav className="ph-bar">
      <div>
        {place('home', 'work', t('Home'))}
        {place('mrs', 'mr', t('MR'))}
        {place('more', 'dots', t('More'))}
      </div>
      <button type="button" className="ph-new" aria-label={t('New task')} onClick={onNew}>
        <Icon name="plus" size={26} />
      </button>
    </nav>
  )
}
