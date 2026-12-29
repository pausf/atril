#!/usr/bin/env node
// pnpm mutate [--whole] [--base <ref>] [files…]: Stryker on the lines this branch changed under src (or the files named), then a
// per-file verdict: a score under the floor, or a surviving mutant missing from the allowlist, fails the command.
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, readFileSync } from 'node:fs'
import { join, relative, resolve } from 'node:path'
import console from 'node:console'
import process from 'node:process'
import { fileURLToPath, URL } from 'node:url'

export const FLOOR = 80
export const REPORT = '.mutation/mutation.json'
export const ALLOWLIST = '.agents/mutation-allowlist.md'
// Helpers only tests import, the Spanish catalog (words, no logic) and the invented tasks of the photographs: mutating them measures nothing.
const HELPERS = /(^|\/)(mockApi|test-helpers|i18n-es|jira\/fake)\.tsx?$/

// Wiring and photograph samples, by exact path; scripts/mutate.test.ts keeps a ceiling of branches on each.
export const UNMUTATED = ['src/main/index.ts', 'src/preload/index.ts', 'src/main/snapshot-samples.ts']

/** The files `pnpm mutate` looks at: non-test TypeScript under src that still exists. */
export function mutable(paths, exists = existsSync) {
  return [...new Set(paths)].filter((p) => /^src\/.+\.tsx?$/.test(p) && !/\.(test|d)\.tsx?$/.test(p) && !HELPERS.test(p) && !UNMUTATED.includes(p) && exists(p))
}

/** `@@ -a,b +c,d @@` hunks of a zero-context diff, as inclusive new-side line ranges; pure deletions add none. */
export function hunks(diff) {
  const out = new Map()
  let file
  for (const line of diff.split('\n')) {
    const f = /^\+\+\+ (?:b\/(.+)|\/dev\/null)$/.exec(line)
    if (f) file = f[1]
    const h = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(line)
    if (!h || !file) continue
    const start = Number(h[1])
    const count = h[2] === undefined ? 1 : Number(h[2])
    if (count === 0) continue
    const ranges = out.get(file) ?? []
    const last = ranges.at(-1)
    if (last && start <= last[1] + 1) last[1] = Math.max(last[1], start + count - 1)
    else ranges.push([start, start + count - 1])
    out.set(file, ranges)
  }
  return out
}

