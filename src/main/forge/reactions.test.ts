import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { createSecretStore } from '../credentials/store'
import { setLang } from '../lang'
import { cleanTmp, tmp } from '../test-helpers'
import { createThreads, type ThreadTarget } from './threads'

const GH = 'https://github.com/acme/api/pull/7'
const LAB = 'https://git.example.com'
const GL = `${LAB}/grp/shop/-/merge_requests/5`
const targets: Record<string, ThreadTarget> = { [GH]: { forge: 'github', ref: '/repos/acme/api/pulls/7', author: 'eva' }, [GL]: { forge: 'gitlab', ref: '/projects/10/merge_requests/5', author: 'eva' } }
const at = '2026-12-08T13:00:00Z'

beforeEach(() => {
  process.env['ATRIL_HOME'] = tmp()
  setLang('es')
})
afterEach(() => {
  delete process.env['ATRIL_HOME']
  cleanTmp()
})

type Q = { query: string; variables: Record<string, unknown> }
/** Both forges at once: REST answers `rest` by its path, GraphQL what `graph` says. */
async function forge(rest: Record<string, unknown[]>, graph: (q: Q) => unknown) {
  const store = createSecretStore({ isAvailable: () => true, encrypt: (s) => Buffer.from(s), decrypt: (b) => b.toString() })
  await store.saveSecret('github', { token: 't', site: 'https://github.com' }, { account: 'pau', site: 'https://github.com' })
  await store.saveSecret('gitlab', { token: 't', site: LAB }, { account: 'pau', site: LAB })
  const asked: Array<{ url: string } & Q> = []
  const f = async (input: URL | string, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(String(input))
    if (!url.pathname.endsWith('/graphql')) return new Response(JSON.stringify(rest[url.pathname] ?? []))
    const q = JSON.parse(String(init.body)) as Q
    // M58's own question is not of these tests.
    if (q.query.includes('isResolved')) return new Response('{}')
    asked.push({ url: url.href, ...q })
    const r = graph(q)
    return r instanceof Response ? r : new Response(JSON.stringify(r))
  }
  const s = createThreads({ store, fetchImpl: f as typeof fetch, target: (u) => targets[u] })
  const written = () => asked.filter((q) => q.query.startsWith('mutation')).map((q) => [/\{(\w+)\(/.exec(q.query)![1], q.variables])
  return { s, asked, written }
}

const group = (content: string, totalCount: number, logins: Array<string | null> = [], viewerHasReacted = false) => ({ content, viewerHasReacted, reactors: { totalCount, nodes: logins.map((login) => (login ? { login } : null)) } })
const ghNode = (databaseId: number, reactionGroups: unknown[] | undefined, viewerCanReact = true) => ({ id: `N${databaseId}`, databaseId, viewerCanReact, reactionGroups })
const ghSays = (comments: unknown[], threads: unknown[] = []) => ({ data: { repository: { pullRequest: { comments: { nodes: comments }, reviewThreads: { nodes: threads.map((t) => ({ comments: { nodes: [t] } })) } } } } })
const GH_REST = {
  '/repos/acme/api/pulls/7/comments': [{ id: 1, user: { login: 'eva' }, created_at: at, body: 'uno', path: 'a.ts', line: 1 }],
  '/repos/acme/api/issues/7/comments': [{ id: 20, user: { login: 'leo' }, created_at: at, body: 'veinte' }, { id: 21, user: { login: 'leo' }, created_at: at, body: 'veintiuno' }]
}
const award = (name: string, emoji: string | null, username: string | null) => ({ name, emoji, user: username ? { username } : null })
const glNote = (id: string, awards: unknown[] | undefined, awardEmoji = true) => ({ id: `gid://gitlab/${id}`, userPermissions: { awardEmoji }, awardEmoji: { nodes: awards } })
const glSays = (nodes: unknown[]) => ({ data: { projects: { nodes: [{ mergeRequest: { notes: { nodes } } }] } } })
const GL_REST = { '/api/v4/projects/10/merge_requests/5/discussions': [{ id: 'd1', individual_note: false, notes: [{ id: 8, author: { username: 'eva' }, created_at: at, body: 'ocho' }] }, { id: 'd2', individual_note: true, notes: [{ id: 19, author: { username: 'eva' }, created_at: at, body: 'nueve' }] }] }

const told = (r: Awaited<ReturnType<ReturnType<typeof createThreads>['read']>>) => ('threads' in r ? Object.fromEntries(r.threads.flatMap((t) => t.comments).map((c) => [c.id, [c.reactions, c.canReact]])) : r)

describe('reactions', () => {
  it('the reactions of both forges come with their comments', async () => {
    const gh = await forge(GH_REST, () =>
      ghSays([ghNode(20, [group('THUMBS_UP', 1, ['ana']), group('THUMBS_DOWN', 0), group('LAUGH', 1, [null]), group('HOORAY', 3, ['pau', 'ana', 'leo'], true), group('HEART', 9, ['a', 'b', 'c', 'pau', 'd', 'e'], true), group('MOON', 2), group('ROCKET', 7, ['a', 'b', 'c', 'd', 'e', 'f'])], false)], [ghNode(1, undefined)])
    )
    expect(told(await gh.s.read(GH, true))).toEqual({
      1: [[], true],
      20: [[{ emoji: '❤️', n: 9, mine: true, who: ['a', 'b', 'c', 'd', 'e'] }, { emoji: '🚀', n: 7, mine: false, who: ['a', 'b', 'c', 'd', 'e'] }, { emoji: '🎉', n: 3, mine: true, who: ['ana', 'leo'] }, { emoji: '👍', n: 1, mine: false, who: ['ana'] }, { emoji: '😄', n: 1, mine: false, who: [] }], undefined],
      // Beyond what the request brings: nothing is said of it.
      21: [undefined, undefined]
    })
    expect(gh.asked.map((q) => [q.url, q.variables])).toEqual([['https://api.github.com/graphql', { owner: 'acme', repo: 'api', number: 7 }]])
    expect(gh.asked[0]!.query).toContain('comments(first:100){nodes{id databaseId viewerCanReact')
    expect(gh.asked[0]!.query).toContain('reviewThreads(first:100){nodes{comments(first:30){nodes{id databaseId')
    expect(gh.asked[0]!.query).toContain('reactors(first:6)')
    // Neither the count of what waits nor the proposal of an answer asks for them.
    expect(told(await gh.s.read(GH))).toEqual({ 1: [undefined, undefined], 20: [undefined, undefined], 21: [undefined, undefined] })
    expect(gh.asked).toHaveLength(1)

    const many = ['a', 'b', 'c', 'pau', 'd', 'e', 'f'].map((u) => award('heart', '❤', u))
    const gl = await forge(GL_REST, () => glSays([glNote('DiffNote/8', [award('thumbsup', '👍', 'ana'), ...many, award('point_up_2', '👆', 'pau'), award('party_acme', null, 'ana'), award('party_acme', null, null)]), glNote('Note/19', [], false)]))
    expect(told(await gl.s.read(GL, true))).toEqual({
      8: [[{ emoji: '❤️', n: 7, mine: true, who: ['a', 'b', 'c', 'd', 'e'] }, { emoji: ':party_acme:', n: 2, mine: false, who: ['ana'] }, { emoji: '👍', n: 1, mine: false, who: ['ana'] }, { emoji: '👆', n: 1, mine: true, who: [] }], true],
      19: [[], undefined]
    })
    expect(gl.asked.map((q) => [q.url, q.variables])).toEqual([[`${LAB}/api/graphql`, { project: 'gid://gitlab/Project/10', iid: '5' }]])
    expect(gl.asked[0]!.query).toContain('notes(first:100,filter:ONLY_COMMENTS)')
    expect(gl.asked[0]!.query).not.toContain('unicode')

    // They cannot be read, in any of the ways a forge says so: the comments come all the same.
    for (const no of [{ errors: [{ message: 'x' }] }, new Response('x', { status: 403 }), { data: { repository: null, projects: null } }, { data: { repository: { pullRequest: null }, projects: { nodes: [] } } }, { data: { projects: { nodes: [{ mergeRequest: null }] } } }]) {
      const answer = () => (no instanceof Response ? no.clone() : no)
      expect(told(await (await forge(GH_REST, answer)).s.read(GH, true))).toEqual({ 1: [undefined, undefined], 20: [undefined, undefined], 21: [undefined, undefined] })
      expect(told(await (await forge(GL_REST, answer)).s.read(GL, true))).toEqual({ 8: [undefined, undefined], 19: [undefined, undefined] })
    }
  })

  it('a reaction is put and taken away once', async () => {
    const list = [ghNode(20, [group('HEART', 2, ['ana', 'pau'], true), group('THUMBS_UP', 1, ['leo']), group('EYES', 1, ['pau'], true)]), ghNode(21, [], false)]
    const gh = await forge({}, ({ query }) => (query.startsWith('mutation') ? { data: { ok: 1 } } : ghSays(list)))
    const heart = { emoji: '❤️', n: 2, mine: true, who: ['ana'] }, up = { emoji: '👍', n: 1, mine: false, who: ['leo'] }, eyes = { emoji: '👀', n: 1, mine: true, who: [] }
    expect(await gh.s.react(GH, '20', '👍', true)).toEqual({ reactions: [heart, { ...up, n: 2, mine: true }, eyes] })
    expect(await gh.s.react(GH, '20', '❤️', false)).toEqual({ reactions: [{ ...heart, n: 1, mine: false }, up, eyes] })
    expect(await gh.s.react(GH, '20', '👀', false)).toEqual({ reactions: [heart, up] })
    expect(await gh.s.react(GH, '20', '🚀', true)).toEqual({ reactions: [heart, up, eyes, { emoji: '🚀', n: 1, mine: true, who: [] }] })
    const sent = [['addReaction', { id: 'N20', name: 'THUMBS_UP' }], ['removeReaction', { id: 'N20', name: 'HEART' }], ['removeReaction', { id: 'N20', name: 'EYES' }], ['addReaction', { id: 'N20', name: 'ROCKET' }]]
    expect(gh.written()).toEqual(sent)
    // It is so already: nothing is sent.
    expect(await gh.s.react(GH, '20', '❤️', true)).toEqual({ reactions: [heart, up, eyes] })
    expect(await gh.s.react(GH, '20', '👍', false)).toEqual({ reactions: [heart, up, eyes] })
    expect(await gh.s.react(GH, '20', '🎉', false)).toEqual({ reactions: [heart, up, eyes] })
    const notHere = { error: 'Ese comentario no es de esta MR' }, no = (name: string) => ({ error: `${name} no lo ha permitido.`, fix: 'forge' })
    expect(await gh.s.react(GH, '99', '👍', true)).toEqual(notHere)
    expect(await gh.s.react(GH, '20', '👆', true)).toEqual(notHere)
    // One that somebody had and took away, and is not of the six.
    expect(await gh.s.react(GH, '20', '👎', true)).toEqual(notHere)
    expect(await gh.s.react(GH, '21', '👍', true)).toEqual(no('GitHub'))
    expect(await gh.s.react('https://github.com/otra/pull/1', '20', '👍', true)).toEqual({ error: 'Esta MR ya no está en la lista: actualiza' })
    expect(gh.written()).toEqual(sent)

    let errors: string[] | undefined = []
    const gl = await forge({}, ({ query }) => (query.startsWith('mutation') ? { data: { [query.includes('Add') ? 'awardEmojiAdd' : 'awardEmojiRemove']: errors ? { errors } : null } } : glSays([glNote('DiscussionNote/8', [award('point_up_2', '👆', 'ana'), award('tada', '🎉', 'pau')])])))
    const point = { emoji: '👆', n: 1, mine: false, who: ['ana'] }, tada = { emoji: '🎉', n: 1, mine: true, who: [] }
    expect(await gl.s.react(GL, '8', '👆', true)).toEqual({ reactions: [{ ...point, n: 2, mine: true }, tada] })
    expect(await gl.s.react(GL, '8', '🎉', false)).toEqual({ reactions: [point] })
    const gid = 'gid://gitlab/DiscussionNote/8'
    expect(gl.written()).toEqual([['awardEmojiAdd', { id: gid, name: 'point_up_2' }], ['awardEmojiRemove', { id: gid, name: 'tada' }]])
    // GitLab says no inside a good answer.
    errors = ['Name is not a valid emoji name']
    expect(await gl.s.react(GL, '8', '👍', true)).toEqual(no('GitLab'))
    errors = undefined
    expect(await gl.s.react(GL, '8', '👍', true)).toEqual(no('GitLab'))
    // One that nobody has left there yet has its name too.
    expect(gl.written().at(-1)).toEqual(['awardEmojiAdd', { id: gid, name: 'thumbsup' }])
    // An answer without that MR is of ours to know, and it is not said as the forge's.
    await expect((await forge({}, () => ({ data: { repository: { pullRequest: null } } }))).s.react(GH, '20', '👍', true)).rejects.toThrow('of null')
    const out = await forge({}, () => new Response('x', { status: 500 }))
    expect(await out.s.react(GL, '8', '👍', true)).toMatchObject({ error: expect.stringContaining('GitLab') })
  })
})
