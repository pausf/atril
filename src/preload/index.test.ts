import { beforeEach, expect, it, vi } from 'vitest'
import type { AtrilApi } from './api'

const { exposed, invoke } = vi.hoisted(() => ({ exposed: {} as Record<string, unknown>, invoke: vi.fn(async () => undefined) }))
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (name: string, api: unknown) => void (exposed[name] = api) },
  ipcRenderer: { invoke, on: vi.fn(), send: vi.fn(), sendSync: vi.fn(), removeListener: vi.fn() },
  webUtils: {}
}))

// Read again for each test: its channels are built once, when it loads.
beforeEach(async () => {
  vi.resetModules()
  await import('./index')
})
const atril = (): AtrilApi => exposed['atril'] as AtrilApi

it('publishing the contract asks main for that work', async () => {
  await atril().flow.toJira('aaaaaaa1')
  expect(invoke.mock.lastCall).toEqual(['atril:flow:toJira', 'aaaaaaa1'])
})

it('splitting a task asks main for the proposal, and to create what was approved', async () => {
  await atril().split.propose('WEB-1')
  expect(invoke.mock.lastCall).toEqual(['atril:split:propose', 'WEB-1'])
  await atril().split.create('WEB-1', ['a'], [{ title: 't', criteria: [0] }])
  expect(invoke.mock.lastCall).toEqual(['atril:split:create', 'WEB-1', ['a'], [{ title: 't', criteria: [0] }]])
})
