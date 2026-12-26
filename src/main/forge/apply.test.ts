import { afterEach, beforeEach, expect, it } from 'vitest'
import type { Change } from '../../preload/suggestion'
import { setLang } from '../lang'
import { cleanTmp, tmp } from '../test-helpers'
import { type Answers, forges, GH_URL, GL_URL } from './act-helpers'
import { createApply, replaced } from './apply'

const PULL = 'GET /repos/acme/api/pulls/7'
const NOTES = 'GET /repos/acme/api/pulls/comments'
const GIT = '/repos/eva/api/git'
const REF = `PATCH ${GIT}/refs/heads/feat/a%20b`
const HEAD = `GET ${GIT}/ref/heads/feat/a%20b`
const MR = 'GET /projects/10/merge_requests/5'
const TALK = `${MR}/discussions/d1`
const PUT = 'PUT /suggestions/31/apply'
const F = '```'
const fence = (lines: string, word = 'suggestion'): string => `${F}${word}\n${lines}${F}`

/** What the window sends. */
const what = { thread: '1', comment: '1', nth: 0, head: 'abc', change: { lines: ['dos'] } as Change }
const labWhat = { ...what, thread: 'd1', comment: '8', change: { lines: ['a'] } as Change }
const root = { id: 1, pull_request_url: 'https://api.github.com/repos/acme/api/pulls/7', path: 'src/a.sh', line: 3, start_line: 2, side: 'RIGHT', start_side: 'RIGHT', body: `Mejor:\n\n${fence('dos\n')}`, user: { login: 'marta' } }
const file = (text: string | Buffer) => ({ content: Buffer.from(text).toString('base64').replace(/(.{20})/g, '$1\n') })
/** A fork's branch, and an executable file two folders down. */
const hub = (o: Answers = {}): Answers => ({
  [PULL]: { head: { sha: 'abc', ref: 'feat/a b', repo: { full_name: 'eva/api' } } },
  [`${NOTES}/1`]: root,
  [`GET ${GIT}/commits/abc`]: { tree: { sha: 't0' } },
  [`GET ${GIT}/trees/t0`]: { tree: [{ path: 'docs', sha: 'x', mode: '040000', type: 'tree' }, { path: 'src', sha: 't1', mode: '040000', type: 'tree' }] },
  [`GET ${GIT}/trees/t1`]: { tree: [{ path: 'b.sh', sha: 'x', mode: '100644', type: 'blob' }, { path: 'a.sh', sha: 'b1', mode: '100755', type: 'blob' }] },
  [`GET ${GIT}/blobs/b1`]: file('1\r\n2\r\n3\r\n4 ñ\r\n'),
  [`POST ${GIT}/trees`]: { sha: 't9' },
  [`POST ${GIT}/commits`]: { sha: 'c9' },
  [HEAD]: { object: { sha: 'abc' } },
  [REF]: {},
  ...o
})
/** What GitLab says it will put in, and where. */
const says = (id: number, to_content: string | undefined, o: object = {}) => ({ id, appliable: true, from_line: 3, to_line: 3, to_content, ...o })
const note = (o: object = {}) => ({ id: 8, body: `${fence('a\n')}\n${fence('b\n')}`, suggestions: [says(30, 'a\n'), says(31, 'b\n')], ...o })
const lab = (o: Answers = {}): Answers => ({ [MR]: { sha: 'abc' }, [TALK]: { notes: [{ id: 7 }, note()] }, [PUT]: {}, ...o })

const MOVED = { error: 'La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.', fix: 'retry' }
const STALE = { error: 'Ese cambio ya no encaja con el código: actualiza y vuelve a mirarlo.', fix: 'retry' }
const NOT_TEXT = { error: 'Este archivo no se puede cambiar desde aquí.', fix: 'forge' }

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  setLang('es')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

async function run(url: string, answers: Answers, o: object = {}, confirmed = true) {
  const f = await forges('mine', answers)
  return { r: await createApply(f.deps)(url, { ...(url === GH_URL ? what : labWhat), ...o }, confirmed), writes: f.writes(), calls: f.calls }
}

