import { mkdirSync, utimesSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { run, type Runner } from '../run'
import { cleanTmp, git, tmp } from '../test-helpers'
import { changeFolders, stageOf } from './stage'
import { readDocs } from './document'

afterEach(cleanTmp)

function repo(): { path: string; base: string } {
  const path = tmp()
  git(path, 'init', '-q')
  writeFileSync(join(path, 'a.txt'), 'x')
  git(path, 'add', '.')
  git(path, 'commit', '-q', '-m', 'init')
  return { path, base: git(path, 'rev-parse', 'HEAD').trim() }
}
let made = 0
/** The folders of one test may be made in the same tick of the disk's clock, so each gets a time of its own, later than the last. */
function change(path: string, name: string, files: Record<string, string>, mtime?: number): void {
  const dir = join(path, '.agents', 'changes', name)
  mkdirSync(dir, { recursive: true })
  for (const [f, c] of Object.entries(files)) writeFileSync(join(dir, f), c)
  if (mtime) for (const f of Object.keys(files)) utimesSync(join(dir, f), mtime, mtime)
  made = Math.max(made + 0.01, Date.now() / 1000)
  utimesSync(dir, made, made)
}

describe('stageOf', () => {
  it('proposal without criteria is entrada', async () => {
    const { path, base } = repo()
    change(path, 'c', { 'proposal.md': '# C\n\n## Vocabulary\n' })
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'intake', change: 'c' })
  })

  it('criteria without approach is spec', async () => {
    const { path, base } = repo()
    change(path, 'c', { 'proposal.md': '# C\n\n## Verification criteria\n- X\n' })
    expect((await stageOf(path, base, run, false)).stage).toBe('spec')
  })

  it('only the heading of the criteria counts, however it is spaced', async () => {
    const { path, base } = repo()
    for (const [heading, stage] of [['##  Verification criteria', 'spec'], ['### Verification criteria', 'intake']] as const) {
      change(path, 'c', { 'proposal.md': `# C\n\n${heading}\n- X\n` })
      expect((await stageOf(path, base, run, false)).stage).toBe(stage)
    }
  })

  it('a count that git could not give is not taken for commits', async () => {
    const { path, base } = repo()
    mkdirSync(join(path, '.agents'))
    expect(await stageOf(path, base, async () => ({ code: 128, stdout: '3', stderr: 'bad revision' }), false)).toEqual({ stage: 'intake', others: [] })
  })

  it('approach without boxes is plan', async () => {
    const { path, base } = repo()
    change(path, 'c', { 'proposal.md': '## Verification criteria\n- X\n\n## Approach\nDo it\n\n## Checklist\n' })
    expect((await stageOf(path, base, run, false)).stage).toBe('plan')
  })

  it('open boxes is construir with counts', async () => {
    const { path, base } = repo()
    change(path, 'c', {
      'proposal.md': '## Verification criteria\n- X\n\n## Approach\nDo it\n\n## Checklist\n- [x] a\n- [ ] b\n- [ ] c\n'
    })
    expect(await stageOf(path, base, run, false)).toEqual({
      stage: 'build',
      change: 'c',
      others: [],
      checklist: { file: 'proposal.md', total: 3, closed: 1, firstOpen: 'b' }
    })
  })

  it('all boxes closed is finished not landed', async () => {
    const { path, base } = repo()
    change(path, 'c', { 'proposal.md': '## Approach\n\n## Checklist\n- [x] a\n- [X] b\n' })
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'done', checklist: { total: 2, closed: 2 } })
  })

  it('no folder with commits ahead is landed', async () => {
    const { path, base } = repo()
    mkdirSync(join(path, '.agents', 'changes'), { recursive: true })
    writeFileSync(join(path, 'b.txt'), 'y')
    git(path, 'add', '.')
    git(path, 'commit', '-q', '-m', 'work')
    expect(await stageOf(path, base, run, false)).toEqual({ stage: 'landed', others: [] })
  })

  it('no changes folder is sin libretto', async () => {
    const { path, base } = repo()
    expect(await stageOf(path, base, run, false)).toEqual({ stage: 'no-libretto', others: [] })
  })

  it('fresh workspace with agents dir is entrada', async () => {
    const { path, base } = repo()
    mkdirSync(join(path, '.agents'))
    expect(await stageOf(path, base, run, false)).toEqual({ stage: 'intake', others: [] })
  })

  it('a stacked work leaves out the folders it started with', async () => {
    const { path } = repo()
    change(path, 'below', { 'proposal.md': '## Checklist\n- [x] a\n' })
    git(path, 'add', '.')
    git(path, 'commit', '-q', '-m', 'below')
    const base = git(path, 'rev-parse', 'HEAD').trim()
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'done', change: 'below' })

    change(path, 'mine', { 'proposal.md': '# mine\n' })
    const asked: string[] = []
    const spy = (fail: boolean): Runner => async (cmd, args, opts) => {
      if (!args.includes('ls-tree')) return run(cmd, args, opts)
      asked.push(args.at(-1)!)
      return fail ? { code: 128, stdout: '', stderr: 'bad object' } : run(cmd, args, opts)
    }
    git(path, 'commit', '-q', '--allow-empty', '-m', 'work')
    // Which folders are its own is not known: none is, and with commits it is not taken for finished.
    expect(await stageOf(path, base, spy(true), true)).toEqual({ stage: 'intake', others: [] })
    // A git that failed is asked again; its answer is then kept.
    for (let i = 0; i < 2; i++) expect(await stageOf(path, base, spy(false), true)).toEqual({ stage: 'intake', change: 'mine', others: [] })
    expect(asked).toHaveLength(2)
  })

  it('several changes shows the latest and lists the rest', async () => {
    const { path, base } = repo()
    change(path, 'old', { 'proposal.md': '## Checklist\n- [ ] a\n' }, 1_700_000_000)
    change(path, 'mid', { 'proposal.md': '## Checklist\n- [ ] a\n' }, 1_700_000_100)
    change(path, 'new', { 'proposal.md': '# n\n' }, 1_700_000_200)
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'intake', change: 'new', others: ['mid', 'old'] })
  })

  it('old layout without proposal takes its stage from the checklist', async () => {
    const { path, base } = repo()
    change(path, 'c', { 'tasks.md': '- [x] a\n- [ ] b\n' })
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'build', checklist: { file: 'tasks.md' } })
  })
  it("a queued idea is not the work's change", async () => {
    const { path, base } = repo()
    change(path, 'dark-checkout', { 'proposal.md': '# dark-checkout\n\nTracker: none\nQueued: 2026-12-10\n\n## The ask, verbatim\n\n> x\n' }, 1_700_000_300)
    expect(await stageOf(path, base, run, false)).toEqual({ stage: 'intake', others: [] })
    expect(await readDocs(path)).toBeNull()
    change(path, 'mine', { 'proposal.md': '# mine\n\n## Checklist\n- [ ] a\n' }, 1_700_000_100)
    expect(await stageOf(path, base, run, false)).toMatchObject({ stage: 'build', change: 'mine', others: [] })
    expect((await readDocs(path))?.change).toBe('mine')
  })

  it('change folders leave queued ideas out unless asked', async () => {
    const { path } = repo()
    // Each folder's own mtime is its creation, so the last made is the newest.
    const dir = join(path, '.agents', 'changes')
    change(path, 'queued', { 'proposal.md': '# q\n\nQueued:\t2026-12-10 \n\n## Reading\n' }, 1_700_000_400)
    change(path, 'headless', { 'proposal.md': 'Queued: 2026-12-11\n' }, 1_700_000_300)
    change(path, 'late', { 'proposal.md': '# l\n\n## Reading\n\nQueued: 2026-12-12\n' }, 1_700_000_200)
    change(path, 'nodoc', { 'tasks.md': '- [ ] a\n' }, 1_700_000_100)
    change(path, 'odd', { 'proposal.md': '# o\n\nQueued: soon\n' }, 1_700_000_000)
    expect(await changeFolders(dir)).toEqual(['odd', 'nodoc', 'late'])
    expect(await changeFolders(dir, { queued: true })).toEqual(['odd', 'nodoc', 'late', 'headless', 'queued'])
  })
})
