import { useEffect, useRef, useState, type DragEvent, type ReactNode } from 'react'
import type { JiraIssue, WorkspaceView } from '../../preload/api'
import { Icon } from '../components/Icon'
import { type Failed, Problem, rejection } from '../components/Problem'
import type { InboxState } from '../inbox/Inbox'
import { goesAlone } from '../inbox/ModePicker'
import { originOf } from '../inbox/TaskRow'
import { useT } from '../ui'

export interface Starting {
  inbox: InboxState
  /** Every work there is, also the merged ones: their tasks have begun. */
  works: WorkspaceView[]
  /** Starts it and stays here; answers what went wrong. */
  onStart: (i: JiraIssue) => Promise<string | Failed | null>
  /** Opens it in Tasks, where its project is chosen. */
  onTask: (key: string) => void
}

interface Tray {
  tray: ReactNode
  /** Whether what is held can be left on that project. */
  takes: (repoId: string) => boolean
  held: JiraIssue | undefined
  drops: { onDragOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void }
}

/** W1856: the tasks with no work yet, to start one by dragging it to its project or with its button. */
export function useTray({ inbox, works, onStart, onTask }: Starting): Tray {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [key, setHeld] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [why, setWhy] = useState<{ key: string; what: string; detail?: string } | null>(null)
  const [placed, setPlaced] = useState<string | null>(null)
  const begun = new Set(works.map((w) => w.jiraKey))
  const order = inbox.result && 'groups' in inbox.result ? inbox.result.groups.flatMap((g) => g.keys) : []
  const tasks = order.flatMap((k) => inbox.issues.find((i) => i.key === k && !i.workspaceId && !begun.has(k)) ?? [])
  const held = tasks.find((i) => i.key === key)
  const takes = (repoId: string): boolean => !!held && (held.repoId ?? repoId) === repoId

  // The button that was pressed may have gone with its task.
  const pressed = useRef<string | null>(null)
  useEffect(() => {
    if (busy !== null || pressed.current === null) return
    const own = document.querySelector<HTMLElement>(`[data-start="${pressed.current}"]`)
    pressed.current = null
    if (document.activeElement === document.body) (own ?? document.querySelector<HTMLElement>('.bt-tray-top, .bt-cols button'))?.focus()
  }, [busy])

  /** One with no project gets the one it is left on. */
  const begin = async (task: JiraIssue, repoId = task.repoId): Promise<void> => {
    if (busy !== null) return
    const i = { ...task, repoId }
    setBusy(i.key)
    setWhy(null)
    setPlaced(null)
    try {
      if (!task.repoId && !(await place(task, repoId!))) return
      const e = await onStart(i)
      if (e) setWhy({ key: i.key, ...(typeof e === 'string' ? { what: e } : { what: e.what, detail: e.detail }) })
    } finally {
      setBusy(null)
    }
  }
  const place = async (i: JiraIssue, repoId: string): Promise<boolean> => {
    const failed = { key: i.key, what: t("I couldn't give it that project.") }
    try {
      const r = await window.atril.jira.place(i, repoId)
      if ('error' in r) return setWhy({ ...failed, detail: r.error }), false
      inbox.show(r.list)
      setPlaced(t('The tasks of {origin} will go to {repo}.', { origin: originOf(i), repo: repoId }))
      return true
    } catch (err) {
      return setWhy({ ...failed, detail: rejection(err) }), false
    }
  }

  const on = (e: DragEvent): string | undefined => (e.target as Element).closest<HTMLElement>('[data-col]')?.dataset['col']
  const drops = {
    onDragOver: (e: DragEvent) => {
      const repoId = on(e)
      if (repoId !== undefined && takes(repoId)) e.preventDefault()
    },
    onDrop: (e: DragEvent) => {
      const repoId = on(e)
      if (held && repoId !== undefined && takes(repoId)) {
        e.preventDefault()
        void begin(held, repoId)
      }
      setHeld(null)
    }
  }

  // Once it has begun its task is not here, and what went wrong still has to be said.
  const gone = why && !tasks.some((i) => i.key === why.key) ? why : null
  const tray = (tasks.length > 0 || gone || placed) && (
    <aside className={open ? 'bt-tray open' : 'bt-tray'} aria-label={t('To start@@batuta')}>
      <button type="button" className="bt-tray-top" aria-expanded={open} onClick={() => (setOpen(!open), setPlaced(null))}>
        <Icon name="tasks" size={16} />
        <span>{t('To start@@batuta')}</span> <b>{tasks.length}</b>
      </button>
      {open && (
        <>
          {tasks.length > 0 && <p>{t('Drag one to its project, or press Start.')}</p>}
          {placed && <p role="status">{placed}</p>}
          {gone && <Problem what={`${gone.key}: ${gone.what}`} detail={gone.detail ?? ''} onClose={() => setWhy(null)} />}
          <ul>
            {tasks.map((i) => (
              <li
                key={i.key}
                draggable={busy === null}
                onDragStart={(e) => {
                  e.dataTransfer.setData('text/plain', i.summary)
                  setWhy(null)
                  setHeld(i.key)
                }}
                onDragEnd={() => setHeld(null)}
              >
                <span className="bt-key">{[i.key, i.repoId].filter(Boolean).join(' · ')}</span>
                <b title={i.summary}>{i.summary}</b>
                {i.repoId ? (
                  <button type="button" className="btn" aria-label={t('Start {key}', { key: i.key })} title={goesAlone(t)} data-start={i.key} disabled={busy !== null} onClick={() => ((pressed.current = i.key), void begin(i))}>
                    {busy === i.key ? t('Starting…') : t('Start')}
                  </button>
                ) : (
                  <button type="button" className="btn" onClick={() => onTask(i.key)}>
                    {t('Choose its project')}
                  </button>
                )}
                {why?.key === i.key && <Problem what={why.what} detail={why.detail ?? ''} onClose={() => setWhy(null)} />}
              </li>
            ))}
          </ul>
        </>
      )}
    </aside>
  )
  return { tray, takes, held, drops }
}
