import type { ReactNode } from 'react'
import type { RemoveResult, RepoView, StateProblem, WorkRefusal, WorkspaceView } from '../../preload/api'
import { useFolded, useT } from '../ui'
import { JiraSummary, type InboxState } from '../inbox/Inbox'
import { History } from './History'
import { Icon } from './Icon'
import { fixLabel, Problem } from './Problem'
import { Projects } from './Projects'
import { WorkspaceList } from './WorkspaceList'

interface Props {
  repos: RepoView[] | null
  workspaces: WorkspaceView[]
  problem: StateProblem | null
  selected: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => Promise<RemoveResult>
  onForget: (id: string) => Promise<RemoveResult>
  inbox: InboxState
  onOpenTasks: () => void
  /** With the project it was asked from, if any. */
  onNewTask: (repoId?: string) => void
  onTalk: (repoId: string) => Promise<WorkRefusal | undefined>
  onOpenProject: () => void
  /** BT11: under what scrolls, always in sight. */
  bots?: ReactNode
}

export function Sidebar({ repos, workspaces, problem, selected, onSelect, onRemove, onForget, inbox, onOpenTasks, onNewTask, onTalk, onOpenProject, bots }: Props) {
  const t = useT()
  // W560, W561: a merged work is finished, so it leaves its project for «Finished» without being closed.
  const done = workspaces.filter((w) => w.merged)
  const [finishedFolded, toggleFinished] = useFolded('history', true)
  const list = { selected, onSelect, onRemove, onForget }
  return (
    <aside className="col left">
      <div className="side-scroll">
        <JiraSummary inbox={inbox} onOpen={onOpenTasks} />
        {problem && (
          <Problem
            what={problem.error}
            cant={t("Your agents are still running in tmux, but I can't show them to you.")}
            fix={fixLabel(t, 'reveal')}
            onFix={() => void window.atril.revealState(problem.file)}
            detail={problem.detail}
          />
        )}
        <Projects repos={repos} workspaces={workspaces} damaged={problem !== null} onNewTask={onNewTask} onTalk={onTalk} {...list} />
        <History finished={done.length}>{done.length > 0 && <WorkspaceList workspaces={done} {...list} onAsked={() => finishedFolded && toggleFinished()} />}</History>
      </div>
      {bots}
      <div className="side-foot">
        <button type="button" className="btn" onClick={onOpenProject}>
          <Icon name="folder" size={16} /> {t('Open project')}
        </button>
        <button type="button" className="btn" onClick={() => onNewTask()} data-tour="new-work">
          <Icon name="plus" size={16} /> {t('New task')}
        </button>
      </div>
    </aside>
  )
}
