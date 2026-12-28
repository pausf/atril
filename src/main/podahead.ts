import { connect } from 'node:tls'
import type { PodMeasure, PodsProblem } from '../preload/api'
import { lastDue } from './podcron'
import { asked } from './kubelogin'
import { ask, NAME, wrong, type Item } from './pods'
import { amount } from './podusage'
import type { Runner } from './run'

const MIN = 60_000
const HOUR = 60 * MIN
const DAY = 24 * HOUR
const PARTS = 3
/** What could not be read is asked again after this. */
const AGAIN = 10 * MIN
/** What was read, and when it is asked again. */
type Got = { signs: Sign[]; every: number } | undefined

/** What is told of something ahead; `ahead` is its id in its thing. */
export type AheadNews = { ahead: 'memory'; minutes: number } | { ahead: 'late'; due: string } | { ahead: `cert ${string}`; days: number } | { ahead: `disk ${string}`; full: number }
/** One that is ahead, with its news, or one that is over; what is not known is not said. */
export type Sign = { of: string; id: string; news?: AheadNews }
/** What is watched in a namespace, with its pods that are there and what has been told of it. */
export interface Watched {
  of: string
  pods: Item[]
  told: string[]
}

/** P90: in how many minutes its memory gets to the limit; false when it does not, undefined when it cannot be said. */
export function memoryLeft(measures: PodMeasure[], limit: number, now: number): number | false | undefined {
  const all = measures.filter(([at]) => at >= now - HOUR).map(([at, , memory]) => [at, memory] as const)
  const [first, last] = [all[0], all.at(-1)]
  if (!first || !last || now - first[0] < 30 * MIN || now - last[0] > 5 * MIN) return undefined
  const mean = (of: number[]): number => of.reduce((a, b) => a + b, 0) / of.length
  const part = (last[0] - first[0]) / PARTS
  const [a, b, c] = Array.from({ length: PARTS }, (_, n) => mean(all.filter(([at]) => Math.min(PARTS - 1, Math.floor((at - first[0]) / part)) === n).map(([, m]) => m))) as [number, number, number]
  const slope = (of: typeof all): number => {
    const [mid, level] = [mean(of.map(([at]) => at)), mean(of.map(([, m]) => m))]
    return of.reduce((n, [at, m]) => n + (at - mid) * (m - level), 0) / of.reduce((n, [at]) => n + (at - mid) ** 2, 0)
  }
  // The slower of the two: what it took to start is not its pace.
  const pace = Math.min(slope(all), slope(all.filter(([at]) => at >= last[0] - 30 * MIN)))
  // A part with no measures, the Mac asleep, has no average.
  if ([a, b, c, pace].some(Number.isNaN)) return undefined
  if (a >= b || b >= c || pace <= 0 || last[1] < 0.6 * limit) return false
  const left = (limit - last[1]) / pace
  return left < 2 * HOUR ? Math.max(1, Math.round(left / MIN)) : false
}

/** P92: when the certificate that a host shows ends, trusted or not; nothing is sent to it. */
export function certEnds(host: string, port = 443, ms = 5000): Promise<number | undefined> {
  return new Promise((done) => {
    const socket = connect({ host, port, servername: host, rejectUnauthorized: false })
    const end = (at?: number): void => {
      clearTimeout(timer)
      socket.destroy()
      done(at)
    }
    const timer = setTimeout(end, ms)
    socket.once('secureConnect', () => end(Date.parse(socket.getPeerCertificate().valid_to)))
    socket.once('error', () => end())
  })
}

interface CronJob {
  metadata: { name: string; creationTimestamp: string }
  spec: { schedule: string; timeZone?: string; suspend?: boolean; concurrencyPolicy?: string }
  status?: { lastScheduleTime?: string; active?: object[] }
}
type Backend = { service?: { name: string } }
interface Ingress {
  spec?: { tls?: { hosts?: string[] }[]; rules?: { http?: { paths: { backend: Backend }[] } }[] }
}
interface Service {
  metadata: { name: string }
  spec?: { selector?: Record<string, string> }
}
interface Stats {
  pods?: { podRef: { name: string; namespace: string }; volume?: { name: string; availableBytes?: number; capacityBytes?: number }[] }[]
}

