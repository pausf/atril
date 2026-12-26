import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { cleanTmp, tmp } from '../test-helpers'
import { type Answers, forges, GH_URL, GL_URL } from './act-helpers'
import { createChecks, serveChecks } from './checks'

const HP = '/repos/acme/api/pulls/7'
const LP = '/projects/10/merge_requests/5'
const RUNS = '/repos/acme/api/commits/abc/check-runs'
const JOBS = '/projects/33/pipelines/9/jobs'
const at = '2026-12-01T10:00:00Z'
const hub = (n: number, message = `c${n}`) => ({ sha: `h${n}`, html_url: `https://h/${n}`, commit: { message, author: { name: 'Eva' }, committer: { date: at } } })
const lab = (n: number) => ({ id: `l${n}`, web_url: `https://l/${n}`, title: `c${n}`, author_name: 'Leo', committed_date: at })
const many = <T>(n: number, one: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => one(i + 1))

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  setLang('es')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})
const made = async (answers: Answers, tokens = true) => {
  const f = await forges('mine', answers, tokens)
  return { ...f, ...createChecks(f.deps) }
}

it('the commits of an mr come newest first', async () => {
  const h = await made({ [`GET ${HP}/commits`]: [hub(1, 'uno\n\nel cuerpo'), hub(2)] })
  expect(await h.commits(GH_URL)).toEqual({ commits: [{ sha: 'h2', title: 'c2', author: 'Eva', at, url: 'https://h/2' }, { sha: 'h1', title: 'uno', author: 'Eva', at, url: 'https://h/1' }] })
  expect(h.calls.map((c) => c.query)).toEqual(['?per_page=100&page=1'])
  const l = await made({ [`GET ${LP}/commits`]: [lab(2), lab(1)] })
  expect(await l.commits(GL_URL)).toEqual({ commits: [2, 1].map((n) => ({ sha: `l${n}`, title: `c${n}`, author: 'Leo', at, url: `https://l/${n}` })) })

  // A commit whose author or committer GitHub does not know.
  const odd = await made({ [`GET ${HP}/commits`]: [{ ...hub(1), commit: { message: 'x', author: null, committer: null } }] })
  expect(await odd.commits(GH_URL)).toEqual({ commits: [{ sha: 'h1', title: 'x', author: '', at: '', url: 'https://h/1' }] })

  // Page after page, up to three; what is left out is said.
  for (const [url, path, one, total, pages, more] of [
    [GH_URL, HP, hub, 249, 3, undefined],
    [GH_URL, HP, hub, 250, 3, true],
    [GL_URL, LP, lab, 200, 3, undefined],
    [GL_URL, LP, lab, 299, 3, undefined],
    [GL_URL, LP, lab, 400, 3, true]
  ] as const) {
    const all = many(total, one as (i: number) => object)
    const m = await made({ [`GET ${path}/commits`]: (n: number) => all.slice((n - 1) * 100, n * 100) })
    const r = await m.commits(url)
    expect([('commits' in r && r.commits.length), ('more' in r ? r.more : undefined), m.calls.map((c) => c.query)]).toEqual([Math.min(total, 300), more, many(pages, (p) => `?per_page=100&page=${p}`)])
  }
  expect(await (await made({ [`GET ${HP}/commits`]: [] })).commits(GH_URL)).toEqual({ commits: [] })
})

