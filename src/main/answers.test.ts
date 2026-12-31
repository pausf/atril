import { expect, it, vi } from 'vitest'
import * as allowed from './allowed'
import { serveAnswers } from './answers'
import * as status from './status'
import * as subagent from './tell'

vi.mock('./allowed', () => ({ allowed: vi.fn(), askAgain: vi.fn() }))
vi.mock('./status', () => ({ composeAgent: vi.fn(), answerLanded: vi.fn(), backgroundOf: vi.fn() }))
vi.mock('./tell', () => ({ tellSubagent: vi.fn() }))

it('the window reaches what answers an agent', () => {
  const by = new Map<string, (...args: unknown[]) => unknown>()
  const run = vi.fn()
  serveAnswers({ handle: (channel, f) => void by.set(channel, f as never) }, run)
  const call = (name: string, ...args: unknown[]): unknown => by.get(`atril:status:${name}`)!({}, ...args)
  expect([...by.keys()]).toEqual(['status:compose', 'status:tell', 'status:answer', 'chat:aside', 'status:background', 'status:allowed', 'status:askAgain'].map((n) => `atril:${n}`))
  for (const [name, does, given, got] of [
    ['compose', status.composeAgent, ['w1', 'go'], ['w1', 'go', run]],
    // What is no text is nothing to say.
    ['compose', status.composeAgent, [5, { a: 1 }], ['5', '', run]],
    // With a subagent, it is for that one alone.
    ['compose', subagent.tellSubagent, ['w1', 'go', 's1'], ['w1', 's1', 'go', run]],
    ['tell', subagent.tellSubagent, ['w1', 's1', 'go'], ['w1', 's1', 'go', run]],
    ['tell', subagent.tellSubagent, [5, 6, null], ['5', '6', '', run]],
    ['answer', status.answerLanded, ['w1', { allow: true }], ['w1', { allow: true }, run]],
    ['background', status.backgroundOf, ['w1'], ['atril-w1']],
    ['allowed', allowed.allowed, ['w1'], ['w1']],
    ['askAgain', allowed.askAgain, ['w1', 'pnpm test'], ['w1', 'pnpm test']]
  ] as const) {
    vi.mocked(does as () => unknown).mockReturnValueOnce('said')
    expect(call(name, ...given), name).toBe('said')
    expect(vi.mocked(does as () => unknown).mock.lastCall).toEqual(got)
  }
  // One message, one session: the work's agent hears nothing of what goes to its subagent.
  expect(status.composeAgent).toHaveBeenCalledTimes(2)
})
