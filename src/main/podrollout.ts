import type { PodRollout } from '../preload/api'
import { asked } from './kubelogin'
import { ask, known, troubleOf, wrong } from './pods'
import type { Runner } from './run'

const DONE_MS = 5 * 60_000

interface Item {
  metadata: { name: string; namespace: string }
  spec?: { replicas?: number }
  /** What is 0 is left out. */
  status?: {
    replicas?: number
    updatedReplicas?: number
    unavailableReplicas?: number
    conditions?: { type: string; status: string; reason?: string; lastUpdateTime?: string; lastTransitionTime?: string }[]
  }
}

/** P74, P75: how a Deployment goes, and nothing else of it; undefined when there is nothing to follow. */
export function rolloutOf({ metadata, spec, status = {} }: Item, now: number): PodRollout | undefined {
  const { replicas = 0, updatedReplicas: updated = 0, unavailableReplicas: silent = 0 } = status
  const total = spec?.replicas ?? 1
  const says = status.conditions?.find((c) => c.type === 'Progressing')
  // Its last progress: the last transition does not move between going and done.
  const since = says?.lastUpdateTime ?? says?.lastTransitionTime ?? ''
  const done = says?.reason === 'NewReplicaSetAvailable'
  if (done ? now - Date.parse(since) >= DONE_MS : !says && updated >= total && replicas <= updated) return undefined
  const state = says?.status === 'False' ? 'stuck' : says?.reason === 'DeploymentPaused' ? 'paused' : done ? 'done' : 'going'
  return { ns: metadata.namespace, name: metadata.name, state, total, updated, silent, since }
}

/** P75, P76: of one namespace, or of all those that can be seen; undefined when they could not be read. */
export async function rolloutsIn(cluster: string, ns: string | null, run: Runner, now: number): Promise<PodRollout[] | undefined> {
  const got = await asked<{ items?: Item[] }>(cluster, run, false, async () => {
    const get = (...where: string[]) => ask(run, cluster, ['get', 'deployments', ...where, '-o', 'json'])
    const all = await get(ns === null ? '--all-namespaces' : `--namespace=${ns}`)
    const r = ns === null && all.code !== 0 && troubleOf(all) === 'not-allowed' ? await get() : all
    if (r.code === 0) return JSON.parse(r.stdout) as { items: Item[] }
    const problem = wrong(r)
    // The rest is no failure of the cluster: its pods are still there to be read.
    return problem.trouble === 'signed-out' || problem.trouble === 'silent' ? problem : {}
  })
  if ('trouble' in got) return undefined
  return got.items?.flatMap((i) => rolloutOf(i, now) ?? [])
}

export async function rollouts(cluster: unknown, run: Runner, now = Date.now()): Promise<PodRollout[]> {
  return (await rolloutsIn(await known(cluster, run), null, run, now)) ?? []
}