/** What a run with no files mutates: each changed line since the branch left main, committed or not; new files whole. */
export function changedTargets(root, git = (args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' }), from) {
  let base
  // A stacked branch names its own base; else where it left origin/main, or main without a remote.
  for (const ref of from ? [from] : ['origin/main', 'main']) {
    try {
      base = git(['merge-base', 'HEAD', ref]).trim()
      break
    } catch {
      // try the next ref
    }
  }
  if (!base) throw new Error(`No merge-base with ${from ?? 'origin/main or main'}: name the files to mutate.`)
  const exists = (p) => existsSync(join(root, p))
  const ranges = hunks(git(['diff', '-U0', '--no-color', '--diff-filter=AMR', base, '--', 'src']))
  const untracked = mutable(git(['ls-files', '--others', '--exclude-standard', '--', 'src']).split('\n').filter(Boolean), exists)
  const targets = untracked.slice()
  for (const file of mutable([...ranges.keys()], exists)) for (const [a, b] of ranges.get(file)) targets.push(`${file}:${a}-${b}`)
  return targets
}

/** `- <file> | <mutator> | <replacement> — <why>`; a line without a reason is refused, not ignored. */
export function parseAllowlist(text) {
  const entries = []
  const errors = []
  for (const line of text.split('\n')) {
    if (!line.startsWith('- ')) continue
    const m = /^- (\S+) \| ([A-Za-z]+) \| (.+?) — (.*)$/.exec(line)
    if (!m || !m[4].trim()) errors.push(`allowlist line needs «- file | mutator | replacement — reason»: ${line}`)
    else entries.push({ file: m[1], mutator: m[2], replacement: m[3], why: m[4].trim() })
  }
  return { entries, errors }
}

const oneLine = (s) => s.replace(/\s+/g, ' ').trim()
const DETECTED = new Set(['Killed', 'Timeout'])
const UNDETECTED = new Set(['Survived', 'NoCoverage'])

/** Per file: the score over the mutants a test could have caught, and the survivors nobody justified. */
export function verdict(report, allow, floor = FLOOR) {
  const files = []
  for (const [file, { mutants }] of Object.entries(report.files)) {
    const detected = mutants.filter((m) => DETECTED.has(m.status)).length
    const undetected = mutants.filter((m) => UNDETECTED.has(m.status))
    const valid = detected + undetected.length
    const score = valid === 0 ? 100 : Math.round((detected / valid) * 1000) / 10
    const unjustified = undetected.filter(
      (m) => !allow.some((a) => a.file === file && a.mutator === m.mutatorName && a.replacement === oneLine(m.replacement ?? ''))
    )
    files.push({ file, score, mutants: valid, survived: undetected.length, unjustified, ok: score >= floor && unjustified.length === 0 })
  }
  return { files, ok: files.every((f) => f.ok) }
}

export function summary(v, floor = FLOOR) {
  const out = []
  for (const f of v.files) {
    out.push(`${f.ok ? 'ok  ' : 'FAIL'} ${f.score.toFixed(1).padStart(5)}%  ${f.file}  (${f.mutants} mutants, ${f.survived} survived)`)
    if (f.score < floor) out.push(`     score under the floor of ${floor}%`)
    for (const m of f.unjustified)
      out.push(`     survivor not in ${ALLOWLIST}: - ${f.file} | ${m.mutatorName} | ${oneLine(m.replacement ?? '')} — <why>  (line ${m.location.start.line})`)
  }
  out.push(v.ok ? 'mutation gate: green' : 'mutation gate: red (kill each survivor with a test, or justify it in the allowlist)')
  return out.join('\n')
}

function main(argv) {
  const root = fileURLToPath(new URL('..', import.meta.url))
  const at = argv.indexOf('--base')
  const from = at >= 0 ? argv[at + 1] : undefined
  const named = argv.filter((a, i) => a !== '--whole' && a !== '--base' && (at < 0 || i !== at + 1)).map((p) => relative(root, resolve(p)))
  const exists = (p) => existsSync(join(root, p))
  let targets
  if (named.length) {
    targets = mutable(named, exists)
    const skipped = named.filter((p) => !targets.includes(p))
    if (skipped.length) console.error(`Only non-test .ts/.tsx files under src are mutated, less the skip lists; skipped: ${skipped.join(', ')}`)
  } else {
    targets = changedTargets(root, undefined, from)
    if (argv.includes('--whole')) targets = [...new Set(targets.map((t) => t.replace(/:\d+-\d+$/, '')))]
  }
  if (!targets.length) {
    console.log('No changed source lines to mutate.')
    return 0
  }
  console.log(`Mutating: ${targets.join(', ')}`)
  const run = spawnSync('pnpm', ['exec', 'stryker', 'run', '--incremental', '--mutate', targets.join(',')], { cwd: root, stdio: 'inherit' })
  if (run.status !== 0) return run.status ?? 1
  const { entries, errors } = parseAllowlist(exists(ALLOWLIST) ? readFileSync(join(root, ALLOWLIST), 'utf8') : '')
  if (errors.length) {
    console.error(errors.join('\n'))
    return 1
  }
  const files = new Set(targets.map((t) => t.replace(/:\d+-\d+$/, '')))
  const report = JSON.parse(readFileSync(join(root, REPORT), 'utf8'))
  const v = verdict({ files: Object.fromEntries(Object.entries(report.files).filter(([f]) => files.has(f))) }, entries)
  console.log(summary(v))
  return v.ok ? 0 : 1
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = main(process.argv.slice(2))
