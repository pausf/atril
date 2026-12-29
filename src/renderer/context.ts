import { useEffect, useRef, useState } from 'react'
import type { ContextReading } from '../preload/api'

/** W912: one reading per workspace: asked once, then following the push. */
export function useContextReadings(ids: string[]): Record<string, ContextReading | null> {
  const [map, setMap] = useState<Record<string, ContextReading | null>>({})
  const key = ids.join(',')
  const pushed = useRef(new Set<string>())

  useEffect(() => {
    let live = true
    pushed.current.clear()
    for (const id of key ? key.split(',') : [])
      // A push that arrived while `context` was in flight is newer than its answer.
      void window.atril.cost.context(id).then((r) => live && !pushed.current.has(id) && setMap((m) => ({ ...m, [id]: r })))
    const off = window.atril.cost.onContext((id, r) => {
      pushed.current.add(id)
      setMap((m) => ({ ...m, [id]: r }))
    })
    return () => {
      live = false
      off()
    }
  }, [key])
  return map
}

/** W914: shown from 70 %; from 90 % it asks for «Compactar». */
export const contextLevel = (r: ContextReading | null | undefined): 'near' | 'full' | null =>
  !r || r.percent < 70 ? null : r.percent >= 90 ? 'full' : 'near'

/** W915: a compaction empties the reading or lowers it, whoever asked for it; `was`, what it read when it was refused. */
export const compacted = (was: number | undefined, now: ContextReading | null | undefined): boolean => was !== undefined && now !== undefined && (now === null || now.percent < was)
