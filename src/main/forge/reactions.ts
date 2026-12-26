import type { MrReaction } from '../../preload/api'
import type { ForgeId } from '../credentials/forge'

const NAMES = 5
const GITHUB: Record<string, string> = { THUMBS_UP: '👍', THUMBS_DOWN: '👎', LAUGH: '😄', HOORAY: '🎉', CONFUSED: '😕', HEART: '❤️', ROCKET: '🚀', EYES: '👀' }
const GITLAB: Record<string, string> = { thumbsup: '👍', tada: '🎉', heart: '❤️', smile: '😄', eyes: '👀', rocket: '🚀' }

/** What is known of a comment: `node` is the forge's own id and `names` what it calls each emoji; neither leaves main. */
export interface Reacted {
  node: string
  canReact: boolean
  reactions: MrReaction[]
  names: Map<string, string>
}
export type Ask = <T>(query: string, variables: object) => Promise<T>

interface GhNode {
  id: string
  databaseId?: number
  viewerCanReact?: boolean
  reactionGroups?: Array<{ content: string; viewerHasReacted: boolean; reactors: { totalCount: number; nodes?: Array<{ login?: string } | null> } }>
}
interface GhAnswer {
  repository?: { pullRequest?: { comments?: { nodes?: GhNode[] }; reviewThreads?: { nodes?: Array<{ comments?: { nodes?: GhNode[] } }> } } }
}
interface GlNote {
  id: string
  userPermissions?: { awardEmoji?: boolean }
  awardEmoji?: { nodes?: Array<{ name: string; emoji?: string | null; user?: { username?: string } | null }> }
}
interface GlAnswer {
  projects?: { nodes?: Array<{ mergeRequest?: { notes?: { nodes?: GlNote[] } } | null }> }
}

const GH_COMMENT = `nodes{id databaseId viewerCanReact reactionGroups{content viewerHasReacted reactors(first:${NAMES + 1}){totalCount nodes{... on User{login} ... on Bot{login} ... on Organization{login} ... on Mannequin{login}}}}}`
const GH_READ = `query($owner:String!,$repo:String!,$number:Int!){repository(owner:$owner,name:$repo){pullRequest(number:$number){comments(first:100){${GH_COMMENT}} reviewThreads(first:100){nodes{comments(first:30){${GH_COMMENT}}}}}}}`
// `unicode` is not asked for: a group's own drawing has none, and the whole answer would fail.
const GL_READ = 'query($project:ID!,$iid:String!){projects(ids:[$project]){nodes{mergeRequest(iid:$iid){notes(first:100,filter:ONLY_COMMENTS){nodes{id userPermissions{awardEmoji} awardEmoji(first:100){nodes{name emoji user{username}}}}}}}}}'

/** M103: most first; with the same count, as the forge gives them. */
const sorted = (all: MrReaction[]): MrReaction[] => all.filter((r) => r.n > 0).sort((a, b) => b.n - a.n)

function onGithub(c: GhNode, you: string): Reacted {
  const names = new Map(Object.entries(GITHUB).map(([name, emoji]) => [emoji, name]))
  const reactions = (c.reactionGroups ?? []).flatMap(({ content, viewerHasReacted: mine, reactors }): MrReaction[] => {
    const emoji = GITHUB[content]
    const who = (reactors.nodes ?? []).flatMap((u) => (u?.login && u.login !== you ? [u.login] : []))
    return emoji ? [{ emoji, n: reactors.totalCount, mine, who: who.slice(0, NAMES) }] : []
  })
  return { node: c.id, canReact: c.viewerCanReact === true, reactions: sorted(reactions), names }
}

function onGitlab(c: GlNote, you: string): Reacted {
  const names = new Map(Object.entries(GITLAB).map(([name, emoji]) => [emoji, name]))
  const all = new Map<string, MrReaction>()
  for (const { name, emoji: drawn, user } of c.awardEmoji?.nodes ?? []) {
    const emoji = GITLAB[name] ?? (drawn || `:${name}:`)
    names.set(emoji, name)
    const r = all.get(emoji) ?? { emoji, n: 0, mine: false, who: [] }
    all.set(emoji, r)
    r.n++
    if (user?.username === you) r.mine = true
    else if (user?.username && r.who.length < NAMES) r.who.push(user.username)
  }
  return { node: c.id, canReact: c.userPermissions?.awardEmoji === true, reactions: sorted([...all.values()]), names }
}

/** M103: by the comment's id as REST gives it. */
export async function readReactions(forge: ForgeId, ref: string, you: string, ask: Ask): Promise<Map<string, Reacted>> {
  if (forge === 'github') {
    const [, owner, repo, number] = /^\/repos\/([^/]+)\/([^/]+)\/pulls\/(\d+)$/.exec(ref) ?? []
    const mr = (await ask<GhAnswer>(GH_READ, { owner, repo, number: Number(number) })).repository?.pullRequest
    const comments = [...(mr?.comments?.nodes ?? []), ...(mr?.reviewThreads?.nodes ?? []).flatMap((th) => th.comments?.nodes ?? [])]
    return new Map(comments.map((c) => [String(c.databaseId), onGithub(c, you)]))
  }
  const [, project, iid] = /^\/projects\/(\d+)\/merge_requests\/(\d+)$/.exec(ref) ?? []
  const notes = (await ask<GlAnswer>(GL_READ, { project: `gid://gitlab/Project/${project}`, iid })).projects?.nodes?.[0]?.mergeRequest?.notes?.nodes ?? []
  return new Map(notes.map((n) => [n.id.split('/').at(-1)!, onGitlab(n, you)]))
}

/** M104: the order for one, and whether the forge took it. */
export async function sendReaction(forge: ForgeId, node: string, name: string, on: boolean, ask: Ask): Promise<boolean> {
  if (forge === 'github') {
    const verb = on ? 'addReaction' : 'removeReaction'
    await ask(`mutation($id:ID!,$name:ReactionContent!){${verb}(input:{subjectId:$id,content:$name}){clientMutationId}}`, { id: node, name })
    return true
  }
  const verb = on ? 'awardEmojiAdd' : 'awardEmojiRemove'
  const r = await ask<Record<string, { errors?: string[] } | null>>(`mutation($id:AwardableID!,$name:String!){${verb}(input:{awardableId:$id,name:$name}){errors}}`, { id: node, name })
  return r[verb]?.errors?.length === 0
}

/** M104: as they stand after it, each where it was: nothing moves under the pointer. */
export function afterIt(all: MrReaction[], emoji: string, on: boolean): MrReaction[] {
  const has = all.find((r) => r.emoji === emoji)
  if (!has) return on ? [...all, { emoji, n: 1, mine: true, who: [] }] : all
  if (has.mine === on) return all
  return all.map((r) => (r === has ? { ...r, mine: on, n: r.n + (on ? 1 : -1) } : r)).filter((r) => r.n > 0)
}
