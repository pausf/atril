import type { IpcMain } from 'electron'
import { afterEach, expect, it, vi } from 'vitest'
import type { MrItem, MrLists } from '../preload/api'
import { serveOut } from './out'

const { popup, menus, write } = vi.hoisted(() => ({ popup: vi.fn(), menus: vi.fn(), write: vi.fn<(items: { items: Record<string, Blob> }[]) => Promise<void>>(async () => undefined) }))
const win = { getContentSize: () => [1200, 800] }
vi.mock('electron', () => ({
  BrowserWindow: { fromWebContents: () => win },
  clipboard: { write },
  ClipboardItem: class {
    constructor(readonly items: Record<string, Blob>) {}
  },
  ShareMenu: class {
    popup = popup
    constructor(item: unknown) {
      menus(item)
    }
  }
}))
afterEach(() => vi.clearAllMocks())

const mr = (over: Partial<MrItem>): MrItem => ({ forge: 'gitlab', url: 'https://gitlab.com/acme/shop2/-/merge_requests/44', title: 'x', project: 'acme/shop2', author: 'ana', updatedAt: '', branch: 'feat/a', ...over })
const works: Record<string, { path: string; branch: string; jiraKey?: string }> = { a: { path: '/w/a', branch: 'feat/a', jiraKey: 'WEB-7' }, b: { path: '/w/b', branch: 'feat/b' }, none: { path: '/w/none', branch: 'feat/a' } }

function serve(lists: Partial<MrLists> | null = null) {
  const on = new Map<string, (e: unknown, ...a: unknown[]) => unknown>()
  serveOut({ handle: (ch: string, h: never) => void on.set(ch, h) } as unknown as Pick<IpcMain, 'handle'>, {
    find: async (id) => works[id],
    lists: () => lists && ({ mine: [], review: [], following: [], ...lists } as unknown as MrLists),
    run: async (_cmd, args) => (args.includes('/w/none') ? { code: 2, stdout: '', stderr: 'no origin' } : { code: 0, stdout: 'https://GitLab.com/Acme/shop2.git\n', stderr: '' })
  })
  const capturePage = vi.fn<(at: object) => Promise<{ isEmpty: () => boolean; toPNG: () => Buffer }>>(async () => ({ isEmpty: () => false, toPNG: () => Buffer.from('png') }))
  const sender = { zoom: 1, getZoomFactor: () => sender.zoom, capturePage }
  return { sender, capturePage, ask: async (what: string, ...a: unknown[]) => on.get(`atril:out:${what}`)!({ sender }, ...a) }
}

it("the Mac's menu gets the message", async () => {
  const { ask, sender } = serve()
  const at = { x: 10, y: 20, width: 26, height: 24 }
  expect(await ask('share', '# Hecho\n\n**ya**', at)).toBe(true)
  expect([menus.mock.lastCall, popup.mock.lastCall]).toEqual([[{ texts: ['# Hecho\n\n**ya**'] }], [{ window: win, x: 10, y: 44 }]])
  sender.zoom = 2
  expect(await ask('share', 'a'.repeat(100_000), at)).toBe(true)
  expect(popup.mock.lastCall).toEqual([{ window: win, x: 20, y: 88 }])
  menus.mockClear()
  for (const [text, part] of [['', at], [' \n', at], ['a'.repeat(100_001), at], [5, at], ['a', null], ['a', { ...at, x: 'uno' }], ['a', { ...at, y: 900 }], ['a', { ...at, y: '20' }]]) expect(await ask('share', text, part)).toBe(false)
  expect(menus).not.toHaveBeenCalled()
})

it("a picture of the window's own part", async () => {
  const { ask, sender, capturePage } = serve()
  expect(await ask('picture', { x: 100.2, y: 50, width: 600, height: 200 })).toBe(true)
  // Never a point of what is beside it.
  expect(capturePage.mock.lastCall).toEqual([{ x: 101, y: 50, width: 599, height: 200 }])
  const [item] = write.mock.lastCall![0]
  expect([Object.keys(item!.items), await item!.items['image/png']!.text()]).toEqual([['image/png'], 'png'])
  // Out of the window on every side.
  await ask('picture', { x: -10, y: -20, width: 5000, height: 5000 })
  expect(capturePage.mock.lastCall).toEqual([{ x: 0, y: 0, width: 1200, height: 800 }])
  sender.zoom = 1.5
  await ask('picture', { x: 10, y: 20, width: 100, height: 40 })
  expect(capturePage.mock.lastCall).toEqual([{ x: 15, y: 30, width: 150, height: 60 }])

  capturePage.mockClear()
  write.mockClear()
  for (const part of [undefined, { x: 0, y: 0, width: 0, height: 10 }, { x: 0, y: 0, width: 10, height: 0 }, { x: 0, y: 0, width: NaN, height: 10 }, { x: 1300, y: 0, width: 10, height: 10 }, { x: 0, y: 0, width: 10, height: -5 }]) expect(await ask('picture', part)).toBe(false)
  expect(capturePage).not.toHaveBeenCalled()
  capturePage.mockResolvedValueOnce({ isEmpty: () => true, toPNG: () => Buffer.from('') })
  expect(await ask('picture', { x: 0, y: 0, width: 10, height: 10 })).toBe(false)
  expect(write).not.toHaveBeenCalled()
})

it('where a message of the work can be posted', async () => {
  const found = { task: 'WEB-7', mr: { url: mr({}).url, ref: '!44' } }
  for (const list of ['mine', 'review', 'following']) expect(await serve({ [list]: [mr({})] }).ask('places', 'a')).toEqual(found)
  const hub = mr({ forge: 'github', url: 'https://github.com/acme/shop2/pull/12' })
  // Another branch, another project, another forge, and a list not read yet.
  for (const lists of [{ mine: [mr({ branch: 'feat/z' }), mr({ project: 'acme/other' }), hub] }, null]) expect(await serve(lists).ask('places', 'a')).toEqual({ task: 'WEB-7' })
  expect(await serve({ mine: [mr({ branch: 'feat/b', forge: 'github' })] }).ask('places', 'b')).toEqual({ mr: { url: mr({}).url, ref: '#44' } })
  expect(await serve({ mine: [mr({})] }).ask('places', 'none')).toEqual({})
  expect(await serve({ mine: [mr({})] }).ask('places', 'gone')).toEqual({})
})
