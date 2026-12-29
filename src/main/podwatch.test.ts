import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PodThing } from '../preload/api'
import { createPodWatch, startPodWatch, type PodNews } from './podwatch'
import type { Runner, RunResult } from './run'
import { cleanTmp, tmp } from './test-helpers'

let home: string
/** What each watch of a test still has in hand. */
const ends: (() => Promise<void>)[] = []
beforeEach(() => {
  vi.useFakeTimers()
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
/** Before a folder goes: a round still in hand would write into the next test's. */
const finish = async (): Promise<void> => {
  for (const end of ends.splice(0)) await end()
}
afterEach(async () => {
  await finish()
  vi.useRealTimers()
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

const API: PodThing = { cluster: 'shop', ns: 'pay', of: 'Deployment/api' }
const WEB: PodThing = { cluster: 'shop', ns: 'buy', of: 'StatefulSet/web' }
const kept = (): unknown => JSON.parse(readFileSync(join(home, 'pods-watch.json'), 'utf8'))
type How = 'well' | 'down' | 'starting' | 'finished'
/** One pod as kubectl gives it, of `kind/name`. */
const one = (of: string, how: How, born = '2026-12-26T10:00:00Z') => {
  const [kind, name] = of.split('/') as [string, string]
  const owner = kind === 'Deployment' ? { kind: 'ReplicaSet', name: `${name}-abc`, controller: true } : kind === 'CronJob' ? { kind: 'Job', name: `${name}-29000000`, controller: true } : { kind, name, controller: true }
  const state = how === 'down' ? { waiting: { reason: 'CrashLoopBackOff' } } : how === 'starting' ? { waiting: { reason: 'ContainerCreating' } } : { running: {} }
  return {
    metadata: { name: `${name}-1`, namespace: 'any', creationTimestamp: born, labels: { 'pod-template-hash': 'abc' }, ownerReferences: [owner] },
    status: {
      phase: how === 'finished' ? 'Succeeded' : how === 'starting' ? 'Pending' : 'Running',
      startTime: born,
      conditions: [{ type: 'Ready', status: how === 'well' ? 'True' : 'False', lastTransitionTime: born }],
      containerStatuses: how === 'finished' ? [] : [{ name: 'app', ready: how === 'well', restartCount: 0, state }]
    }
  }
}

const WHY = { looks: 'Falta DB_POOL_MAX.', first: 'Mira su configuración.' }
/** What each namespace holds, or why it cannot be read. */
function set(pods: Record<string, ReturnType<typeof one>[] | string> = {}) {
  vi.setSystemTime(Date.parse('2026-12-26T10:00:30Z'))
  const asked: string[] = []
  let slow: Promise<void> | undefined
  const claude: string[] = []
  /** What the cluster says when it is asked what its pods use. */
  let measures = async (): Promise<RunResult> => ({ code: 0, stdout: '{"items":[]}', stderr: '' })
  const measured: string[] = []
  const tasked: string[] = []
  /** The tasks of the cluster. */
  let cronjobs = async (): Promise<RunResult> => ({ code: 0, stdout: '{"items":[]}', stderr: '' })
  /** How each Deployment goes, by `cluster/ns/name`; a text is why they cannot be read. */
  const deploys: Record<string, 'stuck' | 'going' | 'done'> | { fails: string } = {}
  const followed: string[] = []
  let follow: Promise<void> | undefined
  const run: Runner = async (cmd, args, opts): Promise<RunResult> => {
    const line = args.join(' ')
    if (args[1] === 'deployments') {
      followed.push(line)
      await follow
      if ('fails' in deploys) return { code: 1, stdout: '', stderr: deploys['fails'] }
      const ns = /--namespace=(\S+)/.exec(line)?.[1]
      const from = `${/--context=(\S+)/.exec(line)![1]}/${ns ? `${ns}/` : ''}`
      const items = Object.entries(deploys).filter(([k]) => k.startsWith(from)).map(([k, how]) => ({
        metadata: { name: k.split('/')[2], namespace: k.split('/')[1] },
        status: { conditions: [{ type: 'Progressing', status: how === 'stuck' ? 'False' : 'True', reason: { stuck: 'ProgressDeadlineExceeded', going: 'ReplicaSetUpdated', done: 'NewReplicaSetAvailable' }[how], lastUpdateTime: '2026-12-26T10:00:00Z' }] }
      }))
      return { code: 0, stdout: JSON.stringify({ items }), stderr: '' }
    }
    if (args[1] === 'pods.metrics.k8s.io') return measured.push(line), measures()
    if (args[1] === 'cronjobs') return tasked.push(line), cronjobs()
    if (args[1] === 'ingresses') return { code: 1, stdout: '', stderr: 'forbidden' }
    if (cmd === 'claude') {
      claude.push(/^Pod (\S+)/.exec(opts!.input!)![1]!)
      await held
      const said = claudeSays()
      return { code: said ? 0 : 1, stdout: JSON.stringify({ structured_output: said }), stderr: '' }
    }
    // With `--prefix`, as the search of all the pods of a service asks them.
    if (line.startsWith('logs')) return { code: 0, stdout: `${args.includes('--prefix') ? '[pod/api-1/app] 2026-12-26T10:00:00Z ' : ''}DB_POOL_MAX is required`, stderr: '' }
    if (line.startsWith('get events')) return { code: 0, stdout: '{"items":[]}', stderr: '' }
    if (line === 'config current-context') return { code: 0, stdout: 'shop\n', stderr: '' }
    if (line === 'config get-contexts -o name') return { code: 0, stdout: 'shop\nother\n', stderr: '' }
    if (line.startsWith('config view')) return { code: 0, stdout: '{}', stderr: '' }
    const at = `${/--context=(\S+)/.exec(line)![1]}/${/--namespace=(\S+)/.exec(line)![1]}`
    asked.push(line)
    await slow
    const there = pods[at] ?? []
    return typeof there === 'string' ? { code: 1, stdout: '', stderr: there } : { code: 0, stdout: JSON.stringify({ items: there }), stderr: '' }
  }
  let claudeSays = (): object | null => WHY
  let muted = false
  let held: Promise<void> | undefined
  const explained: unknown[][] = []
  const told: PodNews[] = []
  const over: object[] = []
  const changed = vi.fn()
  const handlers: Record<string, (e: unknown, ...a: unknown[]) => unknown> = {}
  const begin = () => startPodWatch({ handle: (name: string, fn: never) => void (handlers[name] = fn) } as never, { run, tell: async (n) => (told.push(n), muted ? [] : [{ id: `n${told.length}` }]), explain: async (...a) => explained.push(a), over: async (o) => over.push(o), changed })
  let watch = begin()
  const watches = [watch]
  const releases: (() => void)[] = []
  ends.push(async () => {
    for (const release of releases) release()
    for (const w of watches) {
      w.stop()
      await w.settled()
    }
  })
  return {
    pods,
    asked,
    deploys: deploys as Record<string, string>,
    followed,
    measured,
    tasked,
    measures: (f: typeof measures) => void (measures = f),
    cronjobs: (f: typeof cronjobs) => void (cronjobs = f),
    told,
    over,
    changed,
    handlers,
    watch: async (thing: unknown, on: unknown = true) => (await watch.set(thing, on)).things,
    list: async () => (await watch.list()).things,
    look: (on: unknown = true) => watch.turnWhy(on),
    now: () => watch.list(),
    claude,
    holdClaude: () => {
      let go = (): void => undefined
      held = new Promise((r) => (go = r))
      releases.push(() => go())
      return () => ((held = undefined), go())
    },
    explained,
    says: (f: () => object | null) => void (claudeSays = f),
    mute: () => void (muted = true),
    rounds: async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) {
        await vi.advanceTimersByTimeAsync(30_000)
        await watch.idle()
      }
    },
    /** The answer about the deployments is on its way. */
    holdFollow: () => {
      let go = (): void => undefined
      follow = new Promise((r) => (go = r))
      releases.push(() => go())
      return () => ((follow = undefined), go())
    },
    hold: () => {
      let go = (): void => undefined
      slow = new Promise((r) => (go = r))
      releases.push(() => go())
      return () => ((slow = undefined), go())
    },
    /** Atril opens again. */
    again: (): void => {
      watch.stop()
      watches.push((watch = begin()))
    },
    stop: () => watch.stop(),
    idle: () => watch.idle()
  }
}

it('what is marked is kept once', async () => {
  const s = set()
  expect(await s.list()).toEqual([])
  expect(await s.handlers['atril:pods:watch']!(null, { ...API, more: 'x' }, true)).toEqual({ things: [API], why: false })
  expect(await s.watch(API)).toEqual([API])
  // The same name of another kind, namespace or cluster is another thing.
  const others = [{ ...API, of: 'StatefulSet/api' }, { ...API, ns: 'buy' }, { ...API, cluster: 'other' }]
  for (const o of others) await s.watch(o)
  expect(s.changed).toHaveBeenLastCalledWith({ things: [API, ...others], why: false })
  s.again()
  expect(await s.handlers['atril:pods:watched']!(null)).toEqual({ things: [API, ...others], why: false })
  await vi.waitFor(() => expect(kept()).toEqual({ things: [API, ...others], deaf: [] }))
  // Two at once are both kept.
  await Promise.all([s.watch(WEB), s.watch(API, false)])
  expect(await s.list()).toEqual([...others, WEB])
  await vi.waitFor(() => expect((kept() as { things: unknown[] }).things).toEqual([...others, WEB]))
})

it('a name that is not one is refused', async () => {
  const s = set()
  for (const of of ['api', 'Deployment/', '/api', 'Deployment/a/b', 'De ploy/api', 'Deployment/-x', 7, undefined]) await expect(s.watch({ ...API, of })).rejects.toThrow('not a pod')
  for (const ns of ['', '--all', 7, undefined]) await expect(s.watch({ ...API, ns })).rejects.toThrow('not a pod')
  await expect(s.watch(undefined)).rejects.toThrow('not a pod')
  await expect(s.watch({ ...API, cluster: 'no' })).rejects.toThrow('unknown cluster')
  expect([await s.list(), s.changed.mock.calls]).toEqual([[], []])
  // Only a yes watches.
  expect(await s.watch(API, 'yes')).toEqual([])
})

it('what could not be written is not taken as watched', async () => {
  const s = set()
  await s.watch(API)
  process.env['ATRIL_HOME'] = join(home, 'pods-watch.json')
  await expect(s.watch(WEB)).rejects.toThrow()
  process.env['ATRIL_HOME'] = home
  expect(await s.list()).toEqual([API])
  expect(s.changed).toHaveBeenCalledTimes(1)
})

it('two that cannot be written are both refused', async () => {
  const s = set()
  await s.watch(API)
  process.env['ATRIL_HOME'] = join(home, 'pods-watch.json')
  const both = [s.watch(WEB), s.watch({ ...API, ns: 'buy' }), s.watch(API, false)]
  expect((await Promise.allSettled(both)).map((r) => r.status)).toEqual(Array(3).fill('rejected'))
  process.env['ATRIL_HOME'] = home
  expect(await s.list()).toEqual([API])
})

it('a damaged file is put aside and one that cannot be read is not written over', async () => {
  const at = join(home, 'pods-watch.json')
  for (const bad of ['cut in ha', 'null', '{}', '{"things":[{"ns":"pay"}],"deaf":[]}', '{"things":[]}', '{"things":[null],"deaf":[]}']) {
    writeFileSync(at, bad)
    const s = set()
    expect(await s.list(), bad).toEqual([])
    const aside = readdirSync(home).filter((f) => f.startsWith('pods-watch.damaged-'))
    expect(aside.map((f) => readFileSync(join(home, f), 'utf8'))).toEqual([bad])
    rmSync(join(home, aside[0]!))
    expect(await s.watch(API)).toEqual([API])
    expect(kept()).toEqual({ things: [API], deaf: [] })
    s.stop()
  }
  rmSync(at)
  mkdirSync(at)
  const s = set()
  await expect(s.list()).rejects.toThrow('EISDIR')
  await expect(s.watch(API)).rejects.toThrow('EISDIR')
  rmSync(at, { recursive: true })
  expect(await s.list()).toEqual([])
})

it('what is of a cluster that is gone can be unmarked', async () => {
  writeFileSync(join(home, 'pods-watch.json'), JSON.stringify({ things: [{ ...API, cluster: 'gone' }, API], deaf: ['gone', 'shop'] }))
  const s = set()
  // Marked again, it is as it was; and unmarking what is not there is nothing.
  expect(await s.watch({ ...API, cluster: 'gone' })).toHaveLength(2)
  for (let i = 0; i < 2; i++) expect(await s.watch({ ...API, cluster: 'gone' }, false)).toEqual([API])
  await vi.waitFor(() => expect([s.asked, kept()]).toEqual([[], { things: [API], deaf: ['shop'] }]))
})

it('only the namespaces with something marked are asked', async () => {
  const s = set()
  for (const x of [API, { ...API, of: 'Pod/loose' }, WEB, { ...API, cluster: 'other' }]) await s.watch(x)
  await vi.advanceTimersByTimeAsync(29_999)
  expect(s.asked).toEqual([])
  await vi.advanceTimersByTimeAsync(1)
  await vi.waitFor(() => expect(s.asked).toHaveLength(3))
  expect(s.asked).toEqual(['shop --namespace=pay', 'shop --namespace=buy', 'other --namespace=pay'].map((x) => `get pods ${x.split(' ')[1]} -o json --context=${x.split(' ')[0]} --request-timeout=15s`))
})

it('rounds do not cross and none runs for nothing', async () => {
  const s = set()
  await s.rounds(3)
  expect(s.asked).toEqual([])
  await s.watch(API)
  const go = s.hold()
  await vi.advanceTimersByTimeAsync(120_000)
  expect(s.asked).toHaveLength(1)
  go()
  await s.rounds(2)
  expect(s.asked.length).toBeGreaterThan(1)
  const n = s.asked.length
  s.stop()
  await vi.advanceTimersByTimeAsync(120_000)
  expect(s.asked).toHaveLength(n)
})

it('a fall is told once until it is well again', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')], 'shop/buy': [one('StatefulSet/web', 'down')] })
  await s.watch(API)
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'well'), one('Deployment/api', 'down'), one('Deployment/z', 'down')]
  await s.rounds(3)
  const fall = { ...API, reason: 'CrashLoopBackOff' }
  expect(s.told).toEqual([fall])
  s.again()
  await s.rounds(2)
  expect(s.told).toEqual([fall])
  s.pods['shop/pay'] = [one('Deployment/api', 'well')]
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  await s.rounds()
  expect(s.told).toEqual([fall, fall])
})

