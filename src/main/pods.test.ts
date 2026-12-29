import { expect, it, vi } from 'vitest'
import { clusters, itemsIn, podDetail, podOf, pods, servePods, troubleOf } from './pods'
import { createPodAhead } from './podahead'
import { compareSides } from './podcompare'
import { createPodChange } from './podchange'
import { rollouts } from './podrollout'
import { createPodUsage } from './podusage'
import type { Runner, RunResult } from './run'

const NOW = Date.parse('2026-12-26T12:00:00Z')
const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString().replace('.000', '')
const ok = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' })
const no = (stderr: string, code = 1): RunResult => ({ code, stdout: '', stderr })

type Item = Parameters<typeof podOf>[0]
type Container = NonNullable<NonNullable<Item['status']>['containerStatuses']>[number]
const running = (over: Partial<Container> = {}): Container => ({ name: 'app', ready: true, restartCount: 0, state: { running: {} }, ...over })
const item = (name: string, status: Partial<NonNullable<Item['status']>> & { ready?: boolean; for?: number } = {}, over: Partial<Item['metadata']> = {}): Item => {
  const { ready = true, for: minutes = 60, ...rest } = status
  return {
    metadata: { name, namespace: 'pay', creationTimestamp: ago(90), ...over },
    status: { phase: 'Running', conditions: [{ type: 'Ready', status: ready ? 'True' : 'False', lastTransitionTime: ago(minutes) }], containerStatuses: [running({ ready })], ...rest }
  }
}
/** kubectl's double: `answers` by the first two words; its clusters are `shop` and `-odd`. */
const kube = (answers: Record<string, RunResult | ((args: string[]) => RunResult)> = {}) =>
  vi.fn<Runner>(async (_cmd, args) => {
    const key = args.slice(0, args[0] === 'logs' ? 1 : 2).join(' ')
    const a = answers[key]
    if (a) return typeof a === 'function' ? a(args) : a
    if (key === 'config get-contexts') return ok('shop\n-odd\n')
    if (key === 'config current-context') return ok('shop\n')
    return ok('{"items":[]}')
  })
const ASK = { ns: 'pay', name: 'api-1', container: 'app', before: false }

it('kubectl is only ever asked', async () => {
  const run = kube({ logs: ok(''), 'get ingresses': ok('{"items":[{"spec":{"tls":[]}}]}') })
  await clusters(run)
  await pods('-odd', run)
  await podDetail('shop', { ...ASK, before: true, verb: '--delete' }, run)
  await podDetail('shop', { ...ASK, container: '' }, run)
  await createPodChange({ run, gitlab: async () => undefined }).change('shop', 'pay', 'Deployment/api', { flag: '--force' })
  await createPodUsage({ run }).ask('shop', 'pay', 'api-1')
  await rollouts('shop', run)
  await compareSides({ cluster: 'shop' }, { cluster: 'shop', ns: 'pay' }, true, run)
  const item = { metadata: { name: 'api-1', namespace: 'pay', creationTimestamp: '', labels: { app: 'api' } }, spec: { nodeName: 'n1', volumes: [{ name: 'd', persistentVolumeClaim: { claimName: 'data' } }] } }
  await createPodAhead({ run, seen: () => new Map(), ends: async () => undefined }).look('shop', 'pay', [{ of: 'CronJob/x', pods: [item], told: [] }])
  expect(run.mock.calls.every(([cmd, , opts]) => cmd === 'kubectl' && opts?.timeoutMs === 20_000)).toBe(true)
  const asked = run.mock.calls.map(([, args]) => args.join(' '))
  expect([...new Set(asked)]).toEqual([
    'config get-contexts -o name',
    'config current-context',
    'config view --minify --context=-odd -o json',
    'get pods --all-namespaces -o json --context=-odd --request-timeout=15s',
    'config view --minify --context=shop -o json',
    'get events --namespace=pay --field-selector=involvedObject.kind=Pod,involvedObject.name=api-1 -o json --context=shop --request-timeout=15s',
    'logs api-1 --namespace=pay --container=app --tail=40 --previous --context=shop --request-timeout=15s',
    'get replicasets --namespace=pay -o json --context=shop --request-timeout=15s',
    'get pods.metrics.k8s.io --namespace=pay -o json --context=shop --request-timeout=15s',
    'get deployments --all-namespaces -o json --context=shop --request-timeout=15s',
    'get cronjobs --namespace=pay -o json --context=shop --request-timeout=15s',
    'get ingresses --namespace=pay -o json --context=shop --request-timeout=15s',
    'get services --namespace=pay -o json --context=shop --request-timeout=15s',
    'get --raw /api/v1/nodes/n1/proxy/stats/summary --context=shop --request-timeout=15s'
  ])
})

