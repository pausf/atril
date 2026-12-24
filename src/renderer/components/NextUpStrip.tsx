import type { NextItem, WorkspaceView } from '../../preload/api'
import { fullName, nameOf } from '../projects'
import { useT } from '../ui'

const MAX_AGENTS = 3

interface Props {
  items: NextItem[]
  workspaces: WorkspaceView[]
  onOpen: (item: NextItem) => void
  /** W761: the tasks chip opens Tareas. */
  onTasks: () => void
  /** N2: ⌘↩ answers only on Trabajo and Tareas. */
  hint: boolean
}

/** «Qué me toca» (W760, W874): the approvals, the agents waiting for the person, then one chip counting the tasks to start; one line (W762), in the window's top bar (W1428). */
export function NextUpStrip({ items, workspaces, onOpen, onTasks, hint }: Props) {
  const t = useT()
  // W874: the works at the stop before code, as one chip that opens the oldest.
  const approvals = items.filter((item) => item.kind === 'agent' && item.stop && workspaces.some((w) => w.id === item.id))
  const agents = items.flatMap((item) => {
    if (item.kind !== 'agent' || item.stop) return []
    const ws = workspaces.find((w) => w.id === item.id)
    return ws ? [{ item, id: ws.id, full: t('{branch} needs you', { branch: fullName(ws) }), label: t('{branch} needs you', { branch: nameOf(ws) }) }] : []
  })
  const tasks = items.filter((i) => i.kind === 'task').length
  if (approvals.length === 0 && agents.length === 0 && tasks === 0) return null
  return (
    <nav className="nextup" aria-label={t('Up next')} data-tour="next-up">
      <b>{t('Up next')}</b>
      {approvals[0] && (
        <button type="button" className="nx count approve" onClick={() => onOpen(approvals[0]!)}>
          {approvals.length === 1 ? t('1 to approve ›') : t('{n} to approve ›', { n: approvals.length })}
        </button>
      )}
      {agents.slice(0, MAX_AGENTS).map((a) => (
        <button key={a.id} type="button" className="nx agent" title={a.full} onClick={() => onOpen(a.item)}>
          {a.label}
        </button>
      ))}
      {agents.length > MAX_AGENTS && <span className="more">+{agents.length - MAX_AGENTS}</span>}
      {tasks > 0 && (
        <button type="button" className="nx count" onClick={onTasks}>
          {tasks === 1 ? t('1 task to start ›') : t('{n} tasks to start ›', { n: tasks })}
        </button>
      )}
      {hint && <span className="hint-key">{t('⌘↩ next')}</span>}
    </nav>
  )
}
