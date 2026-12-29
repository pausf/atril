import { expect, it, vi } from 'vitest'
import type { PodMeasure } from '../preload/api'
import { createPodAhead, memoryLeft, type Watched } from './podahead'
import type { Item } from './pods'
import type { Runner, RunResult } from './run'

const NOW = Date.parse('2026-12-27T12:00:00Z')
const MIN = 60_000
const HOUR = 60 * MIN
const iso = (at: number): string => new Date(at).toISOString()
const ok = (o: unknown): RunResult => ({ code: 0, stdout: JSON.stringify(o), stderr: '' })
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })

/** A cluster that answers by what is asked; `s.asked` is what it heard. */
function boot() {
  const s = {
    now: NOW,
    asked: [] as string[],
    answers: {} as Record<string, unknown[] | object | RunResult>,
    seen: new Map<string, PodMeasure[]>(),
    ends: {} as Record<string, number | undefined>,
    hosts: [] as string[],
    exec: undefined as object | undefined
  }
  const run = vi.fn<Runner>(async (_cmd, args) => {
    if (args[0] === 'config') return ok({ users: [{ user: { exec: s.exec } }] })
    const what = args[1] === '--raw' ? args[2]! : args[1]!
    s.asked.push(what)
    const got = s.answers[what] ?? []
    return Array.isArray(got) ? ok({ items: got }) : 'code' in got ? (got as RunResult) : ok(got)
  })
  const { look } = createPodAhead({ run, now: () => s.now, seen: (_c, _n, pod) => new Map([['app', s.seen.get(pod) ?? []]]), ends: async (h) => (s.hosts.push(h), s.ends[h]) })
  return { s, look: (...things: Watched[]) => look('shop', 'pay', things) }
}
const pod = (name: string, over: { spec?: Item['spec']; labels?: Record<string, string> } = {}): Item => ({ metadata: { name, namespace: 'pay', creationTimestamp: iso(0), ...(over.labels && { labels: over.labels }) }, ...(over.spec && { spec: over.spec }) })
const thing = (of: string, pods: Item[] = [], told: string[] = []): Watched => ({ of, pods, told })

/** One measure every 2 minutes since `from` minutes ago, by how long ago each is. */
const line = (from: number, of: (ago: number) => number, to = 0): PodMeasure[] => Array.from({ length: (from - to) / 2 + 1 }, (_, i) => from - 2 * i).map((ago) => [NOW - ago * MIN, 0, of(ago)])

