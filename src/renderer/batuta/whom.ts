import type { AgentState, AgentWait, SubagentEntry, WorkspaceView } from '../../preload/api'
import { isStopped, stateOf } from '../agents'
import { nameOf as subName } from '../chat/Team'
import { nameOf, type Project } from '../projects'

/** One that can be written to: a work's agent, or a subagent of it. */
export interface Session {
  work: WorkspaceView
  sub?: SubagentEntry
  branch?: string
}

export const keyOf = (s: Session): string => (s.sub ? `${s.work.id}/${s.sub.id}` : s.work.id)
export const labelOf = (s: Session): string => (s.sub ? `${subName(s.sub)} · ${nameOf(s.work)}` : nameOf(s.work))

/** A wait not read yet may be a question. */
export const asks = (wait: AgentWait | null | undefined): boolean => wait === undefined || wait?.kind === 'question' || wait?.kind === 'permission'

/** W1812: each work that can be written to, followed by its running subagents. */
export function sessionsOf(project: Project, states: Record<string, AgentState>, waits: Record<string, AgentWait | null>, subs: Record<string, SubagentEntry[]>, branches: Record<string, string>): Session[] {
  return project.works
    .filter((w) => !isStopped(states, w) && !(stateOf(states, w) === 'needs-you' && asks(waits[w.id])))
    .flatMap((work) => [{ work }, ...(subs[work.id] ?? []).filter((e) => e.endedAt === undefined).map((sub) => ({ work, sub, branch: branches[`${work.id}/${sub.id}`] }))])
}

const KEY = /\b[a-z][a-z0-9]*-\d+\b/g

/** A Jira key whole, and every other word of four letters or more; without accents or case. */
function words(text: string): string[] {
  const plain = text.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  return [...new Set([...(plain.match(KEY) ?? []), ...plain.replace(KEY, '').split(/[^a-z0-9]/).filter((w) => w.length >= 4)])]
}

/** A final «s» or «es» says nothing. */
const same = (a: string, b: string): boolean => a === b || a === `${b}s` || a === `${b}es` || b === `${a}s` || b === `${a}es`

/** W1812: who shares most words; on a draw, or with none, `aimed`, whom the box already said, and else the work with the latest activity. */
export function whom(text: string, sessions: Session[], latest: Record<string, { at: number }>, aimed?: string): Session | undefined {
  const written = words(text)
  const scored = sessions.map((s) => {
    const about = words(s.sub ? `${subName(s.sub)} ${s.branch ?? ''}` : `${nameOf(s.work)} ${s.work.branch} ${s.work.jiraKey ?? ''}`)
    return { s, score: written.filter((w) => about.some((a) => same(w, a))).length }
  })
  const most = Math.max(...scored.map((x) => x.score))
  const best = scored.filter((x) => x.score === most).map((x) => x.s)
  if (best.length < 2) return best[0]
  const said = sessions.find((s) => keyOf(s) === aimed)
  if (said && best.some((s) => s === said || (!said.sub && s.work === said.work))) return said
  const at = (s: Session): number => latest[s.work.id]?.at ?? 0
  const work = best.reduce((a, b) => (at(b) > at(a) ? b : a)).work
  return sessions.find((s) => s.work.id === work.id && !s.sub)
}
