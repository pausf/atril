import { expect, it, vi } from 'vitest'
import { asked, check, signIn, wayIn } from './kubelogin'
import { podDetail, pods, podsIn, servePods } from './pods'
import type { Runner, RunResult } from './run'

const ok = (stdout: string): RunResult => ({ code: 0, stdout, stderr: '' })
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })
interface Exec {
  command: string
  args?: string[] | null
  env?: { name: string; value: string }[] | null
}
const LOUD: Exec = { command: 'kubectl-oidc_login', args: ['get-token'] }
const AWS: Exec = { command: 'aws', args: ['eks', 'get-token'] }

/** kubectl and the Terminal: `is.pods` answers the questions to the cluster. */
function mac(exec?: Exec, cluster = 'shop') {
  const is = { pods: ok('{"items":[]}'), view: ok(JSON.stringify({ users: [{ user: exec ? { exec } : { token: 'REDACTED' } }] })), terminal: ok('') }
  const run = vi.fn<Runner>(async (cmd, args) => {
    if (cmd === 'osascript') return is.terminal
    if (args[1] === 'get-contexts') return ok(`${cluster}\n`)
    if (args[1] === 'current-context') return ok(cluster)
    return args[1] === 'view' ? is.view : is.pods
  })
  const typed = () => run.mock.calls.filter(([cmd]) => cmd === 'osascript').map(([, args]) => /do script "(.*)"$/.exec(args.at(-1)!)![1])
  const questions = () => run.mock.calls.filter(([cmd, args]) => cmd === 'kubectl' && args[0] !== 'config').length
  return { is, run, typed, questions }
}
const served = (run: Runner) => {
  const all: Record<string, (...args: unknown[]) => unknown> = {}
  servePods({ handle: (channel: string, f: (...args: unknown[]) => unknown) => void (all[channel] = f) } as never, run, vi.fn())
  return (channel: string, ...args: unknown[]) => Promise.resolve(all[`atril:pods:${channel}`]!({}, ...args))
}

it('each program has its way in', async () => {
  const way = async (exec?: Exec, cluster = 'shop') => {
    const { command, quiet } = await wayIn(cluster, mac(exec, cluster).run)
    return [command, quiet]
  }
  expect(await way({ command: '/opt/sdk/bin/gke-gcloud-auth-plugin' })).toEqual(['gcloud auth login', true])
  expect(await way(AWS)).toEqual(['aws sso login', true])
  const env = [{ name: 'AWS_REGION', value: 'eu' }, { name: 'AWS_PROFILE', value: 'team' }]
  expect(await way({ ...AWS, env })).toEqual(["aws sso login --profile='team'", true])
  expect(await way({ command: 'aws', args: ['--profile', 'mine', 'eks'], env })).toEqual(["aws sso login --profile='mine'", true])
  expect(await way({ command: 'aws', args: ['eks', '--profile=a=b'] })).toEqual(["aws sso login --profile='a=b'", true])
  expect(await way({ ...AWS, env: env.slice(0, 1) })).toEqual(['aws sso login', true])
  expect(await way({ command: 'aws', args: null, env: null })).toEqual(['aws sso login', true])
  expect(await way({ command: 'aws', args: ['--profile', "x'; id"] })).toEqual([null, true])
  const az = (over: Partial<Exec>): Exec => ({ command: 'kubelogin', args: ['get-token'], ...over })
  for (const over of [{ args: ['--login', 'azurecli'] }, { args: ['-l', 'azurecli'] }, { args: ['--login=azurecli'] }, { env: [{ name: 'AAD_LOGIN_METHOD', value: 'azurecli' }] }]) expect(await way(az(over))).toEqual(['az login', true])
  const itself = ["kubectl get pods --context='shop'", false]
  expect([await way(az({})), await way(az({ args: ['--login', 'devicecode'] })), await way(LOUD)]).toEqual([itself, itself, itself])
  expect(await way({ command: 'other', args: ['--login', 'azurecli'] })).toEqual(itself)
  expect(await way(LOUD, "a'b")).toEqual([null, false])
  // The kubeconfig is never written down anywhere.
  const { run } = mac(AWS)
  await wayIn('shop', run)
  expect(run.mock.calls).toEqual([['kubectl', ['config', 'view', '--minify', '--context=shop', '-o', 'json'], { timeoutMs: 20_000, secret: true }]])
  // A token, no user, or what cannot be read.
  expect(await way()).toEqual([null, true])
  for (const view of [ok('{"users":null}'), ok('{"users":[{}]}'), no('broken'), ok('odd')]) {
    const m = mac(AWS)
    m.is.view = view
    expect(await wayIn('shop', m.run)).toEqual({ command: null, quiet: true })
  }
})

