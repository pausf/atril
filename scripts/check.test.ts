import { describe, expect, it } from 'vitest'
import { report, runAll, steps } from './check.mjs'

const node = (code: string): string[] => [process.execPath, '-e', code]

describe('check', () => {
  it('the checks run side by side and a red one fails the whole', async () => {
    // W1323: typecheck (both projects), lint and the tests; --fast runs only the unit project.
    const all = steps(false)
    // The two projects run as two steps, so the slow one does not wait for the unit one.
    expect(all.map((s) => s.name)).toEqual(['typecheck node', 'typecheck web', 'lint', 'test unit', 'test slow'])
    expect(all.slice(3).map((s) => s.cmd)).toEqual([
      ['pnpm', '-s', 'vitest', 'run', '--project', 'unit'],
      ['pnpm', '-s', 'vitest', 'run', '--project', 'slow']
    ])
    expect(steps(true)).toEqual(all.slice(0, 4))

    // Side by side: three 600 ms steps end in well under 1.8 s.
    const started = Date.now()
    const results = await runAll([
      { name: 'a', cmd: node('setTimeout(() => console.log("A out"), 600)') },
      { name: 'b', cmd: node('setTimeout(() => { console.error("B broke"); process.exit(3) }, 600)') },
      { name: 'c', cmd: node('setTimeout(() => {}, 600)') }
    ])
    expect(Date.now() - started).toBeLessThan(1500)
    expect(results.map((r) => [r.name, r.code])).toEqual([['a', 0], ['b', 3], ['c', 0]])
    for (const r of results) expect(r.seconds).toBeGreaterThanOrEqual(0.5)

    // The report: one line per step with its time; the red step's output; exit 1 naming it.
    const { text, code } = report(results)
    expect(text).toMatch(/^ok {3}a {2}\d+\.\d s$/m)
    expect(text).toMatch(/^FAIL b {2}\d+\.\d s$/m)
    expect(text).toContain('B broke')
    expect(text).not.toContain('A out')
    expect(text).toContain('red: b')
    expect(code).toBe(1)
    expect(report(results.filter((r) => r.code === 0))).toMatchObject({ code: 0 })
    expect(report(results.filter((r) => r.code === 0)).text).toContain('all green')
  })
})
