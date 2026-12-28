import type { MrItem } from '../../preload/api'
import { useCallback, useEffect, useRef, useState, useSyncExternalStore, type RefObject } from 'react'

export type Side = 'team' | 'changes'
export type List = 'notices' | 'pods' | 'tests' | 'board'
/** PH18: what is on screen; nothing, the works. In the history, so the phone's own gesture goes back. */
export interface Screen {
  work?: string
  /** PH54: which of its sides, when it is not its conversation. */
  side?: Side
  /** PH58: a bot's conversation. */
  bot?: string
  /** PH63: the sheet of a new one, over the works. */
  newBot?: true
  /** PH50: all that waits. */
  all?: true
  /** PH42: the search, and the file that is open over it. */
  search?: true
  path?: string
  /** PH20: it was opened to pick a repo for the new task, that is one step back. */
  pick?: true
  /** The sheet of a new task, over the rest of what is here. */
  fresh?: true
  /** PH24: the MRs, and the one that is open as it was listed: approved, the next listing may not have it. */
  mrs?: true
  mr?: { row: MrItem; review: boolean }
  /** PH64: «More», and which of its lists is over it. */
  more?: true
  list?: List
}
const kept = (): Screen => (history.state as Screen | null) ?? {}

export function useScreen(): [Screen, (to: Screen, instead?: boolean) => void] {
  const [screen, setScreen] = useState(kept)
  useEffect(() => {
    const back = (): void => setScreen(kept())
    window.addEventListener('popstate', back)
    return () => window.removeEventListener('popstate', back)
  }, [])
  const go = useCallback((to: Screen, instead = false): void => {
    history[instead ? 'replaceState' : 'pushState'](to, '')
    setScreen(to)
  }, [])
  return [screen, go]
}

const watchers = new Set<() => void>()
const tell = (): void => watchers.forEach((f) => f())
const watch = (f: () => void): (() => void) => (watchers.add(f), () => void watchers.delete(f))

/** What a phone that refuses to keep anything, as in private browsing, has for as long as the page is open. */
const unkept = new Map<string, string>()
const draft = (at: string): string | null => unkept.get(at) ?? tried(() => localStorage.getItem(at)) ?? null

/** PH19: what is being written, kept in the phone until it is sent; the same on every screen that shows it. */
export function useDraft(name: string, first = ''): [string, (text: string) => void] {
  const at = `draft ${name}`
  const text = useSyncExternalStore(watch, () => draft(at)) ?? first
  const write = (next: string): void => {
    unkept.delete(at)
    try {
      if (next) localStorage.setItem(at, next)
      else localStorage.removeItem(at)
    } catch {
      unkept.set(at, next)
    }
    tell()
  }
  return [text, write]
}
function tried<R>(what: () => R): R | undefined {
  try {
    return what()
  } catch {
    // It refuses to be read, as in private browsing.
  }
  return undefined
}

const going = new Set<string>()
/** PH17: whether that is on its way to the Mac, also for who left the screen and came back before it answered. */
export function useGoing(name: string): [boolean, <R>(what: () => Promise<R>) => Promise<R>] {
  const busy = useSyncExternalStore(watch, () => going.has(name))
  const run = async <R>(what: () => Promise<R>): Promise<R> => {
    going.add(name)
    tell()
    try {
      return await what()
    } finally {
      going.delete(name)
      tell()
    }
  }
  return [busy, run]
}

/** So long after what is on screen moved, a press may be for what was there before. */
const SETTLES = 400
/** PH23: gives what to do with each press inside `box`: one that comes just after something moved in it, or right over it, counts for nothing. */
export function useStill(box: RefObject<HTMLElement | null>): (e: { preventDefault: () => void; stopPropagation: () => void }) => void {
  const moved = useRef(0)
  /** What a press of the person changes is no surprise to them. */
  const own = useRef(false)
  useEffect(() => {
    const seen = new MutationObserver(() => {
      if (!own.current) moved.current = Date.now()
    })
    const all = { childList: true, characterData: true, subtree: true }
    seen.observe(box.current!, all)
    // The line that says it is reconnecting is over it, and pushes it down and up.
    seen.observe(box.current!.parentElement!.querySelector(':scope > .ph-lost')!, all)
    return () => seen.disconnect()
  }, [box])
  return (e) => {
    if (Date.now() - moved.current < SETTLES) {
      e.preventDefault()
      return e.stopPropagation()
    }
    own.current = true
    setTimeout(() => (own.current = false), 0)
  }
}

const told = new Map<string, string>()
/** What came of something, kept while the page is open: it may land when nobody looks. */
export function useTold(name: string): [string, (what: string) => void] {
  const what = useSyncExternalStore(watch, () => told.get(name) ?? '')
  return [what, (next) => (told.set(name, next), tell())]
}

/** PH57: why what is written under that name (`useDraft`) did not land: for as long as there are words of it. */
export function useWhy(name: string): [string, (why: string) => void] {
  const [words] = useDraft(name)
  const [why, setWhy] = useTold(`why ${name}`)
  return [words && why, setWhy]
}

/** `after` once it is no longer on its way, whoever sent it. */
export function useLanding(busy: boolean, after: () => void): void {
  const was = useRef(busy)
  useEffect(() => {
    if (was.current && !busy) after()
    was.current = busy
  })
}

/** PH27: how old what a forge said may be before coming back to it reads it again. */
const FRESH = 60_000
/** Reads when what it reads is brought on screen or seen again, not more than once a minute; never on a clock. */
export function useFresh(on: boolean, at: number, read: () => void): void {
  const latest = useRef({ at, read })
  latest.current = { at, read }
  useEffect(() => {
    if (!on) return
    const look = (): void => {
      if (!document.hidden && Date.now() - latest.current.at > FRESH) latest.current.read()
    }
    look()
    document.addEventListener('visibilitychange', look)
    return () => document.removeEventListener('visibilitychange', look)
  }, [on])
}
