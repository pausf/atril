import type { BotTurn } from './api'

type Say = (key: string, vars?: Record<string, string>) => string

/** BT3: how a message stands, where its answer would be. */
export function standing(t: Say, turn: Pick<BotTurn, 'state' | 'answer' | 'error'>): string | null {
  switch (turn.state) {
    case 'queued':
      return t('In its queue')
    case 'running':
      return t('Working in OpenBot…')
    case 'failed':
      return turn.error ? t('It failed: {why}', { why: turn.error }) : t('It failed')
    case 'interrupted':
    case 'cancelled':
      return turn.error ? t('It was stopped: {why}', { why: turn.error }) : t('It was stopped')
    case 'lost':
      return t('OpenBot no longer knows about this message.')
    default:
      return turn.answer ? null : t('It ended without saying anything.')
  }
}

/** BT5: OpenBot's word for what a permission is for; one it adds some day is shown as it says it. */
export const permissionKind = (t: Say, kind: string): string => (kind === 'command' ? t('Run a command') : kind === 'file-change' ? t('Change files') : kind)
