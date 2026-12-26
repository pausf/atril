import { chmodSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import { afterEach, beforeEach, expect, it } from 'vitest'
import type { KeptAnswer, KeptMessage } from '../preload/api'
import { serveKept } from './kept'
import { cleanTmp, tmp } from './test-helpers'

let home: string
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

function serve() {
  const on = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>()
  serveKept({ handle: (ch: string, h: never) => void on.set(ch, h) } as unknown as Pick<IpcMain, 'handle'>)
  return {
    list: (id: unknown) => on.get('atril:chat:kept')!(null, id) as Promise<KeptMessage[]>,
    keep: (id: unknown, m: unknown, yes: unknown) => on.get('atril:chat:keep')!(null, id, m, yes) as Promise<KeptAnswer>
  }
}
const m = (id: string, at = '2026-12-26T10:00:00.000Z', text = id): KeptMessage => ({ id, at, who: 'agent', text })
const file = (id = 'w1'): string => join(home, 'kept', `${id}.json`)

it('what is kept is there after closing Atril', async () => {
  const s = serve()
  expect(await s.list('w1')).toEqual([])
  expect(await s.keep('w1', m('a'), true)).toEqual({ kept: [m('a')] })
  const later = { ...m('b', '2026-12-27T10:00:00.000Z'), who: 'person' as const }
  // The latest message first, whenever it was kept; twice is once; and only what it is.
  await s.keep('w1', { ...later, more: 1 }, true)
  await s.keep('w1', later, true)
  expect(await s.keep('w1', m('c', '2026-12-25T10:00:00.000Z', 'x'.repeat(20_001)), true)).toEqual({ kept: [later, m('a'), m('c', '2026-12-25T10:00:00.000Z', 'x'.repeat(20_000))] })
  expect([await serve().list('w1'), await s.list('w2')]).toEqual([[later, m('a'), m('c', '2026-12-25T10:00:00.000Z', 'x'.repeat(20_000))], []])
  await s.keep('w1', m('c'), false)
  expect(await s.keep('w1', m('a'), false)).toEqual({ kept: [later] })
  expect(await serve().list('w1')).toEqual([later])
})

it('two at once, one too many, and a file that is damaged or cannot be written', async () => {
  const s = serve()
  await Promise.all([s.keep('w1', m('a'), true), s.keep('w1', m('b'), true)])
  expect((await s.list('w1')).map((x) => x.id)).toEqual(['a', 'b'])

  writeFileSync(file(), JSON.stringify(Array.from({ length: 200 }, (_, i) => m(String(i)))))
  const before = readFileSync(file(), 'utf8')
  expect(await s.keep('w1', m('más'), true)).toEqual({ refused: 'full' })
  expect(readFileSync(file(), 'utf8')).toBe(before)
  // One that is there already is not one more, and taking one away makes room.
  expect(await s.keep('w1', m('7'), true)).toHaveProperty('kept')
  await s.keep('w1', m('7'), false)
  expect(await s.keep('w1', m('más'), true)).toHaveProperty('kept')

  // Damaged, in each way: put aside, and a new one.
  for (const [i, bad] of ['{', '{}', 'null', '[{"id":"a"}]', '[null]'].entries()) {
    const id = `bad${i}`
    writeFileSync(file(id), bad)
    expect(await s.list(id)).toEqual([])
    expect(await s.keep(id, m('a'), true)).toEqual({ kept: [m('a')] })
    const aside = readdirSync(join(home, 'kept')).filter((f) => new RegExp(`^${id}\\.damaged-\\d+\\.json$`).test(f))
    expect(aside.map((f) => readFileSync(join(home, 'kept', f), 'utf8'))).toEqual([bad])
  }

  // Not readable, or nowhere to write: nothing changes, and it is said.
  mkdirSync(file('dir'))
  expect([await s.list('dir'), await s.keep('dir', m('a'), true)]).toEqual([[], { refused: 'disk' }])
  chmodSync(join(home, 'kept'), 0o500)
  try {
    expect(await s.keep('w9', m('a'), true)).toEqual({ refused: 'disk' })
  } finally {
    chmodSync(join(home, 'kept'), 0o700)
  }
  expect(await s.keep('w9', m('a'), true)).toEqual({ kept: [m('a')] })

  // One that is there and does not open is not written over.
  writeFileSync(file('shut'), 'mine', { mode: 0 })
  expect(await s.keep('shut', m('a'), true)).toEqual({ refused: 'disk' })
  chmodSync(file('shut'), 0o600)
  expect(readFileSync(file('shut'), 'utf8')).toBe('mine')

  // What the window says is looked at: no work of ours, no message.
  for (const [id, x] of [['../x', m('a')], ['w8/../w8', m('a')], ['w8', null], ['w8', { ...m('a'), id: 7 }], ['w8', { ...m('a'), at: 7 }], ['w8', { ...m('a'), who: 'x' }], ['w8', { ...m('a'), text: 7 }]]) expect(await s.keep(id, x, true)).toEqual({ refused: 'disk' })
  expect(await s.list('../x')).toEqual([])
  expect(readdirSync(join(home, 'kept')).filter((f) => f.startsWith('w8') || f.includes('.tmp'))).toEqual([])
})
