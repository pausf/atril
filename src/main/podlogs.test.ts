import { expect, it, vi } from 'vitest'
import type { PodLogs } from '../preload/api'
import { podLogs, readingOf, shapeOf } from './podlogs'
import type { Runner, RunResult } from './run'

const NOW = Date.parse('2026-12-27T12:00:00Z')
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })
const said = (...lines: string[]): RunResult => ({ code: 0, stdout: lines.map((l) => `${l}\n`).join(''), stderr: '' })
/** As kubectl writes it with --prefix and --timestamps. */
const line = (pod: string, at: string, text: string, container = 'app'): string => `[pod/${pod}/${container}] 2026-12-27T${at}${/[Z+]/.test(at) ? '' : 'Z'} ${text}`
const item = (name: string, { of = 'api', born = '2026-12-27T10:00:00Z', restarts = 0 } = {}) => ({
  metadata: { name, namespace: 'pay', creationTimestamp: born, ownerReferences: [{ kind: 'StatefulSet', name: of, controller: true }] },
  status: { phase: 'Running', containerStatuses: [{ name: 'app', ready: true, restartCount: restarts, state: { running: {} } }] }
})

function kube(items: object[] | RunResult, logs: Record<string, RunResult>, user: object = {}) {
  const asked: string[] = []
  let [now, most] = [0, 0]
  const run = vi.fn<Runner>(async (_cmd, args) => {
    const text = args.join(' ')
    if (text === 'config get-contexts -o name') return said('shop')
    if (args[0] === 'config') return { code: 0, stdout: JSON.stringify({ users: [{ user }] }), stderr: '' }
    asked.push(text)
    most = Math.max(most, ++now)
    await Promise.resolve()
    now--
    if (args[0] === 'get') return Array.isArray(items) ? { code: 0, stdout: JSON.stringify({ items }), stderr: '' } : items
    return logs[`${args[1]}${args.includes('--previous') ? ' before' : ''}`] ?? said()
  })
  const ask = (more: { of?: unknown; ns?: unknown; cluster?: unknown; minutes?: unknown; find?: unknown; pressed?: unknown } = {}) => {
    const { cluster, ns, of, minutes, find, pressed } = { cluster: 'shop', ns: 'pay', of: 'StatefulSet/api', minutes: 60, find: undefined, pressed: undefined, ...more }
    return podLogs(cluster, ns, of, minutes, find, pressed, run, NOW)
  }
  return { run, asked, ask, most: () => most }
}
const texts = (r: PodLogs | object): string[] => (r as PodLogs).lines.map((l) => l.text)

it('the lines of every pod of a service', async () => {
  const many = Array.from({ length: 12 }, (_, i) => item(`api-${i}`, { born: `2026-12-27T10:${10 + i}:00Z` }))
  const k = kube([...many, item('web-0', { of: 'web' }), item('api-old', { born: '2026-12-27T11:00:00Z', restarts: 1 })], {})
  const r = await k.ask({ minutes: 15 })
  expect(k.asked[0]).toBe('get pods --namespace=pay -o json --context=shop --request-timeout=15s')
  const rest = ' --namespace=pay --all-containers --prefix --timestamps --ignore-errors --since=15m --tail=2001'
  const end = ' --context=shop --request-timeout=15s'
  expect(k.asked.slice(1).sort()).toEqual([`logs api-old${rest} --previous${end}`, ...['old', 11, 10, 9, 8, 7, 6, 5, 4, 3].map((n) => `logs api-${n}${rest}${end}`)].sort())
  expect(k.most()).toBe(3)
  expect(r).toEqual({ pods: 13, read: 10, more: false, wrong: [], kinds: 0, groups: [], lines: [] })
  for (const minutes of [15, 60, 360]) expect(await k.ask({ minutes })).toHaveProperty('lines')

  k.run.mockClear()
  for (const bad of [{ ns: '--all' }, { ns: 3 }, { of: 'api' }, { of: 'StatefulSet/-x' }, { of: ['StatefulSet/api'] }, { ns: 'pay x' }, { of: '--x=StatefulSet/api' }, { of: 'StatefulSet/api x' }, { minutes: 5 }, { minutes: '60' }]) await expect(k.ask(bad), JSON.stringify(bad)).rejects.toThrow('not a service')
  expect(k.run).not.toHaveBeenCalled()
  await expect(k.ask({ cluster: 'other' })).rejects.toThrow('unknown cluster')
})