it('memory that will not last', async () => {
  const left = (all: PodMeasure[]) => memoryLeft(all, 1000, NOW)
  // Two each minute, and 200 to go.
  expect(left(line(60, (ago) => 800 - 2 * ago))).toBe(100)
  expect(left(line(30, (ago) => 800 - 2 * ago))).toBe(100)
  // Only its last hour counts.
  expect(left([[NOW - 61 * MIN, 0, 9000], ...line(60, (ago) => 800 - 2 * ago)])).toBe(100)
  // Too few, or none lately.
  expect([left([]), left(line(28, (ago) => 800 - 2 * ago)), left(line(60, (ago) => 800 - 2 * ago, 6))]).toEqual([undefined, undefined, undefined])
  expect(left(line(60, (ago) => 800 - 2 * ago, 4))).toBe(104)
  // It goes slowly, is still far, is level, goes down, or went up and came back.
  expect([left(line(60, (ago) => 800 - ago)), left(line(60, (ago) => 599 - 9 * ago)), left(line(60, () => 950)), left(line(60, (ago) => 800 + ago)), left(line(60, (ago) => (ago > 20 && ago <= 40 ? 900 : 800 - ago)))]).toEqual([false, false, false, false, false])
  expect(left(line(60, (ago) => 600 - 9 * ago))).toBe(44)
  // Exactly two hours is not less; already there is as soon as can be said.
  expect(left(line(60, (ago) => 760 - 2 * ago))).toBe(false)
  expect(left(line(60, (ago) => 1000 - 2 * ago))).toBe(1)
  // With a third of it unseen, the Mac asleep, it is not known.
  expect(left([...line(60, (ago) => 800 - 2 * ago).slice(0, 5), ...line(4, (ago) => 800 - 2 * ago)])).toBeUndefined()
  expect(left([...line(60, (ago) => 800 - 2 * ago).slice(0, 14), ...line(0, () => 800)])).toBeUndefined()
  // It warmed up and is level now, or only jumped: the slower of its two paces counts.
  expect(left(line(60, (ago) => (ago > 40 ? 1200 - 10 * ago - 100 : 702 - ago / 20)))).toBe(false)
  expect(left(line(60, (ago) => 800 - 2 * ago - (ago > 30 ? 5 * (ago - 30) : 0)))).toBe(100)
  // The averages go up and the line goes down.
  expect(left(line(60, (ago) => [720, 720, 710][Math.min(2, Math.floor(ago / 20))]! + 10 * (ago % 20)))).toBe(false)
  // Just an hour ago is still of the hour, and just 5 minutes ago is still lately.
  expect(left([[NOW - 60 * MIN, 0, 9000], ...line(58, (ago) => 800 - 2 * ago)])).toBe(false)
  expect(left(line(61, (ago) => 800 - 2 * ago, 5))).toBe(105)
  // Just half an hour before the last one is of its late pace.
  expect(left(line(60, (ago) => (ago === 30 ? 760 : ago < 30 ? 800 - 2 * ago : 500 - 4 * (ago - 30))))).toBe(112)
  // Each third has to be above the one before: not level with it, nor below.
  const thirds = (a: number, b: number, c: (ago: number) => number) => left(line(60, (ago) => (ago > 40 ? a : ago > 20 ? b : c(ago))))
  expect([thirds(700, 700, (ago) => 900 - 10 * ago), thirds(700, 800, (ago) => 850 - 5 * ago), thirds(800, 700, (ago) => 900 - 5 * ago), thirds(700, 900, (ago) => 850 - 5 * ago)]).toEqual([false, false, false, false])
  // Above, and lately going down or level, though already at the limit.
  expect(left(line(60, (ago) => (ago > 40 ? 600 : ago > 30 ? 500 : ago > 20 ? 900 : 790 + ago)))).toBe(false)
  expect(memoryLeft(line(60, (ago) => (ago > 40 ? 800 : ago > 30 ? 900 : 1000)), 990, NOW)).toBe(false)

  const { s, look } = boot()
  const holds = (memory?: string) => ({ spec: { containers: [{ name: 'app', resources: { limits: { ...(memory && { memory }) } } }] } })
  const mine = (...pods: Item[]) => look(thing('Deployment/api', pods))
  const up = (n = 2) => line(60, (ago) => 800 - n * ago).map(([at, c, m]) => [at + s.now - NOW, c, m] as PodMeasure)
  s.seen.set('a', up())
  s.seen.set('b', up(4))
  // The one that is nearest; without a limit there is nothing to get to.
  expect(await mine(pod('a', holds('1k')), pod('b', holds('1k')))).toEqual([{ of: 'Deployment/api', id: 'memory', news: { ahead: 'memory', minutes: 50 } }])
  expect(await mine(pod('b', holds()), pod('a', { spec: { initContainers: holds('1k').spec.containers } }))).toEqual([expect.objectContaining({ news: { ahead: 'memory', minutes: 100 } })])
  expect(await mine(pod('b', holds()), pod('b'))).toEqual([])
  // Nor for a container that says nothing of what it may use.
  expect(await mine(pod('b', { spec: { containers: [{ name: 'app' }] } }), pod('b', { spec: { containers: [{ name: 'app', resources: {} }] } }))).toEqual([])
  // Over when it has been out of it for 15 minutes in a row; unknown is not out of it.
  const flat = () => s.seen.set('a', line(60, () => 800).map(([at, c, m]) => [at + s.now - NOW, c, m]))
  flat()
  expect(await mine(pod('a', holds('1k')))).toEqual([])
  s.now += 14 * MIN
  s.seen.set('a', up())
  expect(await mine(pod('a', holds('1k')))).toHaveLength(1)
  flat()
  expect(await mine(pod('a', holds('1k')))).toEqual([])
  s.now += 15 * MIN - 1
  flat()
  expect(await mine(pod('a', holds('1k')))).toEqual([])
  s.now += 1
  expect(await mine(pod('a', holds('1k')))).toEqual([{ of: 'Deployment/api', id: 'memory' }])
  // What was not seen in between is not calm.
  expect(await mine(pod('new', holds('1k')))).toEqual([])
  s.now += 5 * HOUR
  flat()
  expect(await mine(pod('a', holds('1k')))).toEqual([])
  // Each one is calm since its own time.
  s.now += 15 * MIN
  flat()
  s.seen.set('b', s.seen.get('a')!)
  expect(await look(thing('Deployment/api', [pod('a', holds('1k'))]), thing('Deployment/web', [pod('b', holds('1k'))]))).toEqual([{ of: 'Deployment/api', id: 'memory' }])
})

