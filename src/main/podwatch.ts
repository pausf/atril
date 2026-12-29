import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import type { IpcMain } from 'electron'
import { join } from 'node:path'
import type { Pod, PodsTrouble, PodThing, PodWatch } from '../preload/api'
import { atrilHome } from './paths'
import { createPodAhead, type AheadNews } from './podahead'
import { itemsIn, known, NAME, podOf, type Item } from './pods'
import { podLogs } from './podlogs'
import { rollouts, rolloutsIn } from './podrollout'
import { compareSides } from './podcompare'
import { createPodUsage } from './podusage'
import { createPodWhy } from './podwhy'
import type { Runner } from './run'

const EVERY_MS = 30_000
/** P21: some 5 minutes. Rounds and not minutes: a Mac that wakes without network has not been failing all night. */
const DEAF = 10

/** What a notice of these is about; `trouble` when it is the cluster that cannot be read. */
export type PodNews = (PodThing & ({ reason: string } | { stuck: 1 } | AheadNews)) | { cluster: string; trouble: PodsTrouble }
interface Deps {
  run: Runner
  /** What it filed: nothing when the kind is muted. */
  tell: (news: PodNews) => Promise<{ id: string }[]>
  /** P39: why it fell goes on its notice; `pod` is empty when that fall is over. */
  explain: (id: string, pod: string, why: { looks: string; first: string }) => Promise<unknown>
  /** What was told is over: its notice has been seen. With `ahead`, only that one. */
  over: (about: (PodThing & { ahead?: string }) | { cluster: string }) => Promise<unknown>
  changed: (now: PodWatch) => void
  now?: () => number
}
/** `down` and `stuck` are missing until their first round; `ahead` is what has been told and is not over (P94). */
type Kept = PodThing & { down?: boolean; stuck?: boolean; ahead?: string[] }
interface Stored {
  things: Kept[]
  /** The clusters whose silence was told. */
  deaf: string[]
  /** P38: missing until it is turned on. */
  why?: boolean
}

function file(): string {
  return join(atrilHome(), 'pods-watch.json')
}
function same(a: PodThing, b: PodThing): boolean {
  return a.cluster === b.cluster && a.ns === b.ns && a.of === b.of
}
function bare({ cluster, ns, of }: PodThing): PodThing {
  return { cluster, ns, of }
}
function watches(s: Stored, cluster: unknown): boolean {
  return s.things.some((x) => x.cluster === cluster)
}
function only(list: string[]): string[] {
  return [...new Set(list)]
}

function isThing(v: unknown): v is Kept {
  return ['cluster', 'ns', 'of'].every((k) => typeof (v as Record<string, unknown>)[k] === 'string')
}

/** Rejects when it cannot be read, so it is not written over; damaged, it is put aside. */
async function read(): Promise<Stored> {
  const raw = await readFile(file()).then(String, (e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return '{"things":[],"deaf":[]}'
    throw e
  })
  try {
    const s = JSON.parse(raw) as Partial<Stored>
    if (Array.isArray(s.things) && s.things.every(isThing) && Array.isArray(s.deaf)) return { things: s.things, deaf: s.deaf, ...(s.why === true && { why: true }) }
  } catch {
    // Put aside below.
  }
  await rename(file(), join(atrilHome(), `pods-watch.damaged-${Date.now()}.json`))
  return { things: [], deaf: [] }
}

/** P28: the pod that is down, or false; undefined when it cannot be said yet, and it stays as it was. */
export function fallOf(of: string, pods: Pod[]): Pod | false | undefined {
  const mine = pods.filter((p) => p.of === of)
  // The runs that failed are kept there: only the last one says how it is.
  const said = of.startsWith('CronJob/') ? mine.sort((a, b) => b.born.localeCompare(a.born)).slice(0, 1) : mine
  return said.find((p) => p.state === 'down') ?? (said.some((p) => p.state === 'well' || p.state === 'finished') ? false : undefined)
}

function shown(s: Stored): PodWatch {
  return { things: s.things.map(bare), why: s.why === true }
}

