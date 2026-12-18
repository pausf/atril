// Usage: node scripts/build-libretto-bin.mjs [--out <dir>]
// Builds Libretto's CLI (W1140) with its own `make build`, once per arch the app is packaged for, into
// resources/libretto/bin/: `libretto-automata` (the binary) and `libretto` (a wrapper that points it at the payload).
import { execFileSync } from 'node:child_process'
import { chmodSync, copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, resolve } from 'node:path'
import process from 'node:process'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const GOARCH = { x64: 'amd64', arm64: 'arm64' }

export const macArchs = (config) => [...new Set(config.mac.target.flatMap((t) => t.arch).map((a) => GOARCH[a] ?? a))]

export function plan({ archs, source, out, stage }) {
  const builds = archs.map((arch) => ({
    arch,
    args: ['-C', source, 'build', `BIN=${stage}/libretto-${arch}`],
    env: { GOOS: 'darwin', GOARCH: arch, CGO_ENABLED: '0' }
  }))
  const files = builds.map((b) => b.args[3].slice(4))
  const bin = join(out, 'libretto-automata')
  return { builds, files, bin, lipo: files.length > 1 ? ['-create', '-output', bin, ...files] : null }
}

// The payload is the wrapper's parent folder; a LIBRETTO_ROOT the person set wins.
export const wrapper = () =>
  '#!/bin/sh\nhere=$(cd "$(dirname "$0")" && pwd)\nLIBRETTO_ROOT="${LIBRETTO_ROOT:-$(dirname "$here")}" exec "$here/libretto-automata" "$@"\n'

const hasGoOnPath = () => {
  try {
    execFileSync('go', ['version'], { stdio: 'ignore' })
    return true
  } catch {
    return false
  }
}

export async function buildLibretto({ config, source, out, exec = (cmd, args, opts) => execFileSync(cmd, args, { stdio: 'inherit', ...opts }), hasGo = hasGoOnPath }) {
  if (!existsSync(join(source, 'Makefile'))) throw new Error(`no Libretto source at ${source} (no Makefile): set LIBRETTO_SRC`)
  if (!hasGo()) throw new Error('go is not on PATH: Libretto is built with Go (brew install go)')
  const stage = mkdtempSync(join(tmpdir(), 'libretto-bin-'))
  try {
    const p = plan({ archs: macArchs(config), source, out, stage })
    for (const b of p.builds) exec('make', b.args, { env: { ...process.env, ...b.env } })
    mkdirSync(out, { recursive: true })
    if (p.lipo) exec('lipo', p.lipo)
    else copyFileSync(p.files[0], p.bin)
    writeFileSync(join(out, 'libretto'), wrapper())
    for (const f of [p.bin, join(out, 'libretto')]) chmodSync(f, 0o755)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const i = process.argv.indexOf('--out')
  const out = resolve(i > 0 ? process.argv[i + 1] : join(ROOT, 'resources', 'libretto', 'bin'))
  const config = createRequire(import.meta.url)(join(ROOT, 'electron-builder.config.cjs'))
  const source = process.env.LIBRETTO_SRC || join(homedir(), 'gitrepos/libretto-automata')
  try {
    await buildLibretto({ config, source, out })
    process.stdout.write(`built libretto into ${out}\n`)
  } catch (err) {
    process.stderr.write(`${err.message}\n`)
    process.exit(1)
  }
}