it('a task that did not run', async () => {
  const { s, look } = boot()
  const job = (spec: object = {}, status?: object, born = NOW - 30 * 24 * HOUR) => ({ metadata: { name: 'night', creationTimestamp: iso(born) }, spec: { schedule: '0 3 * * *', ...spec }, ...(status && { status }) })
  const night = async (...jobs: unknown[]) => {
    s.answers['cronjobs'] = jobs
    s.now += 5 * MIN
    return look(thing('CronJob/night'))
  }
  const late = (due: string) => [{ of: 'CronJob/night', id: 'late', news: { ahead: 'late', due } }]
  const well = [{ of: 'CronJob/night', id: 'late' }]
  const today = '2026-12-27T03:00:00.000Z'
  expect(await night(job({}, { lastScheduleTime: '2026-12-25T03:00:00Z' }))).toEqual(late(today))
  expect(await night(job({}, { lastScheduleTime: today }))).toEqual(well)
  // Never started, since it exists; in its zone.
  expect(await night(job())).toEqual(late(today))
  expect(await night(job({}, undefined, Date.parse('2026-12-27T03:00:01Z')))).toEqual(well)
  expect(await night(job({ timeZone: 'Europe/Madrid' }))).toEqual(late('2026-12-27T02:00:00.000Z'))
  // Ten minutes of grace: it is 12:30 now, and then 12:35.
  expect(await night(job({ schedule: '26 12 * * *' }, { lastScheduleTime: '2026-12-26T12:26:00Z' }))).toEqual(well)
  expect(await night(job({ schedule: '26 12 * * *' }, { lastScheduleTime: '2026-12-26T12:26:00Z' }))).toEqual(well)
  expect(await night(job({ schedule: '26 12 * * *' }, { lastScheduleTime: '2026-12-26T12:26:00Z' }))).toEqual(late('2026-12-27T12:26:00.000Z'))
  // One that is running lets no other.
  expect(await night(job({ concurrencyPolicy: 'Forbid' }, { active: [{}] }))).toEqual(well)
  expect(await night(job({ concurrencyPolicy: 'Forbid' }, { active: [] }))).toEqual(late(today))
  expect(await night(job({ concurrencyPolicy: 'Forbid' }))).toEqual(late(today))
  expect(await night(job({ concurrencyPolicy: 'Allow' }, { active: [{}] }))).toEqual(late(today))
  // Not understood, of another name, or not read: nothing is known.
  expect(await night(job({ schedule: '@every 5m' }))).toEqual([])
  expect(await night({ ...job(), metadata: { name: 'other', creationTimestamp: iso(0) } })).toEqual([])
  // Suspended, and what was due meanwhile does not count after.
  expect(await night(job({ suspend: true }))).toEqual(well)
  expect(await night(job())).toEqual(well)
  // Asked every 5 minutes at most, and only for tasks; what could not be read, after 10.
  s.asked = []
  s.now += 5 * MIN - 1
  await look(thing('CronJob/night'))
  await look(thing('Deployment/api'))
  expect(s.asked.filter((a) => a === 'cronjobs')).toEqual([])
  s.now += 1
  s.answers['cronjobs'] = no('forbidden')
  await look(thing('CronJob/night'))
  s.now += 10 * MIN - 1
  await look(thing('CronJob/night'))
  expect(s.asked.filter((a) => a === 'cronjobs')).toHaveLength(1)
  s.now += 1
  await look(thing('CronJob/night'))
  expect(s.asked.filter((a) => a === 'cronjobs')).toHaveLength(2)
})

it('each task by itself, among other things', async () => {
  const { s, look } = boot()
  const job = (name: string, spec: object = {}) => ({ metadata: { name, creationTimestamp: iso(NOW - 30 * 24 * HOUR) }, spec: { schedule: '0 3 * * *', ...spec } })
  s.answers['cronjobs'] = [job('night', { suspend: true }), job('day')]
  const day = { of: 'CronJob/day', id: 'late', news: { ahead: 'late', due: '2026-12-27T03:00:00.000Z' } }
  expect(await look(thing('Deployment/api'), thing('CronJob/night'))).toEqual([{ of: 'CronJob/night', id: 'late' }])
  // One newly watched is not kept waiting, and what another one was suspended does not count for it.
  expect(await look(thing('CronJob/night'), thing('CronJob/day'))).toEqual([{ of: 'CronJob/night', id: 'late' }, day])
})

