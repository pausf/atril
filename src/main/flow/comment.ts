import type { IpcMain } from 'electron'
import type { ToJiraResult } from '../../preload/api'
import { KEY_RE } from '../jira/place'
import { t } from '../lang'
import { netProblem } from '../net-problem'
import { createToJira, sendComment } from './tojira'

const MOST = 30_000

type Node = { type: string; attrs?: object; content?: object[] }

/** Bold and code in a line; anything else, as it was written. */
function inline(s: string): object[] {
  return s.split(/((?<!`)`+[^`]+`+|\*\*[^*]+\*\*)/).flatMap((part) => {
    if (!part) return []
    // As many quotes to close it as to open it.
    const code = /^(`+)([^`]+)\1$/.exec(part)
    if (code) return [{ type: 'text', text: code[2]!, marks: [{ type: 'code' }] }]
    if (/^\*\*[^*]+\*\*$/.test(part)) return [{ type: 'text', text: part.slice(2, -2), marks: [{ type: 'strong' }] }]
    return [{ type: 'text', text: part }]
  })
}
const lines = (rows: string[]): object[] => rows.flatMap((r, i) => [...(i ? [{ type: 'hardBreak' }] : []), ...inline(r)])

/**
 * F60: words with Markdown as Jira's own document.
 * ponytail: line by line and lists of one level; a real parser when nested lists or tables are missed there.
 */
export function commentDoc(words: string): { type: 'doc'; version: 1; content: Node[] } {
  const content: Node[] = []
  const rows = words.replace(/\r\n?/g, '\n').split('\n')
  let said: string[] = []
  const flush = (): void => {
    if (said.length) content.push({ type: 'paragraph', content: lines(said) })
    said = []
  }
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!
    // After three quotes there are no more in the line: that is code in it.
    const fence = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})\s*(\S*)/.exec(row)
    const heading = /^(#{1,6}) +(\S.*)/.exec(row)
    const item = /^\s*(?:[-*+]|(\d{1,9})[.)]) +(\S.*)/.exec(row)
    if (fence) {
      flush()
      const end = rows.findIndex((r, j) => j > i && r.trim().includes(fence[1]!) && new Set(r.trim()).size === 1)
      const code = rows.slice(i + 1, end === -1 ? undefined : end).join('\n')
      // Jira refuses an empty text node.
      content.push({ type: 'codeBlock', attrs: fence[2] ? { language: fence[2] } : {}, content: code ? [{ type: 'text', text: code }] : [] })
      if (end === -1) break
      i = end
    } else if (heading) {
      flush()
      content.push({ type: 'heading', attrs: { level: heading[1]!.length }, content: inline(heading[2]!) })
    } else if (item) {
      flush()
      const type = item[1] ? 'orderedList' : 'bulletList'
      const last = content.at(-1)
      const li = { type: 'listItem', content: [{ type: 'paragraph', content: inline(item[2]!) }] }
      if (last?.type === type && rows[i - 1]!.trim()) last.content!.push(li)
      else content.push({ type, ...(item[1] && { attrs: { order: Number(item[1]) } }), content: [li] })
    } else if (row.trim()) said.push(row.trimEnd())
    else flush()
  }
  flush()
  return { type: 'doc', version: 1, content }
}

/** What goes to the work's task: its contract (F56), and F60, one new comment with the person's words. */
export function serveJira(
  ipc: Pick<IpcMain, 'handle'>,
  o: Parameters<typeof createToJira>[0]
): void {
  const post = async (id: string, words: string): Promise<ToJiraResult> => {
    if (!words.trim()) return { error: t('Write something to publish.') }
    if (words.length > MOST) return { error: t('It is too long for a comment.') }
    const key = (await o.find(id))?.jiraKey
    if (!key || !KEY_RE.test(key)) return { error: t('This work has no Jira task.') }
    const creds = await o.creds()
    if (!creds) return { error: t('Connect Jira in Settings.'), fix: 'settings' }
    try {
      const res = await sendComment(creds, key, commentDoc(words), {}, o.fetchImpl)
      return res.ok ? { key } : netProblem('Jira', { status: res.status })
    } catch (error) {
      return netProblem('Jira', { error })
    }
  }
  const { publish } = createToJira(o)
  ipc.handle('atril:flow:toJira', (_e, id: unknown) => publish(String(id)))
  // By its words too: other words are another comment.
  const waiting = new Map<string, Promise<ToJiraResult>>()
  ipc.handle('atril:out:task', (_e, id: unknown, words: unknown) => {
    const [work, said] = [String(id), typeof words === 'string' ? words : '']
    const key = `${work} ${said}`
    const now = waiting.get(key) ?? post(work, said).finally(() => waiting.delete(key))
    waiting.set(key, now)
    return now
  })
}
