import type { IpcMain } from 'electron'
import { stripVTControlCharacters } from 'node:util'
import type { Clusters, Pod, PodAsk, PodDetail, PodEvent, PodList, PodsProblem, PodState, PodsTrouble } from '../preload/api'
import { asked, check, signIn } from './kubelogin'
import type { Runner, RunResult } from './run'

/** P1: every question Atril asks a cluster is in this file, and none of them writes. */
const LIMIT_MS = 20_000
export const NAME = /^[a-z0-9]([a-z0-9.-]{0,251}[a-z0-9])?$/
const STARTING = new Set(['ContainerCreating', 'PodInitializing'])
const SLOW_MS = 5 * 60_000
const RECENT_MS = 10 * 60_000
const LINES = 40
const MOST_TEXT = 20_000
const MOST_EVENTS = 20

interface Ended {
  exitCode?: number
  reason?: string
  finishedAt?: string
}
interface Container {
  name: string
  ready?: boolean
  restartCount?: number
  state?: { waiting?: { reason?: string }; running?: object; terminated?: Ended }
  lastState?: { terminated?: Ended }
}
interface Holder {
  name: string
  resources?: { limits?: { memory?: string } }
}
export interface Item {
  metadata: {
    name: string
    namespace: string
    creationTimestamp: string
    deletionTimestamp?: string
    deletionGracePeriodSeconds?: number
    labels?: Record<string, string>
    ownerReferences?: { kind: string; name: string; controller?: boolean }[]
  }
  spec?: { nodeName?: string; containers?: Holder[]; initContainers?: Holder[]; volumes?: { name: string; persistentVolumeClaim?: { claimName: string } }[] }
  status?: {
    phase?: string
    reason?: string
    conditions?: { type: string; status: string; reason?: string; lastTransitionTime?: string }[]
    initContainerStatuses?: Container[]
    containerStatuses?: Container[]
  }
}

const failed = (e: Ended | undefined): e is Ended => e !== undefined && (e.exitCode ?? 0) !== 0

/** P16: what outlives the pod: Kubernetes gives the one that takes its place another name. */
function ownerOf({ name, labels, ownerReferences }: Item['metadata']): string {
  const owner = ownerReferences?.find((o) => o.controller)
  if (!owner) return `Pod/${name}`
  const hash = `-${labels?.['pod-template-hash']}`
  if (owner.kind === 'ReplicaSet' && owner.name.endsWith(hash)) return `Deployment/${owner.name.slice(0, -hash.length)}`
  const task = owner.kind === 'Job' && /(.+)-\d{8,}$/.exec(owner.name)
  return task ? `CronJob/${task[1]}` : `${owner.kind}/${owner.name}`
}

/** P3, P4, P15: one pod as the screen needs it, and nothing else of what kubectl says. */
export function podOf({ metadata, status = {} }: Item, now: number): Pod {
  const lately = (c: Container): Ended | undefined => {
    const last = c.lastState?.terminated
    return failed(last) && now - Date.parse(last.finishedAt!) < RECENT_MS ? last : undefined
  }
  const stuck = (c: Container): string | undefined => {
    const why = c.state?.waiting?.reason
    return why && !STARTING.has(why) ? why : undefined
  }
  const all = [...(status.initContainerStatuses ?? []).filter((c) => c.state?.terminated?.exitCode !== 0), ...(status.containerStatuses ?? [])]
  const worst =
    all.find(stuck) ?? all.find((c) => failed(c.state?.terminated)) ?? all.find(lately) ?? all.find((c) => !c.ready) ?? all[0]
  const ended = worst && (failed(worst.state?.terminated) ? worst.state.terminated : lately(worst))
  const of = (type: string) => status.conditions?.find((c) => c.type === type)
  const ready = of('Ready')
  const since = ready?.lastTransitionTime ?? metadata.creationTimestamp
  const bad = status.phase === 'Failed' || (worst !== undefined && (stuck(worst) !== undefined || ended !== undefined))
  const well = ready?.status === 'True'
  const state: PodState = metadata.deletionTimestamp
    ? 'leaving'
    : status.phase === 'Succeeded'
      ? 'finished'
      : bad || (!well && now - Date.parse(since) > SLOW_MS)
        ? 'down'
        : well
          ? 'well'
          : 'starting'
  const last = worst?.lastState?.terminated
  // Kubernetes writes down when its time to close ends, not when it was asked to.
  const closing = metadata.deletionTimestamp && new Date(Date.parse(metadata.deletionTimestamp) - (metadata.deletionGracePeriodSeconds ?? 0) * 1000).toISOString().replace('.000', '')
  return {
    ns: metadata.namespace,
    name: metadata.name,
    of: ownerOf(metadata),
    born: metadata.creationTimestamp,
    state,
    reason: status.reason ?? (worst && stuck(worst)) ?? ended?.reason ?? (well ? '' : (of('PodScheduled')?.reason ?? '')),
    restarts: all.reduce((n, c) => n + (c.restartCount ?? 0), 0),
    since: closing ?? ended?.finishedAt ?? (worst && stuck(worst) ? last?.finishedAt : undefined) ?? since,
    container: worst?.name ?? '',
    // Of one that has just ended, `--previous` would give the run before the one that matters.
    before: worst !== undefined && worst.state?.terminated === undefined && failed(last) && (worst.state?.running === undefined || lately(worst) !== undefined)
  }
}

