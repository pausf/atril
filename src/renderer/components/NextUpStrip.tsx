import type { NextItem, WorkspaceView } from '../../preload/api'
import { useT } from '../ui'

const MAX_AGENTS = 3

interface Props {
  items: NextItem[]
  workspaces: WorkspaceView[]
  onOpen: (item: NextItem) => void
  /** W761: the tasks chip opens Tareas. */
  onTasks: () => void
}

/** «Qué me toca» (W760): the agents waiting for the person, then one chip counting the tasks to start; one line (W762). */
export function NextUpStrip({ items, workspaces, onOpen, onTasks }: Props) {
  const t = useT()
  const agents = items.flatMap((item) => {
    if (item.kind !== 'agent') return []
    const ws = workspaces.find((w) => w.id === item.id)
    return ws ? [{ item, id: ws.id, label: t('{branch} needs you', { branch: ws.branch }) }] : []
  })
  const tasks = items.filter((i) => i.kind === 'task').length
  if (agents.length === 0 && tasks === 0) return null
  return (
    <nav className="nextup" aria-label={t('Up next')} data-tour="next-up">
      <b>{t('Up next')}</b>
      {agents.slice(0, MAX_AGENTS).map((a) => (
        <button key={a.id} type="button" className="nx agent" title={a.label} onClick={() => onOpen(a.item)}>
          {a.label}
        </button>
      ))}
      {agents.length > MAX_AGENTS && <span className="more">+{agents.length - MAX_AGENTS}</span>}
      {tasks > 0 && (
        <button type="button" className="nx count" onClick={onTasks}>
          {tasks === 1 ? t('1 task to start ›') : t('{n} tasks to start ›', { n: tasks })}
        </button>
      )}
      <span className="hint-key">{t('⌘↩ next')}</span>
    </nav>
  )
}
