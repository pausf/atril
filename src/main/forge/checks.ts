import type { IpcMain } from 'electron'
import type { MrCheck, MrChecks, MrCommit, MrCommits } from '../../preload/api'
import { FORGE_NAME } from '../credentials/forge'
import { t } from '../lang'
import { netProblem } from '../net-problem'
import { callsTo, Refused, type ActDeps, type Call } from './act'
import { GH_FAIL, GL_FAIL, GL_RUNNING } from './mrs'

const FULL = 100
const PAGES = 3
/** GitHub lists no more commits of a PR than these. */
const GH_COMMITS = 250

interface GhCommit {
  sha: string
  html_url: string
  /** Null when git knows no name or date for it. */
  commit: { message: string; author: { name: string } | null; committer: { date: string } | null }
}
interface GlCommit {
  id: string
  web_url: string
  title: string
  author_name: string
  committed_date: string
}
interface GhRun {
  name: string
  status: string
  conclusion: string | null
  html_url: string
  app: { name: string } | null
  started_at: string | null
  completed_at: string | null
}
interface GlJob {
  name: string
  status: string
  stage: string
  web_url: string
  started_at: string | null
  finished_at: string | null
  allow_failure: boolean
}

type State = MrCheck['state']
const ORDER: State[] = ['failed', 'running', 'waiting', 'passed', 'skipped']

function ghState({ status, conclusion }: GhRun): State {
  // Held until somebody approves it.
  if (status === 'waiting') return 'skipped'
  if (status !== 'completed') return status === 'in_progress' ? 'running' : 'waiting'
  if ([...GH_FAIL, 'startup_failure'].includes(conclusion!)) return 'failed'
  return conclusion === 'success' ? 'passed' : 'skipped'
}
/** `held`: the pipeline waits for a job of a person's, and what comes after does not start by itself. */
function glState(status: string, held: boolean): State {
  if (held && status === 'created') return 'skipped'
  if (GL_FAIL.includes(status)) return 'failed'
  if (status === 'running' || status === 'canceling') return 'running'
  if (GL_RUNNING.includes(status)) return 'waiting'
  return status === 'success' ? 'passed' : 'skipped'
}

const took = (from: string | null, to: string | null): { seconds?: number } => (from && to ? { seconds: Math.round((Date.parse(to) - Date.parse(from)) / 1000) } : {})

/** M95: up to three pages, as the forge gives them. */
async function paged<T>(call: Call, path: string): Promise<T[]> {
  const all: T[] = []
  for (let page = 1; page <= PAGES; page++) {
    const got = await call<T[]>(`${path}?per_page=${FULL}&page=${page}`)
    all.push(...got)
    if (got.length < FULL) break
  }
  return all
}

async function commitsOf(github: boolean, ref: string, call: Call): Promise<{ commits: MrCommit[]; more?: true }> {
  if (github) {
    const all = await paged<GhCommit>(call, `${ref}/commits`)
    const commits = all.map(({ sha, html_url, commit: c }) => ({ sha, title: c.message.split('\n')[0]!, author: c.author?.name ?? '', at: c.committer?.date ?? '', url: html_url }))
    return { commits: commits.reverse(), ...(all.length >= GH_COMMITS && { more: true }) }
  }
  const all = await paged<GlCommit>(call, `${ref}/commits`)
  return { commits: all.map((c) => ({ sha: c.id, title: c.title, author: c.author_name, at: c.committed_date, url: c.web_url })), ...(all.length === PAGES * FULL && { more: true }) }
}

async function checksOf(github: boolean, ref: string, call: Call): Promise<{ checks: MrCheck[]; more?: true }> {
  let checks: MrCheck[]
  let more: boolean
  if (github) {
    const sha = (await call<{ head?: { sha: string } }>(ref)).head?.sha
    if (!sha) return { checks: [] }
    const { total_count, check_runs } = await call<{ total_count: number; check_runs: GhRun[] }>(`${ref.slice(0, ref.lastIndexOf('/pulls/'))}/commits/${sha}/check-runs?per_page=${FULL}`)
    checks = check_runs.map((r) => ({ name: r.name, ...(r.app && { group: r.app.name }), state: ghState(r), ...took(r.started_at, r.completed_at), url: r.html_url }))
    more = total_count > check_runs.length
  } else {
    // The one the listing's state comes from (M4); in a fork it is of another project.
    const pipeline = (await call<{ head_pipeline?: { id: number; project_id: number; status: string } | null }>(ref)).head_pipeline
    if (!pipeline) return { checks: [] }
    const path = `/projects/${pipeline.project_id}/pipelines/${pipeline.id}/jobs`
    const jobs = await call<GlJob[]>(`${path}?per_page=${FULL}`)
    checks = jobs.map((j) => ({ name: j.name, group: j.stage, state: glState(j.status, pipeline.status === 'manual'), ...took(j.started_at, j.finished_at), ...(j.allow_failure && { optional: true as const }), url: j.web_url }))
    more = jobs.length === FULL && (await call<GlJob[]>(`${path}?per_page=1&page=${FULL + 1}`)).length > 0
  }
  return { checks: ORDER.flatMap((s) => checks.filter((c) => c.state === s)), ...(more && { more: true }) }
}

/** M95, M96: what was committed in an MR of the latest listing, and how its checks went. */
export function createChecks({ store, fetchImpl = fetch, target }: Pick<ActDeps, 'store' | 'fetchImpl' | 'target'>): { commits: (url: string) => Promise<MrCommits>; checks: (url: string) => Promise<MrChecks> } {
  const reading =
    <T,>(of: (github: boolean, ref: string, call: Call) => Promise<T>) =>
    async (url: string) => {
      const e = target(url)
      if (!e) return { error: t('This MR is no longer in the list: refresh'), fix: 'retry' as const }
      const secret = await store.readSecret(e.forge).catch(() => undefined)
      if (!secret?.['token']) return { error: t('Connect GitHub or GitLab in Settings'), fix: 'settings' as const }
      try {
        return await of(e.forge === 'github', e.ref, callsTo(e.forge, secret, fetchImpl, ''))
      } catch (err) {
        return err instanceof Refused ? err.refusal : netProblem(FORGE_NAME[e.forge], { error: err })
      }
    }
  return { commits: reading(commitsOf), checks: reading(checksOf) }
}

/** An address that is not a text is in no list. */
export function serveChecks(ipc: Pick<IpcMain, 'handle'>, d: ReturnType<typeof createChecks>): void {
  ipc.handle('atril:mr:commits', (_e, url: unknown) => d.commits(String(url)))
  ipc.handle('atril:mr:checks', (_e, url: unknown) => d.checks(String(url)))
}
