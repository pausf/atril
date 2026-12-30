import { useState } from 'react'
import type { Bot, Bots, BotWait } from '../../preload/api'
import { canMake } from '../../preload/bot-labels'
import { BotFace } from '../bots/BotFace'
import { busy } from '../bots/BotRows'
import { Icon } from '../components/Icon'
import { useT, type T } from '../ui'

const FACES = 4

const saysOf = (t: T, wait: BotWait): string =>
  wait.kind === 'ask' ? (wait.questions[0]?.question ?? t('Asks you something')) : wait.kind === 'allow' ? wait.what : t('It waits for you in OpenBot')

/** W1881: the bots beside the dock, and what the first that waits has to say. */
export function BotCorner({ data, onPick, onNew, onAll }: { data: Bots; onPick: (id: string) => void; onNew: () => void; onAll: () => void }) {
  const t = useT()
  /** The waits whose bubble was closed. */
  const [closed, setClosed] = useState<string[]>([])
  if (!canMake(data)) return null
  const bots: Bot[] = data.state === 'ok' ? [...data.bots].sort((a, b) => Number(b.waits.length > 0) - Number(a.waits.length > 0)) : []
  const shown = bots.slice(0, FACES)
  const speaks = bots.flatMap((b) => b.waits.filter((w) => !closed.includes(w.id)).map((wait) => ({ b, wait })))[0]
  return (
    <section className="corner" aria-label={t('Your bots')}>
      {speaks && (
        <div className="corner-says" role="status">
          <b>{speaks.b.name}</b>
          <p>{saysOf(t, speaks.wait)}</p>
          <button type="button" className="btn p" onClick={() => onPick(speaks.b.id)}>
            {t('Talk')}
          </button>
          <button type="button" className="ibtn" aria-label={t('Close')} title={t('Close')} onClick={() => setClosed((was) => [...was, speaks.wait.id])}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      {shown.map((b) => (
        <button key={b.id} type="button" className="corner-bot" title={b.name} onClick={() => onPick(b.id)}>
          <BotFace bot={b} size={28} />
          <span>
            <b>{b.name}</b>
            {b.waits.length > 0 ? <small className="waits">{t('Needs you')}</small> : busy(b) ? <small>{t('Working…')}</small> : b.label && <small title={b.label}>{b.label}</small>}
          </span>
        </button>
      ))}
      {bots.length > FACES ? (
        <button type="button" className="corner-more" aria-label={t('See all the bots')} title={t('See all the bots')} onClick={onAll}>
          +{bots.length - FACES}
        </button>
      ) : (
        <button type="button" className="corner-more" aria-label={t('New bot')} title={t('New bot')} onClick={onNew}>
          <Icon name="plus" size={15} />
        </button>
      )}
    </section>
  )
}
