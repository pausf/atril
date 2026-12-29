import { readdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { FlowStage, StageName } from '../../preload/api'
import type { Runner } from '../run'
import { readChecklist } from './checklist'

const exists = (p: string): Promise<boolean> =>
  stat(p).then(
    () => true,
    () => false
  )

// A folder's own mtime only moves when entries come and go, so the newest file counts too.
export async function lastModified(dir: string): Promise<number> {
  let latest = (await stat(dir)).mtimeMs
  for (const f of await readdir(dir)) latest = Math.max(latest, (await stat(join(dir, f)).catch(() => null))?.mtimeMs ?? 0)
  return latest
}

export const QUEUED = /^Queued:[ \t]*(\d{4}-\d{2}-\d{2})[ \t]*$/m
/** W1160: a `/libretto-queue` capture, marked above the first heading; its date, or undefined. */
export const queuedOn = (text: string): string | undefined => QUEUED.exec(text.split(/^## /m)[0] ?? '')?.[1]
export const isQueued = (text: string): boolean => queuedOn(text) !== undefined

/** Newest first; a queued idea is no work's change (W1160), so only the queue asks for those. */
export async function changeFolders(changes: string, { queued = false }: { queued?: boolean } = {}): Promise<string[]> {
  const entries = await readdir(changes, { withFileTypes: true }).catch(() => [])
  const dirs = await Promise.all(
    entries
      .filter((e) => e.isDirectory())
      .map(async (e) => {
        const dir = join(changes, e.name)
        const skip = !queued && isQueued(await readFile(join(dir, 'proposal.md'), 'utf8').catch(() => ''))
        return { name: e.name, at: await lastModified(dir), skip }
      })
  )
  return dirs
    .filter((d) => !d.skip)
    .sort((a, b) => b.at - a.at || a.name.localeCompare(b.name))
    .map((d) => d.name)
}

// A commit never changes, so what it holds is asked once; a git that failed is asked again.
const held = new Map<string, Promise<string[] | null>>()
/** The change folders a commit holds; null when git cannot say. */
function foldersAt(path: string, commit: string, run: Runner): Promise<string[] | null> {
  let asked = held.get(commit)
  if (!asked) {
    asked = run('git', ['-C', path, 'ls-tree', '-d', '--name-only', commit, '--', '.agents/changes/']).then((r) => {
      if (r.code === 0) return r.stdout.split('\n').map((line) => line.slice(line.lastIndexOf('/') + 1))
      held.delete(commit)
      return null
    })
    held.set(commit, asked)
  }
  return asked
}

/** `stacked`: what the work started with is the change of the sub-task below, so only other folders are its own. */
export async function stageOf(workspacePath: string, baseCommit: string, run: Runner, stacked: boolean): Promise<FlowStage> {
  const agents = join(workspacePath, '.agents')
  if (!(await exists(agents))) return { stage: 'no-libretto', others: [] }

  let own = await changeFolders(join(agents, 'changes'))
  if (stacked) {
    const inherited = await foldersAt(workspacePath, baseCommit, run)
    // Not known which are its own: it is not taken for finished.
    if (!inherited) return { stage: 'intake', others: [] }
    own = own.filter((name) => !inherited.includes(name))
  }
  const [latest, ...others] = own
  if (!latest) {
    const ahead = await run('git', ['-C', workspacePath, 'rev-list', '--count', `${baseCommit}..HEAD`])
    return { stage: ahead.code === 0 && Number(ahead.stdout) > 0 ? 'landed' : 'intake', others: [] }
  }

  const dir = join(agents, 'changes', latest)
  const checklist = await readChecklist(dir)
  let stage: StageName
  if (checklist) stage = checklist.closed === checklist.total ? 'done' : 'build'
  else {
    const proposal = await readFile(join(dir, 'proposal.md'), 'utf8').catch(() => '')
    if (!/^##\s+Verification criteria\b/m.test(proposal)) stage = 'intake'
    else stage = /^##\s+Approach\b/m.test(proposal) ? 'plan' : 'spec'
  }
  return checklist ? { stage, change: latest, others, checklist } : { stage, change: latest, others }
}
