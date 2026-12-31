import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaLaunchResult } from '../preload/api'
import { until } from '../../test/wait'
import { tmp } from './test-helpers'
import { launchQa } from './qa'
import { createQaAsk, placesIn, testOn } from './qa-ask'
import type { Runner } from './run'

/** The disk, told by hand: once, twice or never, instead of when the Mac likes. */
const disk = vi.hoisted(() => ({ hand: false, tell: (): void => undefined, closed: 0 }))
vi.mock('node:fs', async (original) => {
  const fs = await original<typeof import('node:fs')>()
  return {
    ...fs,
    watch: ((path: string, tell: () => void) => {
      if (!disk.hand) return fs.watch(path, tell)
      disk.tell = tell
      return { close: () => disk.closed++ }
    }) as typeof fs.watch
  }
})
vi.mock('./qa', () => ({ launchQa: vi.fn(async () => ({ ok: true })) }))
const run = vi.fn() as unknown as Runner
let home: string
let ask: ReturnType<typeof createQaAsk> | undefined
beforeEach(() => {
  vi.clearAllMocks()
  home = tmp()
  process.env['ATRIL_HOME'] = home
  writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [{ id: 'w1', session: 'atril-w1', repoId: 'r', branch: 'b', mode: 'worktree', path: home }] }))
})
afterEach(() => {
  ask?.stop()
  ask = undefined
  disk.hand = false
  delete process.env['ATRIL_HOME']
})

it('only places are taken', () => {
  expect(placesIn(['ios', 'chrome', 'ios'])).toEqual(['chrome', 'ios'])
  for (const bad of [undefined, [], 'ios', ['ios', 'tv']]) expect(placesIn(bad)).toBeUndefined()
})

it('the places go with the launch', async () => {
  expect(await testOn('w1', 'ios:', ['ios'], run)).toEqual({ ok: true })
  expect(launchQa).toHaveBeenLastCalledWith('w1', run, undefined, 'ios:', null, ['ios'])
  await testOn('w1', 7, undefined, run)
  expect(launchQa).toHaveBeenLastCalledWith('w1', run, undefined, undefined, null, undefined)
})

it('the agent is answered', async () => {
  const launch = vi.fn(async (): Promise<QaLaunchResult> => ({ ok: true }))
  ask = createQaAsk(launch)
  await ask.start()
  const at = (f: string): string => join(home, 'test-ask', f)
  let n = 0
  /** Asked again until it is heard: the Mac tells of a folder a while after it is asked to. */
  const hear = async (what: object): Promise<string> => {
    let name = ''
    await until(() => {
      if (name && existsSync(at(`${name}.answer`))) return true
      name = `q${n++}`
      writeFileSync(at(`${name}.json`), JSON.stringify(what))
      return false
    })
    return readFileSync(at(`${name}.answer`), 'utf8')
  }
  expect(await hear({ session: 'atril-w1', on: ['ios', 'android'] })).toMatch(/^Atril is testing it now, only on Android and iPhone\./)
  expect(launch).toHaveBeenLastCalledWith('w1', ['android', 'ios'])
  expect(await hear({ session: 'atril-w1', on: [] })).toMatch(/^Atril is testing it now\./)
  launch.mockResolvedValue({ error: 'There is no iPhone simulator' })
  expect(await hear({ session: 'atril-w1', on: ['ios'] })).toBe('It could not start: There is no iPhone simulator')
  expect(await hear({ session: 'other', on: ['ios'] })).toBe('It could not start: Atril does not know this work')
})

it('each ask is answered once, though the disk tells of it twice, and nothing else is touched', async () => {
  disk.hand = true
  disk.closed = 0
  const launch = vi.fn(async (): Promise<QaLaunchResult> => ({ ok: true }))
  ask = createQaAsk(launch)
  expect(() => ask!.stop()).not.toThrow()
  await ask.start()
  const at = (f: string): string => join(home, 'test-ask', f)
  writeFileSync(at('note.txt'), 'kept')
  writeFileSync(at('a.json.json'), JSON.stringify({ session: 'atril-w1' }))
  disk.tell()
  disk.tell()
  await until(() => existsSync(at('a.json.answer')))
  expect(launch).toHaveBeenCalledTimes(1)
  writeFileSync(at('b.json'), JSON.stringify({ session: 'atril-w1' }))
  disk.tell()
  await until(() => existsSync(at('b.answer')))
  expect(readdirSync(join(home, 'test-ask')).sort()).toEqual(['a.json.answer', 'b.answer', 'note.txt'])
  ask.stop()
  expect(disk.closed).toBe(1)
})

it('it starts with nothing from before, also where Atril never was', async () => {
  disk.hand = true
  mkdirSync(join(home, 'test-ask'))
  writeFileSync(join(home, 'test-ask', 'old.json'), '{}')
  ask = createQaAsk(vi.fn())
  await ask.start()
  expect(readdirSync(join(home, 'test-ask'))).toEqual([])
  process.env['ATRIL_HOME'] = join(home, 'not', 'yet')
  await ask.start()
  expect(existsSync(join(home, 'not', 'yet', 'test-ask'))).toBe(true)
})
