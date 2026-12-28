import { readFileSync } from 'node:fs'
import { globSync } from 'node:fs'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { localiseActivity } from './activity-i18n'
import { translate } from './i18n'
import { ES } from './i18n-es'

// Atril's own source: tests, the catalog and the test mock are not shown to anyone.
const files = globSync('src/**/*.{ts,tsx}').filter((f) => !/\.test\.tsx?$|i18n-es\.ts$|mockApi\.ts$|test-helpers\.ts$/.test(f))
const source = files.map((f) => [f, readFileSync(f, 'utf8')] as const)
// Under `pnpm mutate` the files on disk are Stryker's instrumented copies: scanning them measures the instrumentation.
const instrumented = source.some(([, text]) => text.includes('stryMutAct_'))
const KEY = /\b(?:t|translate)\(\s*(?:\w+,\s*)?(['"])((?:\\.|(?!\1).)*)\1/g
const unescape = (s: string): string => s.replace(/\\(.)/g, '$1')

describe('i18n catalog', () => {
  it.skipIf(instrumented)('every text has its spanish', () => {
    const used = new Set<string>()
    const templated: string[] = []
    for (const [file, text] of source) {
      if (/\bt\(\s*`/.test(text)) templated.push(file)
      for (const m of text.matchAll(KEY)) used.add(unescape(m[2]!))
      // What a tool asks leave for is said by the window, which gets it by its key.
      if (file.endsWith('mcp/tools.ts')) for (const m of text.matchAll(/\bask\('([^']+)'/g)) used.add(m[1]!)
    }
    // W1714: what a command does is said by the window too, by its key.
    for (const m of readFileSync('resources/permission.mjs', 'utf8').matchAll(/(?:say: |&& )'([A-Z][^']+)'/g)) used.add(m[1]!)
    const holes = (s: string): string => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join()
    expect(templated, 'a template literal as a t() key').toEqual([])
    expect([...used].filter((k) => !(k in ES)), 'texts with no Spanish entry').toEqual([])
    expect(Object.keys(ES).filter((k) => !used.has(k)), 'catalog entries nothing uses').toEqual([])
    expect(Object.entries(ES).filter(([k, v]) => holes(k) !== holes(v)).map(([k]) => k), 'placeholders that differ').toEqual([])
  })

  it('english is the key and spanish is the catalog', () => {
    expect(translate('es', 'Back to {branch}', { branch: 'main' })).toBe('Volver a main')
    expect(translate('en', 'Back to {branch}', { branch: 'main' })).toBe('Back to main')
    expect(translate('es', 'A text nobody translated')).toBe('A text nobody translated')
    expect(translate('es', 'Not yet translated@@nav')).toBe('Not yet translated')
  })

  it('same english two spanish', () => {
    expect(translate('es', 'Back')).toBe('Volver')
    expect(translate('es', 'Back@@nav')).toBe('Atrás')
    expect(translate('en', 'Back')).toBe('Back')
    expect(translate('en', 'Back@@nav')).toBe('Back')
  })

  it.skipIf(instrumented)('no spanish text skips t', () => {
    const SPANISH = /[áéíóúñüÁÉÍÓÚÑ¿¡«»]/
    const offenders: string[] = []
    for (const [file, text] of source) {
      text.split('\n').forEach((raw, i) => {
        if (/i18n-ignore/.test(raw)) return
        const line = raw
          .replace(KEY, '')
          .replace(/^\s*(\/\/|\*|\/\*).*$/, '')
          .replace(/\s\/\/.*$/, '')
          .replace(/\/\*.*?\*\//g, '')
        if (SPANISH.test(line)) offenders.push(`${file}:${i + 1}: ${raw.trim()}`)
      })
    }
    expect(offenders).toEqual([])
  })

  it.skipIf(instrumented)('no bare jsx text or label skips t', () => {
    // W1306: what t() never sees — JSX text and label attributes written as plain strings. Names and sample inputs stay.
    const KEEP = new Set(['Atril', 'Jira', 'Claude', 'Libretto', 'Worktree', 'In-place', 'tmux ·', 'Kubernetes', 'https://gitlab.com', '.env', '~/code/my-repo', 'https://github.com/acme/shop', 'pnpm run dev'])
    const ATTRS = new Set(['placeholder', 'title', 'aria-label', 'alt', 'label'])
    const bare: string[] = []
    for (const [file, text] of source.filter(([f]) => f.endsWith('.tsx'))) {
      const sf = ts.createSourceFile(file, text, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX)
      const at = (n: ts.Node): string => `${file}:${sf.getLineAndCharacterOfPosition(n.getStart()).line + 1}`
      const visit = (n: ts.Node): void => {
        if (ts.isJsxText(n) && /\p{L}/u.test(n.text) && !KEEP.has(n.text.trim())) bare.push(`${at(n)}: ${n.text.trim()}`)
        if (ts.isJsxAttribute(n) && ATTRS.has(n.name.getText()) && n.initializer && ts.isStringLiteral(n.initializer)) {
          const v = n.initializer.text
          if (/\p{L}/u.test(v) && !KEEP.has(v)) bare.push(`${at(n)}: ${n.name.getText()}="${v}"`)
        }
        ts.forEachChild(n, visit)
      }
      visit(sf)
    }
    expect(bare).toEqual([])
  })

  it('every hook line reads in english, and only a whole line matches', () => {
    const en = (k: string, v?: Record<string, string | number>): string => translate('en', k, v)
    const cases: Array<[string, string]> = [
      ['Esperando a un subagente', 'Waiting for a subagent'],
      ['Esperando a una shell en segundo plano', 'Waiting for a background shell'],
      ['Te pregunta: Claude needs your permission to use Bash', 'Asks you: may it use Bash?'],
      // The anchors: the tool form only for the whole line, never mid-text or across a newline.
      ['x Te pregunta: Claude needs your permission to use Bash', 'x Te pregunta: Claude needs your permission to use Bash'],
      ['Te pregunta: Claude needs your permission to use Bash\nmore', 'Asks you: may it go on?'],
      ['Te pregunta: Claude needs your permission, please', 'Asks you: may it go on?'],
      ['Te pregunta: Claude is waiting for your input now', 'Claude needs you'],
      ['✗ npm test falló', '✗ npm test failed'],
      ['oops ✗ npm test falló', 'oops ✗ npm test falló'],
      ['✗ npm test falló later', '✗ npm test falló later'],
      ['Decidió: seguir', 'Decided: seguir'],
      ['Leyendo a.ts', 'Reading a.ts']
    ]
    expect(cases.map(([es]) => localiseActivity(es, en))).toEqual(cases.map(([, want]) => want))
  })

  it('hook prefixes follow the language', () => {
    const en = (es: string, vars?: Record<string, string | number>): string => translate('en', es, vars)
    const cases: [string, string][] = [
      ['Claude te necesita', 'Claude needs you'],
      ['Claude ha terminado', 'Claude has finished'],
      ['Leyendo src/Ño.php', 'Reading src/Ño.php'],
      ['Editando a.ts', 'Editing a.ts'],
      ['Escribiendo b.ts', 'Writing b.ts'],
      ['Ejecutando vendor/bin/phpunit --filter Días', 'Running vendor/bin/phpunit --filter Días'],
      ['Buscando festivos', 'Searching festivos'],
      ['Lanzando un subagente: T7 festivos', 'Launching a subagent: T7 festivos'],
      ['Te pregunta: ¿Seguimos con la casilla 1?', 'Asks you: ¿Seguimos con la casilla 1?'],
      ['Claude dice: Listo, todo en verde.', 'Claude says: Listo, todo en verde.'],
      ['Le has escrito: sigue', 'You wrote: sigue'],
      ['✗ phpunit --filter X falló', '✗ phpunit --filter X failed'],
      ['✗ algo sin el final', '✗ algo sin el final'],
      ['Una línea cualquiera', 'Una línea cualquiera']
    ]
    for (const [es, out] of cases) expect(localiseActivity(es, en)).toBe(out)
    // In Spanish nothing changes.
    for (const [es] of cases) expect(localiseActivity(es, (k, v) => translate('es', k, v))).toBe(es)
  })
})
