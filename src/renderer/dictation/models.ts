import { useEffect, useState } from 'react'
import type { DictationModel, DictationState } from '../../preload/api'
import type { T } from '../ui'

/** Main has the only copy; null until it is read. */
export function useModels(): DictationState | null {
  const [state, setState] = useState<DictationState | null>(null)
  useEffect(() => {
    const off = window.atril.dictation.onChange(setState)
    // What was told meanwhile is newer.
    window.atril.dictation.get().then((read) => setState((now) => now ?? read), () => undefined)
    return off
  }, [])
  return state
}

const mb = (bytes: number): number => Math.round(bytes / 1e6)
export const sizeOf = (m: DictationModel, t: T): string => t('{n} MB', { n: mb(m.size) })
export const isComing = (m: DictationModel): boolean => m.state === 'coming' || m.state === 'preparing'

/** Why it did not come (DC2). */
export const whyNot = (m: DictationModel, t: T): string =>
  ({
    cancelled: t('The download of {name} was cancelled.', { name: m.name }),
    broken: t('The download of {name} broke off.', { name: m.name }),
    wrong: t('What came was not {name}: it was thrown away.', { name: m.name })
  })[m.failed!.why]

export const howMuch = (m: DictationModel, t: T): string => (m.state === 'preparing' ? t('Getting it ready…') : t('{n} of {total} MB', { n: mb(m.have ?? 0), total: mb(m.size) }))