it('a name that is not one runs nothing', async () => {
  const run = kube()
  for (const bad of ['', '-x', 'x-', 'A', 'a b', 'a/b', 'a'.repeat(254), 7, undefined])
    for (const key of ['ns', 'name', 'container'] as const) {
      if (key === 'container' && !bad) continue
      await expect(podDetail('shop', { ...ASK, [key]: bad }, run)).rejects.toThrow('not a pod')
    }
  await expect(podDetail('shop', null, run)).rejects.toThrow('not a pod')
  expect(run).not.toHaveBeenCalled()
  for (const bad of ['other', '--kubeconfig=x', 7]) {
    await expect(pods(bad, run)).rejects.toThrow('unknown cluster')
    await expect(podDetail(bad, ASK, run)).rejects.toThrow('unknown cluster')
  }
  expect(run.mock.calls.every(([, args]) => args[0] === 'config')).toBe(true)
  await expect(pods('shop', kube({ 'config get-contexts': no('broken') }))).rejects.toThrow('unknown cluster')
  // One of 253 is a name, dots included.
  await podDetail('shop', { ...ASK, name: `a.${'b'.repeat(251)}` }, run)
  expect(run.mock.calls.some(([, args]) => args[0] === 'logs')).toBe(true)
})

it('a pod is told by its state and nothing else of it', async () => {
  const loud = { ...item('api-1', { ready: false, containerStatuses: [running({ ready: false, restartCount: 6, state: { waiting: { reason: 'CrashLoopBackOff' } }, lastState: { terminated: { exitCode: 1, reason: 'Error', finishedAt: ago(2) } } })] }), spec: { containers: [{ env: [{ name: 'KEY', value: 'hush' }] }] } }
  loud.metadata = { ...loud.metadata, annotations: { a: 'hush' } } as Item['metadata']
  const run = kube({ 'get pods': ok(JSON.stringify({ items: [loud, item('web-1')] })) })
  expect(await pods('shop', run, NOW)).toEqual({
    only: false,
    pods: [
      { ns: 'pay', name: 'api-1', of: 'Pod/api-1', born: ago(90), state: 'down', reason: 'CrashLoopBackOff', restarts: 6, since: ago(2), container: 'app', before: true },
      { ns: 'pay', name: 'web-1', of: 'Pod/web-1', born: ago(90), state: 'well', reason: '', restarts: 0, since: ago(60), container: 'app', before: false }
    ]
  })
})

it('a pod says what it belongs to', () => {
  const of = (name: string, owner?: { kind: string; name: string; controller?: boolean }, labels?: Record<string, string>) => podOf(item(name, {}, { ...(owner && { ownerReferences: [owner] }), ...(labels && { labels }) }), NOW).of
  const set = { kind: 'ReplicaSet', name: 'pay-api-7f9c', controller: true }
  expect(of('pay-api-7f9c-x2', set, { 'pod-template-hash': '7f9c' })).toBe('Deployment/pay-api')
  expect(of('p', { ...set, kind: 'StatefulSet' }, { 'pod-template-hash': '7f9c' })).toBe('StatefulSet/pay-api-7f9c')
  expect([of('p', set), of('p', set, { 'pod-template-hash': '9c' })]).toEqual(['ReplicaSet/pay-api-7f9c', 'ReplicaSet/pay-api-7f9c'])
  const job = (name: string) => of('p', { kind: 'Job', name, controller: true })
  expect([job('nightly-29384756'), job('nightly-2938475'), job('29384756'), job('nightly-x29384756'), job('nightly-29384756-x')]).toEqual(['CronJob/nightly', 'Job/nightly-2938475', 'Job/29384756', 'Job/nightly-x29384756', 'Job/nightly-29384756-x'])
  expect(of('db-0', { kind: 'StatefulSet', name: 'db-29384756', controller: true })).toBe('StatefulSet/db-29384756')
  expect([of('loose'), of('held', { kind: 'Node', name: 'n' })]).toEqual(['Pod/loose', 'Pod/held'])
  expect(podOf(item('x'), NOW).born).toBe(ago(90))
})

