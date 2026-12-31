import { getLang, setLang } from '../lang'
import { homedir } from 'node:os'
import { expect, it, vi } from 'vitest'
import { userHome } from '../paths'
import { judge } from '../../../resources/permission.mjs'
import { OPS } from './ops'

const work = (id: string, over = {}) => ({ id, repoId: 'shop-web', branch: `fix/${id}`, path: '/Users/me/shop', session: 's', paneId: '%1', baseCommit: 'abc', mode: 'worktree', agent: 'claude', jiraComments: { a: '1' }, alive: true, ...over })
const goes = (answers: Record<string, unknown>) => async (channel: string, ...args: unknown[]) => {
  const a = channel === 'subagents:get' && !(channel in answers) ? [] : answers[channel]
  return (typeof a === 'function' ? (a as (...x: unknown[]) => unknown)(...args) : a) as never
}

it('what the phone sees of each work', async () => {
  const wait = { kind: 'question', questions: [], next: 0, idle: false }
  const go = goes({
    'ws:list': [work('a', { title: 'The holidays', createdAt: 7 }), work('b', { alive: false, model: 'opus', effort: 'high' }), work('c', { createdAt: 9, model: 'opus', effort: 'max', permanent: 20 }), work('d', { mode: 'review', model: 'opus' })],
    'status:list': { a: 'needs-you', c: 'working', d: 'paused' },
    'activity:latest': { a: { at: 100, kind: 'edit', text: 'Edits cart.ts' } },
    'status:wait': (id: string) => (id === 'a' || id === 'd' ? wait : null),
    'flow:get': null,
    'ui:get': { lang: 'es' }
  })
  expect(await OPS.get('now')!.run(go)).toEqual({
    lang: 'es',
    bots: [],
    works: [
      { id: 'a', project: 'shop-web', title: 'The holidays', alive: true, state: 'needs-you', wait, line: 'Edits cart.ts', runs: {}, at: 100 },
      { id: 'b', project: 'shop-web', title: 'fix/b', alive: false, runs: { model: 'opus', effort: 'high' }, at: 0 },
      { id: 'c', project: 'shop-web', title: 'fix/c', alive: true, state: 'working', runs: { model: 'opus', effort: 'max', permanent: 20 }, at: 9 },
      // Paused, it waits all the same: what is written to it has to be for that. A review has no model to show.
      { id: 'd', project: 'shop-web', title: 'fix/d', alive: true, state: 'paused', wait, at: 0 }
    ]
  })
  const none = { 'ws:list': [], 'status:list': {}, 'activity:latest': {}, 'ui:get': {} }
  expect(await OPS.get('now')!.run(goes(none))).toEqual({ lang: 'en', works: [], bots: [] })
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

it('always goes through the same door', async () => {
  const wait = { kind: 'permission', questions: [], next: 0, idle: false, since: 5, permission: { tool: 'Bash', summary: 'pnpm test' }, judged: judge('pnpm test') }
  const seen = JSON.parse(JSON.stringify(wait)) as object
  const given = vi.fn().mockResolvedValue({ ok: true })
  const go = (now: unknown) => goes({ 'ws:list': [work('w1')], 'status:list': { w1: 'needs-you' }, 'activity:latest': {}, 'flow:get': null, 'ui:get': {}, 'status:wait': now, 'status:answer': given })
  // What it does goes with it.
  expect(await OPS.get('now')!.run(go(wait))).toMatchObject({ works: [{ wait: { judged: { verdict: 'safe', kind: 'pnpm test' } } }] })
  const always = (now: unknown, command = 'pnpm test') => OPS.get('answer')!.run(go(now), ...(['w1', seen, { always: command }] as never[]))
  expect(await always(wait)).toEqual({ ok: true })
  expect(given.mock.calls).toEqual([['w1', { always: 'pnpm test' }]])
  given.mockClear()
  // Main judges it again and says no; for something else on screen, it is not even asked.
  given.mockResolvedValueOnce({ error: 'This one is always asked' })
  expect(await always(wait)).toEqual({ error: 'This one is always asked' })
  given.mockClear()
  expect(await always({ ...wait, permission: { tool: 'Bash', summary: 'pnpm lint' } })).toEqual({ changed: true })
  expect(await always({ kind: 'permission', questions: [], next: 0, idle: false, since: 5, several: true })).toEqual({ changed: true })
  expect(given).not.toHaveBeenCalled()
})

it('the conversation goes through the same handlers', async () => {
  const asked = vi.fn(async (channel: string) => ({ channel, messages: [] }))
  const run = (op: string, ...args: unknown[]) => OPS.get(op)!.run(asked as never, ...(args as never[]))
  expect(await run('page', 'w1', 'c')).toEqual({ channel: 'chat:page', messages: [] })
  expect(await run('pause', 'w1')).toEqual({ channel: 'status:pause', messages: [] })
  expect(await run('resume', 'w1')).toEqual({ channel: 'status:resume', messages: [] })
  expect(await run('context', 'w1')).toEqual({ channel: 'cost:context', messages: [] })
  expect(await run('compact', 'w1')).toEqual({ channel: 'status:compact', messages: [] })
  expect(asked.mock.calls).toEqual([['chat:page', 'w1', 'c'], ['ws:list'], ['status:pause', 'w1'], ['status:resume', 'w1'], ['cost:context', 'w1'], ['status:compact', 'w1']])

  // PH9: over a question nobody saw, what is written would choose an answer of it.
  const given = vi.fn().mockResolvedValue({ ok: true })
  const write = (wait: unknown, on: unknown) => OPS.get('write')!.run(goes({ 'status:wait': wait, 'status:compose': given }), ...(['w1', on, 'Hi'] as never[]))
  expect(await write(null, null)).toEqual({ ok: true })
  expect(given.mock.calls).toEqual([['w1', 'Hi']])
  expect(await write({ kind: 'question', since: 1 }, null)).toEqual({ changed: true })
  expect(await write(null, { kind: 'question', since: 1 })).toEqual({ changed: true })
  expect(given).toHaveBeenCalledTimes(1)

  const good: [string, unknown[]][] = [['page', ['w', '']], ['pause', ['w']], ['resume', ['w']], ['context', ['w']], ['compact', ['w']], ['write', ['w', null, 'x']], ['write', ['w', {}, 'x']]]
  for (const [op, args] of good) expect(OPS.get(op)!.takes(args), op).toBe(true)
  const bad: [string, unknown[]][] = [['page', ['w']], ['page', ['w', 1]], ['page', ['w', '', '']], ['pause', []], ['pause', [1]], ['resume', ['w', 'x']], ['context', []], ['context', [1]], ['compact', []], ['compact', ['w', 'x']], ['write', [1, null, 'x']], ['write', ['w', 'q', 'x']], ['write', ['w', null, 1]], ['write', ['w', null, 'x', 1]]]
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

it('the commands go to the phone without where the work is', async () => {
  const home = userHome()
  const ran = (command: string, over: object = {}) => ({ name: 'Bash', arg: command, failed: false, command, ...over })
  const lines = (n: number): string => Array.from({ length: n }, (_, i) => `l${i + 1}`).join('\n')
  const steps = [
    ran('one', { out: 'x' }),
    ran('one', { out: 'x', failed: true }),
    { name: 'Read', arg: `${home}/wt/a.ts`, failed: false },
    ran(`cd ${home}/wt && node ${home}/wt/b.mjs ${home}/c`, { out: `${home}/wt/d.ts\n${home}/e`, more: 2 }),
    ran('long', { out: `${lines(9)}`, more: 4, cut: true }),
    ran('wide', { out: `a\n${'y'.repeat(1001)}` }),
    ran('going'),
    // What is no command does not take the place of one.
    { name: 'Read', arg: '', failed: false }
  ]
  const sent = (works: unknown) => OPS.get('page')!.run(goes({ 'ws:list': works, 'chat:page': { messages: [{ id: '1', at: '', kind: 'did', steps }], more: false, cursor: '' } }), ...(['w1', ''] as never[]))
  const bare = { name: 'Bash', arg: '', failed: false }
  const got = (await sent([{ id: 'w0', path: '/other' }, { id: 'w1', path: `${home}/wt` }])) as { messages: { steps: object[] }[] }
  expect(got.messages[0]!.steps).toStrictEqual([
    { ...bare, command: 'one', lost: true },
    { ...bare, failed: true, command: 'one', out: 'x' },
    { name: 'Read', arg: '', failed: false },
    { ...bare, command: 'cd . && node ./b.mjs ~/c', lost: true },
    { ...bare, cut: true, command: 'long', out: lines(9).slice(3), more: 5 },
    { ...bare, command: 'wide', out: 'y'.repeat(1000), more: 1 },
    { ...bare, command: 'going' },
    { name: 'Read', arg: '', failed: false }
  ])
  const near = steps.slice(3, 4)
  steps.splice(0, 9, ...near)
  expect(await sent([{ id: 'w1', path: `${home}/wt` }])).toMatchObject({ messages: [{ steps: [{ out: './d.ts\n~/e', more: 2 }] }] })
  expect(await sent({ problem: { error: 'no' } })).toMatchObject({ messages: [{ steps: [{ command: 'cd ~/wt && node ~/wt/b.mjs ~/c' }] }] })
})

it('what happened goes to the phone without where the work is', async () => {
  const home = userHome()
  const messages = [
    { id: '1', at: '', kind: 'event', what: 'background', text: `Tests in ${home}/wt/a and ${home}/b`, bad: true },
    { id: '2', at: '', kind: 'event', what: 'ran', command: `ls ${home}/wt/src`, text: '' },
    // Cut in main halfway through the home; what only looks like its start stays.
    ...[home.slice(0, -1), '/Users/'].map((end, i) => ({ id: `c${i}`, at: '', kind: 'event', what: 'background', text: `In ${end}` }))
  ]
  expect(await OPS.get('page')!.run(goes({ 'ws:list': [{ id: 'w1', path: `${home}/wt` }], 'chat:page': { messages, more: false, cursor: '' } }), ...(['w1', ''] as never[]))).toStrictEqual({
    messages: [
      { id: '1', at: '', kind: 'event', what: 'background', text: 'Tests in ./a and ~/b', bad: true },
      { id: '2', at: '', kind: 'event', what: 'ran', command: 'ls ./src', text: '' },
      { id: 'c0', at: '', kind: 'event', what: 'background', text: 'In ~' },
      { id: 'c1', at: '', kind: 'event', what: 'background', text: 'In /Users/' }
    ],
    more: false,
    cursor: ''
  })
})

it('a task is started as New task does', async () => {
  const opened = vi.fn().mockResolvedValue({ workspace: { id: 'w9', path: '/p' } })
  const run = (own: boolean, text: string, ui = {}) => OPS.get('start')!.run(goes({ 'ui:get': ui, 'ws:open': opened }), ...([own, 'shop', text] as never[]))
  expect(await run(false, 'Say it in the cart')).toEqual({ work: 'w9' })
  expect(opened.mock.lastCall).toEqual(['shop', 'say-it-in-the-cart', 'claude', 'default', 'Say it in the cart', undefined, false, undefined])
  await run(true, '🎉', { startWith: { model: 'opus', effort: 'high' } })
  expect(opened.mock.lastCall).toEqual(['shop', 'task', 'claude', 'opus', '🎉', undefined, true, 'high'])
  opened.mockResolvedValue({ error: 'Dirty', fix: 'worktree', detail: '/Users/x' })
  expect(await run(false, 'x')).toEqual({ error: 'Dirty', own: true })
  opened.mockResolvedValue({ error: 'Gone', fix: 'settings' })
  expect(await run(false, 'x')).toEqual({ error: 'Gone', own: false })

  const projects = (list: unknown) => OPS.get('projects')!.run(goes({ 'repos:list': list }))
  expect(await projects([{ id: 'shop', path: '/p', health: 'ok', mode: 'worktree' }, { id: 'old', path: '/q', health: 'missing', mode: 'in-place' }])).toEqual([{ id: 'shop', ok: true, own: true }, { id: 'old', ok: false, own: false }])
  expect(await projects({ problem: { error: 'Damaged' } })).toEqual({ error: 'Damaged' })
  expect(OPS.get('start')!.takes([true, 'a', 'b'])).toBe(true)
  for (const no of [[], ['a', 'b'], [1, 'a', 'b'], [true, 'a'], [true, 'a', 1], [true, 'a', 'b', 'c']]) expect(OPS.get('start')!.takes(no), JSON.stringify(no)).toBe(false)
  expect([OPS.get('projects')!.takes([]), OPS.get('projects')!.takes([1])]).toEqual([true, false])
})

it('what was just answered waits no more', async () => {
  const works = [{ id: 'w1', repoId: 'shop', branch: 'a', alive: true, createdAt: 1 }]
  const r = (await OPS.get('now')!.run(goes({ 'ws:list': works, 'status:list': { w1: 'needs-you' }, 'status:wait': null, 'activity:latest': {}, 'ui:get': {} }))) as { works: object[] }
  expect(r.works).toEqual([{ id: 'w1', project: 'shop', title: 'a', alive: true, state: 'working', runs: {}, at: 1 }])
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

const quiet = { 'ws:list': [], 'status:list': {}, 'activity:latest': {}, 'status:wait': null, 'flow:get': null, 'ui:get': {} }

it('now has the bots, and the works come without them', async () => {
  const turn = (over: object) => ({ id: 't', at: 5, by: 'me', text: 'Look at it', state: 'completed', ...over })
  const wait = { id: 'r', kind: 'there', inOpenBot: true }
  const face = { character: 'ghost', colour: 'violet' }
  const long = 'x'.repeat(301)
  const turns = [turn({ state: 'running' }), turn({ state: 'queued' }), turn({ answer: long }), turn({ state: 'failed', answer: 'half', error: 'no key' }), turn({})]
  const bots = [{ id: 'a', name: 'Vigia', face, waits: [wait], turns: [turn({ text: 'before' }), turns[0]] }, ...turns.slice(1).map((x, i) => ({ id: `b${i}`, name: 'B', waits: [], turns: [x] })), { id: 'late', name: 'L', waits: [], turns: [turn({ state: 'queued', text: 'mine' }), turn({ answer: 'routine' })] }, { id: 'z', name: 'Z', waits: [], turns: [] }]
  const got = (await OPS.get('now')!.run(goes({ ...quiet, 'bots:get': { state: 'ok', bots } }))) as { bots: { last?: { words: string } }[] }
  expect(got.bots[0]).toEqual({ id: 'a', name: 'Vigia', face, waits: [wait], last: { state: 'running', words: 'Look at it', at: 5 } })
  expect(got.bots.slice(1).map((b) => b.last?.words)).toEqual(['Look at it', 'x'.repeat(300), 'Ha fallado: no key', 'Ha terminado sin decir nada.', 'mine', undefined])
  expect(got.bots.at(-1)).toEqual({ id: 'z', name: 'Z', waits: [] })
  for (const none of [{ state: 'missing' }, () => Promise.reject(new Error('disk'))]) expect(await OPS.get('now')!.run(goes({ ...quiet, 'ws:list': [work('a')], 'bots:get': none }))).toMatchObject({ bots: [], works: [{ id: 'a' }] })
})

it('the subagents of a work are those of its latest round', async () => {
  const sub = (id: string, startedAt: number, endedAt?: number, description?: string) => ({ id, type: 'Explore', startedAt, ...(endedAt && { endedAt }), ...(description && { description }) })
  const of = async (all: unknown, state = 'working') => ((await OPS.get('now')!.run(goes({ ...quiet, 'ws:list': [work('a')], 'status:list': { a: state }, 'subagents:get': all }))) as { works: { subs?: unknown }[] }).works[0]!.subs
  // One that ended before the round began is of another.
  expect(await of([sub('old', 1, 2), sub('x', 5, 6, 'Reads'), sub('y', 5), sub('z', 7, 8)])).toEqual({ running: 1, more: 0, list: [{ id: 'x', type: 'Explore', ask: 'Reads', done: true }, { id: 'y', type: 'Explore' }, { id: 'z', type: 'Explore', done: true }] })
  const ids = async (all: unknown) => ((r) => [r.list.map((s) => s.id).join(''), r.more, r.running])((await of(all)) as { list: { id: string }[]; more: number; running: number })
  // The ones that run, before the finished; the newest, before the older; as they began.
  expect(await ids([sub('a', 1), sub('b', 2, 3), sub('c', 3, 4), sub('d', 4), sub('e', 5, 6), sub('f', 6, 7)])).toEqual(['adef', 2, 2])
  expect(await ids([sub('a', 1), ...['b', 'c', 'd', 'e'].map((id, i) => sub(id, i + 2, 9))])).toEqual(['acde', 1, 1])
  expect(await ids([...['b', 'c', 'd', 'e'].map((id, i) => sub(id, i + 1, 9)), sub('f', 1)])).toEqual(['cdef', 1, 1])
  expect(await ids(['a', 'b', 'c', 'd', 'e'].map((id, i) => sub(id, i + 1)))).toEqual(['bcde', 1, 5])
  expect(await of([sub('a', 1, 2)])).toBeUndefined()
  expect(await of(() => Promise.reject(new Error('gone')))).toBeUndefined()
  expect(await of([sub('a', 1)], 'idle')).toBeUndefined()
})

it('a bot is answered by its request', async () => {
  const waits = [{ id: 'cmd', kind: 'allow', what: 'command', command: 'ls' }, { id: 'dir', kind: 'allow', what: 'file-change', writes: '/tmp' }, { id: 'net', kind: 'allow', what: 'x', permissions: 'net' }, { id: 'blind', kind: 'allow', what: 'x', reason: 'why' }, { id: 'q', kind: 'ask', questions: [] }]
  const given: unknown[] = []
  const go = goes({ 'bots:get': { state: 'ok', bots: [{ id: 'other', name: 'O', waits: [], turns: [] }, { id: 'b', name: 'B', waits, turns: [] }] }, 'bots:allow': (...a: unknown[]) => (given.push(a), { ok: true }), 'bots:answer': (...a: unknown[]) => (given.push(a), { ok: true }) })
  const allow = (...args: unknown[]) => OPS.get('bot-allow')!.run(go, ...(args as never[]))
  for (const id of ['cmd', 'dir', 'net']) expect(await allow(true, 'b', id)).toEqual({ ok: true })
  // No is always no.
  expect(await allow(false, 'b', 'blind')).toEqual({ ok: true })
  expect(given.splice(0)).toEqual([['b', 'cmd', true], ['b', 'dir', true], ['b', 'net', true], ['b', 'blind', false]])
  expect(await allow(true, 'b', 'blind')).toEqual({ error: expect.stringMatching(/Mac/) })
  for (const [bot, id] of [['b', 'gone'], ['b', 'q'], ['nobody', 'cmd']]) expect(await allow(true, bot, id)).toEqual({ error: 'Eso ya no espera respuesta.' })
  expect(given).toEqual([])
  expect(await OPS.get('bot-answer')!.run(go, ...([{ q1: ['Yes'] }, 'b', 'q'] as never[]))).toEqual({ ok: true })
  expect(given).toEqual([['b', 'q', { q1: ['Yes'] }]])

  const takes = (op: string, ...args: unknown[]) => OPS.get(op)!.takes(args)
  expect([takes('bot-answer', { a: ['x', 'y'], b: [] }, 'b', 'q'), takes('bot-answer', {}, 'b', 'q'), takes('bot-allow', true, 'b', 'q'), takes('bot-allow', false, 'b', 'q')]).toEqual([true, true, true, true])
  expect([takes('bot-answer', null, 'b', 'q'), takes('bot-answer', { a: 'x' }, 'b', 'q'), takes('bot-answer', { a: [1] }, 'b', 'q'), takes('bot-answer', { a: ['x'], b: [1] }, 'b', 'q'), takes('bot-answer', { a: ['x'] }, 'b'), takes('bot-allow', 'yes', 'b', 'q'), takes('bot-allow', true, 'b')]).toEqual(Array.from({ length: 7 }, () => false))
})

const does = (op: string, go: ReturnType<typeof goes>, ...args: string[]): Promise<unknown> => OPS.get(op)!.run(go, ...(args as never[]))
it('a team goes with what each one did, and nothing of where', async () => {
  const home = homedir()
  const path = `${home}/code/shop`
  const steps = Array.from({ length: 45 }, (_, n) => ({ name: 'Read', arg: `${path}/src/${n}.ts` }))
  const team = vi.fn(() => [
    { id: 'old', type: 'Explore', ask: `Look at ${path}/src and ${home}/notes`, steps, said: `Done in ${path}/a.ts` },
    { id: 'run', type: 'Plan', ask: 'Plan it', steps: [{ name: 'Bash', arg: 'pnpm test' }], said: '' }
  ])
  const go = goes({
    'ws:list': [work('x', { path: `${path}/src` }), work('w', { path })],
    'subagents:get': [
      { id: 'old', type: 'Explore', startedAt: 9, endedAt: 12, description: `Read ${path}/src` },
      { id: 'lost', type: 'general-purpose', startedAt: 20, endedAt: 21, description: 'No transcript' },
      { id: 'bare', type: 'Plan', startedAt: 3 },
      { id: 'run', type: 'Plan', startedAt: 5, description: 'Plan' }
    ],
    'subagents:team': team
  })
  const got = (await does('team', go, 'w')) as { id: string; steps: unknown[] }[]
  expect(got.map((m) => m.id)).toEqual(['run', 'bare', 'lost', 'old'])
  expect(got[0]).toEqual({ id: 'run', type: 'Plan', startedAt: 5, ask: 'Plan', prompt: 'Plan it', steps: [{ name: 'Bash', arg: 'pnpm test' }], count: 1, said: '' })
  expect(got[1]).toEqual({ id: 'bare', type: 'Plan', startedAt: 3, ask: '', prompt: '', steps: [], count: 0, said: '' })
  expect(got[2]).toMatchObject({ endedAt: 21, ask: 'No transcript', prompt: '', count: 0 })
  expect(got[3]).toMatchObject({ ask: 'Read ./src', prompt: 'Look at ./src and ~/notes', count: 45, said: 'Done in ./a.ts' })
  expect([got[3]!.steps.length, got[3]!.steps[0], got[3]!.steps[39]]).toEqual([40, { name: 'Read', arg: 'src/5.ts' }, { name: 'Read', arg: 'src/44.ts' }])
  // Of a work that is no more, what there is.
  expect(await does('team', go, 'gone')).toHaveLength(4)
  const damaged = goes({ 'ws:list': { problem: { error: 'x' } }, 'subagents:get': [], 'subagents:team': [] })
  expect(await does('team', damaged, 'w')).toEqual([])
})

it("a bot's conversation is read and written in", async () => {
  const turns = Array.from({ length: 31 }, (_, n) => ({ id: String(n), text: 'x', by: 'me', at: n, state: 'completed', answer: 'y' }))
  const face = { character: 'ghost', colour: 'blue' }
  const waits = [{ id: 'r', kind: 'allow', what: 'command', command: 'ls' }]
  const send = vi.fn(() => ({ ok: true }))
  const all = { state: 'ok', bots: [{ id: 'a', name: 'Ada', face, label: 'Pagos', icon: 'credit-card', waits, turns, more: 1 }, { id: 'b', name: 'Otto', waits: [], turns: [] }] }
  const go = goes({ 'bots:get': all, 'bots:send': send })
  expect(await does('bot', go, 'a')).toEqual({ id: 'a', name: 'Ada', face, label: 'Pagos', icon: 'credit-card', waits, turns: turns.slice(1) })
  expect(await does('bot', go, 'b')).toEqual({ id: 'b', name: 'Otto', waits: [], turns: [] })
  expect(await does('bot', go, 'c')).toEqual({ gone: true })
  expect(await does('bot', goes({ 'bots:get': { ...all, state: 'closed' } }), 'a')).toEqual({ error: 'OpenBot está cerrado, o ningún bot deja entrar a Atril.' })
  expect(await does('bot-say', go, 'a', 'Hola')).toEqual({ ok: true })
  expect(send.mock.calls).toEqual([['a', 'Hola']])
})

it("a new bot goes through the window's door", async () => {
  const quiet = { 'ws:list': [], 'status:list': {}, 'activity:latest': {}, 'ui:get': {} }
  const next = { name: 'Lince', text: 'look', face: { character: 'ghost', colour: 'blue' }, label: 'Pagos', icon: 'credit-card' }
  const now = async (bots: unknown) => {
    const { asks, next: waits } = (await does('now', goes({ ...quiet, 'bots:get': bots }))) as { asks?: true; next?: object }
    return [asks, waits]
  }
  expect([await now({ state: 'ok', bots: [] }), await now({ state: 'off' }), await now({ state: 'missing', installed: true })]).toEqual([[true, undefined], [true, undefined], [true, undefined]])
  expect([await now({ state: 'missing' }), await now({ state: 'missing', next }), await now({ state: 'ok', bots: [], next })]).toEqual([[undefined, undefined], [true, next], [true, next]])
  const door = vi.fn(() => ({ ok: true }))
  const go = goes({ 'bots:new': door, 'bots:forget-new': door, 'bots:guess': door })
  const draft = { name: 'Lince', text: 'look' }
  expect(await does('bot-new', go, draft as never)).toEqual({ ok: true })
  await does('bot-forget', go)
  await does('bot-guess', go, 'Look at it')
  expect(door.mock.calls).toEqual([[draft], [], ['Look at it']])
  const takes = (op: string, ...args: unknown[]): boolean => OPS.get(op)!.takes(args)
  expect([takes('bot-new', draft), takes('bot-new', 'x'), takes('bot-new', null), takes('bot-new', draft, 1), takes('bot-forget'), takes('bot-forget', 'x'), takes('bot-guess', 'x'), takes('bot-guess', 1)]).toEqual([true, false, false, false, true, false, true, false])
})

it('a team goes with the branch each one made', async () => {
  const entries = ['a', 'b'].map((id, n) => ({ id, type: 'Plan', startedAt: 9 - n }))
  const got = await does('team', goes({ 'ws:list': [work('w')], 'subagents:get': entries, 'subagents:team': [{ id: 'a', ask: '', steps: [], said: '', branch: 'feat/a' }, { id: 'b', ask: '', steps: [], said: '' }] }), 'w')
  expect(got).toStrictEqual([
    { id: 'a', type: 'Plan', startedAt: 9, ask: '', prompt: '', steps: [], count: 0, said: '', branch: 'feat/a' },
    { id: 'b', type: 'Plan', startedAt: 8, ask: '', prompt: '', steps: [], count: 0, said: '' }
  ])
})

const pod = (name: string, state: string, over: object = {}) => ({ ns: 'shop', name, state, reason: '', restarts: 0, since: '2026-12-28T09:00:00Z', container: 'app', before: false, ...over })
const report = (entries: [string, string][], over: object = {}) => ({ change: 'c', criteria: [{ id: 'W1', text: 'The cart says it' }, { id: 'W2', text: 'And the mail' }], entries: entries.map(([id, status]) => ({ id, status, note: '', steps: [] })), at: 1, target: null, targets: [], note: null, branch: 'b', head: 'h', ...over })
const window = { pct: 34, resetsAt: '2026-12-28T20:00:00Z' }
const MORE = {
  'ws:list': [work('a'), work('b', { merged: true }), work('c'), work('d', { alive: false }), work('r', { mode: 'review' })],
  'status:list': { a: 'working', c: 'done' },
  'flow:get': (id: string) => (id === 'c' ? { stage: 'landed' } : { stage: 'build' }),
  'qa:status': (id: string) => ({ live: id === 'a' }),
  'qa:report': (id: string) => ({ a: report([['W1', 'pass'], ['W2', 'fail']]), b: report([['W1', 'pass']]), c: report([]), d: report([['W1', 'untested']]) })[id] ?? null,
  'notices:list': [{ id: '1', read: false }, { id: '2', read: true }, { id: '3', read: false }],
  'pods:clusters': { names: ['one', 'two'], current: 'one' },
  'pods:list': { pods: [pod('x', 'down'), pod('y', 'well'), pod('z', 'well'), pod('w', 'starting')], only: false },
  'ui:get': {},
  'usage:last': { fiveHour: window, sevenDay: { pct: 41, resetsAt: null } }
}
const more = (over: Record<string, unknown> = {}) => OPS.get('more')!.run(goes({ ...MORE, ...over })) as Promise<Record<string, unknown>>

it('more answers part by part', async () => {
  const well = {
    notices: { unread: 2 },
    tests: { works: 3, pass: 2, fail: 1 },
    // Tried now, merged, landed, and one that nobody runs; a review is not on the board.
    board: { at: { a: 'test', b: 'done', c: 'test', d: 'test' } },
    plan: { now: window, week: { pct: 41, resetsAt: null } }
  }
  expect(await more()).toEqual(well)
  expect((await more({ 'qa:status': null, 'qa:report': null }))['board']).toEqual({ at: { a: 'doing', b: 'done', c: 'test', d: 'doing' } })
  expect((await more({ 'qa:report': null }))['tests']).toEqual({ works: 0, pass: 0, fail: 0 })
  expect((await more({ 'usage:last': { fiveHour: window, sevenDay: window, stale: { since: 5 } } }))['plan']).toEqual({ now: window, week: window, since: 5 })

  // Each one fails alone, in its words and without where things are.
  const no = (words: string) => () => Promise.reject(new Error(words))
  const home = userHome()
  expect(await more({ 'notices:list': no(`${home}/x is damaged`) })).toEqual({ ...well, notices: { why: '~/x is damaged' } })
  expect(await more({ 'qa:report': no('no report') })).toEqual({ ...well, tests: { why: 'no report' }, board: { at: { a: 'test', b: 'done', c: 'test', d: 'doing' } } })
  expect((await more({ 'qa:status': no('x'), 'flow:get': no('y') }))['board']).toEqual({ at: { a: 'doing', b: 'done', c: 'doing', d: 'test' } })
  expect(await more({ 'ws:list': { problem: { error: 'The list is damaged' } } })).toEqual({ ...well, tests: { why: 'The list is damaged' }, board: { why: 'The list is damaged' } })
  expect(await more({ 'usage:last': { error: 'Not signed in', detail: 'code 44', fix: 'claude' } })).toEqual({ ...well, plan: { why: 'Not signed in' } })

  // The cluster chosen in Atril, else that of kubectl, else none.
  const listed = vi.fn<(cluster: string) => unknown>(() => MORE['pods:list'])
  const pods = async (over: object) => OPS.get('pods-count')!.run(goes({ ...MORE, 'pods:list': listed, ...over }))
  expect(await pods({ 'ui:get': { podsCluster: 'two' } })).toEqual({ well: 2, down: 1 })
  await pods({ 'ui:get': { podsCluster: 'gone' } })
  await pods({})
  expect(listed.mock.calls).toEqual([['two'], ['one'], ['one']])
  listed.mockClear()
  expect(await pods({ 'pods:clusters': { names: ['one'], current: null } })).toEqual({ none: 'No hay ningún clúster elegido: elígelo en Atril, en tu Mac.' })
  expect(await pods({ 'pods:clusters': { trouble: 'no-cluster', detail: `${home}/.kube` } })).toEqual({ none: 'kubectl todavía no tiene ningún clúster.' })
  expect(await pods({ 'pods:clusters': { trouble: 'no-kubectl', detail: '' } })).toEqual({ none: 'Este Mac no tiene kubectl.' })
  expect(await pods({ 'pods:clusters': { trouble: 'other', detail: 'x' } })).toEqual({ why: 'No he podido leer kubectl.' })
  expect(listed).not.toHaveBeenCalled()
  listed.mockReturnValue({ trouble: 'silent', detail: `${home}/.kube` })
  expect(await pods({})).toEqual({ why: 'one no responde.' })
  for (const op of ['more', 'pods-count']) expect([OPS.get(op)!.takes([]), OPS.get(op)!.takes(['x'])]).toEqual([true, false])
})

it('two phones share one reading, and a cluster that is slow keeps nothing else waiting', async () => {
  vi.useFakeTimers()
  try {
    let land: (r: unknown) => void = () => undefined
    const listed = vi.fn(() => new Promise((done) => (land = done)))
    const seen = vi.fn(() => [])
    const slow = { 'pods:list': listed, 'notices:list': seen }
    const count = (over: object = slow) => OPS.get('pods-count')!.run(goes({ ...MORE, ...over }))
    const [one, two] = await Promise.all([more(slow), more(slow)])
    expect([one === two, one['notices'], seen.mock.calls.length, listed.mock.calls.length]).toEqual([true, { unread: 0 }, 1, 0])
    const settled = vi.fn()
    const both = Promise.all([count(), count()])
    void both.then(settled)
    await vi.advanceTimersByTimeAsync(14_999)
    expect([listed.mock.calls.length, settled.mock.calls.length]).toEqual([1, 0])
    await vi.advanceTimersByTimeAsync(1)
    const late = { why: 'Tarda demasiado en responder.' }
    expect(await both).toEqual([late, late])
    // Asked again, by the summary or by the list, while kubectl goes on: the same one.
    const again = count()
    const list = OPS.get('pods')!.run(goes({ ...MORE, ...slow }))
    await vi.advanceTimersByTimeAsync(0)
    expect(listed).toHaveBeenCalledTimes(1)
    land(MORE['pods:list'])
    expect(await again).toEqual({ well: 2, down: 1 })
    expect(await list).toMatchObject({ cluster: 'one' })
    expect(vi.getTimerCount()).toBe(0)
    void count()
    await vi.advanceTimersByTimeAsync(0)
    expect(listed).toHaveBeenCalledTimes(2)
    land(MORE['pods:list'])
    await vi.advanceTimersByTimeAsync(0)
  } finally {
    vi.useRealTimers()
  }
})

it('a work stopped by the limit says until when', async () => {
  const wait = { kind: 'turn-end', why: 'limit', until: '2026-12-29T15:00:00.000Z', questions: [], next: 0, idle: false }
  const go = goes({ 'ws:list': [work('a')], 'status:list': { a: 'needs-you' }, 'status:wait': wait, 'activity:latest': {}, 'flow:get': null, 'ui:get': {} })
  expect(((await OPS.get('now')!.run(go)) as { works: { wait?: { until?: string } }[] }).works[0]!.wait!.until).toBe(wait.until)
})

it('the lists go without where things are', async () => {
  const home = userHome()
  const run = (op: string, over: Record<string, unknown> = {}, ...args: unknown[]) => OPS.get(op)!.run(goes({ ...MORE, ...over }), ...(args as never[]))
  const works = [work('a', { path: `${home}/wt/a`, title: 'The cart' }), work('c', { path: `${home}/wt/c` }), work('r', { mode: 'review' })]

  const notice = (id: string, over: object) => ({ id, kind: 'done', at: Number(id), read: true, title: 'SHOP-1', ...over })
  const sent = (await run('notices', {
    'ws:list': works.toReversed(),
    'notices:list': [
      notice('4', { kind: 'pod', title: 'payments', vars: { cluster: 'shop', ns: 'pay', of: 'Deployment/payments', reason: 'OOMKilled', looks: 'The cart keeps every order' } }),
      notice('1', { kind: 'review', title: 'Sizes', url: 'https://github.com/acme/shop/pull/1', project: 'acme/shop' }),
      notice('3', { read: false, workspaceId: 'a', detail: `Claude dice: See ${home}/wt/a/x.ts and ${home}/y.ts` }),
      notice('2', { kind: 'ask', detail: 'Te pregunta: Claude needs your permission to use Bash' }),
      notice('0', { workspaceId: 'gone', detail: `Claude dice: See ${home}/wt/gone/src/x.ts and https://a.test/b/c` })
    ]
  })) as object[]
  expect(sent).toStrictEqual([
    { id: '4', at: 4, read: true, tag: 'Pod caído', words: 'payments se ha caído', detail: 'Se quedó sin memoria · pay · shop. The cart keeps every order' },
    { id: '3', at: 3, read: false, tag: 'Ha terminado su turno', words: 'SHOP-1 ha terminado su turno', detail: 'Claude dice: See ./x.ts and ~/y.ts', work: 'a' },
    { id: '2', at: 2, read: true, tag: 'Te pide permiso', words: 'SHOP-1 te pregunta', detail: 'Te pregunta: ¿Puede usar Bash?' },
    { id: '1', at: 1, read: true, tag: 'Te piden revisión', words: 'Sizes', mr: 'https://github.com/acme/shop/pull/1' },
    { id: '0', at: 0, read: true, tag: 'Ha terminado su turno', words: 'SHOP-1 ha terminado su turno', detail: 'Claude dice: See …/x.ts and https://a.test/b/c', work: 'gone' }
  ])
  // A work with no report, or with an empty one, has no tests to tell.
  for (const none of [null, { criteria: [], entries: [], target: null }]) expect(await run('tests', { 'qa:report': none })).toEqual([])
  const many = Array.from({ length: 60 }, (_, i) => notice(`${i}`, {}))
  expect(((await run('notices', { 'notices:list': many, 'ws:list': { problem: { error: 'x' } } })) as { id: string }[]).map((n) => n.id)).toEqual(many.map((n) => n.id).reverse().slice(0, 50))
  const marked = vi.fn(() => many)
  expect(await run('read-notices', { 'notices:markRead': marked }, ['1', '2'])).toBe(true)
  expect(marked).toHaveBeenCalledWith(['1', '2'])
  const { takes } = OPS.get('read-notices')!
  expect([takes([['a']]), takes([[]]), takes([]), takes(['a']), takes([[1]]), takes([['a'], 'b'])]).toEqual([true, true, false, false, false, false])

  expect(await run('pods', { 'pods:list': { pods: [pod('x', 'down', { reason: 'CrashLoopBackOff', restarts: 3 }), pod('y', 'well')], only: true } })).toStrictEqual({
    cluster: 'one',
    pods: [{ ns: 'shop', name: 'x', state: 'down', words: 'Se reinicia sin parar', restarts: 3 }, { ns: 'shop', name: 'y', state: 'well', words: 'Bien', restarts: 0 }]
  })
  expect(await run('pods', { 'pods:clusters': { names: [], current: null } })).toHaveProperty('none')
  await expect(run('pods', { 'pods:list': { trouble: 'signed-out', detail: `${home}/.kube` } })).rejects.toThrow('Tu sesión en one ha caducado.')

  const chrome = { key: 'chrome:web', platform: 'chrome', dir: 'web', command: `cd ${home}`, others: [{ platform: 'ios', on: true }, { platform: 'android', on: false }] }
  const tests = await run('tests', {
    'ws:list': works,
    'qa:report': (id: string) =>
      id === 'a'
        ? report([], { entries: [{ id: 'W1', status: 'pass', note: '', steps: [{ text: 'x', shot: 'a.png' }] }, { id: 'W2', status: 'fail', note: `Not in ${home}/wt/a/mail.ts`, steps: [] }, { id: 'W9', status: 'untested', note: '', steps: [] }], target: chrome })
        : id === 'c' ? report([['W1', 'pass']]) : report([])
  })
  expect(tests).toStrictEqual([
    { work: 'a', title: 'The cart', project: 'shop-web', on: ['chrome', 'ios'], entries: [{ id: 'W2', status: 'fail', text: 'And the mail', note: 'Not in ./mail.ts' }, { id: 'W9', status: 'untested', text: '', note: '' }, { id: 'W1', status: 'pass', text: 'The cart says it', note: '' }] },
    { work: 'c', title: 'fix/c', project: 'shop-web', on: [], entries: [{ id: 'W1', status: 'pass', text: 'The cart says it', note: '' }] }
  ])
  for (const op of ['notices', 'pods', 'tests']) expect([OPS.get(op)!.takes([]), OPS.get(op)!.takes(['x'])], op).toEqual([true, false])
})

const lineOf = async (state: string, text: string, lang: 'en' | 'es'): Promise<string | undefined> => {
  const was = getLang()
  setLang(lang)
  const now = (await OPS.get('now')!.run(goes({ 'ws:list': [work('a')], 'status:list': { a: state }, 'activity:latest': { a: { at: 1, kind: 'asks', text } }, 'status:wait': state === 'needs-you' ? { kind: 'question', questions: [], next: 0, idle: false } : null, 'flow:get': null, 'subagents:list': [], 'ui:get': { lang } }))) as { works: { line?: string }[] }
  setLang(was)
  return now.works[0]!.line
}
it('an answered work says it works on the phone', async () => {
  expect([await lineOf('working', 'Te pregunta: ¿Sí?', 'es'), await lineOf('needs-you', 'Te pregunta: ¿Sí?', 'es')]).toEqual(['Trabajando', 'Te pregunta: ¿Sí?'])
})
it('the phone reads the line in its language', async () => {
  expect([await lineOf('done', 'Claude dice: **ya** está', 'en'), await lineOf('done', 'Claude dice: **ya** está', 'es')]).toEqual(['Claude says: ya está', 'Claude dice: ya está'])
})
