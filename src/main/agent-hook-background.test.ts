import { expect, it } from 'vitest'
import { bash, fireIn, stateOf, useHook } from '../../test/hook-harness'

useHook()

const task = (id: string, more: object = {}): object => ({ id, type: 'shell', status: 'running', description: `  Task\n${id} `, command: 'pnpm dev', ...more })
const stop = (background_tasks: unknown): [string, object] => ['Stop', { background_tasks }]
const left = async (...events: [string, object][]): Promise<unknown> => stateOf((await fireIn(events)).session)['background']

it('a stop writes what still runs in the background', async () => {
  const [some, many, none, odd] = await Promise.all([
    left(stop([task('b1'), task('b2', { description: '' }), task('b3', { type: 'subagent' }), task('b4', { status: 'completed' }), task('b5', { type: 'monitor', description: 'x'.repeat(201) }), task('b6', { description: 7, command: '' }), { id: 7 }, null])),
    left(stop(Array.from({ length: 21 }, (_, i) => task(`t${i}`)))),
    left(stop([task('b1')]), stop([])),
    left(stop([task('b1')]), stop('b1'))
  ])
  expect(some).toEqual([{ id: 'b1', type: 'shell', text: 'Task b1' }, { id: 'b2', type: 'shell', text: 'pnpm dev' }, { id: 'b5', type: 'monitor', text: `${'x'.repeat(199)}…` }])
  expect((many as { id: string }[]).map((b) => b.id)).toEqual(Array.from({ length: 20 }, (_, i) => `t${i}`))
  expect([none, odd]).toEqual([undefined, undefined])
}, 90000)

it('the rest of the hooks keep it and a new message drops it', async () => {
  const [kept, dropped] = await Promise.all([left(stop([task('b1')]), bash('ls'), ['PostToolUse', { tool_name: 'Bash' }], ['Notification', { message: 'hi' }]), left(stop([task('b1')]), ['UserPromptSubmit', { prompt: 'go' }])])
  expect(kept).toEqual([{ id: 'b1', type: 'shell', text: 'Task b1' }])
  expect(dropped).toBeUndefined()
}, 90000)
