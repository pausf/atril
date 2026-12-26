import type { IpcMain } from 'electron'
import type { MrActResult, MrChangeRef, MrFixThreadResult, MrLineNote, MrLineResult, MrLinesFix, MrReply, MrReactResult, MrResolveResult, MrSuggestResult, MrThreads } from '../../preload/api'
import { t } from '../lang'
import type { ActDeps } from './act'
import { createApply } from './apply'
import { createApprove } from './approve'
import { createBranches } from './branches'
import { createChecks, serveChecks } from './checks'
import { createNewMr, serveNewMr, type NewMrDeps } from './newmr'
import { createWaiting } from './waiting'

interface Deps {
  read: (url: string, whole?: boolean) => Promise<MrThreads>
  reply: (url: string, threadId: string, body: string) => Promise<MrReply>
  resolve: (url: string, threadId: string, resolved: boolean) => Promise<MrResolveResult>
  react: (url: string, commentId: string, emoji: string, on: boolean) => Promise<MrReactResult>
  suggest: (url: string, threadId: string, hint: string) => Promise<MrSuggestResult>
  fixThread: (url: string, threadId: string) => Promise<MrFixThreadResult>
  commentLine: (url: string, note: MrLineNote) => Promise<MrLineResult>
  fixLines: (url: string, fix: MrLinesFix) => Promise<MrFixThreadResult>
  applyChange: (url: string, change: MrChangeRef, confirmed: boolean) => Promise<MrActResult>
  approve: (url: string, head: string, confirmed: boolean) => Promise<MrActResult>
  newMr: ReturnType<typeof createNewMr>
  looks: ReturnType<typeof createChecks>
}

/** M79, M81, M92: what is done in the forge in the person's name, and M95, M96 what is read there on demand. */
export function createActs(deps: ActDeps & Omit<NewMrDeps, 'fetchImpl'>): Pick<Deps, 'applyChange' | 'approve' | 'newMr' | 'looks'> {
  return { applyChange: createApply(deps), approve: createApprove(deps), newMr: createNewMr(deps), looks: createChecks(deps) }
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

/** Part of a request's path: a forge's own ids, never a slash or a dot. */
const id = (v: unknown): v is string => typeof v === 'string' && /^\w+$/.test(v)
const count = (v: unknown): v is number => v === 0 || nth(v)
function changeOf(v: unknown): MrChangeRef | null {
  const { thread, comment, nth: which, head, change } = (v ?? {}) as Record<string, unknown>
  const { lines, above, below } = (change ?? {}) as Record<string, unknown>
  if (!id(thread) || !id(comment) || !id(head) || !count(which) || !Array.isArray(lines) || !lines.every((l) => typeof l === 'string')) return null
  const ref = { thread, comment, nth: which, head }
  if (above === undefined && below === undefined) return { ...ref, change: { lines } }
  return count(above) && count(below) ? { ...ref, change: { lines, above, below } } : null
}

/** M21, M59–M61: what a person does with a thread; the window's arguments are checked here. Answers who counts the threads that wait (M71). */
export function serveTalk(ipc: Pick<IpcMain, 'handle'>, d: Deps, { branches, branch, updateBranch, solveBranch }: Pick<ReturnType<typeof createBranches>, 'branches' | 'branch' | 'updateBranch' | 'solveBranch'> = createBranches()): Pick<ReturnType<typeof createWaiting>, 'fill'> {
  const waiting = createWaiting(d.read)
  const moved = async <R extends object>(url: string, done: Promise<R>): Promise<R> => {
    const r = await done
    if (!('error' in r)) waiting.forget(url)
    return r
  }
  const unknown = (): { error: string } => ({ error: t('That thread is not in this MR') })
  // M100: the window alone asks for what happened and for the reactions.
  ipc.handle('atril:mr:threads', (_e, url: unknown) => d.read(typeof url === 'string' ? url : '', true))
  ipc.handle('atril:mr:reply', (_e, url: unknown, id: unknown, body: unknown) => (typeof url === 'string' && typeof id === 'string' && typeof body === 'string' ? moved(url, d.reply(url, id, body)) : { error: t('Write a reply') }))
  ipc.handle('atril:mr:resolve', (_e, url: unknown, id: unknown, resolved: unknown) => (typeof url === 'string' && typeof id === 'string' && typeof resolved === 'boolean' ? moved(url, d.resolve(url, id, resolved)) : unknown()))
  ipc.handle('atril:mr:suggest', (_e, url: unknown, id: unknown, hint: unknown) => (typeof url === 'string' && typeof id === 'string' ? d.suggest(url, id, typeof hint === 'string' ? hint : '') : unknown()))
  ipc.handle('atril:mr:fixThread', (_e, url: unknown, id: unknown) => (typeof url === 'string' && typeof id === 'string' ? d.fixThread(url, id) : unknown()))
  ipc.handle('atril:mr:react', (_e, url: unknown, comment: unknown, emoji: unknown, on: unknown) => (typeof url === 'string' && typeof comment === 'string' && typeof emoji === 'string' && typeof on === 'boolean' ? d.react(url, comment, emoji, on) : { error: t('That comment is not in this MR') }))
  const elsewhere = (): { error: string } => ({ error: t('That line is not in this MR') })
  ipc.handle('atril:mr:commentLine', (_e, url: unknown, v: unknown) => {
    const note = noteOf(v)
    return typeof url === 'string' && note ? moved(url, d.commentLine(url, note)) : elsewhere()
  })
  ipc.handle('atril:mr:fixLines', (_e, url: unknown, v: unknown) => {
    const fix = fixOf(v)
    return typeof url === 'string' && fix ? d.fixLines(url, fix) : elsewhere()
  })
  const gone = (): MrActResult => ({ error: t('This MR is no longer in the list: refresh'), fix: 'retry' })
  ipc.handle('atril:mr:applyChange', (_e, url: unknown, v: unknown, confirmed: unknown) => {
    const change = changeOf(v)
    return typeof url === 'string' && change ? moved(url, d.applyChange(url, change, confirmed === true)) : gone()
  })
  ipc.handle('atril:mr:approve', (_e, url: unknown, head: unknown, confirmed: unknown) => (typeof url === 'string' && id(head) ? d.approve(url, head, confirmed === true) : gone()))
  // An id that is not a text is no work's: it answers that one is gone.
  ipc.handle('atril:mr:branches', () => branches())
  ipc.handle('atril:mr:branch', (_e, id: unknown) => branch(String(id)))
  ipc.handle('atril:mr:updateBranch', (_e, id: unknown) => updateBranch(String(id)))
  ipc.handle('atril:mr:solveBranch', (_e, id: unknown) => solveBranch(String(id)))
  serveNewMr(ipc, d.newMr)
  serveChecks(ipc, d.looks)
  return waiting
}
