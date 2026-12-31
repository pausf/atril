import { useEffect, useState, type KeyboardEvent } from 'react'
import type { SkillItem } from '../../preload/api'
import { useT, type T } from '../ui'
import { fullName } from './SkillRow'

const DOWNLOAD = 'https://github.com/pausf/atril/releases'

/** K46: Libretto's eight steps in order, by their plain name. */
const phases = (t: T): [string, string][] => [
  ['find-work', t('Find@@phase')],
  ['write-spec', t('Agree@@phase')],
  ['write-plan', t('Plan@@phase')],
  ['write-tasks', t('Split@@phase')],
  ['build-and-check', t('Build@@phase')],
  ['review-work', t('Review@@phase')],
  ['present-work', t('Present@@phase')],
  ['record-work', t('Save@@phase')]
]

export function Phases({ items, onOpen }: { items: SkillItem[]; onOpen: (i: SkillItem, el: HTMLButtonElement) => void }) {
  const t = useT()
  const all = phases(t).map(([id, label]) => ({ id, label, item: items.find((i) => i.origin === 'atril' && i.kind === 'skill' && i.name === id && !i.broken) }))
  const gone = all.filter((p) => !p.item)
  return (
    <div className="skph">
      <ol aria-label={t('The phases of a task')}>
        {all.map(({ id, label, item }) => (
          <li key={id}>
            <button type="button" disabled={!item} aria-label={item ? label : t('{phase}: missing', { phase: label })} title={id} onClick={(e) => item && onOpen(item, e.currentTarget)}>
              <i aria-hidden="true" />
              <span>{label}</span>
            </button>
          </li>
        ))}
      </ol>
      {gone.length === 0 ? (
        <p>{t('The 8 phases are in place')}</p>
      ) : (
        <div className="skph-bad" role="note">
          <p>
            {t('“{phase}” is missing: your tasks would skip that step.', { phase: gone[0]!.label })}
            {gone.length > 1 && ` ${t('And {n} more.', { n: gone.length - 1 })}`}
          </p>
          <button type="button" className="btn" onClick={() => void window.atril.chat.open(DOWNLOAD)}>
            {t('Download Atril')}
          </button>
        </div>
      )}
    </div>
  )
}

export type View = 'plan' | 'have' | 'shop'

/** K45, K55: the screen's views; ← and → move among them. */
export function Tabs({ view, plan, have, shop, onView }: { view: View; plan: boolean; have: number; shop: number | null; onView: (v: View) => void }) {
  const t = useT()
  const onKey = (e: KeyboardEvent<HTMLButtonElement>): void => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return
    e.preventDefault()
    const all = [...e.currentTarget.parentElement!.querySelectorAll<HTMLButtonElement>('[role="tab"]')]
    const other = all.at((all.indexOf(e.currentTarget) + (e.key === 'ArrowRight' ? 1 : -1)) % all.length)!
    other.focus()
    other.click()
  }
  return (
    <div className="seg" role="tablist" aria-label={t('View')}>
      {(
        [
          ...(plan ? [['plan', t('Factory'), null] as const] : []),
          ['have', t('Installed@@skills'), have],
          ['shop', t('To install@@skills'), shop]
        ] as const
      ).map(([v, label, n]) => (
        <button key={v} type="button" role="tab" aria-selected={view === v} aria-controls={view === v ? `sk-${v}` : undefined} tabIndex={view === v ? 0 : -1} onKeyDown={onKey} onClick={() => view !== v && onView(v)}>
          {label}
          {n !== null && ` ${n}`}
        </button>
      ))}
    </div>
  )
}

const SAID_MS = 10_000

/** K49: what was just done, with its way back; it waits while the pointer or the focus is on it. */
export function Said({ text, onUndo, onGone }: { text: string; onUndo?: () => void; onGone: () => void }) {
  const t = useT()
  const [over, setOver] = useState(false)
  const [focus, setFocus] = useState(false)
  const held = over || focus
  useEffect(() => {
    if (held) return
    const timer = setTimeout(onGone, SAID_MS)
    return () => clearTimeout(timer)
  }, [held, onGone])
  return (
    <div className="notice sk-said" role="status" onMouseEnter={() => setOver(true)} onMouseLeave={() => setOver(false)} onFocus={() => setFocus(true)} onBlur={() => setFocus(false)}>
      <span>{text}</span>
      {onUndo && (
        <button type="button" className="btn" onClick={onUndo}>
          {t('Undo')}
        </button>
      )}
    </div>
  )
}

/** K52: what can go off because nobody uses it, by name on a press. */
export function Idle({ items, busy, onOff, onOpen }: { items: SkillItem[]; busy: boolean; onOff: () => void; onOpen: (i: SkillItem, el: HTMLButtonElement) => void }) {
  const t = useT()
  const [which, setWhich] = useState(false)
  const n = items.length
  return (
    <section className="notice sk-idle" aria-label={t('What you do not use')}>
      <p>
        <b>{n === 1 ? t('There is 1 you do not use.') : t('There are {n} you do not use.', { n })}</b> {t('Even so, the agent reads their summary in every conversation.')}
      </p>
      <button type="button" className="btn" disabled={busy} onClick={onOff}>
        {n === 1 ? t('Turn it off') : t('Turn them off')}
      </button>
      <button type="button" className="btn" aria-expanded={which} onClick={() => setWhich((w) => !w)}>
        {t('See which')}
      </button>
      {which && (
        <ul>
          {items.map((i) => (
            <li key={i.path}>
              <button type="button" onClick={(e) => onOpen(i, e.currentTarget)}>
                {fullName(i)}
              </button>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
