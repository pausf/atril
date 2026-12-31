/** W1943: the longest question apart. */
export const MAX_ASIDE = 2000

/** W1944: Atril's own, by its language, and the one of Claude Code, whose answer only the terminal would show. */
export function isAside(name: string): boolean {
  return ['aside', 'aparte', 'btw'].includes(name.toLowerCase())
}

/** The question of what is written apart, '' with none; undefined when it is not one. */
export function asideOf(text: string): string | undefined {
  const m = /^\s*\/(\S+)(?:\s+([^]*))?$/.exec(text)
  return m && isAside(m[1]!) ? (m[2] ?? '').trim() : undefined
}
