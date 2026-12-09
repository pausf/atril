export interface Assumed {
  question: string
  answer: string
}

const FENCE = /^\s*(```|~~~)/
const LINE = /^\s*- Q:(.*)$/
const ARROW = /→|->/

/** W850: the `- Q:` lines outside code fences whose answer holds `(assumed)`; a repeated question keeps its last answer. */
export function assumedOf(text: string): Assumed[] {
  const found = new Map<string, string>()
  let fenced = ''
  for (const line of text.split('\n')) {
    // Only the marker that opened a fence closes it.
    const marker = FENCE.exec(line)?.[1]
    if (marker && (!fenced || marker === fenced)) fenced = fenced ? '' : marker
    const m = fenced ? null : LINE.exec(line)
    const arrow = m && ARROW.exec(m[1]!)
    if (!m || !arrow) continue
    const right = m[1]!.slice(arrow.index + arrow[0].length)
    if (!right.includes('(assumed)')) continue
    const answer = right.replace(/^\s*A:/, '').replace(/\s*\(assumed\)/g, '').replace(/\s+/g, ' ').trim()
    found.set(m[1]!.slice(0, arrow.index).trim(), answer)
  }
  return [...found].map(([question, answer]) => ({ question, answer }))
}

/** W853: words for Claude, not the person, so Spanish whatever the window's language. */
export function correction(question: string, answer: string): string {
  const a = answer.trim()
  return `Sobre «${question}»: ${a}${/[.!?…]$/.test(a) ? '' : '.'} Actualiza el Decision log y lo que dependa de ello.` // i18n-ignore: words for Claude
}
