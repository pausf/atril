import { existsSync } from 'node:fs'
import { effortError, MODELS } from '../agent'
import type { JiraCreds } from '../credentials/check'
import type { IpcMain } from 'electron'
import type { Effort, Model, StartIssue, StartProposalResult, StartRequest, StartResult, WorkOn } from '../../preload/api'
import { listRepos, readRepos } from '../repos'
import { run as defaultRun, type Runner } from '../run'
import { flowPrompt, openWorktree, unattended, worktreePath } from '../workspaces'
import { t } from '../lang'
import { netProblem } from '../net-problem'
import { BAD_KEY, KEY_RE, place, projectOf } from './place'
import { sitsOn, type Finished } from './stack'

/** I57: one line of the first message, after the command; the flow keeps it in its change document. */
const stackedWords = (branch: string): string =>
  `This branch is stacked on \`${branch}\`: open its request into \`${branch}\`, not into the default branch, and push \`${branch}\` first if the remote does not have it.` // i18n-ignore: words for Claude, not the person
const request = (key: string, auto: boolean | undefined, on: WorkOn | undefined): string => [flowPrompt(key, auto), ...(on ? [stackedWords(on.branch)] : [])].join('\n')

async function freeBranch(repo: { id: string; path: string }, key: string, run: Runner): Promise<{ branch: string; note?: string } | null> {
  const taken = async (b: string): Promise<boolean> =>
    existsSync(worktreePath(repo.id, b)) ||
    (await run('git', ['-C', repo.path, 'rev-parse', '--verify', '--quiet', `refs/heads/${b}`])).code === 0
  if (!(await taken(key))) return { branch: key }
  for (const letter of 'BCDEFGHIJKLMNOPQRSTUVWXYZ') {
    const b = `${key}${letter}`
    if (!(await taken(b))) return { branch: b, note: t('“{key}” already exists in this repo: “{branch}” is suggested', { key, branch: b }) }
  }
  return null
}

export async function proposeStart(
  issue: StartIssue,
  opts: { repoId?: string; model?: Model; auto?: boolean; effort?: Effort; branch?: string } = {},
  run: Runner = defaultRun,
  finished?: Finished
): Promise<StartProposalResult> {
  if (!KEY_RE.test(issue.key)) return { error: BAD_KEY(issue.key) }
  const badEffort = effortError(opts.effort)
  if (badEffort) return { error: badEffort }
  // W41: the shown command is built from the same lists as the one that runs.
  if (opts.model !== undefined && !MODELS.includes(opts.model)) return { error: t('“{model}” is not an available model', { model: String(opts.model) }) }
  const repos = await listRepos(run)
  if (!Array.isArray(repos)) return repos.problem
  const wanted = opts.repoId ?? (await projectOf(issue))
  const repo = repos.find((r) => r.id === wanted)
  // W766: «Lanza» shows the prompt `start` sends.
  if (!repo) return { command: flowPrompt(issue.key, opts.auto) }
  const free = await freeBranch(repo, issue.key, run)
  if (!free) return { error: t('All the branches {key}, {key}B… {key}Z are taken', { key: issue.key }) }
  // What will happen to the branch asked for; the note of the proposed one's name is not about another.
  const typed = opts.branch?.trim() || undefined
  const sits = await sitsOn(issue.key, repo, run, finished, typed === free.branch ? undefined : typed)
  const note = [typed && typed !== free.branch ? undefined : free.note, sits.note].filter(Boolean).join(' · ')
  return { repoId: repo.id, branch: free.branch, mode: repo.mode, reason: repo.reason, command: request(issue.key, opts.auto, sits.on), ...(note && { note }) }
}

