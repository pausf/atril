import { homedir } from 'node:os'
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
    'ws:list': [work('a', { title: 'The holidays', createdAt: 7 }), work('b', { alive: false }), work('c', { createdAt: 9 }), work('d')],
    'status:list': { a: 'needs-you', c: 'working', d: 'paused' },
    'activity:latest': { a: { at: 100, kind: 'edit', text: 'Edits cart.ts' } },
    'status:wait': (id: string) => (id === 'a' || id === 'd' ? wait : null),
    'flow:get': null,
    'ui:get': { lang: 'es' }
  })
  expect(await OPS.get('now')!.run(go)).toEqual({
    lang: 'es',
    works: [
      { id: 'a', project: 'shop-web', title: 'The holidays', alive: true, state: 'needs-you', wait, line: 'Edits cart.ts', at: 100 },
      { id: 'b', project: 'shop-web', title: 'fix/b', alive: false, at: 0 },
      { id: 'c', project: 'shop-web', title: 'fix/c', alive: true, state: 'working', at: 9 },
      // Paused, it waits all the same: what is written to it has to be for that.
      { id: 'd', project: 'shop-web', title: 'fix/d', alive: true, state: 'paused', wait, at: 0 }
    ]
  })
  const none = { 'ws:list': [], 'status:list': {}, 'activity:latest': {}, 'ui:get': {} }
  expect(await OPS.get('now')!.run(goes(none))).toEqual({ lang: 'en', works: [] })
  expect(await OPS.get('now')!.run(goes({ ...none, 'ws:list': { problem: { error: 'The list is damaged' } } }))).toEqual({ error: 'The list is damaged' })
})

it('the step of each work, without git at every look', async () => {
  vi.useFakeTimers()
  try {
    const flow = vi.fn((id: string): unknown => ({ p: { stage: 'build', checklist: { closed: 1, total: 3 } }, q: { stage: 'plan' }, r: { stage: 'no-libretto' }, s: { stage: 'spec', checklist: { closed: 0, total: 0 } }, t: null })[id])
    const answers: Record<string, unknown> = {
      'ws:list': ['p', 'q', 'r', 's', 't', 'u'].map((id) => work(id, id === 'q' ? { merged: true } : {})),
      'status:list': { p: 'working' },
      'activity:latest': { p: { at: 1, kind: 'edit', text: 'One' } },
      'status:wait': null,
      'flow:get': (id: string) => (id === 'u' ? Promise.reject(new Error('git')) : flow(id)),
      'ui:get': { reviewed: { p: 'abc' } }
    }
    const look = async () => ((await OPS.get('now')!.run(goes(answers))) as { works: Record<string, unknown>[] }).works.map(({ id, step, accepted, merged }) => ({ id, step, accepted, merged }))
    expect(await look()).toEqual([{ id: 'p', step: { stage: 'build', parts: { closed: 1, total: 3 } }, accepted: true }, { id: 'q', step: { stage: 'plan' }, merged: true }, { id: 'r' }, { id: 's', step: { stage: 'spec' } }, { id: 't' }, { id: 'u' }])
    expect(flow).toHaveBeenCalledTimes(5)
    // Nothing new: what it was, for a while.
    vi.advanceTimersByTime(29_999)
    expect((await look())[0]!.step).toEqual({ stage: 'build', parts: { closed: 1, total: 3 } })
    expect(flow).toHaveBeenCalledTimes(5)
    for (const [key, value] of [['activity:latest', { p: { at: 2, kind: 'edit', text: 'One' } }], ['activity:latest', { p: { at: 2, kind: 'edit', text: 'Two' } }], ['status:list', { p: 'done' }]] as const) {
      flow.mockClear()
      answers[key] = value
      await look()
      expect(flow.mock.calls).toEqual([['p']])
    }
    flow.mockClear()
    vi.advanceTimersByTime(1)
    await look()
    expect(flow.mock.calls.map((c) => c[0])).toEqual(['q', 'r', 's', 't'])
  } finally {
    vi.useRealTimers()
  }
})

