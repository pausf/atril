import type { WaitQuestion } from './api'

/**
 * W1568: whether Claude Code's prompt for this question has an entry for the person's own words. With previews nobody has
 * seen one, and a digit typed blind could choose an option.
 */
export const takesText = (q: WaitQuestion | undefined): boolean => q !== undefined && !q.multiSelect && q.options.length > 0 && !q.options.some((o) => o.preview)
