import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createDrawer } from './bots-draw'
import { setLang } from './lang'
import type { RunOptions, RunResult, Runner } from './run'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

const eye = { x: 40, y: 45, rx: 6, ry: 8, fill: '#1d1d1f' }
const beak = { d: 'M48 55 L52 55 L50 60 Z', fill: '#F2A33A' }
const says = (faces: unknown, over: object = {}): RunResult => ({ code: 0, stdout: JSON.stringify({ is_error: false, structured_output: { faces }, ...over }), stderr: '' })
function claude(reply: () => RunResult | Promise<RunResult> = () => says([{ shapes: [eye, beak] }])) {
  const run = vi.fn<(cmd: string, args: string[], opts?: RunOptions) => Promise<RunResult>>(async () => reply())
  return { run, draw: createDrawer({ run: run as unknown as Runner }) }
}

it('Claude is asked for four faces', async () => {
  const { run, draw } = claude()
  expect(await draw('  un búho con gafas\n')).toEqual({ faces: [[eye, beak]] })
  expect(run).toHaveBeenCalledTimes(1)
  const [cmd, args, opts] = run.mock.calls[0]!
  expect([cmd, args.slice(0, 3), args.some((a) => a.includes('búho'))]).toEqual(['claude', ['-p', '--model', 'sonnet'], false])
  expect(opts).toEqual({ input: 'un búho con gafas', timeoutMs: 120_000, secret: true })
  const number = { type: 'number' }
  const only = (required: string, properties: object): object => ({ type: 'object', additionalProperties: false, required: [required], properties })
  const shape = only('fill', { fill: { type: 'string' }, x: number, y: number, rx: number, ry: number, d: { type: 'string' } })
  const face = only('shapes', { shapes: { type: 'array', minItems: 1, maxItems: 60, items: shape } })
  expect(JSON.parse(args[args.indexOf('--json-schema') + 1]!)).toEqual(only('faces', { faces: { type: 'array', minItems: 4, maxItems: 4, items: face } }))
  expect(args.at(-1)).toContain('four different faces')

  // Nothing is spent on what is no phrase, nor twice at once.
  const none = claude()
  for (const bad of [undefined, 7, '', ' \n', 'a\0b', 'x'.repeat(201)]) expect(await none.draw(bad)).toEqual({ error: 'Escribe en pocas palabras cómo es.', detail: 'argument', fix: 'retry' })
  expect(none.run).not.toHaveBeenCalled()
  let end!: (r: RunResult) => void
  none.run.mockImplementationOnce(() => new Promise((yes) => (end = yes)))
  const first = none.draw('x'.repeat(200))
  expect(await none.draw('otro')).toEqual({ error: 'Ya está dibujando.', detail: 'busy', fix: 'retry' })
  end(says([{ shapes: [eye] }]))
  expect(await first).toEqual({ faces: [[eye]] })
  expect(await none.draw('otro')).toHaveProperty('faces')
  expect(none.run).toHaveBeenCalledTimes(2)
})

it('only shapes come through', async () => {
  const of = async (...faces: unknown[]): Promise<unknown> => claude(() => says(faces)).draw('un búho')
  const one = { shapes: [eye] }
  // What else came with a shape is left behind.
  expect(await of({ shapes: [{ ...eye, onload: 'alert(1)' }, { ...beak, href: 'https://example.com' }], more: 1 })).toEqual({ faces: [[eye, beak]] })
  expect(await of({ shapes: [{ ...eye, ...beak }] })).toEqual({ faces: [[beak]] })
  expect(await of(one, one, one, one, one)).toEqual({ faces: [[eye], [eye], [eye], [eye]] })
  const edges = [{ ...eye, x: -100, y: 200, rx: 0.1, ry: 200 }, { ...beak, d: `M0 0${' '.repeat(1996)}` }]
  expect(await of({ shapes: edges })).toEqual({ faces: [edges] })
  expect(await of({ shapes: Array(60).fill(eye) })).toEqual({ faces: [Array(60).fill(eye)] })
  // A face with one bad shape is not drawn by halves.
  const wrong = [null, 'x', {}, { ...eye, fill: 'red' }, { ...eye, fill: '#fff' }, { ...eye, fill: 'x#1d1d1f' }, { ...eye, fill: '#1d1d1f;' }, { ...eye, fill: 7 }, { ...eye, fill: ['#1d1d1f'] }, { fill: eye.fill }, { ...eye, x: '40' }, { ...eye, y: undefined }, { ...eye, x: -101 }, { ...eye, y: 201 }, { ...eye, rx: 0 }, { ...eye, ry: -1 }, { ...eye, rx: 201 }, { ...beak, d: '' }, { ...beak, d: 'url(#a)' }, { ...beak, d: 'M0 0<' }, { ...beak, d: `M0 0${' '.repeat(1997)}` }, { ...beak, d: 7 }]
  for (const bad of wrong) expect([bad, await of({ shapes: [eye, bad] }, one)]).toEqual([bad, { faces: [[eye]] }])
  for (const bad of [null, 'x', {}, { shapes: 'x' }, { shapes: [] }, { shapes: Array(61).fill(eye) }]) expect([bad, await of(bad, one)]).toEqual([bad, { faces: [[eye]] }])
})

it('a drawing that fails says why', async () => {
  const none = 'Claude no ha devuelto ningún dibujo.'
  for (const [reply, error, detail] of [
    [says([]), none, 'empty'],
    [says([{ shapes: [] }]), none, 'empty'],
    [says('x'), none, 'schema'],
    [{ ...says([]), stdout: 'null' }, none, 'schema'],
    [{ ...says([]), stdout: '{}' }, none, 'schema'],
    [{ ...says([]), stdout: 'nada' }, none, 'json'],
    [says([{ shapes: [eye] }], { is_error: true }), none, 'is_error'],
    [{ ...says([]), code: 124 }, 'Claude no ha contestado a tiempo.', 'timeout'],
    [{ ...says([]), code: 127 }, 'No encuentro Claude Code en este Mac.', 'claude'],
    [{ ...says([]), code: 1 }, 'Claude ha fallado.', 'exit 1']
  ] as const) expect(await claude(() => reply).draw('un búho')).toEqual({ error, detail, fix: 'retry' })
  // After one that breaks, the next is asked.
  const { run, draw } = claude()
  run.mockRejectedValueOnce(new Error('gone'))
  expect(await draw('un búho')).toEqual({ error: 'Claude ha fallado.', detail: 'error', fix: 'retry' })
  expect(await draw('un búho')).toHaveProperty('faces')
})
