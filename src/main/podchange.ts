import type { IpcMain } from 'electron'
import type { PodBrief, PodChange, PodCommits, PodLeft } from '../preload/api'
import { podState } from '../preload/pods-i18n'
import { hosted } from './forge/branches'
import { gitEnv } from './forge/create'
import { asked } from './kubelogin'
import { t } from './lang'
import { ask, known, NAME, podDetail, podsIn, wrong } from './pods'
import { blank } from './podwhy'
import { readRepos, type Repo } from './repos'
import type { Runner } from './run'

const REVISION = 'deployment.kubernetes.io/revision'
const GIT_MS = 10_000
const MOST = 20
const TEXT = 2000
const EVENTS = 700
const LINE = 300

interface Container {
  name: string
  image: string
}
interface Template {
  metadata?: { labels?: Record<string, string>; annotations?: Record<string, string> }
  spec: { containers: Container[]; initContainers?: Container[] }
}
export interface ReplicaSet {
  metadata: { creationTimestamp: string; annotations?: Record<string, string>; ownerReferences?: { kind: string; name: string; controller?: boolean }[] }
  spec: { template: Template }
}
interface Image {
  name: string
  tag: string
  digest: string
}
interface Pair {
  from: Image
  to: Image
}
type Compared = { at: string; back: boolean; other: boolean; pairs: Pair[]; images: { name: string; from: string; to: string }[] }

export function imageOf(image: string): Image {
  const [named, sum = ''] = image.split('@') as [string, string?]
  // The host may have a port: the tag is after the last part of the path.
  const [name, tag = ''] = named.slice(named.lastIndexOf('/') + 1).split(':') as [string, string?]
  return { name, tag, digest: sum.slice(sum.indexOf(':') + 1).slice(0, 12) }
}

/** The same whatever the order of its keys. */
function canon(v: unknown): string {
  return JSON.stringify(v, (_k, x: unknown) => (x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => (a < b ? -1 : 1))) : x))
}

/** What is left of a template without its images, and without what no person changed. */
function rest({ metadata, spec }: Template): string {
  const labels = { ...metadata?.labels, 'pod-template-hash': '' }
  const annotations = { ...metadata?.annotations, 'kubectl.kubernetes.io/restartedAt': '' }
  const bare = (all: Container[] = []) => all.map((c) => ({ ...c, image: '' }))
  return canon([labels, annotations, { ...spec, containers: bare(spec.containers), initContainers: bare(spec.initContainers) }])
}

/** P52, P54: the two latest versions of a Deployment, side by side; null with only one. */
export function compare(items: ReplicaSet[], deployment: string): Compared | null {
  const revision = (r: ReplicaSet): number => Number(r.metadata.annotations?.[REVISION] ?? 0)
  const [now, was] = items
    .filter((r) => r.metadata.ownerReferences?.some((o) => o.controller && o.kind === 'Deployment' && o.name === deployment))
    .sort((a, b) => revision(b) - revision(a))
  if (!now || !was) return null
  const images = ({ spec }: Template) => new Map([...(spec.initContainers ?? []), ...spec.containers].map((c) => [c.name, c.image]))
  const [to, from] = [images(now.spec.template), images(was.spec.template)]
  // Several containers of one image are one change.
  const changed = new Map([...new Set([...to.keys(), ...from.keys()])].filter((c) => to.get(c) !== from.get(c)).map((c) => [`${from.get(c)} ${to.get(c)}`, { from: from.get(c), to: to.get(c) }]))
  const all = [...changed.values()].map((c) => ({ from: imageOf(c.from ?? ''), to: imageOf(c.to ?? ''), both: c.from !== undefined && c.to !== undefined }))
  return {
    at: now.metadata.creationTimestamp,
    back: now.metadata.creationTimestamp < was.metadata.creationTimestamp,
    other: rest(now.spec.template) !== rest(was.spec.template),
    pairs: all.filter((p) => p.both),
    images: all.map(({ from, to }) => {
      const say = (i: Image): string => (i.tag && from.tag !== to.tag ? i.tag : i.digest || i.tag)
      return { name: to.name || from.name, from: say(from), to: say(to) }
    })
  }
}

