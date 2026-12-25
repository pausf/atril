import { useEffect, useState, type FormEvent } from 'react'
import type { Bot, BotResult, BotRoutine, BotSchedule } from '../../preload/api'
import { useLocale, useT, type T } from '../ui'

type Every = BotSchedule['kind']
const dayName = (locale: string, day: number): string => new Date(2026, 1, 1 + day).toLocaleDateString(locale, { weekday: 'long' })

function whenOf(t: T, locale: string, s: BotSchedule | undefined): string {
  if (!s) return t('At its own time')
  if (s.kind === 'hourly') return t('Every hour, at minute {n}', { n: s.minute })
  if (s.kind === 'weekly') return t('Every {day} at {time}', { day: dayName(locale, s.weekday), time: s.time })
  return s.kind === 'daily' ? t('Every day at {time}', { time: s.time }) : t('Monday to Friday at {time}', { time: s.time })
}

/** BT6: what a bot does by itself. */
export function Routines({ bot, go }: { bot: Bot; go: (call: Promise<BotResult>) => Promise<boolean> }) {
  const t = useT()
  const locale = useLocale()
  const [list, setList] = useState<BotRoutine[] | { error: string } | null>(null)
  const [making, setMaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [instruction, setInstruction] = useState('')
  const [every, setEvery] = useState<Every>('weekdays')
  const [time, setTime] = useState('09:00')
  const [weekday, setWeekday] = useState(1)

  const load = (): Promise<void> => window.atril.bots.routines(bot.id).then(setList, () => setList({ error: t('OpenBot does not answer.') }))
  useEffect(() => void load(), [])
  const act = async (call: Promise<BotResult>): Promise<boolean> => {
    setBusy(true)
    const ok = await go(call)
    await load()
    setBusy(false)
    return ok
  }
  const add = async (e: FormEvent): Promise<void> => {
    e.preventDefault()
    const schedule: BotSchedule = every === 'hourly' ? { kind: 'hourly', minute: 0 } : every === 'weekly' ? { kind: 'weekly', weekday, time } : { kind: every, time }
    if (!(await act(window.atril.bots.addRoutine(bot.id, { name, instruction, schedule })))) return
    setMaking(false)
    setName('')
    setInstruction('')
  }
  const items = Array.isArray(list) ? list : []
  const on = items.filter((r) => r.active).length

  return (
    <details className="bot-routines">
      <summary>
        {t('What it does by itself')} <small>{items.length === 0 ? t('nothing yet') : on === 1 ? t('1 on') : t('{n} on', { n: on })}</small>
      </summary>
      {list && 'error' in list && <p className="wrong">{list.error}</p>}
      <ul>
        {items.map((r) => (
          <li key={r.id}>
            <button type="button" role="switch" className="sw" aria-checked={r.active} aria-label={r.name} disabled={busy} onClick={() => void act(window.atril.bots.turnRoutine(bot.id, r.id, !r.active))} />
            <span>
              <b title={r.instruction}>{r.name}</b>
              <small>{whenOf(t, locale, r.schedule)}</small>
            </span>
            <button type="button" className="btn" disabled={busy} aria-label={t('Run «{name}» now', { name: r.name })} onClick={() => void act(window.atril.bots.runRoutine(bot.id, r.id, r.name))}>
              {t('Run now')}
            </button>
          </li>
        ))}
      </ul>
      {making ? (
        <form onSubmit={(e) => void add(e)}>
          <label>
            {t('Name')}
            <input value={name} maxLength={80} autoFocus onChange={(e) => setName(e.target.value)} />
          </label>
          <label>
            {t('What it has to do')}
            <textarea rows={2} value={instruction} onChange={(e) => setInstruction(e.target.value)} />
          </label>
          <div className="bot-when">
            <label>
              {t('When')}
              <select value={every} onChange={(e) => setEvery(e.target.value as Every)}>
                <option value="weekdays">{t('Monday to Friday')}</option>
                <option value="daily">{t('Every day')}</option>
                <option value="weekly">{t('Once a week')}</option>
                <option value="hourly">{t('Every hour')}</option>
              </select>
            </label>
            {every === 'weekly' && (
              <label>
                {t('Day')}
                <select value={weekday} onChange={(e) => setWeekday(Number(e.target.value))}>
                  {[1, 2, 3, 4, 5, 6, 0].map((d) => (
                    <option key={d} value={d}>
                      {dayName(locale, d)}
                    </option>
                  ))}
                </select>
              </label>
            )}
            {every !== 'hourly' && (
              <label>
                {t('Time')}
                <input type="time" value={time} required onChange={(e) => setTime(e.target.value)} />
              </label>
            )}
          </div>
          <div className="acts">
            <button type="button" className="btn" onClick={() => setMaking(false)}>
              {t('Cancel')}
            </button>
            <button type="submit" className="btn p" disabled={busy || name.trim() === '' || instruction.trim() === ''}>
              {t('Create@@routine')}
            </button>
          </div>
        </form>
      ) : (
        <button type="button" className="btn" onClick={() => setMaking(true)}>
          {t('New routine')}
        </button>
      )}
      <small>{t('Each time one runs it uses the plan of this bot.')}</small>
    </details>
  )
}
