import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaEntry, QaStep } from '../preload/api'
import { reportFile, shotsDir } from './qa-profile'

const MAX_TEXT = 400
const MAX_STEPS = 30
const MAX_FILE = 1024 * 1024
const STATUSES = ['pass', 'fail', 'untested'] as const
const VIEW = /^[a-z0-9][a-z0-9-]{0,39}$/

const cut = (v: unknown): string => (typeof v === 'string' ? v.slice(0, MAX_TEXT) : '')
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A step's screenshot counts only as a bare file name of the QA folder: never a path, never a link. */
async function shotOf(dir: string, name: unknown): Promise<{ shot: string; shotAt: number } | null> {
  if (typeof name !== 'string' || name === '' || name === '..' || /[\\/\0]/.test(name)) return null
  const st = await lstat(join(dir, name)).catch(() => null)
  return st?.isFile() ? { shot: name, shotAt: st.mtimeMs } : null
}

async function validStep(dir: string, raw: unknown): Promise<QaStep | null> {
  if (!isObject(raw) || typeof raw['text'] !== 'string') return null
  const { ms, view } = raw
  return {
    text: cut(raw['text']),
    ...(typeof ms === 'number' && Number.isFinite(ms) && ms >= 0 && { ms }),
    ...(typeof view === 'string' && VIEW.test(view) && { view }),
    ...(await shotOf(dir, raw['shot']))
  }
}

/** W114: report.json is a model's text: only what validates is answered. */
export async function readEntries(id: string, ids: Set<string>): Promise<{ entries: QaEntry[]; at: number }> {
  const file = reportFile(id)
  const st = await lstat(file).catch(() => null)
  if (!st?.isFile() || st.size > MAX_FILE) return { entries: [], at: 0 }
  let parsed: unknown
  try {
    parsed = JSON.parse(await readFile(file, 'utf8'))
  } catch {
    return { entries: [], at: 0 }
  }
  const list = isObject(parsed) ? parsed['criteria'] : null
  if (!Array.isArray(list)) return { entries: [], at: st.mtimeMs }
  const byId = new Map<string, QaEntry>()
  for (const raw of list) {
    if (!isObject(raw) || typeof raw['id'] !== 'string' || !ids.has(raw['id'])) continue
    const status = STATUSES.find((s) => s === raw['status'])
    if (!status) continue
    const steps = (await Promise.all((Array.isArray(raw['steps']) ? raw['steps'] : []).slice(0, MAX_STEPS).map((s) => validStep(shotsDir(id), s)))).filter((s): s is QaStep => s !== null)
    byId.delete(raw['id'])
    byId.set(raw['id'], { id: raw['id'], status, note: cut(raw['note']), steps })
  }
  return { entries: [...byId.values()], at: st.mtimeMs }
}
