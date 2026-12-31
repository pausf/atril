import type { WorkTree } from '../../preload/api'
import { Icon } from '../components/Icon'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

const MOST = 3

/** A work's worktrees on its card, the latest first; pressed, one is shown in Finder. */
export function WorkTrees({ of, trees, now, onGone }: { of: string; trees: WorkTree[] | undefined; now: number; onGone: () => void }) {
  const t = useT()
  if (!trees?.length) return null
  const mine = trees.toSorted((a, b) => b.at - a.at)
  return (
    <div className="wk-trees">
      <p>{mine.length === 1 ? t('1 worktree') : t('{n} worktrees', { n: mine.length })}</p>
      {mine.slice(0, MOST).map((x) => (
        <button key={x.path} type="button" className="wk-tree" title={x.path} onClick={() => void window.atril.workspaces.revealTree(of, x.path).then((there) => there || onGone(), onGone)}>
          <Icon name="worktree" size={13} />
          <b>{x.name}</b>
          <small>{x.finished ? t('Finished@@worktree') : x.total ? t('{closed} of {total} parts', { closed: x.closed!, total: x.total }) : ago(t, x.at, now)}</small>
        </button>
      ))}
      {mine.length > MOST && <small>{t('{n} more', { n: mine.length - MOST })}</small>}
    </div>
  )
}
