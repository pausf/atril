import { existsSync, realpathSync, statSync } from 'node:fs'
import { basename, dirname, isAbsolute, join, sep } from 'node:path'
import type { SpecCheck, SpecGroup } from '../preload/api'
import { librettoDir } from './agent'
import { t } from './lang'
import { run as defaultRun, type Runner, type RunResult } from './run'

const TIMEOUT_MS = 60000
const CUT = 160
const bundled = (): string => join(librettoDir(), 'skills', 'record-work', 'spec-drift')

const failure = (error: string, detail?: string): SpecCheck => ({ error, cant: t('The specs stay unchecked.'), ...(detail ? { detail } : {}), fix: 'retry' })

/** Grouped by file in the order first seen; the capability is the name of the folder holding it. */
function groups(rows: Array<[string, string]>): SpecGroup[] {
  const by = new Map<string, SpecGroup>()
  for (const [file, text] of rows) {
    const g = by.get(file) ?? { capability: basename(dirname(file)), file, criteria: [] }
    g.criteria.push(text)
    by.set(file, g)
  }
  return [...by.values()]
}

const cut = (text: string): string => {
  const plain = text.replace(/\*/g, '').trim()
  return plain.length > CUT ? `${plain.slice(0, CUT)}…` : plain
}

/** The ripgrep and timeout failures win over the rest, in that order (W957). */
function broken(trace: RunResult, ears: RunResult): SpecCheck | undefined {
  const both = [trace, ears]
  if (both.some((r) => r.code === 124)) return failure(t('spec-drift did not answer in {s} s.', { s: TIMEOUT_MS / 1000 }))
  const rg = both.find((r) => r.code === 2 && /ripgrep/.test(r.stderr))
  if (rg) return { error: t('I cannot check the specs: ripgrep is missing.'), cant: t('spec-drift needs it to read the repo.'), detail: rg.stderr.trim(), fix: 'ripgrep' }
  const bad = trace.code !== 0 ? trace : ears.code > 1 ? ears : undefined
  if (bad) return failure(t('spec-drift failed.'), (bad.stderr || bad.stdout).trim())
  if (!/^spec-drift --trace:|^spec-drift: no specs found/m.test(trace.stdout)) return failure(t('spec-drift failed.'), (trace.stderr || trace.stdout).trim())
  return undefined
}

/** W951–W953, W957, W961: the bundled `spec-drift --trace` and `--ears` in the repo, parsed; no Claude, nothing written. */
export async function checkSpecs(repoPath: string, run: Runner = defaultRun, script: string = bundled()): Promise<SpecCheck> {
  if (!existsSync(script)) return failure(t("I can't find spec-drift, Libretto's spec checker."), script)
  const go = (flag: string): Promise<RunResult> => run('bash', [script, flag], { cwd: repoPath, timeoutMs: TIMEOUT_MS })
  const [trace, ears] = await Promise.all([go('--trace'), go('--ears')])
  const problem = broken(trace, ears)
  if (problem) return problem
  if (/^spec-drift: no specs found/m.test(trace.stdout)) return { none: true }

  const lines = trace.stdout.split('\n')
  // W1186: Libretto's own files are not product code.
  const orphans = lines.flatMap((l) => /^ {2}orphan {2}(.+)$/.exec(l)?.[1] ?? []).filter((f) => !f.startsWith('.agents/'))
  const proofless: Array<[string, string]> = []
  let inUnproven = false
  lines.forEach((l, i) => {
    if (l.startsWith('──')) inUnproven = l.includes('nothing holding them up')
    const file = inUnproven ? /^ {2}unproven {2}(.+)$/.exec(l)?.[1] : undefined
    if (file !== undefined) proofless.push([file, cut(lines[i + 1] ?? '')])
  })
  const notEars = ears.stdout.split('\n').flatMap((l): Array<[string, string]> => {
    const m = /^ {2}NOT EARS {2}(.+?) — (.*)$/.exec(l)
    return m ? [[m[1]!, m[2]!.replace(/\*/g, '')]] : []
  })
  if (orphans.length === 0 && proofless.length === 0 && notEars.length === 0) return { clear: true }
  return { orphans, unproven: groups(proofless), notEars: groups(notEars) }
}

/** W955: the absolute path of a repo-relative file that exists inside the repo with links resolved; else undefined. */
export function revealablePath(repoPath: string, file: string): string | undefined {
  if (typeof file !== 'string' || file === '' || isAbsolute(file) || file.split(/[\\/]/).includes('..')) return undefined
  try {
    const root = realpathSync(repoPath)
    const real = realpathSync(join(root, file))
    return real.startsWith(root + sep) && statSync(real).isFile() ? join(root, file) : undefined
  } catch {
    return undefined
  }
}
