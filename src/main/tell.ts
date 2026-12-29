import { mkdir, rename, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QuickAnswer } from '../preload/api'
import { t } from './lang'
import { atrilHome } from './paths'
import { run as defaultRun, type Runner } from './run'
import { liveWorkspace } from './status'
import { readSubagents } from './subagents'
import { CONTROL } from './tmux'

export const tellDir = (session: string): string => join(atrilHome(), 'tell', session)

const MOST = 10_000
let nth = 0

/** W1810: nothing is typed; the hook finds the file and hands it to the subagent (W1811). */
export async function tellSubagent(id: string, agentId: string, text: string, run: Runner = defaultRun): Promise<QuickAnswer> {
  const line = text.replace(CONTROL, '').trim()
  if (!line) return { error: t('There is nothing to send.') }
  if (line.length > MOST) return { error: t('It is too long: 10,000 characters at most.') }
  const ws = await liveWorkspace(id, run)
  const runs = ws && (await readSubagents(ws.session))?.some((e) => e.id === agentId && e.endedAt === undefined)
  // The id names a folder.
  if (!ws || !runs || !/^[\w-]+$/.test(agentId)) return { error: t('That subagent has already finished.'), ended: true }
  const dir = join(tellDir(ws.session), agentId)
  await mkdir(dir, { recursive: true })
  // One file per message, renamed in whole: main only adds and the hook only deletes. Its name is its order.
  const file = join(dir, `${Date.now()}-${String(nth++).padStart(6, '0')}`)
  await writeFile(`${file}.tmp`, line)
  await rename(`${file}.tmp`, file)
  return { ok: true }
}
