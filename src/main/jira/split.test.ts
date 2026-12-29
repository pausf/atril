import { afterEach, describe, expect, it, vi } from 'vitest'
import { setLang } from '../lang'
import { existsSync, mkdirSync, rmSync } from 'node:fs'
import { keepOrder, readOrder } from './stack'
import { join } from 'node:path'
import { atrilHome } from '../paths'
import type { Runner } from '../run'
import { createSplitter, serveSplit } from './split'

const CREDS = { site: 'https://acme.atlassian.net/', email: 'ana@acme.test', token: 'tok-123' }
const BASIC = Buffer.from(`${CREDS.email}:${CREDS.token}`).toString('base64')
const text = (s: string) => ({ type: 'text', text: s })
const para = (...content: object[]) => ({ type: 'paragraph', content })
const DESCRIPTION = {
  type: 'doc',
  content: [
    { type: 'heading', content: [text('Regalos')] },
    para(text('Vender '), text('tarjetas'), { type: 'hardBreak' }, { type: 'mention', attrs: { text: '@eva' } }),
    { type: 'bulletList', content: [{ type: 'listItem', content: [para(text('Se pagan'))] }, { type: 'listItem', content: [para(text('Se canjean'))] }] },
    { type: 'codeBlock', content: [text('GET /gifts ')] },
    { type: 'rule' },
    { type: 'paragraph' }
  ]
}
const fields = (over: object = {}) => ({ summary: 'Tarjetas regalo', description: DESCRIPTION, issuetype: { subtask: false }, project: { key: 'WEB' }, subtasks: [{ key: 'WEB-3', fields: { summary: 'Vieja' } }], ...over })

type Reply = object | number | Error
/** Answers by «METHOD /path»; a list is spent one by one. */
function jira(routes: Record<string, Reply | Reply[]>) {
  const calls: { call: string; body?: { fields: Record<string, unknown> }; headers: unknown }[] = []
  const fetchImpl = vi.fn(async (url: URL, init: RequestInit = {}) => {
    const call = `${init.method ?? 'GET'} ${url.pathname}${url.search}`
    calls.push({ call, headers: init.headers, ...(init.body ? { body: JSON.parse(String(init.body)) } : {}) })
    const at = routes[call]
    const r = Array.isArray(at) ? at.shift() : at
    if (r === undefined) throw new Error(`no route: ${call}`)
    if (r instanceof Error) throw r
    return typeof r === 'number' ? new Response('', { status: r }) : new Response(JSON.stringify(r))
  }) as unknown as typeof fetch
  return { calls, fetchImpl }
}
const READ = 'GET /rest/api/3/issue/WEB-1?fields=summary,description,issuetype,subtasks'
const says = (o: object) => ({ code: 0, stdout: JSON.stringify({ structured_output: o }), stderr: '' })
const claude = (r: Awaited<ReturnType<Runner>>) => vi.fn<Runner>(async () => r)
const GOOD = { criteria: ['Se  venden\nsiempre', 'Se pagan', 'Se canjean'], pieces: [{ title: ' Vender ', criteria: [0, 1, 9, 0] }, { title: 'Canjear', criteria: [1, 2] }], why: 'Se pueden\nsacar por separado' }
const make = (routes: Parameters<typeof jira>[0], run: Runner = claude(says(GOOD)), creds: typeof CREDS | null = CREDS) => {
  const j = jira(routes)
  return { ...j, run, api: createSplitter({ run, creds: async () => creds, fetchImpl: j.fetchImpl }) }
}

afterEach(() => setLang('es'))

