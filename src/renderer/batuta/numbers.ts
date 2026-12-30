import { useEffect, useRef } from 'react'

/** Where keys are words, or already mean something. */
const BUSY = 'input, textarea, select, [contenteditable="true"], .ask'

/** W1851: a number for each work that waits, the one that has waited longest first; its key goes to what it asks. */
export function useNumbers(needing: string[], waiting: string[]): Record<string, number> {
  const known = waiting.filter((id) => needing.includes(id))
  const order = [...known, ...needing.filter((id) => !known.includes(id))].slice(0, 9)
  const latest = useRef(order)
  latest.current = order
  useEffect(() => {
    let went: string | null = null
    const onKey = (e: KeyboardEvent): void => {
      // Still down after going there, it would answer what it went to.
      if (e.repeat && e.key === went) {
        e.preventDefault()
        return e.stopPropagation()
      }
      went = null
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element).closest?.(BUSY) || document.querySelector('[aria-modal="true"]')) return
      const id = latest.current[Number(e.key) - 1]
      if (id === undefined) return
      const work = [...document.querySelectorAll<HTMLElement>('.bt-work')].find((e) => e.dataset['work'] === id)!
      const to = work.querySelector<HTMLElement>('.ask button:not(:disabled)') ?? work.querySelector<HTMLElement>('.bt-see')
      if (!to) return
      e.preventDefault()
      e.stopPropagation()
      went = e.key
      to.focus()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])
  return Object.fromEntries(order.map((id, i) => [id, i + 1]))
}
