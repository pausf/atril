import type { MrEvent } from '../../preload/api'

/** What GitHub calls an account that no longer exists. */
const GONE = 'ghost'

export interface GhEvent {
  event?: string
  id?: number
  sha?: string
  actor?: { login?: string } | null
  user?: { login?: string } | null
  author?: { name?: string; date?: string }
  committer?: { name?: string; date?: string }
  created_at?: string
  submitted_at?: string
  state?: string
  body?: string | null
  requested_reviewer?: { login?: string }
  requested_team?: { name?: string }
}

/** A review's words without the marks that some bots leave first, which no forge shows. */
const wordsOf = (body: string | null | undefined): string => (body ?? '').replace(/^(?:\s*<!--[\s\S]*?-->)+/, '').trim()

function githubEvent(e: GhEvent): Pick<MrEvent, 'kind' | 'people' | 'n' | 'body'> | undefined {
  switch (e.event) {
    case 'committed':
      return { kind: 'commits', n: 1 }
    case 'review_requested': {
      const who = e.requested_reviewer?.login ?? e.requested_team?.name
      return who ? { kind: 'asked', people: [who] } : undefined
    }
    case 'head_ref_force_pushed':
      return { kind: 'forced' }
    case 'convert_to_draft':
      return { kind: 'draft' }
    case 'ready_for_review':
      return { kind: 'ready' }
    case 'reviewed': {
      const body = wordsOf(e.body)
      const words = body ? { body } : {}
      if (e.state === 'approved') return { kind: 'approved', ...words }
      if (e.state === 'changes_requested') return { kind: 'changes', ...words }
      return body ? { kind: 'reviewed', body } : undefined
    }
  }
  return undefined
}

/** M100: GitHub's timeline. A commit has no actor and a review no `created_at`; a review not sent yet has no date at all. */
export function githubEvents(items: GhEvent[]): MrEvent[] {
  return items.flatMap((e) => {
    const what = githubEvent(e)
    const at = e.created_at ?? e.submitted_at ?? e.committer?.date
    return what && at ? [{ id: String(e.id ?? e.sha), who: e.actor?.login ?? e.user?.login ?? e.author?.name ?? GONE, at, ...what }] : []
  })
}

export interface GlSystemNote {
  id: number
  system?: boolean
  author?: { username?: string } | null
  created_at: string
  body?: string
}

/** Always in English, whatever the person's language: GitLab keeps them so. */
function gitlabEvent(body: string): Pick<MrEvent, 'kind' | 'people' | 'n'> | undefined {
  const pushed = /^added (\d+) commit/.exec(body)
  if (pushed) return { kind: 'commits', n: Number(pushed[1]) }
  if (body.startsWith('requested review from ')) return { kind: 'asked', people: [...body.split('removed review request for')[0]!.matchAll(/@([\w.-]+)/g)].map((m) => m[1]!) }
  if (body.startsWith('approved this merge request')) return { kind: 'approved' }
  if (body.startsWith('unapproved this merge request')) return { kind: 'unapproved' }
  if (body.startsWith('requested changes')) return { kind: 'changes' }
  const marked = /^marked this merge request as \*\*(draft|ready)\*\*/.exec(body)
  return marked ? { kind: marked[1] as 'draft' | 'ready' } : undefined
}

/** M102: GitLab writes them as notes of its own, among the discussions. */
export function gitlabEvents(notes: GlSystemNote[]): MrEvent[] {
  return notes.flatMap((n) => {
    const what = n.system ? gitlabEvent(n.body ?? '') : undefined
    return what ? [{ id: String(n.id), who: n.author?.username ?? GONE, at: n.created_at, ...what }] : []
  })
}