/** P55: the commit that a tag ends in, if it does. */
function commitIn(tag: string): string | undefined {
  const hex = /(?:^|[-._])([0-9a-f]{7,40})$/.exec(tag)?.[1]
  return hex && /\d/.test(hex) && /[a-f]/.test(hex) ? hex : undefined
}

export function createPodChange({ run, gitlab }: { run: Runner; /** The address of the person's GitLab, if they have one. */ gitlab: () => Promise<string | undefined> }) {
  const git = (path: string, ...args: string[]) => run('git', ['-C', path, ...args], { timeoutMs: GIT_MS, env: gitEnv() })

  /** `host/group/name` of the project's origin; empty with none. */
  async function origin(path: string): Promise<string> {
    const r = await git(path, 'remote', 'get-url', 'origin')
    return hosted(r.stdout.trim(), run)
  }

  async function commitOf(path: string, named: boolean, { tag }: Image): Promise<string> {
    const hex = commitIn(tag)
    for (const ref of hex ? [hex] : named ? [tag, `v${tag}`, tag.replace(/^v/, '')].map((x) => `refs/tags/${x}`) : []) {
      const r = await git(path, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`)
      if (r.code === 0) return r.stdout.trim()
    }
    return ''
  }

  /** P56: the address of the MR that a commit's message names. */
  async function mrOf(place: string): Promise<(message: string) => string | undefined> {
    const [host, path] = [place.slice(0, place.indexOf('/')), place.slice(place.indexOf('/'))]
    if (host === 'github.com')
      return (m) => {
        const first = m.split('\n')[0]!
        const n = /^Merge pull request #(\d+)/.exec(first) ?? /\(#(\d+)\)$/.exec(first)
        return n ? `https://github.com${path}/pull/${n[1]}` : undefined
      }
    const own = (await gitlab()) ?? 'https://gitlab.com'
    const site = ['https://gitlab.com', own].find((s) => new URL(s).hostname === host)
    return (m) => {
      const n = site && /^See merge request \S*!(\d+)$/m.exec(m)?.[1]
      return n ? `${site}${path}/-/merge_requests/${n}` : undefined
    }
  }

  /** P55: the one project that has both, and what there is from one commit to another in it (P57). */
  async function placeOf({ from, to }: Pair) {
    // What the image says never reaches git as anything but the end of a ref.
    if (![from, to].every((i) => /^\w[\w.-]{0,127}$/.test(i.tag))) return undefined
    const look = async ({ id, path }: Repo) => {
      const place = await origin(path)
      const named = [id, place.slice(place.lastIndexOf('/') + 1)].includes(to.name)
      return { id, path, place, was: await commitOf(path, named, from), now: await commitOf(path, named, to) }
    }
    const [one, ...others] = (await Promise.all((await readRepos()).map(look))).filter((p) => p.was && p.now)
    if (!one || others.length > 0) return undefined
    const address = await mrOf(one.place)
    const since = async (was: string, now: string): Promise<Omit<PodCommits, 'project'> | undefined> => {
      const log = await git(one.path, 'log', '--first-parent', '--no-show-signature', `--max-count=${MOST + 1}`, '--format=%B%x00', `${was}..${now}`)
      if (log.code !== 0) return undefined
      const all = log.stdout.split('\0').map((m) => m.trim()).filter(Boolean)
      const commits = all.slice(0, MOST).map((m) => {
        const [first, ...body] = m.split('\n')
        const url = address(m)
        return { title: (/^Merge (pull request|branch) /.test(first!) && body.find(Boolean)) || first!, ...(url && { url }) }
      })
      return { commits, more: all.length > MOST }
    }
    return { project: one.id, was: one.was, now: one.now, since }
  }

  async function between(pair: Pair): Promise<PodCommits | 'nowhere'> {
    const place = await placeOf(pair)
    const got = await place?.since(place.was, place.now)
    return got ? { project: place!.project, ...got } : 'nowhere'
  }

  /** P98: what only the first has, and what only the second. */
  async function left(from: unknown, to: unknown): Promise<PodLeft | 'nowhere'> {
    const place = await placeOf({ from: imageOf(String(from)), to: imageOf(String(to)) })
    const [ahead, behind] = place ? await Promise.all([place.since(place.now, place.was), place.since(place.was, place.now)]) : []
    return ahead && behind ? { project: place!.project, ahead, behind } : 'nowhere'
  }

  async function change(cluster: unknown, ns: unknown, of: unknown, pressed?: unknown): Promise<PodChange> {
    const [kind, name, more] = String(of).split('/')
    if (![ns, name].every((x) => typeof x === 'string' && NAME.test(x)) || more !== undefined) throw new Error('not a pod') // i18n-ignore
    const to = await known(cluster, run)
    if (kind !== 'Deployment') return null
    const r = await asked(to, run, pressed === true, async () => {
      const got = await ask(run, to, ['get', 'replicasets', `--namespace=${String(ns)}`, '-o', 'json'])
      return got.code === 0 ? got : wrong(got)
    })
    if ('trouble' in r) return { why: r.detail || r.trouble }
    const c = compare((JSON.parse(r.stdout) as { items: ReplicaSet[] }).items, name!)
    if (!c) return { alone: true }
    const { pairs, ...said } = c
    return { ...said, ...(!c.back && pairs.length === 1 && { found: await between(pairs[0]!) }) }
  }

  /** P60: what fell, for somebody who has not seen it. */
  async function brief(cluster: unknown, ns: unknown, name: unknown, said: unknown): Promise<PodBrief> {
    if (![ns, name].every((x) => typeof x === 'string' && NAME.test(x))) throw new Error('not a pod') // i18n-ignore
    const of = await known(cluster, run)
    const pods = await podsIn(of, String(ns), run, Date.now())
    const pod = 'trouble' in pods ? undefined : pods.find((p) => p.name === name)
    if (!pod) throw new Error(t('The pod could not be read.'))
    const [{ lines, events }, got] = await Promise.all([podDetail(of, pod, run), change(of, ns, pod.of)])
    const what = (got ?? {}) as Partial<Extract<PodChange, { at: string }>>
    const head = [
      `${pod.name}: ${podState(t, pod)}`,
      `${of} · ${pod.ns} · ${pod.since}`,
      ...(what.images ?? []).map((i) => `${i.name}: ${i.from || '—'} → ${i.to || '—'}`),
      ...(typeof said === 'string' && said ? [blank(said)] : [])
    ]
    const tail = (all: string[], room: number): string[] => {
      const kept: string[] = []
      for (const l of all.toReversed()) {
        if ((room -= l.length + 1) < 0) break
        kept.unshift(l)
      }
      return kept
    }
    const part = (title: string, all: string[], room: number): string => {
      const kept = tail(all, room - title.length - 2)
      return kept.length > 0 ? `\n\n${title}\n${kept.join('\n')}` : ''
    }
    const clean = (all: string[]): string[] => blank(all.join('\n')).split('\n').filter(Boolean).map((l) => (l.length > LINE ? `${l.slice(0, LINE)}…` : l))
    let text = head.join('\n').slice(0, TEXT - EVENTS)
    if (!('why' in events)) text += part(t('What happened'), clean(events.map((e) => e.text)), EVENTS)
    if (!('why' in lines)) text += part(t('Its last lines'), clean(lines), TEXT - text.length)
    return { text, ...(what.found && what.found !== 'nowhere' && { project: what.found.project }) }
  }
  return { change, brief, left }
}

export function servePodChange(ipc: Pick<IpcMain, 'handle'>, run: Runner, gitlab: () => Promise<string | undefined>): void {
  const { change, brief, left } = createPodChange({ run, gitlab })
  ipc.handle('atril:pods:left', (_e, from: unknown, to: unknown) => left(from, to))
  ipc.handle('atril:pods:change', (_e, cluster: unknown, ns: unknown, of: unknown, pressed: unknown) => change(cluster, ns, of, pressed))
  ipc.handle('atril:pods:brief', (_e, cluster: unknown, ns: unknown, name: unknown, said: unknown) => brief(cluster, ns, name, said))
}
