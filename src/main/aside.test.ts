import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { serveAnswers } from './answers'
import { askAside } from './aside'
import { setLang } from './lang'
import type { RunOptions } from './run'
import { cleanTmp, tmp } from './test-helpers'
import { sessionName } from './tmux'

let home = ''
beforeEach(() => {
  home = tmp()
  process.env['ATRIL_HOME'] = home
  mkdirSync(join(home, 'transcripts'))
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})
const talk = (id: string, ...said: [who: 'user' | 'assistant', text: string][]): void => {
  const file = join(home, `${id}.jsonl`)
  writeFileSync(join(home, 'transcripts', sessionName(id)), file + '\n')
  writeFileSync(file, said.map(([type, text], i) => JSON.stringify({ uuid: `${id}${i}`, timestamp: '2026-12-31T10:00:00.000Z', type, ...(type === 'user' && { origin: { kind: 'human' } }), message: { role: type, content: [{ type: 'text', text }, ...(type === 'assistant' ? [{ type: 'tool_use', id: `t${i}`, name: 'Read', input: {} }] : [])] } }) + '\n').join(''))
}
const says = (structured_output: unknown, more = {}) => ({ code: 0, stdout: JSON.stringify({ structured_output, ...more }), stderr: '' })
const claude = (r: { code: number; stdout: string; stderr: string }) => vi.fn<(cmd: string, args: string[], opts?: RunOptions) => Promise<typeof r>>(async () => r)
const given = (run: ReturnType<typeof claude>): unknown => JSON.parse(run.mock.lastCall![2]!.input!)

it('a question apart goes with the last of the conversation', async () => {
  const run = claude(says({ answer: ' One that… ' }))
  talk('w1', ['user', 'Fix it'], ['assistant', 'Done'])
  const on = new Map<string, (...a: unknown[]) => unknown>()
  serveAnswers({ handle: (name: string, f: never) => void on.set(name, f) } as never, run)
  expect(await on.get('atril:chat:aside')!({}, 'w1', ' What? ')).toEqual({ answer: 'One that…' })
  expect(given(run)).toEqual({ conversation: [{ who: 'person', text: 'Fix it' }, { who: 'agent', text: 'Done' }], question: 'What?' })
  const [cmd, args, opts] = run.mock.lastCall!
  expect([cmd, args[args.indexOf('--model') + 1], args[args.indexOf('--tools') + 1], args.includes('--strict-mcp-config'), opts!.timeoutMs, opts!.secret]).toEqual(['claude', 'sonnet', '', true, 60_000, true])
  expect(JSON.parse(args[args.indexOf('--json-schema') + 1]!)).toEqual({ type: 'object', additionalProperties: false, required: ['answer'], properties: { answer: { type: 'string' } } })
  const told = (): string[] => run.mock.lastCall![1].at(-1)!.split('\n')
  expect(told().map((l) => /^(Your stdin is JSON|Answer only the question|You cannot read the project|Write in Spanish\.$)/.test(l))).toEqual([true, true, true, true])
  setLang('en')
  await askAside('w1', 'What?', run)
  setLang('es')
  expect(told().at(-1)).toBe('Write in English.')
  // The oldest go first, and all of what is left fits exactly.
  talk('w2', ['user', 'old'], ['assistant', 'a'.repeat(7000)], ['user', 'b'.repeat(5000)])
  await askAside('w2', 'What?', run)
  expect(given(run)).toMatchObject({ conversation: [{ text: 'a'.repeat(7000) }, { text: 'b'.repeat(5000) }] })
  talk('w3', ['user', 'x'], ['assistant', 'a'.repeat(7001)], ['user', 'b'.repeat(5000)])
  await askAside('w3', 'What?', run)
  expect(given(run)).toMatchObject({ conversation: [{ text: 'b'.repeat(5000) }] })
  talk('w4', ['user', 'x'], ['assistant', `start${'a'.repeat(11_997)}end`])
  await askAside('w4', 'What?', run)
  expect(given(run)).toEqual({ conversation: [{ who: 'agent', text: `${'a'.repeat(11_997)}end` }], question: 'What?' })
  // One that was never opened, and one whose file is gone.
  writeFileSync(join(home, 'transcripts', sessionName('w6')), join(home, 'gone.jsonl') + '\n')
  for (const id of ['w5', 'w6']) {
    await askAside(id, 'What?', run)
    expect(given(run)).toEqual({ conversation: [], question: 'What?' })
  }
})

it('what cannot be asked is refused and what fails is said', async () => {
  const run = claude(says({ answer: 'x' }))
  for (const q of ['', ' \n', 'x'.repeat(2001)]) expect(await askAside('w1', q, run)).toEqual({ error: 'Una pregunta aparte tiene de 1 a 2000 caracteres.' })
  expect(run).not.toHaveBeenCalled()
  expect(await askAside('w1', ` ${'x'.repeat(2000)} `, run)).toEqual({ answer: 'x' })
  const none = { error: 'Claude no ha contestado.' }
  for (const r of [says({ answer: ' ' }), says({ answer: 7 }), says({}), says(undefined), says({ answer: 'x' }, { is_error: true }), { code: 0, stdout: 'null', stderr: '' }, { code: 0, stdout: 'not json', stderr: '' }]) expect(await askAside('w1', 'What?', claude(r)), r.stdout).toEqual(none)
  expect(await askAside('w1', 'What?', vi.fn(async () => Promise.reject(new Error('x'))))).toEqual(none)
  expect(await askAside('w1', 'What?', claude({ code: 124, stdout: '', stderr: 'private' }))).toEqual({ error: 'Claude no ha contestado a tiempo.' })
})
