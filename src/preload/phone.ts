import type { AgentState, AgentWait, UiState } from './api'

/** PH8: what a phone sees of a work; nothing of where it is on the Mac. */
export interface PhoneWork {
  id: string
  project: string
  title: string
  alive: boolean
  state?: AgentState
  wait?: AgentWait
  /** The latest thing it did. */
  line?: string
  /** Epoch seconds of that, or of when it began. */
  at: number
}
export interface PhoneNow {
  works: PhoneWork[]
  lang: NonNullable<UiState['lang']>
}
