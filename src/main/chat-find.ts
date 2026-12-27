import type { IpcMain } from 'electron'
import type { ChatFinds, ChatFound, ChatMessage, ChatPage, ChatSaid } from '../preload/api'
import { filesIn, flat, fold } from '../preload/words'

type PageOf = (id: string, cursor?: string) => Promise<ChatPage>

const AT_ONCE = 4
const BY_WORK = 5
const IN_ALL = 30

const asked = (raw: string): string => fold(flat(raw).slice(0, 200))

function matchIn(m: ChatMessage, words: string): ChatFound | null {
  if (m.kind !== 'agent' && m.kind !== 'person') return null
  const text = flat(m.kind === 'person' ? filesIn(m.text).words : m.text)
  const at = fold(text).indexOf(words)
  if (at < 0) return null
  const end = at + words.length
  return { id: m.id, at: m.at, who: m.kind, before: text.slice(Math.max(0, at - 60), at), match: text.slice(at, end), after: text.slice(end, end + 60) }
}

/** W1646: the messages of a conversation with those words, the latest `most` first; null when nobody waits for it any more. */
export async function findIn(pageOf: PageOf, id: string, raw: string, live: () => boolean, most: number): Promise<ChatFinds | null> {
  const words = asked(raw)
  const found: ChatFound[] = []
  if (words.length < 2) return { found, more: false }
  let cursor: string | undefined
  do {
    const page = await pageOf(id, cursor)
    if (!live()) return null
    if ('unreadable' in page) return page
    for (const m of page.messages.toReversed()) {
      const one = matchIn(m, words)
      if (!one) continue
      if (found.length === most) return { found, more: true }
      found.push(one)
    }
    cursor = page.more ? page.cursor : undefined
  } while (cursor !== undefined)
  return { found, more: false }
}

/** W1662, W1663: in every work, the latest first; null when nobody waits for it any more. */
export async function findAll(pageOf: PageOf, ids: string[], raw: string, live: () => boolean): Promise<ChatSaid[] | null> {
  if (asked(raw).length < 3) return []
  const said: ChatSaid[] = []
  const left = [...ids]
  const reader = async (): Promise<void> => {
    for (let work = left.shift(); work !== undefined && live(); work = left.shift()) {
      const finds = await findIn(pageOf, work, raw, live, BY_WORK).catch(() => undefined)
      if (finds && 'found' in finds) said.push(...finds.found.map((f) => ({ ...f, work: work! })))
    }
  }
  await Promise.all(Array.from({ length: AT_ONCE }, reader))
  return live() ? said.sort((a, b) => b.at.localeCompare(a.at)).slice(0, IN_ALL) : null
}

export function serveFind(ipc: Pick<IpcMain, 'handle'>, pageOf: PageOf, works: () => Promise<{ id: string }[]>): void {
  /** By window: a conversation can take seconds to read, and only the last words matter. */
  const lastOnly = () => {
    const last = new Map<number, symbol>()
    return (window: number): (() => boolean) => {
      const mine = Symbol()
      last.set(window, mine)
      return () => last.get(window) === mine
    }
  }
  const one = lastOnly()
  const all = lastOnly()
  ipc.handle('atril:chat:find', ({ sender }, id: unknown, words: unknown) => findIn(pageOf, String(id), String(words), one(sender.id), 100))
  ipc.handle('atril:chat:find-all', async ({ sender }, words: unknown) => {
    const live = all(sender.id)
    const ids = (await works()).map((w) => w.id)
    return findAll(pageOf, ids, String(words), live)
  })
}
