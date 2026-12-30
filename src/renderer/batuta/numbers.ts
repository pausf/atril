import { useEffect, useRef } from 'react'

/** Where keys are words, or already mean something. */
const FIELDS = 'input, textarea, select, [contenteditable="true"]'
const BUSY = `${FIELDS}, .ask`
const MODIFIERS = ['Shift', 'Meta', 'Control', 'Alt', 'AltGraph', 'CapsLock', 'Fn']

/** W1851: a number for each work that waits, the one that has waited longest first; its key goes to what it asks. */
export function useNumbers(needing: string[], waiting: string[]): Record<string, number> {
  const known = waiting.filter((id) => needing.includes(id))
  const order = [...known, ...needing.filter((id) => !known.includes(id))].slice(0, 9)
  const latest = useRef(order)
  latest.current = order
  useEffect(() => {
    // The card a number went to: there a digit still goes to another, and answers nothing.
    let there: Element | null = null
    const onKey = (e: KeyboardEvent): void => {
      // Some keyboards need Shift for a digit: a modifier says nothing by itself, and with one a digit is something else.
      if (MODIFIERS.includes(e.key) || e.metaKey || e.ctrlKey || e.altKey) return
      const at = e.target as Element
      const digit = /^[1-9]$/.test(e.key)
      if (!digit || !there?.contains(at) || at.matches(FIELDS)) there = null
      if (!digit || (!there && at.closest?.(BUSY)) || document.querySelector('[aria-modal="true"]')) return
      const work = [...document.querySelectorAll<HTMLElement>('.bt-work')].find((w) => w.dataset['work'] === latest.current[Number(e.key) - 1])
      const to = work?.querySelector<HTMLElement>('.ask-opt.rec:not(:disabled)') ?? work?.querySelector<HTMLElement>('.ask-list button:not(:disabled)') ?? work?.querySelector<HTMLElement>('.bt-see')
      if (!to && !there) return
      e.preventDefault()
      e.stopPropagation()
      if (!to || e.repeat) return
      there = to.closest('.bt-work')
      to.focus()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return Object.fromEntries(order.map((id, i) => [id, i + 1]))
}
