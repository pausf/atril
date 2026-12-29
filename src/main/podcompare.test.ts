import { expect, it, vi } from 'vitest'
import type { PodCompare } from '../preload/api'
import { compareSides } from './podcompare'
import { startPodWatch } from './podwatch'
import type { Runner, RunResult } from './run'

const ok = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' })
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })
/** A Deployment: `namespace/name` and the images of its containers; those after `|` start first. */
const deployment = (id: string, images: string) => {
  const [ns, name] = id.split('/')
  const [last, first] = images.split('|').map((x) => x.split(' ').map((image, i) => ({ name: `c${i}`, image })))
  return { metadata: { namespace: ns, name }, spec: { template: { spec: { containers: last, ...(first && { initContainers: first }) } } } }
}
type Has = Record<string, string> | RunResult
/** kubectl over what each cluster has; `own`, what it gives when it is not let see all. */
function kube(clusters: Record<string, Has>, own: Record<string, Record<string, string>> = {}) {
  const asked: string[] = []
  const run = vi.fn<Runner>(async (_cmd, args) => {
    if (args[1] === 'get-contexts') return ok(Object.keys(clusters).join('\n'))
    if (args[0] === 'config') return ok('{}')
    const cluster = args.find((a) => a.startsWith('--context='))!.slice(10)
    const where = args[2]!.startsWith('--') ? args[2]! : ''
    asked.push([cluster, where].filter(Boolean).join(' '))
    const has = where === '--all-namespaces' ? clusters[cluster]! : own[`${cluster} ${where}`.trim()]!
    return 'code' in has ? (has as RunResult) : ok(JSON.stringify({ items: Object.entries(has).map(([id, images]) => deployment(id, images)) }))
  })
  return { run, asked }
}
const side = (id: string) => {
  const [cluster, ns] = id.split(':')
  return { cluster: cluster!, ...(ns && { ns }) }
}
const compare = async (clusters: Record<string, Has>, from: string, to: string, own?: Record<string, Record<string, string>>) => {
  const { run, asked } = kube(clusters, own)
  return { got: await compareSides(side(from), side(to), true, run), asked }
}
const rows = (got: PodCompare) => ('rows' in got ? got.rows.map((r) => [r.ns.join('>'), r.name, r.same, r.images.map((i) => `${i.name} ${i.from}>${i.to}`).join(', ')]) : got)

it('two environments side by side', async () => {
  const test = { 'pay/web': 'r.io/web:2', 'pay/api': 'r.io/api:2', 'mail/api': 'api:7', 'pay/new': 'new:1' }
  const live = { 'pay/api': 'r.io/api:1', 'mail/api': 'api:7', 'pay/web': 'r.io/web:2', 'pay/old': 'old:3' }
  const whole = await compare({ test, live }, 'test', 'live')
  expect(whole.asked.sort()).toEqual(['live --all-namespaces', 'test --all-namespaces'])
  expect(whole.got).toMatchObject({ spaces: [['mail', 'pay'], ['mail', 'pay']], only: [false, false] })
  expect(rows(whole.got)).toEqual([
    ['mail>mail', 'api', true, 'api 7>7'],
    ['pay>pay', 'api', false, 'api 2>1'],
    ['pay>', 'new', false, 'new 1>'],
    ['>pay', 'old', false, 'old >3'],
    ['pay>pay', 'web', true, 'web 2>2']
  ])
  // Nothing of a template leaves but its images.
  expect(Object.keys((whole.got as { rows: object[] }).rows[1]!).sort()).toEqual(['ask', 'images', 'name', 'ns', 'same'])
  // Two namespaces of one cluster, read once; every one of them can still be chosen.
  const one = await compare({ shop: { 'pre/api': 'api:2', 'pro/api': 'api:1', 'dev/api': 'api:3' } }, 'shop:pre', 'shop:pro')
  expect(one.asked).toEqual(['shop --all-namespaces'])
  expect(one.got).toMatchObject({ spaces: [['dev', 'pre', 'pro'], ['dev', 'pre', 'pro']] })
  expect(rows(one.got)).toEqual([['pre>pro', 'api', false, 'api 2>1']])
  // With one chosen, by name alone: each of the others against it, whichever side it is.
  const many = { 'a/api': 'api:1', 'b/api': 'api:2', 'b/solo': 'solo:1' }
  expect(rows((await compare({ test: { 'x/api': 'api:2', 'y/api': 'api:9' }, live: many }, 'test:x', 'live')).got)).toEqual([['x>a', 'api', false, 'api 2>1'], ['x>b', 'api', true, 'api 2>2'], ['>b', 'solo', false, 'solo >1']])
  expect(rows((await compare({ test: many, live: { 'x/api': 'api:2' } }, 'test', 'live:x')).got)).toEqual([['a>x', 'api', false, 'api 1>2'], ['b>x', 'api', true, 'api 2>2'], ['b>', 'solo', false, 'solo 1>']])
  // Not let see all: its own namespace, or the one asked for, and it says so.
  const shut = no('Error from server (Forbidden): deployments is forbidden')
  const own = { live: { 'mine/api': 'api:1' }, 'live --namespace=pay': { 'pay/api': 'api:5' }, 'live --namespace=dev': { 'dev/api': 'api:6' } }
  const mine = await compare({ test, live: shut }, 'test', 'live', own)
  expect(mine.asked.sort()).toEqual(['live', 'live --all-namespaces', 'test --all-namespaces'])
  expect(mine.got).toMatchObject({ spaces: [{}, ['mine']], only: [false, true] })
  const named = await compare({ test, live: shut }, 'test:pay', 'live:pay', own)
  expect([named.asked.includes('live --namespace=pay'), rows(named.got)]).toEqual([true, expect.arrayContaining([['pay>pay', 'api', false, 'api 2>5']])])
  expect(rows((await compare({ live: shut }, 'live:dev', 'live:pay', own)).got)).toEqual([['dev>pay', 'api', false, 'api 6>5']])
  // «All» of one who only sees its own is its own, whatever is asked for beside it.
  const beside = await compare({ live: shut }, 'live', 'live:pay', own)
  expect(rows(beside.got)).toEqual([['mine>pay', 'api', false, 'api 1>5']])
  expect(beside.got).toMatchObject({ spaces: [['mine', 'pay'], ['mine', 'pay']] })
  const twice = await compare({ live: shut }, 'live', 'live:mine', { ...own, 'live --namespace=mine': { 'mine/api': 'api:1' } })
  expect(rows(twice.got)).toEqual([['mine>mine', 'api', true, 'api 1>1']])
  expect((await compare({ live: shut }, 'live', 'live', own)).asked).toEqual(['live --all-namespaces', 'live'])
  // What is not a cluster or a namespace runs nothing.
  const { run } = kube({ shop: {} })
  for (const bad of [null, 7, {}, { cluster: 'gone' }, { cluster: 'shop', ns: '-x' }, { cluster: 'shop', ns: 7 }, { cluster: 'shop', ns: '' }])
    for (const pair of [[bad, { cluster: 'shop' }], [{ cluster: 'shop' }, bad]]) await expect(compareSides(pair[0], pair[1], true, run)).rejects.toThrow(/unknown cluster|not a namespace/)
  expect(run.mock.calls.every(([, args]) => args[0] === 'config')).toBe(true)
})