/** P7: kubectl ends with the same code for everything; what it is, is in its words. */
export function troubleOf({ code, stderr }: Pick<RunResult, 'code' | 'stderr'>): PodsTrouble {
  if (code === 127) return 'no-kubectl'
  if (/executable \S+ not found|x509/i.test(stderr)) return 'other'
  if (/unauthorized|must be logged in|reauth|expired|(gcloud auth|aws sso|az|gcloud) login|AADSTS|getting credentials/i.test(stderr)) return 'signed-out'
  if (/forbidden/i.test(stderr)) return 'not-allowed'
  if (code === 124 || /unable to connect|timed? ?out|refused|no such host|deadline exceeded|unreachable/i.test(stderr)) return 'silent'
  return 'other'
}

export function wrong(r: RunResult): PodsProblem {
  return { trouble: troubleOf(r), detail: r.stderr.trim() }
}

export async function clusters(run: Runner): Promise<Clusters> {
  const [all, now] = await Promise.all([
    run('kubectl', ['config', 'get-contexts', '-o', 'name'], { timeoutMs: LIMIT_MS }),
    run('kubectl', ['config', 'current-context'], { timeoutMs: LIMIT_MS })
  ])
  if (all.code !== 0) return wrong(all)
  const names = all.stdout.split('\n').filter(Boolean)
  if (names.length === 0) return { trouble: 'no-cluster', detail: '' }
  const current = now.stdout.trim()
  return { names, current: names.includes(current) ? current : null }
}

/** P2: a name kubectl does not list is not asked about. */
export async function known(cluster: unknown, run: Runner): Promise<string> {
  const c = await clusters(run)
  if ('trouble' in c || !c.names.includes(cluster as string)) throw new Error('unknown cluster') // i18n-ignore
  return cluster as string
}

export function ask(run: Runner, cluster: string, args: string[]): Promise<RunResult> {
  return run('kubectl', [...args, `--context=${cluster}`, '--request-timeout=15s'], { timeoutMs: LIMIT_MS })
}

function read(r: RunResult, now: number): Pod[] {
  return (JSON.parse(r.stdout) as { items: Item[] }).items.map((i) => podOf(i, now))
}

async function itemsOf(cluster: string, ns: string, run: Runner): Promise<Item[] | PodsProblem> {
  const r = await ask(run, cluster, ['get', 'pods', `--namespace=${ns}`, '-o', 'json'])
  return r.code === 0 ? (JSON.parse(r.stdout) as { items: Item[] }).items : wrong(r)
}

/** P18, P90: as the cluster gives them, for who watches them. */
export function itemsIn(cluster: string, ns: string, run: Runner): Promise<Item[] | PodsProblem> {
  return asked(cluster, run, false, () => itemsOf(cluster, ns, run))
}

/** Those of one namespace, for who is already in its turn to ask (P51). */
export async function podsOf(cluster: string, ns: string, run: Runner, now: number): Promise<Pod[] | PodsProblem> {
  const items = await itemsOf(cluster, ns, run)
  return 'trouble' in items ? items : items.map((i) => podOf(i, now))
}

