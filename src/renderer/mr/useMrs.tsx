import { useCallback, useEffect, useRef, useState } from 'react'
import type { MrLists, MrScore, MrScoreState } from '../../preload/api'
import { rejection } from '../components/Problem'

const REFRESH_MS = 5 * 60_000

export interface MrsState {
  result: MrLists | null
  loading: boolean
  /** M108: why the lists could not be asked for at all; it says nothing once there is a `result`. */
  broken: string | null
  refresh: () => Promise<void>
  /** Per URL of Mías and Me toca revisar (M15). */
  scores: Record<string, MrScoreState>
  score: (url: string) => void
  /** M70: the last score each one had, also while it is scored again. */
  known: Record<string, MrScore>
  /** M72: «Solo altas y críticas». */
  serious: boolean
  setSerious: (on: boolean) => void
}

// One reader for the whole app (M9): the rail counter and the MR screen share it.
export function useMrs(): MrsState {
  const [result, setResult] = useState<MrLists | null>(null)
  const [loading, setLoading] = useState(false)
  const [broken, setBroken] = useState<string | null>(null)
  const [scores, setScores] = useState<Record<string, MrScoreState>>({})
  const [known, setKnown] = useState<Record<string, MrScore>>({})
  const [serious, setSerious] = useState(false)
  const put = useCallback((news: Record<string, MrScoreState>): void => {
    setScores((s) => ({ ...s, ...news }))
    setKnown((k) => ({ ...k, ...Object.fromEntries(Object.entries(news).flatMap(([url, s]) => (s.state === 'done' ? [[url, s.score]] : []))) }))
  }, [])
  const inFlight = useRef(false)

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setLoading(true)
    try {
      setResult(await window.atril.mr.list())
    } catch (e) {
      // Main reports forge failures inside the lists; a broken call keeps the last ones.
      setBroken(rejection(e))
    } finally {
      inFlight.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const t = setInterval(() => void refresh(), REFRESH_MS)
    return () => clearInterval(t)
  }, [refresh])

  useEffect(() => window.atril.mr.onScoreChange((url, state) => put({ [url]: state })), [put])

  useEffect(() => {
    if (!result) return
    let live = true
    const urls = [...result.mine, ...result.review].map((m) => m.url)
    void window.atril.mr
      .scoreOf(urls)
      .then((r) => live && put(r))
      .catch(() => undefined)
    return () => {
      live = false
    }
  }, [result, put])

  const score = useCallback((url: string) => {
    void window.atril.mr.score(url).then(
      (state) => put({ [url]: state }),
      () => undefined
    )
  }, [put])

  return { result, loading, broken, refresh, scores, score, known, serious, setSerious }
}
