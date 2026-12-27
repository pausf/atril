import { useContext, useEffect, useState } from 'react'
import type { RemoveResult, RepoView, WorkRefusal, WorkspaceView } from '../../preload/api'
import { stateOf, useAgentStates, useFlows } from '../agents'
import { NavigationContext } from '../settings/navigation'
import { nameOf, projectsOf, type Project } from '../projects'
import { useFolded, useT, useUi, type T } from '../ui'
import { Icon } from './Icon'
import { Mark, markOf, type WorkMark } from './Mark'
import { fixLabel, Problem, rejection, sharedFix } from './Problem'
import { stateWords } from './StateLabel'
import { useTrees } from './Trees'
import { closeAsks, WorkspaceList } from './WorkspaceList'

/** W1459: fewer works than this fit without a filter. */
const FILTER_FROM = 8
const URGENT: WorkMark[] = ['you', 'unseen', 'run']

export const headingId = (id: string): string => `project-${id}`

interface Props {
  /** null while they load or while repos.json is damaged (W145): nothing is said against a project then. */
  repos: RepoView[] | null
  workspaces: WorkspaceView[]
  /** W145: workspaces.json is damaged, so an empty project may not be empty. */
  damaged: boolean
  selected: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => Promise<RemoveResult>
  onForget: (id: string) => Promise<RemoveResult>
  onNewTask: (repoId: string) => void
  /** W1559: opens and selects the project's conversation, or says why not. */
  onTalk: (repoId: string) => Promise<WorkRefusal | undefined>
}

const wrong = (t: T, repo: RepoView | undefined): string | null =>
  !repo ? t('Not in your repos') : repo.health === 'missing' ? t('Folder not found') : repo.health === 'not-git' ? t('Not a git repo') : null

/** W1452–W1459: each project with its tasks inside. */
export function Projects({ repos, workspaces, damaged, selected, onSelect, onRemove, onForget, onNewTask, onTalk }: Props) {
  const t = useT()
  const { ui } = useUi()
  const states = useAgentStates()
  const live = workspaces.filter((w) => !w.merged)
  const flows = useFlows(live.map((w) => w.id))
  const [trees, look] = useTrees(live.map((w) => w.id).join(','))
  const [filter, setFilter] = useState('')
  useEffect(() => {
    const clear = (): void => setFilter('')
    closeAsks.add(clear)
    return () => void closeAsks.delete(clear)
  }, [])
  const filtered = live.length >= FILTER_FROM
  const wanted = filtered ? filter.trim().toLowerCase() : ''
  const all = projectsOf(repos ?? [], workspaces)
  const projects = wanted
    ? all.map((p) => ({ ...p, works: p.works.filter((w) => [nameOf(w), w.branch, p.id].some((s) => s.toLowerCase().includes(wanted))) })).filter((p) => p.works.length > 0)
    : all

  /** W1453: what a folded project says, the most urgent first. */
  const urgent = (p: Project): WorkMark | undefined => {
    const marks = p.works.map((w) => markOf(stateOf(states, w), flows[w.id], ui?.reviewed?.[w.id]))
    return URGENT.find((m) => marks.includes(m))
  }

  return (
    <div className="projects" data-tour="workspaces">
      {filtered && <input type="search" className="proj-filter" aria-label={t('Filter tasks')} placeholder={t('Filter tasks')} value={filter} onChange={(e) => setFilter(e.target.value)} />}
      {all.length === 0 && !damaged && repos && <div className="empty">{t('Open a project and its tasks will hang from it here.')}</div>}
      {wanted && projects.length === 0 && <div className="empty">{t('Nothing with that name')}</div>}
      {projects.map((p) => (
        <Group key={p.id} project={p} count={all.find((a) => a.id === p.id)!.works.length} open={wanted !== ''} urgent={urgent(p)} problem={repos && wrong(t, p.repo)} onNewTask={() => onNewTask(p.id)} onTalk={() => onTalk(p.id)}>
          {(unfold) =>
            p.works.length > 0 ? (
              <WorkspaceList workspaces={p.works} flows={flows} trees={trees} onLook={look} selected={selected} onSelect={onSelect} onRemove={onRemove} onForget={onForget} onAsked={unfold} />
            ) : (
              !damaged && <p className="proj-none">{t('No tasks yet')}</p>
            )
          }
        </Group>
      ))}
    </div>
  )
}

interface GroupProps {
  project: Project
  /** Every work it has, also while a filter hides some. */
  count: number
  /** A filter shows what it found whatever is folded. */
  open: boolean
  urgent: WorkMark | undefined
  problem: string | null
  onNewTask: () => void
  onTalk: () => Promise<WorkRefusal | undefined>
  children: (unfold: () => void) => React.ReactNode
}

function Group({ project: { id, repo }, count, open, urgent, problem, onNewTask, onTalk, children }: GroupProps) {
  const t = useT()
  const [stored, toggle] = useFolded(`project:${id}`, false)
  const folded = stored && !open
  const { openSettings } = useContext(NavigationContext)
  const [opening, setOpening] = useState(false)
  const [refusal, setRefusal] = useState<WorkRefusal | null>(null)
  const attempt = async (ask: () => Promise<WorkRefusal | object | undefined>): Promise<void> => {
    setOpening(true)
    setRefusal(null)
    const r = await ask().catch((e: unknown) => ({ error: t("I couldn't open the conversation of {repo}.", { repo: id }), detail: rejection(e) }))
    setOpening(false)
    if (r && 'error' in r) setRefusal(r)
  }
  return (
    <section className="proj" data-project={id}>
      <div className="proj-h">
        <button type="button" id={headingId(id)} className="proj-name" aria-expanded={!folded} aria-controls={`${headingId(id)}-works`} onClick={() => open || toggle()}>
          <span className="chev" aria-hidden>
            ▾
          </span>
          <span className="proj-badge" aria-hidden>
            {id.slice(0, 2)}
          </span>
          <b title={repo?.path}>{id}</b>
          {folded && urgent && <Mark mark={urgent} words={urgent === 'unseen' ? t('To review@@work') : stateWords(t, urgent === 'you' ? 'needs-you' : 'working')} />}
          {count > 0 && <span className="n">{count}</span>}
        </button>
        {problem ? (
          <span className="bad">{problem}</span>
        ) : (
          repo && (
            <>
              <button type="button" className="proj-new" aria-label={t('Talk with {repo}', { repo: id })} title={t('Talk with {repo}', { repo: id })} aria-disabled={opening} onClick={() => opening || void attempt(onTalk)}>
                <Icon name="chat" size={16} />
              </button>
              <button type="button" className="proj-new" aria-label={t('New task in {repo}', { repo: id })} title={t('New task in {repo}', { repo: id })} onClick={onNewTask}>
                <Icon name="plus" size={16} />
              </button>
            </>
          )
        )}
      </div>
      {refusal && (
        <Problem
          what={refusal.error}
          fix={fixLabel(t, refusal.fix)}
          onFix={() => sharedFix(refusal.fix, openSettings) || void attempt(() => window.atril.open.claude(id))}
          detail={refusal.detail ?? ''}
          onClose={() => setRefusal(null)}
        />
      )}
      <div id={`${headingId(id)}-works`} className="proj-works" role="group" aria-labelledby={headingId(id)} hidden={folded}>
        {children(() => stored && toggle())}
      </div>
    </section>
  )
}
