import { fullName, nameOf } from '../projects'
import { useT, useUi, type T } from '../ui'
import { StateLabel, stateWords } from './StateLabel'
import { useContext, useEffect, useRef, useState } from 'react'
import type { FlowStage, KeptWhy, RemoveResult, WorkspaceView, WorkTree } from '../../preload/api'
import { modelTitle } from '../../preload/models'
import { isStopped, stateOf, useAgentStates, useLatestActivity } from '../agents'
import { stagesOf } from '../flow/stages'
import { AgentCard, useAsking, Waited } from './AgentCard'
import { StuckLine } from './StuckLine'
import { Trees } from './Trees'
import { fixLabel, Problem, sharedFix } from './Problem'
import { CompactButton, CompactRefusal, useCompact } from './Compact'
import { NavigationContext } from '../settings/navigation'
import { Icon } from './Icon'
import { Mark, markOf } from './Mark'
import { contextLevel, useContextReadings } from '../context'

/** W1208: why main's merged sweep kept a work's folder, in one sentence. */
const keptWhat = (t: T, why: KeptWhy): string =>
  why === 'ahead'
    ? t('Its folder stays: it has commits that are not in the main branch.')
    : why === 'dirty'
      ? t('Its folder stays: it has uncommitted changes.')
      : why === 'ignored'
        ? t('Its folder stays: it has ignored files your copy does not have the same.')
        : why === 'detached'
          ? t('Its folder stays: it is on no branch (detached HEAD).')
          : why === 'session'
            ? t('Its folder stays: its agent is still working or waiting for your answer.')
            : t('Its folder stays: git could not remove it.')

interface Props {
  workspaces: WorkspaceView[]
  /** Of the works that are not merged. */
  flows?: Record<string, FlowStage | null>
  /** W1695: the worktrees of each one, and to look at them again. */
  trees?: Record<string, WorkTree[]>
  onLook?: () => void
  selected: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => Promise<RemoveResult>
  onForget: (id: string) => Promise<RemoveResult>
  /** A close was asked from outside: whatever hides this list opens. */
  onAsked: () => void
}

// W187: «Cerrar su trabajo» from the Mac opens this list's own confirmation (W136).
let pendingClose: string | null = null
export const closeAsks = new Set<(id: string) => void>()
export const askClose = (id: string): void => {
  pendingClose = id
  closeAsks.forEach((f) => f(id))
}

