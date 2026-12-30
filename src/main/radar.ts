import type { IpcMain } from 'electron'
import { lstat, readdir, readFile } from 'node:fs/promises'
import { join, matchesGlob } from 'node:path'
import type { RadarHit, WorkspaceRecord } from '../preload/api'
import { listChanges } from './flow/changes'
import { quietly } from './flow/quiet'
import { pool } from './forge/mrs'
import { AT_ONCE, oneRound, reading, TooSlow, type Runner } from './run'
import { readRecordsOrNone, workBase } from './workspaces'

type Footprint = { files: Set<string>; ids: Set<string>; off: string[]; /** Its key in `BaseIds`. */ base: string }
/** W1862: by project and base commit; null when git failed. */
type BaseIds = Map<string, Promise<Set<string> | null>>

const CRITERION = /^- \*\*([A-Z]+\d+)\*\*/
const MAX_DOC = 1024 * 1024
const CHANGE_FOLDER = /^(\.agents\/changes\/[^/]+)\//
const TEST = /(^|\/)(test|tests|__tests__|e2e)(\/|$)|\.(test|spec)\.[^/]*$|_test\.[^./]*$/
const LOCKS = new Set('package-lock.json npm-shrinkwrap.json yarn.lock pnpm-lock.yaml bun.lock bun.lockb composer.lock Cargo.lock go.sum Gemfile.lock poetry.lock uv.lock Podfile.lock'.split(' '))
const byId = (a: string, b: string): number => a.localeCompare(b, 'en', { numeric: true })

/** As W310 reads a change document: '' for a link, one over 1 MB or one that cannot be read. */
async function readDoc(file: string): Promise<string> {
  const st = await lstat(file).catch(() => null)
  return st?.isFile() && st.size <= MAX_DOC ? readFile(file, 'utf8').catch(() => '') : ''
}