it('lines are replaced and nothing else', () => {
  const of = (text: string, from: number, to: number, ...lines: string[]) => replaced(text, from, to, lines)
  expect([of('1\n2\n3\n', 2, 2, 'a', 'b'), of('1\n2\n3\n', 1, 3, 'a'), of('1\n2\n3\n', 2, 3), of('1\n2\n3', 3, 3, 'a', 'b'), of('1\n2\n3', 1, 1, 'a')]).toEqual(['1\na\nb\n3\n', 'a\n', '1\n', '1\n2\na\nb', 'a\n2\n3'])
  expect([of('1\r\n2\r\n', 2, 2, 'a', 'b'), of('1\r\n2', 2, 2, 'a', 'b'), of('1\r\n2\r\n3', 1, 1, 'a'), of('1\n2\r\n', 1, 1, 'a'), of('1', 1, 1, 'a', 'b'), of('1\r\n2\n3', 2, 3, 'a', 'b')]).toEqual(['1\r\na\r\nb\r\n', '1\r\na\r\nb', 'a\r\n2\r\n3', 'a\n2\r\n', 'a\nb', '1\r\na\nb'])
  // Nothing left of the last line, and a mark at the start that nobody sees.
  expect([of('1\r\n2\r\n3', 3, 3), of('1\n2', 2, 2), of('1', 1, 1), of('\uFEFF1\n2\n', 1, 1, 'a'), of('\uFEFF1\n2\n', 2, 2, 'a')]).toEqual(['1\r\n2', '1', '', '\uFEFFa\n2\n', '\uFEFF1\na\n'])
  // An odd line end somewhere else, or in what comes, is nobody's business.
  expect([of('1\n2\r', 1, 1, 'a'), of('1\n2\r', 1, 1), of('1\n2', 2, 2, 'a\r')]).toEqual(['a\n2\r', '2\r', '1\na\r'])
  expect([of('1\n2\n', 0, 1, 'a'), of('1\n2\n', 2, 1, 'a'), of('1\n2\n', 2, 3, 'a'), of('', 1, 1, 'a'), of('1\n2', 1, 3, 'a')]).toEqual([null, null, null, null, null])
})

