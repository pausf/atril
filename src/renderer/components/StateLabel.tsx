import type { AgentState } from '../../preload/api'
import { useT, useUi, type T } from '../ui'
import { Icon } from './Icon'

/** The state in words: the label, the row's mark and its fact say the same. */
export const stateWords = (t: T, state: AgentState): string =>
  ({ working: t('working'), 'needs-you': t('needs you'), done: t('done@@state'), paused: t('paused'), stopped: t('stopped'), idle: t('waiting@@state') })[state]

/** W1897: how a work goes, in the person's own phrases where they wrote them. */
export function useSaid(): (state: AgentState, unseen?: boolean) => string {
  const t = useT()
  const { own } = useUi()
  return (state, unseen) => (unseen ? (own.done ?? t('To review@@work')) : ((state === 'needs-you' ? own.waits : state === 'working' ? own.working : undefined) ?? stateWords(t, state)))
}

/** An agent's state as text with its icon: the same in the list, the «Todos» cards and the work header. */
export function StateLabel({ state, merged }: { state: AgentState; merged?: boolean }) {
  const t = useT()
  const said = useSaid()
  // W309, W336: a merged work says so instead of what its agent is doing.
  if (merged)
    return (
      <span className="state done" title={t('Merged')}>
        <Icon name="done" size={16} /> {t('Merged')}
      </span>
    )
  return (
    <span className={`state ${state}`} title={said(state)}>
      <Icon name={state} size={16} className={state === 'working' ? 'spin' : undefined} /> {said(state)}
    </span>
  )
}
