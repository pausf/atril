import { clipboard, shell, type IpcMain } from 'electron'
import { access, constants, realpath, stat } from 'node:fs/promises'
import { extname, join, resolve, sep } from 'node:path'
import type { FileWay, FoundFile } from '../preload/api'
import { userHome } from './paths'
import { flowWorkspace } from './workspaces'

/** What a program only shows. A script, an app or an installer would run, so they are shown in Finder and no more. */
const SHOWN = new Set(
  // Not what a browser would run: html, svg.
  'png jpg jpeg gif webp heic avif pdf mp4 mov webm m4v mp3 wav m4a txt md csv tsv json yaml yml toml xml css scss ts tsx jsx go rs java kt swift php sql log diff patch docx xlsx pptx pages numbers key'.split(' ')
)
const MOST = 60

/** W1892: where a file a message names is. The name is untrusted: only one of the work can be opened, and one of the person's folder shown. */
export async function placeOf(root: string, name: string, home = userHome()): Promise<{ path: string; opens: boolean } | null> {
  const from = name.startsWith('~/') ? join(home, name.slice(2)) : name
  for (const said of new Set([from, from.replace(/:\d+(?:[:-]\d+)?$/, '')])) {
    const full = resolve(root, said)
    // Before the disk is touched: what is asked for may be another machine's.
    if (!full.startsWith(root + sep) && !full.startsWith(home + sep)) continue
    try {
      const [top, mine, path] = await Promise.all([realpath(root), realpath(home), realpath(full)])
      const inside = path.startsWith(top + sep)
      if (!inside && !path.startsWith(mine + sep)) continue
      const isFile = (await stat(path)).isFile()
      const runs = await access(path, constants.X_OK).then(() => true, () => false)
      return { path, opens: inside && isFile && !runs && SHOWN.has(extname(path).slice(1).toLowerCase()) }
    } catch {
      // Not there: the other way to read the name is tried.
    }
  }
  return null
}

const WAYS: Record<FileWay, (path: string) => unknown> = {
  finder: (path) => shell.showItemInFolder(path),
  copy: (path) => clipboard.writeText(path),
  open: (path) => shell.openPath(path)
}

export function serveFound(ipc: Pick<IpcMain, 'handle'>): void {
  const find = async (id: unknown, names: unknown[]): Promise<({ path: string; opens: boolean } | null)[]> => {
    const work = await flowWorkspace(String(id))
    return Promise.all(names.slice(0, MOST).map((n) => (work && typeof n === 'string' && n !== '' && !n.includes('\0') ? placeOf(work.path, n) : null)))
  }
  ipc.handle('atril:chat:where', async (_e, id: unknown, names: unknown): Promise<(FoundFile | null)[]> =>
    (await find(id, Array.isArray(names) ? names : [])).map((f) => f && { opens: f.opens })
  )
  ipc.handle('atril:chat:file', async (_e, id: unknown, name: unknown, way: unknown): Promise<boolean> => {
    const [file] = await find(id, [name])
    if (!file || typeof way !== 'string' || !Object.hasOwn(WAYS, way) || (way === 'open' && !file.opens)) return false
    // `openPath` answers what went wrong, or nothing.
    return !(await WAYS[way as FileWay](file.path))
  })
}
