import type { AgentState, FlowStage } from '../../preload/api'
import { Icon } from './Icon'

export type WorkMark = 'off' | 'you' | 'unseen' | 'run' | 'done' | 'none'

/** W1454: the first that applies. `accepted` is the commit accepted on «Por revisar», if any. */
export function markOf(state: AgentState, flow: FlowStage | null | undefined, accepted: string | undefined): WorkMark {
  if (state === 'stopped' || state === 'paused') return 'off'
  if (state === 'needs-you') return 'you'
  if (flow?.stage === 'landed' && !accepted) return 'unseen'
  return state === 'working' ? 'run' : 'none'
}

export function Mark({ mark, words }: { mark: WorkMark; words: string }) {
  return (
    <span className={`mark ${mark}`} title={words}>
      {mark === 'run' && <Icon name="working" size={12} className="spin" />}
      <span className="sr-only">{words}</span>
    </span>
  )
}
