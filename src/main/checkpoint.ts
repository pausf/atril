import type { IpcMain } from 'electron'
import { mkdir, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { checkpoints, goBack, settle } from '../../resources/checkpoint.mjs'
import type { BackList, BackResult, WorkspaceView } from '../preload/api'
import { t } from './lang'
import { atrilHome } from './paths'
import type { Runner } from './run'
import { atRest, whileAtRest } from './status'
import { flowWorkspace } from './workspaces'

const NOTHING: BackList = { at: [], undo: null }

/** W1541: why it was refused, in words. */
function refusal(why: 'none' | 'git' | 'moved' | 'failed' | 'half' | 'way', file = ''): string {
  if (why === 'way') return t('«{file}» is in the way and git ignores it, so it would be lost. Move it somewhere else first.', { file })
  if (why === 'git') return t('Git has something half done in this folder, such as a merge or a rebase. Finish it first, or ask the agent to.')
  if (why === 'moved') return t('Some files have changed since you looked. Nothing has been moved: look again.')
  if (why === 'half') return t('Git stopped halfway and only some files are back. «Undo» leaves them all as they were.')
  if (why === 'failed') return t('Git could not move the files, and none has changed.')
  return t('What the files were like then is no longer kept.')
}

/** W1538–W1541: only works with a folder of their own. */
export function serveBack(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  const on = <R>(name: string, none: () => R, act: (ws: WorkspaceView, to: string, seen: string) => Promise<R>): void =>
    ipc.handle(`atril:back:${name}`, async (_e, id: unknown, to: unknown, seen: unknown) => {
      const ws = typeof id === 'string' ? await flowWorkspace(id, run) : undefined
      return ws?.mode === 'worktree' ? act(ws, typeof to === 'string' ? to : '', typeof seen === 'string' ? seen : '') : none()
    })
  const back = async (ws: WorkspaceView, to: string, seen?: string): Promise<BackResult> => {
    const r = await whileAtRest(ws, run, async () => {
      const r = await goBack(ws.path, run, to, seen).catch((e: unknown) => ({ why: 'failed' as const, detail: String(e) }))
      const moved = seen !== undefined && ('files' in r ? r.files.length > 0 : r.why === 'half')
      if (moved) {
        await mkdir(join(atrilHome(), 'moved'), { recursive: true })
        await writeFile(join(atrilHome(), 'moved', ws.session), '')
      }
      return r
    })
    if (r === 'moving') return { error: t('The files are already being moved: wait a moment.') }
    if (r === 'busy') return { error: t('The agent is working on these files: go back when it stops.') }
    return 'files' in r ? r : { error: refusal(r.why, 'file' in r ? r.file : ''), ...('detail' in r && { detail: r.detail }) }
  }
  on<BackList>('list', () => NOTHING, async (ws) => {
    if (!(await atRest(ws, run))) return NOTHING
    const all = await checkpoints(ws.path, run).catch(() => ({ at: [], undo: [] }))
    return { at: all.at, undo: all.undo[0] ?? null }
  })
  const none = (): BackResult => ({ error: refusal('none') })
  on('look', none, (ws, to) => back(ws, to))
  on('go', none, back)
  on('settle', () => undefined, (ws) => settle(ws.path, run).catch(() => undefined))
}
