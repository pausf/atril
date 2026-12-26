import type { MrActResult, MrChangeRef } from '../../preload/api'
import { alreadyIn, changesOf, rangeOf, sameChange, type Change } from '../../preload/suggestion'
import { t } from '../lang'
import { createAct, moved, NotAllowed, Refused, type ActDeps, type Call } from './act'

/** M82: the comment, its change or its lines are not what they were. */
const stale = (): Refused => new Refused({ error: t('That change no longer fits the code: refresh and look at it again.'), fix: 'retry' })
const notText = (): Refused => new Refused({ error: t('This file cannot be changed from here.'), fix: 'forge' })

/** M79: `text` with its lines `from` to `to` replaced, keeping its line ends and all the rest; null when it has no such lines. */
export function replaced(text: string, from: number, to: number, lines: string[]): string | null {
  // A mark that nobody sees is not part of the first line.
  if (text.startsWith('\uFEFF')) {
    const rest = replaced(text.slice(1), from, to, lines)
    return rest && `\uFEFF${rest}`
  }
  const rows = text.split('\n')
  const count = rows.at(-1) === '' ? rows.length - 1 : rows.length
  if (from < 1 || from > to || to > count) return null
  // The last line of a file may end in nothing.
  const bare = to === rows.length
  const cr = (bare && from === to && from > 1 ? rows[from - 2]! : rows[from - 1]!).endsWith('\r')
  rows.splice(from - 1, to - from + 1, ...lines.map((l, i) => (cr && !(bare && i === lines.length - 1) ? `${l}\r` : l)))
  const out = rows.join('\n')
  return bare && lines.length === 0 ? out.replace(/\r$/, '') : out
}

interface GhNote {
  id: number
  in_reply_to_id?: number
  pull_request_url?: string
  path?: string
  line?: number | null
  start_line?: number | null
  side?: string
  start_side?: string | null
  body?: string
  user?: { login?: string }
}

async function onGithub(ref: string, w: MrChangeRef, call: Call): Promise<void> {
  const pull = await call<{ head?: { sha?: string; ref?: string; repo?: { full_name?: string } | null } }>(ref)
  if (pull.head?.sha !== w.head) throw moved()
  const branch = pull.head.ref
  const repo = pull.head.repo?.full_name
  if (!repo || !branch) throw stale()
  const note = (id: string): Promise<GhNote> =>
    call<GhNote>(`${ref.slice(0, ref.lastIndexOf('/'))}/comments/${id}`).catch((err: unknown) => {
      throw err instanceof Refused && err.refusal.detail === 'HTTP 404' ? stale() : err
    })
  // The thread's first comment says where; the one with the change may be an answer to it.
  const root = await note(w.thread)
  const said = w.comment === w.thread ? root : await note(w.comment)
  const change = changesOf(said.body ?? '')[w.nth]
  const own = root.pull_request_url?.endsWith(ref) && (said === root || said.in_reply_to_id === root.id)
  if (!own || !change || !sameChange(change, w.change) || !root.path || root.line == null || root.side === 'LEFT' || root.start_side === 'LEFT') throw stale()
  const [from, to] = rangeOf(change, { line: root.line, ...(root.start_line && { from: root.start_line }) })

  const git = `/repos/${repo}/git`
  const top = (await call<{ tree: { sha: string } }>(`${git}/commits/${w.head}`)).tree.sha
  let at: { sha: string; mode?: string; type?: string } = { sha: top }
  for (const name of root.path.split('/')) {
    const found = (await call<{ tree: Array<{ path: string; sha: string; mode: string; type: string }> }>(`${git}/trees/${at.sha}`)).tree.find((x) => x.path === name)
    if (!found) throw stale()
    at = found
  }
  // Neither a link nor a submodule.
  if (at.type !== 'blob' || !['100644', '100755'].includes(at.mode!)) throw notText()
  const bytes = Buffer.from((await call<{ content: string }>(`${git}/blobs/${at.sha}`)).content, 'base64')
  const text = bytes.toString()
  if (text.includes('\0') || !Buffer.from(text).equals(bytes)) throw notText()
  const rows = text.split('\n')
  const next = replaced(text, from, to, change.lines)
  if (next === null || alreadyIn((n) => rows[n - 1], [from, to], change.lines)) throw stale()

  const tree = await call<{ sha: string }>(`${git}/trees`, { method: 'POST', body: { base_tree: top, tree: [{ path: root.path, mode: at.mode, type: 'blob', content: next }] } })
  const commit = await call<{ sha: string }>(`${git}/commits`, { method: 'POST', body: { message: `Apply suggestion from ${said.user?.login ?? ''}`.trim(), tree: tree.sha, parents: [w.head] } })
  const name = `heads/${branch.split('/').map(encodeURIComponent).join('/')}`
  const tip = async (): Promise<string | undefined> => (await call<{ object?: { sha?: string } }>(`${git}/ref/${name}`)).object?.sha
  // Its only parent is the head on screen: without force, GitHub refuses it on a branch that went on, but not on one that
  // went back. ponytail: what goes back between this reading and the next line is not seen; GitHub has no compare-and-set here that keeps a file's mode.
  if ((await tip()) !== w.head) throw moved()
  try {
    await call(`${git}/refs/${name}`, { method: 'PATCH', body: { sha: commit.sha, force: false } })
  } catch (err) {
    if (err instanceof NotAllowed && (await tip()) !== w.head) throw moved()
    throw err
  }
}

interface GlNote {
  id: number
  body?: string
  suggestions?: Array<{ id: number; appliable?: boolean; from_line?: number; to_line?: number; to_content?: string }>
}

/** GitLab reads the comment its own way: what it would put in, and over how many lines, is what the person saw. */
function agrees(s: NonNullable<GlNote['suggestions']>[number], { lines, above = 0, below = 0 }: Change): boolean {
  const text = s.to_content?.replace(/\r/g, '')
  const said = lines.join('\n')
  // Above the top of the file it stops at the first line.
  return (text === said || text === `${said}\n`) && (s.from_line === 1 || s.to_line! - s.from_line! === above + below)
}

async function onGitlab(ref: string, w: MrChangeRef, call: Call): Promise<void> {
  if ((await call<{ sha?: string }>(ref)).sha !== w.head) throw moved()
  const { notes } = await call<{ notes?: GlNote[] }>(`${ref}/discussions/${w.thread}`).catch((err: unknown) => {
    throw err instanceof Refused && err.refusal.detail === 'HTTP 404' ? stale() : err
  })
  const note = notes?.find((n) => String(n.id) === w.comment)
  const found = note?.suggestions?.[w.nth]
  // As many as the person saw: otherwise the nth is not the one they pressed.
  const read = changesOf(note?.body ?? '')
  if (!found || found.appliable !== true || note!.suggestions!.length !== read.length || !sameChange(read[w.nth]!, w.change) || !agrees(found, w.change)) throw stale()
  await call(`/suggestions/${found.id}/apply`, { method: 'PUT', body: {} }).catch((err: unknown) => {
    throw err instanceof NotAllowed && err.status === 400 ? stale() : err
  })
}

/** M79, M82: puts one change proposed in a comment in the branch of an own MR, exactly on the code that was on screen. */
export function createApply(deps: ActDeps) {
  const act = createAct(deps)
  return (url: string, what: MrChangeRef, confirmed: boolean): Promise<MrActResult> =>
    act(url, confirmed, 'mine', (forge) => t('{forge} did not let this change be applied.', { forge }), ({ forge, ref }, call) => (forge === 'github' ? onGithub : onGitlab)(ref, what, call))
}
