import type { Pod, PodRollout, PodState, PodThing } from '../../preload/api'
import { nameOf } from '../../preload/pods-i18n'

export interface Service extends PodThing {
  key: string
  name: string
  /** The worst first. */
  pods: Pod[]
  /** The worst of its pods; none without pods. */
  state?: PodState
  deploying?: PodRollout
  watched: boolean
}

/** P104: from the worst to what is over. */
export const STATES: PodState[] = ['down', 'starting', 'leaving', 'well', 'finished']
const rank = (s: PodState | undefined): number => (s ? STATES.indexOf(s) : STATES.length)

/** P78, P106: the pod that opens for a whole service. */
export function leadOf(pods: Pod[]): Pod | undefined {
  const last = [...pods].sort((a, b) => b.born.localeCompare(a.born))
  return last.find((p) => p.state === 'down') ?? last[0]
}

/** P104: what runs in a cluster, by what each pod belongs to. */
export function servicesOf(cluster: string, pods: Pod[], bare: PodThing[], deploying: PodRollout[], isOn: (x: PodThing) => boolean): Service[] {
  const all = new Map<string, Service>()
  const at = (ns: string, of: string): Service => {
    const key = `${ns} ${of}`
    const was = all.get(key)
    if (was) return was
    const made: Service = { key, cluster, ns, of, name: nameOf(of), pods: [], watched: isOn({ cluster, ns, of }) }
    all.set(key, made)
    return made
  }
  for (const p of pods) at(p.ns, p.of).pods.push(p)
  for (const b of bare) at(b.ns, b.of)
  for (const r of deploying) at(r.ns, `Deployment/${r.name}`).deploying = r
  for (const s of all.values()) {
    s.pods.sort((a, b) => rank(a.state) - rank(b.state) || a.name.localeCompare(b.name))
    s.state = s.pods[0]?.state
  }
  return [...all.values()].sort((a, b) => rank(a.state) - rank(b.state) || Number(b.watched) - Number(a.watched) || a.name.localeCompare(b.name) || a.ns.localeCompare(b.ns))
}
