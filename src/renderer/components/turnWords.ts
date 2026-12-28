import { localiseActivity } from '../../preload/activity-i18n'
import type { AgentWait } from '../../preload/api'
import type { T } from '../ui'

/** W1684: Claude ended the turn, not the agent. */
export function claudeStopped({ why }: AgentWait): boolean {
  return why === 'limit' || why === 'login' || why === 'failed'
}
/** An end of turn, or a wait the hook did not name: why it stopped (W293), else what it said. */
export function turnWords(t: T, wait: AgentWait): string {
  if (claudeStopped(wait)) return localiseActivity(wait.text!, t)
  if (wait.why === 'loop') return t('It repeats itself: looks like a loop')
  if (wait.why === 'stuck') return t('Goes round without moving forward: it may be stuck')
  if (wait.why === 'cap') return t('Stopped 5 times with open boxes: it may be stuck')
  if (wait.said) return t('Stopped because: “{said}”', { said: wait.said })
  const said = wait.text ? localiseActivity(wait.text, t) : ''
  const words = wait.text?.startsWith('Claude dice: ') ? wait.text.slice('Claude dice: '.length) : ''
  return words ? t('Finished: {text}', { text: words }) : wait.kind === 'turn-end' || !said ? t('Finished its turn') : said
}
