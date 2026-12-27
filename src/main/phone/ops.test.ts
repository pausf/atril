import { expect, it } from 'vitest'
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
