import { Fragment, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { AgentState, HistoryEntry, JiraIssue, QaReport, WorkspaceView } from '../../preload/api'
import { stateOf, useFlows, useLatestActivity } from '../agents'
import { AgentCard, useAsking } from '../components/AgentCard'
import { type Failed, Problem, rejection } from '../components/Problem'
import { ScreenHeader } from '../components/ScreenHeader'
import { StateLabel } from '../components/StateLabel'
import { ago } from '../flow/ActivityFeed'
import { stagesOf } from '../flow/stages'
import type { InboxState } from '../inbox/Inbox'
import { nameOf } from '../projects'
import { NavigationContext } from '../settings/navigation'
import { useT } from '../ui'
import { columnOf, type Column } from '../../preload/columns'
import { useTests } from './useTests'
import { goesAlone } from '../inbox/ModePicker'

const CLOSED = 10

/** What outlives a visit to the board, while the window is open. */
export interface BoardKept {
  /** W1584: the project chosen; null, all of them. */
  only: string | null
  /** W1581: the works merged from here, until Atril marks them. */
  merged: string[]
}

interface Why {
  what: string
  detail?: string
  fix?: string
  onFix?: () => void
}

/** W1581, W1583: what a card can do; its button and the drop on `to` are the same call. */
interface Step {
  title?: string
  label: string
  to?: Column
  main?: boolean
  run: () => Promise<Why | undefined>
}

interface Card {
  id: string
  at: Column
  project?: string
  tag?: string
  name: string
  work?: WorkspaceView
  asks?: boolean
  line?: ReactNode
  open?: () => void
  steps: Step[]
}

interface Props {
  /** In the sidebar's order. */
  works: WorkspaceView[]
  inbox: InboxState
  /** The App's, which had them before the board opened: each work is read once (W1587). */
  states: Record<string, AgentState>
  refreshMrs: () => void
  kept: BoardKept
  keep: (change: (was: BoardKept) => BoardKept) => void
  /** Starts it and stays here; answers what went wrong. */
  onStart: (i: JiraIssue) => Promise<string | Failed | null>
  onOpen: (id: string) => void
  onTask: (key: string) => void
  onNewTask: () => void
  onQa: (id: string) => void
  onMr: (url: string) => void
}

const taskId = (i: JiraIssue): string => `task ${i.key}`
const failed = (r: QaReport | null | undefined) => r?.entries.filter((e) => e.status === 'fail') ?? []

/** W1576: every task and work, each in the column where it is. */
export function Board({ works, inbox, states, refreshMrs, kept, keep, onStart, onOpen, onTask, onNewTask, onQa, onMr }: Props) {
  const t = useT()
  const { openSettings, openJiraSettings } = useContext(NavigationContext)
  const COLUMNS: { id: Column; name: string; sub: string }[] = [
    { id: 'todo', name: t('Tasks'), sub: t('From Jira, not started') },
    { id: 'doing', name: t('In progress@@board'), sub: t('With its agent') },
    { id: 'test', name: t('Test'), sub: t('Built, or being tried') },
    { id: 'done', name: t('Completed'), sub: t('Merged or closed@@board') }
  ]
  const own = works.filter((w) => w.mode !== 'review')
  const isMerged = (w: WorkspaceView): boolean => w.merged === true || kept.merged.includes(w.id)
  const going = own.filter((w) => !isMerged(w))
  const flows = useFlows(own.map((w) => w.id))
  const latest = useLatestActivity()
  const [asking, markAsking] = useAsking()
  const now = going.map((w) => `${w.id}=${stateOf(states, w)}`).join()
  const [tests, read] = useTests(useMemo(() => Object.fromEntries(going.map((w) => [w.id, stateOf(states, w)])), [now]))
  const [history, setHistory] = useState<HistoryEntry[]>([])
  useEffect(() => {
    void window.atril.history.list().then(setHistory, () => undefined)
    return window.atril.history.onChange(setHistory)
  }, [])
  const [why, setWhy] = useState<Record<string, Why | undefined>>({})
  const [busy, setBusy] = useState<string | null>(null)
  const [sure, setSure] = useState<{ id: string; url: string; title: string } | null>(null)
  const [holding, setHeld] = useState<Card | null>(null)
  const [said, setSaid] = useState('')
  const no = useRef<HTMLButtonElement>(null)
  useEffect(() => no.current?.focus(), [sure])

  const run = async (id: string, step: () => Promise<Why | undefined>): Promise<void> => {
    if (busy !== null) return setSaid(t('Wait for the last step to end.'))
    setBusy(id)
    setSaid('')
    setSure(null)
    setWhy((was) => ({ ...was, [id]: undefined }))
    let problem: Why | undefined
    try {
      problem = await step()
    } catch (err) {
      problem = { what: t("I couldn't do it."), detail: rejection(err) }
    }
    setBusy(null)
    setWhy((was) => ({ ...was, [id]: problem }))
  }

  const start = async (i: JiraIssue): Promise<Why | undefined> => {
    if (!i.repoId) return { what: t('This task has no project yet.'), fix: t('Choose its project'), onFix: () => onTask(i.key) }
    const e = await onStart(i)
    if (e) return typeof e === 'string' ? { what: e } : { what: e.what, detail: e.detail, fix: t('Try again'), onFix: () => void run(taskId(i), () => start(i)) }
  }
  const test = async (w: WorkspaceView): Promise<Why | undefined> => {
    const qa = { fix: t('Open QA'), onFix: () => onQa(w.id) }
    const key = tests[w.id]?.report?.target?.key
    if (key === undefined) return { what: t("I don't know what to test this work with."), ...qa }
    const r = await window.atril.qa.launch(w.id, key)
    if ('error' in r) return { what: r.error, ...qa }
    await read(w.id)
  }
  const sendBack = async (w: WorkspaceView, report: QaReport): Promise<Why | undefined> => {
    const bad = failed(report)
    const body = bad.map((e) => [`${e.id}: ${report.criteria.find((c) => c.id === e.id)?.text ?? ''}`, e.note, ...e.steps.map((s, i) => `${i + 1}. ${s.text}`)].join('\n')).join('\n\n')
    const r = await window.atril.qa.bug(w.id, { to: 'agent', title: t('QA {branch}: {n} criteria fail', { branch: report.branch, n: bad.length }), body })
    if ('error' in r) return { what: r.error, fix: t('Open the work'), onFix: () => onOpen(w.id) }
  }
  const askMerge = async (w: WorkspaceView): Promise<Why | undefined> => {
    // Asked again: the agent may have just opened it, or its CI gone green.
    const [mr, lists] = await Promise.all([window.atril.qa.mrFor(w.id), window.atril.mr.list()])
    const m = lists.mine.find((x) => x.url === mr?.url)
    if (!m) return { what: t("I can't find an open request of yours with this work's branch."), fix: t('Open the work'), onFix: () => onOpen(w.id) }
    if (!m.mergeable) return { what: t('«{title}» cannot be merged yet.', { title: m.title }), fix: t('Open the request'), onFix: () => onMr(m.url) }
    setSure({ id: w.id, url: m.url, title: m.title })
  }
  const merge = async (id: string, url: string): Promise<Why | undefined> => {
    const r = await window.atril.mr.merge(url, true)
    if ('error' in r) return { what: r.error, detail: r.detail, fix: t('Open the request'), onFix: () => onMr(url) }
    keep((was) => ({ ...was, merged: [...was.merged, id] }))
    refreshMrs()
  }

  const lineOf = (w: WorkspaceView): ReactNode => {
    const report = tests[w.id]?.report
    if (isMerged(w)) return t('Merged@@board')
    if (tests[w.id]?.live) return t('Testing live')
    const bad = failed(report)
    if (report?.entries.length) {
      const counts = t('{pass} pass · {fail} fail', { pass: report.entries.filter((e) => e.status === 'pass').length, fail: bad.length })
      return bad[0]?.note ? `${counts}: ${bad[0].note}` : counts
    }
    const flow = flows[w.id]
    const stage = stagesOf(t).find((s) => s.name === flow?.stage)
    if (!stage) return <StateLabel state={stateOf(states, w)} />
    return flow?.checklist ? `${stage.label} ${flow.checklist.closed}/${flow.checklist.total}` : stage.label
  }
  const stepsOf = (w: WorkspaceView, at: Column): Step[] => {
    if (at === 'done') return []
    const probe: Step = { label: t('Test@@verb'), to: 'test', main: at === 'doing' && stateOf(states, w) !== 'needs-you', run: () => test(w) }
    if (at === 'doing') return [probe]
    const report = tests[w.id]?.report
    const bad = failed(report).length > 0
    return [
      ...(report && bad ? [{ label: t('Send back to the agent'), to: 'doing' as const, main: true, run: () => sendBack(w, report) }] : []),
      ...(tests[w.id]?.live ? [] : [{ ...probe, to: undefined }]),
      { label: t('Merge…'), to: 'done', main: !bad, run: () => askMerge(w) }
    ]
  }

  const issues = new Map(inbox.issues.map((i) => [i.key, i]))
  const carried = new Set(own.map((w) => w.jiraKey))
  const groups = inbox.result && 'groups' in inbox.result ? inbox.result.groups : []
  const cards: Card[] = [
    ...groups
      .flatMap((g) => g.keys.flatMap((k) => issues.get(k) ?? []))
      .filter((i) => !i.workspaceId && !carried.has(i.key))
      .map((i): Card => ({ id: taskId(i), at: 'todo', project: i.repoId, tag: i.key, name: i.summary, open: () => onTask(i.key), steps: [{ label: t('Start'), title: goesAlone(t), to: 'doing', main: true, run: () => start(i) }] })),
    ...own
      .map((w): Card => {
        const state = stateOf(states, w)
        const at = columnOf({ merged: isMerged(w), state, stage: flows[w.id]?.stage, live: tests[w.id]?.live === true, tested: !!tests[w.id]?.report?.entries.length })
        return { id: w.id, at, project: w.repoId, tag: w.jiraKey, name: nameOf(w), work: w, asks: state === 'needs-you' && at !== 'done', line: lineOf(w), open: () => onOpen(w.id), steps: stepsOf(w, at) }
      })
      .sort((a, b) => Number(b.asks) - Number(a.asks)),
    ...history
      .filter((e) => e.mode !== 'review')
      .slice(0, CLOSED)
      .map((e): Card => ({ id: `closed ${e.repoId} ${e.branch} ${e.closedAt}`, at: 'done', project: e.repoId, tag: e.jiraKey, name: e.branch, line: t('Closed {ago}', { ago: ago(t, e.closedAt, Date.now()) }), steps: [] }))
  ]
  const projects = [...new Set(cards.flatMap((c) => c.project ?? []))].sort()
  // A project whose last card went away is no longer a choice.
  const only = projects.find((p) => p === kept.only) ?? null
  const shown = cards.filter((c) => only === null || c.project === only)
  // One that moved by itself while it was held is let go: its steps are others now.
  const held = shown.find((c) => c.id === holding?.id && c.at === holding.at)

  const drop = (c: Card, to: Column): void => {
    setHeld(null)
    const step = c.steps.find((s) => s.to === to)
    if (step) void run(c.id, step.run)
    else setSaid(t("«{title}» can't go to {column}: nothing has changed.", { title: c.name, column: COLUMNS.find((x) => x.id === to)!.name }))
  }
  const problem = (id: string): ReactNode => {
    const w = why[id]
    return w && <Problem what={w.what} detail={w.detail ?? ''} fix={w.fix} onFix={w.onFix} onClose={() => setWhy((was) => ({ ...was, [id]: undefined }))} />
  }

  return (
    <section className="board-screen">
      <ScreenHeader title={t('Board')} lead={t('Everything in progress, each thing where it is. The cards move by themselves; drag one, or press its button, to take the next step.')} />
      {projects.length > 1 && (
        <div className="task-only" role="group" aria-label={t('Filter by project')}>
          {[null, ...projects].map((p) => (
            <button key={p} type="button" aria-pressed={only === p} onClick={() => keep((was) => ({ ...was, only: p }))}>
              {p ?? t('All')}
            </button>
          ))}
        </div>
      )}
      <p className="bd-said" role="status" aria-label={t('Board')}>
        {said}
      </p>
      {Object.keys(why).filter((id) => !cards.some((c) => c.id === id)).map((id) => <Fragment key={id}>{problem(id)}</Fragment>)}
      <div className="bd-cols">
        {COLUMNS.map((col) => {
          const mine = shown.filter((c) => c.at === col.id)
          return (
            <section
              key={col.id}
              className={held?.steps.some((s) => s.to === col.id) ? 'bd-col can' : 'bd-col'}
              aria-label={col.name}
              onDragOver={(e) => held && e.preventDefault()}
              onDrop={() => held && drop(held, col.id)}
            >
              <h2 title={col.sub}>
                {col.name} <span className="n">{mine.length}</span>
              </h2>
              {col.id === 'todo' && (
                <div className="bd-new">
                  {inbox.result && 'error' in inbox.result && (
                    <>
                      <p>{inbox.result.error === 'failed' ? inbox.result.message : t('Connect Jira to see your open tasks here.')}</p>
                      <button type="button" className="btn p" onClick={inbox.result.error === 'failed' ? () => void inbox.refresh() : (openJiraSettings ?? openSettings)}>
                        {inbox.result.error === 'failed' ? t('Try again') : t('Connect Jira')}
                      </button>
                    </>
                  )}
                  <button type="button" className="btn" onClick={onNewTask}>
                    {t('New task')}
                  </button>
                </div>
              )}
              {mine.map((c) => (
                <article
                  key={c.id}
                  className={c.asks || sure?.id === c.id ? 'bd-card you' : 'bd-card'}
                  draggable={c.steps.length > 0}
                  onDragStart={(e) => {
                    e.dataTransfer.setData('text/plain', c.name)
                    setSaid('')
                    setHeld(c)
                  }}
                  onDragEnd={() => setHeld(null)}
                >
                  <div className="bd-top">
                    <span>{c.project}</span>
                    {c.tag && <span>{c.tag}</span>}
                  </div>
                  {c.open ? (
                    <button type="button" className="bd-name" title={c.name} onClick={c.open}>
                      {c.name}
                    </button>
                  ) : (
                    <span className="bd-name" title={c.name}>
                      {c.name}
                    </span>
                  )}
                  {c.line && <div className="bd-line">{c.line}</div>}
                  {c.asks && <AgentCard workspaceId={c.id} activityAt={latest[c.id]?.at} onShown={(on) => markAsking(c.id, on)} skipMultiSelect />}
                  {c.asks && !asking.has(c.id) && (
                    <button type="button" className="btn p" onClick={c.open}>
                      {t('Answer in Work')}
                    </button>
                  )}
                  {problem(c.id)}
                  {sure?.id === c.id ? (
                    <div className="bd-acts" role="group" aria-label={t('Merge «{title}»?', { title: sure.title })}>
                      <p>{t('Merge «{title}»?', { title: sure.title })}</p>
                      <button ref={no} type="button" className="btn" onClick={() => setSure(null)}>
                        {t('Cancel')}
                      </button>
                      <button type="button" className="btn p" onClick={() => void run(c.id, () => merge(c.id, sure.url))}>
                        {t('Merge')}
                      </button>
                    </div>
                  ) : (
                    c.steps.length > 0 && (
                      <div className="bd-acts">
                        {c.steps.map((s) => (
                          <button key={s.label} title={s.title} type="button" className={s.main ? 'btn p' : 'btn'} disabled={busy !== null} onClick={() => void run(c.id, s.run)}>
                            {s.label}
                          </button>
                        ))}
                      </div>
                    )
                  )}
                </article>
              ))}
            </section>
          )
        })}
      </div>
    </section>
  )
}