it('what is down is told from what is starting', () => {
  const state = (i: Item): string => {
    const p = podOf(i, NOW)
    return `${p.state} ${p.reason}`.trim()
  }
  const waits = (reason?: string): Container => running({ ready: false, state: { waiting: { ...(reason && { reason }) } } })
  const ended = (exitCode: number, reason: string): Container => running({ ready: false, state: { terminated: { exitCode, reason, finishedAt: ago(1) } } })
  expect(state(item('a'))).toBe('well')
  for (const r of ['ContainerCreating', 'PodInitializing', undefined]) expect(state(item('a', { ready: false, for: 5, containerStatuses: [waits(r)] }))).toBe('starting')
  expect(state(item('a', { ready: false, for: 6, containerStatuses: [waits('ContainerCreating')] }))).toBe('down')
  expect(state(item('a', { ready: false, for: 1, containerStatuses: [waits('ImagePullBackOff')] }))).toBe('down ImagePullBackOff')
  expect(state(item('a', { ready: false, for: 1, containerStatuses: [ended(137, 'OOMKilled')] }))).toBe('down OOMKilled')
  expect(state(item('a', { ready: false, for: 1, containerStatuses: [ended(0, 'Completed')] }))).toBe('starting')
  expect(state(item('a', { ready: false, for: 1, initContainerStatuses: [ended(2, 'Error')], containerStatuses: [waits('PodInitializing')] }))).toBe('down Error')
  // Running again after a fall, it is still down for 10 minutes.
  const fell = (minutes: number, exitCode = 1): Container => running({ restartCount: 1, lastState: { terminated: { exitCode, reason: 'Error', finishedAt: ago(minutes) } } })
  expect([9, 10].map((m) => state(item('a', { containerStatuses: [fell(m)] })))).toEqual(['down Error', 'well'])
  expect(state(item('a', { containerStatuses: [fell(1, 0)] }))).toBe('well')
  // No machine takes it: from its creation, as it has no «Ready» yet.
  const lost = (minutes: number): Item => ({ metadata: { name: 'a', namespace: 'pay', creationTimestamp: ago(minutes) }, status: { phase: 'Pending', conditions: [{ type: 'PodScheduled', status: 'False', reason: 'Unschedulable' }] } })
  expect([4, 6].map((m) => state(lost(m)))).toEqual(['starting Unschedulable', 'down Unschedulable'])
  expect(podOf(lost(4), NOW)).toMatchObject({ container: '', before: false, restarts: 0, since: ago(4) })
  expect(state({ metadata: { name: 'a', namespace: 'pay', creationTimestamp: ago(1) } })).toBe('starting')
  // «Ready» is looked for by its name, and what the cluster has not said yet is not a fall.
  const born = { metadata: { name: 'a', namespace: 'pay', creationTimestamp: ago(1) } }
  expect(state({ ...born, status: { phase: 'Running', conditions: [{ type: 'PodScheduled', status: 'True' }, { type: 'Ready', status: 'False', lastTransitionTime: ago(1) }] } })).toBe('starting')
  expect(podOf({ ...born, status: { initContainerStatuses: [{ name: 'init' }], containerStatuses: [{ name: 'app' }] } }, NOW)).toMatchObject({ state: 'starting', container: 'init', before: false })
  expect(podOf({ ...born, status: { containerStatuses: [{ name: 'app', lastState: { terminated: { exitCode: 1 } } }] } }, NOW)).toMatchObject({ state: 'starting', before: true })
  // The first that it is.
  expect(state(item('a', { ready: false, for: 1, phase: 'Failed', reason: 'Evicted', containerStatuses: [] }))).toBe('down Evicted')
  expect(state(item('a', { ready: false, phase: 'Succeeded', containerStatuses: [ended(0, 'Completed')] }))).toBe('finished')
  expect(state(item('a', { phase: 'Failed' }, { deletionTimestamp: ago(1) }))).toBe('leaving')
})

