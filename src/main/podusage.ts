import type { PodMeasure, PodUsage } from '../preload/api'
import { asked } from './kubelogin'
import { ask as askKube, known, NAME, troubleOf, wrong } from './pods'
import type { Runner, RunResult } from './run'

const KEPT_MS = 3 * 3_600_000
const MUTE_MS = 10 * 60_000

type Quantities = { cpu?: string; memory?: string } | undefined
interface Measured {
  metadata: { name: string }
  timestamp: string
  containers: { name: string; usage?: Quantities }[]
}
interface Limited {
  name: string
  resources?: { limits?: Quantities }
}
type Wrong = NonNullable<PodUsage['wrong']>

const STEPS: Record<string, number> = { n: 1e-9, u: 1e-6, m: 1e-3, '': 1, k: 1e3, K: 1e3, M: 1e6, G: 1e9, T: 1e12, Ki: 2 ** 10, Mi: 2 ** 20, Gi: 2 ** 30, Ti: 2 ** 40 }

/** P63: a quantity as Kubernetes writes it; undefined when it is not one. */
export function amount(text: string | undefined): number | undefined {
  const [, digits, suffix, power] = /^(\d+\.?\d*|\.\d+)(?:([numkKMGT]|[KMGT]i)|[eE]([+-]?\d+))?$/.exec(text ?? '') ?? []
  return digits === undefined ? undefined : Number(`${digits}e${power ?? 0}`) * STEPS[suffix ?? '']!
}
function whole(text: string | undefined, by: number): number | undefined {
  const n = amount(text)
  return n === undefined ? undefined : Math.round(n * by)
}
/** In thousandths. */
function cores(text: string | undefined): number | undefined {
  return whole(text, 1000)
}
function bytes(text: string | undefined): number | undefined {
  return whole(text, 1)
}

/** P67: why a cluster gave no measures. */
function wrongOf(r: RunResult): Wrong {
  if (/doesn't have a resource type|metrics api not available|could not find the requested resource/i.test(r.stderr)) return { why: 'none', detail: '' }
  return { why: troubleOf(r) === 'not-allowed' ? 'not-allowed' : 'other', detail: r.stderr.trim() }
}

/** P63–P67: what the pods use. A cluster only says it of now, so what was seen is kept here. */
export function createPodUsage({ run, now = Date.now }: { run: Runner; now?: () => number }) {
  /** By cluster, namespace and pod, then by container. */
  const seen = new Map<string, Map<string, PodMeasure[]>>()
  /** The last limits read of each of those pods. */
  const limits = new Map<string, Map<string, Quantities>>()
  /** When each cluster said that it has no Metrics API. */
  const mute = new Map<string, number>()
  const key = (cluster: string, ns: string, pod: string): string => `${cluster} ${ns} ${pod}`

  function forget(): void {
    const old = now() - KEPT_MS
    for (const [pod, containers] of seen) {
      for (const [name, all] of containers) {
        const left = all.filter(([at]) => at >= old)
        if (left.length > 0) containers.set(name, left)
        else containers.delete(name)
      }
      if (containers.size > 0) continue
      seen.delete(pod)
      limits.delete(pod)
    }
  }

  function keep(cluster: string, ns: string, { metadata, timestamp, containers }: Measured): void {
    const at = Date.parse(timestamp)
    const pod = key(cluster, ns, metadata.name)
    const mine = seen.get(pod) ?? new Map<string, PodMeasure[]>()
    for (const { name, usage } of containers) {
      const [cpu, memory] = [cores(usage?.cpu), bytes(usage?.memory)]
      const all = mine.get(name) ?? []
      // Asked more often than it measures, the same one comes back.
      if (cpu !== undefined && memory !== undefined && at > (all.at(-1)?.[0] ?? 0)) mine.set(name, [...all, [at, cpu, memory]])
    }
    if (mine.size > 0) seen.set(pod, mine)
  }

  /** P65: keeps the measures of those pods; why not, when it cannot. */
  async function measure(cluster: string, ns: string, pods: ReadonlySet<string>): Promise<Wrong | undefined> {
    forget()
    if (now() - (mute.get(cluster) ?? -Infinity) < MUTE_MS) return { why: 'none', detail: '' }
    const got = await asked<{ items: Measured[] } | { wrong: Wrong }>(cluster, run, false, async () => {
      const r = await askKube(run, cluster, ['get', 'pods.metrics.k8s.io', `--namespace=${ns}`, '-o', 'json'])
      if (r.code === 0) return { items: (JSON.parse(r.stdout) as { items: Measured[] }).items }
      const trouble = troubleOf(r)
      // The rest is no failure of the cluster: its pods are still there to be read.
      return trouble === 'signed-out' || trouble === 'silent' ? { trouble, detail: r.stderr.trim() } : { wrong: wrongOf(r) }
    })
    if ('trouble' in got) return { why: 'other', detail: got.detail }
    if ('wrong' in got) {
      if (got.wrong.why === 'none') mute.set(cluster, now())
      return got.wrong
    }
    for (const m of got.items) if (pods.has(m.metadata.name)) keep(cluster, ns, m)
    return undefined
  }

  /** Reads the limits that the pod has now, sidecars among them; why not, when it cannot. */
  async function readLimits(cluster: string, ns: string, pod: string): Promise<Wrong | undefined> {
    const got = await asked(cluster, run, false, async () => {
      const r = await askKube(run, cluster, ['get', 'pods', `--namespace=${ns}`, `--field-selector=metadata.name=${pod}`, '-o', 'json'])
      return r.code === 0 ? { items: (JSON.parse(r.stdout) as { items: { spec?: { containers?: Limited[]; initContainers?: Limited[] } }[] }).items } : wrong(r)
    })
    if ('trouble' in got) return { why: 'other', detail: got.detail }
    // Gone, it keeps the ones it had.
    for (const { spec } of got.items) limits.set(key(cluster, ns, pod), new Map([...(spec?.initContainers ?? []), ...(spec?.containers ?? [])].map((c) => [c.name, c.resources?.limits])))
    return undefined
  }

  /** P66. */
  async function ask(cluster: unknown, ns: unknown, pod: unknown): Promise<PodUsage> {
    if (![ns, pod].every((x) => typeof x === 'string' && NAME.test(x))) throw new Error('not a pod') // i18n-ignore
    const of = await known(cluster, run)
    const unmeasured = await measure(of, String(ns), new Set([String(pod)]))
    const id = key(of, String(ns), String(pod))
    const unread = seen.has(id) ? await readLimits(of, String(ns), String(pod)) : undefined
    const wrong = unmeasured ?? unread
    const containers = [...(seen.get(id) ?? [])].map(([name, measures]) => {
      const limit = limits.get(id)?.get(name)
      const [cpu, memory] = [cores(limit?.cpu), bytes(limit?.memory)]
      return { name, ...(cpu && { cpu }), ...(memory && { memory }), measures }
    })
    return { containers, ...(wrong && { wrong }) }
  }

  return { measure, ask, seen: (cluster: string, ns: string, pod: string): ReadonlyMap<string, PodMeasure[]> => seen.get(key(cluster, ns, pod)) ?? new Map() }
}
