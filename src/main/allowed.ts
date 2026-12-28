import { appendFile, mkdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { QuickAnswer } from '../preload/api'
import { t } from './lang'
import { atrilHome } from './paths'
import { readRecords } from './workspaces'

/** W1715: the kinds of command a work no longer asks for, one a line; the hook reads it too. */
const fileOf = (session: string): string => join(atrilHome(), 'allowed', session)
const kinds = async (session: string): Promise<string[]> => (await readFile(fileOf(session), 'utf8').catch(() => '')).split('\n').filter(Boolean)

export async function keepAllowed(session: string, kind: string): Promise<boolean> {
  try {
    if ((await kinds(session)).includes(kind)) return true
    await mkdir(join(atrilHome(), 'allowed'), { recursive: true })
    await appendFile(fileOf(session), `${kind}\n`)
    return true
  } catch {
    return false
  }
}

const sessionOf = async (id: string): Promise<string | undefined> => (await readRecords()).find((r) => r.id === id)?.session

/** W1716. */
export async function allowed(id: string): Promise<string[]> {
  const session = await sessionOf(id)
  return session ? kinds(session) : []
}

/** W1716: from now on that work asks for them again. */
export async function askAgain(id: string, kind: string): Promise<QuickAnswer> {
  const session = await sessionOf(id)
  if (!session) return { ok: true }
  const now = await kinds(session)
  if (!now.includes(kind)) return { ok: true }
  try {
    await writeFile(fileOf(session), now.filter((k) => k !== kind).map((k) => `${k}\n`).join(''))
    return { ok: true }
  } catch {
    return { error: t("I could not take it out of Atril's folder: it is still allowed by itself.") }
  }
}
