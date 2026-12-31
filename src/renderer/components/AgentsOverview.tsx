import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { WorkspaceView } from '../../preload/api'
import { workLine } from '../../preload/activity-i18n'
import { isStopped, stateOf, useAgentStates, useFlows, useLatestActivity } from '../agents'
import { ago } from '../flow/ActivityFeed'
import { stagesOf } from '../flow/stages'
import { subagentCount, useSubagents } from '../subagents'
import { fullName, nameOf } from '../projects'
import { useT } from '../ui'
import { Icon } from './Icon'
import { StateLabel } from './StateLabel'
import { AgentCard, useAsking } from './AgentCard'
import { contextLevel, useContextReadings } from '../context'
import { CompactButton, CompactRefusal, useCompact } from './Compact'

interface Props {
  workspaces: WorkspaceView[]
  /** The «Uno · Todos» switch, in this view's header. */
  switcher: ReactNode
  /** W82: shows that workspace in «Uno». */
  onOpen: (id: string) => void
}

/** W81: «Todos», one card per workspace in place of the terminal. */
export function AgentsOverview({ workspaces, switcher, onOpen }: Props) {
  const t = useT()
  const STAGES = stagesOf(t)
  const ids = workspaces.map((w) => w.id)
  const states = useAgentStates()
  const latest = useLatestActivity()
  const [asking, markAsking] = useAsking()
  const subs = useSubagents(ids)
  const flows = useFlows(ids)
  const contexts = useContextReadings(ids)
  const compacts = useCompact()
  const [now, setNow] = useState(Date.now())
  const mains = useRef<Array<HTMLButtonElement | null>>([])

  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])

  const ordered = workspaces
  const onKey = (e: KeyboardEvent, i: number): void => {
    const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0
    const to = mains.current[i + step]
    if (!step || !to) return
    e.preventDefault()
    to.focus()
  }

  return (
    <section className="col center overview" aria-label={t('All agents')}>
      <div className="whead">
        <div>
          <div className="m">{workspaces.length === 1 ? t('1 workspace') : t('{n} workspaces', { n: workspaces.length })}</div>
          <h1>{t('All agents')}</h1>
        </div>
        <span className="sp" />
        {switcher}
      </div>
      <div className="ov-grid">
        {ordered.map((w, i) => {
          const state = stateOf(states, w)
          const flow = flows[w.id]
          const stage = STAGES.find((s) => s.name === flow?.stage)
          const act = latest[w.id]
          // W701: a stopped work's subagents were cut and its last line is the past.
          const stopped = isStopped(states, w)
          const running = subagentCount(t, subs[w.id], stopped)
          // W1167: the row's context rules (W914).
          const ctx = stopped ? null : contextLevel(contexts[w.id])
          const refused = compacts.refusal(w.id)
          return (
            <div className={`ov-card ${state}`} key={w.id}>
              <button
                type="button"
                className="ov-main"
                ref={(el) => {
                  mains.current[i] = el
                }}
                onKeyDown={(e) => onKey(e, i)}
                onClick={() => onOpen(w.id)}
              >
                <span className="ov-top">
                  <span className="ov-branch" title={fullName(w)}>
                    {nameOf(w)}
                  </span>
                  <StateLabel state={state} merged={w.merged} />
                </span>
                <span className="ov-meta">{w.repoId}</span>
                {flow?.stage === 'no-libretto' ? (
                  <span className="ov-stage none">{t('no Libretto')}</span>
                ) : (
                  stage && (
                    <span className="ov-stage">
                      <Icon name={stage.icon} size={14} /> {stage.label}
                      {flow?.checklist && <span className="ov-check">{t('{closed}/{total}', { closed: flow.checklist.closed, total: flow.checklist.total })}</span>}
                    </span>
                  )
                )}
                {!asking.has(w.id) && (
                  <span className="ov-act">
                    {act ? (
                      <>
                        <span className="ov-act-text">{stopped ? t('Last: {text}', { text: workLine(act.text, false, t) }) : workLine(act.text, state === 'working', t)}</span>
                        <span className="ov-ago">{ago(t, act.at, now)}</span>
                      </>
                    ) : (
                      <span className="ov-act-text">{t('no activity')}</span>
                    )}
                  </span>
                )}
                {running && <span className={stopped ? 'ov-subs cut' : 'ov-subs'}>{running}</span>}
                {ctx && <span className={ctx === 'full' ? 'ws-ctx full' : 'ws-ctx'}>{t('Context {n} %', { n: contexts[w.id]!.percent })}</span>}
              </button>
              {/* Outside the card's button: answering must not open it (W82). */}
              {state === 'needs-you' && (
                <AgentCard workspaceId={w.id} activityAt={act?.at} onShown={(shown) => markAsking(w.id, shown)} skipMultiSelect />
              )}
              {(state === 'working' || state === 'paused') && <PauseButton workspaceId={w.id} paused={state === 'paused'} />}
              {ctx === 'full' && (
                <div className="quick-replies">
                  <CompactButton branch={w.branch} className="quick-reply" busy={compacts.busy(w.id)} onPress={() => compacts.compact(w.id)} />
                </div>
              )}
              {refused && <CompactRefusal workspaceId={w.id} refusal={refused} onRetry={() => compacts.compact(w.id)} onClose={() => compacts.forget(w.id)} />}
            </div>
          )
        })}
      </div>
    </section>
  )
}

/** W86/W87 on a card: outside the card's button, so pressing it never opens the workspace. */
function PauseButton({ workspaceId, paused }: { workspaceId: string; paused: boolean }) {
  const t = useT()
  const [error, setError] = useState('')
  const press = (): void => {
    setError('')
    void (paused ? window.atril.status.resume : window.atril.status.pause)(workspaceId).then((r) => setError('error' in r ? r.error : ''))
  }
  return (
    <div className="quick-replies">
      <button type="button" className="quick-reply" onClick={press}>
        {paused ? t('Resume') : t('Pause')}
      </button>
      {error && <span className="bad">{error}</span>}
    </div>
  )
}