export function WorkspaceList({ workspaces, flows = {}, trees = {}, onLook = () => {}, selected, onSelect, onRemove, onForget, onAsked }: Props) {
  const t = useT()
  const { openSettings, openRepos = openSettings } = useContext(NavigationContext)
  const [refusal, setRefusal] = useState<{ id: string; result: Exclude<RemoveResult, { ok: true }> } | null>(null)
  // W136: a live agent is only stopped after a second, explicit «Cerrar».
  const [confirming, setConfirming] = useState<string | null>(null)
  // W1158: on the last rows the confirmation would open under the footer.
  const confirmBox = useRef<HTMLDivElement>(null)
  useEffect(() => void confirmBox.current?.scrollIntoView({ block: 'nearest' }), [confirming])
  // No deps: a request waits for the list that owns its work, which may mount or load later.
  useEffect(() => {
    const take = (id: string | null): void => {
      if (!id || !workspaces.some((w) => w.id === id)) return
      pendingClose = null
      onAsked()
      setConfirming(id)
    }
    take(pendingClose)
    closeAsks.add(take)
    return () => void closeAsks.delete(take)
  })
  const states = useAgentStates()
  const latest = useLatestActivity()
  const STAGES = stagesOf(t)
  const [asking, markAsking] = useAsking()
  const { ui } = useUi()
  const contexts = useContextReadings(workspaces.map((w) => w.id))
  // W915: per work, while main answers and what it refused.
  const compacts = useCompact()

  // W1208: per kept work, while main sweeps it again.
  const [checking, setChecking] = useState<Set<string>>(new Set())
  const checkAgain = (id: string): void => {
    setChecking((s) => new Set(s).add(id))
    void window.atril.workspaces.cleanup(id).finally(() =>
      setChecking((s) => {
        const next = new Set(s)
        next.delete(id)
        return next
      })
    )
  }

  const [closing, setClosing] = useState<string | null>(null)
  const close = (id: string, act: (id: string) => Promise<RemoveResult>): void => {
    setConfirming(null)
    // Closing ends tmux and runs git: seconds with no feedback invite a second click.
    setClosing(id)
    void act(id)
      .then((r) => setRefusal('error' in r ? { id, result: r } : null))
      .finally(() => setClosing(null))
  }

  return (
    <div className="ws-list">
      {workspaces.map((w) => {
        const state = stateOf(states, w)
        const stopped = isStopped(states, w)
        const mark = markOf(state, flows[w.id], ui?.reviewed?.[w.id])
        const stage = STAGES.find((s) => s.name === flows[w.id]?.stage)
        const checklist = stage && flows[w.id]?.checklist
        const over = state === 'stopped' || state === 'paused'
        const asks = asking.has(w.id)
        // W933: a dead pane can leave a working state file behind; only a working agent is going round.
        const stuck = latest[w.id]?.kind === 'stuck' && state === 'working'
        const full = !w.merged && !stopped && contextLevel(contexts[w.id]) === 'full' ? t('Context {n} %', { n: contexts[w.id]!.percent }) : null
        // W1455: one fact, the first that applies.
        const fact = over
          ? stateWords(t, state)
          : (full ??
            (mark === 'unseen'
              ? t('To review@@work')
              : stage
                ? `${state === 'working' ? `${stateWords(t, state)} · ` : ''}${stage.label}${checklist ? ` · ${t('{closed} of {total} parts', { closed: checklist.closed, total: checklist.total })}` : ''}`
                : stateWords(t, state)))
        const ended = state === 'done' ? latest[w.id]?.at : undefined
        const compactProblem = compacts.refusal(w.id)
        return (
          <div className={`ws-item${w.merged ? '' : ' live'}${stopped || w.merged ? ' over' : ''}`} key={w.id} data-work={w.id}>
            <div className="ws-card">
              <button type="button" className="ws-row" aria-pressed={selected === w.id} onClick={() => onSelect(w.id)}>
                <span className="ws-branch" title={fullName(w)}>
                  {w.merged ? w.branch : nameOf(w)}
                </span>
                {/* After the name: a screen reader hears which work before how it is; the grid draws it first. */}
                {!w.merged && <Mark mark={mark === 'none' && state === 'done' ? 'done' : mark} words={mark === 'unseen' ? t('To review@@work') : stateWords(t, state)} />}
                {w.merged && (
                  <>
                    <span className="ws-meta">
                      {w.repoId}
                      {w.mode === 'review' && ` · ${t('Review@@noun')}`}
                      {w.model && w.model !== 'default' && ` · ${modelTitle(w.model)}`}
                      {w.auto === true && (
                        <>
                          {' · '}
                          <span className="auto-badge">{t('Auto@@short')}</span>
                        </>
                      )}
                    </span>
                    <StateLabel state={state} merged />
                  </>
                )}
                {state === 'needs-you' && <AgentCard workspaceId={w.id} activityAt={latest[w.id]?.at} onShown={(shown) => markAsking(w.id, shown)} compact />}
                {!w.merged && ended !== undefined && <Waited since={ended} />}
                {!w.merged && !asks && !stuck && (
                  <span className={fact === full ? 'ws-fact full' : mark === 'unseen' ? 'ws-fact unseen' : 'ws-fact'} title={fact}>
                    {fact}
                  </span>
                )}
                {state === 'working' && !!checklist?.total && (
                  <span className="ws-bar" aria-hidden>
                    <i style={{ width: `${(100 * checklist.closed) / checklist.total}%` }} />
                  </span>
                )}
              </button>
              {/* W702: beside the row's button, never inside it. */}
              <button
                type="button"
                className="ws-close"
                aria-label={t('Close work {branch}', { branch: w.branch })}
                title={w.merged ? undefined : t('Close work')}
                onClick={() => (w.alive ? setConfirming(w.id) : close(w.id, onRemove))}
              >
                {!w.merged ? <Icon name="close" size={14} /> : w.alive ? t('Close work…') : t('Close work')}
              </button>
              {stuck && <StuckLine workspaceId={w.id} line={latest[w.id]} />}
              {full && <CompactButton branch={w.branch} title={full} className="ws-compact" busy={compacts.busy(w.id)} onPress={() => compacts.compact(w.id)} />}
            </div>
            {trees[w.id] && <Trees work={w.id} name={nameOf(w)} trees={trees[w.id]!} state={state} onGone={onLook} />}
            {w.merged && w.kept && (
              <Problem
                what={keptWhat(t, w.kept.why)}
                fix={w.kept.why === 'session' ? fixLabel(t, 'retry') : fixLabel(t, 'terminal')}
                onFix={() => (w.kept!.why === 'session' ? checkAgain(w.id) : void window.atril.workspaces.terminal({ id: w.id }))}
                alt={w.kept.why === 'session' ? undefined : fixLabel(t, 'retry')}
                onAlt={() => checkAgain(w.id)}
                detail={w.kept.detail}
                busy={checking.has(w.id)}
              />
            )}
            {compactProblem && (
              <CompactRefusal workspaceId={w.id} refusal={compactProblem} onRetry={() => compacts.compact(w.id)} onClose={() => compacts.forget(w.id)} />
            )}
            {confirming === w.id && (
              <div className="ws-confirm" ref={confirmBox}>
                <p>{t('Close {branch}? Its agent stops and the work moves to Finished.', { branch: w.branch })}</p>
                <button type="button" className="btn p" disabled={closing === w.id} onClick={() => close(w.id, onRemove)}>
                  {closing === w.id ? t('Closing…') : t('Close')}
                </button>
                <button type="button" className="btn" onClick={() => setConfirming(null)}>
                  {t('Cancel')}
                </button>
              </div>
            )}
            {refusal?.id === w.id && (
              <Problem
                what={refusal.result.error}
                cant={t('{branch} is still in the list.', { branch: w.branch })}
                fix={fixLabel(t, refusal.result.fix)}
                onFix={() =>
                  sharedFix(refusal.result.fix, openRepos) ||
                  (refusal.result.fix === 'forget'
                    ? close(w.id, onForget)
                    : refusal.result.fix === 'reveal'
                      ? void window.atril.revealState(refusal.result.file ?? 'workspaces')
                      : void window.atril.workspaces.terminal({ id: w.id }))
                }
                detail={refusal.result.detail ?? ''}
                busy={closing === w.id}
                onClose={() => setRefusal(null)}
              />
            )}
          </div>
        )
      })}
    </div>
  )
}
