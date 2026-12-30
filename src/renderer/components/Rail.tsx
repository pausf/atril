import { useT, useUi } from '../ui'
import { Icon, type IconName } from './Icon'

export const SCREENS = ['work', 'batuta', 'tasks', 'board', 'mr', 'libretto', 'qa', 'notices', 'automations', 'pods', 'bots', 'skills', 'settings'] as const
export type Screen = (typeof SCREENS)[number]

/** `reviews`: MRs waiting for your review in the latest load (M9); `unread`: unread notices; `bots`: those that wait for you; `down`: pods down as last seen (P14). Each shown when not zero. `batuta`: it is chosen (W1802). `dock`: below and with names, notices being in the title bar (W1878). */
export function Rail({ screen: at, onChange, reviews = 0, unread = 0, bots = 0, down = 0, batuta, dock }: { screen: Screen; onChange: (s: Screen) => void; reviews?: number; unread?: number; bots?: number; down?: number; batuta: boolean; dock?: { waiting: number; tasks: number } }) {
  const t = useT()
  const { own } = useUi()
  // W1900: with the dock its ideas are in Tasks and its lessons in Skills.
  const screen = dock && at === 'libretto' ? 'tasks' : at
  const ITEMS: { id: Screen; icon: IconName; label: string }[] = [
    { id: 'work', icon: 'work', label: t('Work') },
    ...(batuta ? [{ id: 'batuta' as const, icon: 'baton' as const, label: t('Batuta') }] : []),
    { id: 'tasks', icon: 'tasks', label: t('Tasks') },
    { id: 'board', icon: 'board', label: t('Board') },
    { id: 'mr', icon: 'mr', label: t('MR') },
    ...(dock ? [] : [{ id: 'libretto' as const, icon: 'libretto' as const, label: t('Libretto') }]),
    { id: 'qa', icon: 'qa', label: t('QA') },
    ...(dock ? [] : [{ id: 'notices' as const, icon: 'notices' as const, label: t('Notices') }]),
    { id: 'automations', icon: 'automations', label: t('Automations') },
    { id: 'pods', icon: 'pods', label: t('Pods') },
    { id: 'bots', icon: 'bots', label: t('Bots') },
    { id: 'skills', icon: 'skills', label: t('Skills') },
    { id: 'settings', icon: 'settings', label: t('Settings') }
  ]
  const badge: Partial<Record<Screen, { n: number; name: string }>> = {
    ...(dock && {
      work: { n: dock.waiting, name: dock.waiting === 1 ? t('Work: 1 waits for you') : t('Work: {n} wait for you', { n: dock.waiting }) },
      tasks: { n: dock.tasks, name: dock.tasks === 1 ? t('Tasks: 1 to start') : t('Tasks: {n} to start', { n: dock.tasks }) }
    }),
    mr: { n: reviews, name: t('MR: {n} to review', { n: reviews }) },
    notices: { n: unread, name: t('Notices: {n} unread', { n: unread }) },
    pods: { n: down, name: down === 1 ? t('Pods: 1 down') : t('Pods: {n} down', { n: down }) },
    bots: { n: bots, name: bots === 1 ? t('Bots: 1 needs you') : t('Bots: {n} need you', { n: bots }) }
  }
  return (
    <nav className="rail" aria-label={t('Screens')} data-tour="rail">
      {/* W1896: the one in front is never missing from its bar. */}
      {ITEMS.filter((i) => i.id === screen || !own.hide?.some((h) => h === `sec-${i.id}`)).map((i) => {
        const b = badge[i.id]
        return (
          <button
            key={i.id}
            className={`ri${screen === i.id ? ' on' : ''}${i.id === 'settings' ? ' last' : ''}`}
            aria-current={screen === i.id ? 'page' : undefined}
            onClick={() => onChange(i.id)}
            aria-label={b && b.n > 0 ? b.name : undefined}
            title={b && b.n > 0 ? b.name : i.label}
            data-tour={i.id === 'skills' ? 'skills' : undefined}
          >
            <Icon name={i.icon} size={20} />
            <span className={dock ? 'rname' : 'sr-only'}>{i.label}</span>
            {b && b.n > 0 && <span className="rbadge">{b.n}</span>}
          </button>
        )
      })}
    </nav>
  )
}