it('what counts as the same version', async () => {
  const [a, b, c] = ['a', 'b', 'c'].map((x) => `@sha256:${x.repeat(64)}`)
  const pair = async (from: string, to: string) => {
    const { got } = await compare({ test: { 'n/x': from }, live: { 'n/x': to } }, 'test', 'live')
    const [r] = (got as Extract<PodCompare, { rows: unknown }>).rows
    return [r!.same, r!.images.map((i) => `${i.name} ${i.from}>${i.to}`).join(', '), r!.ask]
  }
  expect(await pair('r.io/x/api:1', 'other.io:5000/api:1')).toEqual([true, 'api 1>1', undefined])
  expect(await pair('api:1', 'api:2')).toEqual([false, 'api 1>2', ['api:1', 'api:2']])
  // By the digest when both give one: the same with two tags, and not with one.
  expect(await pair(`api:1${a}`, `api:2${a}`)).toEqual([true, 'api 1>2', undefined])
  expect(await pair(`api:1${a}`, `api:1${b}`)).toEqual([false, `api ${'a'.repeat(12)}>${'b'.repeat(12)}`, undefined])
  expect(await pair(`api${a}`, `api${b}`)).toEqual([false, `api ${'a'.repeat(12)}>${'b'.repeat(12)}`, undefined])
  expect(await pair(`api:1${a}`, 'api:1')).toEqual([true, 'api 1>1', undefined])
  expect(await pair(`api${a}`, 'api:1')).toEqual([false, `api ${'a'.repeat(12)}>1`, undefined])
  expect(await pair('api', 'api:latest')).toEqual([true, 'api latest>latest', undefined])
  // Whatever its container and its order; what starts first counts too, and only what differs is said.
  expect(await pair('api:1 proxy:3', 'proxy:3 api:1')).toEqual([true, 'api 1>1, proxy 3>3', undefined])
  expect(await pair('api:1 proxy:3', 'proxy:3 api:2')).toEqual([false, 'api 1>2', ['api:1', 'api:2']])
  expect(await pair('api:1|migrate:1', 'api:1|migrate:2')).toEqual([false, 'migrate 1>2', ['migrate:1', 'migrate:2']])
  // Two that differ, one that is only in a side, and two versions of one: there is no one thing to ask.
  expect(await pair('api:1 web:1', 'api:2 web:2')).toEqual([false, 'api 1>2, web 1>2', undefined])
  expect(await pair('api:1 proxy:3', 'api:1')).toEqual([false, 'proxy 3>', undefined])
  expect(await pair('api:1', 'api:1 proxy:3')).toEqual([false, 'proxy >3', undefined])
  expect(await pair('api:1 api:2', 'api:2')).toEqual([false, 'api 1, 2>2', undefined])
  expect(await pair('api:1', 'api:1 api:2')).toEqual([false, 'api 1>1, 2', undefined])
  expect(await pair(`api:1${c} api:1${c}`, `api:1${c}`)).toEqual([true, 'api 1>1', undefined])
  // With two digests their tags still say which is which, when they are not the same tag.
  expect(await pair(`api:1${a}`, `api:2${b}`)).toEqual([false, 'api 1>2', ['api:1' + a, 'api:2' + b]])
  expect(await pair('api:1 api:2', 'api:2 api:1')).toEqual([true, 'api 1, 2>2, 1', undefined])
  // One of them in common is not enough, and only one against one is asked for.
  expect(await pair('api:1 api:2', 'api:1 api:3')).toEqual([false, 'api 1, 2>1, 3', undefined])
  expect(await pair('api:3', 'api:1 api:2')).toEqual([false, 'api 3>1, 2', undefined])
  expect(await pair('api:1', `api${a}`)).toEqual([false, `api 1>${'a'.repeat(12)}`, undefined])
})

