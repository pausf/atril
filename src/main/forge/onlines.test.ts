import type { IpcMain } from 'electron'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { SecretStore } from '../credentials/store'
import { setLang } from '../lang'
import type { Runner } from '../run'
import { sendText } from '../tmux'
import { createLenses } from './lenses'
import { serveTalk } from './talk'
import { createThreads } from './threads'

beforeEach(() => setLang('es'))
afterEach(() => setLang('es'))

const store = { hasSecret: async () => ({ stored: true, account: 'ana' }), readSecret: async (f: string) => (f === 'gitlab' ? { site: 'https://git.example.com', token: 'x' } : { token: 'x' }) } as unknown as SecretStore
const GH = 'https://github.com/acme/web/pull/41'
const GL = 'https://git.example.com/acme/web/-/merge_requests/7'
const targets: Record<string, { forge: 'github' | 'gitlab'; ref: string; author: string }> = {
  [GH]: { forge: 'github', ref: '/repos/acme/web/pulls/41', author: 'leo' },
  [`${GH}2`]: { forge: 'github', ref: '/repos/acme/web/pulls/412', author: 'leo' },
  [GL]: { forge: 'gitlab', ref: '/projects/7/merge_requests/7', author: 'leo' }
}
const note = (o: object = {}) => ({ head: 'h1', file: 'src/b.ts', oldFile: 'src/a.ts', line: 12, body: 'Mejor así', ...o })

function forge(o: { head?: string; status?: number; fail?: boolean } = {}) {
  const posts: Array<{ path: string; body: unknown }> = []
  const fetchImpl = vi.fn(async (url: URL, init: RequestInit = {}) => {
    if (o.fail) throw new TypeError('fetch failed')
    if (init.method === 'POST') {
      posts.push({ path: url.pathname, body: JSON.parse(String(init.body)) })
      return new Response('{}', { status: o.status ?? 201 })
    }
    const head = o.head ?? 'h1'
    return new Response(JSON.stringify({ head: { sha: head }, diff_refs: { base_sha: 'b0', start_sha: 's0', head_sha: head } }))
  })
  const { commentLine } = createThreads({ store, target: (u) => targets[u], fetchImpl: fetchImpl as unknown as typeof fetch })
  return { posts, fetchImpl, commentLine }
}