it('the Terminal opens with a name that can do nothing else', async () => {
  const m = mac({ ...AWS, env: [{ name: 'AWS_PROFILE', value: 'my team; id $(x)' }] })
  await served(m.run)('sign-in', 'shop')
  expect(m.typed()).toEqual(["aws sso login --profile='my team; id $(x)'"])
  for (const cluster of ['other', 7, '--x']) await expect(served(m.run)('sign-in', cluster)).rejects.toThrow('unknown cluster')
  expect(m.typed()).toHaveLength(1)
  for (const bad of ["a'b", 'a\nb', 'a\u0007b', 'a\u009bb']) {
    const n = mac({ command: 'aws', args: ['--profile', bad] })
    await expect(signIn('shop', n.run)).rejects.toThrow('Atril no sabe cómo iniciar sesión en shop.')
    expect(n.typed()).toEqual([])
  }
  await expect(signIn('shop', mac().run)).rejects.toThrow('Atril no sabe')
  m.is.terminal = no('Not authorised to send Apple events\nmore')
  await expect(signIn('shop', m.run)).rejects.toThrow(/^Not authorised to send Apple events$/)
})

it('a cluster that knows who asks is in', async () => {
  const m = mac(AWS)
  const ask = (pressed?: unknown) => served(m.run)('check', 'shop', pressed)
  expect(await ask()).toBe('in')
  expect(m.run.mock.calls.at(-1)![1]).toEqual(['get', 'pods', '-o', 'name', '--context=shop', '--request-timeout=15s'])
  m.is.pods = no('pods is forbidden')
  expect(await ask()).toBe('in')
  m.is.pods = no('Unauthorized')
  expect(await ask()).toEqual({ trouble: 'signed-out', detail: 'Unauthorized', way: 'back' })
  // Of one that is quiet, only an ended session is mended by signing in.
  m.is.pods = no('connection refused')
  expect(await ask()).toEqual({ trouble: 'silent', detail: 'connection refused' })
  const token = mac()
  token.is.pods = no('Unauthorized')
  expect(await served(token.run)('check', 'shop')).toEqual({ trouble: 'signed-out', detail: 'Unauthorized' })

  const loud = mac(LOUD)
  const askLoud = (pressed?: unknown) => served(loud.run)('check', 'shop', pressed)
  expect([await askLoud(), await askLoud('yes'), loud.questions()]).toEqual(['unasked', 'unasked', 0])
  expect([await askLoud(true), await askLoud(), loud.questions()]).toEqual(['in', 'in', 1])
  await expect(served(loud.run)('check', 'other', true)).rejects.toThrow('unknown cluster')
})

it('one that may open the browser is not asked twice', async () => {
  const m = mac(LOUD)
  m.is.pods = no('connection refused')
  const wrong = { trouble: 'silent', detail: 'connection refused', way: 'press' }
  const list = (pressed?: unknown) => served(m.run)('list', 'shop', pressed)
  expect(await list()).toEqual(wrong)
  const asks = m.questions()
  expect([await list(), await list('yes'), await pods('shop', m.run), await podsIn('shop', 'pay', m.run, 0), await check('shop', m.run, false, vi.fn())]).toEqual(Array(5).fill(wrong))
  const why = { why: 'connection refused' }
  expect(await podDetail('shop', { ns: 'pay', name: 'api', container: 'app' }, m.run)).toEqual({ lines: why, events: why })
  expect(m.questions()).toBe(asks)
  m.is.pods = ok('{"items":[]}')
  expect(await list(true)).toEqual({ pods: [], only: false })
  expect(await list()).toEqual({ pods: [], only: false })
  // Two at once are one question: the second waits, and is given the same.
  const two = mac(LOUD)
  two.is.pods = no('Unauthorized')
  const both = await Promise.all([pods('shop', two.run), podDetail('shop', { ns: 'pay', name: 'api', container: 'app' }, two.run), podsIn('shop', 'pay', two.run, 0)])
  expect([both[0], both[2], two.questions()]).toEqual([{ trouble: 'signed-out', detail: 'Unauthorized', way: 'press' }, both[0], 1])
  // Nor is one that does not answer asked for the lines too; one that did, and grumbles, is.
  const api = { ns: 'pay', name: 'api', container: 'app' }
  const mute = mac(AWS)
  mute.is.pods = no('connection refused')
  expect(await podDetail('shop', api, mute.run)).toEqual({ lines: why, events: why })
  expect(mute.questions()).toBe(1)
  mute.is.pods = { ...ok('{"items":[]}'), stderr: 'W: the certificate has expired' }
  expect(await podDetail('shop', api, mute.run)).toEqual({ lines: ['{"items":[]}'], events: [] })
  // One that breaks does not hold the next.
  await expect(asked('shop', two.run, true, () => Promise.reject(new Error('odd')))).rejects.toThrow('odd')
  expect(await asked('shop', two.run, true, async () => ({ fine: true }))).toEqual({ fine: true })
  // Not being allowed is no failure, and one that is quiet is always asked.
  m.is.pods = no('pods is forbidden')
  await list()
  const after = m.questions()
  await list()
  expect(m.questions()).toBeGreaterThan(after)
  const quiet = mac(AWS)
  const question = vi.fn(async () => ({ trouble: 'signed-out' as const, detail: '' }))
  await asked('shop', quiet.run, false, question)
  await asked('shop', quiet.run, false, question)
  expect(question).toHaveBeenCalledTimes(2)
})
