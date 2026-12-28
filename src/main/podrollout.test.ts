import { expect, it, vi } from 'vitest'
import { rolloutOf, rollouts, rolloutsIn } from './podrollout'
import type { Runner, RunResult } from './run'

const NOW = Date.parse('2026-12-27T12:00:00Z')
const ago = (minutes: number): string => new Date(NOW - minutes * 60_000).toISOString()
const ok = (o: unknown): RunResult => ({ code: 0, stdout: JSON.stringify(o), stderr: '' })
const no = (stderr: string): RunResult => ({ code: 1, stdout: '', stderr })
type Numbers = { replicas?: number; updatedReplicas?: number; unavailableReplicas?: number }
const item = (name: string, reason: string | null, numbers: Numbers = {}, { status = 'True', at = ago(1) as string | null, wants = 3 } = {}) => ({
  metadata: { name, namespace: 'pay', annotations: { a: 'hush' } },
  spec: { replicas: wants, template: { env: 'hush' } },
  status: { ...numbers, conditions: [{ type: 'Available', status: 'False', reason: 'Other', lastUpdateTime: ago(99) }, ...(reason === null ? [] : [{ type: 'Progressing', status, reason, message: 'hush', lastTransitionTime: ago(60), ...(at && { lastUpdateTime: at }) }])] }
})

function kube(answers: Record<string, RunResult>, user: object = {}) {
  const asked: string[] = []
  const run = vi.fn<Runner>(async (_cmd, args) => {
    const line = args.join(' ')
    if (line === 'config get-contexts -o name') return { code: 0, stdout: 'shop\n', stderr: '' }
    if (args[0] === 'config') return ok({ users: [{ user }] })
    asked.push(line)
    return answers[args[2]!] ?? no('not expected')
  })
  return { run, asked }
}

it('how a deployment goes', () => {
  const state = (...a: Parameters<typeof item>) => rolloutOf(item(...a), NOW)?.state
  for (const reason of ['NewReplicaSetCreated', 'FoundNewReplicaSet', 'ReplicaSetUpdated', 'DeploymentResumed']) expect(state('api', reason, { replicas: 3, updatedReplicas: 3 }), reason).toBe('going')
  expect(state('api', 'ProgressDeadlineExceeded', {}, { status: 'False' })).toBe('stuck')
  expect(state('api', 'ReplicaSetCreateError', {}, { status: 'False' })).toBe('stuck')
  expect(state('api', 'DeploymentPaused', {}, { status: 'Unknown' })).toBe('paused')
  // Done is done, whatever its pods do afterwards.
  expect(state('api', 'NewReplicaSetAvailable', { replicas: 1, updatedReplicas: 1, unavailableReplicas: 3 })).toBe('done')
  expect(state('api', null, { replicas: 3, updatedReplicas: 2 })).toBe('going')
  expect(state('api', null, { replicas: 4, updatedReplicas: 3 })).toBe('going')
  expect(state('api', null, { replicas: 3, updatedReplicas: 3 })).toBeUndefined()
  expect(state('api', null)).toBe('going')
  expect(state('api', null, {}, { wants: 0 })).toBeUndefined()
  // Just made, the cluster has not said anything of it.
  expect(rolloutOf({ metadata: { name: 'api', namespace: 'pay' } }, NOW)).toEqual({ ns: 'pay', name: 'api', state: 'going', total: 1, updated: 0, silent: 0, since: '' })
})

it('what is being deployed', async () => {
  const items = [
    item('api', 'ReplicaSetUpdated', { replicas: 4, updatedReplicas: 2, unavailableReplicas: 1 }),
    item('web', 'NewReplicaSetAvailable', { replicas: 3, updatedReplicas: 3 }, { at: ago(4.9) }),
    item('old', 'NewReplicaSetAvailable', { replicas: 3, updatedReplicas: 3 }, { at: ago(5) }),
    item('cola', 'DeploymentPaused', {}, { status: 'Unknown', at: null })
  ]
  const said = [
    { ns: 'pay', name: 'api', state: 'going', total: 3, updated: 2, silent: 1, since: ago(1) },
    { ns: 'pay', name: 'web', state: 'done', total: 3, updated: 3, silent: 0, since: ago(4.9) },
    { ns: 'pay', name: 'cola', state: 'paused', total: 3, updated: 0, silent: 0, since: ago(60) }
  ]
  const all = kube({ '--all-namespaces': ok({ items }) })
  expect(await rollouts('shop', all.run, NOW)).toEqual(said)
  expect(all.asked).toEqual(['get deployments --all-namespaces -o json --context=shop --request-timeout=15s'])
  const own = kube({ '--all-namespaces': no('deployments is forbidden'), '-o': ok({ items }) })
  expect(await rollouts('shop', own.run, NOW)).toEqual(said)
  expect(own.asked).toHaveLength(2)
  // A warning beside a good answer is no refusal.
  const warned = kube({ '--all-namespaces': { ...ok({ items }), stderr: 'Warning: x is forbidden' } })
  expect(await rollouts('shop', warned.run, NOW)).toEqual(said)
  expect(warned.asked).toHaveLength(1)
  const one = kube({ '--namespace=pay': ok({ items }) })
  expect(await rolloutsIn('shop', 'pay', one.run, NOW)).toEqual(said)
  expect(one.asked).toEqual(['get deployments --namespace=pay -o json --context=shop --request-timeout=15s'])
  await expect(rollouts('other', all.run, NOW)).rejects.toThrow('unknown cluster')
})

it('deployments that cannot be read are none', async () => {
  const loud = { exec: { command: 'kubelogin' } }
  for (const [why, times] of [['deployments is forbidden', 2], ['something else', 2], ['Unauthorized', 1], ['connection refused', 1]] as const) {
    const k = kube({ '--namespace=pay': no(why), '--all-namespaces': no(why), '-o': no(why) }, loud)
    expect(await rolloutsIn('shop', 'pay', k.run, NOW), why).toBeUndefined()
    // P51: a cluster that failed is not asked again by itself, and only those two are failures of the cluster.
    expect(await rolloutsIn('shop', 'pay', k.run, NOW), why).toBeUndefined()
    expect(k.asked, why).toHaveLength(times)
    expect(await rollouts('shop', k.run, NOW), why).toEqual([])
  }
  // Only a refusal is worth asking again for one's own.
  for (const why of ['something else', 'connection refused']) {
    const k = kube({ '--all-namespaces': no(why) })
    await rollouts('shop', k.run, NOW)
    expect(k.asked, why).toHaveLength(1)
  }
  // Of one namespace, one's own is not another try.
  const k = kube({ '--namespace=pay': no('forbidden') })
  await rolloutsIn('shop', 'pay', k.run, NOW)
  expect(k.asked).toHaveLength(1)
})
