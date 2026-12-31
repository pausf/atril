import { writeFileSync } from 'node:fs'
import { EventEmitter } from 'node:events'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { DictationState } from '../../preload/api'
import { cleanTmp, tmp } from '../test-helpers'

const electron = vi.hoisted(() => ({
  app: { on: vi.fn() },
  windows: [] as { webContents: { send: ReturnType<typeof vi.fn> } }[],
  session: { defaultSession: { setPermissionRequestHandler: vi.fn(), setPermissionCheckHandler: vi.fn() } },
  shell: { openExternal: vi.fn(async () => undefined) },
  systemPreferences: { askForMediaAccess: vi.fn(async () => true) },
  utilityProcess: { fork: vi.fn() }
}))
vi.mock('electron', () => ({ ...electron, BrowserWindow: { getAllWindows: () => electron.windows } }))
const hears = vi.hoisted(() => ({ hear: vi.fn(), discard: vi.fn(), prepare: vi.fn(), stopAll: vi.fn(), using: vi.fn(), deps: null as null | Parameters<typeof import('./hear').createHear>[0] }))
vi.mock('./hear', () => ({ createHear: (deps: never) => ((hears.deps = deps), hears) }))
const kept = vi.hoisted(() => ({ state: vi.fn(), chosen: vi.fn(), download: vi.fn(), cancel: vi.fn(), use: vi.fn(), remove: vi.fn(), deps: null as null | Parameters<typeof import('./models').createModels>[0] }))
vi.mock('./models', () => ({ createModels: (deps: never) => ((kept.deps = deps), kept) }))
import { serveDictation } from './serve'

const handlers: Record<string, (...a: unknown[]) => unknown> = {}
beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  electron.windows.splice(0, 9, { webContents: { send: vi.fn() } }, { webContents: { send: vi.fn() } })
  serveDictation({ handle: (name: string, fn: never) => void (handlers[name] = fn) } as never)
})
afterEach(() => {
  vi.clearAllMocks()
  cleanTmp()
})

it('each thing asked of dictation reaches who does it', async () => {
  for (const [name, does, given] of [
    ['get', kept.state, []],
    ['download', kept.download, ['parakeet', true]],
    ['cancel', kept.cancel, []],
    ['use', kept.use, ['parakeet']],
    ['remove', kept.remove, ['parakeet']],
    ['hear', hears.hear, [new Float32Array(1)]],
    ['discard', hears.discard, []]
  ] as const) {
    does.mockReturnValueOnce(name)
    expect(await handlers[`atril:dictation:${name}`]!({}, ...given), name).toBe(name)
    expect(does.mock.calls, name).toEqual([given])
  }
  await handlers['atril:dictation:privacy']!({})
  expect(electron.shell.openExternal.mock.calls).toEqual([['x-apple.systempreferences:com.apple.preference.security?Privacy_Microphone']])
})

it('the engine is a process of its own that goes with Atril', async () => {
  const one = new EventEmitter()
  electron.utilityProcess.fork.mockReturnValueOnce(one)
  expect(hears.deps!.fork()).toBe(one)
  expect(electron.utilityProcess.fork.mock.calls).toEqual([[expect.stringMatching(/\/dictation\.js$/), [], { serviceName: 'Atril dictation', stdio: 'ignore', allowLoadingUnsignedLibraries: true }]])
  expect(electron.app.on.mock.calls).toEqual([['before-quit', hears.stopAll]])
  kept.chosen.mockReturnValueOnce('/m/one.gguf')
  expect(hears.deps!.chosen()).toBe('/m/one.gguf')
  writeFileSync(join(process.env['ATRIL_HOME']!, 'repos.json'), JSON.stringify({ repos: [{ id: 'shop-web', path: '/w', baseBranch: 'main' }] }))
  expect(await hears.deps!.projects()).toEqual(['shop-web'])
  expect([kept.deps!.fetch, kept.deps!.prepare, kept.deps!.using]).toEqual([fetch, hears.prepare, hears.using])
})

it('every window is told and only they may listen', async () => {
  const state = { models: [], chosen: null } satisfies DictationState
  kept.deps!.changed(state)
  for (const w of electron.windows) expect(w.webContents.send.mock.calls).toEqual([['atril:dictation:changed', state]])
  const may = electron.session.defaultSession.setPermissionRequestHandler.mock.lastCall![0] as (c: unknown, p: string, done: (yes: boolean) => void, d: object) => void
  const asks = (who: unknown, isMainFrame = true): Promise<boolean> => new Promise((done) => may(who, 'media', done, { mediaTypes: ['audio'], isMainFrame }))
  expect([await asks({}), electron.systemPreferences.askForMediaAccess.mock.calls]).toEqual([false, []])
  // Nor a page that is tried inside one of them (W1928).
  expect([await asks(electron.windows[1]!.webContents, false), electron.systemPreferences.askForMediaAccess.mock.calls]).toEqual([false, []])
  expect([await asks(electron.windows[1]!.webContents), electron.systemPreferences.askForMediaAccess.mock.calls]).toEqual([true, [['microphone']]])
})