it('the same name somewhere else is another one', async () => {
  const well = [one('Deployment/api', 'well')], bad = [one('Deployment/api', 'down')]
  const s = set({ 'shop/pay': well, 'shop/buy': well, 'other/pay': well })
  const [buy, other] = [{ ...API, ns: 'buy' }, { ...API, cluster: 'other' }]
  for (const x of [API, buy, other]) await s.watch(x)
  await s.rounds()
  s.pods['shop/buy'] = bad
  await s.rounds(3)
  expect(s.told).toEqual([{ ...buy, reason: 'CrashLoopBackOff' }])
  s.pods['shop/buy'] = well
  s.pods['other/pay'] = bad
  await s.rounds(3)
  expect([s.told.slice(1), s.over]).toEqual([[{ ...other, reason: 'CrashLoopBackOff' }], [buy]])
})

it('each cluster is silent by itself', async () => {
  const s = set({ 'shop/pay': 'Unauthorized', 'shop/buy': 'Unauthorized', 'other/pay': 'Unauthorized' })
  for (const x of [API, WEB, { ...API, cluster: 'other' }]) await s.watch(x)
  await s.rounds(9)
  // One less in it is not a cluster less: it goes on counting.
  await s.watch(WEB, false)
  await s.rounds()
  expect(s.told.map((x) => x.cluster)).toEqual(['shop', 'other'])
  s.pods['shop/pay'] = []
  await s.rounds()
  expect([s.told.length, s.over, (kept() as { deaf: string[] }).deaf]).toEqual([2, [{ cluster: 'shop' }], ['other']])
})

