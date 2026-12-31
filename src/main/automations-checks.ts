import { existsSync } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import type { AgentState, CleanLine, ForgeId, MrLists, WorkspaceView } from '../preload/api'
import { getLang, t } from './lang'
import { atrilHome } from './paths'
import type { Repo } from './repos'
import { READ_LIMIT_MS, type Runner } from './run'

/** A moment and not a length: what is found reads the same while nothing changes. */
const day = (at: number): string => new Date(at).toLocaleDateString(getLang(), { day: 'numeric', month: 'long' })
const moment = (at: number): string => `${day(at)}, ${new Date(at).toLocaleTimeString(getLang(), { hour: '2-digit', minute: '2-digit', hour12: false })}`
const HOUR = 3_600_000
const DAY = 24 * HOUR
const AUDIT_MS = 60_000

/** What a check found, one line each; `unread`, the parts it could not look at, never told as fine. */
export interface Findings {
  found: string[]
  unread: string[]
  /** AU29: of a clean of the disk, one for each of `found`; `worth`, whether it is news. */
  clean?: CleanLine[]
  snapshots?: string[]
  worth?: boolean
  /** AU42: of a script that did not end well, its last words. */
  failed?: string[]
}

type Audit = { file: string; cmd: string; args: string[]; count: (out: unknown) => number | undefined }

/** A field of whatever came; undefined when there is none. */
const field = (v: unknown, k: string): unknown => (Object(v) as Record<string, unknown>)[k]
const serious = (out: unknown): number | undefined => {
  const v = field(field(out, 'metadata'), 'vulnerabilities')
  const high = field(v, 'high')
  const critical = field(v, 'critical')
  return typeof high === 'number' && typeof critical === 'number' ? high + critical : undefined
}
const AUDITS: readonly Audit[] = [
  { file: 'pnpm-lock.yaml', cmd: 'pnpm', args: ['audit', '--json'], count: serious },
  { file: 'package-lock.json', cmd: 'npm', args: ['audit', '--json', '--package-lock-only'], count: serious },
  {
    file: 'composer.lock',
    cmd: 'composer',
    args: ['audit', '--locked', '--format=json', '--no-interaction', '--no-plugins', '--no-scripts'],
    // Composer gives no totals: a list of advisories per package. Without that list it throws, which is not to know.
    count: (out) => Object.values(field(out, 'advisories') as object).filter((l) => Object.values(l as object).some((a) => ['high', 'critical'].includes(String(field(a, 'severity'))))).length
  }
]

/** AU4: how many dependencies have a serious known hole; null when it could not be told. */
async function audit({ cmd, args, count }: Audit, path: string, run: Runner): Promise<number | null> {
  const r = await run(cmd, args, { cwd: path, timeoutMs: AUDIT_MS })
  try {
    // The code is not 0 when there are holes, so only the answer says if it worked.
    return count(JSON.parse(r.stdout)) ?? null
  } catch {
    return null
  }
}

/** AU4: my MRs there that need a hand, and the dependencies with a serious hole. */
export async function checkRepo(repo: Repo, d: { run: Runner; lists: () => Promise<MrLists | null>; isOf: (project: string, url: string) => Promise<boolean>; /** Where it is; null without a remote, so without MRs. */ forge: () => Promise<ForgeId | null>; now?: number }): Promise<Findings> {
  const out: Findings = { found: [], unread: [] }
  const [lists, forge] = await Promise.all([d.lists().catch(() => undefined), d.forge()])
  // Not connected, or more than a listing brings: the ones not seen may be the red ones.
  if (forge && (!lists?.connected.includes(forge) || lists.errors.length > 0 || lists.more.mine.includes(forge))) out.unread.push(t('your MRs'))
  if (lists) for (const m of lists.mine) {
    const moved = Date.parse(m.updatedAt)
    const why = [m.ci === 'fail' && t('its CI is red'), m.conflict && t('it has conflicts'), (d.now ?? Date.now()) - moved >= 3 * DAY && t('it has not moved since {day}', { day: day(moved) })].filter((w): w is string => typeof w === 'string')
    if (why.length && (await d.isOf(m.project, m.url))) out.found.push(`${m.title}: ${why.join(', ')}`)
  }
  for (const a of AUDITS) {
    if (!existsSync(join(repo.path, a.file))) continue
    const n = await audit(a, repo.path, d.run)
    if (n === null) out.unread.push(t('the dependencies of {file}', { file: a.file }))
    else if (n > 0) out.found.push(n === 1 ? t('1 dependency has a serious hole ({file})', { file: a.file }) : t('{n} dependencies have a serious hole ({file})', { n, file: a.file }))
  }
  return out
}

/** AU5: folders under Atril's `wt/` with a `.git` of their own, whatever slashes the branch had. */
async function worktrees(dir: string, depth = 0): Promise<string[]> {
  const inside = await readdir(dir, { withFileTypes: true }).catch(() => [])
  if (inside.some((e) => e.name === '.git')) return [dir]
  if (depth > 6) return []
  return (await Promise.all(inside.filter((e) => e.isDirectory()).map((e) => worktrees(join(dir, e.name), depth + 1)))).flat()
}

/** AU5: works nobody came back to, commits only on this Mac, folders of no work. */
export async function checkStuck(works: WorkspaceView[], d: { run: Runner; stateOf: (work: WorkspaceView) => Promise<{ state: AgentState; at: number } | null>; now?: number }): Promise<Findings> {
  const now = d.now ?? Date.now()
  const out: Findings = { found: [], unread: [] }
  for (const w of works) {
    if (w.mode === 'review' || w.merged) continue
    const name = w.title ?? w.branch
    const s = await d.stateOf(w)
    if (s && now - s.at >= 4 * HOUR) {
      if (s.state === 'needs-you') out.found.push(t('{name} has been waiting for you since {when}', { name, when: moment(s.at) }))
      if (s.state === 'stopped') out.found.push(t('{name} is stopped, with no sign since {when}', { name, when: moment(s.at) }))
    }
    // Its newest commit that no remote has.
    const r = await d.run('git', ['-C', w.path, 'log', '-1', '--format=%ct', `${w.baseCommit}..HEAD`, '--not', '--remotes'], { timeoutMs: READ_LIMIT_MS, killSignal: 'SIGTERM' })
    if (r.code !== 0) out.unread.push(t('the commits of {name}', { name }))
    else if (r.stdout && now - Number(r.stdout) * 1000 >= DAY) out.found.push(t('{name} has commits only on this Mac', { name }))
  }
  const own = new Set(works.map((w) => w.path))
  for (const path of await worktrees(join(atrilHome(), 'wt'))) if (!own.has(path)) out.found.push(t('The folder {path} belongs to no work', { path }))
  return out
}
