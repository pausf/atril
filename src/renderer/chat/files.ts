import { createContext } from 'react'
import type { FoundFile } from '../../preload/api'

/** W1892: whose files the messages name; none where there is no Mac to show them on. */
export const FilesOf = createContext<string | null>(null)

let waiting: { work: string; name: string; tell: (f: FoundFile | null) => void }[] = []

/** All those a page of messages names are asked for at once. */
export function whereIs(work: string, name: string): Promise<FoundFile | null> {
  // Most inline code of several words is an order, not a path, and main is not asked about it.
  if ((/\s/.test(name) && !/[./]/.test(name)) || /[\n*<>|"]/.test(name) || name.length > 400) return Promise.resolve(null)
  return new Promise((tell) => {
    waiting.push({ work, name, tell })
    if (waiting.length === 1) queueMicrotask(flush)
  })
}

/** What main takes in one go. */
const MOST = 60
function flush(): void {
  const all = waiting
  waiting = []
  for (const work of new Set(all.map((w) => w.work))) {
    const of = all.filter((w) => w.work === work)
    for (let at = 0; at < of.length; at += MOST) {
      const some = of.slice(at, at + MOST)
      void window.atril.chat
        .where(work, some.map((w) => w.name))
        .catch(() => [])
        .then((found) => some.forEach((w, i) => w.tell(found[i] ?? null)))
    }
  }
}