it('what was down when marked is not told', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'down')] })
  await s.watch(API)
  await s.rounds(2)
  await vi.waitFor(() => expect([s.told, kept()]).toEqual([[], { things: [{ ...API, down: true, stuck: false }], deaf: [] }]))
  // One that had nothing yet to say, and falls, is.
  s.pods['shop/buy'] = [one('StatefulSet/web', 'starting')]
  await s.watch(WEB)
  await s.rounds()
  s.pods['shop/buy'] = [one('StatefulSet/web', 'down')]
  await s.rounds()
  expect(s.told).toEqual([{ ...WEB, reason: 'CrashLoopBackOff' }])
})

it('being well again reads its notice', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(API)
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  await s.rounds()
  expect(s.over).toEqual([])
  s.pods['shop/pay'] = [one('Deployment/api', 'well')]
  await s.rounds(2)
  expect(s.over).toEqual([API])
})

it('down well or as it was', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(API)
  await s.rounds()
  const after = async (...pods: ReturnType<typeof one>[]): Promise<unknown> => {
    s.pods['shop/pay'] = pods
    await s.rounds()
    return (kept() as { things: { down: boolean }[] }).things[0]!.down
  }
  expect(await after(one('Deployment/api', 'starting'))).toBe(false)
  expect(await after(one('Deployment/api', 'well'), one('Deployment/z', 'down'))).toBe(false)
  expect(await after()).toBe(false)
  expect(await after(one('Deployment/api', 'well'), one('Deployment/api', 'down'))).toBe(true)
  expect(await after(one('Deployment/api', 'starting'))).toBe(true)
  expect(await after()).toBe(true)
  expect(await after(one('Deployment/api', 'finished'))).toBe(false)

  // Of what repeats, only its last run.
  await s.watch(API, false)
  await s.watch({ ...API, of: 'CronJob/nightly' })
  const at = (day: number, how: How) => one('CronJob/nightly', how, `2026-12-${day}T10:00:00Z`)
  expect(await after(at(24, 'finished'), at(25, 'down'), at(26, 'finished'))).toBe(false)
  // And why is of that one, not of an older one that failed too.
  const old = at(25, 'down')
  old.status.containerStatuses[0]!.state = { waiting: { reason: 'ImagePullBackOff' } }
  expect(await after(old, at(26, 'down'))).toBe(true)
  expect(s.told.at(-1)).toMatchObject({ of: 'CronJob/nightly', reason: 'CrashLoopBackOff' })
})

