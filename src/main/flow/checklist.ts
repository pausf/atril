import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { BoxProof, Checklist } from '../../preload/api'

const BOX = /^\s*[-*]\s+\[( |x|X)\]\s*(.*)$/

export interface BoxItem {
  text: string
  closed: boolean
  proof?: BoxProof
}

const MUTATION = ' · Mutation: '

/** F52: `Evidence: … · Mutation: …`, as the document writes it. */
function proofOf(raw: string): BoxProof | undefined {
  const parts = raw.trim().replace(/\s+/g, ' ').split(MUTATION)
  const mutation = parts.length > 1 ? parts.pop() : undefined
  const evidence = parts.join(MUTATION)
  return evidence ? { evidence, ...(mutation && { mutation }) } : undefined
}

// Libretto's own rule (find-work, Source 1): fences toggle on any ``` line, and in
// proposal.md only the section opened by `## Checklist` counts.
export function listBoxes(text: string, isProposal: boolean): BoxItem[] {
  let fenced = false
  let listed = false
  const items: BoxItem[] = []
  // The indented lines right below each closed box.
  const below = new Map<BoxItem, string[]>()
  let open: string[] | undefined
  for (const line of text.split('\n')) {
    const own = open
    open = undefined
    if (/^\s*```/.test(line)) {
      fenced = !fenced
      continue
    }
    if (fenced) continue
    if (isProposal && /^##\s/.test(line)) {
      listed = /^##\s+Checklist\s*$/.test(line)
      continue
    }
    if (isProposal && !listed) continue
    const m = BOX.exec(line)
    if (m) {
      const item: BoxItem = { text: m[2]!.trim(), closed: m[1] !== ' ' }
      items.push(item)
      if (item.closed) below.set(item, (open = []))
    } else if (own && /^\s+\S/.test(line)) {
      own.push(line)
      open = own
    }
  }
  for (const [item, lines] of below) {
    const proof = proofOf(/^\s+Evidence:([^]*)/m.exec(lines.join('\n'))?.[1] ?? '')
    if (proof) item.proof = proof
  }
  return items
}

export function parseBoxes(text: string, isProposal: boolean): Omit<Checklist, 'file'> {
  const items = listBoxes(text, isProposal)
  const closed = items.filter((i) => i.closed).length
  const firstOpen = items.find((i) => !i.closed)?.text
  return firstOpen === undefined ? { total: items.length, closed } : { total: items.length, closed, firstOpen }
}

/** The file whose boxes count, with its text: proposal.md, else tasks.md, else plan.md. */
export const CHECKLIST_FILES = ['proposal.md', 'tasks.md', 'plan.md'] as const

export async function checklistSource(changeDir: string): Promise<{ file: string; text: string } | null> {
  for (const file of CHECKLIST_FILES) {
    let text: string
    try {
      text = await readFile(join(changeDir, file), 'utf8')
    } catch {
      continue
    }
    if (parseBoxes(text, file === 'proposal.md').total > 0) return { file, text }
    // A proposal without boxes falls through to the older names; tasks.md ends the search.
    if (file !== 'proposal.md') return null
  }
  return null
}

export async function readChecklist(changeDir: string): Promise<Checklist | null> {
  const source = await checklistSource(changeDir)
  return source ? { file: source.file, ...parseBoxes(source.text, source.file === 'proposal.md') } : null
}
