import { useSyncExternalStore } from 'react'
import type { MrPageLine, QuickAnswer } from '../../preload/api'
import type { T } from '../ui'

const MOST = 2000

/** W1503: something asked about some lines. `code` is what they said when they were pointed at. */
export interface Ask {
  id: number
  path: string
  /** The line pressed first; `from` and `to` are the ends. */
  first: number
  from: number
  to: number
  code: string
  words: string
}

export interface Asks {
  /** The one being written. */
  open: Ask | null
  kept: Ask[]
  /** The ids on their way to the agent. */
  going: number[]
  /** Why the last ones sent did not go. */
  problem: { ids: number[]; error: string; fix?: 'reopen' } | null
  /** The last ones went. */
  sent: boolean
}

const NONE: Asks = { open: null, kept: [], going: [], problem: null, sent: false }
// Out of React: the panel's Code goes away with its tab, and the words must not.
// ponytail: in memory, so they go when Atril closes, as what is in the message box does.
const all = new Map<string, Asks>()
const heard = new Set<() => void>()
/** Why some did not go is no longer about this one. */
export const settled = (problem: Asks['problem'], id: number): Asks['problem'] => problem && { ...problem, ids: problem.ids.filter((x) => x !== id) }
const subscribe = (f: () => void): (() => void) => {
  heard.add(f)
  return () => void heard.delete(f)
}

export const asksOf = (work: string): Asks => all.get(work) ?? NONE
export function change(work: string, to: Partial<Asks>): void {
  all.set(work, { ...asksOf(work), ...to })
  heard.forEach((f) => f())
}
export const useAsks = (work: string): Asks => useSyncExternalStore(subscribe, () => asksOf(work))

/** W1474: by work, how its conversation is told that a message left; what it answers takes it back. */
export const tellChat = new Map<string, (text: string) => () => void>()

/** The new file's lines: they come whole and in order. */
const textOf = (lines: MrPageLine[]): string[] => lines.flatMap((l) => (l.new === undefined ? [] : [l.text]))

/** W1503: the agent has written the file: what was asked about some lines goes with them, to the nearest alike. */
export function follow(work: string, path: string, lines: MrPageLine[]): void {
  const text = textOf(lines)
  const moved = (a: Ask): Ask => {
    if (a.path !== path) return a
    const size = a.to - a.from
    const by = text.flatMap((_, i) => (text.slice(i, i + size + 1).join('\n') === a.code ? [i + 1 - a.from] : [])).sort((x, y) => Math.abs(x) - Math.abs(y))[0]
    return by ? { ...a, first: a.first + by, from: a.from + by, to: a.to + by } : a
  }
  const { open, kept } = asksOf(work)
  const now = { open: open && moved(open), kept: kept.map(moved) }
  if (now.open !== open || now.kept.some((a, i) => a !== kept[i])) change(work, now)
}

let last = 0
/** W1503: points at a line, or up to it from the one pressed first. */
export function point(work: string, path: string, lines: MrPageLine[], n: number, first: number): void {
  const { open, going, problem } = asksOf(work)
  if (open && going.includes(open.id)) return
  const [from, to] = [Math.min(first, n), Math.max(first, n)]
  const code = textOf(lines).slice(from - 1, to).join('\n')
  change(work, { open: { id: open?.id ?? ++last, words: open?.words ?? '', path, first, from, to, code }, problem: open ? settled(problem, open.id) : problem, sent: false })
}

export const placeOf = (a: Ask): string => `${a.path}:${a.from === a.to ? a.to : `${a.from}-${a.to}`}`

/** W1601: several go as one, numbered. */
export function messageOf(asks: Ask[]): string {
  return asks
    .map((a, i) => {
      const code = a.code.length > MOST ? `${a.code.slice(0, MOST)}\n…` : a.code
      const fence = '`'.repeat(Math.max(3, ...[...code.matchAll(/`+/g)].map((m) => m[0].length + 1)))
      return `${asks.length > 1 ? `${i + 1}. ` : ''}${placeOf(a)}\n${fence}\n${code}\n${fence}\n${a.words.trim()}`
    })
    .join('\n\n')
}

/** W1601–W1603: by the message box's own door, one at a time, and never over something the agent waits for. */
export async function send(work: string, asks: Ask[], t: T): Promise<void> {
  if (asksOf(work).going.length > 0) return
  const ids = asks.map((a) => a.id)
  change(work, { going: ids, problem: null, sent: false })
  const text = messageOf(asks)
  let back: (() => void) | undefined
  const r = await (async (): Promise<QuickAnswer> => {
    const wait = await window.atril.status.wait(work)
    if (wait?.kind === 'question' || wait?.kind === 'permission') return { error: t('It is waiting for your answer: give it first.') }
    back = tellChat.get(work)?.(text)
    return window.atril.status.compose(work, text)
  })().catch(() => ({ error: t('Atril could not do it. Try again.') }))
  const { open, kept } = asksOf(work)
  if ('ok' in r) return change(work, { going: [], sent: true, open: open && ids.includes(open.id) ? null : open, kept: kept.filter((a) => !ids.includes(a.id)) })
  back?.()
  change(work, { going: [], problem: { ids, ...r } })
}