it('a cluster that cannot be read is told once', async () => {
  const s = set({ 'shop/pay': 'Unable to connect to the server: dial tcp: i/o timeout', 'shop/buy': 'Unable to connect to the server: dial tcp: i/o timeout', 'other/pay': [] })
  await s.watch(API)
  await s.watch(WEB)
  await s.watch({ ...API, cluster: 'other' })
  await s.rounds(9)
  expect(s.told).toEqual([])
  await s.rounds()
  const news = { cluster: 'shop', trouble: 'silent' }
  expect(s.told).toEqual([news])
  await s.rounds(3)
  s.again()
  await s.rounds(12)
  expect([s.told, s.over]).toEqual([[news], []])
  // One namespace is enough to be watching.
  s.pods['shop/buy'] = []
  await s.rounds(2)
  expect(s.over).toEqual([{ cluster: 'shop' }])
  await s.rounds(12)
  expect(s.told).toEqual([news])
  // And from the start again: ten in a row.
  s.pods['shop/buy'] = 'Unauthorized'
  await s.rounds(9)
  expect(s.told).toHaveLength(1)
  await s.rounds()
  expect(s.told).toHaveLength(2)
})

it('a cluster with nothing marked any more is not told', async () => {
  const s = set({ 'shop/pay': 'Unauthorized', 'other/pay': 'Unauthorized' })
  await s.watch(API)
  await s.rounds(9)
  // Unmarked while its tenth round is asking.
  const go = s.hold()
  await vi.advanceTimersByTimeAsync(30_000)
  await s.watch(API, false)
  go()
  await s.rounds()
  await vi.waitFor(() => expect([s.told, kept()]).toEqual([[], { things: [], deaf: [] }]))
  // Marked again, it counts from the start.
  await s.watch(API)
  await s.rounds(9)
  expect(s.told).toEqual([])
  await s.rounds()
  expect(s.told).toEqual([{ cluster: 'shop', trouble: 'signed-out' }])
  // And told once more if it is unmarked and marked while it is still silent.
  await s.watch(API, false)
  await s.watch(API)
  await s.rounds(10)
  expect(s.told).toHaveLength(2)
})

