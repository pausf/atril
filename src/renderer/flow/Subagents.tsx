import { useEffect, useState } from 'react'
import type { SubagentEntry } from '../../preload/api'
import { runningCount, useSubagents } from '../subagents'
import { useT, type T } from '../ui'

/** F27: «45 s» under a minute, «1 min 20 s» from there. */
export function duration(t: T, seconds: number): string {
  const s = Math.max(0, Math.floor(seconds))
  return s < 60 ? t('{n} s', { n: s }) : t('{m} min {s} s', { m: Math.floor(s / 60), s: s % 60 })
}

export interface SubView {
  workspaceId: string
  entries: SubagentEntry[]
  /** The clock, in ms. */
  now: number
  /** F27: the work is stopped, so an unended entry was cut. */
  cut: boolean
  /** «trabajando · {d}» or «terminado · {d}». */
  state: (e: SubagentEntry) => string
}

/** The selected workspace's subagents and the 1 s clock that ticks while any runs (F27). */
export function useSubagentView(workspaceId: string | null, stopped: boolean): SubView | null {
  const t = useT()
  const entries = useSubagents(workspaceId ? [workspaceId] : [])[workspaceId ?? ''] ?? []
  // F27: a stopped work's unended subagents were cut; no clock runs for them.
  const running = !stopped && runningCount(entries) > 0
  const [now, setNow] = useState(() => Date.now())

  useEffect(() => {
    if (!running) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [running])

  const state = (e: SubagentEntry): string =>
    e.endedAt === undefined && stopped ? t('cut off') : e.endedAt === undefined ? t('working · {d}', { d: duration(t, now / 1000 - e.startedAt) }) : t('finished · {d}', { d: duration(t, e.endedAt - e.startedAt) })
  return workspaceId && entries.length > 0 ? { workspaceId, entries, now, cut: stopped, state } : null
}
