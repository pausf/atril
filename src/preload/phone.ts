import type { BotFace } from './bot-faces'
import type { Column } from './columns'
import type { AgentState, AgentWait, BotTurn, BotTurnState, BotWait, MrLists, MrPage, MrPageLine, MrScore, MrThreads, NextBot, PodState, QaEntry, QaPlatform, QuickAnswer, StageName, SubagentEntry, TeamMember, UiState, UsageWindow, WorkspaceView } from './api'

/** PH8: what a phone sees of a work; nothing of where it is on the Mac. */
export interface PhoneWork {
  id: string
  project: string
  title: string
  alive: boolean
  state?: AgentState
  wait?: AgentWait
  /** PH68: when the plan refills, of one that waits for that. */
  until?: string
  /** The latest thing it did. */
  line?: string
  /** Epoch seconds of that, or of when it began. */
  at: number
  step?: PhoneStep
  /** The person accepted it on the Mac. */
  accepted?: true
  merged?: true
  subs?: PhoneSubs
  /** What it was given; none in a review, that has nothing to choose. */
  runs?: Pick<WorkspaceView, 'model' | 'effort' | 'permanent'>
}
/** PH53: those of its latest round; `more`, how many are not listed. */
export interface PhoneSubs {
  running: number
  list: { id: string; type: string; ask?: string; done?: true }[]
  more: number
}
export interface PhoneBot {
  id: string
  name: string
  face?: BotFace
  /** BT23. */
  label?: string
  icon?: string
  waits: BotWait[]
  /** Its latest message: what it was asked, or how it ended. `at` in milliseconds. */
  last?: { state: BotTurnState; words: string; at: number }
}
/** PH56: `ask`, what it was sent for; `prompt`, all it was told; `count`, how many steps were read. */
export interface PhoneMember extends Pick<SubagentEntry, 'id' | 'type' | 'startedAt' | 'endedAt'>, Pick<TeamMember, 'steps' | 'said' | 'branch'> {
  ask: string
  prompt: string
  count: number
}
/** PH59. */
export type PhoneTalk = (Pick<PhoneBot, 'id' | 'name' | 'face' | 'label' | 'icon' | 'waits'> & { turns: BotTurn[] }) | { gone: true } | { error: string }
/** PH52: without any of them, nobody knows what is being allowed. */
export const canAllow = (w: Extract<BotWait, { kind: 'allow' }>): boolean => !!(w.command ?? w.writes ?? w.permissions)
/** PH38: where it is in Libretto; the parts, only with a checklist that has any. */
export interface PhoneStep {
  stage: Exclude<StageName, 'no-libretto'>
  parts?: { closed: number; total: number }
}
export interface PhoneNow {
  works: PhoneWork[]
  bots: PhoneBot[]
  /** PH63: a new bot can be asked for; `next`, the one that waits to be made. */
  asks?: true
  next?: NextBot
  lang: NonNullable<UiState['lang']>
}
/** PH9: `changed`: it waits for something else than what the phone had on screen, and nothing was given to it. */
export type PhoneAnswer = QuickAnswer | { changed: true }
export interface PhoneProject {
  id: string
  /** Whether Atril can open works in it. */
  ok: boolean
  /** It gives each work a folder of its own. */
  own: boolean
}
/** PH20: `own`: a folder of its own gets past why it did not start. */
export type PhoneStarted = { work: string } | { error: string; own: boolean }
/** PH39: only what changed and what is around it. */
export type PhoneFile = { lines: MrPageLine[]; binary?: true; cut?: true } | { gone: true }
/** PH44. */
export type PhoneRepos = { repos: { name: string; url: string; at: string }[] } | { unconnected: true } | { error: string }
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
/** PH65: or why it could not be read. */
export type Part<R> = R | { why: string }
/** PH65: `none`, that there is no cluster to look at, in words. */
export type PhonePodCount = Part<{ well: number; down: number } | { none: string }>
export interface PhoneMore {
  notices: Part<{ unread: number }>
  /** `works`, how many have any. */
  tests: Part<{ works: number; pass: number; fail: number }>
  /** By the work's id. */
  board: Part<{ at: Record<string, Exclude<Column, 'todo'>> }>
  /** `since`, in milliseconds, when what is given is of before. */
  plan: Part<{ now: UsageWindow; week: UsageWindow; since?: number }>
}
/** PH66: in the Mac's words; `work` and `mr`, what it is about. */
export interface PhoneNotice {
  id: string
  /** Milliseconds. */
  at: number
  read: boolean
  tag: string
  words: string
  detail?: string
  work?: string
  mr?: string
}
export type PhonePods = { cluster: string; pods: { ns: string; name: string; state: PodState; words: string; restarts: number }[] } | { none: string }
export interface PhoneTests {
  work: string
  title: string
  project: string
  /** What it was tried on. */
  on: QaPlatform[]
  /** Those that fail first. */
  entries: (Pick<QaEntry, 'id' | 'status' | 'note'> & { text: string })[]
}