it('what a work has changed', async () => {
  const line = (n: number, kind = 'context') => ({ kind, new: n, text: `${n}` })
  const listed = vi.fn(() => [{ path: 'a.ts', status: 'M', added: 1, removed: 0, at: 99 }])
  expect(await OPS.get('changes')!.run(goes({ 'code:list': listed }), ...(['w1'] as never[]))).toEqual([{ path: 'a.ts', status: 'M', added: 1, removed: 0 }])
  expect(listed).toHaveBeenCalledWith('w1')

  const read = async (got: unknown) => {
    const asked = vi.fn(() => got)
    const said = await OPS.get('file')!.run(goes({ 'code:file': asked }), ...(['w1', 'a.ts'] as never[]))
    expect(asked).toHaveBeenCalledWith('w1', 'a.ts')
    return said
  }
  const lines = Array.from({ length: 30 }, (_, i) => line(i, i === 0 || i === 10 || i === 14 ? 'added' : i === 29 ? 'removed' : 'context'))
  expect(((await read({ lines })) as { lines: { new: number }[] }).lines.map((l) => l.new)).toEqual([0, 1, 2, 3, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 26, 27, 28, 29])
  expect(await read({ lines: [line(1)], more: 'x' })).toEqual({ lines: [] })
  expect(await read({ lines: [], binary: true })).toEqual({ lines: [], binary: true })
  expect(await read({ lines: [], cut: true })).toEqual({ lines: [], cut: true })
  expect(await read(null)).toEqual({ gone: true })
  expect([OPS.get('changes')!.takes(['w']), OPS.get('changes')!.takes([]), OPS.get('file')!.takes(['w', 'a']), OPS.get('file')!.takes(['w']), OPS.get('file')!.takes(['w', 1])]).toEqual([true, false, true, false, false])
})

