import * as cp from 'node:child_process'
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import config, { SLOW } from '../vitest.config'

const root = join(__dirname, '..')
type Project = { test: { name: string; include?: string[]; exclude?: string[]; maxWorkers?: number; sequence?: { groupOrder?: number }; setupFiles?: string[] } }

describe('fast and slow tests', () => {
  it('every test file runs in exactly one project and pnpm test runs both', () => {
    // W1321
    const projects = (config.test?.projects ?? []) as Project[]
    const unit = projects.find((p) => p.test.name === 'unit')!.test
    const slow = projects.find((p) => p.test.name === 'slow')!.test
    expect(slow.include).toEqual(SLOW)
    for (const file of SLOW) expect(unit.exclude, file).toContain(file)
    for (const file of SLOW) expect(existsSync(join(root, file)) && /\.test\.tsx?$/.test(file), file).toBe(true)
    expect([unit.maxWorkers, unit.sequence?.groupOrder, slow.maxWorkers, slow.sequence?.groupOrder]).toEqual([8, 0, 4, 1])
    expect(unit.setupFiles).toContain('./test/no-spawn.ts')
    expect(slow.setupFiles ?? []).not.toContain('./test/no-spawn.ts')
    const scripts = (JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as { scripts: Record<string, string> }).scripts
    expect(scripts['test']).toBe('vitest run')
    expect(scripts['test:fast']).toBe('vitest run --project unit')
  })

  it('a unit test that starts a process is refused', () => {
    // W1322: this file is in the unit project, so the guard is on here.
    expect(() => execFileSync('true')).toThrow(/SLOW in vitest\.config\.ts/)
    for (const name of ['spawn', 'spawnSync', 'exec', 'execSync', 'execFile', 'execFileSync', 'fork'] as const)
      expect(() => (cp[name] as (...a: unknown[]) => unknown)('true'), name).toThrow(/SLOW in vitest\.config\.ts/)
  })
})
