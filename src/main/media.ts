import type { IpcMain } from 'electron'
import { constants } from 'node:fs'
import { open, realpath } from 'node:fs/promises'
import { isAbsolute, join, sep } from 'node:path'
import type { WorkMedia } from '../preload/api'
import { givenDir } from './paths'
import { LONGEST, newest, obj, picturesOf } from './transcript'
import { flowWorkspace } from './workspaces'

const MAX = 25 * 1024 * 1024
const BLOCK = 1024 * 1024

/** The line that starts at `from`, or null: no line starts there, or it is too long to hold. */
async function lineAt(file: string, ino: number, from: number): Promise<string | null> {
  const fh = await open(file, 'r')
  try {
    const { ino: now, size } = await fh.stat()
    if (now !== ino || from >= size) return null
    const parts: Buffer[] = []
    // One byte before, to see that a line ends there.
    const start = Math.max(0, from - 1)
    for (let at = start; at < size && at - start < LONGEST; at += BLOCK) {
      const block = Buffer.alloc(Math.min(BLOCK, size - at))
      await fh.read(block, 0, block.length, at)
      if (at === start && from > 0 && block[0] !== 10) return null
      const text = at === start ? block.subarray(from - start) : block
      const end = text.indexOf(10)
      parts.push(end < 0 ? text : text.subarray(0, end))
      if (end >= 0) return Buffer.concat(parts).toString('utf8')
    }
    return null
  } finally {
    await fh.close()
  }
}

/** W1505: a picture of the work's conversation, read again from its place. */
export async function shot(id: string, ref: string): Promise<string | null> {
  const [, ino, from, n] = /^(\d+):(\d+):(\d+)$/.exec(ref) ?? []
  const it = await newest(id)
  if (ino === undefined || !it || 'missing' in it) return null
  try {
    const line = await lineAt(it.file, Number(ino), Number(from))
    const picture = line === null ? undefined : picturesOf(obj(JSON.parse(line)))[Number(n)]
    return picture ? `data:${picture.type};base64,${picture.data}` : null
  } catch {
    return null
  }
}

/** W1506: what a file is, its first bytes say. */
export function typeOf(head: Buffer): string | null {
  const text = head.toString('latin1')
  if (text.startsWith('\x89PNG\r\n\x1a\n')) return 'image/png'
  if (text.startsWith('\xff\xd8\xff')) return 'image/jpeg'
  if (/^GIF8[79]a/.test(text)) return 'image/gif'
  if (/^RIFF[^]{4}WEBP/.test(text)) return 'image/webp'
  // Other films open the same way: the kind is written a little further on.
  if (text.startsWith('\x1a\x45\xdf\xa3') && text.includes('webm')) return 'video/webm'
  // The same box opens HEIC and AVIF pictures, which name other brands. The window plays MOV as MP4.
  return /^[^]{4}ftyp(iso|mp4|avc1|M4V|MSNV|dash|qt)/.test(text) ? 'video/mp4' : null
}

/** W1506: a file a message names. The name is untrusted: only what is really inside the work's folder is read. */
export async function workMedia(root: string, name: string): Promise<WorkMedia | null> {
  try {
    const [top, file] = await Promise.all([realpath(root), realpath(isAbsolute(name) ? name : join(root, name))])
    if (!file.startsWith(top + sep)) return null
    // One handle for all: what is checked is what is read. A pipe does not hold it, and a link put there since is refused.
    const fh = await open(file, constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK)
    try {
      const at = await fh.stat()
      if (!at.isFile()) return null
      const head = Buffer.alloc(64)
      await fh.read(head, 0, head.length, 0)
      const type = typeOf(head)
      if (type === null) return null
      if (at.size > MAX) return { big: true }
      const all = Buffer.alloc(at.size)
      await fh.read(all, 0, all.length, 0)
      return { kind: type.startsWith('image/') ? 'image' : 'video', src: `data:${type};base64,${all.toString('base64')}` }
    } finally {
      await fh.close()
    }
  } catch {
    return null
  }
}

export function serveMedia(ipc: Pick<IpcMain, 'handle'>): void {
  ipc.handle('atril:chat:shot', (_e, id: unknown, ref: unknown) => shot(String(id), String(ref)))
  ipc.handle('atril:chat:media', async (_e, id: unknown, name: unknown) => {
    const work = typeof name === 'string' ? await flowWorkspace(String(id)) : undefined
    if (!work) return null
    // W1610: besides what is in the work, the pictures given for it.
    return (await workMedia(work.path, name as string)) ?? workMedia(join(givenDir(), String(id)), name as string)
  })
}
