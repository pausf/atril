import { expect, it, vi } from 'vitest'
import { pods as listPods } from './pods'
import { amount, createPodUsage } from './podusage'
import type { Runner, RunResult } from './run'

const NOW = Date.parse('2026-12-27T12:00:00Z')
const MIN = 60_000
const ok = (o: unknown): RunResult => ({ code: 0, stdout: JSON.stringify(o), stderr: '' })
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })
const iso = (at: number): string => new Date(at).toISOString()
type Uses = Record<string, [cpu?: string, memory?: string]>
/** The measure of a pod, as the cluster gives it. */
const measured = (name: string, at: number, uses: Uses) => ({ metadata: { name }, timestamp: iso(at), containers: Object.entries(uses).map(([n, [cpu, memory]]) => ({ name: n, usage: { ...(cpu && { cpu }), ...(memory && { memory }) } })) })
const spec = (limits: Record<string, object | undefined>, side: Record<string, object> = {}) => {
  const list = (all: Record<string, object | undefined>) => Object.entries(all).map(([name, l]) => ({ name, ...(l && { resources: { limits: l } }) }))
  return { spec: { containers: list(limits), initContainers: list(side) } }
}

function boot({ user = {} }: { user?: object } = {}) {
  const s = { now: NOW, items: [] as unknown[], fails: undefined as RunResult | undefined, pod: spec({ app: { cpu: '500m', memory: '512Mi' } }) as object | null, unread: undefined as RunResult | undefined, asked: [] as string[] }
  const run = vi.fn<Runner>(async (_cmd, args) => {
    const line = args.join(' ')
    if (line === 'config get-contexts -o name') return { code: 0, stdout: 'shop\nother\n', stderr: '' }
    if (args[0] === 'config') return ok({ users: [{ user }] })
    s.asked.push(line)
    if (args[1] === 'pods.metrics.k8s.io') return s.fails ?? ok({ items: s.items })
    return s.unread ?? ok({ items: s.pod ? [s.pod] : [] })
  })
  const usage = createPodUsage({ run, now: () => s.now })
  return { ...usage, s, run, see: () => usage.ask('shop', 'pay', 'api-1') }
}

it('what each container uses', async () => {
  const written: [string, number][] = [['9559630n', 0.00955963], ['250u', 0.00025], ['120m', 0.12], ['2', 2], ['0.5', 0.5], ['.5', 0.5], ['.25', 0.25], ['22.5M', 22.5e6], ['1e12', 1e12], ['3.', 3], ['3k', 3e3], ['3K', 3e3], ['129M', 129e6], ['2G', 2e9], ['1T', 1e12], ['22244Ki', 22244 * 1024], ['512Mi', 512 * 2 ** 20], ['1.5Gi', 1.5 * 2 ** 30], ['1Ti', 2 ** 40], ['129e6', 129e6], ['1E3', 1000], ['5e-1', 0.5], ['5e+1', 50]]
  for (const [text, n] of written) expect(amount(text), text).toBeCloseTo(n, 9)
  for (const bad of ['', 'x', '-1', '5x', 'Mi', '1 Mi', '1Mix', 'x1', '1ni', undefined]) expect(amount(bad), String(bad)).toBeUndefined()
  const b = boot()
  b.s.items = [measured('api-1', NOW, { app: ['9559630n', '22244Ki'], half: [undefined, '1Mi'], other: ['1m', 'lots'], idle: ['0', '0'] }), measured('web-1', NOW, { app: ['1', '1'] })]
  expect((await b.see()).containers.map((c) => [c.name, c.measures])).toEqual([['app', [[NOW, 10, 22_777_856]]], ['idle', [[NOW, 0, 0]]]])
  expect(b.s.asked).toEqual(['get pods.metrics.k8s.io --namespace=pay -o json --context=shop --request-timeout=15s', 'get pods --namespace=pay --field-selector=metadata.name=api-1 -o json --context=shop --request-timeout=15s'])
  // With nothing that can be read there is nothing to keep, nor limits to ask for.
  b.s.items = [{ ...measured('api-1', NOW, {}), containers: [{ name: 'app' }] }]
  const c = boot()
  c.s.items = b.s.items
  expect(await c.see()).toEqual({ containers: [] })
  expect(c.s.asked).toHaveLength(1)
})

