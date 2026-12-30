import { useEffect, useState } from 'react'
import type { RadarHit } from '../preload/api'
import { poll } from './poll'

/** Asked now and every 10 s, hidden once a minute: the notice of a clash comes from there; an answer that fails leaves what was known. */
function usePolled<T>(read: () => Promise<Record<string, T>>): Record<string, T> {
  const [known, setKnown] = useState<Record<string, T>>({})
  useEffect(() => {
    let live = true
    const ask = (): void => void read().then((answer) => live && setKnown(answer), () => undefined)
    ask()
    const stop = poll(ask, 10_000, 60_000)
    return () => {
      live = false
      stop()
    }
  }, [])
  return known
}

/** W168: the radar. */
export const useRadar = (): Record<string, RadarHit[]> => usePolled(() => window.atril.radar.get())

/** W1838: what each work changes outside its plan. */
export const useOutside = (): Record<string, string[]> => usePolled(() => window.atril.radar.outside())