it('it is one question that a press repeats', async () => {
  const loud = { exec: { command: 'kubelogin', args: ['get-token'] } }
  const k = kube(no('Unable to connect to the server: timeout'), {}, loud)
  expect(await k.ask()).toMatchObject({ trouble: 'silent' })
  await k.ask()
  expect(k.asked).toHaveLength(1)
  await k.ask({ pressed: true })
  expect(k.asked).toHaveLength(2)
})

it('what a service said in order', async () => {
  const k = kube([item('api-0', { restarts: 2 }), item('api-1')], {
    'api-0': said(line('api-0', '11:00:01.5', 'third'), line('api-0', '11:00:02', '\u001b[31mfifth\u001b[0m'), line('api-0', '11:00:02', 'sixth', 'proxy'), line('api-0', '11:00:03', '')),
    'api-0 before': said(line('api-0', '10:59:59.123456789', 'first')),
    'api-1': said(line('api-1', '12:00:01.05+01:00', 'second'), line('api-1', '11:00:01.51', `fourth ${'x'.repeat(3000)}`))
  })
  const r = (await k.ask()) as PodLogs
  expect(texts(r).map((x) => x.slice(0, 6).trim())).toEqual(['first', 'second', 'third', 'fourth', 'fifth', 'sixth'])
  expect(r.lines[0]).toEqual({ at: '2026-12-27T10:59:59.123456789Z', pod: 'api-0', text: 'first' })
  expect(r.lines[3]!.text).toHaveLength(2000)
  expect([r.pods, r.read, r.more, r.wrong]).toEqual([2, 2, false, []])

  // As Windows ends them, with nothing after the date, blank, and what is not a line of a pod.
  const odd = (await kube([item('api-0')], { 'api-0': said(line('api-0', '11:00:00', 'one\r'), line('api-0', '11:00:01', '10 %\r20 %'), '[pod/api-0/app] 2026-12-27T11:00:02Z', line('api-0', '11:00:03', '  \t'), `noise ${line('api-0', '11:00:04', 'inside')}`) }).ask()) as PodLogs
  expect([texts(odd), odd.wrong]).toEqual([['one', '10 %\r20 %'], []])

  // Only the last ones, and it is said, of one container and of all.
  const lots = (pod: string, n: number, container = 'app', of = 0) => Array.from({ length: n }, (_, i) => line(pod, `11:${String(10 + of)}:00.${String(i).padStart(5, '0')}`, `${container} ${i}`, container))
  const one = (await kube([item('api-0')], { 'api-0': said(...lots('api-0', 2001), ...lots('api-0', 2000, 'proxy', 1)) }).ask()) as PodLogs
  expect([one.more, one.lines.length, one.lines[0]!.text, one.lines[2000]!.text]).toEqual([true, 4000, 'app 1', 'proxy 0'])
  const exact = (await kube([item('api-0')], { 'api-0': said(...lots('api-0', 2000)) }).ask()) as PodLogs
  expect([exact.more, exact.lines.length]).toEqual([false, 2000])
  const five = Array.from({ length: 6 }, (_, i) => `api-${i}`)
  const all = (await kube(five.map((n) => item(n)), Object.fromEntries(five.map((n, i) => [n, said(...lots(n, 2000, 'app', i))]))).ask()) as PodLogs
  expect([all.more, all.lines.length, all.lines[0]!.pod]).toEqual([true, 10_000, 'api-1'])
  const fit = (await kube(five.slice(1).map((n) => item(n)), Object.fromEntries(five.map((n, i) => [n, said(...lots(n, 2000, 'app', i))]))).ask()) as PodLogs
  expect([fit.more, fit.lines.length]).toEqual([false, 10_000])
})

