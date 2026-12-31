import { describe, expect, it } from 'vitest'
import { execFileSync, spawnSync } from 'node:child_process'
import { existsSync, globSync, readFileSync, readdirSync, statSync } from 'node:fs'
import { join } from 'node:path'
import ts from 'typescript'
import { ES } from '../preload/i18n-es'

// Every correction is a check: these scans hold the rules that belong to no single module (W1300–W1311).
const root = join(__dirname, '../..')
const at = (p: string): string => join(root, p)
const read = (p: string): string => readFileSync(at(p), 'utf8')
const isFile = (p: string): boolean => existsSync(at(p)) && statSync(at(p)).isFile()
const tracked = execFileSync('git', ['ls-files'], { cwd: root, encoding: 'utf8' }).split('\n').filter(Boolean)
const files = (pattern: string): string[] => globSync(pattern, { cwd: root })
// W1561, W1562: the tests and what they share; the evals' sample repo and hidden tests are another repo's.
const tests = (): string[] =>
  [...['src', 'scripts', 'evals', 'test'].flatMap((d) => files(`${d}/**/*.test.{ts,tsx}`)), ...files('test/*harness.ts'), 'src/main/test-helpers.ts'].filter((f) => !/^evals\/(sample|tasks)\//.test(f))
/** W1561: a resolver handed to a timer is a wait by the clock; each comes as `line: text`. */
const fixedWaits = (code: string): string[] =>
  [...code.matchAll(/\bsetTimeout\(\s*(?:[\w$]+|\(\)\s*=>\s*[\w$]+\(\))\s*,|node:timers\/promises/g)].map((m) => {
    const line = code.slice(0, m.index).split('\n').length
    return `${line}: ${code.split('\n')[line - 1]!.trim()}`
  })
const waitsForNothing = (code: string): boolean => /\bstill\(/.test(code)
const isTest = (f: string): boolean => /\.test\.tsx?$/.test(f)

interface Repo {
  isFile: (p: string) => boolean
  read: (p: string) => string
}

/** Each lesson's problems, prefixed with its header: one `Check:` line resolving to real files and verbatim names. */
function lessonProblems(text: string, repo: Repo): string[] {
  const out: string[] = []
  for (const block of text.split(/^(?=## )/m)) {
    if (!block.startsWith('## ')) continue
    const header = block.split('\n')[0]!
    const checks = block.split('\n').filter((l) => l.startsWith('Check: '))
    if (checks.length !== 1) {
      out.push(`${header}: ${checks.length === 0 ? 'no Check: line' : 'two Check: lines'}`)
      continue
    }
    const value = checks[0]!.slice('Check: '.length).trim()
    if (value.startsWith('none')) {
      if (!/^none — \S/.test(value)) out.push(`${header}: none needs « — <why>»`)
      continue
    }
    for (const item of value.split(' · ')) {
      const m = /^(\S+)(?: «(.+)»)?$/.exec(item.trim())
      if (!m) out.push(`${header}: not «path» or «path «name»»: ${item}`)
      else if (!repo.isFile(m[1]!)) out.push(`${header}: ${m[1]} is not a file`)
      else if (m[2] !== undefined && !repo.read(m[1]!).includes(m[2])) out.push(`${header}: «${m[2]}» is not in ${m[1]}`)
    }
  }
  return out
}

/** Each `Proof:` item that names a file that is not there or a test name the file does not hold. */
function proofProblems(doc: string): string[] {
  const out: string[] = []
  read(doc)
    .split('\n')
    .forEach((line, i) => {
      const m = /^\s*Proof:\s*(.*)$/.exec(line)
      if (!m) return
      for (const part of m[1]!.split(/\s*;\s*/)) {
        const p = /^`?([\w./-]+\.(?:tsx?|mjs|py|sh))`?\s+["“«]?(.+?)["”»]?\s*$/.exec(part)
        if (!p) out.push(`${doc}:${i + 1}: not «path name»: ${part}`)
        else if (!isFile(p[1]!)) out.push(`${doc}:${i + 1}: ${p[1]} is not a file`)
        else if (!read(p[1]!).includes(p[2]!)) out.push(`${doc}:${i + 1}: «${p[2]}» is not in ${p[1]}`)
      }
    })
  return out
}

describe('rules', () => {
  it('every lesson names a check that exists', () => {
    expect(lessonProblems(read('.agents/lessons.md'), { isFile, read })).toEqual([])
  })

  it('a lesson with no check or a dead one is refused', () => {
    const repo: Repo = { isFile: (p) => p === 'a.test.ts', read: () => "it('holds the line')" }
    const lesson = (check: string): string => `## 2026-12-17 · x · 6→7\nA correction.\n${check}\n\n`
    const one = (check: string): string[] => lessonProblems(lesson(check), repo)
    expect(one('Check: a.test.ts «holds the line»')).toEqual([])
    expect(one('Check: a.test.ts')).toEqual([])
    expect(one('Check: none — only a real forge shows it')).toEqual([])
    expect(one('')).toEqual(['## 2026-12-17 · x · 6→7: no Check: line'])
    expect(one('Check: a.test.ts\nCheck: a.test.ts')).toEqual(['## 2026-12-17 · x · 6→7: two Check: lines'])
    expect(one('Check: none')).toEqual(['## 2026-12-17 · x · 6→7: none needs « — <why>»'])
    expect(one('Check: gone.test.ts «holds the line»')).toEqual(['## 2026-12-17 · x · 6→7: gone.test.ts is not a file'])
    expect(one('Check: a.test.ts «renamed»')).toEqual(['## 2026-12-17 · x · 6→7: «renamed» is not in a.test.ts'])
    expect(one('Check: a.test.ts «holds the line» · b.ts')).toEqual(['## 2026-12-17 · x · 6→7: b.ts is not a file'])
    // A check line in the paragraph's middle still counts; the second lesson is judged on its own.
    expect(lessonProblems(lesson('Check: a.test.ts') + lesson(''), repo)).toEqual(['## 2026-12-17 · x · 6→7: no Check: line'])
  })

  it('every proof names a test that exists', () => {
    const docs = [...files('.agents/specs/*/spec.md'), ...files('.agents/changes/*/proposal.md')]
    expect(docs.length).toBeGreaterThan(0)
    expect(docs.flatMap(proofProblems)).toEqual([])
  })

  it('no test name escapes an apostrophe', () => {
    const named = [...files('src/**/*.test.{ts,tsx}'), ...files('scripts/**/*.test.ts')]
    const escaped = named.flatMap((f) =>
      read(f)
        .split('\n')
        .map((l, i) => [l, i] as const)
        .filter(([l]) => /\b(?:it|test|describe)\(\s*'[^']*\\'/.test(l))
        .map(([, i]) => `${f}:${i + 1}`)
    )
    expect(escaped, 'write the name in double quotes so a spec can cite it verbatim').toEqual([])
  })

  it('secrets stay in main and no folder is called secrets', () => {
    expect(tracked.filter((p) => p.split('/').slice(0, -1).includes('secrets'))).toEqual([])
    const source = files('src/**/*.{ts,tsx}').filter((f) => !isTest(f))
    expect(source.filter((f) => read(f).includes('secrets.bin'))).toEqual(['src/main/credentials/store.ts'])
    const outside = source.filter((f) => !f.startsWith('src/main/'))
    expect(outside.filter((f) => /\breadSecret\b|from ['"][^'"]*\/credentials\//.test(read(f)))).toEqual([])
  })

  it('nothing automatic starts the evals', () => {
    // From disk, not git: a new hook or test is caught before it is staged.
    const automatic = [...files('{.githooks,.claude,.github}/**/*'), ...files('{src,scripts,test}/**/*.test.{ts,tsx}')].filter((p) => p !== 'src/main/rules.test.ts')
    expect(automatic.filter((p) => isFile(p) && read(p).includes('evals/run.mjs'))).toEqual([])
    const scripts = JSON.parse(read('package.json')).scripts as Record<string, string>
    expect(Object.entries(scripts).filter(([, cmd]) => cmd.includes('evals/run'))).toEqual([])
  })

  it('drives attach verified, film only the window and tests use their own tmux', () => {
    const code = [...files('src/**/*.{ts,tsx}'), ...files('scripts/**/*.{mjs,ts}'), ...files('test/**/*.{ts,mts}')].filter((f) => f !== 'src/main/rules.test.ts')
    expect(code.filter((f) => read(f).includes('connectOverCDP'))).toEqual(['scripts/cdp-drive.mjs'])
    // Any line that names screencapture, an argv or a shell string alike, must pass -l (one window).
    const film = code.flatMap((f) => read(f).split('\n').filter((l) => l.includes('screencapture') && !/(^|\s|['"])-l\b/.test(l)).map((l) => `${f}: ${l.trim()}`))
    expect(film).toEqual([])
    const spawns = (f: string): string[] => [...read(f).matchAll(/\(\s*['"`]tmux['"`],\s*\[([^\]\n]*)/g)].map((m) => m[1]!.trim().replace(/"/g, "'"))
    // W1333: test/ holds the split files' harnesses and the leak check; they call tmux like tests do.
    const testSide = code.filter((f) => isTest(f) || f === 'src/main/test-helpers.ts' || f.startsWith('test/'))
    // W1209: these call tmux bare on purpose, to prove the runner refuses them (`-V` reaches no server), and end a broken
    // guard's server inside the test's own temp TMUX_TMPDIR.
    const proves = ["src/main/tmux.test.ts: 'list-sessions'", "src/main/tmux.test.ts: '-V'", "src/main/tmux.test.ts: 'kill-server'"]
    expect(testSide.flatMap((f) => spawns(f).filter((a) => !a.startsWith("'-L'")).map((a) => `${f}: ${a}`)).filter((x) => !proves.includes(x))).toEqual([])
    const mainSide = code.filter((f) => f.startsWith('src/main/') && !testSide.includes(f))
    expect(mainSide.flatMap((f) => spawns(f).filter((a) => !a.startsWith('...tmuxArgs()')).map((a) => `${f}: ${a}`))).toEqual([])
  })

  it('a test that forgets its fake claude meets a refusal', () => {
    const r = spawnSync('claude', ['--version'], { encoding: 'utf8' })
    expect(r.status).toBe(97)
    expect(r.stderr).toContain('the real claude is refused in tests')
  })

  it('the ratchets hold', () => {
    expect((read('src/main/index.ts').match(/\n/g) ?? []).length, 'index.ts grows: move handlers out instead').toBeLessThanOrEqual(869)
    expect(read('src/preload/api.ts').split('{ error: string }').length - 1, 'a bare error shape: give it cant and fix').toBeLessThanOrEqual(23)
    // A queued idea (its proposal still says `Queued:`) is not work on this branch.
    const queued = (name: string): boolean => /^Queued: /m.test(existsSync(at(`.agents/changes/${name}/proposal.md`)) ? read(`.agents/changes/${name}/proposal.md`) : '')
    const changes = existsSync(at('.agents/changes')) ? readdirSync(at('.agents/changes'), { withFileTypes: true }).filter((d) => d.isDirectory() && !queued(d.name)) : []
    expect(changes.length, 'another change rides on this branch').toBeLessThanOrEqual(1)
    const seen = new Map<string, string>()
    const clashes: string[] = []
    // Assumed.tsx next to assumed.ts: one import path, two files on a case-insensitive Mac.
    for (const p of tracked.filter((p) => /^(src|scripts)\//.test(p))) {
      const stem = p.replace(/\.[^/.]+$/, '')
      const k = stem.toLowerCase()
      if (seen.has(k) && seen.get(k) !== stem) clashes.push(`${seen.get(k)} ${p}`)
      seen.set(k, stem)
    }
    expect(clashes).toEqual([])
  })

  it('the split status and agent tests keep every title', () => {
    // W1330: every (file, describe, title) of status.test.ts and agent.test.ts as split by faster-slow-tests; each file in SLOW.
    const frozen = JSON.parse(read('test/split-titles.json')) as [string, string, string][]
    const split = [...files('src/main/status*.test.ts'), ...files('src/main/agent*.test.ts')].sort()
    const rows = split.flatMap((f) => {
      let d = ''
      return read(f)
        .split('\n')
        .flatMap((l): [string, string, string][] => {
          const dm = /^describe\((['"])(.*?)\1/.exec(l)
          if (dm) d = dm[2]!
          const im = /^\s+it(?:\.\w+)?\((['"])(.*?)\1/.exec(l)
          return im ? [[f, d, im[2]!]] : []
        })
    })
    expect(rows).toEqual(frozen)
    const slow = read('vitest.config.ts')
    expect(split.filter((f) => !slow.includes(`'${f}'`))).toEqual([])
  })

  it('the folder of a pane is waited for', () => {
    // On Linux a pane just born is still in the folder of tmux's server for a moment.
    const field = ['pane', 'current', 'path'].join('_')
    const bare = tests().flatMap((f) => read(f).split('\n').flatMap((l, i) => (l.includes(field) && !l.includes('until(') ? [`${f}:${i + 1}`] : [])))
    expect(bare).toEqual([])
  })

  it('no test waits a fixed time', () => {
    const waits = tests().flatMap((f) => fixedWaits(read(f)).map((l) => `${f}:${l}`))
    expect(waits, 'wait for the thing itself: test/wait.ts').toEqual([])
  })

  it('a planted fixed wait is seen', () => {
    // Written in pieces, or this file would be the first one caught.
    const timer = 'setTime' + 'out'
    expect(fixedWaits(`a\n  await new Promise((r) => ${timer}(r, 20))\nb\n${timer}(resolve,\n`)).toEqual([`2: await new Promise((r) => ${timer}(r, 20))`, `4: ${timer}(resolve,`])
    expect(fixedWaits(`import { ${timer} as sleep } from 'node:${'timers'}/promises'`)).toHaveLength(1)
    // Nor does a function around it, or another line, hide it.
    expect(fixedWaits(`${timer}(() => r(), 20)`)).toHaveLength(1)
    expect(fixedWaits(`${timer}(\n  r,\n  20)`)).toEqual([`1: ${timer}(`])
    // A mock that answers late is not a wait: its test moves the clock.
    expect(fixedWaits(`${timer}(() => ok(DIFF), 8000)`)).toEqual([])
    expect(['still(5)', 'await still(600, "x")', 'standstill(5)', 'be still'].map(waitsForNothing)).toEqual([true, true, false, false])
  })

  it('only folder watchers wait for nothing', () => {
    // macOS never says «no more events», so these may wait and see; any other absence has a signal.
    const may = ['src/main/flow/watch.test.ts', 'src/main/subagents.test.ts', 'src/main/test-helpers.ts']
    expect(tests().filter((f) => f !== 'src/main/rules.test.ts' && waitsForNothing(read(f))).sort()).toEqual(may)
  })

  it('status tests cue their panes instead of sleeping', () => {
    // W1332: a pane that must exit or fire later waits on a gate file; `sleep 300` only parks a pane.
    const waits = [...files('src/main/status*.test.ts'), 'test/status-harness.ts'].flatMap((f) =>
      read(f)
        .split('\n')
        .filter((l) => /\bsleep [1-9](?:\.\d+)?(?!\d)/.test(l))
        .map((l) => `${f}: ${l.trim()}`)
    )
    expect(waits).toEqual([])
  })
  /** W1655: every name of a file: its identifiers, and its quoted text that has the shape of one (in a class, each of them). */
  function namesOf(file: string, code: string): string[] {
    if (file.endsWith('.css')) return code.replace(/\/\*[\s\S]*?\*\//g, '').match(/[\p{L}_][\p{L}\d_-]*/gu) ?? []
    const names: string[] = []
    const walk = (node: ts.Node, inClass: boolean): void => {
      if (ts.isIdentifier(node) || ts.isPrivateIdentifier(node)) names.push(node.text)
      else if (ts.isStringLiteralLike(node) || ts.isTemplateHead(node) || ts.isTemplateMiddleOrTemplateTail(node)) {
        if (inClass) names.push(...node.text.split(' '))
        else if (/^[\p{L}\d._:/-]+$/u.test(node.text)) names.push(node.text)
      }
      const isClass = inClass || (ts.isJsxAttribute(node) && node.name.getText() === 'className')
      ts.forEachChild(node, (child) => walk(child, isClass))
    }
    walk(ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : file.endsWith('.mjs') ? ts.ScriptKind.JS : ts.ScriptKind.TS), false)
    return names
  }
  const bare = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  const long = (s: string): string[] => bare(s).toLowerCase().match(/[a-z]{4,}/g) ?? []
  /** The words that only the Spanish texts have. A place in a text, `{like_this}`, is a name and not a word. */
  function spanishWords(): Set<string> {
    const said = (s: string): string[] => long(s.replace(/\{\w+\}/g, ' '))
    const english = new Set(Object.keys(ES).flatMap(said))
    // English too, though no text of ours has them.
    for (const w of ['color', 'media', 'normal', 'decide', 'actual', 'intro', 'ideas', 'lean', 'transcribe', 'revision', 'meta']) english.add(w)
    return new Set(Object.values(ES).flatMap(said).filter((w) => !english.has(w)))
  }
  const isSpanish = (name: string, words: Set<string>): boolean => (bare(name).match(/[A-Z]?[a-z]+|[A-Z]+(?![a-z])/g) ?? []).some((w) => words.has(w.toLowerCase()))

  it('names are in english', () => {
    const words = spanishWords()
    const reads = [
      // The names of before, which are still read (W1653, W1654); `renamed.ts` is only that.
      'src/main/notices.ts: avisos.json',
      'src/main/ui.ts: grafito',
      // For a person: what the photo types in the palette, and how the copy of a skill is called (K50).
      'src/renderer/App.tsx: listado',
      'src/main/skills/trash.ts: -copia',
      // What a person types in Spanish (W1944).
      'src/preload/aside.ts: aparte'
    ]
    const code = tracked.filter((f) => /^(src|resources|scripts)\//.test(f))
    const found = code.flatMap((f) => {
      const inside = /\.(tsx?|m[jt]s|css)$/.test(f) && !f.includes('.test.') && !['src/preload/i18n-es.ts', 'src/main/renamed.ts'].includes(f)
      return [f, ...(inside ? namesOf(f, read(f)) : [])].filter((n) => isSpanish(n, words)).map((n) => `${f}: ${n}`)
    })
    expect(found.filter((x) => !reads.includes(x))).toEqual([])
    expect(Object.keys(ES).filter((k) => (k.match(/\{\w+\}/g) ?? []).some((p) => isSpanish(p, words)))).toEqual([])
  })

  it('a planted spanish name is seen', () => {
    const words = spanishWords()
    const seen = (code: string, file = 'a.tsx'): string[] => namesOf(file, code).filter((n) => isSpanish(n, words))
    expect(seen("const g = 'src/**'\nconst avisos = 1 /** doc */\nconst s = `a ${`b ${1}`}`\nfunction createAvisos() {}")).toEqual(['avisos', 'createAvisos'])
    expect(seen("const diagn\u00f3stico = 1; send('diagn\u00f3stico'); send('atril:avisos:list')")).toEqual(['diagn\u00f3stico', 'diagn\u00f3stico', 'atril:avisos:list'])
    expect(seen("const a = <div className={`mr-row aviso ${x}`} />; const b = <i className={y ? 'uno ajustes' : ''} />; const c = `${x ? 'avisos' : ''}`")).toEqual(['aviso', 'ajustes', 'avisos'])
    expect(seen(".avisos-list > li { color: red } /* aviso */", 'a.css')).toEqual(['avisos-list'])
    // Sentences, comments and patterns are not names.
    expect(seen("// aviso\nconst a = 'Te pregunta: uno'\nconst b = /^aviso/\nconst c = <p>avisos</p>\nconst d = `El aviso ${a}`")).toEqual([])
  })
})
