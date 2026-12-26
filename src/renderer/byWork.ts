import { useSyncExternalStore } from 'react'

export interface ByWork<T> {
  get(work: string): T
  change(work: string, to: Partial<T>): void
  use(work: string): T
}

/** What each work holds half done, out of React: what draws it goes away with its tab or its work, and the words must not. */
// ponytail: in memory, so it goes when Atril closes.
export function byWork<T extends object>(none: T): ByWork<T> {
  const all = new Map<string, T>()
  const heard = new Set<() => void>()
  const subscribe = (f: () => void): (() => void) => {
    heard.add(f)
    return () => void heard.delete(f)
  }
  const get = (work: string): T => all.get(work) ?? none
  return {
    get,
    change(work, to) {
      all.set(work, { ...get(work), ...to })
      heard.forEach((f) => f())
    },
    use: (work) => useSyncExternalStore(subscribe, () => get(work))
  }
}
