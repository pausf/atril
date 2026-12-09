import type { AgentState, InboxResult, NextItem } from '../preload/api'
import { linkedWork } from './jira/inbox'

export interface AgentSnapshot {
  id: string
  state: AgentState
  /** The state file's `at`: when the agent entered this state. */
  at: number
}

/** N1: agents at the stop (W870), then the other agents waiting (each oldest first), then the tasks from «por empezar» no workspace is linked to (I9). */
export function nextUp(states: AgentSnapshot[], inbox: InboxResult | null, records: Array<{ branch?: string; jiraKey?: string }>, stops: ReadonlySet<string> = new Set()): NextItem[] {
  const waiting = states.filter((s) => s.state === 'needs-you').sort((a, b) => a.at - b.at)
  const agents = [
    ...waiting.filter((s) => stops.has(s.id)).map((s): NextItem => ({ kind: 'agent', id: s.id, stop: true })),
    ...waiting.filter((s) => !stops.has(s.id)).map((s): NextItem => ({ kind: 'agent', id: s.id }))
  ]
  if (!inbox || 'error' in inbox) return agents

  // A board's first column keeps the id col-0 even when empty ones are dropped; without a board (or after I18) it is «Por empezar».
  const board = inbox.groups.some((g) => g.id.startsWith('col-'))
  const first = inbox.groups.find((g) => g.id === (board ? 'col-0' : 'todo'))
  const tasks = (first?.keys ?? []).filter((k) => !linkedWork(k, records)).map((key): NextItem => ({ kind: 'task', key }))
  return [...agents, ...tasks]
}
