import type { AgentState, AgentWait, MrLists, MrPage, MrScore, MrThreads, QuickAnswer, UiState } from './api'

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
/** PH9: `changed`: it waits for something else than what the phone had on screen, and nothing was given to it. */
export type PhoneAnswer = QuickAnswer | { changed: true }
export interface PhoneProject {
  id: string
  /** Whether Atril can open works in it. */
  ok: boolean
}
/** PH20: `own`: a folder of its own gets past why it did not start. */
export type PhoneStarted = { work: string } | { error: string; own: boolean }
/** PH25: `scores` by address, only those that are done. */
export interface PhoneMrs {
  lists: MrLists
  scores: Record<string, MrScore>
}
/** PH28. */
export interface PhoneMr {
  page: MrPage
  said: MrThreads
}
