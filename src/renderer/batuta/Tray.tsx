import { useState, type DragEvent, type ReactNode } from 'react'
import type { JiraIssue, WorkspaceView } from '../../preload/api'
import { Icon } from '../components/Icon'
import { type Failed, Problem, rejection } from '../components/Problem'
import type { InboxState } from '../inbox/Inbox'
import { goesAlone } from '../inbox/ModePicker'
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
  /** The project of what is held, when it has one. */
  into: string | undefined
  drops: { onDragOver: (e: DragEvent) => void; onDrop: (e: DragEvent) => void }
}

/** W1856: the tasks with no work yet, to start one by dragging it to its project or with its button. */
export function useTray({ inbox, works, onStart, onTask }: Starting): Tray {
  const t = useT()
  const [open, setOpen] = useState(false)
  const [key, setHeld] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const [why, setWhy] = useState<{ key: string; what: string; detail?: string } | null>(null)
  const begun = new Set(works.map((w) => w.jiraKey))
  const order = inbox.result && 'groups' in inbox.result ? inbox.result.groups.flatMap((g) => g.keys) : []
  const tasks = order.flatMap((k) => inbox.issues.find((i) => i.key === k && !i.workspaceId && !begun.has(k)) ?? [])
  const held = tasks.find((i) => i.key === key)
  const takes = (repoId: string): boolean => !!held && (held.repoId ?? repoId) === repoId

  const begin = async (i: JiraIssue): Promise<void> => {
    if (busy !== null) return
    setBusy(i.key)
    setWhy(null)
    try {
      const e = await onStart(i)
      if (e) setWhy({ key: i.key, ...(typeof e === 'string' ? { what: e } : { what: e.what, detail: e.detail }) })
    } finally {
      setBusy(null)
    }
  }
  /** One with no project gets the one it is left on. */
  const place = async (i: JiraIssue, repoId: string): Promise<void> => {
    if (i.repoId) return begin(i)
    const failed = { key: i.key, what: t("I couldn't give it that project.") }
    try {
      const r = await window.atril.jira.place(i, repoId)
      if ('error' in r) return setWhy({ ...failed, detail: r.error })
      inbox.show(r.list)
    } catch (err) {
      return setWhy({ ...failed, detail: rejection(err) })
    }
    await begin({ ...i, repoId })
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
        void place(held, repoId)
      }
      setHeld(null)
    }
  }

  const tray = tasks.length > 0 && (
    <aside className={open ? 'bt-tray open' : 'bt-tray'} aria-label={t('To start@@batuta')}>
      <button type="button" className="bt-tray-top" aria-expanded={open} onClick={() => setOpen(!open)}>
        <Icon name="tasks" size={16} />
        <span>{t('To start@@batuta')}</span> <b>{tasks.length}</b>
      </button>
      {open && (
        <>
          <p>{t('Drag one to its project, or press Start.')}</p>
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
                  <button type="button" className="btn" aria-label={t('Start {key}', { key: i.key })} title={goesAlone(t)} disabled={busy !== null} onClick={() => void begin(i)}>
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
  return { tray, takes, into: held?.repoId, drops }
}
