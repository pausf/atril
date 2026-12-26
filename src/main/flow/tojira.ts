import { join } from 'node:path'
import type { ToJiraResult } from '../../preload/api'
import type { JiraCreds } from '../credentials/check'
import { KEY_RE } from '../jira/place'
import { t } from '../lang'
import { netProblem } from '../net-problem'
import { readRecords, writeRecords } from '../workspaces'
import { checklistSource, listBoxes, type BoxItem } from './checklist'
import { splitCloses } from './closes'
import { readDocs } from './document'
import { listedCriteria } from './closes'

export const text = (s: string, strong = false) => ({ type: 'text', text: s, ...(strong && { marks: [{ type: 'strong' }] }) })
const heading = (level: number, s: string) => ({ type: 'heading', attrs: { level }, content: [text(s)] })
const paragraph = (...content: object[]) => ({ type: 'paragraph', content })
export const bullets = (items: object[][]) => ({ type: 'bulletList', content: items.map((i) => ({ type: 'listItem', content: [paragraph(...i)] })) })
const plain = (s: string): string => s.replace(/\*\*|`/g, '')

/** F55: the change's criteria and boxes as a Jira document, without what only the repo's readers use; null with no criteria. */
export function contractDoc(change: string, docs: { name: string; text: string }[], boxes: BoxItem[]) {
  const criteria = listedCriteria(docs).flatMap((line) => {
    const m = /^- \*\*(\w+)\*\*(.*)/.exec(line)
    // Jira refuses an empty text node.
    return m ? [[text(m[1]!, true), ...(m[2] ? [text(plain(m[2]))] : [])]] : []
  })
  if (!criteria.length) return null
  return {
    type: 'doc',
    version: 1,
    content: [
      heading(3, t('Contract of {change}', { change })),
      paragraph(text(t('Posted from Atril.'))),
      heading(4, t('Criteria')),
      bullets(criteria),
      ...(boxes.length ? [heading(4, t('Boxes')), bullets(boxes.map((b) => [text(`${b.closed ? '✓' : '☐'} ${plain(splitCloses(b.text).text)}`)]))] : [])
    ]
  }
}

/** One comment on that task: a new one, or `kept` written again. */
export const sendComment = (creds: JiraCreds, key: string, body: object, { kept }: { kept?: string }, fetchImpl: typeof fetch = fetch): Promise<Response> =>
  fetchImpl(new URL(`/rest/api/3/issue/${key}/comment${kept ? `/${encodeURIComponent(kept)}` : ''}`, new URL(creds.site).origin), {
    method: kept ? 'PUT' : 'POST',
    headers: { Authorization: `Basic ${Buffer.from(`${creds.email}:${creds.token}`).toString('base64')}`, Accept: 'application/json', 'Content-Type': 'application/json' },
    body: JSON.stringify({ body }),
    signal: AbortSignal.timeout(10_000)
  })

/** F56, F57: one comment per work and change, found again by the id the work's record keeps. */
export function createToJira(o: {
  find: (id: string) => Promise<{ path: string; jiraKey?: string; jiraComments?: Record<string, string> } | undefined>
  creds: () => Promise<JiraCreds | null>
  fetchImpl?: typeof fetch
}): { publish(id: string): Promise<ToJiraResult> } {
  const { fetchImpl } = o
  const publish = async (id: string): Promise<ToJiraResult> => {
    const ws = await o.find(id)
    if (!ws?.jiraKey || !KEY_RE.test(ws.jiraKey)) return { error: t('This work has no Jira task.') }
    const key = ws.jiraKey
    const docs = await readDocs(ws.path)
    if (!docs) return { error: t('This work has no Libretto change yet.'), fix: 'retry' }
    const source = await checklistSource(join(ws.path, '.agents', 'changes', docs.change))
    const body = contractDoc(docs.change, docs.files, source ? listBoxes(source.text, source.file === 'proposal.md') : [])
    if (!body) return { error: t('The change has no criteria to publish yet.'), fix: 'retry' }
    const creds = await o.creds()
    if (!creds) return { error: t('Connect Jira in Settings.'), fix: 'settings' }
    try {
      const kept = ws.jiraComments?.[docs.change]
      let res = await sendComment(creds, key, body, kept ? { kept } : {}, fetchImpl)
      // Someone deleted it in Jira.
      if (kept && res.status === 404) res = await sendComment(creds, key, body, {}, fetchImpl)
      if (!res.ok) return netProblem('Jira', { status: res.status })
      const { id: comment } = (await res.json()) as { id?: unknown }
      if (typeof comment !== 'string') return { error: t('Jira did not return the comment.') }
      // Re-read: the list may have changed while Jira answered.
      const keep = async (): Promise<void> => writeRecords((await readRecords()).map((r) => (r.id === id ? { ...r, jiraComments: { ...r.jiraComments, [docs.change]: comment } } : r)))
      // Jira has the contract either way; an id that was not kept only means a new comment next time.
      await keep().catch(() => undefined)
      return { key }
    } catch (error) {
      return netProblem('Jira', { error })
    }
  }
  // A press while another waits, from a panel that was left and opened again, would post a second comment.
  const waiting = new Map<string, Promise<ToJiraResult>>()
  return {
    publish: (id) => {
      const now = waiting.get(id) ?? publish(id).finally(() => waiting.delete(id))
      waiting.set(id, now)
      return now
    }
  }
}
