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

/** The body of each `## ` section, cut outside ``` fences, by heading. */
export function sections(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  let current: string[] | null = null
  let fenced = false
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) fenced = !fenced
    const h = !fenced && /^##\s+(.*?)\s*$/.exec(line)
    if (h) out.set(h[1]!, (current = []))
    else current?.push(line)
  }
  return out
}

/** W1040(b): the criteria of proposal.md and then of each spec-*.md in name order. */
export function listedCriteria(docs: { name: string; text: string }[]): string[] {
  // proposal.md sorts before every spec-*.md by its name alone.
  return [...docs].sort((a, b) => a.name.localeCompare(b.name)).flatMap((d) => criteria(sections(d.text).get('Verification criteria') ?? []))
}

/** W1040: each criterion line, its continuation joined, its `Proof:` lines nested under it. */
function criteria(lines: string[]): string[] {
  const out: string[] = []
  let fenced = false
  let open = false
  for (const line of lines) {
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      open = false
      continue
    }
    if (fenced) continue
    if (/^- \*\*[A-Z]+\d+\*\*/.test(line)) {
      out.push(line.trim())
      open = true
    } else if (!open || line.trim() === '' || line.startsWith('#')) open = false
    else if (line.trim().startsWith('Proof:')) out.push(`  - ${line.trim()}`)
    else out[out.length - 1] += ` ${line.trim()}`
  }
  return out
}
