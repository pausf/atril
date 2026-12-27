import { createContext } from 'react'
import type { T } from '../ui'
import type { Said } from './ask'

/** What the screens do with the Mac: ask it for something of the list, and look at the works again at once. */
export interface Mac {
  ask: <R>(op: string, ...args: unknown[]) => Promise<Said<R>>
  look: () => void
  /** PH17: the work whose wait had changed when it was answered, for a while. */
  changed: string
  setChanged: (work: string) => void
}
export const MacContext = createContext<Mac>({ ask: async () => ({ silent: true }), look: () => {}, changed: '', setChanged: () => {} })

export const clocks = (t: T): string => t("This phone's clock and the Mac's do not agree. Set both to be on time by themselves.")
/** Why something was not done: in the Mac's words, or in `unknown` when it did not say. */
export const whyNot = (t: T, got: object, unknown: string): string => ('error' in got ? String(got.error) : 'late' in got ? clocks(t) : unknown)
