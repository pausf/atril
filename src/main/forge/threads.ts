import type { MrComment, MrLineNote, MrLineResult, MrReply, MrReactResult, MrResolveResult, MrThread, MrThreads } from '../../preload/api'
import { REACTIONS } from '../../preload/reactions'
import { FORGE_NAME, forgeApi, type ForgeId } from '../credentials/forge'
import type { SecretStore } from '../credentials/store'
import { t } from '../lang'
import { netProblem, type NetProblem } from '../net-problem'
import { githubEvents, gitlabEvents, type GhEvent } from './events'
import { postLine } from './linecomments'
import { afterIt, readReactions, sendReaction, type Ask } from './reactions'
import { Failure as Refused } from './scores'

/** What main keeps per listed row (all three lists): the API path never leaves main. */
export interface ThreadTarget {
  forge: ForgeId
  ref: string
  author: string
}

const PAGES = 3
/** What GitHub takes in one comment is 65,536. */
const COMMENT_CHARS = 60_000
const GENERAL = 'general'

interface GhComment {
  id: number
  in_reply_to_id?: number
  path?: string
  line?: number | null
  original_line?: number | null
  start_line?: number | null
  start_side?: string | null
  side?: string
  diff_hunk?: string
  user?: { login?: string }
  author?: { username?: string }
  created_at: string
  body?: string
}
interface GlNote {
  id: number
  system?: boolean
  resolvable?: boolean
  resolved?: boolean
  author?: { username?: string }
  created_at: string
  body?: string
  suggestions?: Array<{ appliable?: boolean; applied?: boolean }>
  position?: { new_path?: string | null; old_path?: string | null; new_line?: number | null; old_line?: number | null }
}
interface GlDiscussion {
  id: string
  individual_note?: boolean
  notes?: GlNote[]
}

/** M58: REST does not say whether a thread is resolved, nor resolves it. */
const STATES = `query($owner:String!,$repo:String!,$number:Int!,$after:String){repository(owner:$owner,name:$repo){pullRequest(number:$number){reviewThreads(first:100,after:$after){pageInfo{hasNextPage endCursor} nodes{id isResolved comments(first:1){nodes{databaseId}}}}}}}`
interface GhStates {
  repository?: { pullRequest?: { reviewThreads?: { pageInfo?: { hasNextPage?: boolean; endCursor?: string }; nodes?: Array<{ id: string; isResolved: boolean; comments?: { nodes?: Array<{ databaseId?: number }> } }> } } }
}

class Failure extends Error {
  constructor(readonly problem: NetProblem | { error: string; detail?: string; fix?: NetProblem['fix'] }) {
    super(problem.error)
  }
}

/** W150 for a post: the sentence, and when the forge answered, its code and its fix. */
const failed = ({ problem: p }: Failure): { error: string; detail?: string; fix?: NetProblem['fix'] } => ({ error: p.error, ...(p.detail && { detail: p.detail }), ...(p.fix && { fix: p.fix }) })

const changes = (c: GhComment | GlNote): Pick<MrComment, 'changes'> => ('suggestions' in c && c.suggestions?.length ? { changes: c.suggestions.map((s) => (s.applied ? 'applied' : s.appliable ? 'open' : 'closed')) } : {})

const comment = (c: GhComment | GlNote): MrComment => ({
  id: String(c.id),
  author: ('user' in c && c.user?.login) || c.author?.username || '',
  at: c.created_at,
  body: c.body ?? '',
  ...changes(c)
})

type Draft = Omit<MrThread, 'yourTurn'>

/** M18, M20: oldest first inside a thread; threads by their first comment, «General» last. */
function finish(drafts: Draft[], general: MrComment[], forge: ForgeId, you: string, author: string): MrThread[] {
  const all = general.length ? [...drafts, { id: GENERAL, forge, comments: general }] : drafts
  for (const d of all) d.comments.sort((a, b) => a.at.localeCompare(b.at))
  const first = (d: Draft): string => (d.id === GENERAL ? '￿' : (d.comments[0]?.at ?? ''))
  return all
    .sort((a, b) => first(a).localeCompare(first(b)))
    .map((d) => {
      const last = d.comments.at(-1)
      const involved = author === you || d.comments.slice(0, -1).some((c) => c.author === you)
      return { ...d, yourTurn: !!last && last.author !== you && involved }
    })
}

