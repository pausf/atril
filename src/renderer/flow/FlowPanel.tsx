import { useContext, useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'
import type { CodeChange, FlowStage, ToJiraResult } from '../../preload/api'
import { useT, useUi, type T } from '../ui'
import { Code, type Pick } from '../code/Code'
import { ActivityFeed } from './ActivityFeed'
import { AssumedDecisions } from './AssumedDecisions'
import { NewTests } from './NewTests'
import { ProofVideo } from './ProofVideo'
import { TestsTab } from './TestsTab'
import type { Pending } from '../qa/useReports'
import { Boxes } from './Boxes'
import { fixLabel, Problem, rejection } from '../components/Problem'
import { NavigationContext } from '../settings/navigation'
import { ReviewFindings } from './ReviewFindings'
import { TeamTab } from '../chat/Team'
import { Branches } from './Branches'
import { useSubagentView, type SubView } from './Subagents'
import { BUILDING, type BoxesState } from './useFlow'
import { WARN_AT } from './warn'

/** With the dock, the code first and the tests of the work with it (W1890). */
const tabsOf = (t: T, subs: boolean, dock: boolean) =>
  [
    ...(dock ? [{ id: 'code', label: t('Code'), title: t('Code') } as const] : []),
    { id: 'libretto', label: 'Libretto', title: t('Libretto flow') },
    ...(dock ? [{ id: 'tests', label: t('Tests@@panel'), title: t('Tests@@panel') } as const] : []),
    { id: 'activity', label: t('Activity'), title: t('Activity') },
    ...(dock ? [] : [{ id: 'code', label: t('Code'), title: t('Code') } as const]),
    ...(subs ? [{ id: 'subs', label: t('Subagents'), title: t('Subagents') } as const] : [])
  ] as const
type TabId = ReturnType<typeof tabsOf>[number]['id']

export type PanelTests = Pending & { onWork: (id: string) => void }

interface PanelProps {
  /** The six steps, over either tab. */
  steps?: ReactNode
  workspaceId: string | null
  /** F58: the selected work's Jira task. */
  jiraKey?: string
  /** W700: the selected work's subagents were cut (F27). */
  stopped: boolean
  flow: FlowStage | null | undefined
  boxes: BoxesState
  /** «⤢ Ampliar» on a box's code (F39). */
  onBig: (index: number, file?: string) => void
  onOpenLibretto: () => void
  /** W1043: bumped by the palette; each new value shows the Libretto tab and copies the report. */
  reportAsk?: number
  code?: CodeProps
  /** W1527: each new `n` shows the «Subagents» tab on that one. */
  subAsk: SubAsk
  /** W1525: false while the panel is hidden. */
  shown: boolean
  /** W1890: given only with the dock. */
  tests?: PanelTests
}

export interface SubAsk {
  n: number
  id: string
}

/** W1502: each new `n` shows the «Code» tab; with `back`, it leaves it when it is the one in sight. */
export interface CodeAsk {
  n: number
  back?: boolean
}
interface CodeProps {
  files: CodeChange[] | null
  working: boolean
  ask: CodeAsk
}
const NO_CODE: CodeProps = { files: null, working: false, ask: { n: 0 } }

type ReportAnswer = { copied: true } | { error: string; detail?: string }
interface Asked<A> {
  busy: boolean
  answer: A | null
  ask: () => void
}

/** W1042, F58: one button's call for the selected work, and its answer. It lives in the panel so the palette (W1043) reaches it. */
function useAsked<A>(workspaceId: string | null, call: (id: string) => Promise<A>, rejected: (detail: string) => A): Asked<A> {
  const [busy, setBusy] = useState(false)
  const [answer, setAnswer] = useState<A | null>(null)
  // Each ask and each work change takes a new number; an answer for an older one is dropped.
  const turn = useRef(0)
  const waiting = useRef(false)
  useEffect(() => {
    turn.current++
    waiting.current = false
    setBusy(false)
    setAnswer(null)
  }, [workspaceId])
  const ask = (): void => {
    if (!workspaceId || waiting.current) return
    const n = ++turn.current
    waiting.current = true
    setBusy(true)
    setAnswer(null)
    const done = (a: A): void => {
      if (turn.current !== n) return
      waiting.current = false
      setBusy(false)
      setAnswer(a)
    }
    call(workspaceId).then(done, (err: unknown) => done(rejected(rejection(err))))
  }
  return { busy, answer, ask }
}

export function FlowPanel({ steps, workspaceId, jiraKey, stopped, flow, boxes, onBig, onOpenLibretto, reportAsk = 0, code = NO_CODE, subAsk, shown, tests }: PanelProps) {
  const t = useT()
  const subs = useSubagentView(workspaceId, stopped)
  const TABS = tabsOf(t, subs !== null, tests !== undefined)
  const [chosen, setTab] = useState<TabId | null>(null)
  const home = tests ? 'code' : 'libretto'
  const tab = chosen === null || (chosen === 'subs' && !subs) || (chosen === 'tests' && !tests) ? home : chosen
  useEffect(() => {
    if (subs) return
    if (chosen === 'subs') {
      setTab(home)
      // The one that had the focus is gone: it goes to the tab that took its place.
      if (document.activeElement === document.body) tabs.current[home]!.focus()
    }
  }, [subs])
  // W1497: kept only while its tab and its work are.
  const [picked, setPicked] = useState<(Pick & { of: string | null }) | null>(null)
  const go = (id: TabId): void => {
    setTab(id)
    if (id !== 'code') setPicked(null)
  }
  const pick = (file: string): void => setPicked({ of: workspaceId, n: 0, file })
  const tabs = useRef<Record<string, HTMLButtonElement | null>>({})
  const report = useAsked<ReportAnswer>(workspaceId, (id) => window.atril.flow.report(id), (detail) => ({ error: t('I could not copy the report.'), detail }))
  const toJira = useAsked<ToJiraResult>(workspaceId, (id) => window.atril.flow.toJira(id), (detail) => ({ error: t('I could not publish the contract.'), detail, fix: 'retry' }))
  const seenAsk = useRef(reportAsk)
  useEffect(() => {
    if (reportAsk === seenAsk.current) return
    seenAsk.current = reportAsk
    go('libretto')
    report.ask()
  }, [reportAsk])
  const seenCode = useRef(code.ask.n)
  useEffect(() => {
    if (code.ask.n === seenCode.current) return
    seenCode.current = code.ask.n
    const next = code.ask.back && tab === 'code' ? 'libretto' : 'code'
    go(next)
    tabs.current[next]?.focus()
  }, [code.ask])

  const [sub, setSub] = useState<string>()
  const [subFocus, setSubFocus] = useState<string | null>(null)
  const openSub = (id: string): void => {
    go('subs')
    setSub(id)
    setSubFocus(id)
  }
  const seenSub = useRef(subAsk.n)
  useEffect(() => {
    if (subAsk.n === seenSub.current) return
    seenSub.current = subAsk.n
    openSub(subAsk.id)
  }, [subAsk])

  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=activity photographs the Actividad tab.
  useEffect(() => {
    void window.atril.snapshotView().then((v) => v === 'activity' && setTab('activity'))
  }, [])

  const onTabKey = (e: KeyboardEvent): void => {
    const step = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0
    if (!step) return
    e.preventDefault()
    const next = TABS[(TABS.findIndex((x) => x.id === tab) + step + TABS.length) % TABS.length]!
    go(next.id)
    tabs.current[next.id]?.focus()
  }

  return (
    <aside className="col right" id="flow-panel" data-tour="flow">
      <h2 className="sr-only">{TABS.find((x) => x.id === tab)!.title}</h2>
      <div className="tabs" role="tablist" aria-label={t('Right panel')} onKeyDown={onTabKey}>
        {TABS.map((x) => (
          <button
            type="button"
            role="tab"
            key={x.id}
            id={`tab-${x.id}`}
            aria-selected={tab === x.id}
            aria-controls={`panel-${x.id}`}
            data-tour={x.id === 'activity' ? 'activity' : undefined}
            ref={(el) => {
              tabs.current[x.id] = el
            }}
            onClick={() => go(x.id)}
          >
            {x.label}
            {x.id === 'code' && !!code.files?.length && <span className="n"> {code.files.length}</span>}
          </button>
        ))}
      </div>
      {steps}
      {workspaceId && <ProofVideo key={`proof-${workspaceId}`} workspaceId={workspaceId} />}
      <div role="tabpanel" id={`panel-${tab}`} aria-labelledby={`tab-${tab}`}>
        {tab === 'activity' ? (
          <ActivityFeed workspaceId={workspaceId} />
        ) : tab === 'code' ? (
          workspaceId && <Code key={workspaceId} workspaceId={workspaceId} files={code.files} working={code.working} pick={picked?.of === workspaceId ? picked : null} onPick={pick} />
        ) : tab === 'tests' && tests ? (
          workspaceId && <TestsTab key={workspaceId} id={workspaceId} on={shown} {...tests} />
        ) : tab === 'subs' && subs ? (
          <TeamTab key={workspaceId} view={subs} on={shown} chosen={sub} onChoose={setSub} ask={subFocus} onAsked={() => setSubFocus(null)} />
        ) : (
          <LibrettoFlow flow={flow} workspaceId={workspaceId} jiraKey={jiraKey} stopped={stopped} boxes={boxes} subs={subs} onSub={openSub} onBig={onBig} onOpenLibretto={onOpenLibretto} report={report} toJira={toJira} />
        )}
      </div>
    </aside>
  )
}

function LibrettoFlow({ flow, workspaceId, jiraKey, stopped, boxes, subs, onSub, onBig, onOpenLibretto, report, toJira }: Omit<PanelProps, 'subAsk' | 'shown' | 'workspaceId' | 'steps'> & { workspaceId: string | null; subs: SubView | null; onSub: (id: string) => void; report: Asked<ReportAnswer>; toJira: Asked<ToJiraResult> }) {
  const t = useT()
  const { ui } = useUi()
  const nav = useContext(NavigationContext)
  // F27: the branches hang from the current box, else from the «Cambio» line, else from a «Subagentes» line.
  const timeline = workspaceId && flow && BUILDING.includes(flow.stage) && boxes.boxes.length > 0
  const hung = timeline && boxes.boxes.some((b) => b.state === 'current')
  const lone = subs && !flow?.change
  // W1000: first run, no work chosen: say what will appear instead of a bare tab.
  if (!workspaceId) return <div className="empty">{t('Here you will see the steps, the boxes and the code of the work you choose.')}</div>
  // F49: never blank while the first answer is on its way.
  if (workspaceId && flow === undefined) return <div className="empty">{t("Reading this work's flow…")}</div>
  // A review session (or a work main no longer knows) has no flow: say so instead of a blank tab.
  if (workspaceId && flow === null && !subs) return <div className="empty">{t('This work does not follow the Libretto flow.')}</div>
  // F50: before the checklist exists, say why there are no boxes.
  const early = flow && (['intake', 'spec', 'plan'].includes(flow.stage) || (flow.stage === 'build' && boxes.boxes.length === 0))
  if (flow?.stage === 'no-libretto')
    return (
      <>
        <div className="empty">{t('Libretto has not started in this work yet: its steps will show up here.')}</div>
        {subs && <Branches view={subs} onOpen={onSub} />}
      </>
    )
  return (
    <>
      {workspaceId && <BigWarning key={`warn:${workspaceId}`} lines={boxes.total} workspaceId={workspaceId} />}
      {flow?.change && (
        <p className="fmeta crow">
          <span className="cname" title={flow.change}>
            {t('Change:')} <b>{flow.change}</b>
          </span>
          {workspaceId && (
            <span className="report-copy">
              {report.answer && 'copied' in report.answer && (
                <span role="status" className="report-ok">
                  {t('Copied')}
                </span>
              )}
              <button type="button" className="fmore" disabled={report.busy} onClick={report.ask}>
                {t('Copy report')}
              </button>
              {toJira.answer && 'key' in toJira.answer && (
                <span role="status" className="report-ok">
                  {t('Published')}
                </span>
              )}
              {jiraKey && (
                <button type="button" className="fmore" disabled={toJira.busy} onClick={toJira.ask}>
                  {t('Publish to {key}', { key: jiraKey })}
                </button>
              )}
            </span>
          )}
        </p>
      )}
      {flow?.change && report.answer && 'error' in report.answer && (
        <Problem what={report.answer.error} cant={t('Your clipboard is as it was.')} fix={t('Try again')} onFix={report.ask} detail={report.answer.detail ?? ''} />
      )}
      {flow?.change && toJira.answer && 'error' in toJira.answer && (
        <Problem
          what={toJira.answer.error}
          cant={t('The contract did not reach Jira.')}
          fix={fixLabel(t, toJira.answer.fix)}
          onFix={toJira.answer.fix === 'settings' ? (nav.openJiraSettings ?? nav.openSettings) : toJira.ask}
          detail={toJira.answer.detail ?? ''}
        />
      )}
      {workspaceId && flow?.change && <AssumedDecisions key={`assumed:${workspaceId}`} workspaceId={workspaceId} flow={flow} stopped={stopped} />}
      {workspaceId && flow?.change && <ReviewFindings key={`findings:${workspaceId}`} workspaceId={workspaceId} flow={flow} />}
      {early && (
        <p className="fmeta">
          {flow.change ? t('No boxes yet: they appear once the plan has its checklist.') : t('This work has no Libretto change yet: the first step creates it.')}
        </p>
      )}
      {flow?.stage === 'landed' && <p className="fmeta">{t('This work has no Libretto change open. What it touched is in «Code».')}</p>}
      {lone && <p className="fmeta crow">{t('Subagents')}</p>}
      {subs && !hung && <Branches view={subs} onOpen={onSub} />}
      {timeline && <Boxes workspaceId={workspaceId} boxes={boxes.boxes} tick={boxes.tick} onBig={onBig} subs={subs} onSub={onSub} />}
      {workspaceId && flow && BUILDING.includes(flow.stage) && <NewTests key={`tests:${workspaceId}`} workspaceId={workspaceId} tick={boxes.tick} />}
      {flow && flow.others.length > 0 && (
        <p className="fmeta crow">
          <span>{flow.others.length === 1 ? t('1 more change in this repo') : t('{n} more changes in this repo', { n: flow.others.length })}</span>
          <button type="button" className="fmore" onClick={onOpenLibretto}>
            {ui?.look === 'dock' ? t('Open the queued ideas') : t('Open in Libretto')}
          </button>
        </p>
      )}
    </>
  )
}

const SPLIT = 'Separa esta rama en MRs encadenadas.' // i18n-ignore: words for Claude, not the person

/** F25: past the hook's threshold, on top: split it through the composer's path (W204) or leave it until the next threshold. */
function BigWarning({ lines, workspaceId }: { lines: number; workspaceId: string }) {
  const t = useT()
  const k = Math.floor((lines - 1) / WARN_AT)
  // Undefined until ui.json is read, so a dismissed warning never flashes.
  const [left, setLeft] = useState<number | undefined>()
  const [sent, setSent] = useState<string | null>(null)
  const [failed, setFailed] = useState<string | null>(null)
  useEffect(() => {
    void window.atril.ui.get().then((u) => setLeft(u.bigDismissed?.[workspaceId] ?? 0))
  }, [workspaceId])
  if (lines <= WARN_AT || left === undefined || left >= k) return null
  const split = (): void => {
    setSent('')
    setFailed(null)
    void window.atril.status.compose(workspaceId, SPLIT).then((r) => {
      setSent('ok' in r ? t('Sent') : null)
      if (!('ok' in r)) setFailed(r.error)
    })
  }
  const leave = (): void => {
    setLeft(k)
    void window.atril.ui.set({ bigDismissed: { [workspaceId]: k } })
  }
  return (
    <div className="fbig" role="status">
      <span className="fbig-text">{t('⚠ {lines} lines: big branch (more than {max}).', { lines, max: WARN_AT })}</span>
      <span className="fbig-acts">
        <button type="button" className="btn" disabled={sent === ''} onClick={split}>
          {t('Split into chained MRs')}
        </button>
        <button type="button" className="btn" onClick={leave}>
          {t('Leave it as it is')}
        </button>
        {sent && <span className="fbig-sent">{sent}</span>}
      </span>
      {failed && <Problem what={failed} cant={t('The branch is still in one piece.')} fix={t('Try again')} onFix={split} detail="" />}
    </div>
  )
}