it('a proposed change is applied once', async () => {
  // GitHub: the lines, line ends, mode, author, branch and repository are the file's own.
  const gh = await run(GH_URL, hub())
  expect(gh.r).toEqual({ done: true })
  expect(gh.writes).toEqual([
    [`POST ${GIT}/trees`, { base_tree: 't0', tree: [{ path: 'src/a.sh', mode: '100755', type: 'blob', content: '1\r\ndos\r\n4 ñ\r\n' }] }],
    [`POST ${GIT}/commits`, { message: 'Apply suggestion from marta', tree: 't9', parents: ['abc'] }],
    [REF, { sha: 'c9', force: false }]
  ])
  // On one line, with its own numbers, and in an answer to the thread's first comment.
  const content = (w: unknown[][]): unknown => (w[0]?.[1] as { tree: Array<{ content: string }> }).tree[0]!.content
  expect(content((await run(GH_URL, hub({ [`${NOTES}/1`]: { ...root, start_line: null } }))).writes)).toBe('1\r\n2\r\ndos\r\n4 ñ\r\n')
  const answer = { id: 2, in_reply_to_id: 1, body: `${fence('x\n')}\n${fence('', 'suggestion:-1+1')}`, user: { login: 'leo' } }
  const second = await run(GH_URL, hub({ [`${NOTES}/2`]: answer }), { comment: '2', nth: 1, change: { lines: [], above: 1, below: 1 } })
  expect(content(second.writes)).toBe('1\r\n')
  expect(second.writes[1]).toEqual([`POST ${GIT}/commits`, { message: 'Apply suggestion from leo', tree: 't9', parents: ['abc'] }])
  const plain = await run(GH_URL, hub({ [`GET ${GIT}/trees/t1`]: { tree: [{ path: 'a.sh', sha: 'b1', mode: '100644', type: 'blob' }] } }))
  expect(plain.writes[0]![1]).toMatchObject({ tree: [{ mode: '100644' }] })
  expect((await run(GH_URL, hub({ [`${NOTES}/1`]: { ...root, user: null } }))).writes[1]![1]).toMatchObject({ message: 'Apply suggestion from' })

  // GitLab does it, by the id of that change.
  const gl = await run(GL_URL, lab(), { nth: 1, change: { lines: ['b'] } })
  expect([gl.r, gl.writes]).toEqual([{ done: true }, [[PUT, {}]]])

  // Its last line may end in nothing or as Windows does, and take its neighbours or the top of the file.
  for (const [body, change, s] of [
    [fence('a\nb\n'), { lines: ['a', 'b'] }, says(30, 'a\r\nb')],
    [fence('a\n\n'), { lines: ['a', ''] }, says(30, 'a\n\n')],
    [fence('\n'), { lines: [''] }, says(30, '\n')],
    [fence('', 'suggestion:-1+2'), { lines: [], above: 1, below: 2 }, says(30, '', { from_line: 2, to_line: 5 })],
    [fence('a\n', 'suggestion:-4+0'), { lines: ['a'], above: 4, below: 0 }, says(30, 'a\n', { from_line: 1 })]
  ] as Array<[string, Change, object]>) expect((await run(GL_URL, lab({ [TALK]: { notes: [note({ body, suggestions: [s] })] }, 'PUT /suggestions/30/apply': {} }), { change })).r, body).toEqual({ done: true })

  // Not confirmed, not own, not listed.
  const gone = { error: 'Esta MR ya no está en la lista: actualiza', fix: 'retry' }
  expect(await run(GH_URL, hub(), {}, false)).toEqual({ r: gone, writes: [], calls: [] })
  expect((await run('https://x.test/1', hub())).r).toEqual(gone)
  expect(await createApply((await forges('review', hub())).deps)(GH_URL, what, true)).toEqual(gone)
})

