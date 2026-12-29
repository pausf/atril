import type { AgentState, JiraIssue, RepoView, WorkspaceView } from '../../preload/api'
import { stateOf } from '../agents'
import { repoOption } from './repoOption'
import { StateLabel } from '../components/StateLabel'
import { useT } from '../ui'
import { goesAlone } from './ModePicker'

/** What every row needs from outside: where tasks can go, and the works they became. */
export interface TaskProps {
  repos: RepoView[]
  works: WorkspaceView[]
  states: Record<string, AgentState>
  onStart: (i: JiraIssue, optionClick: boolean) => void
  onOpenWorkspace: (id: string) => void
}

const OTHER = '+'

const plain = (s: string): string => s.normalize('NFD').replace(/\p{M}/gu, '').trim().toLowerCase()

/** W765: the status pill only where the section's title does not already say it. */
const saysStatus = (section: { id: string; title: string }, status: string): boolean =>
  section.id !== 'todo' && section.id !== 'doing' && plain(status) !== plain(section.title)

/** I42's group, as the person reads it. */
export const originOf = (i: JiraIssue): string => [i.project, ...i.components.slice(0, 1)].join(' · ')

export function TaskRow({ i, section, repos, works, states, onStart, onOpenWorkspace, onSplit, onPlace, onOther }: TaskProps & {
  i: JiraIssue
  section: { id: string; title: string }
  onSplit: (i: JiraIssue) => void
  onPlace: (i: JiraIssue, repoId: string) => void
  onOther: (i: JiraIssue) => void
}) {
  const t = useT()
  const work = works.find((w) => w.id === i.workspaceId)
  return (
    <article className="task" data-task={i.key} tabIndex={-1}>
      <span className="k">{i.key}</span>
      <span className="s" title={i.summary}>
        {i.summary}
      </span>
      <span className="about">
        <span className={`tag${/bug/i.test(i.type) ? ' bug' : ''}`}>{i.type}</span>
        {i.workspaceId ? (
          <span>{i.repoId}</span>
        ) : (
          <select
            className={i.repoId ? 'task-proj' : 'task-proj ask'}
            aria-label={t('Project of {key}', { key: i.key })}
            title={i.repoId && t('The tasks of {origin} go to this project. Change it if this one does not.', { origin: originOf(i) })}
            value={i.repoId ?? ''}
            onChange={(e) => (e.target.value === OTHER ? onOther(i) : onPlace(i, e.target.value))}
          >
            {!i.repoId && <option value="">{t('Which project is it from?')}</option>}
            {repos.map((r) => (
              <option key={r.id} value={r.id} disabled={r.health === 'missing' || r.health === 'not-git'}>
                {repoOption(t, r)}
              </option>
            ))}
            <option value={OTHER}>{t('Open another project…')}</option>
          </select>
        )}
        {work && <StateLabel state={stateOf(states, work)} merged={work.merged} />}
        {work?.on && <span>{t('on top of {key}', { key: work.on.key })}</span>}
        {i.goesOn && !i.workspaceId && <span>{t('goes on top of {key}', { key: i.goesOn })}</span>}
        {i.next && !i.workspaceId && <span className="why-inline">{t('next@@stack')}</span>}
        {saysStatus(section, i.status) && <span className="tag">{i.status}</span>}
      </span>
      {i.workspaceId ? (
        <button className="go" aria-label={t('Go to the work for {key}', { key: i.key })} onClick={() => onOpenWorkspace(i.workspaceId!)}>
          {t('Go to the work ▸')}
        </button>
      ) : (
        <span className="gos">
          {!i.subtask && (
            <button className="go q" aria-label={t('Split {key}', { key: i.key })} title={t('Claude Sonnet reads the task and proposes sub-tasks')} onClick={() => onSplit(i)}>
              {t('Split…')}
            </button>
          )}
          <button className="go" aria-label={t('Start {key}', { key: i.key })} disabled={!i.repoId} title={i.repoId ? goesAlone(t) : t('Choose its project first')} onClick={(e) => onStart(i, e.altKey)}>
            {t('Start ▸')}
          </button>
        </span>
      )}
    </article>
  )
}
