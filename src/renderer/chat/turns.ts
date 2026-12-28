import type { ChatEvent, ChatMessage, CodeChange } from '../../preload/api'

const EDITS = /^(Edit|Write|MultiEdit|NotebookEdit)$/

/** W1600: the changed file a step names by its whole path. */
// ponytail: outside the work's folder, by the end of its path: it may be the same folder by another name, or another project's file.
const changed = (files: CodeChange[], arg: string, folder: string | undefined): CodeChange | undefined =>
  files.filter((f) => (folder && arg.startsWith(`${folder}/`) ? arg === `${folder}/${f.path}` : arg.endsWith(`/${f.path}`))).sort((a, b) => b.path.length - a.path.length)[0]

const HALTS: ChatEvent['what'][] = ['limit', 'login', 'slept', 'failed', 'stopped']
/** W1677: an event that leaves the agent without going on. */
export const halts = (m: ChatMessage | undefined): m is ChatMessage & { kind: 'event' } => m?.kind === 'event' && HALTS.includes(m.what)

/** W1679: the last thing said or done, or that left the agent without going on. */
export const lastSaid = (messages: ChatMessage[]): ChatMessage | undefined => messages.findLast((m) => (m.kind !== 'event' && m.kind !== 'cut') || halts(m))

/** W1651: what is usually answered to the last turn, by what was done in it. */
export type Next = 'yes' | 'fix' | 'test' | 'explain' | 'goon'
export function nextOf(messages: ChatMessage[]): Next[] {
  const said = lastSaid(messages)
  if (said?.kind === 'event') return said.what === 'stopped' ? ['goon'] : []
  if (said?.kind !== 'agent') return []
  const steps = messages.slice(messages.findLastIndex(asks) + 1).flatMap((m) => (m.kind === 'did' ? m.steps : []))
  const edit = steps.findLastIndex((s) => EDITS.test(s.name) && !s.failed)
  const holds: Record<Exclude<Next, 'goon'>, boolean> = {
    yes: /\?[^\p{L}\p{N}]*$/u.test(said.text),
    fix: steps.at(-1)?.failed === true,
    test: edit >= 0 && !steps.slice(edit).some((s) => s.name === 'Bash'),
    explain: edit >= 0
  }
  return (['yes', 'fix', 'test', 'explain'] as const).filter((n) => holds[n]).slice(0, 3)
}

const asks = (m: ChatMessage): boolean => m.kind === 'person' && m.asked === undefined

export interface Turns {
  /** By the place of its last message, the files each turn that is over changed. */
  cards: Map<number, CodeChange[]>
  /** The last one: how long, NaN when its start is not here, and what was done. */
  last: { ms: number; files: number; steps: number }
}

export function turnsOf(messages: ChatMessage[], files: CodeChange[], over: boolean, folder?: string): Turns {
  const cards: Turns['cards'] = new Map()
  let last: Turns['last'] = { ms: NaN, files: 0, steps: 0 }
  for (let from = 0; from < messages.length; ) {
    const next = messages.slice(from + 1).findIndex(asks)
    const end = next < 0 ? messages.length : from + 1 + next
    const turn = messages.slice(from, end)
    const steps = turn.flatMap((m) => (m.kind === 'did' ? m.steps : []))
    const touched = [...new Set(steps.flatMap((s) => (EDITS.test(s.name) && !s.failed ? (changed(files, s.arg, folder) ?? []) : [])))]
    if (touched.length > 0 && (next >= 0 || over)) cards.set(end - 1, touched)
    last = { ms: asks(turn[0]!) ? Date.parse(turn.findLast((m) => m.kind !== 'event')!.at) - Date.parse(turn[0]!.at) : NaN, files: touched.length, steps: steps.length }
    from = end
  }
  return { cards, last }
}

const midnight = (ms: number): number => new Date(ms).setHours(0, 0, 0, 0)

/** W1599: the messages that open a day, by their place. `whole`: the first one is the conversation's. */
export function daysOf(messages: ChatMessage[], whole: boolean): Map<number, number> {
  const days = new Map<number, number>()
  let was: number | null = null
  messages.forEach((m, i) => {
    const day = midnight(Date.parse(m.at))
    if (Number.isNaN(day)) return
    if (day !== was && (was !== null || whole)) days.set(i, day)
    was = day
  })
  return days
}
