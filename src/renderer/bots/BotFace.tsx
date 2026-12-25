import type { Bot } from '../../preload/api'
import { Icon } from '../components/Icon'

/** BT12: the icon chosen for it, else its initial. */
export function BotFace({ bot, size = 28 }: { bot: Pick<Bot, 'name' | 'icon'>; size?: number }) {
  return (
    <span className="bot-face" aria-hidden="true" style={{ width: size, height: size }}>
      {bot.icon ? <Icon name={bot.icon} size={Math.round(size * 0.64)} /> : [...bot.name][0]?.toUpperCase()}
    </span>
  )
}
