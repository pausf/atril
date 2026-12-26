import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { FlowBox } from '../../preload/api'
import { setLang } from '../lang'
import { run, type Runner } from '../run'
import { cleanTmp, git, tmp, workThatMergedMain } from '../test-helpers'
import { createReport, reportText } from './report'

afterEach(() => {
  cleanTmp()
  setLang('es')
})
vi.mock('./quiet', () => ({ quietly: (_p: string, _k: string, _r: unknown, compute: () => Promise<unknown>) => compute() }))

const PROPOSAL = `# add-x

## Outcomes

- The list shows holidays.
- Nothing else moves.

## Scope boundaries

**In:** \`src/a.ts\`. **Out:** the calendar export (no one asked);
regional holidays.

## Verification criteria

- **W1** When the list loads, it shall show holidays
  of Madrid.
  Proof: src/a.test.ts holidays show
  Proof: src/b.test.ts and stay
- **W2** (amended) The list shall be sorted.
  Proof: src/a.test.ts sorted

\`\`\`
- **W9** an example inside a fence
\`\`\`

## Checklist

- [x] first box
- [ ] second box
`
const SPEC = `# add-x — avisos

## Verification criteria

- **V7** A notice shall say so.
  Proof: src/v.test.ts notice
`
const box = (index: number, text: string, state: FlowBox['state'], commit?: string): FlowBox => (commit ? { index, text, state, commit } : { index, text, state })

describe('work report', () => {
  it('the report holds what was done, its evidence and what was left out', () => {
    const input = {
      change: 'add-x',
      docs: [
        { name: 'proposal.md', text: PROPOSAL },
        { name: 'spec-notices.md', text: SPEC }
      ],
      boxes: [box(0, 'first box', 'closed', 'abc1234'), box(1, 'second box', 'current'), box(2, 'ticked by hand', 'closed')],
      commits: [
        { sha: 'abc1234', subject: 'feat: one' },
        { sha: 'def5678', subject: 'fix: two' }
      ]
    }
    expect(reportText(input)).toBe(
      [
        '## Informe del trabajo: add-x',
        '',
        '### Qué se proponía',
        '',
        '- The list shows holidays.',
        '- Nothing else moves.',
        '',
        '**Criterios**',
        '',
        '- **W1** When the list loads, it shall show holidays of Madrid.',
        '  - Proof: src/a.test.ts holidays show',
        '  - Proof: src/b.test.ts and stay',
        '- **W2** (amended) The list shall be sorted.',
        '  - Proof: src/a.test.ts sorted',
        '- **V7** A notice shall say so.',
        '  - Proof: src/v.test.ts notice',
        '',
        '### Qué se hizo',
        '',
        '- first box — `abc1234`',
        '- ticked by hand',
        '',
        '### Qué falta',
        '',
        '- [ ] second box',
        '',
        '### Evidencia',
        '',
        '- Casillas cerradas: 2 de 3',
        '- Commits (2)',
        '  - `abc1234` feat: one',
        '  - `def5678` fix: two',
        '',
        '### Qué no se hizo',
        '',
        'the calendar export (no one asked);\nregional holidays.',
        ''
      ].join('\n')
    )

    setLang('en')
    const en = reportText({ ...input, commits: [] })
    expect(en).toContain('## Work report: add-x\n')
    expect(en).toContain('### What it set out to do\n')
    expect(en).toContain('### What was done\n\n- first box — `abc1234`\n- ticked by hand\n\n### Still open\n\n- [ ] second box\n')
    expect(en).toContain('**Criteria**\n')
    expect(en).toContain('### Evidence\n\n- Boxes closed: 2 of 3\n')
    expect(en).toContain('- No commits yet.\n')
    expect(en).toContain('### What was not built\n')
  })

  it('a change document without sections says so', () => {
    const none = reportText({ change: 'old', docs: [{ name: 'tasks.md', text: '- [x] a' }], boxes: [], commits: [] })
    expect(none).toBe(
      [
        '## Informe del trabajo: old',
        '',
        '### Qué se proponía',
        '',
        'El documento del cambio no lo dice.',
        '',
        '**Criterios**',
        '',
        'El documento del cambio no lo dice.',
        '',
        '### Qué se hizo',
        '',
        'El cambio aún no tiene casillas.',
        '',
        '### Qué falta',
        '',
        'El cambio aún no tiene casillas.',
        '',
        '### Evidencia',
        '',
        '- Casillas cerradas: 0 de 0',
        '- Aún no hay commits.',
        '',
        '### Qué no se hizo',
        '',
        'El documento del cambio no lo dice.',
        ''
      ].join('\n')
    )
    // A proposal with the headings but no criteria line and no Out marker.
    const bare = reportText({ change: 'b', docs: [{ name: 'proposal.md', text: '## Outcomes\n\n- one\n\n## Scope boundaries\n\n**In:** all.\n\n## Verification criteria\n\nnone yet\n' }], boxes: [], commits: [] })
    expect(bare).toContain('### Qué se proponía\n\n- one\n\n**Criterios**\n\nEl documento del cambio no lo dice.\n')
    expect(bare).toContain('### Qué no se hizo\n\nEl documento del cambio no lo dice.\n')

    // Specs in name order whatever order they come in; a `#` line ends a criterion; a fenced `## ` cuts no section.
    const spec = (id: string): string => `## Verification criteria\n\n- **${id}** text\n# note\nnot joined\n`
    const ordered = reportText({
      change: 'o',
      docs: [
        { name: 'proposal.md', text: '## Scope boundaries\n\n```\n## Not a section\n```\n**Out:** later.\n' },
        { name: 'spec-b.md', text: spec('B1') },
        { name: 'spec-a.md', text: spec('A1') }
      ],
      boxes: [],
      commits: []
    })
    expect(ordered).toContain('**Criterios**\n\n- **A1** text\n- **B1** text\n\n')
    expect(ordered).toContain('### Qué no se hizo\n\nlater.\n')
  })

  it('the report tells closed boxes from open ones', () => {
    const doc = [{ name: 'proposal.md', text: PROPOSAL }]
    const of = (boxes: FlowBox[]): string => reportText({ change: 'add-x', docs: doc, boxes, commits: [] })
    // Two of four: done lists the closed ones, still open the current and the open ones, in checklist order.
    const half = of([box(0, 'one', 'closed', 'abc1234'), box(1, 'two', 'current'), box(2, 'three', 'closed'), box(3, 'four', 'pending')])
    expect(half).toContain('### Qué se hizo\n\n- one — `abc1234`\n- three\n\n### Qué falta\n\n- [ ] two\n- [ ] four\n\n### Evidencia\n\n- Casillas cerradas: 2 de 4\n- Aún no hay commits.\n')
    // The outcomes are what it set out to do, never what was done.
    expect(half.indexOf('- The list shows holidays.')).toBeLessThan(half.indexOf('### Qué se hizo'))
    // None closed; all closed.
    expect(of([box(0, 'one', 'current'), box(1, 'two', 'pending')])).toContain('### Qué se hizo\n\nAún no hay ninguna casilla cerrada.\n\n### Qué falta\n\n- [ ] one\n- [ ] two\n')
    expect(of([box(0, 'one', 'closed')])).toContain('### Qué se hizo\n\n- one\n\n### Qué falta\n\nNada: todas las casillas están cerradas.\n')
    // No checklist: both say so, and Evidence counts 0 of 0 with no box under it.
    expect(of([])).toContain('### Qué se hizo\n\nEl cambio aún no tiene casillas.\n\n### Qué falta\n\nEl cambio aún no tiene casillas.\n\n### Evidencia\n\n- Casillas cerradas: 0 de 0\n- Aún no hay commits.\n')
    setLang('en')
    expect(of([box(0, 'one', 'current')])).toContain('### What was done\n\nNo box is closed yet.\n\n### Still open\n\n- [ ] one\n')
    expect(of([box(0, 'one', 'closed')])).toContain('### Still open\n\nNothing: every box is closed.\n')
    expect(of([])).toContain('### What was done\n\nThe change has no checklist yet.\n')
  })
})

