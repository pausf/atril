import { randomBytes } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import type { Given } from '../preload/api'
import { typeOf } from './media'
import { givenDir } from './paths'
import type { Runner } from './run'
import { flowWorkspace } from './workspaces'

const MOST = 25 * 1024 * 1024

/** W1606: a picture with no file of its own the agent could open; its kind is what its bytes say. */
export async function saveGiven(id: string, bytes: unknown, run?: Runner): Promise<Given> {
  if (!(await flowWorkspace(id, run))) return { refused: 'gone' }
  if (!(bytes instanceof Uint8Array)) return { refused: 'kind' }
  const type = typeOf(Buffer.from(bytes.subarray(0, 64)))
  if (!type?.startsWith('image/')) return { refused: 'kind' }
  if (bytes.length > MOST) return { refused: 'big' }
  const path = join(givenDir(), id, `${Date.now()}-${randomBytes(4).toString('hex')}.${type === 'image/jpeg' ? 'jpg' : type.slice(6)}`)
  try {
    await mkdir(join(givenDir(), id), { recursive: true })
    await writeFile(path, bytes, { mode: 0o600 })
    return { path }
  } catch {
    return { refused: 'disk' }
  }
}

export function serveGiven(ipc: Pick<IpcMain, 'handle'>): void {
  ipc.handle('atril:chat:give', (_e, id: unknown, bytes: unknown) => saveGiven(String(id), bytes))
}
