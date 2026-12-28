import type { Bot, Bots } from '../../preload/api'
import { canMake } from '../../preload/bot-labels'
import { Icon } from '../components/Icon'
import { useT } from '../ui'
import { BotFace, Drawn } from './BotFace'
import { Cares } from './Label'

export const busy = (b: Bot): boolean => b.turns.some((x) => x.state === 'queued' || x.state === 'running')

/** BT11: the bots, always at hand in the sidebar. */
export function BotRows({ data, current, onPick, onNew, onNext }: { data: Bots; current: string | null; onPick: (id: string) => void; onNew: () => void; onNext: () => void }) {
  const t = useT()
  const { next } = data
  if (!canMake(data)) return null
  return (
    <section className="side-bots" aria-label={t('Your bots')}>
      <header>
        <h2>{t('Bots')}</h2>
        <button type="button" aria-label={t('New bot')} title={t('New bot')} onClick={onNew}>
          <Icon name="plus" size={15} />
        </button>
      </header>
      {data.state === 'ok' && data.bots.map((b) => (
        <button key={b.id} type="button" aria-current={b.id === current ? 'true' : undefined} onClick={() => onPick(b.id)}>
          <BotFace bot={b} size={22} />
          <span>
            <b>{b.name}</b>
            <Cares bot={b} />
          </span>
          {b.waits.length > 0 ? <small className="waits">{t('Needs you')}</small> : busy(b) && <small>{t('Working…')}</small>}
        </button>
      ))}
      {next && (
        <button type="button" onClick={onNext}>
          <Drawn face={next.face} state="awake" size={22} />
          <span>
            <b>{next.name}</b>
            <small className={next.is && 'waits'}>{next.is ? t('Is it this one?') : t('Not in OpenBot yet')}</small>
          </span>
        </button>
      )}
    </section>
  )
}
