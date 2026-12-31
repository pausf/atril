import { readFileSync, renameSync, writeFileSync } from 'node:fs'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { AwaySummary, WorkspaceRecord } from '../preload/api'
import { readLines } from './activity'
import { changeFolders } from './flow/stage'
import { atrilHome } from './paths'
import { run as defaultRun, type Runner } from './run'
import { flowWorkspace, panelBoxes, workBase } from './workspaces'

/** W891: how long a work must have been left before coming back summarises it. */
export const AWAY_MS = 10 * 60_000

export type AwayWork = Pick<WorkspaceRecord, 'id' | 'path' | 'session' | 'baseCommit' | 'baseRef'>

const seenPath = (): string => join(atrilHome(), 'seen.json')
const temp = (): string => `${seenPath()}.${process.pid}.tmp`

/** W890: a damaged file reads as empty; it only decides whether a summary shows. */
function parseSeen(raw: string): Record<string, number> {
  try {
    const v: unknown = JSON.parse(raw)
    if (!v || typeof v !== 'object' || Array.isArray(v)) return {}
    return Object.fromEntries(Object.entries(v).filter(([, at]) => typeof at === 'number'))
  } catch {
    return {}
  }
}
export const readSeen = (): Promise<Record<string, number>> => readFile(seenPath(), 'utf8').then(parseSeen, () => ({}))

async function summarise(ws: AwayWork, since: number, run: Runner): Promise<AwaySummary | null> {
  const base = await workBase(ws, run)
  const log = await run('git', ['-C', ws.path, 'log', '--format=%H%x1f%h%x1f%s', `--since=@${Math.floor(since / 1000)}`, `${base}..HEAD`])
  const rows = log.code === 0 ? log.stdout.split('\n').filter(Boolean).map((l) => l.split('\x1f')) : []
  const commits = rows.map(([, sha, subject]) => ({ sha: sha ?? '', subject: subject ?? '' }))
  const full = rows.map(([h]) => h ?? '')
  const change = commits.length ? (await changeFolders(join(ws.path, '.agents', 'changes')))[0] : undefined
  const boxes = change
    ? (await panelBoxes(ws, change, run)).boxes.filter((b) => b.state === 'closed' && b.commit && full.some((h) => h.startsWith(b.commit!))).map((b) => b.text)
    : []
  const lines = (await readLines(ws.session)).filter((l) => l.at * 1000 >= since).reverse()
  let asked = 0
  let answered = 0
  lines.forEach((l, i) => {
    if (l.kind !== 'asks') return
    asked++
    if (lines.slice(i + 1).some((n) => n.kind !== 'asks')) answered++
  })
  return commits.length || boxes.length || asked ? { since, commits, boxes, asked, answered } : null
}

export function createAway({
  run = defaultRun,
  now = Date.now,
  find = (id: string) => flowWorkspace(id, run)
}: { run?: Runner; now?: () => number; find?: (id: string) => Promise<AwayWork | undefined> } = {}) {
  let current: string | null = null
  let writes: Promise<unknown> = Promise.resolve()
  const stamp = (seen: Record<string, number>, id: string | null, t: number): Record<string, number> => (id ? { ...seen, [id]: t } : seen)
  return {
    /** W890–W892: the window selected `id`; returns what happened there since it was last selected, if it was left long enough. */
    async visit(id: string | null): Promise<AwaySummary | null> {
      if (id === current) return null
      const t = now()
      const left = current
      current = id
      // One read-modify-write at a time: overlapping switches would lose each other's stamps (W890).
      const step = writes.then(async () => {
        const seen = await readSeen()
        await mkdir(atrilHome(), { recursive: true })
        await writeFile(temp(), JSON.stringify(stamp(stamp(seen, left, t - 1), id, t)))
        await rename(temp(), seenPath())
        return id ? seen[id] : undefined
      })
      writes = step.catch(() => undefined)
      const since = await step
      if (!id || since === undefined || t - since < AWAY_MS) return null
      const ws = await find(id)
      return ws ? summarise(ws, since, run) : null
    },
    /** W1918: the one of these that was open last. */
    async last(ids: string[]): Promise<string | null> {
      const seen = await readSeen()
      return ids.filter((id) => id in seen).sort((a, b) => seen[b]! - seen[a]!)[0] ?? null
    },
    /** W890, `before-quit`: synchronous, an async write may not finish before the app exits. */
    stampNow(): void {
      if (!current) return
      let seen: Record<string, number> = {}
      try {
        seen = parseSeen(readFileSync(seenPath(), 'utf8'))
      } catch {
        /* missing: written whole below */
      }
      writeFileSync(temp(), JSON.stringify(stamp(seen, current, now())))
      renameSync(temp(), seenPath())
    }
  }
}
