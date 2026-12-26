import { BrowserWindow, clipboard, ClipboardItem, ShareMenu, type IpcMain, type IpcMainInvokeEvent } from 'electron'
import type { MrLists, OutPart, OutPlaces } from '../preload/api'
import { createBranches } from './forge/branches'
import type { Runner } from './run'

const MOST = 100_000

interface Deps {
  find: (id: string) => Promise<{ path: string; branch: string; jiraKey?: string } | undefined>
  /** As last read: nothing here asks a forge. */
  lists: () => MrLists | null
  run: Runner
}

/** W1645: where a message of that work can be posted. */
async function placesOf(id: string, { find, lists, run }: Deps): Promise<OutPlaces> {
  const work = await find(id)
  if (!work) return {}
  const { origin } = createBranches(run)
  const at = await origin(work.path)
  const l = lists()
  const mr = l && [...l.mine, ...l.review, ...l.following].find((m) => m.branch === work.branch && `${new URL(m.url).hostname}/${m.project}`.toLowerCase() === at)
  return { ...(work.jiraKey && { task: work.jiraKey }), ...(mr && { mr: { url: mr.url, ref: `${mr.forge === 'gitlab' ? '!' : '#'}${/\d+$/.exec(mr.url)![0]}` } }) }
}

/** The part of the page, in the window's own points and never out of it; null when nothing of it is there. */
function inside({ sender }: IpcMainInvokeEvent, part: OutPart): { x: number; y: number; width: number; height: number } | null {
  const zoom = sender.getZoomFactor()
  const [w, h] = BrowserWindow.fromWebContents(sender)!.getContentSize() as [number, number]
  const [x, y] = [Math.max(0, Math.ceil(part.x * zoom)), Math.max(0, Math.ceil(part.y * zoom))]
  const [width, height] = [Math.min(w, Math.floor((part.x + part.width) * zoom)) - x, Math.min(h, Math.floor((part.y + part.height) * zoom)) - y]
  return width > 0 && height > 0 ? { x, y, width, height } : null
}

const partOf = (v: unknown): OutPart | null => {
  const { x, y, width, height } = (v ?? {}) as Record<string, unknown>
  return [x, y, width, height].every(Number.isFinite) ? ({ x, y, width, height } as OutPart) : null
}

export function serveOut(ipc: Pick<IpcMain, 'handle'>, d: Deps): void {
  ipc.handle('atril:out:places', (_e, id: unknown) => placesOf(String(id), d))
  ipc.handle('atril:out:share', (e, text: unknown, v: unknown) => {
    const part = partOf(v)
    if (typeof text !== 'string' || !text.trim() || text.length > MOST || !part) return false
    const at = inside(e, part)
    if (!at) return false
    new ShareMenu({ texts: [text] }).popup({ window: BrowserWindow.fromWebContents(e.sender)!, x: at.x, y: at.y + at.height })
    return true
  })
  ipc.handle('atril:out:picture', async (e, v: unknown) => {
    const part = partOf(v)
    const at = part && inside(e, part)
    if (!at) return false
    const image = await e.sender.capturePage(at)
    if (image.isEmpty()) return false
    await clipboard.write([new ClipboardItem({ 'image/png': new Blob([new Uint8Array(image.toPNG())]) })])
    return true
  })
}
