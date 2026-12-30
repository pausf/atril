import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it, vi } from 'vitest'
import { home, kill, open, SLEEP, useStatus } from '../../test/status-harness'

useStatus()

const stored = (session: string, body: string): void => {
  mkdirSync(join(home, 'subagents'), { recursive: true })
  writeFileSync(join(home, 'subagents', `${session}.json`), body)
}
const running = (session: string, ...more: string[]): void => stored(session, JSON.stringify({ entries: [...['a1', ...more].map((id) => ({ id, type: 'Plan', startedAt: 1 })), { id: 'a2', type: 'Plan', startedAt: 1, endedAt: 2 }] }))
const kept = (session: string, agent: string): string[] => {
  const dir = join(home, 'tell', session, agent)
  return existsSync(dir) ? readdirSync(dir).sort().map((f) => readFileSync(join(dir, f), 'utf8')) : []
}
const ENDED = { error: 'Ese subagente ya ha terminado.', ended: true }

describe('writing to a subagent', () => {
  it('a message waits for its subagent', async () => {
    const ws = await open(SLEEP)
    running(ws.session)
    const { tellSubagent } = await import('./tell')
    expect(await tellSubagent(ws.id, 'a1', '  first\u0001 line\r\nsecond  ')).toEqual({ ok: true })
    expect(await tellSubagent(ws.id, 'a1', 'then this')).toEqual({ ok: true })
    expect(kept(ws.session, 'a1')).toEqual(['first line\nsecond', 'then this'])
    expect(await tellSubagent(ws.id, 'a1', ' \n ')).toEqual({ error: 'No hay nada que enviar.' })
    expect(kept(ws.session, 'a1')).toHaveLength(2)
  }, 30000)

  it('messages of one instant keep their order', async () => {
    const ws = await open(SLEEP)
    running(ws.session)
    const { tellSubagent } = await import('./tell')
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now())
    const lines = Array.from({ length: 11 }, (_, i) => `line ${i}`)
    for (const line of lines) await tellSubagent(ws.id, 'a1', line)
    clock.mockRestore()
    expect(kept(ws.session, 'a1')).toEqual(lines)
  }, 30000)

  it('one that has finished is not written to', async () => {
    const ws = await open(SLEEP)
    // A running id that names another folder is refused too.
    running(ws.session, '../up', 'up/..')
    const { tellSubagent } = await import('./tell')
    expect(await tellSubagent(ws.id, '../up', 'hi')).toEqual(ENDED)
    expect(await tellSubagent(ws.id, 'up/..', 'hi')).toEqual(ENDED)
    expect(await tellSubagent(ws.id, 'a2', 'hi')).toEqual(ENDED)
    expect(await tellSubagent(ws.id, '../a1', 'hi')).toEqual(ENDED)
    expect(await tellSubagent('nobody', 'a1', 'hi')).toEqual(ENDED)
    stored(ws.session, 'not json')
    expect(await tellSubagent(ws.id, 'a1', 'hi')).toEqual(ENDED)
    running(ws.session)
    kill(ws)
    expect(await tellSubagent(ws.id, 'a1', 'hi')).toEqual(ENDED)
    expect(existsSync(join(home, 'tell'))).toBe(false)
  }, 30000)

  it('one too long is refused whole', async () => {
    const ws = await open(SLEEP)
    running(ws.session)
    const { tellSubagent } = await import('./tell')
    expect(await tellSubagent(ws.id, 'a1', 'x'.repeat(10_001))).toEqual({ error: 'Es demasiado largo: como mucho 10.000 caracteres.' })
    expect(existsSync(join(home, 'tell'))).toBe(false)
    expect(await tellSubagent(ws.id, 'a1', ` ${'x'.repeat(10_000)} `)).toEqual({ ok: true })
  }, 30000)
})
