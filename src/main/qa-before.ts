import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaEntry, QaPair } from '../preload/api'
import { readCriteria } from './qa-criteria'
import { readEntries } from './qa-entries'
import { beforeDir, shotsDir } from './qa-profile'
import { readRecords } from './workspaces'

const MAX_BYTES = 2 * 1024 * 1024

/** Never the bare id: `..` is one that a spec can have. */
const folderOf = (id: string, criterion: string): string => join(beforeDir(id), `c-${criterion}`)

/** The last capture of each screen, the screens in the order of those captures: a `view` on two devices is two. */
function screensOf(entry: QaEntry): Map<string, string> {
  const last = new Map<string, string>()
  for (const { view, shot } of entry.steps) {
    if (!view || !shot) continue
    const on = /^(chrome|android|ios)-/.exec(shot)
    const screen = `${on ? `${on[1]}.` : ''}${view}.png`
    last.delete(screen)
    last.set(screen, shot)
  }
  return last
}

async function plain(file: string): Promise<Buffer | null> {
  const st = await lstat(file).catch(() => null)
  return st?.isFile() && st.size <= MAX_BYTES ? readFile(file) : null
}

/** W1637: just before the agent is told to test: it may write over them. `only` null: every criterion. */
export async function keepBefore(id: string, path: string, only: string | null): Promise<void> {
  try {
    const { criteria } = await readCriteria(path)
    const { entries } = await readEntries(id, new Set(criteria.map((c) => c.id).filter((c) => only === null || c === only)))
    await rm(only === null ? beforeDir(id) : folderOf(id, only), { recursive: true, force: true })
    for (const entry of entries) {
      for (const [screen, shot] of screensOf(entry)) {
        const picture = await plain(join(shotsDir(id), shot))
        if (!picture) continue
        await mkdir(folderOf(id, entry.id), { recursive: true })
        await writeFile(join(folderOf(id, entry.id), screen), picture)
      }
    }
  } catch {
    // Without them there is nothing to compare, and the QA goes on.
  }
}

/** W1638: the last screen of that criterion that is not as the run before left it. */
export async function beforeOf(id: string, criterion: unknown): Promise<QaPair | null> {
  const ws = (await readRecords()).find((r) => r.id === id)
  if (!ws) return null
  const { criteria } = await readCriteria(ws.path)
  const { entries } = await readEntries(id, new Set(criteria.map((c) => c.id).filter((c) => c === criterion)))
  for (const [screen, shot] of entries.flatMap((e) => [...screensOf(e)]).reverse()) {
    const [before, now] = await Promise.all([plain(join(folderOf(id, String(criterion)), screen)), plain(join(shotsDir(id), shot))])
    if (before && now && !before.equals(now)) return { before: `data:image/png;base64,${before.toString('base64')}`, now: `data:image/png;base64,${now.toString('base64')}` }
  }
  return null
}