it('the worst container speaks for its pod', () => {
  const at = (minutes: number, exitCode = 1) => ({ terminated: { exitCode, reason: 'Error', finishedAt: ago(minutes) } })
  const slow = running({ name: 'slow', ready: false })
  const fell = running({ name: 'fell', restartCount: 2, lastState: at(3) })
  const dead = running({ name: 'dead', ready: false, restartCount: 1, state: at(1), lastState: at(4) })
  const stuck = running({ name: 'stuck', ready: false, restartCount: 1, state: { waiting: { reason: 'CrashLoopBackOff' } }, lastState: at(20) })
  const first = running({ name: 'first' })
  const order: Container[] = []
  const said: unknown[] = []
  for (const c of [first, slow, fell, dead, stuck]) {
    order.push(c)
    const p = podOf(item('a', { containerStatuses: order }), NOW)
    said.push([p.container, p.before, p.restarts, p.since])
  }
  // Of one that has just ended its words are its own; of one that waits or runs again, those of the run before.
  expect(said).toEqual([['first', false, 0, ago(60)], ['slow', false, 0, ago(60)], ['fell', true, 2, ago(3)], ['dead', false, 3, ago(1)], ['stuck', true, 4, ago(20)]])
  // Since when it is so, not since an old restart: not ready for 10 minutes, or being closed for one.
  const old = [running({ ready: false, restartCount: 1, lastState: at(4000) })]
  expect(podOf(item('a', { ready: false, for: 10, containerStatuses: old }), NOW)).toMatchObject({ state: 'down', since: ago(10) })
  expect(podOf(item('a', {}, { deletionTimestamp: ago(-1), deletionGracePeriodSeconds: 120 }), NOW)).toMatchObject({ state: 'leaving', since: ago(1) })
  expect(podOf(item('a', {}, { deletionTimestamp: ago(3) }), NOW).since).toBe(ago(3))
  // An old fall of one that runs says nothing of now.
  expect(podOf(item('a', { containerStatuses: [running({ lastState: at(20) })] }), NOW).before).toBe(false)
  const done = running({ name: 'done', ready: false, state: { terminated: { exitCode: 0 } } })
  expect(podOf(item('a', { initContainerStatuses: [done, running({ name: 'init', ready: false })], containerStatuses: [slow] }), NOW).container).toBe('init')
  expect(podOf(item('a', { initContainerStatuses: [done], containerStatuses: [first] }), NOW).container).toBe('first')
})

it('without leave for all the namespaces, its own is read', async () => {
  const forbidden = no('Error from server (Forbidden): pods is forbidden: User "x" cannot list resource "pods" at the cluster scope')
  const run = kube({ 'get pods': (args) => (args.includes('--all-namespaces') ? forbidden : ok(JSON.stringify({ items: [item('web-1')] }))) })
  expect(await pods('shop', run, NOW)).toMatchObject({ only: true, pods: [{ name: 'web-1' }] })
  expect(run.mock.calls.at(-1)![1]).toEqual(['get', 'pods', '-o', 'json', '--context=shop', '--request-timeout=15s'])
  expect(await pods('shop', kube({ 'get pods': forbidden }), NOW)).toEqual({ trouble: 'not-allowed', detail: forbidden.stderr })
  const silent = kube({ 'get pods': no('Unable to connect to the server: dial tcp: i/o timeout\n') })
  expect(await pods('shop', silent, NOW)).toEqual({ trouble: 'silent', detail: 'Unable to connect to the server: dial tcp: i/o timeout' })
  // A warning is not a refusal.
  expect(await pods('shop', kube({ 'get pods': { ...ok('{"items":[]}'), stderr: 'Warning: forbidden' } }), NOW)).toEqual({ only: false, pods: [] })
  expect(silent.mock.calls.filter(([, args]) => args[0] === 'get')).toHaveLength(1)
})

it("one pod's last words and what happened to it", async () => {
  const events = [
    { type: 'Warning', reason: 'BackOff', message: 'Back-off restarting', count: 6, lastTimestamp: ago(1) },
    { type: 'Normal', reason: 'Scheduled', message: 'Assigned', lastTimestamp: null, eventTime: ago(8) },
    { firstTimestamp: ago(4), message: 'Pulled' },
    { reason: 'Odd' }
  ]
  const run = kube({ logs: ok('\u001b[31mstarting\u001b[0m\n\nDB_POOL_MAX is required\n'), 'get events': ok(JSON.stringify({ items: events })) })
  expect(await podDetail('shop', ASK, run)).toEqual({
    lines: ['starting', 'DB_POOL_MAX is required'],
    events: [
      { at: '', bad: false, text: 'Odd', times: 1 },
      { at: ago(8), bad: false, text: 'Scheduled: Assigned', times: 1 },
      { at: ago(4), bad: false, text: 'Pulled', times: 1 },
      { at: ago(1), bad: true, text: 'BackOff: Back-off restarting', times: 6 }
    ]
  })
  expect(run.mock.calls.map(([, args]) => args.join(' '))).toContain('logs api-1 --namespace=pay --container=app --tail=40 --context=shop --request-timeout=15s')
  expect((await podDetail('shop', ASK, kube({ logs: ok('  a\n  \n') }))).lines).toEqual(['  a'])
  // The newest is what is kept, and whole.
  const long = await podDetail('shop', ASK, kube({ logs: ok(`first\n${'😀'.repeat(20_000)}`), 'get events': ok(JSON.stringify({ items: Array.from({ length: 21 }, (_, i) => ({ reason: `r${i}`, lastTimestamp: ago(30 - i) })) })) }))
  expect(long.lines).toEqual(['😀'.repeat(20_000)])
  expect((long.events as { text: string }[]).map((e) => e.text)).toEqual(Array.from({ length: 20 }, (_, i) => `r${i + 1}`))
  // One that fails does not take the other.
  expect(await podDetail('shop', ASK, kube({ logs: no('no such container\n') }))).toEqual({ lines: { why: 'no such container' }, events: [] })
  expect(await podDetail('shop', ASK, kube({ logs: ok(''), 'get events': no('forbidden\n') }))).toEqual({ lines: [], events: { why: 'forbidden' } })
  // A session that has ended is said of both, and asked once.
  const ended = kube({ 'get events': no('Unauthorized\n') })
  expect(await podDetail('shop', ASK, ended)).toEqual({ lines: { why: 'Unauthorized' }, events: { why: 'Unauthorized' } })
  expect(ended.mock.calls.some(([, args]) => args[0] === 'logs')).toBe(false)
  expect(await podDetail('shop', { ...ASK, container: '' }, kube())).toEqual({ lines: [], events: [] })
  expect(await podDetail('shop', ASK, kube({ logs: no('container "app" in pod "api-1" is waiting to start: trying and failing to pull image') }))).toEqual({ lines: [], events: [] })
})

