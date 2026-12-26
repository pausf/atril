import { lstat, mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaEntry, QaPair } from '../preload/api'
import { readCriteria } from './qa-criteria'
import { readEntries } from './qa-entries'
import { beforeDir, readRunning, runningFile, shotsDir } from './qa-profile'
import { readRecords } from './workspaces'

/** Never the bare id: `..` is one that a spec can have. */
function folderOf(id: string, criterion: string): string {
  return join(beforeDir(id), `c-${criterion}`)
}

/** Written when another criterion is asked for: from then on, a file with this one's name may show the other. */
function endOf(id: string, criterion: string): string {
  return join(folderOf(id, criterion), 'end')
}
function dateOf(file: string): Promise<number | undefined> {
  return lstat(file).then((st) => st.mtimeMs, () => undefined)
}

/**
 * The last capture of each screen, the screens in the order of those captures: a `view` on two devices is two.
 * One whose device or whose criterion is in doubt is none: no pair before a false one.
 */
async function screensOf(id: string, entry: QaEntry): Promise<Map<string, string>> {
  const [running, since, end] = await Promise.all([readRunning(id), dateOf(runningFile(id)), dateOf(endOf(id, entry.id))])
  const last = new Map<string, string>()
  for (const { view, shot, shotAt } of entry.steps) {
    if (!view || !shot || shotAt! < since! || shotAt! > (end ?? Infinity)) continue
    const on = /^(chrome|android|ios)-/.exec(shot)?.[1] ?? (running.length === 1 && running[0]!.platform)
    if (!on) continue
    const screen = `${on}.${view}.png`
    last.delete(screen)
    last.set(screen, shot)
  }
  return last
}

async function plain(file: string): Promise<Buffer | null> {
  const st = await lstat(file).catch(() => undefined)
  return st?.isFile() && st.size <= 2 * 1024 * 1024 ? readFile(file) : null
}

/** W1637: just before the agent is told to test: it may write over them. `only` null: every criterion. */
export async function keepBefore(id: string, path: string, only: string | null): Promise<void> {
  try {
    const { criteria } = await readCriteria(path)
    const asked = criteria.map((c) => c.id).filter((c) => only === null || c === only)
    const { entries } = await readEntries(id, new Set(asked))
    const taken = await Promise.all(entries.map(async (e) => ({ to: folderOf(id, e.id), screens: await screensOf(id, e) })))
    await rm(only === null ? beforeDir(id) : folderOf(id, only), { recursive: true, force: true })
    for (const { to, screens } of taken) {
      for (const [screen, shot] of screens) {
        const picture = await plain(join(shotsDir(id), shot))
        if (!picture) continue
        await mkdir(to, { recursive: true })
        await writeFile(join(to, screen), picture)
      }
    }
    for (const { id: other } of criteria.filter((c) => !asked.includes(c.id))) {
      await mkdir(folderOf(id, other), { recursive: true })
      // The first one counts.
      await writeFile(endOf(id, other), '', { flag: 'wx' }).catch(() => undefined)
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
  const screens = await Promise.all(entries.map((e) => screensOf(id, e)))
  for (const [screen, shot] of screens.flatMap((m) => [...m]).reverse()) {
    const [before, now] = await Promise.all([plain(join(folderOf(id, String(criterion)), screen)), plain(join(shotsDir(id), shot))])
    if (before && now && !before.equals(now)) return { before: `data:image/png;base64,${before.toString('base64')}`, now: `data:image/png;base64,${now.toString('base64')}` }
  }
  return null
}