it('what was unmarked while another cluster was asked is left alone', async () => {
  const s = set({ 'shop/pay': [], 'other/pay': 'Unauthorized' })
  await s.watch(API)
  await s.watch({ ...API, cluster: 'other' })
  const go = s.hold()
  await vi.advanceTimersByTimeAsync(30_000)
  await s.watch({ ...API, cluster: 'other' }, false)
  go()
  await s.rounds(12)
  expect(s.told).toEqual([])
  expect(s.asked.every((x) => x.includes('--context=shop'))).toBe(true)
})

it('the switch is kept', async () => {
  const s = set()
  await s.watch(API)
  expect((await s.now()).why).toBe(false)
  const on = { things: [API], why: true }
  expect(await s.handlers['atril:pods:turn-why']!(null, true)).toEqual(on)
  expect(s.changed).toHaveBeenLastCalledWith(on)
  s.again()
  expect(await s.now()).toEqual(on)
  expect(await s.watch(WEB)).toEqual([API, WEB])
  expect((await s.now()).why).toBe(true)
  // One that cannot be written stays as it was.
  process.env['ATRIL_HOME'] = join(home, 'pods-watch.json')
  await expect(s.look(false)).rejects.toThrow()
  expect((await s.now()).why).toBe(true)
  process.env['ATRIL_HOME'] = home
  // Only a yes turns it on.
  expect((await s.look('yes')).why).toBe(false)
  process.env['ATRIL_HOME'] = join(home, 'pods-watch.json')
  await expect(s.look()).rejects.toThrow()
  process.env['ATRIL_HOME'] = home
  expect((await s.now()).why).toBe(false)
  s.again()
  expect((await s.now()).why).toBe(false)
})

it('a fall is looked at once', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')], 'shop/buy': [one('StatefulSet/web', 'well')] })
  const fall = async (at: string, of: string): Promise<string> => {
    s.pods[at] = [one(of, 'well')]
    await s.rounds()
    const pod = one(of, 'down')
    s.pods[at] = [pod]
    await s.rounds(3)
    return pod.metadata.name
  }
  await s.watch(API)
  await s.watch(WEB)
  await fall('shop/pay', API.of)
  expect([s.told.length, s.claude]).toEqual([1, []])
  await s.look()
  // What was already down is not looked at.
  await s.rounds(2)
  expect(s.claude).toEqual([])
  const name = await fall('shop/pay', API.of)
  expect([s.claude, s.explained]).toEqual([[name], [['n2', name, WHY]]])
  // Without an answer its notice stays, and it is not asked again.
  s.says(() => null)
  await fall('shop/buy', WEB.of)
  expect([s.told.length, s.claude.length, s.explained.length]).toEqual([3, 2, 1])
  // Turned off while another is being asked, the one that waits does not go.
  s.says(() => WHY)
  const letGo = s.holdClaude()
  s.pods['shop/pay'] = [one(API.of, 'well')]
  s.pods['shop/buy'] = [one(WEB.of, 'well')]
  await s.rounds()
  s.pods['shop/pay'] = [one(API.of, 'down')]
  s.pods['shop/buy'] = [one(WEB.of, 'down')]
  await s.rounds(2)
  await s.look(false)
  letGo()
  await s.rounds()
  expect([s.told.length, s.claude.length, s.explained.length]).toEqual([5, 3, 2])
  // One that is well again before the answer comes keeps it as past.
  await s.look()
  const go = s.holdClaude()
  const late = await fall('shop/pay', API.of)
  s.pods['shop/pay'] = [one(API.of, 'well')]
  await s.rounds()
  go()
  await s.rounds()
  expect([s.claude.at(-1), s.explained.at(-1)]).toEqual([late, ['n6', '', WHY]])
  // Muted, there is no notice to put it on.
  s.mute()
  await fall('shop/pay', API.of)
  expect([s.told.length, s.claude.length]).toEqual([7, 4])
  // Asked by the person, the switch says nothing about it.
  await s.look(false)
  expect(await s.handlers['atril:pods:why']!(null, 'shop', 'pay', late)).toEqual(WHY)
  expect(await s.handlers['atril:pods:why']!(null, 'shop', 'pay', '--all')).toMatchObject({ detail: 'argument' })
  expect(await s.handlers['atril:pods:logs']!(null, 'shop', 'pay', 'Deployment/api', 60)).toMatchObject({ pods: 1, read: 1 })
})

