import { mkdir, readFile, rm, writeFile } from 'node:fs/promises'
import { basename, join } from 'node:path'
import type { IpcMain } from 'electron'
import type { Tune, UsageResult, WorkspaceRecord } from '../preload/api'
import { agentArgv, effortError, hasLessons, MODELS } from './agent'
import { t } from './lang'
import { atrilHome } from './paths'
import { run as defaultRun, type Runner } from './run'
import { orProblem } from './state'
import { readSubagents } from './subagents'
import { paneDead, paneText, respawn, sessionName } from './tmux'
import { newest } from './transcript'
import { patchUi } from './ui'
import { listWorkspaces, readRecords, readRecordsOrNone, without, writeRecords } from './workspaces'

export const SHARES: readonly number[] = [10, 20, 40, 100]
const HOUR = 3_600_000

/** What the hook looks for (W1532) and the first reading of the week it is measured from (W1533). */
interface Mark {
  share: number
  from: number | null
  resetsAt: string | null
}
export const permanentFile = (session: string): string => join(atrilHome(), 'permanent', session)
const readMark = async (session: string): Promise<Partial<Mark> | null> => {
  try {
    return JSON.parse(await readFile(permanentFile(session), 'utf8')) as Partial<Mark>
  } catch {
    return null
  }
}
async function writeMark(session: string, mark: Mark): Promise<void> {
  await mkdir(join(atrilHome(), 'permanent'), { recursive: true })
  await writeFile(permanentFile(session), JSON.stringify(mark) + '\n')
}

const change = async (id: string, next: (r: WorkspaceRecord) => WorkspaceRecord): Promise<void> => writeRecords((await readRecords()).map((r) => (r.id === id ? next(r) : r)))
const week = (u: UsageResult): { pct: number; resetsAt: string | null } | null => ('error' in u ? null : u.sevenDay)

/** W1530, W1531, W1533: stores the choice; a live agent takes the new flags once it waits at its prompt (`retune`). */
export async function tuneWorkspace(id: string, raw: unknown, usage: UsageResult, run: Runner = defaultRun): Promise<{ ok: true } | { error: string }> {
  const { model = 'default', effort: asked = 'default', permanent, all } = (raw ?? {}) as Partial<Tune>
  if (!MODELS.includes(model)) return { error: t('«{model}» is not an available model', { model: String(model) }) }
  const wrong = effortError(asked)
  if (wrong !== null) return { error: wrong }
  if (permanent !== undefined && !SHARES.includes(permanent)) return { error: t('That share of the week is not one of the choices.') }
  const listed = await orProblem(() => listWorkspaces(run))
  if ('error' in listed) return { error: listed.error }
  const ws = listed.find((w) => w.id === id)
  if (!ws) return { error: t('That work no longer exists') }
  if (ws.mode === 'review') return { error: t('A review session keeps the model it started with.') }

  const effort = permanent === undefined ? asked : 'max'
  const live = ws.alive && !(await paneDead(ws.paneId, run))
  const moved = (ws.model ?? 'default') !== model || (ws.effort ?? 'default') !== effort
  await change(id, (rec) => ({
    ...without(rec, 'model', 'effort', 'permanent', 'tuning'),
    ...(model !== 'default' && { model }),
    ...(effort !== 'default' && { effort }),
    ...(permanent !== undefined && { permanent }),
    ...(live && (moved || rec.tuning) && { tuning: true as const })
  }))
  if (permanent === undefined) await rm(permanentFile(ws.session), { force: true })
  else {
    const now = week(usage)
    const was = await readMark(ws.session)
    await writeMark(ws.session, { from: was?.from ?? now?.pct ?? null, resetsAt: was?.resetsAt ?? now?.resetsAt ?? null, share: permanent })
  }
  if (all === true) await patchUi({ startWith: { model, effort } })
  return { ok: true }
}

