/** W1943: the longest question apart. */
export const MAX_ASIDE = 2000
/** W1944: Atril's own, by its language, and the one of Claude Code, whose answer only the terminal would show. */
export const ASIDES = ['aside', 'aparte', 'btw']
const ASIDE = new RegExp(`^\\s*/(?:${ASIDES.join('|')})(?:\\s+([^]*))?$`, 'i')

/** The question of what is written apart, '' with none; undefined when it is not one. */
export function asideOf(text: string): string | undefined {
  const m = ASIDE.exec(text)
  return m ? (m[1] ?? '').trim() : undefined
}
