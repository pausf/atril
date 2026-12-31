import { beforeEach, expect, it, vi } from 'vitest'
import type { AtrilApi } from './api'

const { exposed, invoke, setZoomFactor, ...bus } = vi.hoisted(() => ({ setZoomFactor: vi.fn(), exposed: {} as Record<string, unknown>, invoke: vi.fn(async () => undefined), on: vi.fn(), send: vi.fn(), removeListener: vi.fn() }))
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (name: string, api: unknown) => void (exposed[name] = api) },
  ipcRenderer: { invoke, ...bus, sendSync: vi.fn() },
  webFrame: { setZoomFactor },
  webUtils: { getPathForFile: (file: File) => `/disk/${file.name}` }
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

it('the conversation crosses with its work, and stops being heard', async () => {
  const { chat } = atril()
  chat.follow('aaaaaaa1')
  expect(bus.send.mock.lastCall).toEqual(['atril:chat:follow', 'aaaaaaa1'])
  await chat.page('aaaaaaa1', 'c1')
  expect(invoke.mock.lastCall).toEqual(['atril:chat:page', 'aaaaaaa1', 'c1'])
  const bytes = new Uint8Array([1])
  await chat.give('aaaaaaa1', bytes)
  expect(invoke.mock.lastCall).toEqual(['atril:chat:give', 'aaaaaaa1', bytes])
  expect(chat.pathOf(new File([], 'a.txt'))).toBe('/disk/a.txt')
  await chat.names('aaaaaaa1')
  expect(invoke.mock.lastCall).toEqual(['atril:chat:names', 'aaaaaaa1'])
  await chat.where('aaaaaaa1', ['a.txt'])
  expect(invoke.mock.lastCall).toEqual(['atril:chat:where', 'aaaaaaa1', ['a.txt']])
  await chat.file('aaaaaaa1', 'a.txt', 'finder')
  expect(invoke.mock.lastCall).toEqual(['atril:chat:file', 'aaaaaaa1', 'a.txt', 'finder'])
  await chat.open('https://e.co')
  expect(invoke.mock.lastCall).toEqual(['atril:chat:open', 'https://e.co'])
  const heard = vi.fn()
  const off = chat.onNews(heard)
  const [channel, listener] = bus.on.mock.lastCall!
  expect(channel).toBe('atril:chat:news')
  listener({}, 'aaaaaaa1', { messages: [] })
  expect(heard.mock.calls).toEqual([['aaaaaaa1', { messages: [] }]])
  off()
  expect(bus.removeListener.mock.lastCall).toEqual(['atril:chat:news', listener])
})

it('the size chosen is asked of the window itself', () => {
  atril().zoom(1.1)
  expect(setZoomFactor.mock.lastCall).toEqual([1.1])
})

it('reading the lines of a service again is a press', async () => {
  await atril().pods.logs('shop', 'pay', 'Deployment/api', 60)
  expect(invoke.mock.lastCall).toEqual(['atril:pods:logs', 'shop', 'pay', 'Deployment/api', 60, undefined, true])
})

it('comparing two environments is a press', async () => {
  await atril().pods.compare({ cluster: 'test' }, { cluster: 'live', ns: 'pay' })
  expect(invoke.mock.lastCall).toEqual(['atril:pods:compare', { cluster: 'test' }, { cluster: 'live', ns: 'pay' }, true])
})

it('a script crosses with what was in sight', async () => {
  const { automations } = atril()
  const shown = { name: 'Pagos', kind: 'script' as const, when: { every: 'hour' as const }, script: 'true' }
  await automations.approve('a1', shown)
  expect(invoke.mock.lastCall).toEqual(['atril:auto:approve', 'a1', shown])
  await automations.tryScript('shop', 'true')
  expect(invoke.mock.lastCall).toEqual(['atril:auto:try', 'shop', 'true'])
  await automations.writeScript({ repoId: 'shop', text: 'x' })
  expect(invoke.mock.lastCall).toEqual(['atril:auto:write', { repoId: 'shop', text: 'x' }])
})
