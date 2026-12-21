export type FindingState = 'fixed' | 'stopped' | 'not-ours' | 'accepted'
export interface Finding {
  state: FindingState
  text: string
}

const FENCE = /^\s*(```|~~~)/
const OPEN = /^## Review findings\s*$/
const LINE = /^\s*- (fixed|stopped|not\s+ours|accepted):(.*)$/i

/** W1100: review-work's `## Review findings` lines; `[]` means «nothing found», `null` no readable section. */
export function findingsOf(text: string): Finding[] | null {
  const found: Finding[] = []
  let fenced = ''
  let inside = false
  let nothing = false
  for (const line of text.split('\n')) {
    const marker = FENCE.exec(line)?.[1]
    if (marker && (!fenced || marker === fenced)) {
      fenced = fenced ? '' : marker
      continue
    }
    if (fenced) continue
    if (line.startsWith('## ')) {
      inside = OPEN.test(line)
      continue
    }
    if (!inside) continue
    if (/^nothing found\.$/i.test(line.trim())) nothing = true
    const m = LINE.exec(line)
    const body = m?.[2]!.replace(/\s+/g, ' ').trim()
    if (!m || !body) continue
    const tag = m[1]!.toLowerCase()
    found.push({ state: tag === 'fixed' || tag === 'stopped' || tag === 'accepted' ? tag : 'not-ours', text: body })
  }
  // No section at all leaves both empty: null, as for a section that says nothing readable.
  return found.length > 0 || nothing ? found : null
}
