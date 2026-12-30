export interface Plan {
  will: string
  wont: string
  /** The criteria of the proposal and of its specs. */
  checks: number
  /** The boxes of the checklist. */
  parts: number
}

const FENCE = /^\s*(```|~~~)/
const ITEM = /^(?:[-*]|\d+\.)\s+/
// A criterion begins with a bold or bracketed id, as main's `listedCriteria` has it.
const CRITERION = /^[-*]\s+(?:\*\*[A-Z]+\d+\*\*|\[[A-Z]+\d+\])/
const BOX = /^\s*[-*]\s+\[[ xX]\]/

/** The lines of each `## ` section, without what is fenced. */
function sections(text: string): Map<string, string[]> {
  const out = new Map<string, string[]>()
  let current: string[] | undefined
  let fenced = ''
  for (const line of text.split('\n')) {
    const marker = FENCE.exec(line)?.[1]
    if (marker && (!fenced || marker === fenced)) {
      fenced = fenced ? '' : marker
      continue
    }
    if (fenced) continue
    const heading = /^##\s+(.*?)\s*$/.exec(line)
    if (heading) out.set(heading[1]!, (current = []))
    else current?.push(line)
  }
  return out
}

/** The paragraphs and list items of a section, each in one line and without its marks. */
function blocks(lines: string[] = []): { item: boolean; text: string }[] {
  const out: { item: boolean; text: string }[] = []
  let open = false
  for (const line of lines) {
    const item = ITEM.test(line)
    const text = line.trim().replace(ITEM, '').replace(/\*\*|`/g, '')
    if (text === '' || line.startsWith('#')) open = false
    else if (item || !open) {
      out.push({ item, text })
      open = true
    } else out.at(-1)!.text += ` ${text}`
  }
  return out
}

/** W1825: what the change's documents say it will do; null without a proposal. */
export function planOf(files: { name: string; text: string }[]): Plan | null {
  const proposal = files.find((f) => f.name === 'proposal.md')
  if (!proposal) return null
  const of = sections(proposal.text)
  const outcomes = blocks(of.get('Outcomes'))
  const items = outcomes.filter((b) => b.item)
  const out = blocks(of.get('Scope boundaries')).find((b) => b.text.includes('Out:'))?.text
  const specs = files.filter((f) => f === proposal || /^spec-.*\.md$/.test(f.name))
  return {
    will: (items.length > 0 ? items.slice(0, 2) : outcomes.slice(0, 1)).map((b) => b.text).join(' '),
    wont: out ? out.slice(out.indexOf('Out:') + 'Out:'.length).trim() : '',
    checks: specs.flatMap((f) => (sections(f.text).get('Verification criteria') ?? []).filter((l) => CRITERION.test(l))).length,
    parts: (of.get('Checklist') ?? []).filter((l) => BOX.test(l)).length
  }
}
