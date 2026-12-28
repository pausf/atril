import type { UsageWindow } from '../preload/api'
import type { T } from './ui'

/** What is left of it, of a hundred. */
export function leftOf({ pct }: UsageWindow): number {
  return Math.min(100, Math.max(0, 100 - pct))
}

// "hoy 14:00", "mañana 09:00", "el jueves 09:00": relative while it is near, a weekday after.
export function resetLabel(t: T, locale: string, iso: string | null, now = new Date()): string | null {
  if (!iso) return null
  const at = new Date(iso)
  if (Number.isNaN(at.getTime())) return null
  // The endpoint resets at hh:59:59.x; show the hour the window really reopens.
  at.setTime(Math.round(at.getTime() / 60_000) * 60_000)
  const time = at.toLocaleTimeString(locale, { hour: '2-digit', minute: '2-digit' })
  const days = Math.round((new Date(at).setHours(0, 0, 0, 0) - new Date(now).setHours(0, 0, 0, 0)) / 86_400_000)
  if (days === 0) return t('today {time}', { time })
  if (days === 1) return t('tomorrow {time}', { time })
  return t('on {day} {time}', { day: at.toLocaleDateString(locale, { weekday: 'long' }), time })
}
