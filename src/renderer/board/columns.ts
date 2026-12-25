import type { AgentState, StageName } from '../../preload/api'

export type Column = 'todo' | 'doing' | 'test' | 'done'

/** What Atril already knows of a work, and all its column depends on. */
export interface Where {
  /** Marked so, or merged from the board a moment ago. */
  merged: boolean
  state: AgentState
  stage: StageName | undefined
  /** Its QA runs now. */
  live: boolean
  /** Its QA report has something in it. */
  tested: boolean
}

/** W1577: worked out each time and never stored, so it cannot disagree with the agent. */
export function columnOf({ merged, state, stage, live, tested }: Where): Exclude<Column, 'todo'> {
  if (merged) return 'done'
  if (live) return 'test'
  if (state === 'working' || state === 'needs-you' || state === 'paused') return 'doing'
  return tested || stage === 'terminado' || stage === 'aterrizado' ? 'test' : 'doing'
}
