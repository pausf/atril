import { execFileSync } from 'node:child_process'
import { chmodSync, existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { buildLibretto, macArchs, plan } from './build-libretto-bin.mjs'
import { clearPayload } from './bundle-libretto.mjs'

const made: string[] = []
const tmp = (): string => {
  const d = realpathSync(mkdtempSync(join(tmpdir(), 'libretto-bin-')))
  made.push(d)
  return d
}
afterEach(() => {
  for (const d of made.splice(0)) rmSync(d, { recursive: true, force: true })
})

const config = (...archs: string[][]): { mac: { target: { target: string; arch: string[] }[] } } => ({
  mac: { target: archs.map((arch, i) => ({ target: i % 2 ? 'zip' : 'dmg', arch })) }
})

/** A source folder with a Makefile, and an exec that plays `make` (writes BIN) and `lipo` (writes -output). */
function fakeBuild(): { source: string; calls: Array<{ cmd: string; args: string[]; env?: Record<string, string> }>; exec: (cmd: string, args: string[], opts?: { env?: Record<string, string> }) => void } {
  const source = tmp()
  writeFileSync(join(source, 'Makefile'), 'build:\n')
  const calls: Array<{ cmd: string; args: string[]; env?: Record<string, string> }> = []
  const exec = (cmd: string, args: string[], opts?: { env?: Record<string, string> }): void => {
    calls.push({ cmd, args, env: opts?.env })
    if (cmd === 'make') {
      const bin = args.find((a) => a.startsWith('BIN='))!.slice(4)
      writeFileSync(bin, `binary for ${opts?.env?.['GOARCH']}`)
    }
    if (cmd === 'lipo') writeFileSync(args[args.indexOf('-output') + 1]!, 'universal')
  }
  return { source, calls, exec }
}

describe('build libretto bin', () => {
  it('the build plan follows the mac targets', async () => {
    expect(macArchs(config(['arm64'], ['arm64']))).toEqual(['arm64'])
    expect(macArchs(config(['arm64'], ['x64', 'arm64']))).toEqual(['arm64', 'amd64'])

    const p = plan({ archs: ['arm64', 'amd64'], source: '/src', out: '/out', stage: '/stage' })
    expect(p.builds).toEqual([
      { arch: 'arm64', args: ['-C', '/src', 'build', 'BIN=/stage/libretto-arm64'], env: { GOOS: 'darwin', GOARCH: 'arm64', CGO_ENABLED: '0' } },
      { arch: 'amd64', args: ['-C', '/src', 'build', 'BIN=/stage/libretto-amd64'], env: { GOOS: 'darwin', GOARCH: 'amd64', CGO_ENABLED: '0' } }
    ])

    // One arch: its file is the binary; two: lipo joins them.
    const one = fakeBuild()
    const out1 = join(tmp(), 'bin')
    await buildLibretto({ config: config(['arm64']), source: one.source, out: out1, exec: one.exec, hasGo: () => true })
    expect(one.calls.map((c) => c.cmd)).toEqual(['make'])
    expect(one.calls[0]!.env).toMatchObject({ GOOS: 'darwin', GOARCH: 'arm64', CGO_ENABLED: '0' })
    expect(readFileSync(join(out1, 'libretto-automata'), 'utf8')).toBe('binary for arm64')
    for (const f of ['libretto', 'libretto-automata']) expect(statSync(join(out1, f)).mode & 0o777, f).toBe(0o755)

    const two = fakeBuild()
    const out2 = join(tmp(), 'bin')
    await buildLibretto({ config: config(['arm64'], ['x64']), source: two.source, out: out2, exec: two.exec, hasGo: () => true })
    expect(two.calls.map((c) => c.cmd)).toEqual(['make', 'make', 'lipo'])
    const lipo = two.calls[2]!.args
    expect(lipo.slice(0, 3)).toEqual(['-create', '-output', join(out2, 'libretto-automata')])
    expect(lipo.slice(3).map((f) => f.split('/').at(-1))).toEqual(['libretto-arm64', 'libretto-amd64'])
    expect(readFileSync(join(out2, 'libretto-automata'), 'utf8')).toBe('universal')
    expect(statSync(join(out2, 'libretto-automata')).mode & 0o777).toBe(0o755)
  })

  it('the wrapper runs the binary beside it with the payload as root', async () => {
    const b = fakeBuild()
    const payload = tmp()
    const out = join(payload, 'bin')
    await buildLibretto({ config: config(['arm64']), source: b.source, out, exec: b.exec, hasGo: () => true })
    // The real binary is replaced by a script that shows what it was given.
    writeFileSync(join(out, 'libretto-automata'), '#!/bin/sh\necho "root=$LIBRETTO_ROOT args=$*"\n')
    chmodSync(join(out, 'libretto-automata'), 0o755)
    const env = { PATH: '/usr/bin:/bin' }
    expect(execFileSync(join(out, 'libretto'), ['proof', 'record', 'a b'], { env, encoding: 'utf8' }).trim()).toBe(`root=${payload} args=proof record a b`)
    expect(execFileSync(join(out, 'libretto'), ['wiki'], { env: { ...env, LIBRETTO_ROOT: '/mine' }, encoding: 'utf8' }).trim()).toBe('root=/mine args=wiki')
  })

  it('a missing source or go stops before building', async () => {
    const b = fakeBuild()
    const out = join(tmp(), 'bin')
    await expect(buildLibretto({ config: config(['arm64']), source: join(tmp(), 'nope'), out, exec: b.exec, hasGo: () => true })).rejects.toThrow(/Makefile/)
    await expect(buildLibretto({ config: config(['arm64']), source: b.source, out, exec: b.exec, hasGo: () => false })).rejects.toThrow(/\bgo\b/)
    expect(b.calls).toEqual([])
    expect(existsSync(out)).toBe(false)
  })

  it('run directly it reads LIBRETTO_SRC and exits non-zero on a missing source', () => {
    const missing = join(tmp(), 'no-source')
    const out = join(tmp(), 'bin')
    let r: { status: number | null; stderr: string } = { status: 0, stderr: '' }
    try {
      execFileSync(process.execPath, [join(__dirname, 'build-libretto-bin.mjs'), '--out', out], { env: { ...process.env, LIBRETTO_SRC: missing }, encoding: 'utf8', stdio: 'pipe' })
    } catch (err) {
      r = err as { status: number | null; stderr: string }
    }
    expect(r.status).toBe(1)
    expect(r.stderr).toContain(missing)
    expect(existsSync(out)).toBe(false)
  })

  it('rewriting the payload keeps the built cli', () => {
    const out = tmp()
    mkdirSync(join(out, 'bin'))
    writeFileSync(join(out, 'bin', 'libretto'), 'cli')
    for (const d of ['skills', 'agents', '.claude-plugin']) mkdirSync(join(out, d))
    writeFileSync(join(out, 'LICENSE'), 'x')
    clearPayload(out)
    expect(readdirSync(out)).toEqual(['bin'])
    expect(readFileSync(join(out, 'bin', 'libretto'), 'utf8')).toBe('cli')
  })
})