it('a session that has ended is not a machine that may not be asked', async () => {
  const { s, look } = boot()
  const db = thing('StatefulSet/db', [disk('db-0', 'n1', 'data')])
  s.answers[at('n1')] = no('Unauthorized')
  expect(await look(db)).toEqual([])
  s.now += 10 * MIN
  s.answers[at('n1')] = { pods: [stats('db-0', { data: 950 })] }
  expect(await look(db)).toEqual([expect.objectContaining({ id: 'disk data' })])
})

it('after a sign in that may open the browser has failed, nothing more is asked', async () => {
  const { s, look } = boot()
  s.exec = { command: 'sign-me-in' }
  s.answers['cronjobs'] = no('Unauthorized')
  const things = [thing('CronJob/night'), thing('StatefulSet/db', [disk('db-0', 'n1', 'data')])]
  expect(await look(...things)).toEqual([])
  s.now += 10 * MIN
  expect(await look(...things)).toEqual([])
  expect(s.asked).toEqual(['cronjobs'])
})

const DAY = 24 * HOUR
const ingress = (service: string | undefined, ...hosts: string[]) => ({ spec: { tls: [{ hosts }, {}], rules: [{}, { http: { paths: [{ backend: service ? { service: { name: service } } : {} }] } }] } })
const service = (name: string, selector?: Record<string, string>) => ({ metadata: { name }, spec: { ...(selector && { selector }) } })

it('a certificate that ends', async () => {
  const { s, look } = boot()
  const api = pod('api-1', { labels: { app: 'api', tier: 'web' } })
  const web = pod('web-1', { labels: { app: 'web' } })
  const certs = async (...things: Watched[]) => ((s.now += 6 * HOUR), (await look(...things)).filter((x) => x.id.startsWith('cert')))
  s.answers['services'] = [service('api', { app: 'api', tier: 'web' }), service('web', { app: 'web' }), service('bare'), service('half', { app: 'api', tier: 'x' }), { metadata: { name: 'headless' } }]
  s.answers['ingresses'] = [ingress('api', 'a.example.com', '*.example.com'), ingress('web', 'w.example.com', 'dead.example.com'), ingress('bare', 'bare.example.com'), ingress('half', 'half.example.com'), ingress(undefined, 'none.example.com'), { spec: { rules: [] } }, {}]
  const T = NOW + 6 * HOUR
  s.ends = { 'a.example.com': T + 14 * DAY - 1, 'w.example.com': T + 14 * DAY }
  const both = [thing('Deployment/api', [pod('api-0'), api], ['cert old.example.com', 'late']), thing('Deployment/web', [web], ['cert dead.example.com'])]
  expect(await certs(...both)).toEqual([
    { of: 'Deployment/api', id: 'cert a.example.com', news: { ahead: 'cert a.example.com', days: 13 } },
    { of: 'Deployment/api', id: 'cert old.example.com' },
    { of: 'Deployment/web', id: 'cert w.example.com' }
  ])
  // Each host once, and none that leads nowhere.
  expect(s.hosts).toEqual(['a.example.com', 'dead.example.com', 'w.example.com'])
  s.ends['a.example.com'] = NOW
  expect((await certs(thing('Deployment/api', [api])))[0]!.news).toEqual({ ahead: 'cert a.example.com', days: -1 })
  // One that did not answer is asked again in an hour, not in six.
  s.ends['a.example.com'] = undefined
  await certs(thing('Deployment/api', [api]))
  s.ends['a.example.com'] = NOW
  s.now += HOUR - 1
  expect(await look(thing('Deployment/api', [api]))).toEqual([])
  s.now += 1
  expect(await look(thing('Deployment/api', [api]))).toHaveLength(1)
  // With no pods it is not known where an Ingress leads.
  expect(await certs(thing('Deployment/api', [], ['cert a.example.com']))).toEqual([])
  // Every 6 hours; one newly watched is not kept waiting.
  const times = () => s.asked.filter((a) => a === 'ingresses').length
  const [before] = [times()]
  s.now += 6 * HOUR - 1
  await look(thing('Deployment/api'))
  expect(times()).toBe(before)
  await look(thing('Deployment/api'), thing('Deployment/new'))
  expect(times()).toBe(before + 1)
  await look(thing('Deployment/api'), thing('Deployment/newer'))
  expect(times()).toBe(before + 2)
  // With no secure address, or if one of the two cannot be read, nothing is said.
  s.asked = []
  s.answers['ingresses'] = [{ spec: {} }]
  await certs(thing('Deployment/api', [api]))
  expect(s.asked).not.toContain('services')
  s.answers['ingresses'] = [ingress('api', 'a.example.com')]
  s.answers['services'] = no('forbidden')
  expect(await certs(thing('Deployment/api', [api], ['cert old.example.com']))).toEqual([])
  // 20 at most, by name.
  s.hosts = []
  s.answers['services'] = [service('api', { app: 'api' })]
  s.answers['ingresses'] = [ingress('api', ...Array.from({ length: 25 }, (_, n) => `h${String(24 - n).padStart(2, '0')}.example.com`))]
  await certs(thing('Deployment/api', [api]))
  expect([s.hosts.length, s.hosts[0], s.hosts.at(-1)]).toEqual([20, 'h00.example.com', 'h19.example.com'])
})