it('the checks of an mr come with what failed on top', async () => {
  const run = (name: string, status: string, conclusion: string | null = null) => ({ name, status, conclusion, html_url: `https://h/${name}`, app: { name: 'CI' }, started_at: at, completed_at: conclusion && '2026-12-01T10:01:30Z' })
  const runs = [
    run('ok', 'completed', 'success'), run('neutral', 'completed', 'neutral'), run('stale', 'completed', 'stale'), run('cola', 'queued'), run('pide', 'requested'), run('va', 'in_progress'), run('visto bueno', 'waiting'),
    ...['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure'].map((c) => run(c, 'completed', c))
  ]
  const h = await made({ [`GET ${HP}`]: { head: { sha: 'abc' } }, [`GET ${RUNS}`]: { total_count: 12, check_runs: runs } })
  const r = await h.checks(GH_URL)
  expect('checks' in r && r.checks.map((c) => [c.name, c.state])).toEqual([
    ...['failure', 'timed_out', 'cancelled', 'action_required', 'startup_failure'].map((c) => [c, 'failed']),
    ['va', 'running'], ['cola', 'waiting'], ['pide', 'waiting'], ['ok', 'passed'], ['neutral', 'skipped'], ['stale', 'skipped'], ['visto bueno', 'skipped']
  ])
  expect(r).not.toHaveProperty('more')
  expect('checks' in r && [r.checks[0], r.checks[5]]).toEqual([{ name: 'failure', group: 'CI', state: 'failed', seconds: 90, url: 'https://h/failure' }, { name: 'va', group: 'CI', state: 'running', url: 'https://h/va' }])
  expect(h.calls.at(-1)!.query).toBe('?per_page=100')
  // An app without a name, a run that never started, and more of them than fit.
  const bare = await made({ [`GET ${HP}`]: { head: { sha: 'abc' } }, [`GET ${RUNS}`]: { total_count: 2, check_runs: [{ ...run('x', 'completed', 'success'), app: null, started_at: null }] } })
  expect(await bare.checks(GH_URL)).toEqual({ checks: [{ name: 'x', state: 'passed', url: 'https://h/x' }], more: true })

  const job = (name: string, status: string, o: object = {}) => ({ name, status, stage: 'test', web_url: `https://l/${name}`, started_at: null, finished_at: null, allow_failure: false, ...o })
  const names = { failed: 'failed', canceled: 'failed', running: 'running', canceling: 'running', pending: 'waiting', created: 'waiting', preparing: 'waiting', waiting_for_resource: 'waiting', scheduled: 'waiting', success: 'passed', skipped: 'skipped', manual: 'skipped' }
  const jobs = Object.keys(names).reverse().map((s) => job(s, s))
  const l = await made({ [`GET ${LP}`]: { head_pipeline: { id: 9, project_id: 33 } }, [`GET ${JOBS}`]: [...jobs, job('lint', 'failed', { allow_failure: true, started_at: at, finished_at: '2026-12-01T10:00:07.4Z' })] })
  const got = await l.checks(GL_URL)
  expect('checks' in got && Object.fromEntries(got.checks.map((c) => [c.name, c.state]))).toEqual({ ...names, lint: 'failed' })
  expect('checks' in got && got.checks.slice(0, 3)).toEqual([
    { name: 'canceled', group: 'test', state: 'failed', url: 'https://l/canceled' },
    { name: 'failed', group: 'test', state: 'failed', url: 'https://l/failed' },
    { name: 'lint', group: 'test', state: 'failed', seconds: 7, optional: true, url: 'https://l/lint' }
  ])
  expect([got, l.calls.at(-1)!.query]).toEqual([expect.not.objectContaining({ more: true }), '?per_page=100'])
  // A hundred may be all of them: the next one is asked for.
  for (const [rest, more] of [[[], undefined], [[job('j101', 'success')], true]] as const) {
    const full = await made({ [`GET ${LP}`]: { head_pipeline: { id: 9, project_id: 33 } }, [`GET ${JOBS}`]: (n: number) => (n === 2 ? rest : many(100, (i) => job(`j${i}`, 'success'))) })
    const r = await full.checks(GL_URL)
    expect(['checks' in r && r.checks.length, 'more' in r ? r.more : undefined, full.calls.at(-1)!.query]).toEqual([100, more, '?per_page=1&page=101'])
  }
  // Held by a job of a person's, what comes after it does not start by itself.
  const held = await made({ [`GET ${LP}`]: { head_pipeline: { id: 9, project_id: 33, status: 'manual' } }, [`GET ${JOBS}`]: [job('deploy', 'created'), job('ok', 'pending')] })
  expect(await held.checks(GL_URL)).toMatchObject({ checks: [{ name: 'ok', state: 'waiting' }, { name: 'deploy', state: 'skipped' }] })

  // Nothing has run: one request and no rows.
  for (const [url, path, mr] of [[GH_URL, HP, {}], [GL_URL, LP, { head_pipeline: null }]] as const) {
    const none = await made({ [`GET ${path}`]: mr })
    expect([await none.checks(url), none.calls.length]).toEqual([{ checks: [] }, 1])
  }
})

it('what cannot be read says why', async () => {
  for (const what of ['commits', 'checks'] as const) {
    const path = `GET ${HP}${what === 'commits' ? '/commits' : ''}`
    expect(await (await made({ [path]: 401 }))[what](GH_URL)).toEqual({ error: 'GitHub ha rechazado tu token.', detail: 'HTTP 401', fix: 'settings' })
    expect(await (await made({ [path]: new TypeError('x', { cause: { code: 'ENOTFOUND' } }) }))[what](GH_URL)).toMatchObject({ detail: 'ENOTFOUND' })
    const f = await made({})
    expect([await f[what]('https://x.test/1'), f.calls]).toEqual([{ error: 'Esta MR ya no está en la lista: actualiza', fix: 'retry' }, []])
    const home = process.env['ATRIL_HOME']
    process.env['ATRIL_HOME'] = tmp()
    expect(await (await made({}, false))[what](GH_URL)).toEqual({ error: 'Conecta GitHub o GitLab en Ajustes', fix: 'settings' })
    process.env['ATRIL_HOME'] = home
  }
  // Each has its channel, and an address that is not a text is in no list.
  const on = new Map<string, (...a: unknown[]) => unknown>()
  const d = { commits: vi.fn(async () => ({ commits: [] })), checks: vi.fn(async () => ({ checks: [] })) }
  serveChecks({ handle: (ch: string, f: (...a: unknown[]) => unknown) => void on.set(ch, f) } as never, d)
  expect([await on.get('atril:mr:commits')!(null, 'u'), await on.get('atril:mr:checks')!(null, 7)]).toEqual([{ commits: [] }, { checks: [] }])
  expect([d.commits.mock.calls, d.checks.mock.calls]).toEqual([[['u']], [['7']]])
})