export function createPodWatch({ run, tell, explain, over, changed, now = Date.now }: Deps, why: ReturnType<typeof createPodWhy>, usage: ReturnType<typeof createPodUsage>, ahead: ReturnType<typeof createPodAhead>) {
  let store: Promise<Stored> | undefined
  const load = (): Promise<Stored> =>
    (store ??= read().catch((e: unknown) => {
      store = undefined
      throw e
    }))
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
  /** The notice of the fall each thing is in. */
  const falls = new WeakMap<Kept, string>()
  let timer: NodeJS.Timeout | undefined
  let round: Promise<void> | undefined
  let measuring: Promise<void> | undefined

  async function set(thing: unknown, on: unknown): Promise<PodWatch> {
    const { cluster, ns, of } = (thing ?? {}) as Partial<PodThing>
    const asked = { cluster, ns, of } as PodThing
    const s = await load()
    if (on === true && !s.things.some((x) => same(x, asked))) {
      const [kind, name, ...more] = String(of).split('/')
      if (more.length || !/^[A-Za-z]+$/.test(kind!) || ![ns, name].every((x) => typeof x === 'string' && NAME.test(x))) throw new Error('not a pod') // i18n-ignore
      await known(cluster, run)
    }
    const was = s.things.find((x) => same(x, asked))
    const without = (): Kept[] => s.things.filter((x) => !same(x, asked))
    s.things = on !== true ? without() : was ? s.things : [...s.things, asked]
    if (!watches(s, cluster)) {
      failed.delete(asked.cluster)
      s.deaf = s.deaf.filter((c) => c !== cluster)
    }
    try {
      await save(s)
    } catch (e) {
      s.things = was ? [...without(), was] : without()
      throw e
    }
    changed(shown(s))
    return shown(s)
  }

  async function turnWhy(on: unknown): Promise<PodWatch> {
    const s = await load()
    const was = s.why
    s.why = on === true
    try {
      await save(s)
    } catch (e) {
      s.why = was === true
      throw e
    }
    changed(shown(s))
    return shown(s)
  }

  /** P39: not waited for, the round goes on. */
  async function lookInto(s: Stored, x: Kept, pod: string, id: string): Promise<void> {
    falls.set(x, id)
    const got = await why.ask(x.cluster, x.ns, pod, () => s.why === true)
    if ('looks' in got) await explain(id, falls.get(x) === id ? pod : '', got)
  }

  /** P19, P20. */
  async function judge(s: Stored, x: Kept, pods: Pod[]): Promise<void> {
    const fall = fallOf(x.of, pods)
    const down = fall && true
    const was = x.down
    if (was === undefined) x.down = down === true
    else if (down !== undefined && down !== was) {
      if (fall) {
        const [filed] = await tell({ ...bare(x), reason: fall.reason })
        if (s.why && filed) void lookInto(s, x, fall.name, filed.id).catch(() => undefined)
      } else {
        falls.delete(x)
        await over(bare(x))
      }
      x.down = down
    } else return
    await save(s)
  }

  /** P79: being stuck adds nothing to a fall, that was told. */
  async function judgeRollout(s: Stored, x: Kept, stuck: boolean): Promise<void> {
    const was = x.stuck
    if (was === stuck) return
    if (was !== undefined && !x.down) await (stuck ? tell({ ...bare(x), stuck: 1 }) : over(bare(x)))
    x.stuck = stuck
    await save(s)
  }

  /** P94. */
  async function foresee(s: Stored, cluster: string, ns: string, items: Map<string, Item[]>): Promise<void> {
    const things = s.things.filter((x) => x.cluster === cluster && x.ns === ns)
    for (const { of, id, news } of await ahead.look(cluster, ns, things.map((x) => ({ of: x.of, pods: items.get(x.of) ?? [], told: x.ahead ?? [] })))) {
      // Read again: it may have been unmarked meanwhile.
      const x = s.things.find((y) => same(y, { cluster, ns, of }))
      if (!x) continue
      const told = x.ahead ?? []
      if (told.includes(id) === (news !== undefined)) continue
      if (news) {
        // A fall already says it, and louder.
        if (x.down && /^(memory|disk)/.test(id)) continue
        await tell({ ...bare(x), ...news })
        x.ahead = [...told, id]
      } else {
        await over({ ...bare(x), ahead: id })
        x.ahead = told.filter((y) => y !== id)
      }
      await save(s)
    }
  }

  /** P65: one namespace after another, apart from the rounds. */
  async function measure(s: Stored, seen: [cluster: string, ns: string, items: Map<string, Item[]>][]): Promise<void> {
    for (const [cluster, ns, items] of seen) {
      const pods = new Set([...items.values()].flat().map((i) => i.metadata.name))
      if (pods.size > 0) await usage.measure(cluster, ns, pods)
      await foresee(s, cluster, ns, items)
    }
  }

  async function look(): Promise<void> {
    const s = await load()
    const seen: Parameters<typeof measure>[1] = []
    for (const cluster of only(s.things.map((x) => x.cluster))) {
      let trouble: PodsTrouble | undefined
      let heard = false
      for (const ns of only(s.things.filter((x) => x.cluster === cluster).map((x) => x.ns))) {
        const items = await itemsIn(cluster, ns, run)
        if ('trouble' in items) {
          trouble ??= items.trouble
          continue
        }
        heard = true
        const r = items.map((i) => podOf(i, now()))
        const watched = new Map<string, Item[]>()
        for (const [n, p] of r.entries()) if (s.things.some((x) => same(x, { cluster, ns, of: p.of }))) watched.set(p.of, [...(watched.get(p.of) ?? []), items[n]!])
        seen.push([cluster, ns, watched])
        // Read again: something may have been unmarked meanwhile.
        const here = (): Kept[] => s.things.filter((x) => x.cluster === cluster && x.ns === ns)
        for (const x of here()) await judge(s, x, r)
        const deployments = (): Kept[] => here().filter((x) => x.of.startsWith('Deployment/'))
        if (deployments().length === 0) continue
        const going = await rolloutsIn(cluster, ns, run, now())
        if (going) for (const x of deployments()) await judgeRollout(s, x, going.some((g) => g.state === 'stuck' && x.of === `Deployment/${g.name}`))
      }
      // All of it unmarked meanwhile.
      if (!watches(s, cluster)) continue
      if (!trouble || heard) {
        failed.delete(cluster)
        if (!s.deaf.includes(cluster)) continue
        s.deaf = s.deaf.filter((c) => c !== cluster)
        await over({ cluster })
      } else {
        const times = (failed.get(cluster) ?? 0) + 1
        failed.set(cluster, times)
        if (times < DEAF || s.deaf.includes(cluster)) continue
        await tell({ cluster, trouble })
        s.deaf = [...s.deaf, cluster]
      }
      await save(s)
    }
    measuring ??= measure(s, seen)
      .catch(() => undefined)
      .finally(() => (measuring = undefined))
  }

  /** P18, P27. */
  const tick = (): void => {
    round ??= look()
      .catch(() => undefined)
      .finally(() => (round = undefined))
  }

  return {
    list: async (): Promise<PodWatch> => shown(await load()),
    set,
    turnWhy,
    /** The round in hand has ended. */
    idle: async (): Promise<void> => round,
    /** W1752: neither the round nor what it left being measured, so nothing writes any more. */
    settled: async (): Promise<void> => {
      await round
      await measuring
    },
    start: (): void => {
      timer = setInterval(tick, EVERY_MS)
    },
    stop: (): void => clearInterval(timer)
  }
}

