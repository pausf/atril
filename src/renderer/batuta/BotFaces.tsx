import type { KeyboardEvent } from 'react'
import type { Bot } from '../../preload/api'
import { BotFace } from '../bots/BotFace'
import { busy } from '../bots/BotRows'
import { useT } from '../ui'

const FACES = 4

interface Props {
  bots: Bot[]
  open: string | null
  onPress: (id: string) => void
  onEscape: (e: KeyboardEvent) => void
  onAll: () => void
}

/** BT27: the bots at hand, the ones that wait first. */
export function BotFaces({ bots, open, onPress, onEscape, onAll }: Props) {
  const t = useT()
  const first = [...bots].sort((a, b) => Number(b.waits.length > 0) - Number(a.waits.length > 0))
  const shown = first.slice(0, FACES)
  const opened = first.find((b) => b.id === open)
  if (opened && !shown.includes(opened)) shown[FACES - 1] = opened
  return (
    <div className="bt-bots" role="group" aria-label={t('Your bots')}>
      {shown.map((b) => (
        <button key={b.id} type="button" data-bot={b.id} title={b.name} aria-pressed={b.id === open} onClick={() => onPress(b.id)} onKeyDown={onEscape}>
          <BotFace bot={b} />
          <b>{b.name}</b>
          {b.waits.length > 0 ? <small className="waits">{t('Needs you')}</small> : busy(b) && <small>{t('Working…')}</small>}
        </button>
      ))}
      {bots.length > shown.length && (
        <button type="button" aria-label={t('See all the bots')} title={t('See all the bots')} onClick={onAll}>
          {`+${bots.length - shown.length}`}
        </button>
      )}
    </div>
  )
}
