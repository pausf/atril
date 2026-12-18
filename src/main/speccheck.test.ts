import { mkdirSync, symlinkSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { librettoDir } from './agent'
import { git, tmp, cleanTmp } from './test-helpers'
import type { Runner, RunResult } from './run'
import { checkSpecs, revealablePath } from './speccheck'

const script = join(librettoDir(), 'skills', 'record-work', 'spec-drift')
const put = (root: string, file: string, body: string): void => {
  mkdirSync(join(root, file, '..'), { recursive: true })
  writeFileSync(join(root, file), body)
}
const repoWith = (files: Record<string, string>): string => {
  const root = tmp()
  git(root, 'init', '-q')
  for (const [f, b] of Object.entries(files)) put(root, f, b)
  git(root, 'add', '-A')
  git(root, 'commit', '-q', '-m', 'seed')
  return root
}
const SPEC = '# mr\n\nGoverns: src/**\n\n## Verification criteria\n\n- **M1** The app shall open.\n  Proof: src/a.test.ts opens\n- **M2** The app shall close.\n'
const reply = (stdout: string, code = 0, stderr = ''): RunResult => ({ code, stdout, stderr })

beforeEach(() => undefined)
afterEach(cleanTmp)

describe('speccheck', () => {
  it('runs only the bundled spec-drift in the repo with a timeout', async () => {
    const calls: Array<[string, string[], unknown, unknown]> = []
    const spy: Runner = async (cmd, args, opts) => {
      calls.push([cmd, args, opts?.cwd, opts?.timeoutMs])
      return reply('spec-drift --trace: 0 orphan(s)\n')
    }
    await checkSpecs('/some/repo', spy)
    expect(calls.sort((a, b) => String(a[1][1]).localeCompare(String(b[1][1])))).toEqual([
      ['bash', [script, '--ears'], '/some/repo', 60000],
      ['bash', [script, '--trace'], '/some/repo', 60000]
    ])
  })

  it('reads orphans and criteria by capability from a real repo', async () => {
    const long = 'x'.repeat(200)
    const root = repoWith({
      'src/a.ts': 'a',
      'loose.txt': 'l',
      '.agents/specs/mr/spec.md': `${SPEC}- **M3** The app shall ${long}.\n`,
      '.agents/changes/foo/proposal.md': 'Targets: mr\n\n## Verification criteria\n\n- **F1** it opens\n  Proof: x\n'
    })
    const r = await checkSpecs(root)
    expect(r).toMatchObject({ orphans: ['loose.txt'] })
    if (!('orphans' in r)) throw new Error('no findings')
    expect(r.unproven).toHaveLength(1)
    expect(r.unproven[0]).toMatchObject({ capability: 'mr', file: '.agents/specs/mr/spec.md' })
    expect(r.unproven[0]!.criteria[0]).toBe('M2 The app shall close.')
    expect(r.unproven[0]!.criteria[1]!.length).toBe(161)
    expect(r.unproven[0]!.criteria[1]!.endsWith('…')).toBe(true)
    expect(r.notEars).toEqual([{ capability: 'foo', file: '.agents/changes/foo/proposal.md', criteria: ['F1 it opens…'] }])
  })

  it('a repo without findings is clear', async () => {
    const root = repoWith({ 'src/a.ts': 'a', '.agents/specs/mr/spec.md': '# mr\n\nGoverns: src/** .agents/**\n\n## Verification criteria\n\n- **M1** The app shall open.\n  Proof: src/a.test.ts opens\n' })
    expect(await checkSpecs(root)).toEqual({ clear: true })
  })

  it('orphans under .agents are not counted', async () => {
    const spec = '# mr\n\nGoverns: src/**\n\n## Verification criteria\n\n- **M1** The app shall open.\n  Proof: src/a.test.ts opens\n'
    const root = repoWith({ 'src/a.ts': 'a', 'loose.txt': 'l', '.agents/lessons.md': '## x\n', '.agents/notes/todo.md': 't', '.agents/specs/mr/spec.md': spec })
    expect(await checkSpecs(root)).toMatchObject({ orphans: ['loose.txt'] })
    // Only Libretto's own files left over: nothing to report.
    const clean = repoWith({ 'src/a.ts': 'a', '.agents/lessons.md': '## x\n', '.agents/specs/mr/spec.md': spec })
    expect(await checkSpecs(clean)).toEqual({ clear: true })
  })

  it('a repo without specs is none', async () => {
    const root = repoWith({ 'a.txt': 'a', '.agents/changes/foo/proposal.md': '## Verification criteria\n\n- **F1** it opens\n  Proof: x\n' })
    expect(await checkSpecs(root)).toEqual({ none: true })
  })

  it('a missing ripgrep is its own problem', async () => {
    const r = await checkSpecs('/x', async () => reply('', 2, 'spec-drift: rg (ripgrep) is required and not on PATH — brew install ripgrep\n'))
    expect(r).toEqual({ error: 'No puedo comprobar las specs: falta ripgrep.', cant: 'spec-drift lo necesita para leer el repo.', detail: expect.stringContaining('ripgrep'), fix: 'ripgrep' })
  })

  it('a missing script, a timeout and a crash are problems with a retry', async () => {
    const ok = 'spec-drift --trace: 0 orphan(s)\n'
    const cant = 'Las specs siguen sin comprobar.'
    const slow = await checkSpecs('/x', async (_c, a) => (a[1] === '--trace' ? reply('', 124) : reply('ok')))
    expect(slow).toEqual({ error: 'spec-drift no ha contestado en 60 s.', cant, fix: 'retry' })
    // The timeout wins over ripgrep's exit 2 from the other command.
    const both = await checkSpecs('/x', async (_c, a) => (a[1] === '--trace' ? reply('', 124) : reply('', 2, 'ripgrep')))
    expect(both).toMatchObject({ error: 'spec-drift no ha contestado en 60 s.' })
    const crash = await checkSpecs('/x', async (_c, a) => (a[1] === '--trace' ? reply('', 1, 'boom\n') : reply(ok)))
    expect(crash).toEqual({ error: 'spec-drift ha fallado.', cant, detail: 'boom', fix: 'retry' })
    const odd = await checkSpecs('/x', async () => reply('nothing we know\n'))
    expect(odd).toMatchObject({ error: 'spec-drift ha fallado.', fix: 'retry' })
    const earsCrash = await checkSpecs('/x', async (_c, a) => (a[1] === '--ears' ? reply('', 3, 'bad') : reply(ok)))
    expect(earsCrash).toMatchObject({ error: 'spec-drift ha fallado.', detail: 'bad' })
    // The bundled script is gone: nothing is spawned.
    const gone = await checkSpecs('/x', async () => reply(ok), join(tmp(), 'nope'))
    expect(gone).toMatchObject({ error: 'No encuentro spec-drift, el comprobador de specs de Libretto.', cant, fix: 'retry' })
  })

  it('only a real file inside the repo is revealed', () => {
    const root = repoWith({ 'a/b.md': 'b' })
    const out = tmp()
    put(out, 'secret.txt', 's')
    symlinkSync(out, join(root, 'link'))
    expect(revealablePath(root, 'a/b.md')).toBe(join(root, 'a/b.md'))
    expect(revealablePath(root, 'a')).toBeUndefined()
    expect(revealablePath(root, 'missing.md')).toBeUndefined()
    expect(revealablePath(root, '../x')).toBeUndefined()
    expect(revealablePath(root, 'a/../a/b.md')).toBeUndefined()
    expect(revealablePath(root, join(out, 'secret.txt'))).toBeUndefined()
    expect(revealablePath(root, 'link/secret.txt')).toBeUndefined()
    expect(revealablePath(root, 42 as unknown as string)).toBeUndefined()
  })
})