/** The window's two calls of a start. */
export function serveStart(
  ipc: Pick<IpcMain, 'handle'>,
  o: { run: Runner; creds: () => Promise<JiraCreds | null>; finished: Finished; changed: () => void }
): void {
  ipc.handle('atril:jira:proposeStart', (_e, issue: StartIssue, repoId?: string, model?: Model, auto?: unknown, effort?: Effort, branch?: unknown) =>
    proposeStart(issue, { repoId, model, auto: auto !== false, effort, ...(typeof branch === 'string' && { branch }) }, o.run, o.finished)
  )
  ipc.handle('atril:jira:start', async (_e, req: StartRequest) => {
    const r = await start(req, { run: o.run, creds: await o.creds() })
    o.changed()
    return r
  })
}

interface Deps {
  run?: Runner
  /** null: Jira not connected. */
  creds: JiraCreds | null
  fetchImpl?: typeof fetch
}

export async function start(req: StartRequest, deps: Deps): Promise<StartResult> {
  const { run = defaultRun } = deps
  if (!KEY_RE.test(req.key)) return { error: BAD_KEY(req.key) }
  if (!MODELS.includes(req.model)) return { error: t('“{model}” is not an available model', { model: String(req.model) }) }
  const badEffort = effortError(req.effort)
  if (badEffort) return { error: badEffort }

  const repo = (await readRepos()).find((r) => r.id === req.repoId)
  const { on } = repo ? await sitsOn(req.key, repo, run, undefined, req.branch) : { on: undefined }
  const opened = await openWorktree(
    { ...(on && { on }), repoId: req.repoId, branch: req.branch, agent: 'claude', model: req.model, effort: req.effort, jiraKey: req.key, title: req.summary, auto: unattended(req.auto), prompt: request(req.key, req.auto, on), ...(req.worktree === true && { worktree: true }) },
    run
  )
  if ('error' in opened) return opened
  // I42: the first start of a group places it; another repo later is only this task's.
  await place(req, req.repoId)

  // Already in progress: nothing to move.
  if (req.group === 'doing') return { workspace: opened.workspace }
  const transitionError = await moveToInProgress(req.key, deps.creds, deps.fetchImpl)
  return transitionError ? { workspace: opened.workspace, transitionError } : { workspace: opened.workspace }
}

interface Transition {
  id?: unknown
  name?: unknown
  to?: { statusCategory?: { key?: unknown } }
}

// Returns an error message, or null when the issue moved. Never echoes network errors (they can carry the token).
async function moveToInProgress(key: string, creds: JiraCreds | null, fetchImpl: typeof fetch = fetch): Promise<string | null> {
  if (!creds) return t('Could not move to In Progress: connect Jira in Settings.')
  const url = new URL(`/rest/api/3/issue/${key}/transitions`, new URL(creds.site.trim()).origin)
  const headers = {
    Authorization: `Basic ${Buffer.from(`${creds.email}:${creds.token}`).toString('base64')}`,
    Accept: 'application/json'
  }
  try {
    const list = await fetchImpl(url, { method: 'GET', headers, signal: AbortSignal.timeout(10_000) })
    if (!list.ok) return t('Could not move to In Progress: {detail}', { detail: netProblem('Jira', { status: list.status }).error })
    const options = ((await list.json()) as { transitions?: Transition[] }).transitions ?? []
    const open = options.filter((tr) => tr.to?.statusCategory?.key === 'indeterminate')
    const pick = open.find((tr) => typeof tr.name === 'string' && /progress|curso/i.test(tr.name)) ?? open[0]
    if (typeof pick?.id !== 'string') return t('Could not move to In Progress: Jira does not offer that transition from its current status.')

    const res = await fetchImpl(url, {
      method: 'POST',
      headers: { ...headers, 'Content-Type': 'application/json' },
      body: JSON.stringify({ transition: { id: pick.id } }),
      signal: AbortSignal.timeout(10_000)
    })
    return res.ok ? null : t('Could not move to In Progress: {detail}', { detail: netProblem('Jira', { status: res.status }).error })
  } catch (err) {
    return err instanceof Error && err.name === 'TimeoutError'
      ? t('Could not move to In Progress: Jira did not answer in 10 s.')
      : t('Could not move to In Progress: could not connect to Jira.')
  }
}
