import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaLaunchResult, QaPlatform } from '../preload/api'
import { atrilHome } from './paths'
import { launchQa, stopQa } from './qa'
import { PLATFORMS } from './qa-targets'
import { readRecordsOrNone } from './workspaces'
import type { Runner } from './run'

const NAMES: Record<QaPlatform, string> = { chrome: 'the web', safari: 'Safari', android: 'Android', ios: 'iPhone' }

/** Each once and in the usual order; nothing when none is asked for or one is not a place. */
export function placesIn(raw: unknown): QaPlatform[] | undefined {
  if (!Array.isArray(raw) || raw.length === 0 || raw.some((x) => !PLATFORMS.includes(x as QaPlatform))) return undefined
  return PLATFORMS.filter((p) => raw.includes(p))
}

/** W1887: tests a work just there; what was being tested elsewhere ends, as another thing was asked for. */
export async function testOn(id: string, key: unknown, places: unknown, run: Runner): Promise<QaLaunchResult> {
  const on = placesIn(places)
  if (on) {
    const ended = await stopQa(id, run)
    if ('error' in ended) return ended
  }
  return launchQa(id, run, undefined, typeof key === 'string' ? key : undefined, null, on)
}

const askDir = (): string => join(atrilHome(), 'test-ask')

/** W1888: what the agent of a work asked for with `atril-test` (resources/claude-hook.mjs), answered in a file beside it. */
export function createQaAsk(launch: (id: string, on: unknown) => Promise<QaLaunchResult>) {
  let watcher: FSWatcher | undefined
  const answer = async (file: string): Promise<void> => {
    const path = join(askDir(), file)
    // Claimed first: one press of the disk can be told twice.
    const mine = `${path}.taken`
    if (!(await rename(path, mine).then(() => true, () => false))) return
    const asked = JSON.parse(await readFile(mine, 'utf8').finally(() => rm(mine, { force: true }))) as { session?: unknown; on?: unknown }
    const work = (await readRecordsOrNone()).find((r) => r.session === asked.session)
    const on = placesIn(asked.on)
    const r = work ? await launch(work.id, on) : { error: 'Atril does not know this work' }
    const says = 'error' in r ? `It could not start: ${r.error}` : `Atril is testing it now${on ? `, only on ${on.map((p) => NAMES[p]).join(' and ')}` : ''}. The person sees it live in Atril, and its result will come there: do not wait for it nor start any device yourself.`
    const out = path.replace(/\.json$/, '.answer')
    await writeFile(`${out}.tmp`, says)
    await rename(`${out}.tmp`, out)
  }
  const look = async (): Promise<void> => {
    for (const f of await readdir(askDir())) if (f.endsWith('.json')) await answer(f).catch(() => undefined)
  }
  return {
    async start(): Promise<void> {
      // What was asked while Atril was closed is no longer waited for.
      await rm(askDir(), { recursive: true, force: true })
      await mkdir(askDir(), { recursive: true })
      watcher = watch(askDir(), () => void look().catch(() => undefined))
    },
    stop: (): void => watcher?.close()
  }
}