export function startPodWatch(ipc: Pick<IpcMain, 'handle'>, deps: Deps): ReturnType<typeof createPodWatch> {
  const why = createPodWhy(deps)
  const usage = createPodUsage(deps)
  const watch = createPodWatch(deps, why, usage, createPodAhead({ ...deps, seen: usage.seen }))
  ipc.handle('atril:pods:usage', (_e, cluster: unknown, ns: unknown, name: unknown) => usage.ask(cluster, ns, name))
  ipc.handle('atril:pods:rollouts', (_e, cluster: unknown) => rollouts(cluster, deps.run))
  ipc.handle('atril:pods:compare', (_e, from: unknown, to: unknown, pressed: unknown) => compareSides(from, to, pressed === true, deps.run))
  ipc.handle('atril:pods:logs', (_e, cluster: unknown, ns: unknown, of: unknown, minutes: unknown, find: unknown, pressed: unknown) => podLogs(cluster, ns, of, minutes, find, pressed, deps.run))
  ipc.handle('atril:pods:watched', () => watch.list())
  ipc.handle('atril:pods:watch', (_e, thing: unknown, on: unknown) => watch.set(thing, on))
  ipc.handle('atril:pods:turn-why', (_e, on: unknown) => watch.turnWhy(on))
  ipc.handle('atril:pods:why', (_e, cluster: unknown, ns: unknown, name: unknown) => why.ask(cluster, ns, name))
  watch.start()
  return watch
}