const bare = (word: string): string => word.replace(/^[`,;"']+|[`,;"'.]+$/g, '')

// The document is an agent's: an entry that would take matchesGlob seconds, or make it throw, is left aside.
const wild = (entry: string): boolean => entry.length > 300 || /\.\.|(\*[^*]*){9}|(\{[^{]*){3}/.test(entry)

// matchesGlob passes over names that start with a dot, and reads `[id]` and `(shop)` as patterns: in both sides they become plain characters.
const plain = (s: string): string => s.replace(/(^|[/{,])\./g, '$1\u0001').replace(/[[\]()]/g, (c) => String.fromCharCode(2 + '[]()'.indexOf(c)))

function takes(e: string, file: string): boolean {
  return file.startsWith(`${e}/`) || matchesGlob(plain(file), plain(e))
}

/** W1837: what the work changes that the `Touches:` lines of the proposals it changes do not cover. */
async function offPlan(path: string, changed: string[]): Promise<string[]> {
  const named: string[] = []
  const leftOut: string[] = []
  for (const folder of new Set(changed.flatMap((f) => CHANGE_FOLDER.exec(f)?.[1] ?? []))) {
    // A link in the folder's place would be followed by the read.
    if (!(await lstat(join(path, folder)).catch(() => null))?.isDirectory()) continue
    let fenced = false
    for (const line of (await readDoc(join(path, folder, 'proposal.md'))).split('\n')) {
      if (/^\s*(```|~~~)/.test(line)) fenced = !fenced
      else if (!fenced && line.startsWith('Touches:'))
        for (const word of line.slice('Touches:'.length).split(/\s+/).map(bare)) {
          const out = word.startsWith('!')
          const entry = bare(out ? word.slice(1) : word).replace(/^(\.?\/)+|\/+$/g, '')
          if (entry && !wild(entry)) (out ? leftOut : named).push(entry)
        }
    }
  }
  if (!named.length) return []
  // Git lists a repository inside the work as a folder.
  const exempt = (f: string): boolean => f.endsWith('/') || f.startsWith('.agents/') || TEST.test(f) || LOCKS.has(f.slice(f.lastIndexOf('/') + 1))
  return changed.filter((f) => !exempt(f) && (leftOut.some((e) => takes(e, f)) || !named.some((e) => takes(e, f))))
}

/** W310: ids a `- **X123**` line defines in the work's change documents, `(amended …)` lines aside; no link is followed. */
async function changeIds(path: string): Promise<Set<string>> {
  const ids = new Set<string>()
  const root = join(path, '.agents', 'changes')
  for (const d of await readdir(root, { withFileTypes: true }).catch(() => [])) {
    if (!d.isDirectory()) continue
    for (const f of await readdir(join(root, d.name), { withFileTypes: true }).catch(() => [])) {
      const file = join(root, d.name, f.name)
      if (!f.name.endsWith('.md')) continue
      for (const line of (await readDoc(file)).split('\n')) {
        const m = CRITERION.exec(line)
        if (m && !line.includes('(amended')) ids.add(m[1]!)
      }
    }
  }
  return ids
}

/** W310: the ids already defined anywhere under `.agents/` at `base`: nobody's to clash on. */
async function idsAt(path: string, base: string, run: Runner, key: string, known: BaseIds): Promise<Set<string>> {
  // Awaited only when there is one: works of one round ask at the same moment.
  const before = known.get(key)
  // An answer that failed is the asker's alone, its folder gone say: the next one asks for itself and takes its place.
  const kept = before && (await before.catch(() => null))
  if (kept) return kept
  const asked = run('git', ['-C', path, 'grep', '-h', '-E', '^- \\*\\*[A-Z]+[0-9]+\\*\\*', base, '--', '.agents']).then((r) =>
    // 1 is that it found none.
    r.code > 1 ? null : new Set(r.stdout.split('\n').flatMap((l) => CRITERION.exec(l)?.[1] ?? []))
  )
  // A name may be of another commit the next time.
  if (/^[0-9a-f]{40}$/.test(base)) known.set(key, asked)
  return (await asked) ?? new Set()
}

/** What a work changes, the criterion ids it owns and what left its plan, against W303's base. */
async function footprint(r: WorkspaceRecord, run: Runner, known: BaseIds): Promise<Footprint> {
  const base = await workBase(r, run)
  const key = `${r.repoId} ${base}`
  const [changes, mine, old] = await Promise.all([listChanges(r.path, base, run), changeIds(r.path), idsAt(r.path, base, run, key, known)])
  const files = changes.map((f) => f.path)
  return { files: new Set(files), ids: new Set([...mine].filter((i) => !old.has(i))), off: await offPlan(r.path, files), base: key }
}

/** W166: per non-review work, the other works of its repo that change a file it changes too. */
export async function radar(run: Runner, last = new Map<string, Footprint>(), known: BaseIds = new Map()): Promise<Record<string, RadarHit[]>> {
  const read = reading(run)
  // W308: a merged work is out on both sides.
  const recs = (await readRecordsOrNone()).filter((r) => r.mode !== 'review' && !r.merged)
  // W167: each footprint goes through the work's watcher, so a quiet work spawns nothing.
  for (const id of last.keys()) if (!recs.some((r) => r.id === id)) last.delete(id)
  await pool(recs, AT_ONCE, async (r) => {
    try {
      last.set(r.id, await quietly(r.path, `radar:${r.baseCommit}`, read, () => footprint(r, read, known)))
    } catch (err) {
      // W1792: what was known of it stays.
      if (!(err instanceof TooSlow)) throw err
    }
  })
  const prints = recs.map((r) => last.get(r.id) ?? { files: new Set<string>(), ids: new Set<string>(), off: [], base: '' })
  for (const key of known.keys()) if (!prints.some((p) => p.base === key)) known.delete(key)
  const out: Record<string, RadarHit[]> = {}
  recs.forEach((r, i) => {
    out[r.id] = recs.flatMap((o, j) => {
      if (j === i || o.repoId !== r.repoId) return []
      const files = [...prints[i]!.files].filter((f) => prints[j]!.files.has(f)).sort()
      const ids = [...prints[i]!.ids].filter((x) => prints[j]!.ids.has(x)).sort(byId)
      return files.length || ids.length ? [{ id: o.id, branch: o.branch, files, ids }] : []
    })
  })
  return out
}

export type Clash = { a: string; b: string; file: string; more: number }

/** W182: per pair of works, the files they newly share; the first answer only sets the baseline. */
export function createClashWatch(): (answer: Record<string, RadarHit[]>) => Clash[] {
  let prev: Map<string, Set<string>> | undefined
  return (answer) => {
    const now = new Map<string, Set<string>>()
    for (const [a, hits] of Object.entries(answer)) for (const h of hits) if (a < h.id) now.set(`${a}\n${h.id}`, new Set(h.files))
    const out: Clash[] = []
    if (prev)
      for (const [pair, files] of [...now].sort(([x], [y]) => x.localeCompare(y))) {
        const fresh = [...files].filter((f) => !prev!.get(pair)?.has(f)).sort()
        const [a, b] = pair.split('\n') as [string, string]
        if (fresh.length) out.push({ a, b, file: fresh[0]!, more: fresh.length - 1 })
      }
    prev = now
    return out
  }
}

/** W182: the window asks again and again; a file two works newly share is one notice per pair. */
export function serveRadar(ipc: Pick<IpcMain, 'handle'>, run: Runner, clash: (a: WorkspaceRecord, b: WorkspaceRecord, c: Clash) => void): void {
  const clashes = createClashWatch()
  const last = new Map<string, Footprint>()
  const known: BaseIds = new Map()
  // Both channels answer from one round.
  const look = oneRound(async () => {
    const hits = await radar(run, last, known)
    return { hits, outside: Object.fromEntries(Object.keys(hits).map((id) => [id, last.get(id)?.off ?? []])) }
  })
  ipc.handle('atril:radar:outside', async () => (await look()).outside)
  ipc.handle('atril:radar:get', async () => {
    const answer = (await look()).hits
    const news = clashes(answer)
    const recs = news.length ? await readRecordsOrNone() : []
    for (const c of news) {
      const [a, b] = [c.a, c.b].map((id) => recs.find((r) => r.id === id))
      if (a && b) clash(a, b, c)
    }
    return answer
  })
}
