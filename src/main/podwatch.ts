import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { IpcMain } from 'electron'
import { join } from 'node:path'
import type { Pod, PodsTrouble, PodThing } from '../preload/api'
import { atrilHome } from './paths'
import { known, NAME, podsIn } from './pods'
import type { Runner } from './run'

const EVERY_MS = 30_000
/** P21: some 5 minutes. Rounds and not minutes: a Mac that wakes without network has not been failing all night. */
const DEAF = 10

/** What a notice of these is about; `trouble` when it is the cluster that cannot be read. */
export type PodNews = (PodThing & { reason: string }) | { cluster: string; trouble: PodsTrouble }
interface Deps {
  run: Runner
  tell: (news: PodNews) => Promise<unknown>
  /** What was told is over: its notice has been seen. */
  over: (about: PodThing | { cluster: string }) => Promise<unknown>
  changed: (things: PodThing[]) => void
  now?: () => number
}
/** `down` is missing until its first round. */
type Kept = PodThing & { down?: boolean }
interface Stored {
  things: Kept[]
  /** The clusters whose silence was told. */
  deaf: string[]
}

const file = (): string => join(atrilHome(), 'pods-watch.json')
const same = (a: PodThing, b: PodThing): boolean => a.cluster === b.cluster && a.ns === b.ns && a.of === b.of
const bare = ({ cluster, ns, of }: PodThing): PodThing => ({ cluster, ns, of })
const only = (list: string[]): string[] => [...new Set(list)]

/** P28: undefined when it cannot be said yet, and it stays as it was. */
export function downOf(of: string, pods: Pod[]): boolean | undefined {
  const mine = pods.filter((p) => p.of === of)
  // The runs that failed are kept there: only the last one says how it is.
  const said = of.startsWith('CronJob/') ? mine.sort((a, b) => b.born.localeCompare(a.born)).slice(0, 1) : mine
  if (said.some((p) => p.state === 'down')) return true
  return said.some((p) => p.state === 'well' || p.state === 'finished') ? false : undefined
}

export function createPodWatch({ run, tell, over, changed, now = Date.now }: Deps) {
  let store: Promise<Stored> | undefined
  const load = (): Promise<Stored> =>
    (store ??= readFile(file(), 'utf8')
      .then((text) => JSON.parse(text) as Stored)
      .catch(() => ({ things: [], deaf: [] })))
  let saving: Promise<unknown> = Promise.resolve()
  /** Written as it is when its turn comes, never as it was when asked. */
  const save = (s: Stored): Promise<void> => {
    const next = saving.then(async () => {
      await mkdir(atrilHome(), { recursive: true })
      await writeFile(`${file()}.tmp`, JSON.stringify(s))
      await rename(`${file()}.tmp`, file())
    })
    saving = next.catch(() => undefined)
    return next
  }
  const failed = new Map<string, number>()
  let timer: NodeJS.Timeout | undefined
  let round: Promise<void> | undefined

  async function set(thing: unknown, on: unknown): Promise<PodThing[]> {
    const { cluster, ns, of } = (thing ?? {}) as Partial<PodThing>
    const asked = { cluster, ns, of } as PodThing
    const s = await load()
    if (on === true && !s.things.some((x) => same(x, asked))) {
      const [kind, name, ...more] = String(of).split('/')
      if (more.length || !/^[A-Za-z]+$/.test(kind!) || ![ns, name].every((x) => typeof x === 'string' && NAME.test(x))) throw new Error('not a pod') // i18n-ignore
      await known(cluster, run)
    }
    const before = s.things
    const others = before.filter((x) => !same(x, asked))
    s.things = on !== true ? others : others.length < before.length ? before : [...before, asked]
    s.deaf = s.deaf.filter((c) => s.things.some((x) => x.cluster === c))
    try {
      await save(s)
    } catch (e) {
      s.things = before
      throw e
    }
    const all = s.things.map(bare)
    changed(all)
    return all
  }

  /** P19, P20. */
  async function judge(s: Stored, x: Kept, pods: Pod[]): Promise<void> {
    const down = downOf(x.of, pods)
    const was = x.down
    if (was === undefined) x.down = down === true
    else if (down !== undefined && down !== was) {
      if (down) await tell({ ...bare(x), reason: pods.find((p) => p.of === x.of && p.state === 'down')!.reason })
      else await over(bare(x))
      x.down = down
    } else return
    await save(s)
  }

  async function look(): Promise<void> {
    const s = await load()
    for (const cluster of only(s.things.map((x) => x.cluster))) {
      let trouble: PodsTrouble | undefined
      let heard = false
      for (const ns of only(s.things.filter((x) => x.cluster === cluster).map((x) => x.ns))) {
        const r = await podsIn(cluster, ns, run, now())
        if ('trouble' in r) {
          trouble ??= r.trouble
          continue
        }
        heard = true
        // Read again: something may have been unmarked meanwhile.
        for (const x of s.things.filter((x) => x.cluster === cluster && x.ns === ns)) await judge(s, x, r)
      }
      if (heard) {
        failed.delete(cluster)
        if (!s.deaf.includes(cluster)) continue
        s.deaf = s.deaf.filter((c) => c !== cluster)
        await over({ cluster })
      } else {
        const times = (failed.get(cluster) ?? 0) + 1
        failed.set(cluster, times)
        if (times < DEAF || s.deaf.includes(cluster)) continue
        s.deaf = [...s.deaf, cluster]
        await tell({ cluster, trouble: trouble! })
      }
      await save(s)
    }
  }

  /** P18, P27. */
  const tick = (): void => {
    round ??= look()
      .catch(() => undefined)
      .finally(() => (round = undefined))
  }

  return {
    list: async (): Promise<PodThing[]> => (await load()).things.map(bare),
    set,
    /** The round in hand has ended. */
    idle: async (): Promise<void> => round,
    start: (): void => {
      timer = setInterval(tick, EVERY_MS)
    },
    stop: (): void => clearInterval(timer)
  }
}

export function startPodWatch(ipc: Pick<IpcMain, 'handle'>, deps: Deps): ReturnType<typeof createPodWatch> {
  const watch = createPodWatch(deps)
  ipc.handle('atril:pods:watched', () => watch.list())
  ipc.handle('atril:pods:watch', (_e, thing: unknown, on: unknown) => watch.set(thing, on))
  watch.start()
  return watch
}