function sign(of: string, news: AheadNews | undefined, id: string): Sign {
  return { of, id, ...(news && { news }) }
}
/** The claims of a pod, by the name its volume has inside. */
function claimsOf(p: Item): [volume: string, claim: string][] {
  return (p.spec?.volumes ?? []).flatMap((v) => (v.persistentVolumeClaim ? [[v.name, v.persistentVolumeClaim.claimName] as [string, string]] : []))
}
/** Those told of a kind that nothing names any more are over; with no pods it is not known. */
function gone({ of, pods, told }: Watched, kind: string, still: string[]): Sign[] {
  return told.filter((id) => pods.length > 0 && id.startsWith(kind) && !still.includes(id.slice(kind.length))).map((id) => ({ of, id }))
}

export function createPodAhead({ run, seen, now = Date.now, ends = certEnds }: { run: Runner; seen: (cluster: string, ns: string, pod: string) => ReadonlyMap<string, PodMeasure[]>; now?: () => number; ends?: (host: string) => Promise<number | undefined> }) {
  /** When each question is asked again. */
  const next = new Map<string, number>()
  /** Since when each thing is out of trouble with its memory. */
  const calm = new Map<string, number>()
  /** When each task was last seen suspended. */
  const still = new Map<string, number>()
  /** The clusters that do not let their machines be asked. */
  const closed = new Set<string>()

  /** What it answers, or whether it is that it may not be asked. */
  async function get<T>(cluster: string, ...args: string[]): Promise<{ is: T } | { barred: boolean }> {
    const got = await asked<{ is: T } | { barred: boolean }>(cluster, run, false, async () => {
      const r = await ask(run, cluster, ['get', ...args])
      if (r.code === 0) return { is: JSON.parse(r.stdout) as T }
      const problem: PodsProblem = wrong(r)
      // The rest is no failure of the cluster: its pods are still there to be read.
      return problem.trouble === 'signed-out' ? problem : { barred: problem.trouble === 'not-allowed' }
    })
    return 'trouble' in got ? { barred: false } : got
  }
  const list = async <T>(cluster: string, ns: string, kind: string): Promise<T[] | undefined> => {
    const got = await get<{ items: T[] }>(cluster, kind, `--namespace=${ns}`, '-o', 'json')
    return 'is' in got ? got.is.items : undefined
  }
  /** Asks no more often than it says, and sooner when it could not be read. */
  async function paced(key: string, question: () => Promise<Got>): Promise<Sign[]> {
    if (now() < (next.get(key) ?? 0)) return []
    next.set(key, now() + AGAIN)
    const got = await question()
    if (got) next.set(key, now() + got.every)
    return got?.signs ?? []
  }

  /** P90. */
  function memory(cluster: string, ns: string, { of, pods }: Watched): Sign[] {
    const left = pods.flatMap((p) => {
      const measures = seen(cluster, ns, p.metadata.name)
      return [...(p.spec?.initContainers ?? []), ...(p.spec?.containers ?? [])].flatMap(({ name, resources }) => {
        const limit = amount(resources?.limits?.memory)
        return (limit ? memoryLeft(measures.get(name) ?? [], limit, now()) : undefined) ?? []
      })
    })
    const key = `${cluster} ${ns} ${of}`
    const soon = left.filter((n) => n !== false)
    if (soon.length > 0) {
      calm.delete(key)
      return [sign(of, { ahead: 'memory', minutes: Math.min(...soon) }, 'memory')]
    }
    if (left.length === 0) return calm.delete(key), []
    if (!calm.has(key)) calm.set(key, now())
    return now() - calm.get(key)! >= 15 * MIN ? [{ of, id: 'memory' }] : []
  }

  /** P91. */
  async function late(cluster: string, ns: string, things: Watched[]): Promise<Got> {
    const all = await list<CronJob>(cluster, ns, 'cronjobs')
    const signs = all?.flatMap(({ metadata, spec, status }) => {
      const of = `CronJob/${metadata.name}`
      if (!things.some((x) => x.of === of)) return []
      const key = `${cluster} ${ns} ${of}`
      if (spec.suspend) still.set(key, now())
      const after = Math.max(Date.parse(metadata.creationTimestamp), Date.parse(status?.lastScheduleTime ?? metadata.creationTimestamp), still.get(key) ?? 0)
      const due = lastDue(spec.schedule, spec.timeZone ?? 'UTC', after, now() - 10 * MIN)
      if (due === undefined) return []
      const busy = spec.concurrencyPolicy === 'Forbid' && (status?.active ?? []).length > 0
      return [sign(of, due === null || busy ? undefined : { ahead: 'late', due: new Date(due).toISOString() }, 'late')]
    })
    return signs && { signs, every: 5 * MIN }
  }

  /** P92. */
  async function certs(cluster: string, ns: string, things: Watched[]): Promise<Got> {
    const ingresses = await list<Ingress>(cluster, ns, 'ingresses')
    if (!ingresses) return undefined
    const secure = ingresses.filter((i) => i.spec?.tls)
    const services = secure.length > 0 ? await list<Service>(cluster, ns, 'services') : []
    if (!services) return undefined
    const leads = (i: Ingress, pods: Item[]): boolean => {
      const names = (i.spec?.rules ?? []).flatMap((r) => (r.http?.paths ?? []).map((p) => p.backend.service?.name))
      return services.some(({ metadata, spec }) => {
        const wants = Object.entries(spec?.selector ?? {})
        return names.includes(metadata.name) && wants.length > 0 && pods.some((p) => wants.every(([k, v]) => p.metadata.labels?.[k] === v))
      })
    }
    const hosts = things.map((x) => new Set(secure.filter((i) => leads(i, x.pods)).flatMap((i) => i.spec!.tls!.flatMap((s) => s.hosts ?? [])).filter((h) => !h.includes('*'))))
    const chosen = [...new Set(hosts.flatMap((h) => [...h]))].sort().slice(0, 20)
    const until = new Map(await Promise.all(chosen.map(async (h) => [h, await ends(h)] as const)))
    const signs = things.flatMap((x, n) => [
      ...[...hosts[n]!].flatMap((h) => {
        const at = until.get(h)
        if (!at) return []
        const days = Math.floor((at - now()) / DAY)
        return [sign(x.of, days < 14 ? { ahead: `cert ${h}`, days } : undefined, `cert ${h}`)]
      }),
      ...gone(x, 'cert ', [...hosts[n]!])
    ])
    return { signs, every: [...until.values()].includes(undefined) ? HOUR : 6 * HOUR }
  }

  /** P93. */
  async function disks(cluster: string, ns: string, things: Watched[]): Promise<Got> {
    const nodes = new Set(things.flatMap((x) => x.pods).flatMap((p) => (claimsOf(p).length > 0 && NAME.test(p.spec?.nodeName ?? '') ? [p.spec!.nodeName!] : [])))
    const full = new Map<string, number>()
    for (const node of nodes) {
      if (closed.has(cluster)) break
      const got = await get<Stats>(cluster, '--raw', `/api/v1/nodes/${node}/proxy/stats/summary`)
      if ('barred' in got) {
        if (got.barred) closed.add(cluster)
        continue
      }
      for (const { podRef, volume = [] } of got.is.pods ?? []) {
        if (podRef.namespace !== ns) continue
        for (const { name, availableBytes, capacityBytes } of volume) if (capacityBytes && availableBytes !== undefined) full.set(`${podRef.name} ${name}`, ((capacityBytes - availableBytes) / capacityBytes) * 100)
      }
    }
    const signs = things.flatMap((x) => {
      const claims = new Map<string, number | undefined>()
      for (const p of x.pods) for (const [volume, claim] of claimsOf(p)) claims.set(claim, full.get(`${p.metadata.name} ${volume}`) ?? claims.get(claim))
      return [
        ...[...claims].flatMap(([claim, is]) => {
          if (is === undefined || (is >= 85 && is < 90)) return []
          return [sign(x.of, is >= 90 ? { ahead: `disk ${claim}`, full: Math.floor(is) } : undefined, `disk ${claim}`)]
        }),
        ...gone(x, 'disk ', [...claims.keys()])
      ]
    })
    return { signs, every: 10 * MIN }
  }

  /** What is ahead now of what is watched in a namespace, and what is over. */
  async function look(cluster: string, ns: string, things: Watched[]): Promise<Sign[]> {
    // Something newly watched is not kept waiting for the turn of the rest.
    const all = `${cluster} ${ns} ${things.map((x) => x.of).join()}`
    return [
      ...things.flatMap((x) => memory(cluster, ns, x)),
      ...(things.some((x) => x.of.startsWith('CronJob/')) ? await paced(`late ${all}`, () => late(cluster, ns, things)) : []),
      ...(await paced(`cert ${all}`, () => certs(cluster, ns, things))),
      ...(await paced(`disk ${all}`, () => disks(cluster, ns, things)))
    ]
  }

  return { look }
}