it('a repo is found and downloaded', async () => {
  const run = (op: string, answers: Record<string, unknown>, ...args: string[]) => OPS.get(op)!.run(goes(answers), ...(args as never[]))
  const asked = vi.fn((): unknown => ({ repos: [{ name: 'acme/shop', url: 'https://github.com/acme/shop', sshUrl: 'git@github.com:acme/shop', at: '2026-12-01' }] }))
  expect(await run('repos', { 'open:repos': asked }, 'github')).toEqual({ repos: [{ name: 'acme/shop', url: 'https://github.com/acme/shop', at: '2026-12-01' }] })
  expect(asked).toHaveBeenCalledWith('github')
  expect(await run('repos', { 'open:repos': { unconnected: true } }, 'gitlab')).toEqual({ unconnected: true })
  expect(await run('repos', { 'open:repos': { error: 'GitLab says no', detail: 'https://git.acme.dev 500', fix: 'retry' } }, 'gitlab')).toEqual({ error: 'GitLab says no' })

  // Where the Mac puts them, and nothing of where that is.
  const cloned = vi.fn((): unknown => ({ id: 'shop' }))
  expect(await run('open', { 'open:clone': cloned }, 'https://github.com/acme/shop')).toEqual({ id: 'shop' })
  expect(cloned).toHaveBeenCalledWith('https://github.com/acme/shop', null)
  cloned.mockReturnValue({ error: `${homedir()}/work/shop is taken, not ${homedir()}/x`, detail: 'fatal', command: "git clone x '/Users/me/shop'" })
  expect(await run('open', { 'open:clone': cloned }, 'x')).toEqual({ error: '~/work/shop is taken, not ~/x' })

  const found = vi.fn(() => [])
  expect(await run('find', { 'files:find': found }, 'cart')).toEqual([])
  expect(found).toHaveBeenCalledWith('cart')
  const read = vi.fn(() => ({ text: 'x' }))
  expect(await run('read', { 'files:read': read }, '~/a')).toEqual({ text: 'x' })
  expect(read).toHaveBeenCalledWith('~/a')
  for (const op of ['repos', 'open', 'find', 'read']) expect([['a'], [], [1], ['a', 'b']].map((a) => OPS.get(op)!.takes(a)), op).toEqual([true, false, false, false])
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
  // One that allows with nothing waited for.
  expect(await answer(null, null)).toEqual({ error: expect.stringContaining('nombre de la herramienta') })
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

it('the conversation goes through the same handlers', async () => {
  const asked = vi.fn(async (channel: string) => ({ channel, messages: [] }))
  const run = (op: string, ...args: unknown[]) => OPS.get(op)!.run(asked as never, ...(args as never[]))
  expect(await run('page', 'w1', 'c')).toEqual({ channel: 'chat:page', messages: [] })
  expect(await run('pause', 'w1')).toEqual({ channel: 'status:pause', messages: [] })
  expect(await run('resume', 'w1')).toEqual({ channel: 'status:resume', messages: [] })
  expect(asked.mock.calls).toEqual([['chat:page', 'w1', 'c'], ['status:pause', 'w1'], ['status:resume', 'w1']])

  // PH9: over a question nobody saw, what is written would choose an answer of it.
  const given = vi.fn().mockResolvedValue({ ok: true })
  const write = (wait: unknown, on: unknown) => OPS.get('write')!.run(goes({ 'status:wait': wait, 'status:compose': given }), ...(['w1', on, 'Hi'] as never[]))
  expect(await write(null, null)).toEqual({ ok: true })
  expect(given.mock.calls).toEqual([['w1', 'Hi']])
  expect(await write({ kind: 'question', since: 1 }, null)).toEqual({ changed: true })
  expect(await write(null, { kind: 'question', since: 1 })).toEqual({ changed: true })
  expect(given).toHaveBeenCalledTimes(1)

  const good: [string, unknown[]][] = [['page', ['w', '']], ['pause', ['w']], ['resume', ['w']], ['write', ['w', null, 'x']], ['write', ['w', {}, 'x']]]
  for (const [op, args] of good) expect(OPS.get(op)!.takes(args), op).toBe(true)
  const bad: [string, unknown[]][] = [['page', ['w']], ['page', ['w', 1]], ['page', ['w', '', '']], ['pause', []], ['pause', [1]], ['resume', ['w', 'x']], ['write', [1, null, 'x']], ['write', ['w', 'q', 'x']], ['write', ['w', null, 1]], ['write', ['w', null, 'x', 1]]]
  for (const [op, args] of bad) expect(OPS.get(op)!.takes(args), `${op} ${JSON.stringify(args)}`).toBe(false)
})

it('nothing says where things are on the Mac', async () => {
  const page = (p: unknown) => OPS.get('page')!.run(goes({ 'chat:page': p }), ...(['w1', ''] as never[]))
  const home = '/Users/me/.atril'
  const sent = await page({
    messages: [
      { id: '1', at: '', kind: 'person', text: `Look\n\n- ${home}/given/a/plan.md\n- ./docs/b.md`, shots: [`${home}/1.png`] },
      { id: '2', at: '', kind: 'person', text: 'Only words' },
      { id: '3', at: '', kind: 'did', steps: [{ name: 'Read', arg: `${home}/wt/a.ts`, failed: true }], shots: [`${home}/2.png`] },
      { id: '4', at: '', kind: 'agent', text: 'Done\n\n- ./docs/plan.md' },
      { id: '5', at: '', kind: 'cut' }
    ],
    more: true,
    cursor: 'c'
  })
  expect(sent).toStrictEqual({
    messages: [
      { id: '1', at: '', kind: 'person', text: 'Look\n\n- ./plan.md\n- ./b.md', shots: [''] },
      { id: '2', at: '', kind: 'person', text: 'Only words' },
      { id: '3', at: '', kind: 'did', steps: [{ name: 'Read', arg: '', failed: true }], shots: [''] },
      { id: '4', at: '', kind: 'agent', text: 'Done\n\n- ./docs/plan.md' },
      { id: '5', at: '', kind: 'cut' }
    ],
    more: true,
    cursor: 'c'
  })
  expect(await page({ unreadable: `${home}/x.jsonl` })).toEqual({ unreadable: '' })
})

it('a task is started as New task does', async () => {
  const opened = vi.fn().mockResolvedValue({ workspace: { id: 'w9', path: '/p' } })
  const run = (own: boolean, text: string, ui = {}) => OPS.get('start')!.run(goes({ 'ui:get': ui, 'ws:open': opened }), ...([own, 'shop', text] as never[]))
  expect(await run(false, 'Say it in the cart')).toEqual({ work: 'w9' })
  expect(opened.mock.lastCall).toEqual(['shop', 'say-it-in-the-cart', 'claude', 'default', 'Say it in the cart', false, false, undefined])
  await run(true, '🎉', { startWith: { model: 'opus', effort: 'high' } })
  expect(opened.mock.lastCall).toEqual(['shop', 'task', 'claude', 'opus', '🎉', false, true, 'high'])
  opened.mockResolvedValue({ error: 'Dirty', fix: 'worktree', detail: '/Users/x' })
  expect(await run(false, 'x')).toEqual({ error: 'Dirty', own: true })
  opened.mockResolvedValue({ error: 'Gone', fix: 'settings' })
  expect(await run(false, 'x')).toEqual({ error: 'Gone', own: false })

  const projects = (list: unknown) => OPS.get('projects')!.run(goes({ 'repos:list': list }))
  expect(await projects([{ id: 'shop', path: '/p', health: 'ok' }, { id: 'old', path: '/q', health: 'missing' }])).toEqual([{ id: 'shop', ok: true }, { id: 'old', ok: false }])
  expect(await projects({ problem: { error: 'Damaged' } })).toEqual({ error: 'Damaged' })
  expect(OPS.get('start')!.takes([true, 'a', 'b'])).toBe(true)
  for (const no of [[], ['a', 'b'], [1, 'a', 'b'], [true, 'a'], [true, 'a', 1], [true, 'a', 'b', 'c']]) expect(OPS.get('start')!.takes(no), JSON.stringify(no)).toBe(false)
  expect([OPS.get('projects')!.takes([]), OPS.get('projects')!.takes([1])]).toEqual([true, false])
})

it('what was just answered waits no more', async () => {
  const works = [{ id: 'w1', repoId: 'shop', branch: 'a', alive: true, createdAt: 1 }]
  const r = (await OPS.get('now')!.run(goes({ 'ws:list': works, 'status:list': { w1: 'needs-you' }, 'status:wait': null, 'activity:latest': {}, 'ui:get': {} }))) as { works: object[] }
  expect(r.works).toEqual([{ id: 'w1', project: 'shop', title: 'a', alive: true, state: 'working', at: 1 }])
})

it('the merge requests, with the scores there are', async () => {
  const lists = { connected: ['github'], mine: [{ url: 'a' }, { url: 'b' }], review: [{ url: 'c' }], following: [{ url: 'd' }], more: {}, errors: [] }
  const scoreOf = vi.fn(() => ({ a: { state: 'done', score: { ai: { risk: 4 } } }, b: { state: 'running' }, c: { state: 'none' } }))
  const score = vi.fn()
  expect(await OPS.get('mrs')!.run(goes({ 'mr:list': lists, 'mr:scoreOf': scoreOf, 'mr:score': score }))).toStrictEqual({ lists, scores: { a: { ai: { risk: 4 } } } })
  expect(scoreOf.mock.calls).toEqual([[['a', 'b', 'c']]])
  expect(score).not.toHaveBeenCalled()
})

it('an MR with what is said in it', async () => {
  const mr = (page: unknown, said: unknown) => OPS.get('mr')!.run(goes({ 'mr:page': (u: string) => u === 'u' && page, 'mr:threads': (u: string) => u === 'u' && said }), ...(['u'] as never[]))
  const said = { threads: [], more: false }
  expect(JSON.parse(JSON.stringify(await mr({ files: [], reviewers: [], head: 'h', contract: 'Long' }, said)))).toEqual({ page: { files: [], reviewers: [], head: 'h' }, said })
  expect(await mr({ error: 'No' }, said)).toMatchObject({ page: { error: 'No' }, said })
  expect(await mr({ files: [], reviewers: [] }, { error: 'Nor this' })).toMatchObject({ page: { files: [] }, said: { error: 'Nor this' } })
})

it('only what was on screen goes to the forge', async () => {
  const asked = vi.fn(async () => ({ done: true }))
  const run = (op: string, ...args: unknown[]) => OPS.get(op)!.run(asked as never, ...(args as never[]))
  for (const [op, ...args] of [['reply', 'u', 'th', 'Yes'], ['suggest', 'u', 'th', ''], ['approve', 'u', 'h']] as [string, ...string[]][]) {
    expect(await run(op, ...args)).toEqual({ done: true })
    const { takes } = OPS.get(op)!
    expect(takes(args), op).toBe(true)
    for (const no of [[], args.slice(1), [...args, 'x'], [...args, true], args.map((a, i) => (i ? a : 7))]) expect(takes(no), `${op} ${JSON.stringify(no)}`).toBe(false)
  }
  expect(asked.mock.calls).toEqual([
    ['mr:reply', 'u', 'th', 'Yes'],
    ['mr:suggest', 'u', 'th', ''],
    ['mr:approve', 'u', 'h', true]
  ])
  expect(OPS.get('mr')!.takes(['u'])).toBe(true)
  for (const no of [[], [1], ['u', 'x']]) expect(OPS.get('mr')!.takes(no)).toBe(false)
  expect(OPS.get('mrs')!.takes([])).toBe(true)
  expect(OPS.get('mrs')!.takes(['x'])).toBe(false)
})
