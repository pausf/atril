import { createContext, useCallback, useContext, useEffect, useRef, type ReactNode } from 'react'
import type { T } from '../ui'
import type { Said } from './ask'

/** What the screens do with the Mac: ask it for something of the list, and look at the works again at once. */
export interface Mac {
  ask: <R>(op: string, ...args: unknown[]) => Promise<Said<R>>
  look: () => void
  /** PH17: the work whose wait had changed when it was answered, for a while. */
  changed: string
  setChanged: (work: string) => void
  /** PH21: that the Mac does not answer, for under the title; `at`, when what is seen was read, if not with the works. */
  lost: (at?: number) => ReactNode
  /** Whether it answers now; undefined, not known yet. */
  on: boolean | undefined
  /** When the works were last seen. */
  at: number
}
export const MacContext = createContext<Mac>(null!)

export const clocks = (t: T): string => t("This phone's clock and the Mac's do not agree. Set both to be on time by themselves.")
/** Why something was not done: in the Mac's words, or in `unknown` when it did not say. */
export const whyNot = (t: T, got: object, unknown: string): string => ('error' in got ? String(got.error) : 'late' in got ? clocks(t) : unknown)
/** The same of an answer that may be what it was asked for: '' when it is. */
export function refusal(t: T, r: Said<object>, changed?: string): string {
  const got = 'ok' in r ? r.ok : r
  return 'ok' in got ? '' : 'changed' in got && changed ? changed : whyNot(t, got, t('Your Mac did not answer: I do not know whether it arrived.'))
}

/** Asked with each look at the works, one at a time and none thrown away: it may take more than there is between two looks. Gives how to ask it now. */
export function useFollowed<R>(op: string, args: string[], then: (r: Said<R>) => void): () => void {
  const { ask, at } = useContext(MacContext)
  const asked = useRef(false)
  const again = useRef(false)
  const key = JSON.stringify(args)
  const read = useCallback((): void => {
    if (asked.current) return
    asked.current = true
    void ask<R>(op, ...(JSON.parse(key) as string[])).then((r) => {
      asked.current = false
      then(r)
      if (again.current) read()
      again.current = false
    })
  }, [ask, op, key, then])
  useEffect(read, [read, at])
  return useCallback(() => {
    again.current = asked.current
    read()
  }, [read])
}
