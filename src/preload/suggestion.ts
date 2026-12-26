/** M78: a change proposed in a comment: the lines it puts in and, when it says so, how many it takes above and below its own. */
export interface Change {
  lines: string[]
  above?: number
  below?: number
}
export type Piece = { text: string } | { change: Change }

// Ticks after a fence of ticks make it words, not a fence.
const OPEN = /^ {0,3}(`{3,}(?!.*`)|~{3,})(.*)$/
const WORD = /^suggestion(?::-(\d+)\+(\d+))?\s*$/

/** M78: a comment cut into its text and its proposed changes, in order; what is not one, whole, stays as text. */
export function piecesOf(body: string): Piece[] {
  const rows = body.split(/\r?\n/)
  const out: Piece[] = []
  let text: string[] = []
  const flush = (): void => {
    if (text.some((r) => r.trim())) out.push({ text: text.join('\n') })
    text = []
  }
  for (let i = 0; i < rows.length; i++) {
    const [, fence, word] = OPEN.exec(rows[i]!) ?? []
    if (!fence) {
      text.push(rows[i]!)
      continue
    }
    const end = rows.findIndex((r, n) => n > i && new RegExp(`^ {0,3}${fence[0]}{${fence.length},}\\s*$`).test(r))
    // Indented, it may belong to a list.
    const found = rows[i]!.startsWith('`') && end !== -1 ? WORD.exec(word!) : null
    if (found) {
      flush()
      out.push({ change: { lines: rows.slice(i + 1, end), ...(found[1] && { above: Number(found[1]), below: Number(found[2]) }) } })
    } else {
      // A fence of any other kind goes whole: a change written inside it is an example.
      text.push(...rows.slice(i, end !== -1 ? end + 1 : undefined))
    }
    if (end === -1) break
    i = end
  }
  flush()
  return out
}

export const changesOf = (body: string): Change[] => piecesOf(body).flatMap((p) => ('change' in p ? [p.change] : []))

/** M78: the first and the last line a change takes out, by the numbers of the new side. */
export function rangeOf({ above, below }: Change, th: { line: number; from?: number }): [number, number] {
  return above === undefined ? [th.from ?? th.line, th.line] : [th.line - above, th.line + below!]
}

/** M78: the code already says it: those lines are there, on the ones they hang from or with the added ones beside them. */
export function alreadyIn(at: (n: number) => string | undefined, [from, to]: [number, number], lines: string[]): boolean {
  for (let start = to - lines.length + 1; start <= from; start++) if (lines.every((l, i) => at(start + i)?.replace(/\r$/, '') === l)) return true
  return false
}

/** Two readings of a comment say the same change. */
export const sameChange = (a: Change, b: Change): boolean => a.above === b.above && a.below === b.below && a.lines.length === b.lines.length && a.lines.every((l, i) => l === b.lines[i])
