import { appendFileSync, chmodSync, mkdirSync, rmSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createCost } from './cost'
import { cleanTmp, tmp } from './test-helpers'

interface U { input?: number; output?: number; write?: number; read?: number }
const answer = (u: U, model = 'claude-opus-4-5'): string =>
  JSON.stringify({
    type: 'assistant',
    message: {
      model,
      role: 'assistant',
      content: [{ type: 'text', text: 'x' }],
      usage: { input_tokens: u.input ?? 0, output_tokens: u.output ?? 0, cache_creation_input_tokens: u.write ?? 0, cache_read_input_tokens: u.read ?? 0 }
    }
  }) + '\n'
const boundary = JSON.stringify({ type: 'system', subtype: 'compact_boundary', content: 'Conversation compacted' }) + '\n'
const user = JSON.stringify({ type: 'user', message: { role: 'user', content: 'hola' } }) + '\n'

describe('context', () => {
  let home: string
  beforeEach(() => {
    home = tmp()
    process.env['ATRIL_HOME'] = home
  })
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })

  const listed = (session: string, ...paths: string[]): void => {
    mkdirSync(join(home, 'transcripts'), { recursive: true })
    writeFileSync(join(home, 'transcripts', session), paths.join('\n') + '\n')
  }
  const records = (...ws: { id: string; session: string }[]): void =>
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: ws.map((w) => ({ ...w, repoId: 'demo', branch: `b-${w.id}`, mode: 'worktree', path: home, baseCommit: 'abc', agent: 'claude', paneId: '%1' })) }))

  it("the context is the newest answer's input in the tail", async () => {
    const dir = tmp()
    const old = join(dir, 'old.jsonl')
    const now = join(dir, 'now.jsonl')
    writeFileSync(old, answer({ input: 190_000 }))
    // The newest listed transcript wins; output tokens never count; a missing field counts 0.
    writeFileSync(now, answer({ input: 100, write: 1000, read: 140_000, output: 50_000 }) + user + JSON.stringify({ type: 'assistant', message: { usage: { input_tokens: 10, cache_read_input_tokens: 'many' } } }) + '\n' + answer({}) + user)
    // A subagent's transcript is its own context.
    mkdirSync(join(dir, 'now', 'subagents'), { recursive: true })
    writeFileSync(join(dir, 'now', 'subagents', 'agent-1.jsonl'), answer({ input: 199_000 }))
    listed('s1', old, now)
    const c = createCost({ emit: () => {} })
    expect(await c.contextFor('s1')).toEqual({ tokens: 10, window: 200_000, percent: 0 })
    appendFileSync(now, answer({ input: 2, write: 1000, read: 155_000 }))
    expect(await c.contextFor('s1')).toEqual({ tokens: 156_002, window: 200_000, percent: 78 })

    // A compact boundary after the last answer: no reading until the next answer.
    appendFileSync(now, boundary)
    expect(await c.contextFor('s1')).toBeNull()
    appendFileSync(now, answer({ input: 5, read: 20_000 }))
    expect(await c.contextFor('s1')).toEqual({ tokens: 20_005, window: 200_000, percent: 10 })

    // Only the last MiB is read: an answer before it is not found.
    const big = join(dir, 'big.jsonl')
    writeFileSync(big, answer({ input: 150_000 }) + JSON.stringify({ type: 'user', message: { content: 'y'.repeat(1_100_000) } }) + '\n')
    listed('s2', big)
    expect(await c.contextFor('s2')).toBeNull()
    // The cut line at the start of the tail is skipped, the whole ones after it are read.
    appendFileSync(big, answer({ input: 1, read: 170_000 }))
    expect(await c.contextFor('s2')).toEqual({ tokens: 170_001, window: 200_000, percent: 85 })

    // Nothing listed, a listed file that is missing.
    expect(await c.contextFor('none')).toBeNull()
    listed('s3', join(dir, 'gone.jsonl'))
    expect(await c.contextFor('s3')).toBeNull()
  })

  it('the window is 1M only when the model or the usage says so', async () => {
    const dir = tmp()
    const a = join(dir, 'a.jsonl')
    writeFileSync(a, answer({ read: 300_000 }, 'claude-sonnet-4-5[1m]'))
    listed('a', a)
    const c = createCost({ emit: () => {} })
    expect(await c.contextFor('a')).toEqual({ tokens: 300_000, window: 1_000_000, percent: 30 })

    // The model alone says 1M even under 200k.
    const b = join(dir, 'b.jsonl')
    writeFileSync(b, answer({ read: 150_000 }, 'claude-sonnet-4-5[1m]'))
    listed('b', b)
    expect((await c.contextFor('b'))?.window).toBe(1_000_000)

    // Usage above 200k in the tail says 1M, and the session keeps it after compacting.
    const d = join(dir, 'd.jsonl')
    writeFileSync(d, answer({ read: 250_000 }) + answer({ read: 180_000 }))
    listed('d', d)
    expect(await c.contextFor('d')).toEqual({ tokens: 180_000, window: 1_000_000, percent: 18 })
    writeFileSync(d, answer({ read: 50_000 }))
    expect((await c.contextFor('d'))?.window).toBe(1_000_000)
    // A fresh Atril has not seen it: 200k.
    expect((await createCost({ emit: () => {} }).contextFor('d'))?.window).toBe(200_000)

    // Floor, at most 100.
    const e = join(dir, 'e.jsonl')
    writeFileSync(e, answer({ read: 139_999 }))
    listed('e', e)
    expect((await c.contextFor('e'))?.percent).toBe(69)
    writeFileSync(e, answer({ read: 200_000 }))
    expect((await c.contextFor('e'))?.percent).toBe(100)
  })

  it('the reading is pushed only when it changes', async () => {
    const dir = tmp()
    const t = join(dir, 't.jsonl')
    writeFileSync(t, answer({ read: 150_000 }))
    listed('atril-aaaaaaa1', t)
    records({ id: 'aaaaaaa1', session: 'atril-aaaaaaa1' }, { id: 'aaaaaaa2', session: 'atril-aaaaaaa2' })
    const pushed: [string, unknown][] = []
    const c = createCost({ emit: () => {}, emitContext: (id, r) => pushed.push([id, r]) })
    await c.refresh()
    expect(pushed).toEqual([['aaaaaaa1', { percent: 75, window: 200_000 }]])
    // Same percent from other tokens: nothing new.
    appendFileSync(t, answer({ read: 150_500 }))
    await c.refresh()
    expect(pushed).toHaveLength(1)
    appendFileSync(t, answer({ read: 185_000 }))
    await c.refresh()
    expect(pushed[1]).toEqual(['aaaaaaa1', { percent: 92, window: 200_000 }])
    appendFileSync(t, boundary)
    await c.refresh()
    expect(pushed[2]).toEqual(['aaaaaaa1', null])
    expect(await c.context('aaaaaaa1')).toBeNull()
    appendFileSync(t, answer({ read: 185_000 }))
    expect(await c.context('aaaaaaa1')).toEqual({ percent: 92, window: 200_000 })
    expect(await c.context('nope')).toBeNull()
  })

  it('a conversation with nothing new is not read again', async () => {
    const dir = tmp()
    const [a, b] = [join(dir, 'a.jsonl'), join(dir, 'b.jsonl')]
    /** As long as any other of six figures: only the date tells them apart. */
    const put = (file: string, read: number, at = 1000): void => {
      writeFileSync(file, answer({ read }))
      utimesSync(file, at, at)
    }
    put(a, 100_000)
    listed('s1', a)
    records({ id: 'aaaaaaa1', session: 's1' }, { id: 'aaaaaaa2', session: 's9' })
    const pushed: unknown[] = []
    const c = createCost({ emit: () => {}, emitContext: (_id, r) => pushed.push(r?.percent) })
    await c.refresh()
    put(a, 120_000)
    // Neither the poll nor who asks reads it.
    await c.refresh()
    expect([pushed, await c.context('aaaaaaa1')]).toEqual([[50], { percent: 50, window: 200_000 }])
    // Another date, with the same size.
    put(a, 120_000, 2000)
    await c.refresh()
    expect([pushed, await c.context('aaaaaaa1')]).toEqual([[50, 60], { percent: 60, window: 200_000 }])
    // Another size, with the same date.
    writeFileSync(a, answer({ read: 90_000 }))
    utimesSync(a, 2000, 2000)
    expect((await c.contextFor('s1'))?.percent).toBe(45)
    // Another file, with the same size and date.
    put(a, 100_000)
    expect((await c.contextFor('s1'))?.percent).toBe(50)
    put(b, 140_000)
    listed('s1', a, b)
    expect((await c.contextFor('s1'))?.percent).toBe(70)
    // Another conversation keeps its own.
    listed('s2', a)
    expect((await c.contextFor('s2'))?.percent).toBe(50)
    expect((await c.contextFor('s1'))?.percent).toBe(70)

    // That there is no answer is kept too.
    const none = '\n'.repeat(answer({ read: 100_000 }).length)
    writeFileSync(b, none)
    utimesSync(b, 3000, 3000)
    expect(await c.contextFor('s1')).toBeNull()
    put(b, 100_000, 3000)
    expect(await c.contextFor('s1')).toBeNull()

    // One that could not be read is read as soon as it can, with nothing new in it.
    put(b, 160_000, 4000)
    chmodSync(b, 0)
    expect(await c.contextFor('s1')).toBeNull()
    chmodSync(b, 0o644)
    expect((await c.contextFor('s1'))?.percent).toBe(80)

    // A work that is closed leaves nothing kept: another with its session is read.
    listed('s1', a)
    put(a, 100_000)
    records({ id: 'aaaaaaa1', session: 's1' }, { id: 'aaaaaaa2', session: 's9' })
    await c.refresh()
    records({ id: 'aaaaaaa2', session: 's2' })
    await c.refresh()
    put(a, 160_000)
    expect((await c.contextFor('s1'))?.percent).toBe(80)
    // Its file gone, it tells nothing.
    rmSync(a)
    expect(await c.contextFor('s1')).toBeNull()
  })
})
