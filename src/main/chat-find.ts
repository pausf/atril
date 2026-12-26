import type { IpcMain } from 'electron'
import type { ChatFinds, ChatFound, ChatMessage, ChatPage } from '../preload/api'
import { filesIn, flat, fold } from '../preload/words'

type PageOf = (id: string, cursor?: string) => Promise<ChatPage>

function matchIn(m: ChatMessage, words: string): ChatFound | null {
  if (m.kind !== 'agent' && m.kind !== 'person') return null
  const text = flat(m.kind === 'person' ? filesIn(m.text).words : m.text)
  const at = fold(text).indexOf(words)
  if (at < 0) return null
  const end = at + words.length
  return { id: m.id, at: m.at, who: m.kind, before: text.slice(Math.max(0, at - 60), at), match: text.slice(at, end), after: text.slice(end, end + 60) }
}

/** W1646: the messages of a conversation with those words, the latest first; null when nobody waits for it any more. */
export async function findIn(pageOf: PageOf, id: string, raw: string, live: () => boolean): Promise<ChatFinds | null> {
  const words = fold(flat(raw).slice(0, 200))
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
      if (found.length === 100) return { found, more: true }
      found.push(one)
    }
    cursor = page.more ? page.cursor : undefined
  } while (cursor !== undefined)
  return { found, more: false }
}

export function serveFind(ipc: Pick<IpcMain, 'handle'>, pageOf: PageOf): void {
  /** By window: a conversation can take seconds to read, and only the last words matter. */
  const last = new Map<number, symbol>()
  ipc.handle('atril:chat:find', ({ sender }, id: unknown, words: unknown) => {
    const mine = Symbol()
    last.set(sender.id, mine)
    return findIn(pageOf, String(id), String(words), () => last.get(sender.id) === mine)
  })
}
