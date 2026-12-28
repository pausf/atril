import { mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PodThing } from '../preload/api'
import { startPodWatch, type PodNews } from './podwatch'
import type { Runner, RunResult } from './run'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  vi.useFakeTimers()
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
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

/** What each namespace holds, or why it cannot be read. */
function set(pods: Record<string, ReturnType<typeof one>[] | string> = {}) {
  vi.setSystemTime(Date.parse('2026-12-26T10:00:30Z'))
  const asked: string[] = []
  let slow: Promise<void> | undefined
  const run: Runner = async (_cmd, args): Promise<RunResult> => {
    const line = args.join(' ')
    if (line === 'config current-context') return { code: 0, stdout: 'shop\n', stderr: '' }
    if (line === 'config get-contexts -o name') return { code: 0, stdout: 'shop\nother\n', stderr: '' }
    const at = `${/--context=(\S+)/.exec(line)![1]}/${/--namespace=(\S+)/.exec(line)![1]}`
    asked.push(line)
    await slow
    const there = pods[at] ?? []
    return typeof there === 'string' ? { code: 1, stdout: '', stderr: there } : { code: 0, stdout: JSON.stringify({ items: there }), stderr: '' }
  }
  const told: PodNews[] = []
  const over: object[] = []
  const changed = vi.fn()
  const handlers: Record<string, (e: unknown, ...a: unknown[]) => unknown> = {}
  const begin = () => startPodWatch({ handle: (name: string, fn: never) => void (handlers[name] = fn) } as never, { run, tell: async (n) => told.push(n), over: async (o) => over.push(o), changed })
  let watch = begin()
  return {
    pods,
    asked,
    told,
    over,
    changed,
    handlers,
    watch: (thing: unknown, on: unknown = true) => watch.set(thing, on),
    list: () => watch.list(),
    rounds: async (n = 1): Promise<void> => {
      for (let i = 0; i < n; i++) {
        await vi.advanceTimersByTimeAsync(30_000)
        await watch.idle()
      }
    },
    hold: () => {
      let go = (): void => undefined
      slow = new Promise((r) => (go = r))
      return () => ((slow = undefined), go())
    },
    /** Atril opens again. */
    again: (): void => {
      watch.stop()
      watch = begin()
    },
    stop: () => watch.stop()
  }
}

it('what is marked is kept once', async () => {
  const s = set()
  expect(await s.list()).toEqual([])
  expect(await s.handlers['atril:pods:watch']!(null, { ...API, more: 'x' }, true)).toEqual([API])
  expect(await s.watch(API)).toEqual([API])
  // The same name of another kind, namespace or cluster is another thing.
  const others = [{ ...API, of: 'StatefulSet/api' }, { ...API, ns: 'buy' }, { ...API, cluster: 'other' }]
  for (const o of others) await s.watch(o)
  expect(s.changed).toHaveBeenLastCalledWith([API, ...others])
  s.again()
  expect(await s.handlers['atril:pods:watched']!(null)).toEqual([API, ...others])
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
  await vi.waitFor(() => expect([s.told, kept()]).toEqual([[], { things: [{ ...API, down: true }], deaf: [] }]))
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
