import { mkdirSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { run, type Runner } from '../run'
import { cleanTmp, git, tmp } from '../test-helpers'
import { createReport } from './report'
import { readReview } from './review'

afterEach(cleanTmp)

const PROPOSAL = `# add-x

## Decision log

- Q: where? → A: the list (assumed)
- [ ] a box that is not in the checklist

## Verification criteria

- **W1** When the list loads, it shall show holidays
  of Madrid.
  Proof: src/a.test.ts holidays show
  Proof: src/b.test.ts and stay
- **W2** The list shall be sorted.
  Proof: src/a.test.ts sorted
- **W3** Nobody closes this one.

## Checklist

- [x] the list shows holidays · Closes: W2, W1, V7, Z9
  Evidence: a.test.ts red then green · Mutation: 90% (9/10)
- [x] it is sorted
- [ ] the last part · Closes: W2
`
const SPEC = '# add-x\n\n## Verification criteria\n\n- **V7** A notice shall say so.\n  Proof: src/v.test.ts it says so\n- **V8** Loose too.\n'

function work() {
  const path = tmp()
  git(path, 'init', '-q')
  const put = (file: string, text: string): void => {
    mkdirSync(join(path, file, '..'), { recursive: true })
    writeFileSync(join(path, file), text)
  }
  const commit = (msg: string): string => {
    git(path, 'add', '-A')
    git(path, 'commit', '-q', '--allow-empty', '-m', msg)
    return git(path, 'rev-parse', 'HEAD').trim()
  }
  put('a.txt', 'base\n')
  const base = commit('init')
  return { path, base, put, commit, drop: (dir: string) => rmSync(join(path, dir), { recursive: true }) }
}
const DIR = '.agents/changes/add-x'

describe('what a work promised and proved', () => {
  it('a change in progress gives its parts with their proof', async () => {
    const w = work()
    expect(await readReview(w.path, w.base, run)).toBeNull()
    w.put(`${DIR}/proposal.md`, '# add-x\n\n## Verification criteria\n\n- **W1** x shall y.\n- [ ] a stray box\n')
    // No checklist yet: nothing to review.
    expect(await readReview(w.path, w.base, run)).toBeNull()
    // A folder with only a spec, whatever it holds, is no change to review.
    w.drop(DIR)
    w.put(`${DIR}/spec-avisos.md`, '## Checklist\n\n- [x] not here\n')
    expect(await readReview(w.path, w.base, run)).toBeNull()
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.put(`${DIR}/spec-avisos.md`, SPEC)
    const head = w.commit('feat: x')
    w.put('b.txt', 'new')
    w.put('a.txt', 'changed')
    expect(await readReview(w.path, w.base, run)).toEqual({
      change: 'add-x',
      landed: false,
      head,
      dirty: 2,
      points: [
        {
          text: 'the list shows holidays',
          closed: true,
          proof: { evidence: 'a.test.ts red then green', mutation: '90% (9/10)' },
          // In the order the box names them; Z9 is in no document.
          criteria: [
            { id: 'W2', text: 'The list shall be sorted.', tests: ['src/a.test.ts sorted'] },
            { id: 'W1', text: 'When the list loads, it shall show holidays of Madrid.', tests: ['src/a.test.ts holidays show', 'src/b.test.ts and stay'] },
            { id: 'V7', text: 'A notice shall say so.', tests: ['src/v.test.ts it says so'] }
          ]
        },
        { text: 'it is sorted', closed: true, criteria: [] },
        { text: 'the last part', closed: false, criteria: [{ id: 'W2', text: 'The list shall be sorted.', tests: ['src/a.test.ts sorted'] }] }
      ],
      loose: [
        { id: 'W3', text: 'Nobody closes this one.', tests: [] },
        { id: 'V8', text: 'Loose too.', tests: [] }
      ],
      doc: PROPOSAL
    })
  })

  it('a landed change is read back from git', async () => {
    const w = work()
    w.put('.agents/changes/before/proposal.md', PROPOSAL)
    w.commit('old change')
    w.drop('.agents/changes/before')
    const base = w.commit('landed before this work began')
    expect(await readReview(w.path, base, run)).toBeNull()

    w.put('.agents/changes/idea/proposal.md', `# idea\n\nQueued: 2026-12-18\n\n${PROPOSAL}`)
    w.put('.agents/changes/early/proposal.md', PROPOSAL.replace('the list shows holidays', 'an earlier change'))
    w.put(`${DIR}/proposal.md`, 'draft')
    w.put(`${DIR}/spec-avisos.md`, SPEC)
    w.commit('feat: x')
    w.drop('.agents/changes/early')
    w.commit('docs: land early')
    w.put('.agents/changes/aaa/spec-other.md', '## Checklist\n\n- [x] not a proposal\n')
    w.commit('chore: a loose spec of another change')
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.commit('feat: the rest')
    w.drop(DIR)
    w.drop('.agents/changes/aaa')
    w.put('.agents/specs/x/spec.md', 'consolidated')
    w.commit('docs: land add-x')
    // A queued idea taken out of the queue later is no landing.
    w.drop('.agents/changes/idea')
    const head = w.commit('docs: drop the idea')
    const r = await readReview(w.path, base, run)
    expect(r).toMatchObject({ change: 'add-x', landed: true, head, dirty: 0, doc: PROPOSAL })
    expect(r!.points.map((p) => [p.text, p.closed, p.proof?.evidence, p.criteria.map((c) => c.id)])).toEqual([
      ['the list shows holidays', true, 'a.test.ts red then green', ['W2', 'W1', 'V7']],
      ['it is sorted', true, undefined, []],
      ['the last part', false, undefined, ['W2']]
    ])
    expect(r!.loose.map((c) => c.id)).toEqual(['W3', 'V8'])
  })

  it('a change that came in with a merge of the base is not this work', async () => {
    const w = work()
    git(w.path, 'switch', '-q', '-c', 'feat')
    w.put('mine.txt', 'x')
    w.commit('feat: mine')
    git(w.path, 'switch', '-q', '-')
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.commit('feat: theirs')
    w.drop(DIR)
    w.commit('docs: land theirs')
    git(w.path, 'switch', '-q', 'feat')
    git(w.path, 'merge', '-q', '--no-edit', '-')
    expect(await readReview(w.path, w.base, run)).toBeNull()
  })

  it('a newer change still being written hides the landed one, a queued idea does not', async () => {
    const w = work()
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.commit('feat: x')
    w.drop(DIR)
    w.put('.agents/changes/idea/proposal.md', '# idea\n\nQueued: 2026-12-18\n')
    w.commit('docs: land')
    expect(await readReview(w.path, w.base, run)).toMatchObject({ change: 'add-x', landed: true })
    w.put('.agents/changes/next/proposal.md', '# next\n')
    expect(await readReview(w.path, w.base, run)).toBeNull()
  })

  it('a renamed folder is the change in progress, not a landed one', async () => {
    const w = work()
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.commit('feat: x')
    renameSync(join(w.path, DIR), join(w.path, '.agents/changes/add-y'))
    w.commit('rename')
    expect(await readReview(w.path, w.base, run)).toMatchObject({ change: 'add-y', landed: false })
  })

  it('an unknown work or a failed read has no review', async () => {
    const w = work()
    w.put(`${DIR}/proposal.md`, PROPOSAL)
    w.put(`${DIR}/spec-avisos.md`, SPEC)
    w.commit('feat: x')
    const of = (o: Partial<Parameters<typeof createReport>[0]>) => createReport({ find: async (id) => (id === 'w1' ? { path: w.path, baseCommit: w.base } : undefined), base: async () => w.base, run, write: () => undefined, ...o })
    expect(await of({}).review('w1')).toMatchObject({ change: 'add-x' })
    expect(await of({}).review('nope')).toBeNull()
    expect(await of({ find: async () => Promise.reject(new Error('damaged')) }).review('w1')).toBeNull()
    const failing = (what: string): Runner => async (cmd, args, o) => (args.includes(what) ? { code: 128, stdout: '', stderr: 'bad' } : run(cmd, args, o))
    expect(await of({ run: failing('rev-parse') }).review('w1')).toBeNull()
    expect(await of({ run: failing('status') }).review('w1')).toBeNull()
    w.drop(DIR)
    w.commit('docs: land')
    expect(await of({}).review('w1')).toMatchObject({ landed: true })
    expect(await of({ run: failing('log') }).review('w1')).toBeNull()
    expect(await of({ run: async (c, a, o) => (a.some((x) => /\^:.*spec-/.test(x)) ? { code: 128, stdout: '', stderr: '' } : run(c, a, o)) }).review('w1')).toBeNull()
  })
})