it('what is watched is measured too', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well'), one('Deployment/cart', 'well')], 'shop/buy': 'i/o timeout', 'other/pay': [] })
  const use = (name: string) => ({ metadata: { name }, timestamp: new Date().toISOString(), containers: [{ name: 'app', usage: { cpu: '1m', memory: '1Mi' } }] })
  s.measures(async () => ({ code: 0, stdout: JSON.stringify({ items: [use('api-1'), use('cart-1')] }), stderr: '' }))
  for (const x of [API, WEB, { ...API, cluster: 'other' }]) await s.watch(x)
  await s.rounds(3)
  // Only where the pods could be read and there is one of what is watched.
  expect(new Set(s.measured)).toEqual(new Set(['get pods.metrics.k8s.io --namespace=pay -o json --context=shop --request-timeout=15s']))
  expect(s.measured).toHaveLength(3)
  const usage = async (pod: string) => (await s.handlers['atril:pods:usage']!(null, 'shop', 'pay', pod)) as { containers: { measures: unknown[] }[] }
  s.measures(async () => ({ code: 1, stdout: '', stderr: 'unable to handle the request' }))
  expect((await usage('api-1')).containers[0]!.measures).toHaveLength(3)
  expect((await usage('cart-1')).containers).toEqual([])
  // A slow one holds no round, and is not asked for twice at once.
  let go = (): void => undefined
  s.measures(() => new Promise((_ok, no) => (go = () => no(new Error('broken')))))
  s.measured.length = 0
  s.asked.length = 0
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  await s.rounds(3)
  expect([s.measured.length, s.asked.filter((l) => l.includes('=pay') && l.includes('=shop')).length, s.told.length]).toEqual([1, 3, 1])
  go()
  await s.rounds()
  expect(s.measured).toHaveLength(2)
  go()
  s.stop()
})

it('only what is watched in a namespace is looked ahead there', async () => {
  const s = set()
  for (const x of [{ ...API, of: 'CronJob/night' }, { ...API, ns: 'buy' }, { ...API, cluster: 'other' }]) await s.watch(x)
  // The looking ahead goes apart from the rounds: by the third, the first is over in every namespace.
  await s.rounds(3)
  expect(s.tasked).toEqual(['get cronjobs --namespace=pay -o json --context=shop --request-timeout=15s'])
})

it('each thing ahead by its own id', async () => {
  vi.setSystemTime(Date.parse('2026-12-26T10:00:30Z'))
  const WEB_HERE = { ...API, of: 'StatefulSet/web' }
  const run: Runner = async (_cmd, args) => ({ code: 0, stderr: '', stdout: args[0] === 'config' ? (args[1] === 'view' ? '{}' : 'shop\n') : JSON.stringify({ items: [one(WEB_HERE.of, 'down')] }) })
  const cert = (host: string) => ({ of: WEB_HERE.of, id: `cert ${host}`, news: { ahead: `cert ${host}` as const, days: 3 } })
  let signs: object[] = [
    { ...cert('gone.example.com'), of: 'StatefulSet/gone' },
    { of: WEB_HERE.of, id: 'memory', news: { ahead: 'memory', minutes: 5 } },
    { of: WEB_HERE.of, id: 'disk data', news: { ahead: 'disk data', full: 95 } },
    cert('memory.example.com'),
    cert('disk.example.com')
  ]
  const told: PodNews[] = []
  const over: object[] = []
  const watch = createPodWatch(
    { run, tell: async (n) => (told.push(n), []), explain: async () => undefined, over: async (o) => over.push(o), changed: () => undefined },
    {} as never,
    { measure: async () => undefined } as never,
    { look: async () => signs } as never
  )
  await watch.set(WEB_HERE, true)
  watch.start()
  await vi.advanceTimersByTimeAsync(30_000)
  // What is down says memory and disk already, and a host may be called like them.
  await vi.waitFor(() => expect(told).toEqual([expect.objectContaining({ ahead: 'cert memory.example.com' }), expect.objectContaining({ ahead: 'cert disk.example.com' })]))
  // The round is over once it is written: a tick before that is skipped.
  await vi.waitFor(() => expect(kept()).toMatchObject({ things: [{ ahead: ['cert memory.example.com', 'cert disk.example.com'] }] }))
  signs = [{ of: WEB_HERE.of, id: 'cert memory.example.com' }]
  await vi.advanceTimersByTimeAsync(30_000)
  await vi.waitFor(() => expect(kept()).toEqual({ things: [{ ...WEB_HERE, down: true, ahead: ['cert disk.example.com'] }], deaf: [] }))
  expect(over).toEqual([{ ...WEB_HERE, ahead: 'cert memory.example.com' }])
  watch.stop()
})

