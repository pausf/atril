import type { Bot } from '../../preload/api'
import { useT } from '../ui'
import { BotFace } from './BotFace'

export const busy = (b: Bot): boolean => b.turns.some((x) => x.state === 'queued' || x.state === 'running')

/** BT11: the bots, always at hand in the sidebar. */
export function BotRows({ bots, current, onPick }: { bots: Bot[]; current: string | null; onPick: (id: string) => void }) {
  const t = useT()
  if (bots.length === 0) return null
  return (
    <section className="side-bots" aria-label={t('Your bots')}>
      <h2>{t('Bots')}</h2>
      {bots.map((b) => (
        <button key={b.id} type="button" aria-current={b.id === current ? 'true' : undefined} onClick={() => onPick(b.id)}>
          <BotFace bot={b} size={22} />
          <b>{b.name}</b>
          {b.waits.length > 0 ? <small className="waits">{t('Needs you')}</small> : busy(b) && <small>{t('Working…')}</small>}
        </button>
      ))}
    </section>
  )
}