it('three hours are kept', async () => {
  const b = boot()
  const at = async (minutes: number, uses: Uses, when = minutes) => {
    b.s.now = NOW + minutes * MIN
    b.s.items = [measured('api-1', NOW + when * MIN, uses)]
    return (await b.see()).containers.map((c) => [c.name, c.measures.map(([t]) => (t - NOW) / MIN)])
  }
  await at(0, { app: ['1m', '1'], side: ['1m', '1'] })
  // The same measure comes back until there is another; an older one is not one more.
  expect(await at(1, { app: ['1m', '1'] }, 0)).toEqual([['app', [0]], ['side', [0]]])
  expect(await at(2, { app: ['1m', '1'] })).toEqual([['app', [0, 2]], ['side', [0]]])
  expect(await at(180, { app: ['1m', '1'] })).toEqual([['app', [0, 2, 180]], ['side', [0]]])
  expect(await at(181, { app: ['1m', '1'] })).toEqual([['app', [2, 180, 181]]])
  // With nothing new to keep, the old goes as well.
  b.s.fails = no('forbidden')
  b.s.now = NOW + 362 * MIN
  b.s.asked = []
  expect((await b.see()).containers).toEqual([])
  expect(b.s.asked).toHaveLength(1)
  b.s.fails = undefined
  // Nor are its limits kept: born again, it has none until they are read.
  b.s.unread = no('i/o timeout')
  b.s.now = NOW + 363 * MIN
  b.s.items = [measured('api-1', b.s.now, { app: ['1m', '1'] })]
  expect((await b.see()).containers).toEqual([{ name: 'app', measures: [[b.s.now, 1, 1]] }])
  b.s.unread = undefined
  b.s.now = NOW + 600 * MIN
  // A pod that is gone is forgotten; another cluster's of the same name was never this one.
  b.s.items = []
  b.s.now = NOW + 601 * MIN
  expect(await b.see()).toEqual({ containers: [] })
  await at(602, { app: ['1m', '1'] })
  expect((await b.ask('other', 'pay', 'api-1')).containers[0]!.measures).toHaveLength(1)
  b.s.items = []
  expect((await b.ask('shop', 'buy', 'api-1')).containers).toEqual([])
})

