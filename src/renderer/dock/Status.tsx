import type { AgentState, NextItem, WorkspaceView } from '../../preload/api'
import { stateOf } from '../agents'
import { useT } from '../ui'

/** W1878: how the works go, in the title bar; pressed, it goes to what comes next. */
export function Status({ works, states, next, onNext }: { works: WorkspaceView[]; states: Record<string, AgentState>; next: NextItem | undefined; onNext: () => void }) {
  const t = useT()
  const count = (state: AgentState): number => works.filter((w) => stateOf(states, w) === state).length
  const you = count('needs-you')
  const run = count('working')
  const done = count('done')
  const rest = [run > 0 && (run === 1 ? t('1 works by itself') : t('{n} work by themselves', { n: run })), done > 0 && (done === 1 ? t('1 ready to look at') : t('{n} ready to look at', { n: done }))].filter(Boolean)
  if (you + rest.length === 0 && !next) return null
  return (
    <button type="button" className="bar-status" data-tour="next-up" title={next && t('⌘↩ next')} disabled={!next} onClick={onNext}>
      <b>{you === 0 ? t('Nobody waits for you') : you === 1 ? t('1 waits for you') : t('{n} wait for you', { n: you })}</b>
      {rest.length > 0 && <span>{rest.join(' · ')}</span>}
    </button>
  )
}