it('why a cluster cannot be read', async () => {
  const why = (stderr: string, code = 1) => troubleOf({ code, stderr })
  expect(why('spawn kubectl ENOENT', 127)).toBe('no-kubectl')
  for (const s of [
    'error: You must be logged in to the server (Unauthorized)',
    'Unable to connect to the server: getting credentials: exec: executable gke-gcloud-auth-plugin failed with exit code 1',
    'Reauthentication failed. Please run: $ gcloud auth login',
    'Error loading SSO Token: Token for x does not exist. aws sso login',
    'The SSO session associated with this profile has expired',
    "Please run 'az login' to setup account",
    'AADSTS70043: The refresh token is no good'
  ])
    expect([s, why(s)]).toEqual([s, 'signed-out'])
  expect(why('Unable to connect to the server: getting credentials: exec: executable gke-gcloud-auth-plugin not found')).toBe('other')
  for (const s of ['Unable to connect to the server: x', 'net/http: request timed out', 'i/o timeout', 'The connection to the server was refused', 'lookup x: no such host', 'context deadline exceeded', 'network is unreachable'])
    expect([s, why(s)]).toEqual([s, 'silent'])
  expect(why('', 124)).toBe('silent')
  expect(why('Error from server (Forbidden): x')).toBe('not-allowed')
  expect(why('something else')).toBe('other')
  expect(why('x509: certificate has expired or is not yet valid')).toBe('other')
  expect(why('The provided token has expired')).toBe('signed-out')

  expect(await clusters(kube())).toEqual({ names: ['shop', '-odd'], current: 'shop' })
  expect(await clusters(kube({ 'config current-context': no('error: current-context is not set') }))).toEqual({ names: ['shop', '-odd'], current: null })
  expect(await clusters(kube({ 'config current-context': ok('gone\n') }))).toEqual({ names: ['shop', '-odd'], current: null })
  expect(await clusters(kube({ 'config get-contexts': ok('') }))).toEqual({ trouble: 'no-cluster', detail: '' })
  expect(await clusters(kube({ 'config get-contexts': no('spawn kubectl ENOENT\n', 127) }))).toEqual({ trouble: 'no-kubectl', detail: 'spawn kubectl ENOENT' })
})

it('the window asks for the pods', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const browse = vi.fn(async () => undefined)
  servePods({ handle: (c: string, f: never) => on.set(c, f) } as never, kube({ logs: ok('hi') }), browse)
  const call = (c: string, ...a: unknown[]) => on.get(`atril:pods:${c}`)!(null, ...a)
  expect(await call('clusters')).toMatchObject({ current: 'shop' })
  expect(await call('list', 'shop')).toEqual({ pods: [], only: false })
  expect(await call('detail', 'shop', ASK)).toEqual({ lines: ['hi'], events: [] })
  await call('install')
  expect(browse).toHaveBeenCalledWith('https://kubernetes.io/docs/tasks/tools/')
})

it('one that may open the browser is not asked again for its pods after a failure', async () => {
  const run = kube({ 'config view': ok(JSON.stringify({ users: [{ user: { exec: { command: 'sign-me-in' } } }] })), 'get pods': no('Unauthorized') })
  for (let i = 0; i < 2; i++) expect(await itemsIn('shop', 'pay', run)).toMatchObject({ trouble: 'signed-out' })
  expect(run.mock.calls.filter(([, args]) => args[0] === 'get')).toHaveLength(1)
})