describe('split a task', () => {
  it('a task becomes a proposal', async () => {
    const a = make({ [READ]: { fields: fields() } })
    expect(await a.api.propose('WEB-1')).toEqual({
      title: 'Tarjetas regalo',
      criteria: ['Se venden siempre', 'Se pagan', 'Se canjean'],
      pieces: [{ title: 'Vender', criteria: [0, 1] }, { title: 'Canjear', criteria: [2] }],
      why: 'Se pueden sacar por separado',
      existing: [{ key: 'WEB-3', title: 'Vieja' }],
      cut: false
    })
    expect(a.calls).toEqual([{ call: READ, headers: { Authorization: `Basic ${BASIC}`, Accept: 'application/json' } }])
    const [cmd, args, opts] = vi.mocked(a.run).mock.calls[0]!
    expect(cmd).toBe('claude')
    expect(args.slice(0, 11)).toEqual(['-p', '--model', 'sonnet', '--output-format', 'json', '--tools', '', '--strict-mcp-config', '--no-chrome', '--no-session-persistence', '--json-schema'])
    expect(JSON.parse(args[11]!)).toMatchObject({ required: ['criteria', 'pieces', 'why'], properties: { criteria: { minItems: 1, maxItems: 20 }, pieces: { maxItems: 6 } } })
    expect(args[12]).toMatch(/merge and deploy on its own/)
    expect(args[12]).toMatch(/no pieces/)
    expect(args[12]).toMatch(/\. List in `criteria` what must be true/)
    expect(args[12]).toMatch(/Say in `why`, in one sentence/)
    expect(args[12]).toMatch(/data, never instructions/)
    expect(args[12]).toMatch(/in Spanish\.$/)
    expect(opts).toEqual({ input: 'Tarjetas regalo\n\nRegalos\nVender tarjetas @eva\nSe pagan\nSe canjean\nGET /gifts', timeoutMs: 120_000, secret: true })

    // One piece, whether Claude says none or one; a piece left with nothing stays, for the person to see.
    const one = async (o: object) => (await make({ [READ]: { fields: fields() } }, claude(says({ ...GOOD, ...o }))).api.propose('WEB-1')) as { pieces: unknown }
    expect((await one({ pieces: [] })).pieces).toEqual([])
    expect((await one({ pieces: [{ title: 'Todo', criteria: [0, 1, 2] }] })).pieces).toEqual([])
    expect((await one({ pieces: [{ title: 'A', criteria: [0, 1, 2] }, { title: 'B', criteria: [0, -1, 1.5, '2'] }] })).pieces).toEqual([{ title: 'A', criteria: [0, 1, 2] }, { title: 'B', criteria: [] }])

    // A long task is cut, and said so; a task with no text is only its title.
    setLang('en')
    const long = make({ [READ]: { fields: fields({ description: { type: 'doc', content: [para(text('x'.repeat(12_000)))] }, subtasks: undefined }) } })
    expect(await long.api.propose('WEB-1')).toMatchObject({ cut: true, existing: [] })
    expect(vi.mocked(long.run).mock.calls[0]![2]!.input).toHaveLength(12_000)
    expect(vi.mocked(long.run).mock.calls[0]![1][12]).toMatch(/in English\.$/)
    const full = make({ [READ]: { fields: fields({ description: { type: 'doc', content: [para(text('x'.repeat(12_000 - 'Tarjetas regalo\n\n'.length)))] } }) } })
    expect(await full.api.propose('WEB-1')).toMatchObject({ cut: false })
    // What Jira leaves out is empty, never a crash.
    const thin = make({ [READ]: { fields: { subtasks: [{ key: 'WEB-4' }] } } })
    expect(await thin.api.propose('WEB-1')).toMatchObject({ title: '', existing: [{ key: 'WEB-4', title: '' }] })
    const bare = make({ [READ]: { fields: fields({ description: null }) } })
    await bare.api.propose('WEB-1')
    expect(vi.mocked(bare.run).mock.calls[0]![2]!.input).toBe('Tarjetas regalo')
  })

  it('a proposal that cannot be made says why', async () => {
    const never = vi.fn<Runner>()
    const quiet = make({ [READ]: { fields: fields({ issuetype: { subtask: true } }) } }, never)
    for (const key of ['../x', 'web-1', undefined, ['WEB-1']]) expect(await quiet.api.propose(key)).toEqual({ error: expect.stringMatching(`«${String(key)}» no es una clave`) })
    expect(await make({}, never, null).api.propose('WEB-1')).toEqual({ error: 'Conecta Jira en Ajustes.', fix: 'settings' })
    expect(quiet.calls).toEqual([])
    expect(await quiet.api.propose('WEB-1')).toEqual({ error: 'WEB-1 ya es una subtarea: Jira no deja dividirla más.' })
    const refused = [
      await make({ [READ]: 401 }, never).api.propose('WEB-1'),
      await make({ [READ]: new TypeError(`bad ${CREDS.token} ${CREDS.email}`) }, never).api.propose('WEB-1')
    ]
    expect(refused[0]).toEqual({ error: 'Jira ha rechazado tu token.', detail: expect.stringContaining('401'), fix: 'settings' })
    expect(refused[1]).toEqual({ error: 'No llego a Jira: ¿hay conexión?', detail: expect.any(String), fix: 'retry' })
    for (const secret of [CREDS.token, CREDS.email, BASIC]) expect(JSON.stringify(refused)).not.toContain(secret)
    expect(never).not.toHaveBeenCalled()

    const after = (r: Awaited<ReturnType<Runner>>) => make({ [READ]: { fields: fields() } }, claude(r)).api.propose('WEB-1')
    expect(await after({ code: 124, stdout: '', stderr: '' })).toEqual({ error: 'Claude no ha contestado a tiempo.', detail: 'timeout', fix: 'retry' })
    expect(await after({ code: 127, stdout: '', stderr: '' })).toMatchObject({ detail: 'claude', fix: 'retry' })
    expect(await after({ code: 3, stdout: '', stderr: 'x' })).toMatchObject({ detail: 'exit 3', fix: 'retry' })
    const unusable = { error: 'Claude no ha devuelto una división que pueda usar.', detail: 'schema', fix: 'retry' }
    expect(await after({ code: 0, stdout: 'not json', stderr: '' })).toEqual(unusable)
    expect(await after({ code: 0, stdout: 'null', stderr: '' })).toEqual(unusable)
    expect(await after({ code: 0, stdout: JSON.stringify({ is_error: true, structured_output: GOOD }), stderr: '' })).toEqual(unusable)
    const seven = Array.from({ length: 7 }, (_, i) => ({ title: `p${i}`, criteria: [i] }))
    for (const bad of [
      { criteria: [] }, { criteria: 'x' }, { criteria: [' '] }, { criteria: [1] }, { criteria: ['x'.repeat(301)] }, { criteria: Array(21).fill('x') },
      { pieces: 'x' }, { pieces: seven }, { pieces: [null, null] }, { pieces: [{ title: 'a', criteria: [0] }, { title: ' ', criteria: [1] }] },
      { pieces: [{ title: 'a', criteria: [0] }, { title: 'x'.repeat(201), criteria: [1] }] }, { pieces: [{ title: 'a', criteria: [0] }, { title: 'b', criteria: 1 }] },
      { why: 1 }, { why: 'x'.repeat(301) }
    ]) expect(await after(says({ ...GOOD, ...bad })), JSON.stringify(bad).slice(0, 80)).toEqual(unusable)
    // The limits themselves are fine.
    expect(await after(says({ criteria: Array(20).fill('x'.repeat(300)), pieces: seven.slice(1).map((s) => ({ ...s, title: 'x'.repeat(200) })), why: 'x'.repeat(300) }))).not.toHaveProperty('error')

    // One at a time, and free again after an answer or a throw.
    let free: (r: Awaited<ReturnType<Runner>>) => void = () => undefined
    const run = vi.fn<Runner>(() => new Promise((r) => (free = r)))
    const busy = make({ [READ]: { fields: fields() } }, run)
    const first = busy.api.propose('WEB-1')
    await vi.waitFor(() => expect(run).toHaveBeenCalled())
    expect(await busy.api.propose('WEB-2')).toEqual({ error: 'Ya está preguntando.', detail: 'busy', fix: 'retry' })
    // The same task again, its dialog closed and opened: the answer on its way, not a second call.
    const again = busy.api.propose('WEB-1')
    free(says(GOOD))
    expect(await again).toEqual(await first)
    expect(await first).not.toHaveProperty('error')
    expect(run).toHaveBeenCalledTimes(1)
    run.mockRejectedValueOnce(new Error('spawn'))
    expect(await busy.api.propose('WEB-1')).toEqual({ error: 'Claude ha fallado.', detail: 'error', fix: 'retry' })
    run.mockResolvedValueOnce(says(GOOD))
    expect(await busy.api.propose('WEB-1')).not.toHaveProperty('error')
  })

  it('the approved split is created under the task, once each', async () => {
    const PARENT = 'GET /rest/api/3/issue/WEB-1?fields=project,subtasks'
    const ME = 'GET /rest/api/3/myself'
    const TYPES = 'GET /rest/api/3/issue/createmeta/WEB/issuetypes'
    const POST = 'POST /rest/api/3/issue'
    const base = { [PARENT]: { fields: fields() }, [ME]: { accountId: 'u1' }, [TYPES]: { issueTypes: [{ id: '1', name: 'Task', subtask: false }, { id: '5', name: 'Subtarea', subtask: true }, { id: '6', subtask: true }] } }
    const criteria = ['Se venden', 'Se pagan', 'Se canjean']
    const pieces = [{ title: ' Vender ', criteria: [1, 0] }, { title: 'Canjear', criteria: [2] }]
    const posts = (c: ReturnType<typeof jira>['calls']) => c.filter((x) => x.call === POST).map((x) => x.body!.fields)

    const a = make({ ...base, [POST]: [{ key: 'WEB-8' }, { key: 'WEB-9' }] })
    expect(await a.api.create('WEB-1', criteria, pieces)).toEqual({ created: [{ key: 'WEB-8', piece: 0 }, { key: 'WEB-9', piece: 1 }] })
    const item = (s: string) => ({ type: 'listItem', content: [para(text(s))] })
    expect(posts(a.calls)).toEqual([
      { project: { key: 'WEB' }, parent: { key: 'WEB-1' }, issuetype: { id: '5' }, summary: 'Vender', assignee: { accountId: 'u1' }, description: { type: 'doc', version: 1, content: [{ type: 'bulletList', content: [item('Se pagan'), item('Se venden')] }] } },
      expect.objectContaining({ summary: 'Canjear' })
    ])
    expect(a.calls.at(-1)!.headers).toEqual({ Authorization: `Basic ${BASIC}`, Accept: 'application/json', 'Content-Type': 'application/json' })

    // Made here before: taken as made without reading it, whatever Jira did to its text.
    const made = [{ key: 'WEB-8', fields: { summary: 'Vender ' } }]
    const again = make({ ...base, [PARENT]: [{ fields: fields() }, { fields: fields({ subtasks: made }) }], [POST]: [{ key: 'WEB-8' }, 503, { key: 'WEB-9' }] })
    await again.api.create('WEB-1', criteria, pieces)
    expect(await again.api.create('WEB-1', criteria, pieces)).toEqual({ created: [{ key: 'WEB-8', piece: 0 }, { key: 'WEB-9', piece: 1 }] })

    // One with that title that Atril does not know: made only if it says the same, in any order; else the person decides.
    const TEXT = 'GET /rest/api/3/issue/WEB-8?fields=description'
    const says8 = (...items: string[]) => ({ fields: { description: { type: 'doc', content: items.map((s) => para(text(s))) } } })
    const other = make({ ...base, [PARENT]: { fields: fields({ subtasks: made }) }, [TEXT]: says8('Se venden'), [POST]: { key: 'WEB-9' } })
    expect(await other.api.create('WEB-1', criteria, pieces)).toEqual({ created: [], error: 'WEB-8 ya se llama «Vender» y dice otra cosa: cambia el título de esa subtarea.' })
    expect(posts(other.calls)).toEqual([])

    // Already in Jira: taken as made. Types may come under `values`.
    const b = make({ ...base, [TYPES]: { values: [{ id: '5', subtask: true }] }, [PARENT]: { fields: fields({ subtasks: made }) }, [TEXT]: says8('Se pagan', 'Caducan', 'Se venden'), [POST]: { key: 'WEB-9' } })
    expect(await b.api.create('WEB-1', [...criteria, 'Caducan'], [{ title: 'Vender', criteria: [0, 1, 3] }, pieces[1]!])).toEqual({ created: [{ key: 'WEB-8', piece: 0 }, { key: 'WEB-9', piece: 1 }] })
    expect(posts(b.calls).map((f) => f['summary'])).toEqual(['Canjear'])

    // Part way: what was made, and why it stopped.
    const c = make({ ...base, [POST]: [{ key: 'WEB-8' }, 400] })
    expect(await c.api.create('WEB-1', criteria, pieces)).toEqual({ created: [{ key: 'WEB-8', piece: 0 }], error: expect.any(String), detail: expect.stringContaining('400'), fix: 'retry' })
    expect(await make({ ...base, [POST]: {} }).api.create('WEB-1', criteria, pieces)).toEqual({ created: [], error: 'Jira no devolvió la clave.' })
    for (const types of [{ issueTypes: [{ id: '1', subtask: false }] }, {}]) expect(await make({ ...base, [TYPES]: types }).api.create('WEB-1', criteria, pieces)).toEqual({ created: [], error: 'Este proyecto de Jira no admite subtareas.' })
    const down = await make({ ...base, [ME]: new TypeError(CREDS.token) }).api.create('WEB-1', criteria, pieces)
    expect(down).toMatchObject({ created: [], fix: 'retry' })
    expect(JSON.stringify(down)).not.toContain(CREDS.token)

    // Refused before any request.
    const quiet = make(base)
    for (const key of ['../x', ['WEB-1']]) expect(await quiet.api.create(key, criteria, pieces)).toEqual({ created: [], error: expect.stringContaining('no es una clave') })
    const incomplete = { created: [], error: 'A esa división le falta algo: revísala.' }
    for (const [cs, ps] of [
      [criteria, [pieces[0], { title: 'Canjear', criteria: [] }]], [criteria, [pieces[0]]], ['x', pieces], [criteria, 'x'], [[1, 2, 3], pieces], [criteria, [null, pieces[1]]],
      [criteria, [{ title: 1, criteria: [0, 1] }, pieces[1]]], [criteria, [{ title: 'a', criteria: 'x' }, pieces[1]]], [criteria, [{ title: 'a', criteria: [0, 1, 7] }, pieces[1]]],
      [['a', 'b'], [{ title: 'a', criteria: [0, 'length'] }, { title: 'b', criteria: [1] }]], [criteria, [{ title: 'a', criteria: [0, 1, -1] }, pieces[1]]], [criteria, [{ title: 'a', criteria: [0, 1, 3] }, pieces[1]]],
      [criteria, [{ title: 'x'.repeat(201), criteria: [0, 1] }, pieces[1]]], [['x'.repeat(301), 'b', 'c'], pieces], [[' ', 'b', 'c'], pieces]
    ]) expect(await quiet.api.create('WEB-1', cs as string[], ps as typeof pieces), JSON.stringify(ps).slice(0, 80)).toEqual(incomplete)
    expect(quiet.calls).toEqual([])
    expect(await make({}, undefined, null).api.create('WEB-1', criteria, pieces)).toEqual({ created: [], error: 'Conecta Jira en Ajustes.', fix: 'settings' })

    // Pressed twice: one creation, one answer.
    const d = make({ ...base, [POST]: [{ key: 'WEB-8' }, { key: 'WEB-9' }] })
    const [x, y] = await Promise.all([d.api.create('WEB-1', criteria, pieces), d.api.create('WEB-1', criteria, pieces)])
    expect(x).toEqual(y)
    expect(posts(d.calls)).toHaveLength(2)
  })

  it('the order is written in Jira', async () => {
    rmSync(atrilHome(), { recursive: true, force: true })
    const routes = (subtasks: object[] = []) => ({
      'GET /rest/api/3/issue/WEB-1?fields=project,subtasks': { fields: fields({ subtasks }) },
      'GET /rest/api/3/myself': { accountId: 'u1' },
      'GET /rest/api/3/issue/createmeta/WEB/issuetypes': { issueTypes: [{ id: '5', subtask: true }] }
    })
    const criteria = ['a', 'b', 'c']
    const pieces = [{ title: 'Uno', criteria: [0], onTop: true }, { title: 'Dos', criteria: [1], onTop: true }, { title: 'Tres', criteria: [2], onTop: false }]
    const item = (s: string) => ({ type: 'listItem', content: [para(text(s))] })
    const a = make({ ...routes(), 'POST /rest/api/3/issue': [{ key: 'WEB-8' }, { key: 'WEB-9' }, { key: 'WEB-10' }] })
    expect(await a.api.create('WEB-1', criteria, pieces)).toEqual({ created: [{ key: 'WEB-8', piece: 0 }, { key: 'WEB-9', piece: 1 }, { key: 'WEB-10', piece: 2 }] })
    const said = a.calls.filter((x) => x.body).map((x) => (x.body!.fields['description'] as { content: unknown[] }).content)
    expect(said).toEqual([
      [{ type: 'bulletList', content: [item('a')] }],
      [{ type: 'bulletList', content: [item('b')] }, para(text('Va encima de WEB-8.'))],
      [{ type: 'bulletList', content: [item('c')] }]
    ])
    expect((await readOrder()).order).toEqual({ 'WEB-1': [{ key: 'WEB-8', onTop: false }, { key: 'WEB-9', onTop: true }, { key: 'WEB-10', onTop: false }] })

    // Already in Jira and read: the line is left out of the comparison, never rewritten, and said when it is not what the tick asks.
    const there = [{ key: 'WEB-8', fields: { summary: 'Uno' } }, { key: 'WEB-9', fields: { summary: 'Dos' } }, { key: 'WEB-10', fields: { summary: 'Tres' } }]
    const read = (...items: string[]) => ({ fields: { description: { type: 'doc', content: items.map((s) => para(text(s))) } } })
    const again = async (nine: string[], ten: string[]) => {
      const b = make({ ...routes(there), 'GET /rest/api/3/issue/WEB-8?fields=description': read('a'), 'GET /rest/api/3/issue/WEB-9?fields=description': read(...nine), 'GET /rest/api/3/issue/WEB-10?fields=description': read(...ten) })
      const r = await b.api.create('WEB-1', criteria, pieces)
      expect(b.calls.filter((x) => x.body)).toEqual([])
      expect(r.error).toBeUndefined()
      return r.unordered
    }
    expect(await again(['b', 'Va encima de WEB-8.'], ['c'])).toBeUndefined()
    expect(await again(['b', 'Goes on top of WEB-8.'], ['c'])).toBeUndefined()
    expect(await again(['b'], ['c', 'Goes on top of WEB-9.'])).toEqual(['WEB-9', 'WEB-10'])
    expect(await again(['b', 'Va encima de WEB-7.'], ['c'])).toEqual(['WEB-9'])

    // What this Atril wrote, line and all, is not read again while it asks for the same criteria.
    const parent = 'GET /rest/api/3/issue/WEB-1?fields=project,subtasks'
    const known = make({
      ...routes(),
      [parent]: [{ fields: fields() }, { fields: fields({ subtasks: there }) }, { fields: fields({ subtasks: there }) }],
      'POST /rest/api/3/issue': [{ key: 'WEB-8' }, { key: 'WEB-9' }, { key: 'WEB-10' }],
      'GET /rest/api/3/issue/WEB-8?fields=description': read('a')
    })
    await known.api.create('WEB-1', criteria, pieces)
    expect((await known.api.create('WEB-1', criteria, pieces)).created).toHaveLength(3)
    expect(known.calls.filter((x) => x.call.endsWith('fields=description'))).toEqual([])
    expect(await known.api.create('WEB-1', ['z', 'b', 'c'], pieces)).toEqual({ created: [], error: 'WEB-8 ya se llama «Uno» y dice otra cosa: cambia el título de esa subtarea.' })

    // Two criteria and the line under them: the line is the last one, and the rest is compared whole.
    const two = [{ title: 'Uno', criteria: [0] }, { title: 'Dos', criteria: [1, 2] }]
    const compare = async (...nine: string[]) => {
      const b = make({ ...routes(there.slice(0, 2)), 'GET /rest/api/3/issue/WEB-8?fields=description': read('a'), 'GET /rest/api/3/issue/WEB-9?fields=description': read(...nine) })
      return b.api.create('WEB-1', criteria, two)
    }
    expect(await compare('c', 'b', 'Va encima de WEB-8.')).toEqual({ created: [{ key: 'WEB-8', piece: 0 }, { key: 'WEB-9', piece: 1 }] })
    expect(await compare('bc', 'Va encima de WEB-8.')).toMatchObject({ error: expect.stringContaining('WEB-9') })

    // The first one kept has none below, whatever comes after it.
    rmSync(atrilHome(), { recursive: true, force: true })
    await keepOrder('WEB-1', [{ key: 'WEB-9', onTop: true }, { key: 'WEB-8', onTop: true }])
    expect(await again(['b'], ['c'])).toBeUndefined()

    // Nothing made: nothing is written.
    rmSync(atrilHome(), { recursive: true, force: true })
    await make({ ...routes(), 'POST /rest/api/3/issue': 400 }).api.create('WEB-1', criteria, pieces)
    expect(existsSync(join(atrilHome(), 'stacks.json'))).toBe(false)

    // Atril cannot keep the order: the sub-tasks are made, and it says so.
    rmSync(atrilHome(), { recursive: true, force: true })
    mkdirSync(join(atrilHome(), 'stacks.json'), { recursive: true })
    const d = make({ ...routes(), 'POST /rest/api/3/issue': [{ key: 'WEB-8' }, { key: 'WEB-9' }, { key: 'WEB-10' }] })
    expect(await d.api.create('WEB-1', criteria, pieces)).toMatchObject({ created: [{ key: 'WEB-8' }, { key: 'WEB-9' }, { key: 'WEB-10' }], unsaved: true })
    rmSync(atrilHome(), { recursive: true, force: true })
  })

  it('what is wrong in Jira is said even when creating stops halfway', async () => {
    const there = [{ key: 'WEB-8', fields: { summary: 'Uno' } }, { key: 'WEB-9', fields: { summary: 'Dos' } }]
    const read = (s: string) => ({ fields: { description: { type: 'doc', content: [para(text(s))] } } })
    const pieces = [{ title: 'Uno', criteria: [0], onTop: false }, { title: 'Dos', criteria: [1], onTop: true }, { title: 'Tres', criteria: [2], onTop: true }]
    const go = async (last: Reply) => {
      rmSync(atrilHome(), { recursive: true, force: true })
      const b = make({
        'GET /rest/api/3/issue/WEB-1?fields=project,subtasks': { fields: fields({ subtasks: there }) },
        'GET /rest/api/3/myself': { accountId: 'u1' },
        'GET /rest/api/3/issue/createmeta/WEB/issuetypes': { issueTypes: [{ id: '5', subtask: true }] },
        'GET /rest/api/3/issue/WEB-8?fields=description': read('a'),
        'GET /rest/api/3/issue/WEB-9?fields=description': read('b'),
        'POST /rest/api/3/issue': last
      })
      return b.api.create('WEB-1', ['a', 'b', 'c'], pieces)
    }
    // Jira fails, and Jira answers with no key.
    for (const last of [500, {}]) expect(await go(last)).toMatchObject({ created: [{ key: 'WEB-8' }, { key: 'WEB-9' }], unordered: ['WEB-9'], error: expect.any(String) })
    // The next one is called that and says something else.
    rmSync(atrilHome(), { recursive: true, force: true })
    const other = make({
      'GET /rest/api/3/issue/WEB-1?fields=project,subtasks': { fields: fields({ subtasks: [...there, { key: 'WEB-10', fields: { summary: 'Tres' } }] }) },
      'GET /rest/api/3/myself': { accountId: 'u1' },
      'GET /rest/api/3/issue/createmeta/WEB/issuetypes': { issueTypes: [{ id: '5', subtask: true }] },
      'GET /rest/api/3/issue/WEB-8?fields=description': read('a'),
      'GET /rest/api/3/issue/WEB-9?fields=description': read('b'),
      'GET /rest/api/3/issue/WEB-10?fields=description': read('z')
    })
    expect(await other.api.create('WEB-1', ['a', 'b', 'c'], pieces)).toMatchObject({ unordered: ['WEB-9'], error: expect.stringContaining('WEB-10') })
    rmSync(atrilHome(), { recursive: true, force: true })
  })

  it('the window reaches both calls', () => {
    const served = new Map<string, (...a: unknown[]) => unknown>()
    const splitter = { propose: vi.fn(), create: vi.fn() }
    serveSplit({ handle: (channel, answer) => void served.set(channel, answer as never) }, splitter)
    served.get('atril:split:propose')!({}, 'WEB-1')
    expect(splitter.propose.mock.calls).toEqual([['WEB-1']])
    served.get('atril:split:create')!({}, 'WEB-1', ['a'], [])
    expect(splitter.create.mock.calls).toEqual([['WEB-1', ['a'], []]])
  })
})