const STUCK = { ...API, stuck: 1 }
const AT = 'shop/pay/api'

it('a deployment that gets stuck is told once', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(API)
  s.deploys[AT] = 'going'
  await s.rounds(2)
  expect([s.told, s.over]).toEqual([[], []])
  s.deploys[AT] = 'stuck'
  await s.rounds(3)
  // Nor when Atril opens again.
  s.again()
  await s.rounds(2)
  await vi.waitFor(() => expect([s.told, s.over, kept()]).toEqual([[STUCK], [], { things: [{ ...API, down: false, stuck: true }], deaf: [] }]))
  // What cannot be read leaves it as it was.
  delete s.deploys[AT]
  s.deploys['fails'] = 'Forbidden'
  await s.rounds(2)
  expect([s.told.length, s.over]).toEqual([1, []])
  // And holds nothing of the rest of the round.
  s.pods['shop/buy'] = [one('StatefulSet/web', 'well')]
  await s.watch(WEB)
  await s.rounds()
  s.pods['shop/buy'] = [one('StatefulSet/web', 'down')]
  await s.rounds()
  expect(s.told.pop()).toMatchObject(WEB)
  await s.watch(WEB, false)
  expect(await s.handlers['atril:pods:rollouts']!(null, 'shop')).toEqual([])
  delete s.deploys['fails']
  s.deploys[AT] = 'going'
  await s.rounds(2)
  expect([s.told.length, s.over]).toEqual([1, [API]])
  // Stuck again is something new; one that is no longer listed is not stuck.
  s.deploys[AT] = 'stuck'
  await s.rounds()
  delete s.deploys[AT]
  await s.rounds(2)
  expect([s.told, s.over]).toEqual([[STUCK, STUCK], [API, API]])
  // Nobody asks Claude about it.
  expect(s.claude).toEqual([])
  await s.watch(API, false)
  s.stop()

  // What its first round finds is known already, then and later.
  const late = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  late.deploys[AT] = 'stuck'
  // The same name elsewhere, or of another kind, is another thing.
  late.deploys['shop/pay/apis'] = 'going'
  await late.watch(API)
  await late.rounds(3)
  expect(late.told).toEqual([])
  late.deploys['shop/pay/apis'] = 'stuck'
  await late.watch({ ...API, of: 'StatefulSet/apis' })
  await late.rounds(2)
  expect([late.told, late.over]).toEqual([[], []])
})

it('stuck while down is one notice', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(API)
  s.deploys[AT] = 'going'
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  await s.rounds()
  s.deploys[AT] = 'stuck'
  await s.rounds(2)
  const fall = { ...API, reason: 'CrashLoopBackOff' }
  expect(s.told).toEqual([fall])
  // Well again and still stuck: nothing new.
  s.pods['shop/pay'] = [one('Deployment/api', 'well')]
  await s.rounds(3)
  expect([s.told, s.over]).toEqual([[fall], [API]])
  // Both in one round: the fall says why.
  s.deploys[AT] = 'going'
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  s.deploys[AT] = 'stuck'
  await s.rounds(2)
  expect(s.told).toEqual([fall, fall])
})

it('a fall is not read for being unstuck', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(API)
  s.deploys[AT] = 'going'
  await s.rounds()
  s.deploys[AT] = 'stuck'
  await s.rounds()
  s.pods['shop/pay'] = [one('Deployment/api', 'down')]
  await s.rounds()
  // The fall is told too: it says why.
  expect(s.told).toEqual([STUCK, { ...API, reason: 'CrashLoopBackOff' }])
  s.deploys[AT] = 'going'
  await s.rounds(2)
  expect(s.over).toEqual([])
  s.pods['shop/pay'] = [one('Deployment/api', 'well')]
  await s.rounds()
  expect(s.over).toEqual([API])
})

it('deployments are only asked where one is watched', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'well')] })
  await s.watch(WEB)
  await s.rounds(2)
  expect(s.followed).toEqual([])
  await s.watch(API)
  await s.watch({ ...API, of: 'Deployment/other' })
  await s.rounds()
  expect(s.followed).toEqual([expect.stringContaining('--namespace=pay')])
  // Not where the pods could not be read.
  s.pods['shop/pay'] = 'Forbidden'
  await s.rounds()
  expect(s.followed).toHaveLength(1)
  // Unmarked while they are asked.
  s.pods['shop/pay'] = []
  s.deploys[AT] = 'going'
  await s.rounds()
  s.deploys[AT] = 'stuck'
  const go = s.holdFollow()
  const before = s.followed.length
  const round = s.rounds()
  await vi.waitFor(() => expect(s.followed).toHaveLength(before + 1))
  await s.watch(API, false)
  go()
  await round
  expect(s.told).toEqual([])
})

