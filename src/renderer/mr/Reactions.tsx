import { useEffect, useRef, useState, type KeyboardEvent } from 'react'
import type { MrComment, MrReaction, MrReactResult } from '../../preload/api'
import { REACTIONS } from '../../preload/reactions'
import { Icon } from '../components/Icon'
import { useT, type T } from '../ui'
import { listed } from './Happened'

export type OnReact = (comment: string, emoji: string, on: boolean) => Promise<MrReactResult>

/** M105: «👍 9: ana, leo y 7 más». */
function saidOf(t: T, { emoji, n, mine, who }: MrReaction): string {
  const names = mine ? [...who, t('you@@reaction')] : who
  const more = n - names.length
  if (names.length === 0) return `${emoji} ${n}`
  return `${emoji} ${n}: ${more > 0 ? `${names.join(', ')} ${t('and {n} more', { n: more })}` : listed(t, names)}`
}

/** M106: the six; ←/→ move, Escape, Tab or a press outside close it. */
function Choose({ mine, onChoose, onClose }: { mine: string[]; onChoose: (emoji: string) => void; onClose: (back: boolean) => void }) {
  const t = useT()
  const menu = useRef<HTMLDivElement>(null)
  const closing = useRef(onClose)
  closing.current = onClose
  useEffect(() => {
    menu.current!.querySelector('button')!.focus()
    const outside = (e: MouseEvent): void => {
      if (!menu.current!.parentElement!.contains(e.target as Node)) closing.current(false)
    }
    document.addEventListener('mousedown', outside)
    return () => document.removeEventListener('mousedown', outside)
  }, [])
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Tab') return onClose(false)
    // M43: prevented here, the screen leaves it alone.
    if (['Escape', 'ArrowRight', 'ArrowLeft'].includes(e.key)) e.preventDefault()
    if (e.key === 'Escape') return onClose(true)
    const all = [...menu.current!.querySelectorAll('button')]
    const i = all.indexOf(document.activeElement as HTMLButtonElement)
    if (e.key === 'ArrowRight') all[(i + 1) % all.length]!.focus()
    if (e.key === 'ArrowLeft') all.at(Math.max(i, 0) - 1)!.focus()
  }
  return (
    <div className="mr-choose" role="menu" tabIndex={-1} aria-label={t('React')} ref={menu} onKeyDown={onKey}>
      {REACTIONS.map((emoji) => (
        <button key={emoji} type="button" role="menuitemcheckbox" aria-checked={mine.includes(emoji)} tabIndex={-1} onClick={() => onChoose(emoji)}>
          {emoji}
        </button>
      ))}
    </div>
  )
}

/** M105, M106: what people left under a comment, and one press to add yours or take it away. */
export function Reactions({ c, onReact }: { c: MrComment; onReact: OnReact }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const button = useRef<HTMLButtonElement>(null)
  const all = c.reactions ?? []
  // The one that had the focus may be gone: it goes to what stays.
  const pressed = useRef(false)
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) button.current!.focus()
    pressed.current = false
  }, [c.reactions])
  const mine = all.filter((r) => r.mine).map((r) => r.emoji)
  const close = (back: boolean): void => {
    setOpen(false)
    if (back) button.current!.focus()
  }
  const press = async (emoji: string): Promise<void> => {
    if (busy) return
    pressed.current = true
    setBusy(true)
    setError('')
    const r = await onReact(c.id, emoji, !mine.includes(emoji))
    setBusy(false)
    if ('error' in r) setError(r.error)
  }
  if (all.length === 0 && !c.canReact) return null
  return (
    <>
      <div className={`mr-reactions${all.length === 0 ? ' none' : ''}`}>
        {all.map((r) =>
          c.canReact ? (
            <button key={r.emoji} type="button" className="mr-reaction" aria-pressed={r.mine} aria-label={saidOf(t, r)} title={saidOf(t, r)} aria-disabled={busy} onClick={() => void press(r.emoji)}>
              {r.emoji} <b>{r.n}</b>
            </button>
          ) : (
            <span key={r.emoji} className="mr-reaction" role="img" aria-label={saidOf(t, r)} title={saidOf(t, r)}>
              {r.emoji} <b>{r.n}</b>
            </span>
          )
        )}
        {c.canReact && (
          <span className="mr-react">
            <button ref={button} type="button" className="mr-reaction add" aria-haspopup="menu" aria-expanded={open} aria-label={t('React')} title={t('React')} aria-disabled={busy} onClick={() => !busy && setOpen(!open)}>
              <Icon name="smile" size={16} />
            </button>
            {open && (
              <Choose
                mine={mine}
                onClose={close}
                onChoose={(emoji) => {
                  close(true)
                  void press(emoji)
                }}
              />
            )}
          </span>
        )}
      </div>
      {error && (
        <p className="mr-score-error" role="alert">
          {error}
        </p>
      )}
    </>
  )
}
