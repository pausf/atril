import { isDeepStrictEqual } from 'node:util'
import type { Asked } from '../../preload/api'

/** How something asked from outside ended, or how it stands. */
export type Ended = { done: unknown } | { refused: 'person' | 'late' | 'off' | 'changed' }
export type Stands = Ended | { asked: number; state: 'waits' | 'doing' }

export interface Ask {
  title: string
  args: Record<string, unknown>
  /** What is behind the arguments, as the person sees it. */
  seen?: unknown
  /** The same, read again. */
  look?: () => Promise<unknown>
  run: () => Promise<unknown>
}

/** MC17, MC18: how long a request waits, and how long its answer is kept. */
const LASTS = 10 * 60_000
const MOST = 20

interface Request extends Ask {
  asked: Asked
  settle: (e: Ended | Promise<Ended>) => void
  timer: NodeJS.Timeout
}

const failure = (value: unknown): string | undefined => {
  const why = typeof value === 'object' && value !== null && 'error' in value ? value.error : undefined
  return why === undefined ? undefined : String(why)
}

/** MC16–MC22: what waits for the person's yes. Kept here and not in the window: closing it neither loses it nor says yes. */
export function createLeave({ changed, tell }: { changed: (shown: Asked[]) => void; tell: (asked: Asked) => void }) {
  let last = 0
  const waiting = new Map<number, Request>()
  /** What was let be done and could not: only to be read. */
  const failed = new Map<number, Asked>()
  const ends = new Map<number, Promise<Ended>>()
  const list = (): Asked[] => [...waiting.values()].map((r) => r.asked).concat([...failed.values()])

  const keep = (id: number, end: Promise<Ended>): void => {
    ends.set(id, end)
    const forget = (): void => void setTimeout(() => ends.delete(id), LASTS).unref()
    end.then(forget, forget)
  }
  /** Out of those waiting before anything runs: a second answer finds nothing. */
  const close = (id: number, how: (r: Request) => Ended | Promise<Ended>): boolean => {
    const r = waiting.get(id)
    if (!r) return false
    waiting.delete(id)
    clearTimeout(r.timer)
    r.settle(how(r))
    changed(list())
    return true
  }
  const fail = (asked: Asked, why: string): void => {
    failed.set(asked.id, { ...asked, failed: why })
    changed(list())
  }
  const carryOut = async (r: Request): Promise<Ended> => {
    try {
      if (r.look && !isDeepStrictEqual(await r.look(), r.seen)) {
        fail(r.asked, 'changed')
        return { refused: 'changed' }
      }
      const done = await r.run()
      const why = failure(done)
      if (why !== undefined) fail(r.asked, why)
      return { done }
    } catch (e) {
      fail(r.asked, e instanceof Error ? e.message : String(e))
      throw e
    }
  }

  return {
    list,
    /** Its number; the one it has if the same is already waiting; nothing when there are too many. */
    ask(what: Ask): number | undefined {
      const same = [...waiting.values()].find((r) => r.title === what.title && isDeepStrictEqual([r.args, r.seen], [what.args, what.seen]))
      if (same) return same.asked.id
      if (waiting.size >= MOST) return undefined
      const id = ++last
      const asked: Asked = { id, title: what.title, args: what.args, at: Date.now(), ...(what.seen !== undefined && { seen: what.seen }) }
      let settle!: Request['settle']
      keep(id, new Promise<Ended>((yes) => (settle = yes)))
      waiting.set(id, { ...what, asked, settle, timer: setTimeout(() => close(id, () => ({ refused: 'late' })), LASTS) })
      changed(list())
      tell(asked)
      return id
    },
    /** What needs no leave, that can also take long. */
    begin(run: () => Promise<unknown>): number {
      keep(++last, run().then((done) => ({ done })))
      return last
    },
    /** A no to one that failed only takes it away. */
    answer(id: number, yes: boolean): boolean {
      if (!yes && failed.delete(id)) return changed(list()), true
      return close(id, (r) => (yes ? carryOut(r) : { refused: 'person' }))
    },
    /** MC18: how it ended, or how it stands after a while; nothing when it is not known. */
    async wait(id: number, ms = 50_000, signal?: AbortSignal): Promise<Stands | undefined> {
      const end = ends.get(id)
      if (!end) return undefined
      let stop!: () => void
      const enough = new Promise<undefined>((yes) => (stop = () => yes(undefined)))
      const timer = setTimeout(stop, ms)
      signal?.addEventListener('abort', stop)
      try {
        return (await Promise.race([end, enough])) ?? { asked: id, state: waiting.has(id) ? 'waits' : 'doing' }
      } finally {
        clearTimeout(timer)
        signal?.removeEventListener('abort', stop)
      }
    },
    shut: (): void => [...waiting.keys()].forEach((id) => close(id, () => ({ refused: 'off' })))
  }
}
