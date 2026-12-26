import type { MrEvent } from '../../preload/api'
import { Markdown } from '../chat/Markdown'
import { Icon, type IconName } from '../components/Icon'
import { ago } from '../flow/ActivityFeed'
import { useT, type T } from '../ui'

const DRAWN: Record<MrEvent['kind'], IconName> = { commits: 'worktree', forced: 'worktree', asked: 'needs-you', approved: 'done', unapproved: 'a-fail', changes: 'a-edit', reviewed: 'a-says', draft: 's-spec', ready: 'check' }

export const listed = (t: T, names: string[]): string => (names.length > 1 ? t('{a} and {b}', { a: names.slice(0, -1).join(', '), b: names.at(-1)! }) : names.join())

function told(t: T, { kind, n, people }: MrEvent): string {
  switch (kind) {
    case 'commits':
      return n === 1 ? t('pushed 1 commit') : t('pushed {n} commits', { n: n ?? 0 })
    case 'asked':
      return t('asked {people} to review it', { people: listed(t, people ?? []) })
    case 'forced':
      return t('rewrote the branch')
    case 'approved':
      return t('approved it')
    case 'unapproved':
      return t('took back the approval')
    case 'changes':
      return t('asked for changes')
    case 'reviewed':
      return t('reviewed it')
    case 'draft':
      return t('marked it as a draft')
    case 'ready':
      return t('marked it as ready')
  }
}

const JOINED: ReadonlyArray<MrEvent['kind']> = ['commits', 'asked', 'forced']

/** M101: two neighbours that are one thing for whoever reads: pushes, requests or rewrites of one person. */
export function joined(a: MrEvent, b: MrEvent): MrEvent | undefined {
  if (a.kind !== b.kind || a.who !== b.who || !JOINED.includes(a.kind)) return undefined
  return { ...b, ...(a.n && b.n && { n: a.n + b.n }), ...(a.people && b.people && { people: [...new Set([...a.people, ...b.people])] }) }
}

/** M101: one line between the comments, with a reviewer's words under it. */
export function Happened({ e }: { e: MrEvent }) {
  const t = useT()
  return (
    <div className="mr-event">
      <p className="mr-said">
        <Icon name={DRAWN[e.kind]} size={16} />
        <span>
          <span className="who">{e.who}</span> {told(t, e)}
        </span>
        <span className="age">{ago(t, Date.parse(e.at) / 1000, Date.now())}</span>
      </p>
      {e.body && <Markdown text={e.body} plain />}
    </div>
  )
}
