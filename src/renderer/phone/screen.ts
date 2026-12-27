import { useCallback, useEffect, useState } from 'react'

/** PH18: what is on screen; nothing, the works. In the history, so the phone's own gesture goes back. */
export interface Screen {
  work?: string
  /** A new task. */
  fresh?: true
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

/** PH19: what is being written, kept in the phone until it is sent. */
export function useDraft(name: string, first = ''): [string, (text: string) => void] {
  const at = `draft ${name}`
  const [text, setText] = useState(() => tried(() => localStorage.getItem(at)) ?? first)
  const write = (next: string): void => {
    setText(next)
    tried(() => (next ? localStorage.setItem(at, next) : localStorage.removeItem(at)))
  }
  return [text, write]
}
/** A phone may refuse to keep anything, as in private browsing. */
function tried<R>(what: () => R): R | undefined {
  try {
    return what()
  } catch {
    return undefined
  }
}