it('what is ahead is told once', async () => {
  const s = set({ 'shop/pay': [one('CronJob/night', 'finished')] })
  const NIGHT: PodThing = { cluster: 'shop', ns: 'pay', of: 'CronJob/night' }
  let last = '2026-12-26T09:00:00Z'
  const task = () => ({ code: 0, stdout: JSON.stringify({ items: [{ metadata: { name: 'night', creationTimestamp: '2026-12-01T00:00:00Z' }, spec: { schedule: '0 * * * *' }, status: { lastScheduleTime: last } }] }), stderr: '' })
  s.cronjobs(async () => task())
  await s.watch(NIGHT)
  // What was due at ten is late from ten past.
  await s.rounds(18)
  expect(s.told).toEqual([])
  await s.rounds(12)
  const late = { ...NIGHT, ahead: 'late', due: '2026-12-26T10:00:00.000Z' }
  await vi.waitFor(() => expect([s.told, kept()]).toEqual([[late], { things: [{ ...NIGHT, down: false, ahead: ['late'] }], deaf: [] }]))
  // Once, though Atril opens again.
  s.again()
  await s.rounds(12)
  expect([s.told, s.over]).toEqual([[late], []])
  // What cannot be read leaves it as it was.
  s.cronjobs(async () => ({ code: 1, stdout: '', stderr: 'forbidden' }))
  await s.rounds(12)
  expect(s.over).toEqual([])
  last = '2026-12-26T10:00:00Z'
  s.cronjobs(async () => task())
  await s.rounds(22)
  expect([s.over, s.told.length]).toEqual([[{ ...NIGHT, ahead: 'late' }], 1])
  await vi.waitFor(() => expect(kept()).toEqual({ things: [{ ...NIGHT, down: false, ahead: [] }], deaf: [] }))
  // The next one is something new; unmarked while it was being asked, nothing is told.
  await s.rounds(70)
  expect(s.told.at(-1)).toEqual({ ...late, due: '2026-12-26T11:00:00.000Z' })
  last = '2026-12-26T11:00:00Z'
  await s.rounds(12)
  const times = s.told.length
  let go = (): void => undefined
  s.cronjobs(() => new Promise((yes) => (go = () => yes(task()))))
  vi.setSystemTime(Date.parse('2026-12-26T12:30:00Z'))
  await s.rounds(1)
  await s.watch(NIGHT, false)
  go()
  await s.rounds(2)
  expect(s.told).toHaveLength(times)
})

it('a fall says it louder', async () => {
  const s = set({ 'shop/pay': [] })
  const full = (how: How) => ({ ...one(API.of, how), spec: { containers: [{ name: 'app', resources: { limits: { memory: '1000' } } }] } })
  let used = 400
  s.measures(async () => ({ code: 0, stdout: JSON.stringify({ items: [{ metadata: { name: 'api-1' }, timestamp: new Date().toISOString(), containers: [{ name: 'app', usage: { cpu: '1m', memory: String((used += 5)) } }] }] }), stderr: '' }))
  s.pods['shop/pay'] = [full('down')]
  await s.watch(API)
  await s.rounds(70)
  expect(s.told).toEqual([])
  s.pods['shop/pay'] = [full('well')]
  await s.rounds(2)
  expect([s.told, s.over]).toEqual([[{ ...API, ahead: 'memory', minutes: expect.any(Number) }], [API]])
})

it('the window is given what it asks of a cluster', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'down')] })
  s.deploys[AT] = 'stuck'
  s.deploys['other/pay/web'] = 'stuck'
  expect(await s.handlers['atril:pods:rollouts']!(null, 'shop')).toMatchObject([{ ns: 'pay', name: 'api', state: 'stuck' }])
  const logs = (find: string) => s.handlers['atril:pods:logs']!(null, 'shop', 'pay', 'Deployment/api', 60, find, true)
  expect(await logs('')).toMatchObject({ pods: 1, read: 1, lines: [{ text: 'DB_POOL_MAX is required' }] })
  expect(await logs('nowhere in it')).toMatchObject({ lines: [] })
  expect(await s.handlers['atril:pods:why']!(null, 'shop', 'pay', 'api-1')).toEqual(WHY)
  expect(s.claude).toEqual(['api-1'])
  s.stop()
})

it('nothing of the test before writes into this folder', async () => {
  const s = set({ 'shop/pay': [one('Deployment/api', 'down')] })
  await s.watch(API)
  // An answer of kubectl that is still on its way when its test ends.
  const go = s.hold()
  await vi.advanceTimersByTimeAsync(30_000)
  // As that test ends and the next one begins.
  await finish()
  home = tmp()
  process.env['ATRIL_HOME'] = home
  writeFileSync(join(home, 'pods-watch.json.tmp'), 'mine')
  go()
  await s.idle()
  expect(readdirSync(home)).toEqual(['pods-watch.json.tmp'])
})
