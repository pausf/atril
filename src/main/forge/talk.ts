import type { IpcMain } from 'electron'
import type { MrFixThreadResult, MrReply, MrResolveResult, MrSuggestResult, MrThreads } from '../../preload/api'
import { t } from '../lang'
import { createWaiting } from './waiting'

interface Deps {
  read: (url: string) => Promise<MrThreads>
  reply: (url: string, threadId: string, body: string) => Promise<MrReply>
  resolve: (url: string, threadId: string, resolved: boolean) => Promise<MrResolveResult>
  suggest: (url: string, threadId: string, hint: string) => Promise<MrSuggestResult>
  fixThread: (url: string, threadId: string) => Promise<MrFixThreadResult>
}

/** M21, M59–M61: what a person does with a thread; the window's arguments are checked here. Answers who counts the threads that wait (M71). */
export function serveTalk(ipc: Pick<IpcMain, 'handle'>, d: Deps): Pick<ReturnType<typeof createWaiting>, 'fill'> {
  const waiting = createWaiting(d.read)
  const moved = async <R extends object>(url: string, done: Promise<R>): Promise<R> => {
    const r = await done
    if (!('error' in r)) waiting.forget(url)
    return r
  }
  const unknown = (): { error: string } => ({ error: t('That thread is not in this MR') })
  ipc.handle('atril:mr:reply', (_e, url: unknown, id: unknown, body: unknown) => (typeof url === 'string' && typeof id === 'string' && typeof body === 'string' ? moved(url, d.reply(url, id, body)) : { error: t('Write a reply') }))
  ipc.handle('atril:mr:resolve', (_e, url: unknown, id: unknown, resolved: unknown) => (typeof url === 'string' && typeof id === 'string' && typeof resolved === 'boolean' ? moved(url, d.resolve(url, id, resolved)) : unknown()))
  ipc.handle('atril:mr:suggest', (_e, url: unknown, id: unknown, hint: unknown) => (typeof url === 'string' && typeof id === 'string' ? d.suggest(url, id, typeof hint === 'string' ? hint : '') : unknown()))
  ipc.handle('atril:mr:fixThread', (_e, url: unknown, id: unknown) => (typeof url === 'string' && typeof id === 'string' ? d.fixThread(url, id) : unknown()))
  return waiting
}
