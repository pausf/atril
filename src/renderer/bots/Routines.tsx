import { useEffect, useState, type FormEvent } from 'react'
import type { Bot, BotResult, BotRoutine, BotSchedule } from '../../preload/api'
import { useLocale, useT } from '../ui'
import { Schedule, whenOf } from './When'

const FIRST: BotSchedule = { kind: 'weekdays', time: '09:00' }

/** BT6: what a bot does by itself. */
export function Routines({ bot, go }: { bot: Bot; go: (call: Promise<BotResult>) => Promise<boolean> }) {
  const t = useT()
  const locale = useLocale()
  const [list, setList] = useState<BotRoutine[] | { error: string } | null>(null)
  const [making, setMaking] = useState(false)
  const [busy, setBusy] = useState(false)
  const [name, setName] = useState('')
  const [instruction, setInstruction] = useState('')
  const [schedule, setSchedule] = useState(FIRST)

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
          <Schedule from={schedule} onChange={setSchedule} />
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
