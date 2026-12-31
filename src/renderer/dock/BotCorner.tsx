import { useState, type KeyboardEvent } from 'react'
import type { Bot, Bots, BotWait } from '../../preload/api'
import { canMake } from '../../preload/bot-labels'
import { BotFace } from '../bots/BotFace'
import { busy } from '../bots/BotRows'
import { Icon } from '../components/Icon'
import { useT, type T } from '../ui'

const FACES = 4

const saysOf = (t: T, wait: BotWait): string =>
  wait.kind === 'ask' ? (wait.questions[0]?.question ?? t('Asks you something')) : wait.kind === 'allow' ? wait.what : t('It waits for you in OpenBot')

interface Props {
  data: Bots
  /** BT39: the one whose conversation is open beside the page; nothing where a bot opens its own page. */
  open?: string | null | undefined
  onPick: (id: string) => void
  onEscape?: (e: KeyboardEvent) => void
  onNew: () => void
  onAll: () => void
}

/** W1881: the bots beside the dock, and what the first that waits has to say. */
export function BotCorner({ data, open, onPick, onEscape, onNew, onAll }: Props) {
  const t = useT()
  /** The waits whose bubble was closed. */
  const [closed, setClosed] = useState<string[]>([])
  if (!canMake(data)) return null
  const bots: Bot[] = data.state === 'ok' ? data.bots : []
  const speaks = bots.flatMap((b) => b.waits.filter((w) => !closed.includes(w.id)).map((wait) => ({ b, wait })))[0]
  const urge = (b: Bot): number => (b.id === open ? 3 : b === speaks?.b ? 2 : Number(b.waits.length > 0))
  const near = [...bots].sort((a, b) => urge(b) - urge(a)).slice(0, FACES)
  // Each keeps its place: only who is there changes, never the order.
  const shown = bots.filter((b) => near.includes(b))
  return (
    <section className="corner" aria-label={t('Your bots')}>
      {speaks && (
        <div className="corner-says" role="status">
          <b>{speaks.b.name}</b>
          <p>{saysOf(t, speaks.wait)}</p>
          <button type="button" className="btn p" onClick={() => speaks.b.id !== open && onPick(speaks.b.id)}>
            {t('Talk')}
          </button>
          <button type="button" className="ibtn" aria-label={t('Close')} title={t('Close')} onClick={() => setClosed((was) => [...was, speaks.wait.id])}>
            <Icon name="close" size={14} />
          </button>
        </div>
      )}
      {shown.map((b) => (
        <button key={b.id} type="button" data-bot={b.id} aria-pressed={open === undefined ? undefined : b.id === open} onKeyDown={onEscape} className={`corner-bot${b === speaks?.b ? ' says' : ''}`} title={[b.name, b.label, b.waits.length > 0 ? t('Needs you') : busy(b) && t('Working…')].filter(Boolean).join(' · ')} onClick={() => onPick(b.id)}>
          <BotFace bot={b} size={26} />
          <b>{b.name}</b>
          <i className={b.waits.length > 0 ? 'waits' : busy(b) ? 'busy' : undefined} />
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