const disk = (name: string, node: string | undefined, ...claims: string[]) => pod(name, { spec: { ...(node !== undefined && { nodeName: node }), volumes: [{ name: 'tmp' }, ...claims.map((c) => ({ name: `v-${c}`, persistentVolumeClaim: { claimName: c } }))] } })
const at = (node: string) => `/api/v1/nodes/${node}/proxy/stats/summary`
const stats = (name: string, used: Record<string, number | undefined>, namespace = 'pay') => ({ podRef: { name, namespace }, volume: Object.entries(used).map(([c, u]) => ({ name: `v-${c}`, capacityBytes: 1000, ...(u !== undefined && { availableBytes: 1000 - u }) })) })

it('a disk almost full', async () => {
  const { s, look } = boot()
  const disks = async (...things: Watched[]) => ((s.now += 10 * MIN), (await look(...things)).filter((x) => x.id.startsWith('disk')))
  const db = (told: string[] = []) => thing('StatefulSet/db', [disk('db-0', 'n1', 'data-0', 'logs'), disk('db-1', 'n2', 'data-1')], told)
  s.answers[at('n1')] = { pods: [stats('db-0', { 'data-0': 900, logs: 849 }), stats('db-0', { 'data-0': 10 }, 'buy'), { podRef: { name: 'x', namespace: 'pay' } }] }
  s.answers[at('n2')] = { pods: [stats('db-1', { 'data-1': 899 })] }
  expect(await disks(db())).toEqual([
    { of: 'StatefulSet/db', id: 'disk data-0', news: { ahead: 'disk data-0', full: 90 } },
    { of: 'StatefulSet/db', id: 'disk logs' }
  ])
  // Between the two it stays as it was, and so does what is not said.
  s.answers[at('n1')] = { pods: [stats('db-0', { 'data-0': 850, logs: undefined })] }
  s.answers[at('n2')] = no('i/o timeout')
  expect(await disks(db(['disk data-1', 'disk gone', 'late']))).toEqual([{ of: 'StatefulSet/db', id: 'disk gone' }])
  // With no pods it is not known what it holds.
  expect(await disks(thing('StatefulSet/db', [], ['disk data-1']))).toEqual([])
  s.answers[at('n1')] = {}
  expect(await disks(db())).toEqual([])
  // One claim in several pods: any of them says it.
  s.answers[at('n1')] = { pods: [stats('a', { shared: 950 })] }
  expect(await disks(thing('Deployment/api', [disk('a', 'n1', 'shared'), disk('b', 'n2', 'shared')]))).toEqual([expect.objectContaining({ news: { ahead: 'disk shared', full: 95 } })])
  // Only the machines of what has a claim, each once, and none with a name that is not one.
  s.asked = []
  await disks(thing('Deployment/api', [disk('a', 'n1', 'x'), disk('b', 'n1', 'y'), disk('c', 'n3'), disk('d', '../secrets', 'z'), disk('e', undefined, 'z')]))
  expect(s.asked.filter((a) => a.startsWith('/'))).toEqual([at('n1')])
  // Every 10 minutes at most; one newly watched is not kept waiting.
  const machines = () => s.asked.filter((a) => a.startsWith('/')).length
  s.now += 10 * MIN
  await look(db())
  const heard = machines()
  s.now += 10 * MIN - 1
  await look(db())
  expect(machines()).toBe(heard)
  s.now += 1
  await look(db())
  expect(machines()).toBe(heard + 2)
  await look(db(), thing('Deployment/new'))
  expect(machines()).toBe(heard + 4)
  // Barred once, never again; another cluster may let it.
  s.answers[at('n1')] = no('nodes "n1" is forbidden')
  s.asked = []
  await disks(db())
  await disks(db())
  expect(s.asked.filter((a) => a.startsWith('/'))).toEqual([at('n1')])
})
