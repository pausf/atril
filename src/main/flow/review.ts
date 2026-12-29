import type { ReviewCriterion, WorkReview } from '../../preload/api'
import { reading, type Runner } from '../run'
import { listBoxes } from './checklist'
import { criterionText, listedCriteria, splitCloses } from './closes'
import { readDocs } from './document'
import { isQueued } from './stage'

interface Doc {
  name: string
  text: string
}
/** Its output, or a throw: half a change is worse than none, its criteria would go missing in silence. */
type Git = (...args: string[]) => Promise<string>

const PROPOSAL = /^\.agents\/changes\/([^/]+)\/proposal\.md$/

const hasBoxes = (text: string): boolean => listBoxes(text, true).length > 0

function criteriaOf(doc: Doc): ReviewCriterion[] {
  const out: ReviewCriterion[] = []
  // A criterion's line, then one `  - Proof: …` line per test.
  for (const line of listedCriteria([doc])) {
    const id = /^- \*\*(\w+)/.exec(line)?.[1]
    if (id) out.push({ id, text: criterionText(doc.text, id)!, tests: [] })
    else out.at(-1)!.tests.push(line.replace('  - Proof:', '').trim())
  }
  return out
}

/** W1442: the change a commit of this branch landed: its documents as they were right before that commit deleted them. */
async function landedDocs(base: string, git: Git): Promise<{ change: string; files: Doc[] } | null> {
  // --first-parent --no-merges: a merge of the base brings changes that others landed. --no-renames: a landing that also adds files must not read as a move.
  const log = await git('log', '--first-parent', '--no-merges', '--no-renames', '--diff-filter=D', '--name-only', '--format=%x00%H', `${base}..HEAD`, '--', '.agents/changes')
  for (const entry of log.split('\0')) {
    const [sha, ...paths] = entry.split('\n')
    for (const path of paths) {
      const change = PROPOSAL.exec(path)?.[1]
      if (!change) continue
      const show = async (p: string): Promise<Doc> => ({ name: p, text: await git('show', `${sha}^:${p}`) })
      const proposal = { ...(await show(path)), name: 'proposal.md' }
      if (isQueued(proposal.text) || !hasBoxes(proposal.text)) continue
      const specs = paths.filter((p) => p.startsWith(`.agents/changes/${change}/spec-`))
      return { change, files: [proposal, ...(await Promise.all(specs.map(show)))] }
    }
  }
  return null
}

/** W1441: what the work promised, part by part, with what proved each one; null when it has no change with a checklist. */
export async function readReview(path: string, base: string, run: Runner): Promise<WorkReview | null> {
  const read = reading(run)
  const git: Git = async (...args) => {
    const r = await read('git', ['-C', path, ...args])
    if (r.code !== 0) throw new Error(r.stderr)
    return r.stdout
  }
  const current = await readDocs(path)
  const docs = current ?? (await landedDocs(base, git))
  const doc = docs?.files.find((f) => f.name === 'proposal.md')?.text
  if (!docs || !doc || !hasBoxes(doc)) return null
  // --no-optional-locks: a plain status holds index.lock for a moment and would fail the agent's own `git add`.
  const [head, status] = await Promise.all([git('rev-parse', 'HEAD'), git('--no-optional-locks', 'status', '--porcelain')])
  const criteria = docs.files.flatMap(criteriaOf)
  const boxes = listBoxes(doc, true).map((box) => ({ box, ...splitCloses(box.text) }))
  const named = new Set(boxes.flatMap((b) => b.ids))
  return {
    change: docs.change,
    landed: !current,
    head: head.trim(),
    dirty: status.split('\n').filter(Boolean).length,
    points: boxes.map(({ box, text, ids }) => ({
      text,
      closed: box.closed,
      ...(box.proof && { proof: box.proof }),
      criteria: ids.flatMap((id) => criteria.find((c) => c.id === id) ?? [])
    })),
    loose: criteria.filter((c) => !named.has(c.id)),
    doc
  }
}
