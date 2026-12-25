import type { IpcMain } from 'electron'
import { stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { Automation, AutomationRun, Aviso, ForgeId, MrLists, UsageResult } from '../preload/api'
import { createAutomations, serveAutomations } from './automations'
import { checkRepo, checkStuck } from './automations-checks'
import { remoteNaming, reposNaming } from './forge/openmr'
import { t } from './lang'
import { readRepos } from './repos'
import type { Runner } from './run'
import { agentState, stateDir } from './status'
import { readUi } from './ui'
import { listWorkspacesOrNone, openWorktree, readRecords } from './workspaces'

/** AU6: today's code each time, so a branch of its own each time. */
export function branchOf(name: string, now: number): string {
  const slug = name.normalize('NFD').toLowerCase().replace(/[^a-z0-9\s_-]/g, '').replace(/[\s_-]+/g, '-').slice(0, 40).replace(/^-|-$/g, '')
  const d = new Date(now)
  const two = (n: number): string => String(n).padStart(2, '0')
  return `auto/${slug || 'x'}-${d.getFullYear()}${two(d.getMonth() + 1)}${two(d.getDate())}-${two(d.getHours())}${two(d.getMinutes())}${two(d.getSeconds())}`
}

/** Its own words come second, so they can be neither a flag nor a command. */
export const promptOf = (a: Pick<Automation, 'name' | 'text'>, url?: string): string =>
  `${t('Atril started this by itself: it is the automation «{name}». Only read and report: change no files, and do not commit, push, merge or publish anything.', { name: a.name })}\n\n${a.text ?? ''}${url ? `\n\n${t('It is this MR: {url}', { url })}` : ''}`

/** ponytail: any host but github.com reads as GitLab, the only other forge Atril knows. */
async function forgeOf(path: string, run: Runner): Promise<ForgeId | null> {
  const lines = (await run('git', ['-C', path, 'remote', '-v'], { timeoutMs: 5000 })).stdout.split('\n').filter(Boolean)
  const url = (lines.find((l) => l.startsWith('origin\t')) ?? lines[0])?.split(/\s+/)[1]
  return url ? (/(^|[/@.])github\.com[:/]/.test(url) ? 'github' : 'gitlab') : null
}

interface Deps {
  run: Runner
  /** The latest listing, or a new one. */
  lists: () => Promise<MrLists | null>
  usage: () => UsageResult
  tell: (run: AutomationRun) => void
  changed: () => void
  wake: (botId: string, ask: string, lines: string[]) => Promise<{ ok: true } | { error: string }>
}

export function startAutomations(ipc: Pick<IpcMain, 'handle'>, { run, lists, usage, tell, changed, wake }: Deps) {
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
    wake,
    open: async (a, url) => {
      const { startWith } = await readUi()
      const r = await openWorktree({ repoId: a.repoId!, branch: branchOf(a.name, (last = Math.max(Date.now(), last + 1000))), agent: 'claude', worktree: true, title: a.name, prompt: promptOf(a, url), ...startWith }, run)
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
  let events: Promise<void> = Promise.resolve()
  return {
    ...autos,
    /** AU3: what a listing found out, muted or not. */
    found: (items: Pick<Aviso, 'kind' | 'project' | 'url'>[]): void => {
      // One after the other: two of the same project at once would be the same automation twice.
      for (const { kind, project, url } of items)
        if ((kind === 'merged' || kind === 'ci') && project && url)
          events = events
            .then(() => reposNaming(run, project, url))
            .then((ids) => Promise.all(ids.map((id) => autos.event(kind, id, url))))
            .then(() => undefined, () => undefined)
    }
  }
}
