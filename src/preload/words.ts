/** W1608: what the person wrote, and the files that go under it. */
export function filesIn(text: string): { words: string; paths: string[] } {
  const at = /\n\n(?:- (?:\.\/|\/[^/\n]+\/)[^\n]+(?:\n|$))+$/.exec(text)
  return at ? { words: text.slice(0, at.index), paths: at[0].trim().split('\n').map((l) => l.slice(2)) } : { words: text, paths: [] }
}

/** W1646: without capitals nor accents, one character for one, so a place in it is the same in the text. */
export function fold(text: string): string {
  // Only accents: a Korean syllable or a Japanese letter also comes apart, into others.
  const bare = (c: string): string => {
    const letter = c.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    return (letter.length === 1 ? letter : c).toLowerCase()
  }
  return text.replace(/[^\0-\x7f]/g, bare).toLowerCase()
}
/** In one line, without the marks of Markdown for bold, code and headings, and each letter with its accent as one character. */
export function flat(text: string): string {
  return text.normalize('NFC').replace(/\*\*|`|^ {0,3}#{1,6} /gm, '').replace(/\s+/g, ' ').trim()
}