it('what cannot be read does not take the rest', async () => {
  const denied = 'error: pods "api-1" is forbidden: User "me" cannot get resource "pods/log"'
  const k = kube([item('api-0', { restarts: 1 }), item('api-1'), item('api-2'), item('api-3')], {
    'api-0': said(line('api-0', '11:00:00', 'well'), 'error: container "job" in pod "api-0" is waiting to start: PodInitializing'),
    'api-0 before': said('error: previous terminated container "app" in pod "api-0" not found'),
    'api-1': said(denied),
    'api-2': said('error: container "app" in pod "api-2" is waiting to start: ContainerCreating'),
    'api-3': no(denied)
  })
  const r = (await k.ask()) as PodLogs
  expect([texts(r), r.pods, r.read, r.wrong]).toEqual([['well'], 4, 2, [denied]])
  // Some of a pod is something, and why the rest is missing is said.
  const half = (await kube([item('api-0')], { 'api-0': said(line('api-0', '11:00:00', 'well'), denied) }).ask()) as PodLogs
  expect([texts(half), half.read, half.wrong]).toEqual([['well'], 1, [denied]])

  // One that says nothing has been read.
  expect(await kube([item('api-0'), item('api-1')], { 'api-1': no(denied) }).ask()).toMatchObject({ pods: 2, read: 1, wrong: [denied] })
  expect(await kube([item('api-0'), item('api-1')], { 'api-0': said(denied), 'api-1': no(denied) }).ask()).toEqual({ trouble: 'not-allowed', detail: denied })
  expect(await kube(no('Unable to connect to the server: timeout'), {}).ask()).toMatchObject({ trouble: 'silent' })
  expect(await kube([], {}).ask()).toEqual({ pods: 0, read: 0, more: false, wrong: [], kinds: 0, groups: [], lines: [] })
})

it('what counts as an error', () => {
  const yes = [
    ...['level_name', 'levelname', 'severity', 'level', 'lvl', 'log.level'].map((k) => JSON.stringify({ [k]: 'crit' })), '{"level":"p500","msg":"an error"}', '{"level":"500p","msg":"an error"}',
    '{"time":"x","level":"error","msg":"no pool"}', '{"severity": "CRITICAL"}', '{"levelname":"ERROR"}', '{"lvl":"fatal"}', '{"level":50,"msg":"pino"}', '{"message":"monolog","level":400,"level_name":"ERROR"}', 'level=err msg=x', 'time=1 level=panic',
    'ERROR could not connect', '[error] 7#7: upstream', 'app.CRITICAL: Uncaught', 'an error', 'Fatal: out of memory', 'panic: runtime', 'php ALERT now', 'EMERGENCY x',
    'java.lang.NullPointerException: x', 'ValueError: 3', 'Uncaught Exception', 'App\\Pay\\CardException in x', '{"error":"timeout"}', 'level=high error',
    'ERROR:  null value in column "id" violates not-null constraint', 'java.lang.NullPointerException: null', 'TypeError: null is not an object', 'KeyError: 0', 'error: none of the brokers are available', 'ERROR: 0 rows updated, expected 1',
    'java.io.IOException: Broken pipe', 'PDOException: SQLSTATE[HY000]', 'OSError: [Errno 28]', 'EOFError', 'ERROR invalid isolation level: 3', 'ERROR could not set level: info', 'ERROR cannot apply log level=debug', '{"ctx":{"level":3},"level":"error","msg":"x"}', '2026-12-27 10:00:00.1 at="a b" level=error', '{"log.level":"error"}', '{"a":1} error',
    `{"message":"Payment declined","context":"${'x'.repeat(2100)}","level":400}`
  ]
  const not = [
    '{"level":"info","msg":"retry after error"}', 'level=warning msg="error once"', '{"level":30,"msg":"error"}', '{"level":100,"msg":"error"}', '{"level":300,"msg":"fatal"}', '{"level":"debug","error":"x"}',
    'terrors', 'error_count 3', 'GET /error 200', 'GET /api/error/3', 'error-page.html', '0 errors', '0 error', 'no error', 'without error', 'errors=0', 'error=0', 'error: null', '"error":null', '"error":""', '"error": false,', 'lastError: none', 'a critical alert was sent', 'onError(3)', 'ErrorBoundary', 'all well', '2026-12-27T10:00:00Z level=info msg="error once"', 'a="b c" level=info error', '{"levelname":"INFO","msg":"error"}', 'error=0 retries=3', '{"lastError":"x","level":"warn"}', 'error: null, status 3'
  ]
  expect(yes.filter((l) => !readingOf(l).bad)).toEqual([])
  expect(not.filter((l) => readingOf(l).bad)).toEqual([])
  expect(readingOf('null')).toEqual({ bad: false, says: 'null' })
  expect(readingOf('😀 well').says).toBe('😀 well')
  // One that is long is not slow.
  const from = performance.now()
  for (const c of ['a', '0', 'error=', '"', ' ', 'a1-', 'a=b=c ', 'a="b" ', '1 2:', 'Aa', '{"']) readingOf(c.repeat(2000 / c.length))
  expect(performance.now() - from).toBeLessThan(500)
})

