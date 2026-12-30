import { watch, type FSWatcher } from 'node:fs'
import { mkdir, readFile, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type { SubagentEntry, SubagentLine, TeamMember } from '../preload/api'
import { parseSubagentLog } from './subagent-log'
import { atrilHome } from './paths'
import { memberOf } from './team'
import { readRecordsOrNone } from './workspaces'
import { branchIn } from './worktrees'

export const subagentsDir = (): string => join(atrilHome(), 'subagents')
export const subagentsFile = (session: string): string => join(subagentsDir(), `${session}.json`)

/** An entry as the hook stores it: the transcript path never leaves main. */
export type StoredSubagent = SubagentEntry & { transcript?: string }

const MAX_DESCRIPTION = 120

/** The entries only, never a leftover pending queue; null when the file is unreadable (a foreign or half-written one). */
export async function readSubagents(session: string): Promise<StoredSubagent[] | null> {
  let raw: string
  try {
    raw = await readFile(subagentsFile(session), 'utf8')
  } catch {
    return []
  }
  try {
    const { entries } = JSON.parse(raw) as { entries?: Partial<StoredSubagent>[] }
    return (Array.isArray(entries) ? entries : []).flatMap((e) =>
      typeof e.id === 'string' && typeof e.type === 'string' && typeof e.startedAt === 'number'
        ? [
            {
              id: e.id,
              type: e.type,
              startedAt: e.startedAt,
              ...(typeof e.description === 'string' && { description: e.description }),
              ...(typeof e.transcript === 'string' && { transcript: e.transcript }),
              ...(typeof e.endedAt === 'number' && { endedAt: e.endedAt })
            }
          ]
        : []
    )
  } catch {
    return null
  }
}

async function metaDescription(transcript: string): Promise<string | undefined> {
  try {
    const { description } = JSON.parse(await readFile(transcript.replace(/\.jsonl$/, '.meta.json'), 'utf8')) as { description?: unknown }
    return typeof description === 'string' ? description.replace(/\s+/g, ' ').trim().slice(0, MAX_DESCRIPTION) : undefined
  } catch {
    return undefined
  }
}

export interface SubagentsOptions {
  emit: (id: string, entries: SubagentEntry[]) => void
}

interface Told {
  path: string
  size: number
  at: number
  member: ReturnType<typeof memberOf>
}

export function createSubagents({ emit }: SubagentsOptions) {
  // Compared by content: an endedAt flip changes neither the length nor the ids.
  const known = new Map<string, string>()
  // A description never changes once written; a missing meta is not cached, so it is read again.
  const descriptions = new Map<string, string>()
  /** W1861: by work and subagent, what its transcript told and what it was read from. */
  const told = new Map<string, Map<string, Told>>()
  let watcher: FSWatcher | undefined

  async function toWindow(entries: StoredSubagent[]): Promise<SubagentEntry[]> {
    return Promise.all(
      entries.map(async ({ transcript, description, ...e }) => {
        if (transcript === undefined) return { ...e, ...(description !== undefined && { description }) }
        let d = descriptions.get(transcript)
        if (d === undefined) {
          d = await metaDescription(transcript)
          if (d !== undefined) descriptions.set(transcript, d)
        }
        return { ...e, ...(d !== undefined && { description: d }) }
      })
    )
  }

  // W1860: one after the other, or the slower of two would tell last what it read first.
  let queue: Promise<void> = Promise.resolve()
  const refresh = (): Promise<void> => (queue = queue.catch(() => undefined).then(pass))

  // ponytail: rereads every record per watch event; filter by the event's filename if bursts get heavy.
  async function pass(): Promise<void> {
    for (const ws of await readRecordsOrNone()) {
      const stored = await readSubagents(ws.session)
      if (!stored) continue
      const entries = await toWindow(stored)
      const body = JSON.stringify(entries)
      if (body === (known.get(ws.id) ?? '[]')) continue
      known.set(ws.id, body)
      emit(ws.id, entries)
    }
  }

  return {
    refresh,
    get: async (id: string): Promise<SubagentEntry[]> => {
      const ws = (await readRecordsOrNone()).find((w) => w.id === id)
      const stored = ws && (await readSubagents(ws.session))
      return stored ? toWindow(stored) : []
    },
    /** W68: only the path the hook stored for this agent in this workspace is ever read. */
    // ponytail: rereads the whole transcript on every poll; read only its tail once one weighs several MB.
    log: async (id: string, agentId: string): Promise<SubagentLine[]> => {
      const ws = (await readRecordsOrNone()).find((w) => w.id === id)
      const transcript = ws && (await readSubagents(ws.session))?.find((e) => e.id === agentId)?.transcript
      if (!transcript) return []
      try {
        return parseSubagentLog(await readFile(transcript, 'utf8'))
      } catch {
        return []
      }
    },
    /** W1522: every listed subagent, told whole. */
    // ponytail: one that grew is reread whole; read only what was added once one weighs several MB.
    team: async (id: string): Promise<TeamMember[]> => {
      const works = await readRecordsOrNone()
      for (const work of told.keys()) if (!works.some((w) => w.id === work)) told.delete(work)
      const ws = works.find((w) => w.id === id)
      if (!ws) return []
      const entries = (await readSubagents(ws.session)) ?? []
      const before = told.get(id)
      const after = new Map<string, Told>()
      const read = async (e: StoredSubagent): Promise<Told['member']> => {
        const path = e.transcript!
        const now = await stat(path)
        const kept = before?.get(e.id)
        const same = kept?.path === path && kept.size === now.size && kept.at === now.mtimeMs
        const member = same ? kept.member : memberOf(e.id, await readFile(path, 'utf8'), ws.path)
        after.set(e.id, { path, size: now.size, at: now.mtimeMs, member })
        return member
      }
      const team = await Promise.all(
        entries.map(async (e) => {
          // No path rejects too, as a file that is gone does.
          const { own, ...m } = await read(e).catch(() => memberOf(e.id, '', ws.path))
          const branch = m.branch ?? (own && (await branchIn(own)))
          return { ...m, ...(branch && { branch }) }
        })
      )
      // Only now: the card and the tab ask at once, and an empty one would have the second read them all.
      told.set(id, after)
      return team
    },
    async start(): Promise<void> {
      await mkdir(subagentsDir(), { recursive: true })
      // Like the watcher's: a damaged workspaces.json (W145) must not reject the app's start.
      await refresh().catch(() => undefined)
      watcher = watch(subagentsDir(), () => void refresh().catch(() => undefined))
    },
    stop(): void {
      watcher?.close()
    }
  }
}
