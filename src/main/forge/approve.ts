import type { MrActResult } from '../../preload/api'
import { t } from '../lang'
import { createAct, moved, type ActDeps } from './act'

/** M81: approves an MR of Me toca revisar on the commit the person had on screen, and on no other. */
export function createApprove(deps: ActDeps) {
  const act = createAct(deps)
  return (url: string, head: string, confirmed: boolean): Promise<MrActResult> =>
    act(url, confirmed, 'review', (forge) => t('{forge} did not let this MR be approved.', { forge }), async ({ forge, ref }, call) => {
      const mr = await call<{ sha?: string; head?: { sha?: string } }>(ref)
      // GitHub takes a review of an older commit without a word.
      if ((forge === 'github' ? mr.head?.sha : mr.sha) !== head) throw moved()
      await (forge === 'github' ? call(`${ref}/reviews`, { method: 'POST', body: { event: 'APPROVE', commit_id: head } }) : call(`${ref}/approve`, { method: 'POST', body: { sha: head } }))
    })
}
