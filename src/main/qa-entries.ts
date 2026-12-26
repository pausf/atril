import { lstat, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QaEntry, QaStep } from '../preload/api'
import { reportFile, shotsDir } from './qa-profile'

const MAX_TEXT = 400
const MAX_STEPS = 30
const STATUSES = ['pass', 'fail', 'untested'] as const

function cut(v: unknown): string {
  return typeof v === 'string' ? v.slice(0, MAX_TEXT) : ''
}
export const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)

/** A step's screenshot counts only as a bare file name of the QA folder: never a path, never a link. */
async function shotOf(dir: string, name: unknown): Promise<{ shot: string; shotAt: number } | null> {
  if (typeof name !== 'string' || /[\\/\0]/.test(name)) return null
  const st = await lstat(join(dir, name)).catch(() => undefined)
  return st?.isFile() ? { shot: name, shotAt: st.mtimeMs } : null
}

async function validStep(dir: string, raw: unknown): Promise<QaStep | null> {
  if (!isObject(raw) || typeof raw['text'] !== 'string') return null
  const { ms, view } = raw
  return {
    text: cut(raw['text']),
    ...(Number.isFinite(ms) && (ms as number) >= 0 && { ms: ms as number }),
    ...(typeof view === 'string' && /^[a-z0-9][a-z0-9-]{0,39}$/.test(view) && { view }),
    ...(await shotOf(dir, raw['shot']))
  }
}

/** W114: report.json is a model's text: only what validates is answered. */
export async function readEntries(id: string, ids: Set<string>): Promise<{ entries: QaEntry[]; at: number }> {
  const file = reportFile(id)
  const st = await lstat(file).catch(() => undefined)
  if (!st?.isFile() || st.size > 1024 * 1024) return { entries: [], at: 0 }
  let parsed: unknown
  try {
    parsed = JSON.parse(String(await readFile(file)))
  } catch {
    return { entries: [], at: 0 }
  }
  const list = isObject(parsed) ? parsed['criteria'] : null
  if (!Array.isArray(list)) return { entries: [], at: st.mtimeMs }
  const byId = new Map<string, QaEntry>()
  for (const raw of list) {
    const own = isObject(raw) && (raw['id'] as string)
    if (!own || !ids.has(own)) continue
    const status = STATUSES.find((s) => s === raw['status'])
    if (!status) continue
    const steps = (await Promise.all((Array.isArray(raw['steps']) ? raw['steps'] : []).slice(0, MAX_STEPS).map((s) => validStep(shotsDir(id), s)))).filter((s): s is QaStep => s !== null)
    byId.delete(own)
    byId.set(own, { id: own, status, note: cut(raw['note']), steps })
  }
  return { entries: [...byId.values()], at: st.mtimeMs }
}