/** Works whose new process is starting: what is typed before it draws its prompt may be lost. */
const starting = new Map<string, Promise<void>>()
export const booted = async (id: string): Promise<void> => starting.get(id)

/** Until the pane says the same twice, or ten seconds. */
async function drawn(paneId: string, run: Runner): Promise<void> {
  let last = ''
  for (let i = 0; i < 25; i++) {
    await new Promise((done) => setTimeout(done, 400))
    const text = (await paneText(paneId, run).catch(() => '')).trim()
    if (text && text === last) return
    last = text
  }
}

export const dropTuning = (id: string): Promise<void> => change(id, (r) => without(r, 'tuning'))

/**
 * W1531: the same pane, a new process with the record's flags and its own conversation, by name: `--continue` would take
 * the folder's last one, which may be the QA agent's. The session is never killed, for the QA pane lives in it.
 * False while a subagent runs: the new process would cut it.
 */
export async function retune(id: string, run: Runner, prompt?: string): Promise<boolean> {
  if (starting.has(id)) return false
  // Before the first await: whoever is about to type finds it.
  let ready = (): void => undefined
  starting.set(id, new Promise((done) => (ready = done)))
  const pane = await replace(id, run, prompt).catch(() => null)
  void (pane === null ? Promise.resolve() : drawn(pane, run)).finally(() => {
    starting.delete(id)
    ready()
  })
  return pane !== null
}

/** The pane that got the new process, or null. */
async function replace(id: string, run: Runner, prompt?: string): Promise<string | null> {
  const before = (await readRecords()).find((r) => r.id === id)
  if (!before?.tuning || (await readSubagents(before.session))?.some((e) => e.endedAt === undefined)) return null
  const talk = await newest(id)
  const resume = talk && 'file' in talk ? basename(talk.file, '.jsonl') : undefined
  // Whatever tmux answers: a pane it could not start reads as a stopped work, and reopening takes the new flags.
  const lessons = await hasLessons(before.path)
  // The flags are read as the mark goes: a choice made later marks it again.
  let rec: WorkspaceRecord = before
  await change(id, (r) => ((rec = r), without(r, 'tuning')))
  await respawn(rec.paneId, rec.path, agentArgv({ model: rec.model, effort: rec.effort, resume, prompt, lessons }), run).catch(() => undefined)
  if (prompt !== undefined) await writeFile(join(atrilHome(), 'state', `${sessionName(id)}.json`), JSON.stringify({ state: 'working', at: Math.floor(Date.now() / 1000), blocks: 0 }) + '\n')
  return rec.paneId
}

/** W1533: after each reading of the quota, the works whose share is spent; their mark is gone when this answers. */
export async function spentShares(usage: UsageResult): Promise<WorkspaceRecord[]> {
  const now = week(usage)
  if (!now) return []
  const spent: WorkspaceRecord[] = []
  for (const rec of await readRecordsOrNone()) {
    if (rec.permanent === undefined) continue
    const mark = await readMark(rec.session)
    // The same week's end comes rounded differently between readings.
    const another = !!mark?.resetsAt && !!now.resetsAt && Math.abs(Date.parse(mark.resetsAt) - Date.parse(now.resetsAt)) > HOUR
    const from = another ? 0 : (mark?.from ?? now.pct)
    if (now.pct - from >= rec.permanent || now.pct >= 100) {
      await rm(permanentFile(rec.session), { force: true })
      await change(rec.id, (r) => without(r, 'permanent'))
      spent.push(rec)
    } else if (another || typeof mark?.from !== 'number') await writeMark(rec.session, { share: rec.permanent, from, resetsAt: now.resetsAt })
  }
  return spent
}

export function serveTune(ipc: Pick<IpcMain, 'handle'>, run: Runner, usage: () => UsageResult): void {
  ipc.handle('atril:ws:tune', (_e, id: unknown, choice: unknown) => tuneWorkspace(String(id), choice, usage(), run))
}
