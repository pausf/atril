import { useEffect, useState, type ReactNode } from 'react'
import type { Automation, AutomationRun } from '../../preload/api'
import { times } from '../../preload/automation-times'
import { useLocale, useT } from '../ui'
import { standing } from './AutomationList'
import { outcome, wrong } from './RunRow'
import { hourText, waits, whenText } from './when'

const MINUTE = 60_000

interface Props {
  items: Automation[]
  runs: AutomationRun[]
  /** How many are on. */
  on: number
  /** The one shown under the week. */
  chosen: string | undefined
  onPick: (id: string, run?: string) => void
  onNew: () => void
  views: ReactNode
  /** What went wrong. */
  said: ReactNode
}

interface Entry {
  at: number
  of: Automation
  run?: AutomationRun
}

/** AU50: this week, Monday first: what ran until now and what will run from now on. */
export function Week({ items, runs, on, chosen, onPick, onNew, views, said }: Props) {
  const t = useT()
  const locale = useLocale()
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), MINUTE)
    return () => clearInterval(timer)
  }, [])
  // What has just run is no longer to come.
  useEffect(() => setNow(Date.now()), [runs])
  const today = new Date(now)
  const day = (n: number): Date => new Date(today.getFullYear(), today.getMonth(), today.getDate() - ((today.getDay() + 6) % 7) + n)
  const days = Array.from({ length: 7 }, (_, n) => day(n))
  const own = new Map(items.map((a) => [a.id, a]))
  const done = runs.flatMap((run): Entry[] => {
    const of = own.get(run.automationId)
    return of && run.at >= days[0]!.getTime() && !('every' in of.when && of.when.every === 'hour') ? [{ at: run.at, of, run }] : []
  })
  const next = items
    .filter((a) => a.on && !waits(a))
    .flatMap((of): Entry[] => {
      // As main counts it: the days from its last run, the others from now.
      const since = 'days' in of.when ? (runs.find((r) => r.automationId === of.id)?.at ?? of.since) : now
      return times(of.when, since, day(7).getTime() - 1).flatMap((at) => (at > now ? [{ at, of }] : []))
    })
  const all = [...done, ...next].sort((a, b) => a.at - b.at)
  const hours = [...new Set(all.map((e) => new Date(e.at).getHours()))].sort((a, b) => a - b)
  const loose = items.filter((a) => !('at' in a.when) || !a.on || waits(a) || !all.some((e) => e.of === a))
  return (
    <section className="auto-week" aria-label={t('Week')}>
      <header className="auto-title">
        <h1>{t('Automations')}</h1>
        <span className="where">{on === 1 ? t('1 on') : t('{n} on', { n: on })}</span>
        {views}
        <button type="button" className="btn p" onClick={onNew}>
          {t('New automation')}
        </button>
      </header>
      {said}
      <p className="lead">{t('Run this week: {n}. To come: {m}.', { n: done.length, m: next.length })}</p>
      {loose.length > 0 && (
        <ul className="auto-loose" aria-label={t('With no place in the days')}>
          {loose.map((a) => {
            const { bad, words } = standing(t, a, runs)
            return (
              <li key={a.id}>
                <button type="button" aria-current={chosen === a.id || undefined} onClick={() => onPick(a.id)}>
                  <b>{a.name}</b>
                  <small>{whenText(t, locale, a.when)}</small>
                  <small className={bad ? 'wrong' : undefined}>{words}</small>
                </button>
              </li>
            )
          })}
        </ul>
      )}
      {hours.length > 0 && (
        <div className="auto-days">
          <table>
            <thead>
              <tr>
                <td />
                {days.map((d) => (
                  <th key={d.getTime()} scope="col" aria-current={d.toDateString() === today.toDateString() ? 'date' : undefined}>
                    {d.toLocaleDateString(locale, { weekday: 'short', day: 'numeric' })}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {hours.map((h) => (
                <tr key={h}>
                  <th scope="row">{hourText(h)}</th>
                  {days.map((d) => (
                    <td key={d.getTime()} className={d.toDateString() === today.toDateString() ? 'today' : undefined}>
                      {all
                        .filter((e) => new Date(e.at).getHours() === h && new Date(e.at).toDateString() === d.toDateString())
                        .map(({ at, of, run }) => (
                          <button key={run?.id ?? `${of.id}-${at}`} type="button" className={`auto-ev ${run ? (wrong(run) ? 'look' : run.state) : 'next'}`} aria-current={chosen === of.id || undefined} onClick={() => onPick(of.id, run?.id)}>
                            <b>{of.name}</b>
                            <small>{run ? outcome(t, run) : t('to come')}</small>
                          </button>
                        ))}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}