it('a change that no longer fits is not applied', async () => {
  // Nothing is written when the head, the comment, its change or its lines are others.
  const none = async (url: string, answers: Answers, want: object, o: object = {}): Promise<void> => {
    const { r, writes } = await run(url, answers, o)
    expect([r, writes], JSON.stringify(o)).toEqual([want, []])
  }
  await none(GH_URL, hub(), MOVED, { head: 'old' })
  await none(GL_URL, lab(), MOVED, { head: 'old' })
  await none(GH_URL, hub({ [PULL]: {} }), MOVED)
  for (const p of [{ repo: null }, { ref: undefined }]) await none(GH_URL, hub({ [PULL]: { head: { sha: 'abc', ref: 'x', repo: { full_name: 'eva/api' }, ...p } } }), STALE)
  for (const p of [{ pull_request_url: 'https://api.github.com/repos/acme/api/pulls/17' }, { pull_request_url: undefined }, { path: undefined }, { line: null }, { side: 'LEFT' }, { start_side: 'LEFT' }, { body: 'nada' }, { body: undefined }, { line: 9 }, { body: fence('2\n3\n') }]) await none(GH_URL, hub({ [`${NOTES}/1`]: { ...root, ...p } }), STALE)
  await none(GH_URL, hub(), STALE, { nth: 1 })
  // The comment says another thing than when it was read.
  for (const change of [{ lines: ['otra'] }, { lines: ['dos'], above: 0, below: 0 }]) await none(GH_URL, hub(), STALE, { change })
  await none(GL_URL, lab(), STALE, { change: { lines: ['b'] } })
  // It is in the code already: adding it again would leave it twice.
  const twice = { lines: ['3', '4 ñ'] }
  await none(GH_URL, hub({ [`${NOTES}/1`]: { ...root, start_line: null, body: fence('3\n4 ñ\n') } }), STALE, { change: twice })
  // GitLab would put in another text, take other lines, or does not say.
  for (const s of [says(30, 'B\n'), says(30, 'a\n\n'), says(30, 'a\n', { to_line: 9 }), says(30, undefined)]) await none(GL_URL, lab({ [TALK]: { notes: [note({ suggestions: [s, says(31, 'b\n')] })] } }), STALE)
  await none(GH_URL, hub({ [`${NOTES}/1`]: 404 }), STALE)
  await none(GH_URL, hub({ [`${NOTES}/2`]: { id: 2, in_reply_to_id: 5, body: fence('x\n') } }), STALE, { comment: '2', change: { lines: ['x'] } })
  await none(GH_URL, hub({ [`GET ${GIT}/trees/t1`]: { tree: [] } }), STALE)
  for (const p of [{ notes: [] }, {}, { notes: [note({ suggestions: undefined })] }, { notes: [note({ suggestions: [says(30, 'a\n', { appliable: false }), says(31, 'b\n')] })] }, { notes: [note({ body: fence('a\n') })] }, { notes: [note({ body: undefined })] }]) await none(GL_URL, lab({ [TALK]: p }), STALE)
  await none(GL_URL, lab({ [TALK]: 404 }), STALE)
  await none(GL_URL, lab(), STALE, { nth: 2 })
  // Not a file of text.
  for (const p of [{ mode: '120000', type: 'blob' }, { mode: '160000', type: 'commit' }, { mode: '100644', type: 'tree' }]) await none(GH_URL, hub({ [`GET ${GIT}/trees/t1`]: { tree: [{ path: 'a.sh', sha: 'b1', ...p }] } }), NOT_TEXT)
  for (const bytes of [Buffer.from([49, 10, 0, 10, 51, 10]), Buffer.from([49, 10, 0xff, 10, 51, 10])]) await none(GH_URL, hub({ [`GET ${GIT}/blobs/b1`]: file(bytes) }), NOT_TEXT)
  // A reading that fails says so itself.
  await none(GH_URL, hub({ [`${NOTES}/1`]: 500 }), { error: 'GitHub está fallando ahora mismo.', detail: 'HTTP 500', fix: 'retry' })
  await none(GL_URL, lab({ [TALK]: 500 }), { error: 'GitLab está fallando ahora mismo.', detail: 'HTTP 500', fix: 'retry' })

  // The branch moves meanwhile: GitHub's word for it is one of these, so its head is read again.
  const tip = (sha: string) => ({ object: { sha } })
  for (const status of [409, 422]) expect((await run(GH_URL, hub({ [REF]: status, [HEAD]: (n: number) => tip(n === 1 ? 'abc' : 'new') }))).r).toEqual(MOVED)
  // Gone back before the last step, which GitHub would take: the branch is not touched.
  const back = await run(GH_URL, hub({ [HEAD]: tip('old') }))
  expect([back.r, back.writes.some(([w]) => w === REF)]).toEqual([MOVED, false])
  expect((await run(GH_URL, hub({ [HEAD]: {} }))).r).toEqual(MOVED)
  const no = (name: string) => ({ error: `${name} no ha dejado aplicar el cambio.`, fix: 'forge' })
  for (const status of [401, 403, 404, 405, 422]) {
    expect((await run(GH_URL, hub({ [REF]: status }))).r).toEqual(no('GitHub'))
    expect((await run(GL_URL, lab({ [PUT]: status }), { nth: 1, change: { lines: ['b'] } })).r).toEqual(no('GitLab'))
  }
  expect((await run(GH_URL, hub({ [`POST ${GIT}/trees`]: 404 }))).writes).toHaveLength(1)
  expect((await run(GL_URL, lab({ [PUT]: 400 }), { nth: 1, change: { lines: ['b'] } })).r).toEqual(STALE)
  expect((await run(GH_URL, hub({ [REF]: 503 }))).r).toMatchObject({ detail: 'HTTP 503' })
})
