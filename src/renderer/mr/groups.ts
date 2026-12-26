import type { MrItem, MrLists, MrScore } from '../../preload/api'

export type Criticality = 'critical' | 'high' | 'medium' | 'low'
export type GroupId = 'you' | 'others' | 'ready' | 'following'
export interface Group {
  id: GroupId
  rows: MrItem[]
}

/** The risk Claude gave, with a name. */
export const criticalityOf = (s: MrScore | undefined): Criticality | undefined => (s ? (s.ai.risk >= 5 ? 'critical' : s.ai.risk === 4 ? 'high' : s.ai.risk === 3 ? 'medium' : 'low') : undefined)

/** M72: what nobody has looked at is not known to be harmless. */
export const isSerious = (c: Criticality | undefined): boolean => c !== 'medium' && c !== 'low'

const rank = (c: Criticality | undefined): number => (c ? { critical: 0, high: 1, medium: 3, low: 4 }[c] : 2)

/** M69, M70: by whose turn it is, the most critical first. */
export function groupsOf(r: MrLists, scores: Record<string, MrScore>): Group[] {
  const waits = (m: MrItem): boolean => !!m.conflict || m.ci === 'fail' || !!m.waiting
  const ready = (m: MrItem): boolean => !!m.mergeable && (m.ci === 'pass' || m.ci === 'none')
  const level = (m: MrItem): number => rank(criticalityOf(scores[m.url]))
  const sorted = (rows: MrItem[]): MrItem[] => rows.sort((a, b) => level(a) - level(b) || b.updatedAt.localeCompare(a.updatedAt))
  const calm = r.mine.filter((m) => !waits(m))
  return [
    { id: 'you', rows: sorted([...r.review, ...r.mine.filter(waits)]) },
    { id: 'others', rows: sorted(calm.filter((m) => !ready(m))) },
    { id: 'ready', rows: sorted(calm.filter(ready)) },
    { id: 'following', rows: [...r.following].sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)) }
  ]
}
