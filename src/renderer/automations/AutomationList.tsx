import type { ReactNode } from 'react'
import type { Automation, AutomationRun } from '../../preload/api'
import { useLocale, useT, type T } from '../ui'
import { outcome, wrong } from './RunRow'
import { waits, whenText } from './when'

/** What the right side shows. */
export type Pick = { id: string } | 'new' | 'runs' | 'line'

interface Props {
  items: Automation[]
  runs: AutomationRun[]
  /** How many are on; none until they are read. */
  on: number | undefined
  pick: Pick | undefined
  onPick: (pick: Pick) => void
  /** AU26: with no sidebar the same list goes over what is chosen. */
  sidebar: boolean
  bots: ReactNode
  /** AU49: the ways to see them, with the dock. */
  views?: ReactNode
}

/** AU21: how it stands, in words, and whether that is wrong. */
export function standing(t: T, a: Automation, runs: AutomationRun[]): { bad: boolean; last: AutomationRun | undefined; words: string } {
  const last = runs.find((r) => r.automationId === a.id)
  return { bad: a.on && wrong(last), last, words: waits(a) ? t('Waits for your approval') : !a.on ? t('Off@@switch') : last ? outcome(t, last) : t('Not run yet') }
}

/** AU21, AU24: the person's automations, and the other things there are to see. */
export function AutomationList({ items, runs, on, pick, onPick, sidebar, bots, views }: Props) {
  const t = useT()
  const locale = useLocale()
  const current = (v: Pick): 'true' | undefined => (pick === v ? 'true' : undefined)
  const more = [
    ['new', '+', t('New automation')],
    ['runs', '≡', t('All the runs')],
    ['line', '⋯', t('In line')]
  ] as const
  return (
    <aside className={sidebar ? 'col left auto-side' : 'auto-side'}>
      <div className="side-scroll">
        <header className="auto-title">
          <h1>{t('Automations')}</h1>
          {on !== undefined && <span className="where">{on === 1 ? t('1 on') : t('{n} on', { n: on })}</span>}
        </header>
        {views}
        {items.length > 0 && (
          <ul className="auto-rows" aria-label={t('Your automations')}>
            {items.map((a) => {
              const { bad, last, words } = standing(t, a, runs)
              return (
                <li key={a.id}>
                  <button type="button" aria-current={typeof pick === 'object' && pick.id === a.id ? 'true' : undefined} onClick={() => onPick({ id: a.id })}>
                    <span className={`auto-mark${bad ? ' wrong' : ''}`} aria-hidden="true">
                      {bad ? '!' : a.on && last?.state === 'fine' ? '✓' : '·'}
                    </span>
                    <span>
                      <b title={a.name}>{a.name}</b>
                      <small>{whenText(t, locale, a.when)}</small>
                      <small className={bad ? 'wrong' : undefined}>{words}</small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ul>
        )}
        <div className="auto-rows">
          {more.map(([key, mark, label]) => (
            <button key={key} type="button" aria-current={current(key)} onClick={() => onPick(key)}>
              <span className="auto-mark" aria-hidden="true">
                {mark}
              </span>
              <b>{label}</b>
            </button>
          ))}
        </div>
      </div>
      {sidebar && bots}
    </aside>
  )
}
