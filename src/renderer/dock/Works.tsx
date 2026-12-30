import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { AgentState, FileChange, WorkspaceView } from '../../preload/api'
import { stateOf, useFlows, useLatestActivity } from '../agents'
import { AgentCard } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { markOf } from '../components/Mark'
import { stateWords } from '../components/StateLabel'
import { useTrees } from '../components/Trees'
import { ago } from '../flow/ActivityFeed'
import { StepLine } from '../flow/Steps'
import { fullName, nameOf, waysOf } from '../projects'
import { useFolded, useT, useUi } from '../ui'

const TREES = 3

interface Props {
  /** The ones not merged, in the sidebar's order. */
  works: WorkspaceView[]
  states: Record<string, AgentState>
  selected: string | null
  /** What the open one has changed. */
  files: FileChange[] | null
  onOpen: (id: string) => void
  onNew: (repoId?: string) => void
  /** The button that opens the sidebar. */
  projects: ReactNode
}

/** W1879: the works, always in sight in Work: beside the conversation, or in one line above it. */
export function Works({ works, states, selected, files, onOpen, onNew, projects }: Props) {
  const t = useT()
  const { ui } = useUi()
  const [slim, toggle] = useFolded('works', false)
  const flows = useFlows(works.map((w) => w.id))
  const latest = useLatestActivity()
  const [trees, look] = useTrees(String(works.map((w) => w.id)))
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  const open = useRef<HTMLLIElement>(null)
  useEffect(() => void open.current?.scrollIntoView?.({ inline: 'nearest', block: 'nearest' }), [selected])
  return (
    <div className={slim ? 'works slim' : 'works'}>
      <ul aria-label={t('Works')}>
        {works.map((w) => {
          const on = w.id === selected
          const state = stateOf(states, w)
          const mark = markOf(state, flows[w.id], ui?.reviewed?.[w.id])
          const act = latest[w.id]
          const mine = (trees[w.id] ?? []).toSorted((a, b) => b.at - a.at)
          const sum = (key: 'added' | 'removed'): number => (files ?? []).reduce((n, f) => n + f[key], 0)
          return (
            <li key={w.id} ref={on ? open : undefined} className={`wk ${mark}${on ? ' on' : ''}`} data-work={w.id}>
              <div className="wk-main">
                <button type="button" className="wk-open" aria-current={on || undefined} title={fullName(w)} onClick={() => onOpen(w.id)}>
                  {nameOf(w)}
                </button>
                {!slim && <p className="wk-branch">
                  <span className="wk-of">{on && w.jiraKey ? `${w.repoId} · ${w.jiraKey}` : w.repoId}</span>
                  <Icon name="worktree" size={13} />
                  <span>{w.branch}</span>
                </p>}
                {!slim && <p className="wk-says">{state === 'needs-you' ? <AgentCard workspaceId={w.id} activityAt={act?.at} compact /> : act?.text}</p>}
                {!slim && <StepLine flow={flows[w.id] ?? null} />}
                <p className="wk-foot">
                  <b>{mark === 'unseen' ? t('To review@@work') : stateWords(t, state)}</b>
                  {!slim && on && files && files.length > 0 && (
                    <span className="wk-lines">
                      +{sum('added')} −{sum('removed')}
                    </span>
                  )}
                  {on && waysOf(t, w).length > 0 && <span className="wk-ways">{waysOf(t, w).join(' · ')}</span>}
                  {!slim && act && <time>{ago(t, act.at, now)}</time>}
                </p>
                {on && !slim && (
                  <button type="button" className="proj-new wk-new" aria-label={t('New task in {repo}', { repo: w.repoId })} title={t('New task in {repo}', { repo: w.repoId })} onClick={() => onNew(w.repoId)}>
                    <Icon name="plus" size={16} />
                  </button>
                )}
              </div>
              {!slim && mine.length > 0 && (
                <div className="wk-trees">
                  <p>{mine.length === 1 ? t('1 worktree') : t('{n} worktrees', { n: mine.length })}</p>
                  {mine.slice(0, TREES).map((x) => (
                    <button key={x.path} type="button" className="wk-tree" title={x.path} onClick={() => void window.atril.workspaces.revealTree(w.id, x.path).then((there) => there || look(), look)}>
                      <Icon name="worktree" size={13} />
                      <b>{x.name}</b>
                      <small>{x.finished ? t('Finished@@worktree') : x.total ? t('{closed} of {total} parts', { closed: x.closed!, total: x.total }) : ago(t, x.at, now)}</small>
                    </button>
                  ))}
                  {mine.length > TREES && <small>{t('{n} more', { n: mine.length - TREES })}</small>}
                </div>
              )}
            </li>
          )
        })}
      </ul>
      <div className="works-more">
        <button type="button" aria-label={t('New task')} title={t('New task')} onClick={() => onNew()}>
          <Icon name="plus" size={18} />
          {!slim && t('New task')}
        </button>
        {projects}
        {works.length > 0 && <button type="button" aria-expanded={!slim} aria-label={t('Works in detail')} title={t('Works in detail')} onClick={toggle}>
          <span className="chev" aria-hidden>
            ▾
          </span>
        </button>}
      </div>
    </div>
  )
}