function github(review: GhComment[], issue: GhComment[]): { drafts: Draft[]; general: MrComment[] } {
  const roots = new Map<number, GhComment[]>()
  for (const c of review) {
    const root = c.in_reply_to_id ?? c.id
    roots.set(root, [...(roots.get(root) ?? []), c])
  }
  const drafts = [...roots].map(([id, cs]): Draft => {
    const root = cs.find((c) => c.id === id) ?? cs[0]!
    const line = root.line ?? root.original_line
    const code = root.diff_hunk?.split('\n').at(-1)
    return {
      id: String(id),
      forge: 'github',
      ...(root.path && { file: root.path }),
      ...(line != null && { line }),
      ...(root.line == null && line != null && { outdated: true as const }),
      ...(root.line != null && root.start_line != null && (root.start_side === 'LEFT' ? { mixed: true as const } : { from: root.start_line })),
      ...(root.side === 'LEFT' && { side: 'old' as const }),
      ...(code && { code }),
      comments: cs.map(comment)
    }
  })
  return { drafts, general: issue.map(comment) }
}

function gitlab(discussions: GlDiscussion[]): { drafts: Draft[]; general: MrComment[] } {
  const drafts: Draft[] = []
  const general: MrComment[] = []
  for (const d of discussions) {
    const notes = (d.notes ?? []).filter((n) => !n.system)
    if (notes.length === 0) continue
    if (d.individual_note) {
      general.push(...notes.map(comment))
      continue
    }
    const pos = notes[0]!.position
    const file = pos?.new_path ?? pos?.old_path
    const line = pos?.new_line ?? pos?.old_line
    const old = pos?.new_line == null && pos?.old_line != null
    const resolvable = notes.filter((n) => n.resolvable)
    drafts.push({
      id: d.id,
      forge: 'gitlab',
      ...(file && { file }),
      ...(line != null && { line }),
      ...(old && { side: 'old' as const }),
      ...(resolvable.length > 0 && { resolved: resolvable.every((n) => n.resolved) }),
      comments: notes.map(comment)
    })
  }
  return { drafts, general }
}

interface Deps {
  store: SecretStore
  fetchImpl?: typeof fetch
  /** M22: the listed row behind an URL, checked on every call. */
  target: (url: string) => ThreadTarget | undefined
}

