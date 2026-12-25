import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createCost, dayOf } from './cost'
import { serveSpend, spendOf } from './spend'
import { cleanTmp, tmp } from './test-helpers'

interface U { input?: number; output?: number; write?: number; read?: number }
const NOW = new Date(2026, 11, 24, 12)
/** Local, as the person counts days. */
const on = (day: number, h = 10): string => new Date(2026, 11, day, h).toISOString()
const line = (id: string, at: string | null, u: U, model = 'claude-opus-5-6'): string =>
  JSON.stringify({ type: 'assistant', ...(at !== null && { timestamp: at }), message: { id, model, usage: { input_tokens: u.input ?? 0, output_tokens: u.output ?? 0, cache_creation_input_tokens: u.write ?? 0, cache_read_input_tokens: u.read ?? 0 } } }) + '\n'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})
const talk = (session: string, lines: string[]): void => {
  writeFileSync(join(home, `${session}.jsonl`), lines.join(''))
  writeFileSync(join(home, 'transcripts', session), join(home, `${session}.jsonl`))
}
const works = (...ids: string[]): void =>
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: ids.map((id) => ({ id, repoId: 'demo', branch: `feat/${id}`, ...(id === 'aaaaaaa2' && { title: 'Export orders' }), path: `/r/${id}`, mode: 'worktree', session: `atril-${id}`, baseCommit: 'c', agent: 'claude', paneId: '%1' })) }))
const closed = (...lines: object[]): void => writeFileSync(join(home, 'history.jsonl'), lines.map((l) => JSON.stringify({ repoId: 'demo', mode: 'worktree', closedAt: 1, cost: null, ...l }) + '\n').join(''))

describe('spending', () => {
  it('each message counts in its own day by what it was', async () => {
    talk('s1', [
      // Written again after midnight: it stays in the day it was first said.
      line('m1', on(23, 23), { input: 100, output: 10, write: 1000, read: 5000 }),
      line('m1', on(24, 0), { input: 100, output: 10, write: 1000, read: 5000 }),
      line('m2', on(24), { output: 1_000_000 }),
      line('m3', on(24), { input: 7 }, 'claude-next-9'),
      line('m4', null, { input: 1 }),
      line('m5', 'yesterday', { input: 1 })
    ])
    const days = await createCost({ emit: () => {} }).daysFor('s1')
    expect(Object.keys(days!)).toEqual(['2026-12-23', '2026-12-24'])
    expect(days!['2026-12-23']).toEqual({ reread: 5000, fresh: 1100, written: 10, usd: expect.closeTo((100 * 4 + 10 * 20 + 1000 * 5 + 5000 * 0.2) / 1e6, 12), unpriced: false })
    expect(days!['2026-12-24']).toEqual({ reread: 0, fresh: 7, written: 1_000_000, usd: 20, unpriced: true })
    expect(await createCost({ emit: () => {} }).daysFor('nobody')).toBeNull()
    // A day of prices nobody knows has none.
    talk('s2', [line('n1', on(24), { input: 7 }, 'claude-next-9')])
    expect((await createCost({ emit: () => {} }).daysFor('s2'))!['2026-12-24']).toEqual({ reread: 0, fresh: 7, written: 0, usd: null, unpriced: true })
    expect(dayOf(new Date(2026, 0, 5, 0, 1))).toBe('2026-01-05')
  })

  it('today and the week add up the open works and the closed ones', async () => {
    works('aaaaaaa1', 'aaaaaaa2', 'aaaaaaa3')
    talk('atril-aaaaaaa1', [line('a1', on(24), { input: 100 }), line('a2', on(18), { output: 1000 }), line('a3', on(17), { output: 9999 })])
    talk('atril-aaaaaaa2', [line('b1', on(20), { read: 50 })])
    const day = { reread: 0, fresh: 0, written: 0, usd: null, unpriced: false }
    closed(
      { branch: 'feat/old', change: 'add-x', days: { '2026-12-24': { ...day, reread: 300, usd: 1 }, '2026-12-17': { ...day, written: 5, usd: 9 } } },
      { branch: 'feat/old', change: 'add-x', days: { '2026-12-24': { ...day, written: 40, unpriced: true } } },
      { branch: 'feat/plain', days: { '2026-12-19': { ...day, fresh: 60 } } },
      { branch: 'feat/before' },
      // Lines somebody wrote by hand: none is a day.
      ...[{ reread: 'x' }, { reread: 5, usd: null }, { ...day, reread: 'x' }, { ...day, fresh: 5, usd: 'x' }, null].map((d) => ({ branch: 'feat/odd', days: { '2026-12-24': d } }))
    )
    const { today, week } = await spendOf(createCost({ emit: () => {} }), NOW)
    expect(today).toEqual({
      reread: 300,
      fresh: 100,
      written: 40,
      usd: expect.closeTo(1.0004, 9),
      unpriced: true,
      works: [
        { name: 'add-x', tokens: 300 },
        { id: 'aaaaaaa1', name: 'feat/aaaaaaa1', tokens: 100 },
        { name: 'add-x', tokens: 40 }
      ]
    })
    expect(week).toMatchObject({ reread: 350, fresh: 160, written: 1040, unpriced: true })
    expect(week.usd).toBeCloseTo(1.0004 + 0.02 + 0.00001, 9)
    expect(week.works).toEqual([{ id: 'aaaaaaa1', name: 'feat/aaaaaaa1', tokens: 1100 }, { name: 'add-x', tokens: 300 }, { name: 'feat/plain', tokens: 60 }, { id: 'aaaaaaa2', name: 'Export orders', tokens: 50 }, { name: 'add-x', tokens: 40 }])

    // What the window asks, at the clock of now.
    const told = new Map<string, (e: unknown, id?: unknown) => unknown>()
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    serveSpend({ handle: (name: string, fn: never) => void told.set(name, fn) } as never, createCost({ emit: () => {} }))
    expect(await told.get('atril:cost:spend')!(null)).toEqual({ today, week })
    expect(await told.get('atril:cost:get')!(null, 'aaaaaaa2')).toMatchObject({ tokens: 50 })
    expect(await told.get('atril:cost:context')!(null, 'nobody')).toBeNull()
    vi.useRealTimers()

    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [] }))
    writeFileSync(join(home, 'history.jsonl'), '')
    expect((await spendOf(createCost({ emit: () => {} }), NOW)).today).toEqual({ reread: 0, fresh: 0, written: 0, usd: null, unpriced: false, works: [] })
  })

  it('closing a work keeps its last seven days', async () => {
    vi.useFakeTimers({ now: NOW, toFake: ['Date'] })
    try {
      const { historyEntry } = await import('./history')
      const rec = { id: 'aaaaaaa1', repoId: 'demo', branch: 'feat/x', path: join(home, 'none'), mode: 'worktree' as const, session: 'atril-aaaaaaa1', baseCommit: 'c' }
      const run = async () => ({ code: 1, stdout: '', stderr: '' })
      talk('atril-aaaaaaa1', [line('a1', on(24), { input: 100 }), line('a2', on(18), { output: 1000 }), line('a3', on(17), { output: 9999 })])
      expect(Object.keys((await historyEntry(rec as never, run)).days!)).toEqual(['2026-12-24', '2026-12-18'])
      talk('atril-aaaaaaa1', [line('a3', on(17), { output: 9999 })])
      expect(await historyEntry(rec as never, run)).not.toHaveProperty('days')
    } finally {
      vi.useRealTimers()
    }
  })
})
