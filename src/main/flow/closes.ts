const ID = /^[A-Z]{1,3}\d+$/
const MAX = 400

/** The ids of a box line's last `Closes:` segment, and the line without it; a segment with no id is no segment. */
export function splitCloses(line: string): { text: string; ids: string[] } {
  const parts = line.split(' · ')
  const at = parts.findLastIndex((p) => p.startsWith('Closes:'))
  const ids = at < 0 ? [] : [...new Set(parts[at]!.slice('Closes:'.length).split(/[,\s]+/).filter((w) => ID.test(w)))]
  if (ids.length === 0) return { text: line, ids }
  // Joining what is left drops exactly one separator: the one before the segment, or after it when it was first.
  parts.splice(at, 1)
  return { text: parts.join(' · '), ids }
}

/** The text of the `- **ID** …` block of a markdown document: to the next criterion, heading or blank line, without its Proof line. */
export function criterionText(doc: string, id: string): string | undefined {
  if (!ID.test(id)) return undefined
  const lines = doc.split('\n')
  const head = `**${id}**`
  const start = lines.findIndex((l) => /^\s*[-*]\s+/.test(l) && l.replace(/^\s*[-*]\s+/, '').startsWith(head))
  if (start < 0) return undefined
  const block = [lines[start]!.replace(/^\s*[-*]\s+\*\*[^*]+\*\*/, '')]
  for (const l of lines.slice(start + 1)) {
    if (l.trim() === '' || /^\s*[-*]\s+\*\*/.test(l) || /^#/.test(l)) break
    if (!/^\s*Proof:/.test(l)) block.push(l)
  }
  const text = block.join(' ').replace(/^\s*\(amended[^)]*\)/, '').replace(/\s+/g, ' ').trim()
  return text.length > MAX ? `${text.slice(0, MAX - 1)}…` : text
}
