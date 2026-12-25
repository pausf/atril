import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from 'react'
import type { QaReport } from '../../preload/api'
import { settled, type QaPending } from './pending'

const POLL_MS = 3000

export interface Pending {
  pending: Record<string, QaPending>
  setPending: Dispatch<SetStateAction<Record<string, QaPending>>>
}

export const isWaiting = (pending: Record<string, QaPending>, id: string): boolean => Object.keys(pending).some((k) => k.startsWith(`${id}:`))

/** W1515: the reports of these works, kept up while they are on screen. */
export function useReports(ids: string[], { pending, setPending }: Pending, on = true): Record<string, QaReport | null> {
  const [reports, setReports] = useState<Record<string, QaReport | null>>({})
  const now = useRef(pending)
  now.current = pending
  const key = ids.join(',')
  useEffect(() => {
    if (!on) return
    let live = true
    let timer: ReturnType<typeof setTimeout> | undefined
    const ask = async (id: string): Promise<void> => {
      // The pane's end also ends a wait, and only a work being tested needs it.
      const waiting = isWaiting(now.current, id)
      const [r, s] = await Promise.all([window.atril.qa.report(id).catch(() => undefined), waiting ? window.atril.qa.status(id) : null])
      if (!live) return
      // One work that cannot be read must not hold the rest back; what was read of it stays.
      if (r === undefined) return setReports((was) => (id in was ? was : { ...was, [id]: null }))
      setReports((was) => (JSON.stringify(was[id]) === JSON.stringify(r) ? was : { ...was, [id]: r }))
      if (waiting) setPending((p) => settled(p, id, r, s, Date.now()))
    }
    const tick = async (): Promise<void> => {
      if (!document.hidden) await Promise.allSettled(key.split(',').filter(Boolean).map(ask))
      if (live) timer = setTimeout(() => void tick(), POLL_MS)
    }
    void tick()
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [key, setPending, on])
  return reports
}
