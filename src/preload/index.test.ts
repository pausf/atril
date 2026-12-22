import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { expect, it, vi } from 'vitest'
import type { AtrilApi } from './api'

const { exposed, invoke } = vi.hoisted(() => ({ exposed: {} as Record<string, unknown>, invoke: vi.fn(async () => undefined) }))
vi.mock('electron', () => ({
  contextBridge: { exposeInMainWorld: (name: string, api: unknown) => void (exposed[name] = api) },
  ipcRenderer: { invoke, on: vi.fn(), send: vi.fn(), sendSync: vi.fn(), removeListener: vi.fn() },
  webUtils: {}
}))

it('publishing the contract asks main on a channel it answers', async () => {
  await import('./index')
  await (exposed['atril'] as AtrilApi).flow.toJira('aaaaaaa1')
  expect(invoke.mock.lastCall).toEqual(['atril:flow:toJira', 'aaaaaaa1'])
  expect(readFileSync(join(__dirname, '../main/index.ts'), 'utf8')).toContain("ipcMain.handle('atril:flow:toJira'")
})
