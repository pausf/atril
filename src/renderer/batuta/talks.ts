import { useEffect, useRef, useState } from 'react'
import { localiseActivity } from '../../preload/activity-i18n'
import type { SubagentEntry, WorkspaceView } from '../../preload/api'
import { nameOf as subName } from '../chat/Team'
import { nameOf } from '../projects'
import { useT } from '../ui'

/** One end: the agent of a work, or a subagent of it. */
export interface End {
  work: string
  sub?: string
}
interface Heard {
  key: string
  from: End
  to: End
  /** In short: it is read in passing, on the card and along the line. */
  text: string
}
/** W1846: something that one agent has just told another. */
export interface Talk extends Heard {
  /** Who tells it and whom, by the names on their cards. */
  by: string
  name: string
  /** W1853: the pointer is on it. */
  held: boolean
}

export const TALK_MS = 9000
/** How old a line may be and still be news: its time is in whole seconds, and it is read a little after. */
const NEWS_MS = 4000
const MOST = 4

const SHORT = 56
/** What fits in two lines without cutting a word: all of it, else its first sentences, else its first words. */
export function gist(text: string): string {
  if (text.length <= SHORT) return text
  const start = text.slice(0, SHORT + 1)
  // Shorter than this, it is a «Fine.» that says nothing.
  const whole = /^.{15,}[.!?;:](?=\s)/.exec(start)?.[0]
  return whole ? whole.replace(/[;:]$/, '') : `${start.replace(/\s+\S*$/, '').replace(/[,;:.]+$/, '')}…`
}

/** What looks at a message, that waits while anything does. */
export type Hold = (key: string, by: 'pointer' | 'focus', on: boolean) => void

/** W1853: as long as one can be held; the pointer's going away may never be told. */
const HELD_MS = 60_000

/** What the works on Batuta tell each other now, each for as long as it takes to read it, and what they told each other before. */
export function useTalks(works: WorkspaceView[], subs: Record<string, SubagentEntry[]>): { talks: Talk[]; before: Talk[]; hold: Hold } {
  const t = useT()
  const [heard, setHeard] = useState<Heard[]>([])
  const [all, setAll] = useState<Record<string, Heard>>({})
  const [held, setHeld] = useState<string[]>([])
  const timers = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; ends: number; left: number; by: Set<string> }>()).current
  const looked = (): void => setHeld([...timers].flatMap(([key, x]) => (x.by.size > 0 ? [key] : [])))
  const end = (key: string, ms: number): void => {
    const was = timers.get(key)
    clearTimeout(was?.timer)
    timers.set(key, {
      left: 0,
      by: new Set(),
      ...was,
      ends: Date.now() + ms,
      timer: setTimeout(() => {
        timers.delete(key)
        setHeard((was) => was.filter((x) => x.key !== key))
      }, ms)
    })
  }
  const hold: Hold = (key, by, on) => {
    const now = timers.get(key)
    // Its time ended, and the screen has not been drawn yet.
    if (!now) return
    const was = now.by.size > 0
    if (on) now.by.add(by)
    else now.by.delete(by)
    if (was === now.by.size > 0) return
    if (on) now.left = now.ends - Date.now()
    end(key, on ? HELD_MS : now.left)
    looked()
  }
  useEffect(() => {
    const seen = new Set<string>()
    const off = window.atril.activity.onChange((id, lines) => {
      // They come newest first.
      for (const l of [...lines].reverse()) {
        const key = JSON.stringify([id, l.at, l.by, l.to, l.text])
        if (l.kind !== 'tells' || !l.to || seen.has(key)) continue
        seen.add(key)
        const talk = { key, from: { work: id, ...(l.by && { sub: l.by }) }, to: { work: l.to.work ?? id, ...(l.to.sub && { sub: l.to.sub }) }, text: l.brief ?? l.text }
        const pair = `${placeOf(talk.from)} ${placeOf(talk.to)}`
        // Last, that is where the newest is.
        setAll((was) => ({ ...Object.fromEntries(Object.entries(was).filter(([k]) => k !== pair)), [pair]: talk }))
        if (Date.now() - l.at * 1000 > NEWS_MS) continue
        setHeard((was) => {
          const now = [...was, talk]
          const out = now.length > MOST ? now.find((x) => !timers.get(x.key)?.by.size) : undefined
          return now.filter((x) => x !== out)
        })
        end(key, TALK_MS)
      }
    })
    return () => {
      off()
      timers.forEach((x) => clearTimeout(x.timer))
    }
  }, [])
  const cut = t('Tells another agent: {detail}', { detail: '' })
  const seenAs = (over: boolean) => (h: Heard): Talk[] => {
    const [from, to] = [h.from, h.to].map((end) => {
      // Who tells it may finish meanwhile, and its card is still there.
      const running = (subs[end.work] ?? []).find((e) => (end === h.from ? e.id === end.sub : (over || e.endedAt === undefined) && (e.id === end.sub || subName(e) === end.sub)))
      return { work: works.find((w) => w.id === end.work), sub: running }
    }) as [{ work?: WorkspaceView; sub?: SubagentEntry }, { work?: WorkspaceView; sub?: SubagentEntry }]
    // Both have to be in sight, and be two.
    if (!from.work || !to.work || (from.work === to.work && from.sub === to.sub)) return []
    const end = (e: { work?: WorkspaceView; sub?: SubagentEntry }): End => ({ work: e.work!.id, ...(e.sub && { sub: e.sub.id }) })
    const name = (e: { work?: WorkspaceView; sub?: SubagentEntry }): string => (e.sub ? subName(e.sub) : nameOf(e.work!))
    return [{ key: h.key, from: end(from), to: end(to), by: name(from), name: name(to), text: gist(localiseActivity(h.text, t).replace(cut, '')), held: held.includes(h.key) }]
  }
  // One is told by its id and by its name.
  const before = new Map(Object.values(all).flatMap(seenAs(true)).map((x) => [`${placeOf(x.from)} ${placeOf(x.to)}`, x]))
  return { talks: heard.flatMap(seenAs(false)), before: [...before.values()], hold }
}

export const placeOf = (e: End): string => (e.sub ? `${e.work}/${e.sub}` : e.work)
