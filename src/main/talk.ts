import type { IpcMain } from 'electron'
import type { WorkRefusal, WorkspaceResult } from '../preload/api'
import { chatPage } from './chat'
import { inTerminal } from './doctor'
import { t } from './lang'
import { readRepos } from './repos'
import type { Runner } from './run'
import { isTrusted } from './trust'
import { listWorkspaces, openWorktree } from './workspaces'

const MAX_TASK = 2000
const MAX_ANSWER = 800
/** As W1464 gives one back; a path is not one. */
const COMMAND = /^\/[\w:-]+(\s|$)/
const cut = (s: string, max: number): string => (s.length > max ? `${s.slice(0, max - 1).trimEnd()}…` : s)

const folderOf = async (repoId: string): Promise<{ path: string } | WorkRefusal> =>
  (await readRepos()).find((r) => r.id === repoId) ?? { error: t('There is no repo “{id}”', { id: repoId }) }

/** W1556: the project's own conversation, in the person's folder and with nothing that can change it. */
export async function openTalk(repoId: string, run: Runner): Promise<WorkspaceResult> {
  const open = (await listWorkspaces(run)).find((w) => w.talk && w.repoId === repoId)
  if (open) return { workspace: open }
  const repo = await folderOf(repoId)
  if ('error' in repo) return repo
  // Before asking for trust: a folder that is gone or has no git says so instead (W155).
  const on = await run('git', ['-C', repo.path, 'branch', '--show-current'])
  if (on.code === 0 && !(await isTrusted(repo.path))) return { error: t('Claude Code does not know the folder of {repo} yet: it asks you once whether you trust it.', { repo: repoId }), fix: 'trust' }
  const branch = on.stdout.trim() || (await run('git', ['-C', repo.path, 'rev-parse', '--short', 'HEAD'])).stdout.trim() || 'main'
  return openWorktree({ repoId, branch, agent: 'claude', review: true, talk: true, title: t('Conversation@@project') }, run)
}

/** W1558: what was said, as the text of a task: no model is asked. */
export async function requestOf(id: string, run: Runner): Promise<string> {
  if (!(await listWorkspaces(run)).some((w) => w.id === id && w.talk)) return ''
  const page = await chatPage(id)
  if ('unreadable' in page) return ''
  const said = page.messages.flatMap((m) => (m.kind === 'person' && m.asked === undefined && !COMMAND.test(m.text) ? [m.text.trim()] : [])).filter(Boolean)
  if (said.length === 0) return ''
  const answer = page.messages.findLast((m) => m.kind === 'agent')
  const tail = answer?.kind === 'agent' ? `\n\n${t('The last thing Claude said:')}\n${cut(answer.text.trim(), MAX_ANSWER)}` : ''
  while (said.length > 1 && said.join('\n\n').length + tail.length > MAX_TASK) said.shift()
  return cut(said.join('\n\n'), MAX_TASK - tail.length) + tail
}

export function serveTalk(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  const opening = new Map<string, Promise<WorkspaceResult>>()
  ipc.handle('atril:open:talk', (_e, repoId: unknown) => {
    const id = String(repoId)
    const now = opening.get(id) ?? openTalk(id, run).finally(() => opening.delete(id))
    opening.set(id, now)
    return now
  })
  ipc.handle('atril:open:claude', async (_e, repoId: unknown) => {
    const repo = await folderOf(String(repoId))
    return 'error' in repo ? repo : inTerminal(`cd '${repo.path.replace(/'/g, "'\\''")}' && claude`, run)
  })
  ipc.handle('atril:open:request', (_e, id: unknown) => requestOf(String(id), run))
}
