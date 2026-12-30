import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { QaLaunchResult } from '../preload/api'
import { until } from '../../test/wait'
import { tmp } from './test-helpers'
import { launchQa, stopQa } from './qa'
import { createQaAsk, placesIn, testOn } from './qa-ask'
import type { Runner } from './run'

vi.mock('./qa', () => ({ launchQa: vi.fn(async () => ({ ok: true })), stopQa: vi.fn(async () => ({ ok: true })) }))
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
  delete process.env['ATRIL_HOME']
})

it('only places are taken', () => {
  expect(placesIn(['ios', 'chrome', 'ios'])).toEqual(['chrome', 'ios'])
  for (const bad of [undefined, [], 'ios', ['ios', 'tv']]) expect(placesIn(bad)).toBeUndefined()
})

it('what was tested elsewhere ends first', async () => {
  expect(await testOn('w1', 'ios:', ['ios'], run)).toEqual({ ok: true })
  expect(stopQa).toHaveBeenCalledExactlyOnceWith('w1', run)
  expect(launchQa).toHaveBeenLastCalledWith('w1', run, undefined, 'ios:', null, ['ios'])
  await testOn('w1', 7, undefined, run)
  expect(stopQa).toHaveBeenCalledOnce()
  expect(launchQa).toHaveBeenLastCalledWith('w1', run, undefined, undefined, null, undefined)
  vi.mocked(stopQa).mockResolvedValueOnce({ error: 'gone' })
  expect(await testOn('w1', undefined, ['ios'], run)).toEqual({ error: 'gone' })
  expect(launchQa).toHaveBeenCalledTimes(2)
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
