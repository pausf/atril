import { useT, type T } from '../ui'
import { StateLabel } from './StateLabel'
import { useContext, useEffect, useRef, useState } from 'react'
import type { KeptWhy, QuickAnswer, RadarHit, RemoveResult, StateProblem, WorkspaceView } from '../../preload/api'
import { isStopped, stateOf, useAgentStates, useLatestActivity } from '../agents'
import { subagentCount, useSubagents } from '../subagents'
import { localiseActivity } from '../../preload/activity-i18n'
import { AgentCard, useAsking } from './AgentCard'
import { StuckLine } from './StuckLine'
import { fixLabel, Problem, ReplyProblem, sharedFix } from './Problem'
import { NavigationContext } from '../settings/navigation'
import { useRadar } from '../radar'
import { contextLevel, useContextReadings } from '../context'

/** W168, W311: the first collision with files and how many more; the first with ids; every one of them on hover. */
function RadarLine({ hits = [] }: { hits?: RadarHit[] }) {
  const t = useT()
  const withFile = hits.find((h) => h.files.length > 0)
  const withIds = hits.find((h) => (h.ids ?? []).length > 0)
  const files = withFile && { branch: withFile.branch, file: withFile.files[0]!, n: hits.reduce((n, h) => n + h.files.length, 0) - 1 }
  const ids = withIds && { branch: withIds.branch, id: withIds.ids![0]!, n: withIds.ids!.length - 1 }
  return (
    <>
      {files && (
        <span className="ws-radar" title={hits.flatMap((h) => h.files.map((f) => `${h.branch}: ${f}`)).join('\n')}>
          {files.n > 0 ? t('Clashes with {branch} in {file} and {n} more', files) : t('Clashes with {branch} in {file}', files)}
        </span>
      )}
      {ids && (
        <span className="ws-radar ids" title={hits.flatMap((h) => (h.ids ?? []).map((i) => `${h.branch}: ${i}`)).join('\n')}>
          {ids.n > 0 ? t('Criterion ids {id} and {n} more also in {branch}', ids) : t('Criterion id {id} also in {branch}', ids)}
        </span>
      )}
    </>
  )
}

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
  /** W145: workspaces.json is damaged; shown instead of the empty state. */
  problem?: StateProblem | null
  selected: string | null
  onSelect: (id: string) => void
  onRemove: (id: string) => Promise<RemoveResult>
  onForget: (id: string) => Promise<RemoveResult>
}

// W187: «Cerrar su trabajo» from the Mac opens this list's own confirmation (W136).
let pendingClose: string | null = null
const closeAsks = new Set<(id: string) => void>()
export const askClose = (id: string): void => {
  pendingClose = id
  closeAsks.forEach((f) => f(id))
}

