import type { QaBugRequest, QaBugResult, QaReport, QaLaunchResult } from '../preload/api'
import type { JiraBoard } from '../preload/api'
import type { JiraCreds } from './credentials/check'
import { t } from './lang'
import { createIssue } from './libretto'
import { launchQa, qaPane } from './qa'
import { keepBefore } from './qa-before'
import { isObject, readEntries } from './qa-entries'
import { isHeld } from './qa-live'
import { qaTargets } from './qa-targets'
import { readCriteria } from './qa-criteria'
import { reading, type Runner } from './run'
import { liveWorkspace, replyGone, waitOf } from './status'
import { paneText, pasteText, sendText } from './tmux'
import { readRecords } from './workspaces'

async function recordOf(id: string) {
  return (await readRecords()).find((r) => r.id === id && r.mode !== 'review')
}

/** W113: what the QA screen reads every 3 s; null for a workspace that is not in the list. */
export async function qaReport(id: string, run: Runner): Promise<QaReport | null> {
  const ws = await recordOf(id)
  if (!ws) return null
  const { change, criteria } = await readCriteria(ws.path)
  const [{ entries, at }, listed, head] = await Promise.all([
    readEntries(id, new Set(criteria.map((c) => c.id))),
    qaTargets(id),
    reading(run)('git', ['-C', ws.path, 'rev-parse', '--short', 'HEAD'])
  ])
  const targets = listed?.targets ?? []
  return { change, criteria, entries, at, target: targets.find((x) => x.key === listed?.chosen) ?? null, targets, note: listed?.note ?? null, branch: ws.branch, head: head.code === 0 ? head.stdout.trim() : '' }
}

/** W116: types the request into the live QA pane, or launches QA with it at the end of its prompt. */
export async function qaRetest(id: string, criterion: string | null, run: Runner): Promise<QaLaunchResult> {
  const ws = await recordOf(id)
  if (!ws) return { error: t('That work no longer exists') }
  const { criteria } = await readCriteria(ws.path)
  const found = criterion === null ? null : criteria.find((c) => c.id === criterion)
  if (criterion !== null && !found) return { error: t('That criterion is no longer in the change') }
  const request = found
    ? t('Test only criterion {id}: {text}. Update report.json.', { id: found.id, text: found.text.replace(/\.+$/, '') })
    : t('Test all the criteria again and update report.json.')
  if (await isHeld(id, run)) return { error: t('You have the screen: give it back to Claude first') }
  const pane = await qaPane(id, run)
  if (!pane) return launchQa(id, run, request, undefined, criterion)
  // ponytail: read off its screen, as no hook tells of this pane; its Enter would choose what is highlighted.
  if (/❯ \d+\. /.test(await paneText(pane, run))) return { error: t('The agent is waiting for your answer: answer it first.') }
  await keepBefore(id, ws.path, criterion)
  return (await sendText(pane, request, run)) ? { ok: true } : { error: t('Could not write to the QA pane') }
}

interface BugDeps {
  run: Runner
  creds: JiraCreds | null
  board: JiraBoard | null
  fetchImpl?: typeof fetch
}

/** W118: one issue in Jira, or one bracketed paste into the workspace's agent pane. */
export async function qaBug(id: string, req: QaBugRequest, deps: BugDeps): Promise<QaBugResult> {
  const { title, body } = (isObject(req) ? req : {}) as Partial<QaBugRequest>
  if (typeof title !== 'string' || typeof body !== 'string' || title.trim() === '' || (req.to !== 'jira' && req.to !== 'agent')) return { error: t('The bug has no title') }
  if (!(await recordOf(id))) return { error: t('That work no longer exists') }
  if (req.to === 'jira') {
    if (!deps.creds || !deps.board) return { error: t('Connect Jira and pick a board in Settings.') }
    return createIssue(deps.creds, deps.board, title.trim(), body, deps.fetchImpl)
  }
  const ws = await liveWorkspace(id, deps.run)
  if (!ws) return { error: replyGone() }
  // The Enter after the paste would answer an open question, or allow a permission.
  const wait = await waitOf(ws.session)
  if (wait && wait.kind !== 'turn-end') return { error: t('The agent is waiting for your answer: answer it first.') }
  return (await pasteText(ws.paneId, `${title.trim()}\n\n${body}`, deps.run)) ? { ok: true } : { error: replyGone() }
}

/** W181: armed by each launch; the first report modified after it with every criterion `pass` or `fail` is one call. */
export function createQaDone(done: (id: string, pass: number, fail: number) => void) {
  const armed = new Map<string, number>()
  return {
    arm: (id: string, at: number = Date.now()): void => void armed.set(id, at),
    armed: (): number => armed.size,
    async check(): Promise<void> {
      for (const [id, at] of armed) {
        const ws = await recordOf(id)
        if (!ws) {
          armed.delete(id)
          continue
        }
        const { criteria } = await readCriteria(ws.path)
        if (criteria.length === 0) continue
        const { entries, at: mtime } = await readEntries(id, new Set(criteria.map((c) => c.id)))
        if (mtime <= at || entries.length < criteria.length || entries.some((e) => e.status === 'untested')) continue
        armed.delete(id)
        done(id, entries.filter((e) => e.status === 'pass').length, entries.filter((e) => e.status === 'fail').length)
      }
    }
  }
}