it('the use of a pod', async () => {
  const b = boot()
  b.s.items = [measured('api-1', NOW, { app: ['100m', '1Mi'], side: ['1m', '2Mi'], free: ['1m', '3Mi'], odd: ['1m', '4Mi'] })]
  b.s.pod = spec({ app: { cpu: '1', memory: '512Mi' }, free: undefined, odd: { cpu: 'x', memory: '64Mi' } }, { side: { memory: '128Mi' }, prepare: { memory: '1Gi' } })
  expect(await b.see()).toEqual({
    containers: [
      { name: 'app', cpu: 1000, memory: 512 * 2 ** 20, measures: [[NOW, 100, 2 ** 20]] },
      { name: 'side', memory: 128 * 2 ** 20, measures: [[NOW, 1, 2 * 2 ** 20]] },
      { name: 'free', measures: [[NOW, 1, 3 * 2 ** 20]] },
      { name: 'odd', memory: 64 * 2 ** 20, measures: [[NOW, 1, 4 * 2 ** 20]] }
    ]
  })
  // Born again with another limit, it has its own; gone, or not read, it keeps the last it had.
  b.s.pod = spec({ app: { memory: '1Gi' } })
  expect((await b.see()).containers[0]).toMatchObject({ memory: 2 ** 30 })
  b.s.pod = spec({ app: { cpu: '0', memory: '0' } })
  expect((await b.see()).containers[0]).toEqual({ name: 'app', measures: [[NOW, 100, 2 ** 20]] })
  b.s.pod = spec({ app: { memory: '1Gi' } })
  await b.see()
  b.s.pod = null
  b.s.items = []
  expect(await b.see()).toMatchObject({ containers: [{ name: 'app', memory: 2 ** 30, measures: [[NOW, 100, 2 ** 20]] }, {}, {}, {}] })
  b.s.unread = no('i/o timeout\n')
  const kept = await b.see()
  expect([kept.containers[0]!.memory, kept.wrong]).toEqual([2 ** 30, { why: 'other', detail: 'i/o timeout' }])
  b.s.unread = undefined
  b.s.pod = {}
  expect((await b.see()).containers[0]).toEqual({ name: 'app', measures: [[NOW, 100, 2 ** 20]] })
  for (const bad of ['', '-x', 'A', 7]) {
    await expect(b.ask('shop', bad, 'api-1')).rejects.toThrow('not a pod')
    await expect(b.ask('shop', 'pay', bad)).rejects.toThrow('not a pod')
  }
  await expect(b.ask('nowhere', 'pay', 'api-1')).rejects.toThrow('unknown cluster')
})

it('a cluster that does not measure', async () => {
  const NONE = `error: the server doesn't have a resource type "pods"`
  const b = boot()
  b.s.items = [measured('api-1', NOW, { app: ['1m', '1'] })]
  await b.see()
  // What was kept goes with it.
  b.s.fails = no('pods.metrics.k8s.io is forbidden: User "me" cannot list\n')
  expect(await b.see()).toMatchObject({ containers: [{ name: 'app' }], wrong: { why: 'not-allowed', detail: 'pods.metrics.k8s.io is forbidden: User "me" cannot list' } })
  for (const said of ['the server is currently unable to handle the request', 'i/o timeout']) {
    b.s.fails = no(`${said}\n`)
    expect((await b.see()).wrong).toEqual({ why: 'other', detail: said })
  }
  for (const said of [NONE, 'error: Metrics API not available', 'Error from server (NotFound): the server could not find the requested resource']) {
    const c = boot()
    c.s.fails = no(said)
    expect(await c.see()).toEqual({ containers: [], wrong: { why: 'none', detail: '' } })
    // It is not asked again for ten minutes; the others are.
    c.s.now += 10 * MIN - 1
    c.s.fails = undefined
    c.s.items = [measured('api-1', NOW, { app: ['1m', '1'] })]
    expect((await c.see()).wrong).toEqual({ why: 'none', detail: '' })
    expect((await c.ask('other', 'pay', 'api-1')).wrong).toBeUndefined()
    c.s.now += 1
    expect((await c.see()).wrong).toBeUndefined()
  }
  // Where the sign-in opens a browser, only a lost session or a silence stops the rest.
  const shy = { exec: { command: 'tsh' } }
  for (const [said, stops] of [[NONE, false], ['is forbidden', false], ['the server is currently unable to handle the request', false], ['i/o timeout', true], ['Unauthorized', true]] as const) {
    const d = boot({ user: shy })
    d.s.fails = no(said)
    await d.see()
    d.s.pod = null
    d.s.asked = []
    if (stops) await d.see()
    await listPods('shop', d.run, NOW)
    expect(d.s.asked.length, said).toBe(stops ? 0 : 1)
  }
  // Nor does a session lost between one question and the next go unheard.
  const late = boot({ user: shy })
  late.s.items = [measured('api-1', NOW, { app: ['1m', '1'] })]
  late.s.unread = no('Unauthorized')
  await late.see()
  late.s.asked = []
  await late.see()
  await listPods('shop', late.run, NOW)
  expect(late.s.asked).toEqual([])
})
