import { expect, it, vi } from 'vitest'
import { OPS } from './ops'

const work = (id: string, over = {}) => ({ id, repoId: 'shop-web', branch: `fix/${id}`, path: '/Users/me/shop', session: 's', paneId: '%1', baseCommit: 'abc', mode: 'worktree', agent: 'claude', jiraComments: { a: '1' }, alive: true, ...over })
const goes = (answers: Record<string, unknown>) => async (channel: string, ...args: unknown[]) => {
  const a = answers[channel]
  return (typeof a === 'function' ? (a as (...x: unknown[]) => unknown)(...args) : a) as never
}

it('what the phone sees of each work', async () => {
  const wait = { kind: 'question', questions: [], next: 0, idle: false }
  const go = goes({
    'ws:list': [work('a', { title: 'The holidays', createdAt: 7 }), work('b', { alive: false }), work('c', { createdAt: 9 })],
    'status:list': { a: 'needs-you', c: 'working' },
    'activity:latest': { a: { at: 100, kind: 'edit', text: 'Edits cart.ts' } },
    'status:wait': (id: string) => (id === 'a' ? wait : 'asked for nothing'),
    'ui:get': { lang: 'es' }
  })
  expect(await OPS.get('now')!.run(go)).toEqual({
    lang: 'es',
    works: [
      { id: 'a', project: 'shop-web', title: 'The holidays', alive: true, state: 'needs-you', wait, line: 'Edits cart.ts', at: 100 },
      { id: 'b', project: 'shop-web', title: 'fix/b', alive: false, at: 0 },
      { id: 'c', project: 'shop-web', title: 'fix/c', alive: true, state: 'working', at: 9 }
    ]
  })
  const none = { 'ws:list': [], 'status:list': {}, 'activity:latest': {}, 'ui:get': {} }
  expect(await OPS.get('now')!.run(goes(none))).toEqual({ lang: 'en', works: [] })
  expect(await OPS.get('now')!.run(goes({ ...none, 'ws:list': { problem: { error: 'The list is damaged' } } }))).toEqual({ error: 'The list is damaged' })
})

it('an answer to something else is not given', async () => {
  const waits = { kind: 'permission', questions: [], next: 0, idle: false, since: 5, permission: { tool: 'Bash', summary: 'npm i' }, text: undefined }
  const seen = JSON.parse(JSON.stringify(waits)) as object
  const given = vi.fn().mockResolvedValue({ ok: true })
  const answer = (wait: unknown, on: unknown, choice: unknown = { allow: true }) => OPS.get('answer')!.run(goes({ 'status:wait': (id: string) => (id === 'w1' ? wait : null), 'status:answer': given }), ...(['w1', on, choice] as never[]))
  expect(await answer(waits, seen)).toEqual({ ok: true })
  expect(given.mock.calls).toEqual([['w1', { allow: true }]])
  // Reminded of it, it still waits for the same.
  expect(await answer({ ...waits, idle: true }, seen)).toEqual({ ok: true })
  given.mockClear()
  for (const other of [null, { ...waits, since: 6 }, { ...waits, permission: { tool: 'Bash', summary: 'npm i -g' } }, { ...waits, next: 1 }]) expect(await answer(other, seen)).toEqual({ changed: true })
  // Only the name of a tool is not enough to allow it, but it is to refuse.
  const named = { ...waits, permission: { tool: 'WebFetch' } }
  expect(await answer(named, named)).toEqual({ error: expect.stringContaining('nombre de la herramienta') })
  expect(await answer({ kind: 'question', questions: [], next: 0, idle: false }, { kind: 'question', questions: [], next: 0, idle: true })).toEqual({ error: expect.stringContaining('nombre de la herramienta') })
  expect(given).not.toHaveBeenCalled()
  expect(await answer(named, named, { deny: true })).toEqual({ ok: true })

  const { takes } = OPS.get('answer')!
  expect(takes(['w1', {}, {}])).toBe(true)
  for (const no of [[], ['w1'], [1, {}, {}], ['w1', null, {}], ['w1', {}, null], ['w1', 'x', {}], ['w1', {}, 'x'], ['w1', {}, {}, 1]]) expect(takes(no), JSON.stringify(no)).toBe(false)
})