/** M18–M22: an MR's threads and the person's replies, only for MRs of the latest listing. */
export function createThreads({ store, fetchImpl = fetch, target }: Deps) {
  async function session(url: string) {
    const tgt = target(url)
    if (!tgt) throw new Failure({ error: t('This MR is no longer in the list: refresh') })
    const secret = await store.readSecret(tgt.forge).catch(() => null)
    if (!secret?.['token']) throw new Failure({ error: t('Connect GitHub or GitLab in Settings'), fix: 'settings' })
    const name = FORGE_NAME[tgt.forge]
    const { base, headers } = forgeApi(tgt.forge, secret['site'] ?? 'https://gitlab.com', secret['token'])
    const call = async (path: string, init: RequestInit = {}): Promise<Response> => {
      let res: Response
      try {
        // A redirect would carry the token to another host.
        res = await fetchImpl(new URL(`${base}${path}`), { ...init, headers: { ...headers, ...(init.body && { 'Content-Type': 'application/json' }) }, redirect: 'error', signal: AbortSignal.timeout(10_000) })
      } catch (err) {
        throw new Failure(netProblem(name, { error: err }))
      }
      if (!res.ok) throw new Failure(netProblem(name, { status: res.status }))
      return res
    }
    const you = (await store.hasSecret(tgt.forge)).account ?? ''
    return { tgt, call, you }
  }

  /** M19: 3 pages of 100; `more` when the forge says there is a next one after them. */
  async function pages<T>(call: (path: string) => Promise<Response>, path: string): Promise<{ items: T[]; more: boolean }> {
    const items: T[] = []
    for (let page = 1; page <= PAGES; page++) {
      const res = await call(`${path}?per_page=100&page=${page}`)
      const body = (await res.json()) as unknown
      if (Array.isArray(body)) items.push(...(body as T[]))
      const next = /rel="next"/.test(res.headers.get('link') ?? '') || !!res.headers.get('x-next-page')
      if (!next) return { items, more: false }
    }
    return { items, more: true }
  }

  type Session = Awaited<ReturnType<typeof session>>

  async function graphql<T>({ call, tgt }: Session, query: string, variables: object): Promise<T> {
    const r = (await (await call(tgt.forge === 'github' ? '/graphql' : '/../graphql', { method: 'POST', body: JSON.stringify({ query, variables }) })).json()) as { data?: T; errors?: unknown[] }
    // GraphQL refuses with a 200 and its reasons in the body.
    if (r.errors?.length || !r.data) throw new Failure({ error: t('{forge} did not allow it.', { forge: FORGE_NAME[tgt.forge] }), fix: 'forge' })
    return r.data
  }

  /** M58: thread id (its first comment's) → GraphQL's own id and state. */
  async function states(s: Session): Promise<Map<string, { node: string; resolved: boolean }>> {
    const [, owner, repo, number] = /^\/repos\/([^/]+)\/([^/]+)\/pulls\/(\d+)$/.exec(s.tgt.ref) ?? []
    const out = new Map<string, { node: string; resolved: boolean }>()
    let after: string | undefined
    for (let page = 1; page <= PAGES; page++) {
      const found = (await graphql<GhStates>(s, STATES, { owner, repo, number: Number(number), after })).repository?.pullRequest?.reviewThreads
      for (const n of found?.nodes ?? []) out.set(String(n.comments?.nodes?.[0]?.databaseId), { node: n.id, resolved: n.isResolved })
      if (!found?.pageInfo?.hasNextPage) break
      after = found.pageInfo.endCursor
    }
    return out
  }

  const asking = (s: Session): Ask => (query, variables) => graphql(s, query, variables)
  const reacted = (s: Session) => readReactions(s.tgt.forge, s.tgt.ref, s.you, asking(s))

  const issueRef = (ref: string): string => ref.replace(/\/pulls\/(\d+)$/, '/issues/$1')

  return {
    /** `whole` (M100, M103): what happened and the reactions too, which cost more requests. */
    async read(url: string, whole = false): Promise<MrThreads> {
      try {
        const s = await session(url)
        const { tgt, call, you } = s
        // M103: a failure of theirs costs only them.
        const reactions = whole ? reacted(s).catch(() => undefined) : undefined
        const withThem = async (threads: MrThread[]): Promise<MrThread[]> => {
          const known = await reactions
          for (const c of known ? threads.flatMap((th) => th.comments) : []) {
            const r = known!.get(c.id)
            if (r) Object.assign(c, { reactions: r.reactions, ...(r.canReact && { canReact: true }) })
          }
          return threads
        }
        if (tgt.forge === 'github') {
          const [review, issue, resolved, log] = await Promise.all([
            pages<GhComment>(call, `${tgt.ref}/comments`),
            pages<GhComment>(call, `${issueRef(tgt.ref)}/comments`),
            // M58: without their state the threads are still worth reading.
            states(s).catch(() => new Map<string, { resolved: boolean }>()),
            whole ? pages<GhEvent>(call, `${issueRef(tgt.ref)}/timeline`).catch(() => undefined) : undefined
          ])
          const { drafts, general } = github(review.items, issue.items)
          const known = drafts.map((d) => ({ ...d, ...(resolved.has(d.id) && { resolved: resolved.get(d.id)!.resolved }) }))
          return { threads: await withThem(finish(known, general, 'github', you, tgt.author)), more: review.more || issue.more, ...(log && { events: githubEvents(log.items), ...(log.more && { eventsCut: true as const }) }) }
        }
        const r = await pages<GlDiscussion>(call, `${tgt.ref}/discussions`)
        const { drafts, general } = gitlab(r.items)
        return { threads: await withThem(finish(drafts, general, 'gitlab', you, tgt.author)), more: r.more, ...(whole && { events: gitlabEvents(r.items.flatMap((d) => d.notes ?? [])) }) }
      } catch (err) {
        if (err instanceof Failure) return { error: err.message }
        throw err
      }
    },

    /** M21: one request per call; the window disables Enviar while it runs. */
    async reply(url: string, threadId: string, body: string): Promise<MrReply> {
      try {
        if (!body.trim()) throw new Failure({ error: t('Write a reply') })
        const { tgt, call } = await session(url)
        const valid = threadId === GENERAL || (tgt.forge === 'github' ? /^\d+$/ : /^[0-9a-f]+$/).test(threadId)
        if (!valid) throw new Failure({ error: t('That thread is not in this MR') })
        const path =
          tgt.forge === 'github'
            ? threadId === GENERAL ? `${issueRef(tgt.ref)}/comments` : `${tgt.ref}/comments/${threadId}/replies`
            : threadId === GENERAL ? `${tgt.ref}/notes` : `${tgt.ref}/discussions/${threadId}/notes`
        const res = await call(path, { method: 'POST', body: JSON.stringify({ body }) })
        return { comment: comment((await res.json()) as GhComment) }
      } catch (err) {
        if (err instanceof Failure) return failed(err)
        throw err
      }
    },

    /** M76: one comment on a line, posted once and only at the commit the person was reading. */
    async commentLine(url: string, note: MrLineNote): Promise<MrLineResult> {
      if (!note.body.trim() || note.body.length > COMMENT_CHARS) return { error: t('Write a comment of up to 60,000 characters') }
      const tgt = target(url)
      if (!tgt) return { error: t('This MR is no longer in the list: refresh') }
      const secret = await store.readSecret(tgt.forge).catch(() => undefined)
      if (!secret?.['token']) return { error: t('Connect GitHub or GitLab in Settings'), fix: 'settings' }
      try {
        const r = await postLine(tgt, secret, fetchImpl, note)
        if (r === 'posted') return { posted: true }
        return { error: r === 'moved' ? t('The MR has changed since you opened it: refresh and look at it again.') : t('The forge did not take a comment on that line') }
      } catch (err) {
        if (err instanceof Refused) return { error: err.message }
        throw err
      }
    },

    /** M104: puts one reaction or takes it away, only on a comment of this MR and only when it is not so already. */
    async react(url: string, commentId: string, emoji: string, on: boolean): Promise<MrReactResult> {
      try {
        const s = await session(url)
        const c = (await reacted(s)).get(commentId)
        const name = REACTIONS.includes(emoji) || c?.reactions.some((r) => r.emoji === emoji) ? c?.names.get(emoji) : undefined
        if (!c || !name) throw new Failure({ error: t('That comment is not in this MR') })
        const refused = new Failure({ error: t('{forge} did not allow it.', { forge: FORGE_NAME[s.tgt.forge] }), fix: 'forge' })
        if (!c.canReact) throw refused
        const reactions = afterIt(c.reactions, emoji, on)
        if (reactions !== c.reactions && !(await sendReaction(s.tgt.forge, c.node, name, on, asking(s)))) throw refused
        return { reactions }
      } catch (err) {
        if (err instanceof Failure) return failed(err)
        throw err
      }
    },

    /** M59: resolves or reopens one thread. */
    async resolve(url: string, threadId: string, resolved: boolean): Promise<MrResolveResult> {
      try {
        const s = await session(url)
        const unknown = new Failure({ error: t('That thread is not in this MR') })
        if (s.tgt.forge === 'github') {
          const node = (await states(s)).get(threadId)?.node
          if (!node) throw unknown
          await graphql(s, `mutation($id:ID!){${resolved ? 'resolve' : 'unresolve'}ReviewThread(input:{threadId:$id}){thread{isResolved}}}`, { id: node })
        } else {
          if (!/^[0-9a-f]+$/.test(threadId)) throw unknown
          await s.call(`${s.tgt.ref}/discussions/${threadId}?resolved=${resolved}`, { method: 'PUT' })
        }
        return { resolved }
      } catch (err) {
        if (err instanceof Failure) return failed(err)
        throw err
      }
    }
  }
}