function work(): { path: string; base: string; commit(msg: string): string } {
  const path = tmp()
  git(path, 'init', '-q')
  writeFileSync(join(path, 'a.txt'), 'base\n')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'base')
  const base = git(path, 'rev-parse', 'HEAD').trim()
  return {
    path,
    base,
    commit: (msg) => {
      git(path, 'add', '-A')
      git(path, 'commit', '-q', '-m', msg)
      return git(path, 'rev-parse', '--short=7', 'HEAD').trim()
    }
  }
}
const put = (path: string, file: string, text: string): void => {
  mkdirSync(join(path, file, '..'), { recursive: true })
  writeFileSync(join(path, file), text)
}

/** Records every command; only git is expected. */
function spy(): { run: Runner; cmds: string[] } {
  const cmds: string[] = []
  return { cmds, run: (cmd, args, opts) => (cmds.push(cmd), run(cmd, args, opts)) }
}

describe('copying the work report', () => {
  it('copying writes the clipboard and answers only whether it worked', async () => {
    const w = work()
    put(w.path, '.agents/changes/add-x/proposal.md', PROPOSAL.replace('- [x] first box', '- [ ] first box'))
    put(w.path, '.agents/changes/add-x/spec-notices.md', SPEC)
    w.commit('docs: add-x proposal')
    put(w.path, 'src/a.ts', 'x\n')
    put(w.path, '.agents/changes/add-x/proposal.md', PROPOSAL)
    const sha = w.commit('feat: first box')
    // An older change folder is not the one reported.
    put(w.path, '.agents/changes/zz-old/proposal.md', '## Outcomes\n\n- old\n')
    git(w.path, 'add', '-A')
    git(w.path, 'commit', '-q', '-m', 'chore: old change')
    const later = Date.now() / 1000 + 60
    const { utimesSync } = await import('node:fs')
    utimesSync(join(w.path, '.agents/changes/add-x/proposal.md'), later, later)
    const status = git(w.path, 'status', '--porcelain')

    const written: string[] = []
    const s = spy()
    const report = createReport({ find: async (id) => (id === 'w1' ? { path: w.path, baseCommit: w.base } : undefined), base: async () => w.base, run: s.run, write: (t) => void written.push(t) })
    expect(await report.copy('w1')).toEqual({ copied: true })
    expect(written).toHaveLength(1)
    const text = written[0]!
    expect(text.startsWith('## Informe del trabajo: add-x\n')).toBe(true)
    expect(text).not.toContain('- old')
    expect(text).toContain('- **V7** A notice shall say so.')
    expect(text).toContain(`### Qué se hizo\n\n- first box — \`${sha}\`\n\n### Qué falta\n\n- [ ] second box\n`)
    expect(text).toMatch(/- Commits \(3\)\n {2}- `[0-9a-f]{7}` docs: add-x proposal\n {2}- `[0-9a-f]{7}` feat: first box\n {2}- `[0-9a-f]{7}` chore: old change\n/)
    // Only git ran, and the work is as it was.
    expect(new Set(s.cmds)).toEqual(new Set(['git']))
    expect(git(w.path, 'status', '--porcelain')).toBe(status)

    // Commits brought in by merging the base branch are not the work's.
    const m = workThatMergedMain(2, 3)
    put(m.path, '.agents/changes/c/proposal.md', '## Outcomes\n\n- c\n')
    git(m.path, 'add', '-A')
    git(m.path, 'commit', '-q', '-m', 'docs: c')
    const merged: string[] = []
    await createReport({ find: async () => ({ path: m.path, baseCommit: m.base }), base: async () => m.base, run, write: (t) => void merged.push(t) }).copy('m')
    expect(merged[0]).toMatch(/- Commits \(2\)\n {2}- `[0-9a-f]{7}` own\n {2}- `[0-9a-f]{7}` docs: c\n/)
    expect(merged[0]).not.toContain('landed elsewhere')
  })

  it('a queued idea is never the reported change', async () => {
    const w = work()
    put(w.path, '.agents/changes/add-x/proposal.md', PROPOSAL)
    w.commit('docs: add-x')
    // Main's queued idea, newer than the work's own change.
    put(w.path, '.agents/changes/dark-checkout/proposal.md', '# dark-checkout\n\nTracker: none\nQueued: 2026-12-10\n\n## The ask, verbatim\n\n> x\n')
    const later = Date.now() / 1000 + 60
    const { utimesSync } = await import('node:fs')
    utimesSync(join(w.path, '.agents/changes/dark-checkout/proposal.md'), later, later)
    const written: string[] = []
    const copy = createReport({ find: async () => ({ path: w.path, baseCommit: w.base }), base: async () => w.base, run, write: (t) => void written.push(t) })
    expect(await copy.copy('w')).toEqual({ copied: true })
    expect(written[0]!.startsWith('## Informe del trabajo: add-x\n')).toBe(true)
    // With only the queued idea there is no change to report.
    const q = work()
    put(q.path, '.agents/changes/dark-checkout/proposal.md', '# dark-checkout\n\nQueued: 2026-12-10\n')
    expect(await createReport({ find: async () => ({ path: q.path, baseCommit: q.base }), base: async () => q.base, run, write: () => {} }).copy('q')).toEqual({ error: 'No he podido copiar el informe.', detail: 'no change in .agents/changes' })
  })

  it('a copy that cannot be made says why and leaves the clipboard alone', async () => {
    const written: string[] = []
    const write = (t: string): void => void written.push(t)
    const ERR = 'No he podido copiar el informe.'

    // No such work.
    expect(await createReport({ find: async () => undefined, base: async () => '', run, write }).copy('gone')).toEqual({ error: ERR, detail: 'no work gone' })

    // A work with no change folder.
    const w = work()
    const found = async () => ({ path: w.path, baseCommit: w.base })
    expect(await createReport({ find: found, base: async () => w.base, run, write }).copy('w')).toEqual({ error: ERR, detail: 'no change in .agents/changes' })

    // git log fails: its stderr is the detail.
    put(w.path, '.agents/changes/c/proposal.md', '## Outcomes\n\n- c\n')
    const gitFails: Runner = (cmd, args, opts) => (args.includes('log') && args.includes('--first-parent') ? Promise.resolve({ code: 128, stdout: '', stderr: 'fatal: bad revision\n' }) : run(cmd, args, opts))
    expect(await createReport({ find: found, base: async () => w.base, run: gitFails, write }).copy('w')).toEqual({ error: ERR, detail: 'fatal: bad revision' })

    // A throw while reading.
    expect(await createReport({ find: async () => Promise.reject(new Error('records damaged')), base: async () => w.base, run, write }).copy('w')).toEqual({ error: ERR, detail: 'records damaged' })
    expect(written).toEqual([])

    // A throw while writing.
    const refused = createReport({ find: found, base: async () => w.base, run, write: () => { throw new Error('pasteboard busy') } })
    expect(await refused.copy('w')).toEqual({ error: ERR, detail: 'pasteboard busy' })
  })
})
