import { afterEach, beforeEach, expect, it } from 'vitest'
import { setLang } from '../lang'
import { cleanTmp, tmp } from '../test-helpers'
import { type Answers, forges, GH_URL, GL, GL_URL } from './act-helpers'
import { createApprove } from './approve'

const GH = 'GET /repos/acme/api/pulls/7'
const GH_POST = 'POST /repos/acme/api/pulls/7/reviews'
const GLAB = 'GET /projects/10/merge_requests/5'
const GL_POST = 'POST /projects/10/merge_requests/5/approve'
const good: Answers = { [GH]: { head: { sha: 'abc' } }, [GH_POST]: {}, [GLAB]: { sha: 'abc' }, [GL_POST]: {} }

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  setLang('es')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

it('an mr is approved once at the head seen', async () => {
  for (const [url, what, body] of [
    [GH_URL, GH_POST, { event: 'APPROVE', commit_id: 'abc' }],
    [GL_URL, GL_POST, { sha: 'abc' }]
  ] as const) {
    const f = await forges('review', good)
    expect(await createApprove(f.deps)(url, 'abc', true)).toEqual({ done: true })
    expect(f.writes()).toEqual([[what, body]])
    // The token goes in a header and never to another host; a read carries no body.
    expect(f.calls.map((c) => [c.init.redirect, c.init.signal instanceof AbortSignal, JSON.stringify(c.init.headers).includes('tok'), (c.init.headers as Record<string, string>)['Content-Type']])).toEqual([['error', true, true, undefined], ['error', true, true, 'application/json']])

    // Another head: nothing is written.
    const old = await forges('review', good)
    expect(await createApprove(old.deps)(url, 'old', true)).toEqual({ error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.', fix: 'retry' })
    expect(old.writes()).toEqual([])

    // Refused by the forge, moved in between, and failing.
    const name = url === GH_URL ? 'GitHub' : 'GitLab'
    for (const status of [400, 401, 403, 404, 405, 422]) expect(await createApprove((await forges('review', { ...good, [what]: status })).deps)(url, 'abc', true)).toEqual({ error: `${name} no ha dejado aprobar esta MR.`, fix: 'forge' })
    expect(await createApprove((await forges('review', { ...good, [what]: 409 })).deps)(url, 'abc', true)).toEqual({ error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.', fix: 'retry' })
    expect(await createApprove((await forges('review', { ...good, [what]: 503 })).deps)(url, 'abc', true)).toMatchObject({ detail: 'HTTP 503', fix: 'retry' })
    expect(await createApprove((await forges('review', { ...good, [url === GH_URL ? GH : GLAB]: 401 })).deps)(url, 'abc', true)).toEqual({ error: `${name} ha rechazado tu token.`, detail: 'HTTP 401', fix: 'settings' })
    expect(await createApprove((await forges('review', { ...good, [what]: new TypeError('x', { cause: { code: 'ENOTFOUND' } }) })).deps)(url, 'abc', true)).toMatchObject({ detail: 'ENOTFOUND' })
  }

  expect(await createApprove((await forges('review', { ...good, [GH]: {} })).deps)(GH_URL, 'abc', true)).toMatchObject({ error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.' })
  // Where the token is from; saved without a site, GitLab's own.
  const own = await forges('review', good)
  await createApprove(own.deps)(GL_URL, 'abc', true)
  await own.deps.store.saveSecret('gitlab', { token: 'tok' })
  await createApprove(own.deps)(GL_URL, 'abc', true)
  expect(own.calls.map((c) => c.origin)).toEqual([GL, GL, 'https://gitlab.com', 'https://gitlab.com'])

  // Not confirmed, not in that list, not listed, no token.
  const gone = { error: 'Esta MR ya no está en la lista: actualiza', fix: 'retry' }
  const f = await forges('review', good)
  expect(await createApprove(f.deps)(GH_URL, 'abc', false)).toEqual(gone)
  expect(await createApprove(f.deps)('https://x.test/1', 'abc', true)).toEqual(gone)
  expect(await createApprove((await forges('mine', good)).deps)(GH_URL, 'abc', true)).toEqual(gone)
  expect(f.calls).toEqual([])
  process.env['ATRIL_HOME'] = tmp()
  expect(await createApprove((await forges('review', good, false)).deps)(GH_URL, 'abc', true)).toEqual({ error: 'Conecta GitHub o GitLab en Ajustes', fix: 'settings' })

  // Once at a time for the same MR; another one is not held.
  let go = (): void => undefined
  const held = await forges('review', { ...good, [GH]: () => new Promise((r) => (go = () => r({ head: { sha: 'abc' } }))) })
  const approve = createApprove(held.deps)
  const first = approve(GH_URL, 'abc', true)
  expect(await approve(GH_URL, 'abc', true)).toEqual({ error: 'Ya se está haciendo algo en esta MR', fix: 'retry' })
  expect(await approve(GL_URL, 'abc', true)).toEqual({ done: true })
  await expect.poll(() => held.calls.filter((c) => c.what === GH).length).toBe(1)
  go()
  expect(await first).toEqual({ done: true })
  const again = approve(GH_URL, 'abc', true)
  await expect.poll(() => held.calls.filter((c) => c.what === GH).length).toBe(2)
  go()
  expect(await again).toEqual({ done: true })
})