it('a side that cannot be read is said', async () => {
  const off = no('Unable to connect to the server: dial tcp: i/o timeout')
  expect((await compare({ test: { 'n/x': 'x:1' }, live: off }, 'test', 'live')).got).toEqual({ trouble: 'silent', detail: off.stderr, side: 1 })
  expect((await compare({ test: off, live: { 'n/x': 'x:1' } }, 'test', 'live')).got).toMatchObject({ trouble: 'silent', side: 0 })
  const shut = no('forbidden')
  const half = kube({ live: shut }, { 'live --namespace=a': { 'a/x': 'x:1' } })
  const answers = half.run.getMockImplementation()!
  half.run.mockImplementation(async (c, args, o) => (args.includes('--namespace=b') ? shut : answers(c, args, o)))
  expect(await compareSides({ cluster: 'live', ns: 'a' }, { cluster: 'live', ns: 'b' }, true, half.run)).toEqual({ trouble: 'not-allowed', detail: 'forbidden', side: 1 })
  const own = { run: kube({ live: shut }) }
  own.run.run.mockImplementation(async (_c, args) => (args[1] === 'get-contexts' ? ok('live') : args[0] === 'config' ? ok('{}') : shut))
  expect(await compareSides({ cluster: 'live', ns: 'a' }, { cluster: 'live', ns: 'b' }, true, own.run.run)).toEqual({ trouble: 'not-allowed', detail: 'forbidden', side: 0 })
})

it('rows go by name, then by the namespace of each side', async () => {
  const order = async (test: Record<string, string>, live: Record<string, string>, from = 'test', to = 'live') => rows((await compare({ test, live }, from, to)).got as PodCompare) as unknown[][]
  const places = (all: unknown[][]) => all.map(([ns, name]) => `${ns} ${name}`)
  // The namespace of the side that has it, whichever it is.
  expect(places(await order({ 'b/api': 'api:1' }, { 'a/api': 'api:1' }))).toEqual(['>a api', 'b> api'])
  expect(places(await order({ 'a/api': 'api:1' }, { 'b/api': 'api:1' }))).toEqual(['a> api', '>b api'])
  // The name ends where it ends.
  expect(places(await order({ 'z/a': 'a:1', 'c/ab': 'ab:1' }, {}))).toEqual(['z> a', 'c> ab'])
  expect(places(await order({ 'x/api': 'api:1' }, { 'b/api': 'api:1', 'a/api': 'api:1' }, 'test:x'))).toEqual(['x>a api', 'x>b api'])
})

it('the window compares, and only a press asks again who may open the browser', async () => {
  let up = false
  const asked: string[] = []
  const run: Runner = async (_cmd, args) => {
    if (args[1] === 'get-contexts') return ok('test\nlive')
    if (args[0] === 'config') return ok(JSON.stringify({ users: [{ user: { exec: { command: 'tsh' } } }] }))
    asked.push(args.join(' '))
    return up ? ok(JSON.stringify({ items: [deployment('pay/api', 'api:1')] })) : no('error: You must be logged in to the server (Unauthorized)')
  }
  const on = new Map<string, (...a: unknown[]) => Promise<unknown>>()
  startPodWatch({ handle: (c: string, f: never) => void on.set(c, f) } as never, { run } as never).stop()
  const call = (pressed: unknown) => on.get('atril:pods:compare')!(null, { cluster: 'test' }, { cluster: 'live', ns: 'pay' }, pressed)
  const out = { trouble: 'signed-out', way: 'press', side: 0 }
  expect(await call(true)).toMatchObject(out)
  up = true
  asked.length = 0
  expect(await call('yes')).toMatchObject(out)
  expect(asked).toEqual([])
  expect(await call(true)).toMatchObject({ rows: [{ name: 'api', ns: ['pay', 'pay'] }] })
})