export function WorkspaceList({ workspaces, problem, selected, onSelect, onRemove, onForget }: Props) {
  const t = useT()
  const { openSettings } = useContext(NavigationContext)
  const [refusal, setRefusal] = useState<{ id: string; result: Exclude<RemoveResult, { ok: true }> } | null>(null)
  // W136: a live agent is only stopped after a second, explicit «Cerrar».
  const [confirming, setConfirming] = useState<string | null>(null)
  // W1158: on the last rows the confirmation would open under the footer.
  const confirmBox = useRef<HTMLDivElement>(null)
  useEffect(() => confirmBox.current?.scrollIntoView?.({ block: 'nearest' }), [confirming])
  useEffect(() => {
    const take = (id: string): void => {
      pendingClose = null
      setConfirming(id)
    }
    if (pendingClose) take(pendingClose)
    closeAsks.add(take)
    return () => void closeAsks.delete(take)
  }, [])
  const states = useAgentStates()
  const subs = useSubagents(workspaces.map((w) => w.id))
  const latest = useLatestActivity()
  const [asking, markAsking] = useAsking()
  const radar = useRadar()
  const contexts = useContextReadings(workspaces.map((w) => w.id))
  // W915: per work, while main answers and what it refused.
  const [compacting, setCompacting] = useState<Set<string>>(new Set())
  const [compactRefusal, setCompactRefusal] = useState<Record<string, Exclude<QuickAnswer, { ok: true }>>>({})
  const forgetRefusal = (id: string): void =>
    setCompactRefusal((m) => {
      const next = { ...m }
      delete next[id]
      return next
    })
  const compact = (id: string): void => {
    forgetRefusal(id)
    setCompacting((s) => new Set(s).add(id))
    void window.atril.status
      .compact(id)
      .then((r) => 'error' in r && setCompactRefusal((m) => ({ ...m, [id]: r })))
      .finally(() =>
        setCompacting((s) => {
          const next = new Set(s)
          next.delete(id)
          return next
        })
      )
  }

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

  const damaged = problem && (
    <Problem
      what={problem.error}
      cant={t("Your agents are still running in tmux, but I can't show them to you.")}
      fix={fixLabel(t, 'reveal')}
      onFix={() => void window.atril.revealState(problem.file)}
      detail={problem.detail}
    />
  )
  if (workspaces.length === 0) {
    if (damaged) return damaged
    return <div className="empty">{t('Here you will see each workspace and its status. Create one with “＋ New work”, above.')}</div>
  }
  return (
    <div className="ws-list">
      {damaged}
      {workspaces.map((w) => {
        // W700: a stopped work's subagents were cut and its last line is the past.
        const stopped = isStopped(states, w)
        const subsText = subagentCount(t, subs[w.id], stopped)
        const act = latest[w.id] && localiseActivity(latest[w.id]!.text, t)
        const actText = act && (stopped ? t('Last: {text}', { text: act }) : act)
        // W933: a dead pane can leave a working state file behind; only a working agent is going round.
        const stuck = latest[w.id]?.kind === 'stuck' && stateOf(states, w) === 'working'
        const ctx = stopped ? null : contextLevel(contexts[w.id])
        const compactProblem = compactRefusal[w.id]
        return (
          <div className={asking.has(w.id) ? 'ws-item asks' : 'ws-item'} key={w.id}>
            <div className="ws-card">
              <button type="button" className="ws-row" aria-pressed={selected === w.id} onClick={() => onSelect(w.id)}>
                <span className="ws-branch">{w.branch}</span>
                <span className="ws-meta">
                  {w.repoId}
                  {w.mode === 'review' && ` · ${t('Review@@noun')}`}
                  {w.model && w.model !== 'default' && ` · ${w.model}`}
                  {w.auto === true && (
                    <>
                      {' · '}
                      <span className="auto-badge">{t('Auto@@short')}</span>
                    </>
                  )}
                </span>
                <StateLabel state={stateOf(states, w)} merged={w.merged} />
                <RadarLine hits={radar[w.id]} />
                {subsText && <span className={stopped ? 'ws-subs cut' : 'ws-subs'}>{subsText}</span>}
                {ctx && <span className={ctx === 'full' ? 'ws-ctx full' : 'ws-ctx'}>{t('Context {n} %', { n: contexts[w.id]!.percent })}</span>}
                {stateOf(states, w) === 'needs-you' && (
                  <AgentCard workspaceId={w.id} activityAt={latest[w.id]?.at} onShown={(shown) => markAsking(w.id, shown)} compact />
                )}
                {actText && !stuck && !asking.has(w.id) && !w.merged && (
                  <span className="ws-act" title={actText}>
                    {actText}
                  </span>
                )}
              </button>
              {/* W933: beside the row's button, never inside it. */}
              {stuck && !w.merged && <StuckLine workspaceId={w.id} line={latest[w.id]} />}
              {/* W702: inside the card, named for what it does; «…» only where W136 asks first. */}
              <div className="ws-foot">
                {ctx === 'full' && (
                  <button
                    type="button"
                    className="ws-compact"
                    aria-label={t('Compact the context of {branch}', { branch: w.branch })}
                    disabled={compacting.has(w.id)}
                    onClick={() => compact(w.id)}
                  >
                    {compacting.has(w.id) ? t('Compacting…') : t('Compact')}
                  </button>
                )}
                <button
                  type="button"
                  className="ws-close"
                  aria-label={t('Close work {branch}', { branch: w.branch })}
                  onClick={() => (w.alive ? setConfirming(w.id) : close(w.id, onRemove))}
                >
                  {w.alive ? t('Close work…') : t('Close work')}
                </button>
              </div>
            </div>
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
            {compactProblem &&
              (compactProblem.fix === 'reopen' ? (
                <ReplyProblem
                  workspaceId={w.id}
                  what={compactProblem.error}
                  gone
                  cant={t('Its context stays as it was.')}
                  onRetry={() => compact(w.id)}
                  onReopened={() => forgetRefusal(w.id)}
                />
              ) : (
                <Problem what={compactProblem.error} cant={t('Its context stays as it was.')} detail="" onClose={() => forgetRefusal(w.id)} />
              ))}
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
                  sharedFix(refusal.result.fix, openSettings) ||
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
