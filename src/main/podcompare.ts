import type { PodCompare, PodsProblem, PodVersions } from '../preload/api'
import { asked } from './kubelogin'
import { imageOf } from './podchange'
import { ask, known, NAME, troubleOf, wrong } from './pods'
import type { Runner, RunResult } from './run'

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

interface Read {
  items: Deployment[]
  /** It only sees the namespace it asked for, or its own. */
  only: boolean
  /** Every namespace seen of its cluster. */
  spaces: string[]
}
function spacesOf(items: Deployment[]): string[] {
  return [...new Set(items.map((d) => d.metadata.namespace))].sort()
}

/** P96: of each of these sides of one cluster, its Deployments, or why they could not be read. */
async function read(cluster: string, spaces: (string | undefined)[], pressed: boolean, run: Runner): Promise<(Read | PodsProblem)[]> {
  const got = await asked<{ all: (Read | PodsProblem)[] }>(cluster, run, pressed, async () => {
    const get = (...where: string[]) => ask(run, cluster, ['get', 'deployments', ...where, '-o', 'json'])
    const items = (r: RunResult) => (JSON.parse(r.stdout) as { items: Deployment[] }).items
    const whole = await get('--all-namespaces')
    if (whole.code === 0) return { all: spaces.map((ns) => ({ items: items(whole).filter((d) => !ns || d.metadata.namespace === ns), only: false, spaces: spacesOf(items(whole)) })) }
    if (troubleOf(whole) !== 'not-allowed') return wrong(whole)
    const each = new Map(await Promise.all([...new Set(spaces)].map(async (ns) => [ns, await get(...(ns ? [`--namespace=${ns}`] : []))] as const)))
    const seen = spacesOf([...each.values()].flatMap((r) => (r.code === 0 ? items(r) : [])))
    return { all: spaces.map((ns) => each.get(ns)!).map((r) => (r.code === 0 ? { items: items(r), only: true, spaces: seen } : wrong(r))) }
  })
  return 'trouble' in got ? spaces.map(() => got) : got.all
}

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
function alike(a: Image, b: Image): boolean {
  return (a.digest && b.digest ? a.digest === b.digest : a.tag !== '' && a.tag === b.tag)
}
function say(these: Image[], those: Image[]): string {
  return these.map((i) => (i.tag && !those.some((o) => o.tag === i.tag && !alike(o, i)) ? i.tag : i.digest || i.tag)).join(', ')
}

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
  // One cluster is asked once, for both.
  const got = from.cluster === to.cluster ? await read(from.cluster, [from.ns, to.ns], pressed, run) : (await Promise.all([from, to].map((s) => read(s.cluster, [s.ns], pressed, run)))).flat()
  const at = got.findIndex((g) => 'trouble' in g)
  if (at >= 0) return { ...(got[at] as PodsProblem), side: at as 0 | 1 }
  const [a, b] = got as [Read, Read]
  const whole = !from.ns && !to.ns
  const group = ({ items }: Read): Map<string, Deployment[]> => {
    const all = new Map<string, Deployment[]>()
    for (const d of items) {
      const key = whole ? `${d.metadata.namespace}/${d.metadata.name}` : d.metadata.name
      all.set(key, [...(all.get(key) ?? []), d])
    }
    return all
  }
  const [ours, theirs] = [group(a), group(b)]
  const rows = [...new Set([...ours.keys(), ...theirs.keys()])].flatMap((key) => (ours.get(key) ?? [undefined]).flatMap((x) => (theirs.get(key) ?? [undefined]).map((y) => rowOf(x, y))))
  const order = ({ name, ns }: PodVersions): string => [name, ns[0] || ns[1], ns[1]].join(' ')
  return { spaces: [a.spaces, b.spaces], only: [a.only, b.only], rows: rows.sort((x, y) => order(x).localeCompare(order(y))) }
}
