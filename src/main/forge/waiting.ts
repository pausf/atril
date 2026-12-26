import type { MrLists, MrThreads } from '../../preload/api'
import { pool } from './mrs'

const MOST = 20
const PARALLEL = 6

/** M71: how many threads of each of your MRs wait for you, read again only when the MR moved. */
export function createWaiting(read: (url: string) => Promise<MrThreads>) {
  const seen = new Map<string, { at: string; n: number }>()
  return {
    async fill(lists: MrLists): Promise<MrLists> {
      const talked = lists.mine.filter((m) => m.notes || m.lineNotes).sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
      await pool(talked.slice(0, MOST), PARALLEL, async (m) => {
        const known = seen.get(m.url)
        if (known?.at === m.updatedAt) return void (m.waiting = known.n)
        const reading = { at: '', n: 0 }
        seen.set(m.url, reading)
        const r = await read(m.url).catch(() => undefined)
        // GitHub says which are resolved apart; without it a closed one would count.
        if (!r || 'error' in r || (m.forge === 'github' && r.threads.some((th) => th.file && th.resolved === undefined))) return
        m.waiting = r.threads.filter((th) => th.yourTurn && !th.resolved).length
        // Forgotten meanwhile: the person did something after this was read.
        if (seen.get(m.url) === reading) seen.set(m.url, { at: m.updatedAt, n: m.waiting })
      })
      return lists
    },
    forget: (url: string): void => void seen.delete(url)
  }
}
