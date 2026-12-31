import { useState } from 'react'
import type { SkillItem, SkillUse, WorkspaceView } from '../../preload/api'
import { useFlows } from '../agents'
import { nameOf } from '../projects'
import { useT } from '../ui'
import { stateLabel } from './SkillRow'
import { STAGES, stepOf, steps } from './steps'

const HELPERS = 4
const WORKS = 2

type Open = (i: SkillItem, el: HTMLButtonElement) => void
interface Props {
  items: SkillItem[]
  useOf: (i: SkillItem) => SkillUse | null | undefined
  /** The one whose detail is open. */
  open: SkillItem | null
  onOpen: Open
  /** K57: neither merged nor stopped. */
  works: WorkspaceView[]
  onWork: (id: string) => void
}

/** K56: those on, then those that only the person calls, then those off. */
const rank = (i: SkillItem): number => (i.state === 'off' ? 2 : i.state === 'user-invocable-only' ? 1 : 0)

function Helpers({ items, open, onOpen, label }: { items: SkillItem[]; open: SkillItem | null; onOpen: Open; label: string }) {
  const t = useT()
  const [all, setAll] = useState(false)
  /** The last one pressed stays in sight wherever it goes: it is what gets the focus back. */
  const [last, setLast] = useState<string>()
  const shown = items.filter((i, n) => all || n < HELPERS || i.path === last)
  const more = items.length - shown.length
  if (items.length === 0) return null
  return (
    <ul className="fc-help" aria-label={label}>
      {shown.map((i) => (
        <li key={i.path}>
          <button type="button" className={rank(i) ? 'dim' : undefined} title={i.description} aria-current={open?.path === i.path || undefined} onClick={(e) => (setLast(i.path), onOpen(i, e.currentTarget))}>
            {i.name}
            {rank(i) > 0 && <small> {stateLabel(t, i.state)}</small>}
          </button>
        </li>
      ))}
      {(all ? items.length > HELPERS : more > 0) && (
        <li>
          <button type="button" className="more" aria-expanded={all} onClick={() => setAll((a) => !a)}>
            {all ? t('Show fewer') : t('and {n} more', { n: more })}
          </button>
        </li>
      )}
    </ul>
  )
}

/** K55: the path of a task, drawn from what there is. */
export function Factory({ items, useOf, open, onOpen, works, onWork }: Props) {
  const t = useT()
  const flows = useFlows(works.map((w) => w.id))
  const path = steps(t)
  const own = (i: SkillItem): boolean => i.origin === 'personal' || i.origin === 'project'
  const uses = (i: SkillItem): number => useOf(i)?.days.reduce((a, n) => a + n, 0) ?? 0
  const good = items.filter((i) => !i.broken && !i.shadowedBy).sort((a, b) => rank(a) - rank(b) || uses(b) - uses(a) || a.name.localeCompare(b.name))
  const loose = good.filter((i) => (own(i) ? !stepOf(i) : i.origin === 'atril' && !path.some(([id]) => id === i.name)))
  return (
    <div role="tabpanel" id="sk-plan" className="fc" aria-label={t('Factory')}>
      <p className="lead">{t('The path of each task, from the idea to the MR. Turn a skill on or off and you will see it here.')}</p>
      <div className="fc-path">
        <p className="fc-end">{t('Task or idea')}</p>
        <ol aria-label={t('The steps of a task')}>
          {path.map(([id, label]) => {
            const piece = good.find((i) => i.origin === 'atril' && i.kind === 'skill' && i.name === id)
            const here = works.filter((w) => STAGES[flows[w.id]?.stage ?? 'no-libretto'] === id)
            return (
              <li key={id} className={piece ? undefined : 'gone'}>
                <button type="button" className="fc-step" disabled={!piece} aria-current={(piece && open?.path === piece.path) || undefined} onClick={(e) => onOpen(piece!, e.currentTarget)}>
                  <b>{label}</b>
                  <small>{piece ? id : t('It is missing: it is stepped over')}</small>
                </button>
                {here.length > 0 && (
                  <ul className="fc-works" aria-label={t('Works in this step')}>
                    {here.slice(0, WORKS).map((w) => (
                      <li key={w.id}>
                        <button type="button" title={nameOf(w)} onClick={() => onWork(w.id)}>
                          {nameOf(w)}
                        </button>
                      </li>
                    ))}
                    {here.length > WORKS && <li>{t('and {n} more', { n: here.length - WORKS })}</li>}
                  </ul>
                )}
                <Helpers items={good.filter((i) => own(i) && stepOf(i) === id)} open={open} onOpen={onOpen} label={t('What helps in «{step}»', { step: label })} />
                {id === 'review-spec' && <span className="fc-yes">{t('Your yes')}</span>}
              </li>
            )
          })}
        </ol>
        <p className="fc-end done">{t('MR ready')}</p>
      </div>
      {loose.length > 0 && (
        <section className="fc-all">
          <h2>{t('In every step')}</h2>
          <Helpers items={loose} open={open} onOpen={onOpen} label={t('In every step')} />
        </section>
      )}
    </div>
  )
}
