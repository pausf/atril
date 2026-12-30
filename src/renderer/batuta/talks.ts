import { useEffect, useState } from 'react'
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
  /** Whom it is told, by the name on its card. */
  name: string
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

/** What the works on Batuta tell each other now, each for as long as it takes to read it. */
export function useTalks(works: WorkspaceView[], subs: Record<string, SubagentEntry[]>): Talk[] {
  const t = useT()
  const [heard, setHeard] = useState<Heard[]>([])
  useEffect(() => {
    const seen = new Set<string>()
    const timers = new Set<ReturnType<typeof setTimeout>>()
    const off = window.atril.activity.onChange((id, lines) => {
      // They come newest first.
      for (const l of [...lines].reverse()) {
        const key = JSON.stringify([id, l.at, l.by, l.to, l.text])
        if (l.kind !== 'tells' || !l.to || seen.has(key) || Date.now() - l.at * 1000 > NEWS_MS) continue
        seen.add(key)
        const talk = { key, from: { work: id, ...(l.by && { sub: l.by }) }, to: { work: l.to.work ?? id, ...(l.to.sub && { sub: l.to.sub }) }, text: l.brief ?? l.text }
        setHeard((was) => [...was, talk].slice(-MOST))
        timers.add(setTimeout(() => setHeard((was) => was.filter((x) => x.key !== key)), TALK_MS))
      }
    })
    return () => {
      off()
      timers.forEach(clearTimeout)
    }
  }, [])
  const cut = t('Tells another agent: {detail}', { detail: '' })
  return heard.flatMap((h) => {
    const [from, to] = [h.from, h.to].map((end) => {
      // Who tells it may finish meanwhile, and its card is still there.
      const running = (subs[end.work] ?? []).find((e) => (end === h.from ? e.id === end.sub : e.endedAt === undefined && (e.id === end.sub || subName(e) === end.sub)))
      return { work: works.find((w) => w.id === end.work), sub: running }
    }) as [{ work?: WorkspaceView; sub?: SubagentEntry }, { work?: WorkspaceView; sub?: SubagentEntry }]
    // Both have to be in sight, and be two.
    if (!from.work || !to.work || (from.work === to.work && from.sub === to.sub)) return []
    const end = (e: { work?: WorkspaceView; sub?: SubagentEntry }): End => ({ work: e.work!.id, ...(e.sub && { sub: e.sub.id }) })
    return [{ key: h.key, from: end(from), to: end(to), name: to.sub ? subName(to.sub) : nameOf(to.work), text: gist(localiseActivity(h.text, t).replace(cut, '')) }]
  })
}

export const placeOf = (e: End): string => (e.sub ? `${e.work}/${e.sub}` : e.work)
