import type { IpcMain } from 'electron'
import { expect, it, vi } from 'vitest'
import { commentDoc, serveJira } from './comment'

const CREDS = { site: 'https://acme.atlassian.net/', email: 'ana@acme.test', token: 'tok-123' }
const text = (s: string, mark?: string) => ({ type: 'text', text: s, ...(mark && { marks: [{ type: mark }] }) })
const p = (...content: object[]) => ({ type: 'paragraph', content })
const li = (...content: object[]) => ({ type: 'listItem', content: [p(...content)] })

function serve(answer: () => Promise<Response>, creds: typeof CREDS | null = CREDS) {
  const on = new Map<string, (e: unknown, ...a: unknown[]) => Promise<unknown>>()
  const fetchImpl = vi.fn<(url: URL | string, init: RequestInit) => Promise<Response>>(() => answer())
  const works: Record<string, { path: string; jiraKey?: string }> = { a: { path: '/no', jiraKey: 'WEB-7' }, b: { path: '/no' }, odd: { path: '/no', jiraKey: '../x' } }
  serveJira({ handle: (ch: string, h: never) => void on.set(ch, h) } as unknown as Pick<IpcMain, 'handle'>, { find: async (id) => works[id], creds: async () => creds, fetchImpl: fetchImpl as unknown as typeof fetch })
  return { fetchImpl, post: (id: unknown, words: unknown) => on.get('atril:out:task')!(null, id, words), contract: (id: string) => on.get('atril:flow:toJira')!(null, id) }
}

it("a message becomes a comment of the work's task", async () => {
  expect(
    commentDoc('# Hecho\nHe tocado **dos** cosas\ncon `f()`:\n\n- una\n- **otra**\n  - dentro\n\n- aparte\n\n3. tres\n4) cuatro\n* cinco\n\n```ts\nconst a = 1\n\n- no\n```\n~~~\n~~~\n**suelto y a*b [x](y)\r\nfin').content
  ).toEqual([
    { type: 'heading', attrs: { level: 1 }, content: [text('Hecho')] },
    p(text('He tocado '), text('dos', 'strong'), text(' cosas'), { type: 'hardBreak' }, text('con '), text('f()', 'code'), text(':')),
    { type: 'bulletList', content: [li(text('una')), li(text('otra', 'strong')), li(text('dentro'))] },
    { type: 'bulletList', content: [li(text('aparte'))] },
    { type: 'orderedList', attrs: { order: 3 }, content: [li(text('tres')), li(text('cuatro'))] },
    { type: 'bulletList', content: [li(text('cinco'))] },
    { type: 'codeBlock', attrs: { language: 'ts' }, content: [text('const a = 1\n\n- no')] },
    { type: 'codeBlock', attrs: {}, content: [] },
    p(text('**suelto y a*b [x](y)'), { type: 'hardBreak' }, text('fin'))
  ])
  // Three quotes in a line are no block; what closes one has nothing after it, and is as long; other lines keep their steps.
  expect(commentDoc('```foo``` es ``eso`\nmás').content).toEqual([p(text('foo', 'code'), text(' es '), text('``eso`'), { type: 'hardBreak' }, text('más'))])
  expect(commentDoc('````md\n```python\nx\n```\n```` no\n  `````  \nfin').content).toEqual([{ type: 'codeBlock', attrs: { language: 'md' }, content: [text('```python\nx\n```\n```` no')] }, p(text('fin'))])
  expect(commentDoc('~~~ `a`\n```\n~~~').content).toEqual([{ type: 'codeBlock', attrs: { language: '`a`' }, content: [text('```')] }])
  expect(commentDoc('así:\n    const a = 1  ').content).toEqual([p(text('así:'), { type: 'hardBreak' }, text('    const a = 1'))])
  // What only looks like one of them is said as it was written.
  expect(commentDoc('`eso``\rmira ```js\ny # no').content).toEqual([p(text('`eso``'), { type: 'hardBreak' }, text('mira ```js'), { type: 'hardBreak' }, text('y # no'))])
  // Each begins where it is, also right after words; a line of only spaces is an empty one.
  expect(commentDoc('- a\n \n-  b\nsigue\n##  Dos\nuno\n \ndos\n\ntres\n10. diez').content).toEqual([
    { type: 'bulletList', content: [li(text('a'))] },
    { type: 'bulletList', content: [li(text('b'))] },
    p(text('sigue')),
    { type: 'heading', attrs: { level: 2 }, content: [text('Dos')] },
    p(text('uno')),
    p(text('dos')),
    p(text('tres')),
    { type: 'orderedList', attrs: { order: 10 }, content: [li(text('diez'))] }
  ])
  // A block that is never closed takes the rest.
  expect(commentDoc('a\n````\n```\nb')).toEqual({ type: 'doc', version: 1, content: [p(text('a')), { type: 'codeBlock', attrs: {}, content: [text('```\nb')] }] })

  let answer = (): Promise<Response> => Promise.resolve(new Response('{"id":"1"}', { status: 201 }))
  const s = serve(() => answer())
  expect(await s.post('a', 'Vale')).toEqual({ key: 'WEB-7' })
  const [url, init] = s.fetchImpl.mock.lastCall!
  expect([String(url), init.method, JSON.parse(init.body as string)]).toEqual(['https://acme.atlassian.net/rest/api/3/issue/WEB-7/comment', 'POST', { body: commentDoc('Vale') }])
  // Two presses, one comment; and then another.
  let go: (r: Response) => void = () => undefined
  answer = () => new Promise((done) => (go = done))
  const both = [s.post('a', 'uno'), s.post('a', 'uno')]
  await vi.waitFor(() => expect(s.fetchImpl).toHaveBeenCalledTimes(2))
  go(new Response('{}', { status: 201 }))
  expect(await Promise.all(both)).toEqual([{ key: 'WEB-7' }, { key: 'WEB-7' }])
  expect(s.fetchImpl).toHaveBeenCalledTimes(2)
  // Other words are another comment, also while the first is on its way.
  answer = async () => new Response('{}', { status: 201 })
  s.fetchImpl.mockClear()
  await Promise.all([s.post('a', 'uno'), s.post('a', 'dos')])
  expect(s.fetchImpl.mock.calls.map(([, i]) => JSON.parse(i.body as string) as unknown)).toEqual([{ body: commentDoc('uno') }, { body: commentDoc('dos') }])
  answer = async () => new Response('', { status: 401 })
  expect(await s.post('a', 'b'.repeat(30_000))).toEqual({ error: 'Jira ha rechazado tu token.', detail: 'HTTP 401', fix: 'settings' })
  answer = () => Promise.reject(new Error('ENOTFOUND'))
  expect(await s.post('a', 'uno')).toHaveProperty('error', expect.stringContaining('Jira'))

  s.fetchImpl.mockClear()
  expect(await s.post('a', ' \n')).toEqual({ error: 'Escribe algo que publicar.' })
  expect(await s.post('a', 5)).toEqual({ error: 'Escribe algo que publicar.' })
  expect(await s.post('a', 'b'.repeat(30_001))).toEqual({ error: 'Es demasiado largo para un comentario.' })
  for (const id of ['b', 'odd', 'gone']) expect(await s.post(id, 'x')).toEqual({ error: 'Este trabajo no tiene tarea de Jira.' })
  const alone = serve(answer, null)
  expect(await alone.post('a', 'x')).toEqual({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
  expect(await s.contract('b')).toEqual({ error: 'Este trabajo no tiene tarea de Jira.' })
  expect([s.fetchImpl, alone.fetchImpl].flatMap((f) => f.mock.calls)).toEqual([])
})
