import { randomUUID } from 'node:crypto'
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { IpcMain } from 'electron'
import type { KeptAnswer, KeptMessage } from '../preload/api'
import { atrilHome } from './paths'

const MOST = 200
const LONGEST = 20_000

const isMessage = (v: unknown): v is KeptMessage => {
  const m = (v ?? {}) as Record<string, unknown>
  return ['id', 'at', 'text'].every((k) => typeof m[k] === 'string') && (m['who'] === 'agent' || m['who'] === 'person')
}

/** W1649: rejects when it cannot be read, so it is not written over; damaged, it is put aside. */
async function read(work: string): Promise<KeptMessage[]> {
  if (!/^[\w-]+$/.test(work)) throw new Error()
  const file = join(atrilHome(), 'kept', `${work}.json`)
  const raw = await readFile(file, 'utf8').catch((e: NodeJS.ErrnoException) => {
    if (e.code === 'ENOENT') return '[]'
    throw e
  })
  try {
    const list = JSON.parse(raw) as unknown
    if (Array.isArray(list) && list.every(isMessage)) return list
  } catch {
    // Put aside below.
  }
  await rename(file, join(atrilHome(), 'kept', `${work}.damaged-${Date.now()}.json`))
  return []
}

async function change(work: string, m: unknown, on: boolean): Promise<KeptAnswer> {
  if (!isMessage(m)) return { refused: 'disk' }
  const was = await read(work)
  const others = was.filter((x) => x.id !== m.id)
  if (on && others.length === MOST) return { refused: 'full' }
  const kept = on ? [...others, { id: m.id, at: m.at, who: m.who, text: m.text.slice(0, LONGEST) }].sort((a, b) => b.at.localeCompare(a.at)) : others
  const dir = join(atrilHome(), 'kept')
  await mkdir(dir, { recursive: true })
  const temp = join(dir, `${work}.${randomUUID()}.tmp`)
  try {
    await writeFile(temp, JSON.stringify(kept, null, 2) + '\n')
    await rename(temp, join(dir, `${work}.json`))
  } finally {
    await rm(temp, { force: true })
  }
  return { kept }
}

/** W1649: the messages kept of each work. */
export function serveKept(ipc: Pick<IpcMain, 'handle'>): void {
  // One after another, reading included, so two presses never write over each other.
  let queue: Promise<unknown> = Promise.resolve()
  const inTurn = <T>(what: () => Promise<T>, failed: T): Promise<T> => {
    const mine = queue.then(what).catch(() => failed)
    queue = mine
    return mine
  }
  ipc.handle('atril:chat:kept', (_e, work: unknown) => inTurn(() => read(String(work)), []))
  ipc.handle('atril:chat:keep', (_e, work: unknown, m: unknown, on: unknown) => inTurn(() => change(String(work), m, on === true), { refused: 'disk' }))
}
