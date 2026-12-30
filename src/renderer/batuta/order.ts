import type { FlowStage, StageName, WorkspaceView } from '../../preload/api'

type Flows = Record<string, FlowStage | null | undefined>

// The bar's order (W1804).
const STEPS: StageName[] = ['intake', 'spec', 'plan', 'build', 'done', 'landed']

/** Whether `a` started from `b`, straight or through others (W1760). */
function startedFrom(a: WorkspaceView, b: WorkspaceView, works: WorkspaceView[]): boolean {
  const seen = new Set([a.id])
  for (let at: WorkspaceView | undefined = a; at?.on; ) {
    const { branch }: { branch: string } = at.on
    at = works.find((w) => w.branch === branch && !seen.has(w.id))
    if (at === b) return true
    if (at) seen.add(at.id)
  }
  return false
}

/** W1834: below zero while `a` is the first of the two to merge; `works`, those of their project. */
export function first(a: WorkspaceView, b: WorkspaceView, works: WorkspaceView[], flows: Flows): number {
  const chain = Number(startedFrom(a, b, works)) - Number(startedFrom(b, a, works))
  const step = (w: WorkspaceView): number => STEPS.indexOf(flows[w.id]?.stage ?? 'no-libretto')
  const share = (w: WorkspaceView): number => {
    const c = flows[w.id]?.checklist
    return c?.total ? c.closed / c.total : 0
  }
  return chain || step(b) - step(a) || share(b) - share(a) || (a.createdAt ?? 0) - (b.createdAt ?? 0) || (a.id < b.id ? -1 : 1)
}
