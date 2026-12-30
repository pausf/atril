// Usage: node scripts/bundle-libretto.mjs [ref]
// Copies Libretto's payload from a git ref (or, when the source is not a git repo, its working
// tree) into resources/libretto/ as a Claude Code plugin.
import { execFileSync } from 'node:child_process'
import process from 'node:process'
import { cpSync, lstatSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { homedir, tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { pinModels } from './libretto-models.mjs'
import { otherApp, OWN, refuseApp } from './libretto-own.mjs'

const SOURCE = join(homedir(), 'gitrepos/libretto-automata')
const ITEMS = ['skills', 'agents', 'commands', 'LICENSE', 'THIRD-PARTY.md', 'licenses']
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'resources', 'libretto')

const out = (cmd, args, cwd) => execFileSync(cmd, args, { cwd, encoding: 'utf8' }).trim()

// Refuses any symlink under `dir` that resolves outside `boundary`.
function assertInside(dir, boundary) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name)
    const real = realpathSync(p)
    const rel = relative(boundary, real)
    if (rel.startsWith('..') || resolve(boundary, rel) !== real) throw new Error(`${p} resolves outside the source: ${real}`)
    if (lstatSync(p).isDirectory()) assertInside(p, boundary)
  }
}

/**
 * W1400/W1401: `libretto guard` on every Bash call of any Claude Code that loads this plugin. The plugin's own CLI
 * (`bin/`, bundled by Atril) first, else PATH's; only its exit 2 blocks, so an old CLI without `guard` or none at all
 * lets every call through.
 */
export const GUARD_COMMAND = 'L="${CLAUDE_PLUGIN_ROOT}/bin/libretto"; [ -x "$L" ] || L=$(command -v libretto) || exit 0; "$L" guard; [ $? -eq 2 ] && exit 2; exit 0'
export const GUARD_HOOKS = { hooks: { PreToolUse: [{ matcher: 'Bash', hooks: [{ type: 'command', command: GUARD_COMMAND }] }] } }

/** Empties the payload folder but `bin/`, the CLI build-libretto-bin.mjs puts there (W1145). */
export function clearPayload(dir) {
  for (const name of readdirSync(dir)) if (name !== 'bin') rmSync(join(dir, name), { recursive: true, force: true })
}

function main(ref) {
  const isGit = (() => {
    try {
      return out('git', ['rev-parse', '--is-inside-work-tree'], SOURCE) === 'true'
    } catch {
      return false
    }
  })()
  const stage = mkdtempSync(join(tmpdir(), 'bundle-libretto-'))
  try {
    let version
    let note
    if (isGit) {
      const sha = out('git', ['rev-parse', '--verify', `${ref}^{commit}`], SOURCE)
      const tar = execFileSync('git', ['archive', '--format=tar', sha, ...ITEMS], { cwd: SOURCE, maxBuffer: 1 << 28 })
      execFileSync('tar', ['-x', '-C', stage], { input: tar })
      assertInside(stage, realpathSync(stage))
      version = sha
      note = `git ${sha} (${ref})`
    } else {
      const root = realpathSync(SOURCE)
      for (const item of ITEMS) {
        const from = join(root, item)
        if (lstatSync(from).isDirectory()) assertInside(from, root)
        else if (!realpathSync(from).startsWith(root + '/')) throw new Error(`${from} resolves outside the source`)
        cpSync(from, join(stage, item), { recursive: true, dereference: true })
      }
      const first = out('libretto', ['--help']).split('\n')[0] ?? ''
      version = first.match(/v\d+\.\d+\.\d+\S*/)?.[0]
      if (!version) throw new Error(`cannot read a version from «${first}»`)
      note = `${version} dirty-copy`
    }

    // W151: Atril's model choice for Libretto's reviewers, applied before the copy lands.
    const agents = join(stage, 'agents')
    for (const f of readdirSync(agents).filter((f) => f.endsWith('.md'))) {
      const p = join(agents, f)
      writeFileSync(p, pinModels(readFileSync(p, 'utf8'), f.slice(0, -3)))
    }
    // W1405, W1412, W1864: Atril's own edits, made on upstream at every resync.
    const app = otherApp(readFileSync(join(stage, 'skills/record-work/worktree-cleanup'), 'utf8'))
    for (const [rel, patch] of Object.entries(OWN)) writeFileSync(join(stage, rel), patch(readFileSync(join(stage, rel), 'utf8')))
    const files = readdirSync(stage, { recursive: true, withFileTypes: true }).filter((e) => e.isFile()).map((e) => relative(stage, join(e.parentPath, e.name)))
    refuseApp(app, files.map((rel) => [rel, readFileSync(join(stage, rel), 'utf8')]))
    mkdirSync(OUT, { recursive: true })
    clearPayload(OUT)
    mkdirSync(join(OUT, '.claude-plugin'), { recursive: true })
    for (const item of ITEMS) cpSync(join(stage, item), join(OUT, item), { recursive: true, dereference: true })
    writeFileSync(
      join(OUT, '.claude-plugin', 'plugin.json'),
      JSON.stringify({ name: 'libretto', version, description: `Libretto flow, bundled with Atril from ${note}` }, null, 2) + '\n'
    )
    mkdirSync(join(OUT, 'hooks'), { recursive: true })
    writeFileSync(join(OUT, 'hooks', 'hooks.json'), JSON.stringify(GUARD_HOOKS, null, 2) + '\n')
    process.stdout.write(`bundled libretto ${note} into ${OUT}\n`)
  } finally {
    rmSync(stage, { recursive: true, force: true })
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv[2] ?? 'HEAD')
