import { execFileSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { stripVTControlCharacters } from 'node:util'
import { afterEach, describe, expect, it } from 'vitest'
import { ALLOWLIST, changedTargets, FLOOR, hunks, mutable, parseAllowlist, summary, verdict } from './mutate.mjs'

const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))
const root = join(__dirname, '..')

const mutant = (status: string, mutatorName = 'ConditionalExpression', replacement = 'true', line = 3) => ({
  id: String(Math.random()),
  mutatorName,
  replacement,
  status,
  location: { start: { line, column: 1 }, end: { line, column: 9 } }
})

describe('mutation gate', () => {
  it('only the changed source lines are mutated', () => {
    // W1315: non-test .ts/.tsx under src that still exist; helpers only tests import are not.
    const all = ['src/main/a.ts', 'src/main/a.test.ts', 'src/renderer/B.tsx', 'src/x.d.ts', 'src/renderer/mockApi.ts', 'src/main/test-helpers.ts', 'src/preload/i18n-es.ts', 'src/main/jira/fake.ts', 'scripts/c.mjs', 'README.md', 'src/main/gone.ts', 'src/main/a.ts']
    expect(mutable(all, (p) => p !== 'src/main/gone.ts')).toEqual(['src/main/a.ts', 'src/renderer/B.tsx'])

    // Hunks: new-side ranges, a pure deletion adds none, touching ranges merge.
    const diff = ['+++ b/src/a.ts', '@@ -1 +1 @@', '@@ -3,0 +4,2 @@', '@@ -9,2 +8,0 @@', '@@ -12 +12,3 @@', '+++ /dev/null', '@@ -1 +0,0 @@'].join('\n')
    expect([...hunks(diff)]).toEqual([['src/a.ts', [[1, 1], [4, 5], [12, 14]]]])

    // A real branch: committed and uncommitted changes since main, an untracked file, a deletion and a test left out.
    const repo = mkdtempSync(join(tmpdir(), 'atril-mutate-'))
    dirs.push(repo)
    const git = (...args: string[]): string => execFileSync('git', args, { cwd: repo, encoding: 'utf8' })
    git('init', '-q', '-b', 'main')
    git('config', 'user.email', 'a@example.com')
    git('config', 'user.name', 'a')
    mkdirSync(join(repo, 'src/main'), { recursive: true })
    const five = (n: number): string => [1, 2, 3, 4, 5].map((i) => `export const x${i} = ${i === n ? 0 : i}`).join('\n') + '\n'
    for (const f of ['src/main/old.ts', 'src/main/gone.ts', 'src/main/same.ts']) writeFileSync(join(repo, f), five(0))
    git('add', '.')
    git('commit', '-qm', 'base')
    git('checkout', '-qb', 'feature')
    writeFileSync(join(repo, 'src/main/old.ts'), five(2))
    writeFileSync(join(repo, 'src/main/new.ts'), 'export const y = 1\n')
    writeFileSync(join(repo, 'src/main/new.test.ts'), 'export {}\n')
    rmSync(join(repo, 'src/main/gone.ts'))
    git('add', '.')
    git('commit', '-qm', 'feature')
    writeFileSync(join(repo, 'src/main/same.ts'), five(4))
    writeFileSync(join(repo, 'src/main/loose.ts'), 'export const z = 1\n')
    expect(changedTargets(repo).sort()).toEqual(['src/main/loose.ts', 'src/main/new.ts:1-1', 'src/main/old.ts:2-2', 'src/main/same.ts:4-4'])
    // A stacked branch names its base: only what came after it.
    git('tag', 'stack')
    writeFileSync(join(repo, 'src/main/old.ts'), five(5))
    git('commit', '-qam', 'on top')
    expect(changedTargets(repo, undefined, 'stack').sort()).toEqual(['src/main/loose.ts', 'src/main/old.ts:2-2', 'src/main/old.ts:5-5', 'src/main/same.ts:4-4'])
    expect(() => changedTargets(repo, undefined, 'nosuchref')).toThrow(/nosuchref/)
  })

  it('a file under the floor or with an unjustified survivor fails', () => {
    // W1316: score = (killed + timeout) / (killed + timeout + survived + no coverage); both conditions per file.
    const report = {
      files: {
        'src/a.ts': { mutants: [mutant('Killed'), mutant('Killed'), mutant('Timeout'), mutant('Survived', 'StringLiteral', '""'), mutant('CompileError'), mutant('Ignored')] },
        'src/b.ts': { mutants: [mutant('Killed'), mutant('NoCoverage', 'BlockStatement', '{}')] },
        'src/c.ts': { mutants: [mutant('Killed')] },
        'src/d.ts': { mutants: [] }
      }
    }
    const { entries } = parseAllowlist('- src/a.ts | StringLiteral | "" — the log text is not behaviour\n')
    const v = verdict(report, entries, 70)
    expect(v.files.map((f) => [f.file, f.score, f.mutants, f.survived, f.unjustified.length, f.ok])).toEqual([
      ['src/a.ts', 75, 4, 1, 0, true],
      ['src/b.ts', 50, 2, 1, 1, false],
      ['src/c.ts', 100, 1, 0, 0, true],
      ['src/d.ts', 100, 0, 0, 0, true]
    ])
    expect(v.ok).toBe(false)
    expect(verdict({ files: { 'src/a.ts': report.files['src/a.ts'] } }, entries, 70).ok).toBe(true)
    // Justified but under the floor still fails; above the floor with one unjustified survivor fails too.
    expect(verdict(report, entries, 80).files[0]!.ok).toBe(false)
    expect(verdict(report, [], 70).files[0]!.ok).toBe(false)
    // An entry for another file, mutator or replacement justifies nothing.
    for (const other of ['- src/b.ts | StringLiteral | "" — x', '- src/a.ts | BlockStatement | "" — x', '- src/a.ts | StringLiteral | "x" — x'])
      expect(verdict(report, parseAllowlist(other).entries, 70).files[0]!.unjustified).toHaveLength(1)
    // The message names the floor and the line to add.
    const text = summary(v, 70)
    expect(text).toContain('FAIL  50.0%  src/b.ts')
    expect(text).toContain('score under the floor of 70%')
    expect(text).toContain('- src/b.ts | BlockStatement | {} — <why>  (line 3)')
    expect(text).toContain('mutation gate: red')
    expect(summary(verdict({ files: { 'src/c.ts': report.files['src/c.ts'] } }, [], 70), 70)).toContain('mutation gate: green')
  })

  it('an allowlist line without a reason is refused', () => {
    // W1317
    const { entries, errors } = parseAllowlist(['# Survivors', '', '- src/a.ts | StringLiteral | "" — fine', '- src/a.ts | StringLiteral | "x" — ', '- src/a.ts StringLiteral', 'prose line'].join('\n'))
    expect(entries).toEqual([{ file: 'src/a.ts', mutator: 'StringLiteral', replacement: '""', why: 'fine' }])
    expect(errors).toHaveLength(2)
    // The committed allowlist parses clean and only names files that exist.
    const committed = parseAllowlist(readFileSync(join(root, ALLOWLIST), 'utf8'))
    expect(committed.errors).toEqual([])
    for (const e of committed.entries) expect(mutable([e.file]), e.file).toEqual([e.file])
  })

  it('the tests that stub HOME pass in threads, as Stryker runs them', () => {
    // W1319: Stryker's vitest runner uses worker threads, where os.homedir() never sees a test's own HOME.
    const out = execFileSync('pnpm', ['-s', 'vitest', 'run', '--pool', 'threads', 'src/main/qa.test.ts', 'src/main/repos.test.ts', 'src/main/paths.test.ts'], { cwd: root, encoding: 'utf8', env: { ...process.env, CI: '1' } })
    expect(stripVTControlCharacters(out)).toMatch(/Test Files {2}3 passed/)
  }, 120_000)

  it('the mutation gate stays out of pnpm test and is a written gate', () => {
    // W1318: slow, so never in `pnpm test`; its reports are ignored by git; CLAUDE.md names it.
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }
    expect(pkg.scripts['mutate']).toBe('node scripts/mutate.mjs')
    expect(pkg.scripts['test']).not.toMatch(/stryker|mutate/)
    const config = JSON.parse(readFileSync(join(root, 'stryker.config.json'), 'utf8')) as Record<string, { fileName?: string } | string>
    for (const key of ['incrementalFile', 'tempDirName']) expect(config[key]).toMatch(/^\.mutation\//)
    expect((config['jsonReporter'] as { fileName: string }).fileName).toBe('.mutation/mutation.json')
    expect(readFileSync(join(root, '.gitignore'), 'utf8').split('\n')).toContain('.mutation/')
    const brief = readFileSync(join(root, 'CLAUDE.md'), 'utf8')
    expect(brief).toContain('pnpm mutate')
    expect(brief).toContain(ALLOWLIST)
    expect(FLOOR).toBeGreaterThan(0)
  })
})
