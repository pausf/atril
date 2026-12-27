import type { PodCompare, PodsProblem, PodVersions } from '../preload/api'
import { asked } from './kubelogin'
import { imageOf } from './podchange'
import { ask, known, NAME, troubleOf, wrong } from './pods'
import type { Runner } from './run'

interface Container {
  image: string
}
interface Deployment {
  metadata: { name: string; namespace: string }
  spec: { template: { spec: { containers: Container[]; initContainers?: Container[] } } }
}
interface Side {
  cluster: string
  ns: string | undefined
}
type Image = ReturnType<typeof imageOf> & { raw: string }

async function sideOf(side: unknown, run: Runner): Promise<Side> {
  const { cluster, ns } = (side ?? {}) as Record<string, unknown>
  if (ns !== undefined && !(typeof ns === 'string' && NAME.test(ns))) throw new Error('not a namespace') // i18n-ignore
  return { cluster: await known(cluster, run), ns }
}

/** P96: every Deployment of a cluster or, when not let see them all, those of these namespaces. */
const read = (cluster: string, spaces: (string | undefined)[], pressed: boolean, run: Runner) =>
  asked<{ items: Deployment[]; only: boolean }>(cluster, run, pressed, async () => {
    const get = (...where: string[]) => ask(run, cluster, ['get', 'deployments', ...where, '-o', 'json'])
    const all = await get('--all-namespaces')
    const only = all.code !== 0 && troubleOf(all) === 'not-allowed'
    const got = only ? await Promise.all([...new Set(spaces)].map((ns) => get(...(ns ? [`--namespace=${ns}`] : [])))) : [all]
    const bad = got.find((r) => r.code !== 0)
    return bad ? wrong(bad) : { items: got.flatMap((r) => (JSON.parse(r.stdout) as { items: Deployment[] }).items), only }
  })

/** P97: its images by the last part of their name, each version once. */
function imagesOf(of: Deployment | undefined): Map<string, Image[]> {
  const all = new Map<string, Image[]>()
  if (!of) return all
  const { containers, initContainers = [] } = of.spec.template.spec
  for (const { image: raw } of [...containers, ...initContainers]) {
    const i = imageOf(raw)
    const image = { ...i, raw, tag: i.tag || i.digest ? i.tag : 'latest' }
    const beside = all.get(image.name) ?? []
    if (!beside.some((x) => alike(x, image))) all.set(image.name, [...beside, image])
  }
  return all
}
const alike = (a: Image, b: Image): boolean => (a.digest && b.digest ? a.digest === b.digest : a.tag !== '' && a.tag === b.tag)
const say = (these: Image[], those: Image[]): string => these.map((i) => (i.tag && !those.some((o) => o.tag === i.tag && !alike(o, i)) ? i.tag : i.digest || i.tag)).join(', ')

function rowOf(from: Deployment | undefined, to: Deployment | undefined): PodVersions {
  const [ours, theirs] = [imagesOf(from), imagesOf(to)]
  const all = [...new Set([...ours.keys(), ...theirs.keys()])].map((name) => {
    const [a, b] = [ours.get(name) ?? [], theirs.get(name) ?? []]
    return { name, a, b, same: a.length === b.length && a.every((x) => b.some((y) => alike(x, y))) }
  })
  const apart = all.filter((i) => !i.same)
  const [one, ...others] = apart
  const [a, b] = [one?.a[0], one?.b[0]]
  // P98: one version against another of one image, told apart by their tags.
  const single = a && b && others.length === 0 && one!.a.length === 1 && one!.b.length === 1 && a.tag && b.tag && a.tag !== b.tag
  return {
    name: (from ?? to)!.metadata.name,
    ns: [from?.metadata.namespace ?? '', to?.metadata.namespace ?? ''],
    same: apart.length === 0,
    images: (one ? apart : all).map((i) => ({ name: i.name, from: say(i.a, i.b), to: say(i.b, i.a) })),
    ...(single && { ask: [a.raw, b.raw] as [string, string] })
  }
}

/** P96, P97: the versions of two environments, side by side. */
export async function compareSides(one: unknown, other: unknown, pressed: boolean, run: Runner): Promise<PodCompare> {
  const [from, to] = [await sideOf(one, run), await sideOf(other, run)]
  const reading = read(from.cluster, from.cluster === to.cluster ? [from.ns, to.ns] : [from.ns], pressed, run)
  const got = await Promise.all([reading, from.cluster === to.cluster ? reading : read(to.cluster, [to.ns], pressed, run)])
  const at = got.findIndex((g) => 'trouble' in g)
  if (at >= 0) return { ...(got[at] as PodsProblem), side: at as 0 | 1 }
  const [a, b] = got as [{ items: Deployment[]; only: boolean }, { items: Deployment[]; only: boolean }]
  const whole = !from.ns && !to.ns
  const group = ({ items }: typeof a, { ns }: Side): Map<string, Deployment[]> => {
    const all = new Map<string, Deployment[]>()
    for (const d of items) {
      if (ns && d.metadata.namespace !== ns) continue
      const key = whole ? `${d.metadata.namespace}/${d.metadata.name}` : d.metadata.name
      all.set(key, [...(all.get(key) ?? []), d])
    }
    return all
  }
  const [ours, theirs] = [group(a, from), group(b, to)]
  const spaces = ({ items }: typeof a): string[] => [...new Set(items.map((d) => d.metadata.namespace))].sort()
  const rows = [...new Set([...ours.keys(), ...theirs.keys()])].flatMap((key) => (ours.get(key) ?? [undefined]).flatMap((x) => (theirs.get(key) ?? [undefined]).map((y) => rowOf(x, y))))
  const order = ({ name, ns }: PodVersions): string => [name, ns[0] || ns[1], ns[1]].join(' ')
  return { spaces: [spaces(a), spaces(b)], only: [a.only, b.only], rows: rows.sort((x, y) => order(x).localeCompare(order(y))) }
}
