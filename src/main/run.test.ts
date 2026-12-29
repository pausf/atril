import { ChildProcess } from 'node:child_process'
import { describe, expect, it, vi } from 'vitest'
import { run } from './run'

describe('runner', () => {
  it('input reaches stdin and a timeout kills', async () => {
    // `cat` only exits once stdin is closed: a hang here means the input was never closed.
    const echoed = await run('cat', [], { input: 'diff --git a/x b/x\n+ñ\n', timeoutMs: 5_000 })
    expect(echoed).toEqual({ code: 0, stdout: 'diff --git a/x b/x\n+ñ\n', stderr: '' })

    // Callers that pass neither keep the old behaviour.
    expect((await run('sh', ['-c', 'echo ok'])).stdout).toBe('ok\n')

    const started = Date.now()
    const slept = await run('sleep', ['30'], { timeoutMs: 200 })
    expect(slept.code).toBe(124)
    expect(Date.now() - started).toBeLessThan(5_000)
  })

  it('a read out of time is told to stop so it can clean up', async () => {
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
    const kill = vi.spyOn(ChildProcess.prototype, 'kill')
    const polite = run('sleep', ['60'], { timeoutMs: 10, killSignal: 'SIGTERM' })
    const other = run('sleep', ['60'], { timeoutMs: 10 })
    await vi.advanceTimersByTimeAsync(10)
    expect([(await polite).code, (await other).code]).toEqual([124, 124])
    expect(kill.mock.calls).toEqual([['SIGTERM'], ['SIGKILL']])
    vi.useRealTimers()
    vi.restoreAllMocks()
  })
})

it('a letter cut between two pieces of a long answer arrives whole', async () => {
  const long = `x${'ñ'.repeat(200_000)}`
  const say = `process.stdout.write('x' + 'ñ'.repeat(200_000)); process.stderr.write('x' + 'ñ'.repeat(200_000))`
  const r = await run(process.execPath, ['-e', say])
  expect([r.stdout === long, r.stderr === long]).toEqual([true, true])
})
