import type { IpcMain } from 'electron'
import type { QuickChoice } from '../preload/api'
import { allowed, askAgain } from './allowed'
import type { Runner } from './run'
import { answerLanded, composeAgent } from './status'

/** What is said to an agent that waits, and what it no longer asks for (W1716). */
export function serveAnswers(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  ipc.handle('atril:status:compose', (_e, id: unknown, text: unknown) => composeAgent(String(id), typeof text === 'string' ? text : '', run))
  // answerAgent checks the shape itself: the window's value is never trusted. W339: ok only once the answer landed.
  ipc.handle('atril:status:answer', (_e, id: unknown, choice: unknown) => answerLanded(String(id), choice as QuickChoice, run))
  ipc.handle('atril:status:allowed', (_e, id: unknown) => allowed(String(id)))
  ipc.handle('atril:status:askAgain', (_e, id: unknown, kind: unknown) => askAgain(String(id), String(kind)))
}
