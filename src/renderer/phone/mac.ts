import { createContext } from 'react'
import type { Said } from './ask'

/** What the screens do with the Mac: ask it for something of the list, and look at the works again at once. */
export interface Mac {
  ask: <R>(op: string, ...args: unknown[]) => Promise<Said<R>>
  look: () => void
}
export const MacContext = createContext<Mac>({ ask: async () => ({ silent: true }), look: () => {} })
