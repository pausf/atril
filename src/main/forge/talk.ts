import type { IpcMain } from 'electron'
import type { MrFixThreadResult, MrLineNote, MrLineResult, MrLinesFix, MrReply, MrResolveResult, MrSuggestResult, MrThreads } from '../../preload/api'
import { t } from '../lang'
import { createWaiting } from './waiting'

interface Deps {
  read: (url: string) => Promise<MrThreads>
  reply: (url: string, threadId: string, body: string) => Promise<MrReply>
  resolve: (url: string, threadId: string, resolved: boolean) => Promise<MrResolveResult>
  suggest: (url: string, threadId: string, hint: string) => Promise<MrSuggestResult>
  fixThread: (url: string, threadId: string) => Promise<MrFixThreadResult>
  commentLine: (url: string, note: MrLineNote) => Promise<MrLineResult>
  fixLines: (url: string, fix: MrLinesFix) => Promise<MrFixThreadResult>
}

const some = (v: unknown): v is string => typeof v === 'string' && v !== ''
const nth = (v: unknown): v is number => Number.isInteger(v) && (v as number) > 0

function noteOf(v: unknown): MrLineNote | null {
  const { head, file, oldFile, line, old, body } = (v ?? {}) as Record<string, unknown>
  if (!some(head) || !some(file) || !some(oldFile) || !nth(line) || typeof body !== 'string' || (old !== undefined && !nth(old))) return null
  return { head, file, oldFile, line, body, ...(old !== undefined && { old }) }
}
function fixOf(v: unknown): MrLinesFix | null {
  const { file, from, to, code, words } = (v ?? {}) as Record<string, unknown>
  return some(file) && nth(from) && nth(to) && from <= to && typeof code === 'string' && typeof words === 'string' ? { file, from, to, code, words } : null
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
  const elsewhere = (): { error: string } => ({ error: t('That line is not in this MR') })
  ipc.handle('atril:mr:commentLine', (_e, url: unknown, v: unknown) => {
    const note = noteOf(v)
    return typeof url === 'string' && note ? moved(url, d.commentLine(url, note)) : elsewhere()
  })
  ipc.handle('atril:mr:fixLines', (_e, url: unknown, v: unknown) => {
    const fix = fixOf(v)
    return typeof url === 'string' && fix ? d.fixLines(url, fix) : elsewhere()
  })
  return waiting
}
