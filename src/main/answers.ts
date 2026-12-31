import type { IpcMain } from 'electron'
import type { QuickChoice } from '../preload/api'
import { allowed, askAgain } from './allowed'
import { askAside } from './aside'
import type { Runner } from './run'
import { answerLanded, backgroundOf, composeAgent } from './status'
import { tellSubagent } from './tell'
import { sessionName } from './tmux'

/** What is said to an agent that waits, and what it no longer asks for (W1716). */
export function serveAnswers(ipc: Pick<IpcMain, 'handle'>, run: Runner): void {
  const tell = (id: unknown, agent: unknown, text: unknown) => tellSubagent(String(id), String(agent), typeof text === 'string' ? text : '', run)
  // W1818: MCP's `write_to_agent` comes by this one, with its subagent when it names one.
  ipc.handle('atril:status:compose', (_e, id: unknown, text: unknown, agent: unknown) => (typeof agent === 'string' ? tell(id, agent, text) : composeAgent(String(id), typeof text === 'string' ? text : '', run)))
  ipc.handle('atril:status:tell', (_e, id: unknown, agent: unknown, text: unknown) => tell(id, agent, text))
  // answerAgent checks the shape itself: the window's value is never trusted. W339: ok only once the answer landed.
  ipc.handle('atril:status:answer', (_e, id: unknown, choice: unknown) => answerLanded(String(id), choice as QuickChoice, run))
  ipc.handle('atril:chat:aside', (_e, id: unknown, question: unknown) => askAside(String(id), String(question), run))
  ipc.handle('atril:status:background', (_e, id: unknown) => backgroundOf(sessionName(String(id))))
  ipc.handle('atril:status:allowed', (_e, id: unknown) => allowed(String(id)))
  ipc.handle('atril:status:askAgain', (_e, id: unknown, kind: unknown) => askAgain(String(id), String(kind)))
}
