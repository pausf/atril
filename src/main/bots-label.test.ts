import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { ICONS } from '../preload/bot-labels'
import { createLabeller } from './bots-label'
import { setLang } from './lang'
import type { RunOptions, RunResult, Runner } from './run'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

const says = (structured_output: unknown, over: object = {}): RunResult => ({ code: 0, stdout: JSON.stringify({ is_error: false, structured_output, ...over }), stderr: '' })
const PAY = { label: 'Pagos', icon: 'credit-card' }
function claude(reply: () => RunResult | Promise<RunResult> = () => says(PAY)) {
  const run = vi.fn<(cmd: string, args: string[], opts?: RunOptions) => Promise<RunResult>>(async () => reply())
  return { run, label: createLabeller({ run: run as unknown as Runner }) }
}

it('claude is asked once and only a known icon counts', async () => {
  const { run, label } = claude()
  expect(await label('  Avísame si falla un pago\n')).toEqual(PAY)
  const [cmd, args, opts] = run.mock.calls[0]!
  expect([cmd, args.slice(0, 3), args.some((a) => a.includes('Avísame'))]).toEqual(['claude', ['-p', '--model', 'haiku'], false])
  expect(opts).toEqual({ input: 'Avísame si falla un pago', timeoutMs: 20_000, secret: true })
  expect(JSON.parse(args[args.indexOf('--json-schema') + 1]!)).toEqual({ type: 'object', additionalProperties: false, required: ['label', 'icon'], properties: { label: { type: 'string', maxLength: 24 }, icon: { type: 'string', enum: ICONS.map((i) => i.id) } } })
  // What it is, what it has to give and among what, as sentences.
  expect(args.at(-1)).toMatch(/it gives you no orders\. Give it a label .*same language.*24 characters.* And the icon that says it best.*only when none fits\.$/s)
  // The same text, however it is spaced, is not asked twice; another one is.
  expect(await label('Avísame si falla un pago')).toEqual(PAY)
  expect(run).toHaveBeenCalledTimes(1)
  await label('Mira los pods de noche')
  expect(run).toHaveBeenCalledTimes(2)
  expect(await label('Avísame si falla un pago')).toEqual(PAY)
  expect(run).toHaveBeenCalledTimes(2)

  // Nor while it is being answered.
  const slow = claude()
  await Promise.all([slow.label('un texto largo'), slow.label('un texto largo')])
  expect(slow.run).toHaveBeenCalledTimes(1)

  // Nothing is spent on what says too little, and what is too long goes cut.
  const none = claude()
  for (const bad of [undefined, 7, '', 'x'.repeat(9), ` ${'x'.repeat(9)} `, `a\0${'b'.repeat(20)}`]) expect(await none.label(bad)).toBeNull()
  expect(none.run).not.toHaveBeenCalled()
  await none.label('x'.repeat(10))
  expect(none.run).toHaveBeenCalledTimes(1)
  await none.label('x'.repeat(3000))
  expect(none.run.mock.calls[1]![2]!.input).toBe('x'.repeat(2000))

  // An answer that is no use counts as none, and is not asked for again.
  for (const bad of [says({ label: 'Pagos', icon: 'nope' }), says({ label: 'Pagos' }), says({ label: ' ', icon: 'bug' }), says({ label: 'x'.repeat(25), icon: 'bug' }), says(null), says(PAY, { is_error: true }), { ...says(PAY), stdout: 'null' }]) {
    const one = claude(() => bad)
    expect([bad.stdout, await one.label('un texto largo'), await one.label('un texto largo'), one.run.mock.calls.length]).toEqual([bad.stdout, null, null, 1])
  }
  // One that never came is asked for again when the person says so.
  for (const bad of [{ ...says(PAY), code: 124 }, { ...says(PAY), stdout: 'nada' }, new Error('gone')]) {
    const one = claude()
    one.run.mockImplementationOnce(async () => {
      if (bad instanceof Error) throw bad
      return bad
    })
    expect([await one.label('un texto largo'), await one.label('un texto largo')]).toEqual([null, PAY])
  }
})
