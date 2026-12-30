import { useState } from 'react'
import type { BotSchedule } from '../../preload/api'
import { useLocale, useT, type T } from '../ui'

type Every = BotSchedule['kind']
const dayName = (locale: string, day: number): string => new Date(2026, 1, 1 + day).toLocaleDateString(locale, { weekday: 'long' })

export function whenOf(t: T, locale: string, s: BotSchedule | undefined): string {
  if (!s) return t('At its own time')
  if (s.kind === 'hourly') return s.minute === 0 ? t('Every hour') : t('Every hour, at minute {n}', { n: s.minute })
  if (s.kind === 'weekly') return t('Every {day} at {time}', { day: dayName(locale, s.weekday), time: s.time })
  return s.kind === 'daily' ? t('Every day at {time}', { time: s.time }) : t('Monday to Friday at {time}', { time: s.time })
}

/** BT6: `from`, only what it begins with: it keeps the hour while «every hour» has none. */
export function Schedule({ from, onChange }: { from: BotSchedule; onChange: (to: BotSchedule) => void }) {
  const t = useT()
  const locale = useLocale()
  const [at, setAt] = useState({ every: from.kind, time: 'time' in from ? from.time : '09:00', weekday: 'weekday' in from ? from.weekday : 1 })
  const put = (some: Partial<typeof at>): void => {
    const to = { ...at, ...some }
    setAt(to)
    onChange(to.every === 'hourly' ? { kind: 'hourly', minute: 0 } : to.every === 'weekly' ? { kind: 'weekly', weekday: to.weekday, time: to.time } : { kind: to.every, time: to.time })
  }
  return (
    <div className="bot-when">
      <label>
        {t('When')}
        <select value={at.every} onChange={(e) => put({ every: e.target.value as Every })}>
          <option value="weekdays">{t('Monday to Friday')}</option>
          <option value="daily">{t('Every day')}</option>
          <option value="weekly">{t('Once a week')}</option>
          <option value="hourly">{t('Every hour')}</option>
        </select>
      </label>
      {at.every === 'weekly' && (
        <label>
          {t('Day')}
          <select value={at.weekday} onChange={(e) => put({ weekday: Number(e.target.value) })}>
            {[1, 2, 3, 4, 5, 6, 0].map((d) => (
              <option key={d} value={d}>
                {dayName(locale, d)}
              </option>
            ))}
          </select>
        </label>
      )}
      {at.every !== 'hourly' && (
        <label>
          {t('Time')}
          <input type="time" value={at.time} required onChange={(e) => put({ time: e.target.value })} />
        </label>
      )}
    </div>
  )
}