it('the same error is one', async () => {
  for (const moves of ['2026-12-27T10:00:00.123Z', '2026-12-27 10:00:00+01:00', '2026-12-27T10:00:00-0130', '6f1c2a34-9b1d-4c55-8a77-0123456789ab', '0x7ffe', '4bf92f3577b34da6', 'fe80::1:2a', '10.0.0.1:5432', '12', 'api-0']) expect(shapeOf(`a ${moves} b`, 'api-0'), moves).toBe('a # b')
  for (const [a, b] of [
    ['error in 12 ms', 'error in 3.5 ms'],
    ['error 2026-12-27T10:00:00.123Z x', 'error 2026-12-26 09:01:02,5 x'],
    ['error of 6f1c2a34-9b1d-4c55-8a77-0123456789ab', 'error of 7f1c2a34-9b1d-4c55-8a77-0123456789ac'],
    ['error at 0x7ffe', 'error at 0xa1'],
    ['error to 10.0.0.1:5432', 'error to 10.0.12.7:80'],
    ['error to fe80::1:2a', 'error to fe81::3:4b'],
    ['error trace 4bf92f3577b34da6', 'error trace 00f067aa0ba902b7'],
    ['error key Zk3xQpLmNoRsTuVwXyZa', 'error key Yk4xQpLmNoRsTuVwXyZbcd'],
    ['{"error":"x","id":"a8098c1a"}', '{"error":"x","id":"b8098c1f"}'],
    ['error in api-0', 'error in api-1']
  ] as const)
    expect(shapeOf(a, 'api-0'), a).toBe(shapeOf(b, 'api-1'))
  for (const [a, b] of [['error in "orders"', 'error in "payments"'], ['error deadbeef', 'error feedface'], ['error in Cafe::add', 'error in Cafe::dec'], ['error of pay-service-v2-orders', 'error of buy-service-v2-orders']] as const) expect(shapeOf(a, 'p'), a).not.toBe(shapeOf(b, 'p'))

  const k = kube([item('api-0'), item('api-1')], {
    'api-0': said(
      line('api-0', '11:00:01', '\tat nobody.knows'),
      line('api-0', '11:00:02', 'ERROR no pool 1'),
      line('api-0', '11:00:03', '  at old'),
      line('api-0', '11:00:05', 'ERROR once'),
      line('api-0', '11:00:06', 'fine'),
      line('api-0', '11:00:07', '  of the fine one'),
      line('api-0', '11:00:07.5', ' [ERROR] Command failed'),
      line('api-0', '11:00:07.6', '         so it did, error'),
      line('api-0', '11:00:09', '{"level":"error","message":"no card","id":4}')
    ),
    'api-1': said(
      line('api-1', '11:00:04', 'ERROR no pool 2'),
      line('api-1', '11:00:04', 'other', 'proxy'),
      line('api-1', '11:00:04.5', '\tat Pool.take(Error.java:3)'),
      line('api-1', '11:00:04.6', 'Caused by: java.net.ConnectException'),
      ...Array.from({ length: 40 }, (_, i) => line('api-1', `11:00:04.7${10 + i}`, ` at n${i}`))
    )
  })
  const { groups } = (await k.ask()) as PodLogs
  expect(groups.map((g) => [g.says, g.times, g.pods, g.first, g.last])).toEqual([
    ['ERROR no pool 2', 2, 2, '2026-12-27T11:00:02Z', '2026-12-27T11:00:04Z'],
    ['no card', 1, 1, '2026-12-27T11:00:09Z', '2026-12-27T11:00:09Z'],
    [' [ERROR] Command failed', 1, 1, '2026-12-27T11:00:07.5Z', '2026-12-27T11:00:07.5Z'],
    ['ERROR once', 1, 1, '2026-12-27T11:00:05Z', '2026-12-27T11:00:05Z']
  ])
  expect(groups[2]!.trace).toEqual(['         so it did, error'])
  expect(groups[1]!.text).toBe('{"level":"error","message":"no card","id":4}')
  expect([groups[0]!.trace.length, ...groups[0]!.trace.slice(0, 3)]).toEqual([30, '\tat Pool.take(Error.java:3)', 'Caused by: java.net.ConnectException', ' at n0'])
  expect(groups[3]!.trace).toEqual([])

  const word = (i: number): string => String.fromCharCode(97 + (i % 26), 97 + Math.floor(i / 26))
  const lots = (await kube([item('api-0')], { 'api-0': said(...Array.from({ length: 60 }, (_, i) => line('api-0', `11:00:${10 + (i % 50)}`, `error ${word(i)}`)), line('api-0', '11:59:00', '{"level":"error","msg":7}')) }).ask()) as PodLogs
  expect([lots.kinds, lots.groups.length, lots.groups[0]!.says]).toEqual([61, 50, '{"level":"error","msg":7}'])
  // Cut, its message is whole.
  const long = (await kube([item('api-0')], { 'api-0': said(line('api-0', '11:00:00', `{"msg":"no card","context":"${'x'.repeat(3000)}","level":"error"}`), line('api-0', '11:00:01', `ERROR ${'x'.repeat(1993)}😀`)) }).ask()) as PodLogs
  expect(long.groups.map((g) => [g.says.slice(0, 8), g.text.length])).toEqual([['ERROR xx', 1999], ['no card', 2000]])
})

