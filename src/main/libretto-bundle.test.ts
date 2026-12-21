import { spawnSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { GUARD_COMMAND, GUARD_HOOKS } from '../../scripts/bundle-libretto.mjs'
import { OWN } from '../../scripts/libretto-own.mjs'
import { pinModels } from '../../scripts/libretto-models.mjs'

const bundle = join(__dirname, '../../resources/libretto')
const source = join(homedir(), 'gitrepos/libretto-automata')

const ITEMS = ['skills', 'agents', 'commands', 'LICENSE', 'THIRD-PARTY.md', 'licenses']
const OURS = ['.claude-plugin/plugin.json', 'hooks/hooks.json']
const git = (args: string[], cwd = source): string => {
  const r = spawnSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 1 << 28 })
  if (r.status !== 0) throw new Error(`git ${args.join(' ')}: ${r.stderr}`)
  return r.stdout
}
const recorded = JSON.parse(readFileSync(join(bundle, '.claude-plugin', 'plugin.json'), 'utf8')).version as string
const sha = existsSync(join(source, '.git')) && spawnSync('git', ['-C', source, 'cat-file', '-e', `${recorded}^{commit}`]).status === 0 ? recorded : undefined
const upstream = (at: string): Array<{ path: string; mode: string }> =>
  git(['ls-tree', '-r', '-z', at, '--', ...ITEMS])
    .split('\0')
    .filter(Boolean)
    .map((l) => ({ path: l.split('\t')[1]!, mode: l.split(' ')[0]! }))
function expected(at: string, path: string): Buffer {
  const raw = spawnSync('git', ['show', `${at}:${path}`], { cwd: source, maxBuffer: 1 << 28 }).stdout
  const own = OWN[path]
  if (own) return Buffer.from(own(raw.toString('utf8')))
  const agent = /^agents\/(.+)\.md$/.exec(path)?.[1]
  return agent ? Buffer.from(pinModels(raw.toString('utf8'), agent)) : raw
}
const filesUnder = (dir: string, rel = ''): string[] =>
  readdirSync(join(dir, rel), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? filesUnder(dir, join(rel, e.name)) : [join(rel, e.name)]))

describe('libretto bundle', () => {
  it('bundle carries every licence and its version', () => {
    expect(existsSync(join(bundle, 'LICENSE'))).toBe(true)
    expect(existsSync(join(bundle, 'THIRD-PARTY.md'))).toBe(true)
    // The source is the maintainer's checkout; elsewhere only the bundle's own licences are checked.
    const licences = existsSync(join(source, 'licenses')) ? readdirSync(join(source, 'licenses')) : ['LICENSE-caveman']
    expect(licences.length).toBeGreaterThan(0)
    for (const f of licences) expect(existsSync(join(bundle, 'licenses', f)), f).toBe(true)
    const plugin = JSON.parse(readFileSync(join(bundle, '.claude-plugin', 'plugin.json'), 'utf8'))
    expect(typeof plugin.version).toBe('string')
    expect(plugin.version.length).toBeGreaterThan(0)
  })

  it('the bundled plugin registers the libretto guard', () => {
    expect(GUARD_HOOKS).toEqual({ hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: GUARD_COMMAND }] }] } })
    expect(JSON.parse(readFileSync(join(bundle, 'hooks', 'hooks.json'), 'utf8'))).toEqual(GUARD_HOOKS)
  })

  it.skipIf(!sha)("the bundle is libretto at its recorded commit plus atril's patches", () => {
    // W1404: rebuilt from the commit plugin.json records, so Libretto landing more never turns this red.
    const want = new Map(upstream(sha!).map(({ path }) => [path, expected(sha!, path)]))
    for (const [path, bytes] of want) expect(readFileSync(join(bundle, path)).equals(bytes), path).toBe(true)
    const extra = filesUnder(bundle).filter((f) => !want.has(f) && !OURS.includes(f) && !f.startsWith('bin/'))
    expect(extra).toEqual([])
  })

  it.skipIf(!sha)("the payload's tools stay executable", () => {
    // W1413: the git mode upstream has, in both directions.
    const ours = new Map(
      git(['ls-files', '-s', '--', 'resources/libretto'], join(__dirname, '../..'))
        .split('\n')
        .filter(Boolean)
        .map((l) => [l.split('\t')[1]!.slice('resources/libretto/'.length), l.split(' ')[0]!])
    )
    const wrong = upstream(sha!).filter(({ path, mode }) => ours.get(path) !== mode)
    expect(wrong.map((w) => `${w.path} ${w.mode} ${ours.get(w.path)}`)).toEqual([])
  })
})

describe('libretto guard hook command', () => {
  const made: string[] = []
  afterEach(() => {
    for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
  })
  const dir = (): string => {
    const d = realpathSync(mkdtempSync(join(tmpdir(), 'guard-hook-')))
    made.push(d)
    return d
  }
  // A libretto that records its arguments and stdin, says something on stderr and exits with `code`.
  const fake = (at: string, code: number, tag: string): string => {
    mkdirSync(at, { recursive: true })
    const log = join(at, 'calls')
    writeFileSync(join(at, 'libretto'), `#!/bin/sh\necho "$*" >> '${log}'\ncat >> '${log}'\necho "libretto guard: ${tag} says ${code}" >&2\nexit ${code}\n`)
    chmodSync(join(at, 'libretto'), 0o755)
    return log
  }
  const payload = JSON.stringify({ tool_name: 'Bash', tool_input: { command: 'gh pr create --body x' } })
  const runHook = (env: Record<string, string>) =>
    spawnSync('/bin/sh', ['-c', GUARD_COMMAND], { input: payload, encoding: 'utf8', env: { HOME: process.env['HOME'] ?? '', ...env } })

  it('the guard command blocks only when libretto says so', () => {
    for (const [code, want] of [[2, 2], [1, 0], [0, 0], [127, 0]] as const) {
      const path = dir()
      const log = fake(path, code, 'path')
      const r = runHook({ PATH: `${path}:/usr/bin:/bin`, CLAUDE_PLUGIN_ROOT: dir() })
      expect(r.status, `libretto exit ${code}`).toBe(want)
      expect(r.stderr).toContain(`libretto guard: path says ${code}`)
      expect(readFileSync(log, 'utf8')).toBe(`guard\n${payload}`)
    }
    // No libretto anywhere: the call goes through, silently.
    const none = runHook({ PATH: '/usr/bin:/bin', CLAUDE_PLUGIN_ROOT: dir() })
    expect([none.status, none.stderr]).toEqual([0, ''])
  })

  it('the guard command prefers the bundled libretto', () => {
    const root = dir()
    const path = dir()
    const bundled = fake(join(root, 'bin'), 2, 'bundled')
    const onPath = fake(path, 0, 'path')
    const r = runHook({ PATH: `${path}:/usr/bin:/bin`, CLAUDE_PLUGIN_ROOT: root })
    expect([r.status, r.stderr.trim()]).toEqual([2, 'libretto guard: bundled says 2'])
    expect(readFileSync(bundled, 'utf8')).toBe(`guard\n${payload}`)
    expect(existsSync(onPath)).toBe(false)
    // Without CLAUDE_PLUGIN_ROOT the PATH one answers.
    expect(runHook({ PATH: `${path}:/usr/bin:/bin` }).status).toBe(0)
  })
})
