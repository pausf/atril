import type { ReviewCriterion, WorkReview } from '../../preload/api'
import type { Runner } from '../run'
import { listBoxes } from './checklist'
import { criterionText, splitCloses } from './closes'
import { readDocs } from './document'
import { isQueued } from './stage'

interface Doc {
  name: string
  text: string
}

const CHANGE_FILE = /^\.agents\/changes\/([^/]+)\/(proposal|spec-[a-z0-9-]+)\.md$/

const hasBoxes = (text: string): boolean => listBoxes(text, true).length > 0

/** Each `- **ID**` of a document's `## Verification criteria`, outside fences, with its `Proof:` lines. */
function criteriaOf({ text }: Doc): ReviewCriterion[] {
  const out: ReviewCriterion[] = []
  let fenced = false
  let inside = false
  let open: ReviewCriterion | undefined
  for (const line of text.split('\n')) {
    if (/^\s*```/.test(line)) fenced = !fenced
    if (fenced) continue
    if (/^## /.test(line)) inside = /^## Verification criteria\s*$/.test(line)
    const id = inside && /^- \*\*([A-Z]+\d+)\*\*/.exec(line)?.[1]
    if (id) out.push((open = { id, text: criterionText(text, id) ?? '', tests: [] }))
    else if (line.trim() === '' || line.startsWith('#')) open = undefined
    else if (open && line.trim().startsWith('Proof:')) open.tests.push(line.trim().slice('Proof:'.length).trim())
  }
  return out
}

/** W1442: the change a commit of this branch landed: its documents as they were right before that commit deleted them. */
async function landedDocs(path: string, base: string, run: Runner): Promise<{ change: string; files: Doc[] } | null> {
  const git = (...args: string[]) => run('git', ['-C', path, ...args])
  // --first-parent --no-merges: a merge of the base brings changes that others landed. --no-renames: a landing that also adds files must not read as a move.
  const log = await git('log', '--first-parent', '--no-merges', '--no-renames', '--diff-filter=D', '--name-only', '--format=%x00%H', `${base}..HEAD`, '--', '.agents/changes')
  if (log.code !== 0) return null
  for (const entry of log.stdout.split('\0').slice(1)) {
    const [sha = '', ...paths] = entry.split('\n').filter(Boolean)
    for (const change of new Set(paths.filter((p) => p.endsWith('/proposal.md')).map((p) => CHANGE_FILE.exec(p)?.[1]))) {
      if (!change) continue
      const show = async (name: string): Promise<Doc> => ({ name, text: (await git('show', `${sha}^:.agents/changes/${change}/${name}`)).stdout })
      const proposal = await show('proposal.md')
      if (isQueued(proposal.text) || !hasBoxes(proposal.text)) continue
      const specs = paths.filter((p) => CHANGE_FILE.exec(p)?.[1] === change && !p.endsWith('/proposal.md')).map((p) => p.split('/').pop()!)
      return { change, files: [proposal, ...(await Promise.all(specs.sort().map(show)))] }
    }
  }
  return null
}

/** W1441: what the work promised, part by part, with what proved each one; null when it has no change with a checklist. */
export async function readReview(path: string, base: string, run: Runner): Promise<WorkReview | null> {
  const current = await readDocs(path)
  const docs = current ?? (await landedDocs(path, base, run))
  const doc = docs?.files.find((f) => f.name === 'proposal.md')?.text
  if (!docs || !doc || !hasBoxes(doc)) return null
  const [head, status] = await Promise.all([run('git', ['-C', path, 'rev-parse', 'HEAD']), run('git', ['-C', path, 'status', '--porcelain'])])
  if (head.code !== 0 || status.code !== 0) return null
  const criteria = docs.files.flatMap(criteriaOf)
  const named = new Set<string>()
  const points = listBoxes(doc, true).map((box) => {
    const { text, ids } = splitCloses(box.text)
    ids.forEach((id) => named.add(id))
    return { text, closed: box.closed, ...(box.proof && { proof: box.proof }), criteria: ids.flatMap((id) => criteria.find((c) => c.id === id) ?? []) }
  })
  return {
    change: docs.change,
    landed: !current,
    head: head.stdout.trim(),
    dirty: status.stdout.split('\n').filter(Boolean).length,
    points,
    loose: criteria.filter((c) => !named.has(c.id)),
    doc
  }
}