it('a comment lands on its line once', async () => {
  const f = forge()
  expect(await f.commentLine(GH, note())).toEqual({ posted: true })
  expect(await f.commentLine(GL, note())).toEqual({ posted: true })
  // GitLab wants both numbers for a line the change does not touch.
  expect(await f.commentLine(GL, note({ old: 9 }))).toEqual({ posted: true })
  const position = { position_type: 'text', base_sha: 'b0', start_sha: 's0', head_sha: 'h1', old_path: 'src/a.ts', new_path: 'src/b.ts', new_line: 12 }
  expect(f.posts).toEqual([
    { path: '/repos/acme/web/pulls/41/comments', body: { body: 'Mejor así', commit_id: 'h1', path: 'src/b.ts', line: 12, side: 'RIGHT' } },
    { path: '/api/v4/projects/7/merge_requests/7/discussions', body: { body: 'Mejor así', position } },
    { path: '/api/v4/projects/7/merge_requests/7/discussions', body: { body: 'Mejor así', position: { ...position, old_line: 9 } } }
  ])

  // Nothing is posted for another head, an MR that is not listed, or an empty or endless comment.
  for (const url of [GH, GL]) {
    const other = forge({ head: 'h2' })
    expect(await other.commentLine(url, note())).toEqual({ error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.' })
    expect(other.posts).toEqual([])
  }
  const none = forge()
  expect(await none.commentLine('https://github.com/x/y/pull/1', note())).toEqual({ error: 'Esta MR ya no está en la lista: actualiza' })
  for (const body of [' \n', 'x'.repeat(60_001)]) expect(await none.commentLine(GH, note({ body }))).toEqual({ error: 'Escribe un comentario de hasta 60.000 caracteres' })
  expect(none.fetchImpl).not.toHaveBeenCalled()
  expect(await none.commentLine(GH, note({ body: 'x'.repeat(60_000) }))).toEqual({ posted: true })

  // The forge refuses the line, breaks or is not there.
  for (const status of [400, 422]) expect(await forge({ status }).commentLine(GH, note())).toEqual({ error: 'La forja no aceptó un comentario en esa línea' })
  expect(await forge({ status: 500 }).commentLine(GH, note())).toHaveProperty('error', expect.stringContaining('GitHub'))
  expect(await forge({ fail: true }).commentLine(GL, note())).toHaveProperty('error', expect.stringContaining('GitLab'))
  // Without a token, or with one that cannot be read, Settings; a fault of Atril's own is not told as the forge's.
  const settings = { error: 'Conecta GitHub o GitLab en Ajustes', fix: 'settings' }
  for (const readSecret of [async () => null, async () => ({ site: 'x' }), async () => Promise.reject(new Error('llavero'))]) {
    const { commentLine } = createThreads({ store: { ...store, readSecret } as unknown as SecretStore, target: (u) => targets[u], fetchImpl: none.fetchImpl as unknown as typeof fetch })
    expect(await commentLine(GL, note())).toEqual(settings)
  }
  const broken = createThreads({ store, target: () => ({ ...targets[GL]!, get ref(): string { throw new RangeError('atril') } }), fetchImpl: none.fetchImpl as unknown as typeof fetch })
  await expect(broken.commentLine(GL, note())).rejects.toThrow('atril')
})

function agents(o: { branch?: string; send?: 'sent' | 'gone' } = {}) {
  const typed: string[] = []
  const lenses = createLenses({
    store,
    run: vi.fn(async () => ({ code: 0, stdout: 'git@github.com:acme/web.git', stderr: '' })),
    queue: vi.fn(),
    target: (u: string) => ({ ...targets[u]!, project: 'acme/web', branch: 'feat/x' }),
    listed: () => true,
    post: vi.fn(),
    threads: vi.fn(),
    ...AGENTS(o.branch ?? 'feat/x'),
    send: vi.fn(async (_id: string, text: string) => (typed.push(text), o.send ?? 'sent'))
  } as unknown as Parameters<typeof createLenses>[0])
  return { typed, lenses }
}
const AGENTS = (branch: string) => ({ workspaces: async () => [{ id: 'w1', branch, path: '/w', alive: true }] })

it('a note on a line goes to the agent once', async () => {
  const a = agents()
  const one = { file: 'src/b.ts', from: 12, to: 12, code: '  const «x» = “1”', words: 'Ponle\n\n «otro»  nombre ' }
  expect(await a.lenses.fixLines(GH, one)).toEqual({ sent: 'feat/x' })
  expect(await a.lenses.fixLines(GH, { ...one, to: 14, code: 'y'.repeat(700) })).toEqual({ sent: 'feat/x' })
  expect(a.typed).toEqual(['En src/b.ts, línea 12: «const "x" = "1"». Ponle "otro" nombre', `En src/b.ts, líneas 12-14: «${'y'.repeat(600)}». Ponle "otro" nombre`])
  // Two presses at once type once; without words, nothing.
  const both = await Promise.all([a.lenses.fixLines(GH, one), a.lenses.fixLines(GH, one)])
  expect(both).toEqual([{ sent: 'feat/x' }, { error: 'Ya se está enviando a ese trabajo' }])
  // Each MR on its own.
  expect(await Promise.all([a.lenses.fixLines(GH, one), a.lenses.fixLines(`${GH}2`, one)])).toEqual([{ sent: 'feat/x' }, { sent: 'feat/x' }])
  expect(await a.lenses.fixLines(GH, { ...one, words: 'x'.repeat(4000) })).toEqual({ sent: 'feat/x' })
  for (const words of [' ', 'x'.repeat(4001)]) expect(await a.lenses.fixLines(GH, { ...one, words })).toEqual({ error: 'Escribe qué quieres que haga, en 4.000 caracteres como mucho' })
  expect(a.typed).toHaveLength(6)
  expect(await agents({ branch: 'other' }).lenses.fixLines(GH, one)).toEqual({ error: 'No hay un único trabajo de esta MR abierto en Atril.', none: true })
  expect(await agents({ send: 'gone' }).lenses.fixLines(GH, one)).toHaveProperty('error')
})

it('nothing in the code acts on the terminal', async () => {
  const a = agents()
  await a.lenses.fixLines(GH, { file: 'src/\x1bb.ts', from: 1, to: 1, code: 'a\x1b[A\x03\x15rm -rf x', words: 'Mira\x04 esto' })
  // The terminal's own door drops them, whoever calls; both when tmux types it and when it has to paste it.
  for (const code of [0, 1]) {
    const run = vi.fn<Runner>(async (_cmd, args) => ({ code: args.includes('-l') ? code : 0, stdout: '', stderr: 'client is read-only' }))
    expect(await sendText('%1', a.typed[0]!, run)).toBe(true)
    const [typed, pasted] = [run.mock.calls.find((c) => c[1].includes('-l'))![1].at(-1), run.mock.calls.find((c) => c[2]?.input)?.[2]?.input]
    expect([typed, pasted]).toEqual(['En src/b.ts, línea 1: «a[Arm -rf x». Mira esto', code ? typed : undefined])
  }
})

it('main takes a note on a line only whole', async () => {
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const d = { read: vi.fn(), reply: vi.fn(), resolve: vi.fn(), suggest: vi.fn(), react: vi.fn(), fixThread: vi.fn(), commentLine: vi.fn(async () => ({ posted: true as const })), fixLines: vi.fn(async () => ({ sent: 'b' })), applyChange: vi.fn(), approve: vi.fn(), newMr: {} as never, looks: {} as never }
  serveTalk({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as unknown as Pick<IpcMain, 'handle'>, d)
  const call = (ch: string, ...a: unknown[]) => on.get(`atril:mr:${ch}`)!({}, ...a)
  expect(await call('commentLine', 'u', note())).toEqual({ posted: true })
  expect(await call('commentLine', 'u', { ...note({ old: 3 }), extra: 1 })).toEqual({ posted: true })
  expect(d.commentLine.mock.calls).toStrictEqual([['u', note()], ['u', note({ old: 3 })]])
  const bad = { error: 'Esa línea no es de esta MR' }
  for (const o of [{ head: 1 }, { head: '' }, { file: '' }, { oldFile: 2 }, { line: 0 }, { line: 1.5 }, { line: '3' }, { old: 0 }, { old: 'x' }, { body: 4 }]) expect(await call('commentLine', 'u', note(o)), JSON.stringify(o)).toEqual(bad)
  for (const a of [[1, note()], ['u', null], ['u', 'x'], ['u']]) expect(await call('commentLine', ...a)).toEqual(bad)
  const req = { file: 'a.ts', from: 1, to: 2, code: 'c', words: 'w' }
  expect(await call('fixLines', 'u', req)).toEqual({ sent: 'b' })
  expect(await call('fixLines', 'u', { ...req, to: 1 })).toEqual({ sent: 'b' })
  for (const o of [{ file: 1 }, { file: '' }, { from: 0 }, { to: 'x' }, { from: 3 }, { code: 1 }, { words: 1 }]) expect(await call('fixLines', 'u', { ...req, ...o }), JSON.stringify(o)).toEqual(bad)
  for (const a of [[1, req], ['u', null]]) expect(await call('fixLines', ...a)).toEqual(bad)
  expect([d.commentLine.mock.calls.length, d.fixLines.mock.calls]).toEqual([2, [['u', req], ['u', { ...req, to: 1 }]]])
})
