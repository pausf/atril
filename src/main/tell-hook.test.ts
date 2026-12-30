import { existsSync, readdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { tmp } from './test-helpers'
import { fireIn, home, running, stop, useHook } from '../../test/hook-harness'

useHook()

const step = (agent: string | undefined, event = 'PostToolUse'): [string, object] => [event, { tool_name: 'Bash', tool_input: { command: 'ls' }, ...(agent && { agent_id: agent }) }]
const left = (session: string, agent: string): string[] => {
  const dir = join(home, 'tell', session, agent)
  return existsSync(dir) ? readdirSync(dir) : []
}
const said = (out: string): { hookSpecificOutput?: { hookEventName: string; additionalContext: string }; decision?: string; reason?: string } | null => (out ? JSON.parse(out) : null)
const FROM = 'The person wrote this to you from Atril while you were working:'

describe('what the person wrote to a subagent', () => {
  it('the message is handed over at the next step of its subagent only', async () => {
    const { session, outs } = await fireIn([step(undefined), step('r2'), step('r1'), step('r1'), step('r2', 'PostToolUseFailure')], {
      entries: [running(1), running(2)],
      tell: { r1: ['first', 'second'] }
    })
    expect(outs.map(said)).toEqual([null, null, { hookSpecificOutput: { hookEventName: 'PostToolUse', additionalContext: `${FROM}\n\nfirst\n\nsecond` } }, null, null])
    expect(left(session, 'r1')).toEqual([])
    const failed = await fireIn([step('r2'), step('r1', 'PostToolUseFailure')], { entries: [running(1)], tell: { r1: ['only'] } })
    expect(failed.outs.map(said)).toEqual([null, { hookSpecificOutput: { hookEventName: 'PostToolUseFailure', additionalContext: `${FROM}\n\nonly` } }])
  }, 60000)

  it('one about to end goes on with it', async () => {
    const { session, outs, file } = await fireIn([stop('r1', 'explorer')], { entries: [running(1), running(2)], tell: { r1: ['wait, one more'] } })
    expect(outs.map(said)).toEqual([{ decision: 'block', reason: `${FROM}\n\nwait, one more` }])
    expect(left(session, 'r1')).toEqual([])
    expect(file?.entries?.map((e) => e.endedAt)).toEqual([undefined, undefined])
    const none = await fireIn([stop('r1', 'explorer')], { entries: [running(1)] })
    expect(none.outs).toEqual([''])
    expect(none.file?.entries?.[0]?.endedAt).toEqual(expect.any(Number))
  }, 60000)

  it('what a cut subagent never read reaches the agent', async () => {
    const entries = [{ ...running(1), endedAt: 200, description: 'unused' }, running(2)]
    const prompt: [string, object] = ['UserPromptSubmit', { prompt: 'go on' }]
    const { session, outs } = await fireIn([prompt, prompt], { entries, tell: { r1: ['check the dates'], r2: ['still running'], gone: ['lost one'] } })
    expect(said(outs[0]!)).toEqual({
      hookSpecificOutput: {
        hookEventName: 'UserPromptSubmit',
        additionalContext: 'The person wrote these from Atril to subagents that ended before reading them:\n\nTo «gone»: lost one\n\nTo «explorer»: check the dates'
      }
    })
    expect(outs[1]).toBe('')
    expect([left(session, 'r1'), left(session, 'gone'), left(session, 'r2').length]).toEqual([[], [], 1])
  }, 60000)

  it('one cut without a word is known by its own log, or by a session older than this one', async () => {
    const log = (...lines: object[]): string => {
      const file = join(tmp(), 'agent.jsonl')
      writeFileSync(file, lines.map((l) => JSON.stringify(l) + '\n').join(''))
      return file
    }
    const cut = { type: 'user', message: { role: 'user', content: [{ type: 'text', text: '[Request interrupted by user]' }] } }
    const entries = [
      { ...running(1), transcript: log({ type: 'assistant' }, cut) },
      // It went on after it.
      { ...running(2), transcript: log(cut, { type: 'assistant' }) },
      { ...running(3), startedAt: 100 },
      { ...running(4), transcript: '/nowhere/agent.jsonl' }
    ]
    const { session, outs, file } = await fireIn([['UserPromptSubmit', { prompt: 'go on' }]], { entries, tell: { r1: ['one'], r2: ['two'], r3: ['three'], r4: ['four'] } })
    expect(said(outs[0]!)?.hookSpecificOutput?.additionalContext).toBe('The person wrote these from Atril to subagents that ended before reading them:\n\nTo «explorer»: one\n\nTo «explorer»: three')
    expect(['r1', 'r2', 'r3', 'r4'].map((id) => left(session, id).length)).toEqual([0, 1, 0, 1])
    // Nor are they listed as running any more.
    expect(file?.entries?.map((e) => e.id)).toEqual(['r2', 'r4'])
  }, 60000)
})
