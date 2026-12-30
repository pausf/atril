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

/** W1853: as long as one can be held; the pointer's going away may never be told. */
const HELD_MS = 60_000

/** What the works on Batuta tell each other now, each for as long as it takes to read it, and what they told each other before. */
export function useTalks(works: WorkspaceView[], subs: Record<string, SubagentEntry[]>): { talks: Talk[]; before: Talk[]; hold: (key: string, on: boolean) => void } {
  const t = useT()
  const [heard, setHeard] = useState<Heard[]>([])
  const [all, setAll] = useState<Record<string, Heard>>({})
  const [held, setHeld] = useState<string | null>(null)
  const timers = useRef(new Map<string, { timer: ReturnType<typeof setTimeout>; ends: number }>()).current
  const end = (key: string, ms: number): void => {
    clearTimeout(timers.get(key)?.timer)
    timers.set(key, {
      ends: Date.now() + ms,
      timer: setTimeout(() => {
        timers.delete(key)
        setHeld((was) => (was === key ? null : was))
        setHeard((was) => was.filter((x) => x.key !== key))
      }, ms)
    })
  }
  const left = useRef(0)
  const hold = (key: string, on: boolean): void => {
    const now = timers.get(key)
    if (!now || on === (held === key)) return
    if (on) left.current = now.ends - Date.now()
    end(key, on ? HELD_MS : left.current)
    setHeld(on ? key : null)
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
        setAll((was) => ({ ...was, [`${placeOf(talk.from)} ${placeOf(talk.to)}`]: talk }))
        if (Date.now() - l.at * 1000 > NEWS_MS) continue
        setHeard((was) => [...was, talk].slice(-MOST))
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
    return [{ key: h.key, from: end(from), to: end(to), by: name(from), name: name(to), text: gist(localiseActivity(h.text, t).replace(cut, '')), held: held === h.key }]
  }
  return { talks: heard.flatMap(seenAs(false)), before: Object.values(all).flatMap(seenAs(true)), hold }
}

export const placeOf = (e: End): string => (e.sub ? `${e.work}/${e.sub}` : e.work)
