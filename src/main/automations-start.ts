import type { IpcMain } from 'electron'
import { readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { AgentState, Automation, AutomationRun, Aviso, ForgeId, MrLists, UsageResult } from '../preload/api'
import { createAutomations, serveAutomations } from './automations'
import { checkRepo, checkStuck } from './automations-checks'
import { remoteNaming, reposNaming } from './forge/openmr'
import { t } from './lang'
import { readRepos } from './repos'
import { createLine, serveLine } from './line'
import type { Runner } from './run'
import { agentState, stateDir } from './status'
import { readUi } from './ui'
import { branchProblem, listWorkspacesOrNone, openWorktree, readRecords } from './workspaces'

/** AU6: today's code each time, so a branch of its own each time. */
export function branchOf(name: string, now: number): string {
  const slug = name.normalize('NFD').toLowerCase().replace(/[^a-z0-9\s_-]/g, '').replace(/[\s_-]+/g, '-').slice(0, 40).replace(/^-|-$/g, '')
  const d = new Date(now)
  const two = (n: number): string => String(n).padStart(2, '0')
  return `auto/${slug || 'x'}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`
}

/** Its own words come second, so they can be neither a flag nor a command. */
export const promptOf = (a: Pick<Automation, 'name' | 'text'>): string =>
  `${t('Atril started this by itself: it is the automation «{name}». Only read and report: change no files, and do not commit, push, merge or publish anything.', { name: a.name })}\n\n${a.text ?? ''}`

/** ponytail: any host but github.com reads as GitLab, the only other forge Atril knows. */
async function forgeOf(path: string, run: Runner): Promise<ForgeId | null> {
  const lines = (await run('git', ['-C', path, 'remote', '-v'], { timeoutMs: 5000 })).stdout.split('\n').filter(Boolean)
  const url = (lines.find((l) => l.startsWith('origin\t')) ?? lines[0])?.split(/\s+/)[1]
  return url ? (/(^|[/@.])github\.com[:/]/.test(url) ? 'github' : 'gitlab') : null
}

/** AU12: a server an agent left running must not hold the line all night. */
const SHELL_MS = 30 * 60_000

/** What the line asks of a work it opened. */
export async function lineState(id: string, run: Runner): Promise<AgentState | 'silent' | 'shell' | null> {
  const ws = (await listWorkspacesOrNone(run)).find((w) => w.id === id)
  if (!ws) return null
  const state = await agentState(ws, run)
  if (state !== 'working') return state
  const file = join(stateDir(), `${ws.session}.json`)
  const written = await stat(file).catch(() => null)
  // Without a file nobody has spoken yet, and `agentState` takes it as working.
  if (!written) return 'silent'
  const { waiting } = await readFile(file, 'utf8').then(JSON.parse).catch(() => ({})) as { waiting?: string }
  return waiting === 'shell' && Date.now() - written.mtimeMs > SHELL_MS ? 'shell' : state
}

interface Deps {
  run: Runner
  /** The latest listing, or a new one. */
  lists: () => Promise<MrLists | null>
  usage: () => UsageResult
  tell: (run: Pick<AutomationRun, 'id' | 'name' | 'lines' | 'repoId'>) => void
  changed: () => void
}

export function startAutomations(ipc: Pick<IpcMain, 'handle'>, { run, lists, usage, tell, changed }: Deps) {
  const check = async (a: Automation) => {
    if (a.kind === 'repo') {
      const repo = (await readRepos()).find((r) => r.id === a.repoId)
      if (!repo) throw new Error(t('Its project is no longer in Atril.'))
      return checkRepo(repo, { run, lists, forge: () => forgeOf(repo.path, run), isOf: async (project, url) => (await remoteNaming(run, repo.path, project, new URL(url).hostname)) !== undefined })
    }
    const views = await listWorkspacesOrNone(run)
    return checkStuck(await readRecords(), {
      run,
      stateOf: async (session) => {
        const ws = views.find((w) => w.session === session)
        // The hook writes the file at each change of state.
        const file = await stat(join(stateDir(), `${session}.json`)).catch(() => null)
        return ws && file ? { state: await agentState(ws, run), at: file.mtimeMs } : null
      }
    })
  }
  // Two of the same name at the same time: a second each.
  let last = 0
  const autos = createAutomations({
    repos: async () => (await readRepos()).map((r) => r.id),
    check,
    open: async (a) => {
      const { startWith } = await readUi()
      const r = await openWorktree({ repoId: a.repoId!, branch: branchOf(a.name, (last = Math.max(Date.now(), last + 1000))), agent: 'claude', worktree: true, title: a.name, prompt: promptOf(a), ...startWith }, run)
      return 'error' in r ? { error: r.error } : { id: r.workspace.id }
    },
    isOpen: async (id) => (await readRecords()).some((w) => w.id === id),
    week: () => {
      const u = usage()
      return 'error' in u ? null : (u.sevenDay?.pct ?? null)
    },
    tell,
    changed
  })
  serveAutomations(ipc, autos)
  const line = createLine({
    repos: async () => (await readRepos()).map((r) => r.id),
    badBranch: async (branch) => (await branchProblem(branch, run))?.error,
    open: async ({ text, repoId, branch, model, effort, auto }) => {
      const r = await openWorktree({ repoId, branch, agent: 'claude', worktree: true, task: text, ...(model && { model }), ...(effort && { effort }), ...(auto && { auto }) }, run)
      return 'error' in r ? { error: r.error } : { id: r.workspace.id }
    },
    stateOf: (id) => lineState(id, run),
    usage,
    limit: async () => (await autos.get()).limit,
    tell,
    changed
  })
  serveLine(ipc, line)
  return {
    ...autos,
    start: (): void => (autos.start(), line.start()),
    stop: (): void => (autos.stop(), line.stop()),
    /** AU3: what a listing found out, muted or not. */
    found: (items: Pick<Aviso, 'kind' | 'project' | 'url'>[]): void => {
      for (const { kind, project, url } of items)
        if ((kind === 'merged' || kind === 'ci') && project && url)
          void reposNaming(run, project, url)
            .then((ids) => Promise.all(ids.map((id) => autos.event(kind, id))))
            .catch(() => undefined)
    }
  }
}
