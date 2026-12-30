import { useCallback, useEffect, useRef, useState } from 'react'
import type { AgentState, QaReport } from '../../preload/api'
import { poll } from '../poll'

const EVERY_MS = 5000

export interface Tests {
  live: boolean
  report: QaReport | null
}

/**
 * W1587: QA pushes nothing, so each work is read once, again when its state changes, and every 5 s while its test is live and the window in sight (W1863).
 * ponytail: `status` brings the screenshots along; a call of its own for `live` if a board of many works feels slow.
 */
export function useTests(states: Record<string, AgentState>): [Record<string, Tests>, (id: string) => Promise<void>] {
  const [tests, setTests] = useState<Record<string, Tests>>({})
  const read = useCallback(async (id: string): Promise<void> => {
    try {
      const [status, report] = await Promise.all([window.atril.qa.status(id), window.atril.qa.report(id)])
      setTests((was) => ({ ...was, [id]: { live: status?.live === true, report } }))
    } catch {
      // A read that fails keeps what the card said.
    }
  }, [])
  const seen = useRef<Record<string, AgentState>>({})
  useEffect(() => {
    for (const [id, state] of Object.entries(states)) if (seen.current[id] !== state) void read(id)
    seen.current = states
  }, [states])
  const live = Object.keys(states).filter((id) => tests[id]?.live).join()
  useEffect(() => {
    if (!live) return
    return poll(() => live.split(',').forEach((id) => void read(id)), EVERY_MS)
  }, [live])
  return [tests, read]
}
