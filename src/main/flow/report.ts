import type { FlowBox, WorkReview } from '../../preload/api'
import { t } from '../lang'
import type { Runner } from '../run'
import { boxRanges } from './boxes'
import { listedCriteria, sections } from './closes'
import { readDocs } from './document'
import { readReview } from './review'

export interface Commit {
  sha: string
  subject: string
}

export interface ReportInput {
  change: string
  docs: { name: string; text: string }[]
  boxes: FlowBox[]
  commits: Commit[]
}

export type ReportAnswer = { copied: true } | { error: string; detail?: string }

const body = (lines: string[] | undefined): string => (lines ?? []).join('\n').trim()

export function reportText({ change, docs, boxes, commits }: ReportInput): string {
  const silent = t('The change document does not say.')
  const proposal = sections(docs.find((d) => d.name === 'proposal.md')?.text ?? '')
  const listed = listedCriteria(docs)
  const scope = body(proposal.get('Scope boundaries'))
  const out = scope.indexOf('**Out:**')
  const done = boxes.filter((b) => b.state === 'closed')
  const open = boxes.filter((b) => b.state !== 'closed')
  const none = t('The change has no checklist yet.')
  return [
    `## ${t('Work report: {change}', { change })}`,
    '',
    `### ${t('What it set out to do')}`,
    '',
    body(proposal.get('Outcomes')) || silent,
    '',
    `**${t('Criteria')}**`,
    '',
    ...(listed.length ? listed : [silent]),
    '',
    `### ${t('What was done')}`,
    '',
    ...(!boxes.length ? [none] : done.length ? done.map((b) => `- ${b.text}${b.commit ? ` — \`${b.commit}\`` : ''}`) : [t('No box is closed yet.')]),
    '',
    `### ${t('Still open')}`,
    '',
    ...(!boxes.length ? [none] : open.length ? open.map((b) => `- [ ] ${b.text}`) : [t('Nothing: every box is closed.')]),
    '',
    `### ${t('Evidence')}`,
    '',
    `- ${t('Boxes closed: {closed} of {total}', { closed: done.length, total: boxes.length })}`,
    commits.length ? `- ${t('Commits ({n})', { n: commits.length })}` : `- ${t('No commits yet.')}`,
    ...commits.map((c) => `  - \`${c.sha}\` ${c.subject}`),
    '',
    `### ${t('What was not built')}`,
    '',
    (out < 0 ? '' : scope.slice(out + '**Out:**'.length).trim()) || silent,
    ''
  ].join('\n')
}

/** W1041: main builds the report and writes it; the window only learns whether it worked. */
export function createReport(o: {
  find: (id: string) => Promise<{ path: string; baseCommit: string; baseRef?: string } | undefined>
  base: (ws: { path: string; baseCommit: string; baseRef?: string }) => Promise<string>
  run: Runner
  write: (text: string) => void
}): { copy(id: string): Promise<ReportAnswer>; review(id: string): Promise<WorkReview | null> } {
  const fail = (detail: string): ReportAnswer => ({ error: t('I could not copy the report.'), detail })
  return {
    /** W1443: nothing to review and nothing readable look the same: no card. */
    review: async (id) => {
      try {
        const ws = await o.find(id)
        return ws ? await readReview(ws.path, await o.base(ws), o.run) : null
      } catch {
        return null
      }
    },
    copy: async (id) => {
      try {
        const ws = await o.find(id)
        if (!ws) return fail(`no work ${id}`)
        const docs = await readDocs(ws.path)
        if (!docs) return fail('no change in .agents/changes')
        const base = await o.base(ws)
        const [boxes, log] = await Promise.all([
          boxRanges(ws.path, base, docs.change, o.run),
          o.run('git', ['-C', ws.path, 'log', '--first-parent', '--no-merges', '--reverse', '--format=%H%x1f%s', `${base}..HEAD`])
        ])
        if (log.code !== 0) return fail(log.stderr.trim())
        const commits = log.stdout
          .split('\n')
          .filter(Boolean)
          .map((l) => {
            const [sha = '', subject = ''] = l.split('\x1f')
            return { sha: sha.slice(0, 7), subject }
          })
        o.write(reportText({ change: docs.change, docs: docs.files, boxes: boxes.boxes, commits }))
        return { copied: true }
      } catch (e) {
        return fail(e instanceof Error ? e.message : String(e))
      }
    }
  }
}