/** P18: those of one namespace, of a cluster already known. */
export function podsIn(cluster: string, ns: string, run: Runner, now: number): Promise<Pod[] | PodsProblem> {
  return asked(cluster, run, false, () => podsOf(cluster, ns, run, now))
}

export async function pods(cluster: unknown, run: Runner, now = Date.now(), pressed = false): Promise<PodList> {
  const of = await known(cluster, run)
  return asked(of, run, pressed, () => every(of, run, now))
}

async function every(of: string, run: Runner, now: number): Promise<PodList> {
  const all = await ask(run, of, ['get', 'pods', '--all-namespaces', '-o', 'json'])
  // P5: whoever may not see them all sees those of their own namespace.
  const only = all.code !== 0 && troubleOf(all) === 'not-allowed'
  const r = only ? await ask(run, of, ['get', 'pods', '-o', 'json']) : all
  if (r.code !== 0) return wrong(r)
  return { pods: read(r, now), only }
}

/** The last characters, whole: half an emoji is not one. */
const lastOf = (text: string): string => [...text].slice(-MOST_TEXT).join('')

/** P6: what the pod said last and what happened to it; one that fails does not take the other. */
export async function podDetail(cluster: unknown, pod: unknown, run: Runner): Promise<PodDetail> {
  const { ns, name, container, before } = (pod ?? {}) as Partial<PodAsk>
  if (![ns, name, container || 'none'].every((x) => typeof x === 'string' && NAME.test(x))) throw new Error('not a pod') // i18n-ignore
  const of = await known(cluster, run)
  const got = await asked(of, run, false, async () => {
    // One first: the other would only fail the same, and open a second browser.
    const events = await ask(run, of, ['get', 'events', `--namespace=${ns}`, `--field-selector=involvedObject.kind=Pod,involvedObject.name=${name}`, '-o', 'json'])
    if (events.code !== 0 && ['signed-out', 'silent'].includes(troubleOf(events))) return wrong(events)
    const log = container
      ? await ask(run, of, ['logs', name!, `--namespace=${ns}`, `--container=${container}`, `--tail=${LINES}`, ...(before === true ? ['--previous'] : [])])
      : null
    return { log, events }
  })
  if ('trouble' in got) return { lines: { why: got.detail }, events: { why: got.detail } }
  const { log, events } = got
  type Event = { type?: string; reason?: string; message?: string; count?: number; lastTimestamp?: string | null; eventTime?: string | null; firstTimestamp?: string | null }
  const eventOf = (e: Event): PodEvent => ({
    at: e.lastTimestamp ?? e.eventTime ?? e.firstTimestamp ?? '',
    bad: e.type === 'Warning',
    text: [e.reason, e.message].filter(Boolean).join(': '),
    times: e.count ?? 1
  })
  return {
    // One that has not begun has said nothing: what holds it is in its events.
    lines: !log || /waiting to start/.test(log.stderr) ? [] : log.code === 0 ? lastOf(stripVTControlCharacters(log.stdout)).trimEnd().split('\n').filter((l) => l !== '') : { why: log.stderr.trim() },
    events:
      events.code === 0
        ? (JSON.parse(events.stdout) as { items: Event[] }).items.map(eventOf).sort((a, b) => a.at.localeCompare(b.at)).slice(-MOST_EVENTS)
        : { why: events.stderr.trim() }
  }
}

export function servePods(ipc: Pick<IpcMain, 'handle'>, run: Runner, browse: (url: string) => Promise<void>): void {
  ipc.handle('atril:pods:clusters', () => clusters(run))
  ipc.handle('atril:pods:list', (_e, cluster: unknown, pressed: unknown) => pods(cluster, run, Date.now(), pressed === true))
  ipc.handle('atril:pods:detail', (_e, cluster: unknown, pod: unknown) => podDetail(cluster, pod, run))
  ipc.handle('atril:pods:check', async (_e, cluster: unknown, pressed: unknown) => {
    const of = await known(cluster, run)
    return check(of, run, pressed === true, async () => {
      const r = await ask(run, of, ['get', 'pods', '-o', 'name'])
      return r.code === 0 ? {} : wrong(r)
    })
  })
  ipc.handle('atril:pods:sign-in', async (_e, cluster: unknown) => signIn(await known(cluster, run), run))
  ipc.handle('atril:pods:install', () => browse('https://kubernetes.io/docs/tasks/tools/'))
}
