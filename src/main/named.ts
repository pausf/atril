import type { IpcMain } from 'electron'
import { run as defaultRun, type Runner } from './run'
import { flowWorkspace } from './workspaces'

const MOST = 20_000

/** W1614: the files a message to the work's agent can name. */
export async function namesOf(id: string, run: Runner = defaultRun): Promise<string[]> {
  const work = await flowWorkspace(id)
  if (!work) return []
  const ls = (...which: string[]) => run('git', ['-C', work.path, 'ls-files', '-z', ...which])
  const [all, gone] = await Promise.all([ls('--cached', '--others', '--exclude-standard'), ls('--deleted')])
  if (all.code !== 0 || gone.code !== 0) return []
  const deleted = new Set(gone.stdout.split('\0'))
  // What ends both lists is an empty name, so it is among the deleted. One in conflict comes several times. Another repo inside ends in «/». A backquote would end the name in the message.
  // eslint-disable-next-line no-control-regex
  return [...new Set(all.stdout.split('\0'))].filter((f) => !deleted.has(f) && !f.endsWith('/') && !/[\x00-\x1f\x7f`]/.test(f)).slice(0, MOST)
}

export function serveNames(ipc: Pick<IpcMain, 'handle'>): void {
  ipc.handle('atril:chat:names', (_e, id: unknown) => namesOf(String(id)))
}
