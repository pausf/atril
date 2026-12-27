import { useEffect, useState } from 'react'
import type { AgentState, WorkTree } from '../../preload/api'
import { ago } from '../flow/ActivityFeed'
import { useFolded, useT, type T } from '../ui'
import { stateWords } from './StateLabel'

const EVERY = 10_000
/** W1695: the worktrees of each work, asked for while the window is in sight; `works` tells when to ask again at once. */
export function useTrees(works: string): [Record<string, WorkTree[]>, () => void] {
  const [trees, setTrees] = useState<Record<string, WorkTree[]>>({})
  const [round, setRound] = useState(0)
  useEffect(() => {
    let live = true
    const look = (): void => {
      if (!document.hidden) void window.atril.workspaces.trees().then((now) => live && setTrees(now), () => undefined)
    }
    look()
    const timer = setInterval(look, EVERY)
    document.addEventListener('visibilitychange', look)
    return () => {
      live = false
      clearInterval(timer)
      document.removeEventListener('visibilitychange', look)
    }
  }, [works, round])
  return [trees, () => setRound((n) => n + 1)]
}

const MOST = 20
const MOST_RINGS = 6

const wordsOf = (t: T, { finished, closed, total }: WorkTree, state: AgentState): string =>
  finished ? t('Finished@@worktree') : total ? t('{closed} of {total} parts', { closed: closed!, total }) : stateWords(t, state)

/** W1696: as closed as its parts are. */
function Ring({ tree: { finished, closed, total }, on }: { tree: WorkTree; on: boolean }) {
  return <i className={`ring${finished ? ' done' : on ? ' on' : ''}`} style={{ '--p': `${total ? (100 * closed!) / total : 100}%` } as React.CSSProperties} aria-hidden />
}

/** W1695–W1698: the worktrees a work's agent has made, under its row. */
export function Trees({ work, name, trees, state, onGone }: { work: string; name: string; trees: WorkTree[]; state: AgentState; onGone: () => void }) {
  const t = useT()
  const [folded, toggle] = useFolded(`trees:${work}`, false)
  const latest = trees.toSorted((a, b) => b.at - a.at)
  const on = state === 'working'
  const done = trees.filter((w) => w.finished).length
  const label = trees.length === 1 ? t('1 worktree of {work}', { work: name }) : t('{n} worktrees of {work}', { n: trees.length, work: name })
  return (
    <div className="trees">
      <button type="button" className="trees-h" aria-expanded={!folded} aria-label={folded && done ? t('{what}: {n} finished', { what: label, n: done }) : label} onClick={toggle}>
        <span className="chev" aria-hidden>
          ▾
        </span>
        {folded ? latest.slice(0, MOST_RINGS).map((w) => <Ring key={w.path} tree={w} on={on} />) : <span>{trees.length === 1 ? t('1 worktree') : t('{n} worktrees', { n: trees.length })}</span>}
      </button>
      {!folded && (
        <ul>
          {latest.slice(0, MOST).map((w) => (
            <li key={w.path}>
              <button type="button" className="tree" title={w.path} onClick={() => void window.atril.workspaces.revealTree(work, w.path).catch(() => false).then((there) => there || onGone())}>
                <Ring tree={w} on={on} />
                <b>{w.name}</b>
                <span className="sr-only">{wordsOf(t, w, state)}</span>
                <time>{ago(t, w.at, Date.now())}</time>
              </button>
            </li>
          ))}
          {latest.length > MOST && <li className="trees-more">{t('{n} more', { n: latest.length - MOST })}</li>}
        </ul>
      )}
    </div>
  )
}