it('another AI gets the last ones that have a text', async () => {
  const lines = Array.from({ length: 300 }, (_, i) => line('api-0', `11:00:00.${String(i).padStart(3, '0')}`, i % 2 ? `Odd ${i}` : `ERROR even`))
  const k = kube([item('api-0')], { 'api-0': said(...lines) })
  const all = (await k.ask({ find: '' })) as PodLogs
  expect([all.lines.length, all.lines[0]!.text, all.groups[0]!.times, Object.keys(all).at(-1)]).toEqual([200, 'ERROR even', 150, 'lines'])
  const odd = (await k.ask({ find: 'odd' })) as PodLogs
  expect([odd.lines.length, odd.lines[0]!.text, odd.groups[0]!.times]).toEqual([150, 'Odd 1', 150])
  expect(((await k.ask({ find: 'ODD 29' })) as PodLogs).lines.map((l) => l.text)).toEqual(['Odd 29', 'Odd 291', 'Odd 293', 'Odd 295', 'Odd 297', 'Odd 299'])
})

it('what kubectl says in place of the lines is why they are missing', async () => {
  const gone = 'unable to retrieve container logs for containerd://0123abc'
  const k = kube([item('api-0', { restarts: 1 }), item('api-1')], { 'api-0': said(`[pod/api-0/app] ${gone}`, line('api-0', '11:00:00', 'well', 'proxy')), 'api-0 before': said(`[pod/api-0/app] ${gone}`), 'api-1': said() })
  const r = (await k.ask()) as PodLogs
  expect([texts(r), r.wrong, r.read]).toEqual([['well'], [gone], 2])
  const before = (await kube([item('api-0', { restarts: 1 })], { 'api-0 before': said(`[pod/api-0/app] ${gone}`) }).ask()) as PodLogs
  expect([before.lines, before.wrong]).toEqual([[], []])
})

it('one that cannot be read now is still told by what it said before', async () => {
  const r = (await kube([item('api-0', { restarts: 1 })], { 'api-0': no('Error from server: refused\n'), 'api-0 before': said(line('api-0', '11:00:00', 'ERROR the reason')) }).ask()) as PodLogs
  expect([texts(r), r.pods, r.read, r.wrong]).toEqual([['ERROR the reason'], 1, 0, ['Error from server: refused']])
})

it('a session that ends stops the rest, and only that is of the cluster', async () => {
  const loud = { exec: { command: 'kubelogin', args: ['get-token'] } }
  const five = Array.from({ length: 5 }, (_, i) => item(`api-${i}`, { born: `2026-12-27T10:1${9 - i}:00Z` }))
  const out = kube(five, Object.fromEntries(five.map((_, i) => [`api-${i}`, no('error: You must be logged in to the server (Unauthorized)')])), loud)
  expect(await out.ask()).toMatchObject({ trouble: 'signed-out' })
  expect(out.asked).toHaveLength(2)
  await out.ask()
  expect(out.asked).toHaveLength(2)

  // One that does not answer for its lines says nothing of the cluster: it is asked again.
  const slow = kube([item('api-0')], { 'api-0': { code: 124, stdout: '', stderr: '' } }, loud)
  expect(await slow.ask()).toEqual({ trouble: 'silent', detail: 'kubectl: 124' })
  await slow.ask()
  expect(slow.asked).toHaveLength(4)
})
