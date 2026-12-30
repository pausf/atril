const FIRST = 'button:not(:disabled), input:not(:disabled), select:not(:disabled), [tabindex]'

/** ⌘L and ⌘J land here: the first focusable thing of the sidebar or of the Libretto panel. */
export function focusRegion(target: 'sidebar' | 'flow'): boolean {
  // AU21: the works' sidebar stays mounted and hidden behind the list of Automations.
  const columns = [...document.querySelectorAll<HTMLElement>(target === 'sidebar' ? '.col.left, .auto-side' : '.col.right')]
  const el = columns.find((c) => !c.closest('[hidden]'))?.querySelector<HTMLElement>(FIRST)
  el?.focus()
  return el !== undefined && el === document.activeElement
}
