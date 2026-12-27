import type { Notice } from '../../preload/api'
import { present } from '../notify'

/** MC9: a notice as the one outside needs it: the Mac's words, and what it is about. */
export type Told = Pick<Notice, 'id' | 'kind' | 'at' | 'read' | 'url' | 'workspaceId'> & { title: string; body: string }

const told = (n: Notice): Told => {
  const { title, body } = present(n)
  return { id: n.id, kind: n.kind, at: n.at, read: n.read, title, body, ...(n.url && { url: n.url }), ...(n.workspaceId && { workspaceId: n.workspaceId }) }
}

/** MC9: who waits for a notice, and the feed that wakes them. */
export function createWaiting(list: () => Promise<Notice[]>) {
  const awake = new Set<() => void>()
  return {
    /** Each new state of the feed. */
    changed: (): void => awake.forEach((wake) => wake()),
    async wait(after = Date.now() - 1, seconds = 50, signal?: AbortSignal): Promise<{ notices: Told[]; next: number }> {
      const until = Date.now() + seconds * 1000
      for (;;) {
        // Listening before looking: one that comes in between wakes it.
        let wake!: () => void
        const news = new Promise<void>((yes) => (wake = yes))
        awake.add(wake)
        const timer = setTimeout(wake, Math.max(0, until - Date.now()))
        signal?.addEventListener('abort', wake)
        try {
          const fresh = (await list()).filter((n) => n.at > after)
          if (fresh.length > 0) return { notices: fresh.map(told).reverse(), next: Math.max(...fresh.map((n) => n.at)) }
          if (signal?.aborted || Date.now() >= until) return { notices: [], next: after }
          await news
        } finally {
          clearTimeout(timer)
          awake.delete(wake)
          signal?.removeEventListener('abort', wake)
        }
      }
    }
  }
}
