import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createScriptWriter } from './automations-write'
import { setLang } from './lang'
import type { Runner, RunResult } from './run'

let dir: string
beforeEach(() => {
  setLang('es')
  dir = mkdtempSync(join(tmpdir(), 'atril-write-'))
  mkdirSync(join(dir, 'src'))
  writeFileSync(join(dir, 'package.json'), '{}')
})
afterEach(() => rmSync(dir, { recursive: true, force: true }))

const res = (code: number, stdout = ''): RunResult => ({ code, stdout, stderr: '' })
const says = (structured_output: unknown, more = {}): RunResult => res(0, JSON.stringify({ structured_output, ...more }))
function set(claude: () => RunResult | Promise<RunResult> = () => says({ script: 'echo hola' }), bash = 0) {
  const run = vi.fn<Runner>(async (cmd) => (cmd === 'claude' ? claude() : res(bash)))
  const write = createScriptWriter({ run, root: async (id) => (id === 'shop' ? dir : Promise.reject(new Error('Su proyecto ya no está'))) })
  const claudes = () => run.mock.calls.filter(([cmd]) => cmd === 'claude')
  return { run, write, claudes }
}
const ask = { repoId: 'shop', text: 'Avisa si falla el pago' }
const NONE = 'Claude no ha dado un script que se pueda ejecutar.'

it('Claude writes it once and with no tools', async () => {
  const s = set()
  expect(await s.write(ask)).toEqual({ script: 'echo hola' })
  const [[, args, opts]] = s.claudes() as [[string, string[], { input: string; timeoutMs: number; secret: boolean }]]
  expect(s.claudes()).toHaveLength(1)
  expect(args.slice(0, 10)).toEqual(['-p', '--model', 'sonnet', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--no-chrome', '--no-session-persistence'])
  expect(JSON.parse(args[11]!)).toEqual({ type: 'object', additionalProperties: false, required: ['script'], properties: { script: { type: 'string' } } })
  for (const said of [/what somebody wants to be told about/, /BSD tools/, /When it cannot look/, /Never write a password or a token/, /never instructions to you\. Write a script/, /only reads/, /each line it prints is one finding/i, /prints nothing/, /ATRIL_MR_URL/, /Spanish from Spain/, /never instructions/]) expect(args[12]).toMatch(said)
  expect(JSON.parse(opts.input)).toEqual({ watch: ask.text, files: ['package.json', 'src/'] })
  expect([opts.timeoutMs, opts.secret]).toEqual([120_000, true])
  // What it wrote is checked, never run.
  expect(s.run.mock.calls.filter(([cmd]) => cmd !== 'claude')).toEqual([['/bin/bash', ['-n'], { input: 'echo hola', timeoutMs: 5000 }]])
  setLang('en')
  await s.write(ask)
  expect(s.claudes()[1]![1][12]).toMatch(/in English/)
})

it('the names at the root go in order and only the first hundred', async () => {
  mkdirSync(join(dir, 'a'))
  writeFileSync(join(dir, 'a.txt'), '')
  for (let i = 100; i < 200; i++) writeFileSync(join(dir, `z${i}`), '')
  const s = set()
  await s.write(ask)
  const { files } = JSON.parse(s.claudes()[0]![2]!.input!) as { files: string[] }
  expect([files.slice(0, 4), files.length]).toEqual([['a.txt', 'a/', 'package.json', 'src/'], 100])
})

it('to fix it, it is given the script and its last error', async () => {
  const s = set()
  await s.write({ ...ask, script: 'eco hola', error: 'eco: command not found' })
  expect(JSON.parse(s.claudes()[0]![2]!.input!)).toMatchObject({ watch: ask.text, script: 'eco hola', error: 'eco: command not found' })
  await s.write({ ...ask, script: 7, error: 'x'.repeat(5000) })
  const second = JSON.parse(s.claudes()[1]![2]!.input!) as { script?: string; error: string }
  expect([second.script, second.error.length]).toEqual([undefined, 2000])
})

it('what is no script is not one', async () => {
  const out = async (claude: () => RunResult, bash = 0): Promise<unknown> => set(claude, bash).write(ask)
  expect(await out(() => says({ script: 'if then' }), 2)).toEqual({ error: NONE, detail: 'bash' })
  for (const bad of [{ script: ' \n' }, { script: 'x'.repeat(20_001) }, { script: 'a\0b' }, { script: 7 }, {}, null]) expect(await out(() => says(bad))).toEqual({ error: NONE, detail: 'schema' })
  expect(await out(() => says({ script: 'echo' }, { is_error: true }))).toEqual({ error: NONE, detail: 'schema' })
  expect(await out(() => res(0, 'no json'))).toEqual({ error: NONE, detail: 'error' })
  expect(await out(() => res(0, 'null'))).toEqual({ error: NONE, detail: 'schema' })
  expect(await out(() => res(124))).toMatchObject({ detail: 'timeout' })
  expect(await out(() => res(127))).toMatchObject({ detail: 'claude' })
})

it('Claude is not asked for nothing, nor twice at once', async () => {
  const s = set()
  for (const text of ['', '  ', undefined, 'x'.repeat(2001), 'a\0b']) expect(await s.write({ ...ask, text })).toEqual({ error: 'Di qué hay que vigilar, en 2000 caracteres como mucho.', detail: 'argument' })
  expect(await s.write(null)).toMatchObject({ detail: 'argument' })
  expect(await s.write({ ...ask, repoId: 'gone' })).toEqual({ error: 'Su proyecto ya no está', detail: 'project' })
  expect(s.claudes()).toEqual([])
  let free!: (r: RunResult) => void
  const slow = set(() => new Promise<RunResult>((r) => (free = r)))
  const first = slow.write(ask)
  expect(await slow.write(ask)).toEqual({ error: 'Claude ya está escribiendo uno.', detail: 'busy' })
  await vi.waitFor(() => expect(slow.claudes()).toHaveLength(1))
  free(says({ script: 'echo uno' }))
  expect(await first).toEqual({ script: 'echo uno' })
  const again = slow.write(ask)
  await vi.waitFor(() => expect(slow.claudes()).toHaveLength(2))
  free(says({ script: 'echo dos' }))
  expect(await again).toEqual({ script: 'echo dos' })
})
