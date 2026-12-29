import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { home, kill, open, SLEEP, useStatus } from '../../test/status-harness'

useStatus()

const running = (session: string): void => {
  mkdirSync(join(home, 'subagents'), { recursive: true })
  writeFileSync(join(home, 'subagents', `${session}.json`), JSON.stringify({ entries: [{ id: 'a1', type: 'Plan', startedAt: 1 }, { id: 'a2', type: 'Plan', startedAt: 1, endedAt: 2 }] }))
}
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

  it('one that has finished is not written to', async () => {
    const ws = await open(SLEEP)
    running(ws.session)
    const { tellSubagent } = await import('./tell')
    expect(await tellSubagent(ws.id, 'a2', 'hi')).toEqual(ENDED)
    expect(await tellSubagent(ws.id, '../a1', 'hi')).toEqual(ENDED)
    expect(await tellSubagent('nobody', 'a1', 'hi')).toEqual(ENDED)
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
