import { useEffect, useRef, useState } from 'react'
import type { ActivityLine, AgentState, FlowStage, SubagentEntry, WorkspaceView } from '../../preload/api'
import { localiseActivity } from '../../preload/activity-i18n'
import { isStopped, stateOf, useFlows, useLatestActivity } from '../agents'
import { nameOf as subName, useTeam } from '../chat/Team'
import { AgentCard, useAsking } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { StateLabel } from '../components/StateLabel'
import { ago } from '../flow/ActivityFeed'
import { StepLine } from '../flow/Steps'
import { duration, type SubView } from '../flow/Subagents'
import { fullName, nameOf, type Project } from '../projects'
import { useSubagents } from '../subagents'
import { useT } from '../ui'

interface Props {
  /** False until the works have been read once. */
  listed: boolean
  projects: Project[]
  states: Record<string, AgentState>
  onOpen: (id: string) => void
  onNewTask: () => void
  onOpenProject: () => void
}

/** W1803: every project with work in progress, side by side. */
export function Batuta({ listed, projects, states, onOpen, onNewTask, onOpenProject }: Props) {
  const t = useT()
  const shown = projects.filter((p) => p.works.length > 0)
  const ids = shown.flatMap((p) => p.works.map((w) => w.id))
  const flows = useFlows(ids)
  const subs = useSubagents(ids)
  const latest = useLatestActivity()
  return (
    <section className="col center batuta" aria-label={t('Batuta')}>
      <h1 className="sr-only">{t('Batuta')}</h1>
      {!listed ? null : shown.length === 0 ? (
        <div className="bt-none">
          <p>{t('Nothing in progress')}</p>
          <button type="button" className="btn p" onClick={onNewTask}>
            {t('New task')}
          </button>
          <button type="button" className="btn" onClick={onOpenProject}>
            {t('Open project')}
          </button>
        </div>
      ) : (
        <div className="bt-cols">
          {shown.map((p) => (
            <section className="bt-col" key={p.id} aria-label={p.id}>
              <h2>{p.id}</h2>
              {p.works.map((w) => (
                <Work key={w.id} w={w} state={stateOf(states, w)} stopped={isStopped(states, w)} flow={flows[w.id] ?? null} act={latest[w.id]} subs={subs[w.id] ?? []} onOpen={() => onOpen(w.id)} />
              ))}
            </section>
          ))}
        </div>
      )}
    </section>
  )
}

/** W1804, W1805, W1807. */
function Work({ w, state, stopped, flow, act, subs, onOpen }: { w: WorkspaceView; state: AgentState; stopped: boolean; flow: FlowStage | null; act: ActivityLine | undefined; subs: SubagentEntry[]; onOpen: () => void }) {
  const t = useT()
  const [asking, mark] = useAsking()
  const now = useNow(30_000)
  return (
    <article className={`bt-work ${state}`} aria-label={nameOf(w)}>
      <button type="button" className="bt-name" title={fullName(w)} onClick={onOpen}>
        {nameOf(w)}
      </button>
      <p className="bt-meta">
        {w.jiraKey && <span className="bt-key">{w.jiraKey}</span>}
        <StateLabel state={state} />
      </p>
      <StepLine flow={flow} />
      {state === 'needs-you' && (
        <>
          <AgentCard workspaceId={w.id} activityAt={act?.at} onShown={(on) => mark(w.id, on)} skipMultiSelect named />
          <button type="button" className="bt-see" onClick={onOpen}>
            {t('See its conversation')}
          </button>
        </>
      )}
      {stopped ? (
        <>
          <p className="tm-branch">
            <Icon name="worktree" size={13} />
            <span>{w.branch}</span>
          </p>
          <p className="bt-act">{t('Nobody is working here now')}</p>
        </>
      ) : (
        <>
          {act && !asking.has(w.id) && (
            <p className="bt-act">
              <span>{localiseActivity(act.text, t)}</span> <time>{ago(t, act.at, now)}</time>
            </p>
          )}
          <Crew id={w.id} subs={subs} />
        </>
      )}
    </article>
  )
}

const READ_MS = 10_000

/** W1806: who works for the agent now; the ones that ended are only counted. */
function Crew({ id, subs }: { id: string; subs: SubagentEntry[] }) {
  const t = useT()
  const box = useRef<HTMLDivElement>(null)
  const running = subs.filter((e) => e.endedAt === undefined)
  const ended = subs.length - running.length
  const now = useNow(1000, running.length > 0)
  const view: SubView = { workspaceId: id, entries: subs, now, cut: false, state: () => '' }
  const team = useTeam(view, running.length > 0, box, READ_MS)
  return (
    <div className="bt-crew" ref={box}>
      {running.map((e) => {
        const m = team[e.id]
        const step = m?.steps.at(-1)
        return (
          <div className="bt-sub" key={e.id} role="group" aria-label={subName(e)}>
            <p className="bt-who">
              <Icon name="person" size={14} />
              <span className="sr-only">{t('Subagent@@icon')} </span>
              <b title={subName(e)}>{subName(e)}</b>
              <time>{duration(t, now / 1000 - e.startedAt)}</time>
            </p>
            {step && <p className="bt-act">{`${step.name} ${step.arg}`.trim()}</p>}
            {m?.branch && (
              <p className="tm-branch" title={m.branch}>
                <Icon name="worktree" size={13} />
                <span>{m.branch}</span>
              </p>
            )}
          </div>
        )
      })}
      {ended > 0 && <p className="bt-ended">{ended === 1 ? t('1 finished@@subagents') : t('{n} finished@@subagents', { n: ended })}</p>}
    </div>
  )
}

/** The clock, in ms, while it is `on`. */
function useNow(every: number, on = true): number {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    if (!on) return
    setNow(Date.now())
    const timer = setInterval(() => setNow(Date.now()), every)
    return () => clearInterval(timer)
  }, [every, on])
  return now
}
