import { chmodSync, mkdirSync, symlinkSync, writeFileSync, appendFileSync, readFileSync, readdirSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { run as realRun, type Runner } from '../run'
import { cleanTmp, git, tmp } from '../test-helpers'
import { createRedGreen, isTestFile, newTestFiles } from './redgreen'

let n = 0
const at = (min: number): string => `2026-12-16T10:${String(min).padStart(2, '0')}:00.000Z`
const call = (command: string, id: string, ts?: string, name = 'Bash'): string =>
  JSON.stringify({ type: 'assistant', ...(ts && { timestamp: ts }), message: { role: 'assistant', content: [{ type: 'tool_use', id, name, input: { command } }] } }) + '\n'
const result = (id: string, content: unknown, error: boolean, ts?: string): string =>
  JSON.stringify({ type: 'user', ...(ts && { timestamp: ts }), message: { role: 'user', content: [{ type: 'tool_result', tool_use_id: id, content, ...(error && { is_error: true }) }] } }) + '\n'
/** One Bash call and its result. */
const ran = (command: string, text: unknown, error = false, ts?: string): string => {
  const id = `toolu_${n++}`
  return call(command, id, ts) + result(id, text, error, ts)
}

// git calls go to the real git; tmux answers «no session» (W1124 needs no live agent).
const run: Runner = (cmd, args, opts) => (cmd === 'git' ? realRun(cmd, args, opts) : Promise.resolve({ code: 1, stdout: '', stderr: '' }))

describe('red-green-seen', () => {
  let home: string
  beforeEach(() => {
    home = tmp()
    process.env['ATRIL_HOME'] = home
  })
  afterEach(() => {
    delete process.env['ATRIL_HOME']
    cleanTmp()
  })

  const listed = (session: string, ...paths: string[]): void => {
    mkdirSync(join(home, 'transcripts'), { recursive: true })
    writeFileSync(join(home, 'transcripts', session), paths.join('\n') + '\n')
  }

  function repo(): { root: string; base: string } {
    const root = tmp()
    git(root, 'init', '-q')
    mkdirSync(join(root, 'tests'), { recursive: true })
    writeFileSync(join(root, 'tests', 'old.test.ts'), 'old\n')
    writeFileSync(join(root, 'a.txt'), 'x\n')
    git(root, 'add', '.')
    git(root, 'commit', '-q', '-m', 'base')
    return { root, base: git(root, 'rev-parse', 'HEAD').trim() }
  }
  const put = (root: string, path: string, text = 'x\n'): void => {
    mkdirSync(join(root, path, '..'), { recursive: true })
    writeFileSync(join(root, path), text)
  }

  it('new tests are the test files added since the base', async () => {
    const { root, base } = repo()
    // Committed on the branch.
    for (const f of ['src/a.test.ts', 'pkg/x_test.go', 'app/OrdersTest.php', 'src/gone.test.ts']) put(root, f)
    git(root, 'add', '.')
    git(root, 'commit', '-q', '-m', 'tests')
    // Added and deleted again; a modified test; a fixture under tests/; a non-test php; an xUnit name in the wrong case.
    git(root, 'rm', '-q', 'src/gone.test.ts')
    put(root, 'tests/old.test.ts', 'changed\n')
    put(root, 'tests/fixture.json')
    put(root, 'app/latest.php')
    put(root, 'app/Orderstest.php')
    // Staged only, untracked, any case.
    put(root, 'src/b.spec.tsx')
    git(root, 'add', 'src/b.spec.tsx')
    put(root, 'tests/test_x.py')
    put(root, 'src/Upper.TEST.ts')
    expect(await newTestFiles(root, base, run)).toEqual(['app/OrdersTest.php', 'pkg/x_test.go', 'src/a.test.ts', 'src/b.spec.tsx', 'src/Upper.TEST.ts', 'tests/test_x.py'])
    expect(isTestFile('tests/fixture.json')).toBe(false)
    expect(isTestFile('src/foo.ts')).toBe(false)
  })

  it('a test run is a bash test command and its result', async () => {
    const dir = tmp()
    const main = join(dir, 'sess.jsonl')
    const saved = join(dir, 'sess', 'tool-results')
    mkdirSync(saved, { recursive: true })
    writeFileSync(join(saved, 'o.txt'), ' ✓ src/f8.test.ts (3 tests) 4ms\n')
    const outside = tmp()
    writeFileSync(join(outside, 'o.txt'), ' ✓ src/f9.test.ts (3 tests)\n')
    writeFileSync(join(outside, 'l.txt'), ' ✓ src/f10.test.ts (3 tests)\n')
    symlinkSync(join(outside, 'l.txt'), join(saved, 'link.txt'))
    // A linked folder inside tool-results/ leads outside it too.
    mkdirSync(join(outside, 'd'))
    writeFileSync(join(outside, 'd', 'o.txt'), ' ✓ src/f17.test.ts\n')
    symlinkSync(join(outside, 'd'), join(saved, 'dir'))
    writeFileSync(join(saved, 'big.txt'), 'x'.repeat(4 * 1024 * 1024) + '\n ✓ src/f15.test.ts\n')
    const too = (p: string): string => `Output too large (40KB). Full output saved to: ${p}\n\nPreview (first 2KB):\n Test Files 1 passed`
    writeFileSync(
      main,
      ran('pnpm -s vitest run src/f1.test.ts', ' ✓ src/f1.test.ts (2 tests)') +
        ran('rg vitest src/f2.test.ts', 'src/f2.test.ts:1:vitest') +
        ran('git commit -m "fix; vitest src/f3.test.ts"', '[b 1] fix; vitest src/f3.test.ts') +
        call('vitest src/f4.test.ts', 'toolu_read', undefined, 'Read') +
        result('toolu_read', ' ✓ src/f4.test.ts', false) +
        ran('pnpm vitest run src/f5.test.ts', 'Command running in background with ID: b1. Output is being written to: /x/b1.output') +
        result('toolu_none', ' ✓ src/f6.test.ts', false) +
        ran('pnpm test', [{ type: 'text', text: ' ✓ src/f7.test.ts (2 tests)' }]) +
        ran('pnpm -s test', too(join(saved, 'o.txt'))) +
        ran('pnpm -s test', too(join(outside, 'o.txt'))) +
        ran('pnpm -s test', too(join(saved, 'link.txt'))) +
        ran('python -m pytest tests/test_f12.py', 'tests/test_f12.py ..  [100%]') +
        ran('./vendor/bin/phpunit tests/F13Test.php', 'OK (2 tests)') +
        ran('go test ./x/f14_test.go', 'ok  command-line-arguments') +
        ran('pnpm -s test', too(join(saved, 'big.txt'))) +
        ran('FOO=1 npx jest src/f16.test.ts', 'PASS src/f16.test.ts') +
        ran('pnpm -s test', too(join(saved, 'dir', 'o.txt')))
    )
    mkdirSync(join(dir, 'sess', 'subagents'), { recursive: true })
    writeFileSync(join(dir, 'sess', 'subagents', 'agent-1.jsonl'), ran('pnpm vitest run', ' ✓ src/f11.test.ts'))
    listed('s1', main)
    const files = ['src/f1.test.ts', 'src/f2.test.ts', 'src/f3.test.ts', 'src/f4.test.ts', 'src/f5.test.ts', 'src/f6.test.ts', 'src/f7.test.ts', 'src/f8.test.ts', 'src/f9.test.ts', 'src/f10.test.ts', 'src/f11.test.ts', 'tests/test_f12.py', 'tests/F13Test.php', 'x/f14_test.go', 'src/f15.test.ts', 'src/f16.test.ts', 'src/f17.test.ts']
    expect(await createRedGreen().seen('s1', files)).toEqual({
      'src/f1.test.ts': 'green',
      'src/f2.test.ts': null,
      'src/f3.test.ts': null,
      'src/f4.test.ts': null,
      'src/f5.test.ts': null,
      'src/f6.test.ts': null,
      'src/f7.test.ts': 'green',
      'src/f8.test.ts': 'green',
      'src/f9.test.ts': null,
      'src/f10.test.ts': null,
      'src/f11.test.ts': 'green',
      'tests/test_f12.py': 'green',
      'tests/F13Test.php': 'green',
      'x/f14_test.go': 'green',
      'src/f15.test.ts': null,
      'src/f16.test.ts': 'green',
      'src/f17.test.ts': null
    })
  })

  it('a run is red or green for the files it names', async () => {
    const dir = tmp()
    const main = join(dir, 'sess.jsonl')
    writeFileSync(
      main,
      // vitest
      ran('pnpm -s vitest run', ' FAIL  src/v1.test.ts > adds > one\n ✓ src/v2.test.ts (2 tests)\n ❯ src/v3.test.ts (3 tests | 1 failed)', true) +
        // jest
        ran('npx jest', 'FAIL src/j1.test.js\nPASS src/j2.test.js', true) +
        // pytest
        ran('pytest', 'FAILED tests/test_p1.py::test_a - assert 1 == 2\ntests/test_p2.py ..  [100%]', true) +
        // a file whose own name holds «failed»
        ran('pnpm test', ' ✓ src/failed-login.test.ts (1 test)\n FAIL src/other.test.ts', true) +
        // ANSI colours
        ran('pnpm test', '\x1b[31mFAIL\x1b[39m src/ansi.test.ts\n × x', true) +
        // an absolute path, a bare file name, the command alone
        ran('pnpm test', ' ✓ /abs/repo/src/abs.test.ts\n bare.test.ts ok') +
        ran('pnpm vitest run src/cmd.test.ts', ' Test Files  1 passed (1)') +
        // a failed run that names a file only on a line with a failure sign
        ran('pnpm test', ' ✗ src/sign.test.ts', true)
    )
    listed('s1', main)
    const files = ['src/v1.test.ts', 'src/v2.test.ts', 'src/v3.test.ts', 'src/j1.test.js', 'src/j2.test.js', 'tests/test_p1.py', 'tests/test_p2.py', 'src/failed-login.test.ts', 'src/ansi.test.ts', 'src/abs.test.ts', 'web/src/bare.test.ts', 'src/cmd.test.ts', 'src/sign.test.ts']
    expect(await createRedGreen().seen('s1', files)).toEqual({
      'src/v1.test.ts': 'red',
      'src/v2.test.ts': null,
      'src/v3.test.ts': 'red',
      'src/j1.test.js': 'red',
      'src/j2.test.js': null,
      'tests/test_p1.py': 'red',
      'tests/test_p2.py': null,
      'src/failed-login.test.ts': null,
      'src/ansi.test.ts': 'red',
      'src/abs.test.ts': 'green',
      'web/src/bare.test.ts': 'green',
      'src/cmd.test.ts': 'green',
      'src/sign.test.ts': 'red'
    })
  })

  it('the verdict is the order of red and green', async () => {
    const dir = tmp()
    const main = join(dir, 'sess.jsonl')
    const red = (f: string, ts?: string): string => ran('pnpm test', ` FAIL  ${f} > x`, true, ts)
    const green = (f: string, ts?: string): string => ran('pnpm test', ` ✓ ${f}`, false, ts)
    writeFileSync(
      main,
      red('src/r1.test.ts', at(1)) +
        green('src/r1.test.ts', at(2)) +
        green('src/r2.test.ts', at(1)) +
        green('src/r2.test.ts', at(2)) +
        green('src/r3.test.ts', at(1)) +
        red('src/r3.test.ts', at(2)) +
        red('src/r4.test.ts', at(1)) +
        green('src/r4.test.ts', at(2)) +
        red('src/r4.test.ts', at(3)) +
        // r6: green here at 10:05, red in the subagent at 10:04, read after: red first by time.
        green('src/r6.test.ts', at(5)) +
        // r7: a red at 10:06, then a green whose lines carry no timestamp: it takes 10:06 and keeps the read order.
        red('src/r7.test.ts', at(6)) +
        green('src/r7.test.ts')
    )
    mkdirSync(join(dir, 'sess', 'subagents'), { recursive: true })
    writeFileSync(join(dir, 'sess', 'subagents', 'agent-1.jsonl'), red('src/r6.test.ts', at(4)))
    listed('s1', main)
    expect(await createRedGreen().seen('s1', ['src/r1.test.ts', 'src/r2.test.ts', 'src/r3.test.ts', 'src/r4.test.ts', 'src/r5.test.ts', 'src/r6.test.ts', 'src/r7.test.ts'])).toEqual({
      'src/r1.test.ts': 'red-green',
      'src/r2.test.ts': 'green',
      'src/r3.test.ts': 'red',
      'src/r4.test.ts': 'red',
      'src/r5.test.ts': null,
      'src/r6.test.ts': 'red-green',
      'src/r7.test.ts': 'red-green'
    })
  })

  it('the answer reads only what was appended', async () => {
    const { root, base } = repo()
    put(root, 'src/a.test.ts')
    const record = (id: string, extra: Record<string, unknown> = {}) => ({ id, session: `atril-${id}`, repoId: 'demo', branch: `b-${id}`, mode: 'worktree', path: root, baseCommit: base, agent: 'claude', paneId: '%1', ...extra })
    writeFileSync(join(home, 'workspaces.json'), JSON.stringify({ workspaces: [record('w1'), record('rv', { mode: 'review' }), record('bad', { baseCommit: 'f'.repeat(40) })] }))
    const rg = createRedGreen()

    // Unknown and review works.
    expect(await rg.tests('nope', run)).toBeNull()
    expect(await rg.tests('rv', run)).toBeNull()
    // No transcripts file; a listed transcript that is missing.
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: null }] })
    const dir = tmp()
    const main = join(dir, 'sess.jsonl')
    listed('atril-w1', main)
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: null }] })

    // Listed but unreadable.
    writeFileSync(main, ran('pnpm test', ' FAIL src/a.test.ts > x', true))
    chmodSync(main, 0o000)
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: null }] })
    chmodSync(main, 0o644)
    const before = readdirSync(home, { recursive: true }).sort()
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: 'red' }] })
    // Bytes already read, overwritten in place: the answer does not change.
    writeFileSync(main, readFileSync(main, 'utf8').replace('FAIL src/a', 'PASS src/a'))
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: 'red' }] })
    // Appended: it does.
    appendFileSync(main, ran('pnpm test', ' ✓ src/a.test.ts'))
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: 'red-green' }] })
    // Shrunk: the session is read again from the start.
    writeFileSync(main, ran('pnpm test', ' ✓ src/a.test.ts'))
    expect(await rg.tests('w1', run)).toEqual({ files: [{ path: 'src/a.test.ts', seen: 'green' }] })
    // Nothing written under ATRIL_HOME.
    expect(readdirSync(home, { recursive: true }).sort()).toEqual(before)

    // A failing git listing.
    const bad = await rg.tests('bad', run)
    expect(bad).toMatchObject({ error: 'No he podido leer las pruebas nuevas de este trabajo.' })
    expect(bad && 'detail' in bad && bad.detail).toMatch(/f{40}|bad|unknown/i)
  })
})
