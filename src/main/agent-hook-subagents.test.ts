import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { agent, finished, fireIn, home, NOW, running, start, stateOf, stop, useHook } from '../../test/hook-harness'

useHook()

describe('subagents hook', () => {
  it('a subagent start records its transcript', async () => {
    const t = '/x/sess.jsonl'
    const { session, file } = await fireIn(
      [
        start('a1', 'explorer', { transcript_path: t }),
        start('a2', 'Plan', { transcript_path: '/x/sess.txt' }),
        start('a3', 'Plan', { transcript_path: 7 }),
        start('a4', 'Plan')
      ],
      { entries: [], pending: [{ type: 'explorer', description: 'viejo', at: NOW() }] }
    )
    expect(file?.entries?.map((e) => [e.id, e.type, e.transcript])).toEqual([
      ['a1', 'explorer', '/x/sess/subagents/agent-a1.jsonl'],
      ['a2', 'Plan', undefined],
      ['a3', 'Plan', undefined],
      ['a4', 'Plan', undefined]
    ])
    for (const e of file!.entries!) expect(e.startedAt).toBeGreaterThanOrEqual(NOW() - 20)
    // The leftover pending queue is gone at the next write; no description comes from the hook.
    expect(file?.pending).toBeUndefined()
    expect(file?.entries?.every((e) => e.description === undefined)).toBe(true)
    expect(readFileSync(join(home, 'subagents', `${session}.json`), 'utf8')).not.toContain('SECRET')

    // A PreToolUse never writes the file; the Agent call still counts as working and as activity.
    const pre = await fireIn([agent('explorer', { description: 'T5 paginación' }), agent('x', {}, 'Task')])
    expect(pre.file).toBeUndefined()
    expect(JSON.parse(readFileSync(join(home, 'state', `${pre.session}.json`), 'utf8')).state).toBe('working')
    expect(readFileSync(join(home, 'activity', `${pre.session}.jsonl`), 'utf8')).toContain('Lanzando un subagente: T5 paginación')
  }, 30000)

  it('the hook keeps where the transcript is', async () => {
    const pointer = (session: string): string | undefined => {
      const file = join(home, 'transcripts', session)
      return existsSync(file) ? readFileSync(file, 'utf8') : undefined
    }
    // Any event carries it, a subagent one too; only the path is written, never the rest of the payload.
    const t = join(home, 'claude', 'sess.jsonl')
    const sub = await fireIn([start('a1', 'explorer', { transcript_path: t })])
    expect(pointer(sub.session)).toBe(`${t}\n`)
    // One line per transcript, added when new (a resumed session gets a second); the rest leave it as it is.
    const kept = await fireIn([
      ['UserPromptSubmit', { prompt: 'SECRET-PROMPT', transcript_path: '/x/first.jsonl' }],
      ['Stop', { transcript_path: '/x/first.jsonl', last_assistant_message: 'SECRET-LAST' }],
      ['PreToolUse', { tool_name: 'Bash', tool_input: { command: 'ls' }, transcript_path: '/x/third.txt' }],
      ['PostToolUse', { tool_name: 'Bash', transcript_path: 7 }],
      ['Notification', { message: 'hola' }],
      ['UserPromptSubmit', { prompt: 'sigue', transcript_path: '/x/second.jsonl' }],
      ['Stop', { transcript_path: '/x/first.jsonl' }]
    ])
    expect(pointer(kept.session)).toBe('/x/first.jsonl\n/x/second.jsonl\n')
    expect(pointer(kept.session)).not.toContain('SECRET')
    expect(readdirSync(join(home, 'transcripts')).sort()).toEqual([kept.session, sub.session].sort())
    // No path at all: no file.
    const none = await fireIn([['Stop', {}], ['UserPromptSubmit', { prompt: 'x', transcript_path: 'a.txt' }]])
    expect(pointer(none.session)).toBeUndefined()
  }, 60000)

  it('subagent events never change the agent state', async () => {
    const idle = await fireIn([start('a1', 'explorer'), start('x', ''), stop('zz', 'explorer'), stop('a1', '')])
    expect(idle.file?.entries?.map((e) => [e.id, e.endedAt])).toEqual([['a1', undefined]])
    // Neither event writes the state file (it stays as main wrote it, W1162) or an activity line.
    expect(stateOf(idle.session)).toEqual({ state: 'idle', at: expect.any(Number) })
    expect(existsSync(join(home, 'activity'))).toBe(false)

    const done = await fireIn([start('a1', 'explorer'), stop('a1', 'explorer')])
    const [e] = done.file!.entries!
    expect(e?.endedAt).toBeGreaterThanOrEqual(e!.startedAt)
    const raw = readFileSync(join(home, 'subagents', `${done.session}.json`), 'utf8')
    expect(raw).not.toContain('SECRET')
    expect(stateOf(done.session)).toEqual({ state: 'idle', at: expect.any(Number) })
  }, 30000)

  it('the subagent list stays bounded', async () => {
    // A new prompt drops what finished and keeps the running ones.
    const prompt = await fireIn([['UserPromptSubmit', { prompt: 'sigue' }]], { entries: [finished(1), running(1), finished(2), running(2)] })
    expect(prompt.file?.entries?.map((e) => e.id)).toEqual(['r1', 'r2'])

    // 20 entries is the ceiling: the oldest finished goes, never a running one.
    const full = await fireIn([start('new', 'explorer')], { entries: [...Array.from({ length: 18 }, (_, i) => finished(i)), running(1), running(2)] })
    expect(full.file?.entries).toHaveLength(20)
    expect(full.file?.entries?.map((e) => e.id)).not.toContain('f0')
    expect(full.file?.entries?.map((e) => e.id)).toContain('f1')
    expect(full.file?.entries?.map((e) => e.id).slice(-3)).toEqual(['r1', 'r2', 'new'])

    // More than 20 running is kept as is.
    const busy = await fireIn([start('new', 'explorer')], { entries: Array.from({ length: 22 }, (_, i) => running(i)) })
    expect(busy.file?.entries).toHaveLength(23)

    // Nothing pending is kept any more.
    expect(busy.file?.pending).toBeUndefined()
  }, 60000)
})
