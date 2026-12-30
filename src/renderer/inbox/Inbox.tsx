import { useCallback, useContext, useEffect, useRef, useState } from 'react'
import type { InboxResult, JiraIssue, StateProblem } from '../../preload/api'
import { NavigationContext } from '../settings/navigation'
import { Blank } from '../components/Blank'
import { FoldSection } from '../components/Fold'
import { Icon } from '../components/Icon'
import { ScreenHeader } from '../components/ScreenHeader'
import { type Failed, Problem, fixLabel, rejection } from '../components/Problem'
import { useT, useUi } from '../ui'
import { SplitDialog } from './SplitDialog'
import { originOf, TaskRow, type TaskProps } from './TaskRow'

const REFRESH_MS = 5 * 60_000

export interface InboxState {
  result: InboxResult | null
  issues: JiraIssue[]
  loading: boolean
  refresh: () => Promise<void>
  /** I42: the same list with its projects changed. */
  show: (list: InboxResult) => void
}

// One reader for the whole app: the sidebar summary and the Tasks screen share it.
export function useInbox(): InboxState {
  const [result, setResult] = useState<InboxResult | null>(null)
  const [loading, setLoading] = useState(false)
  const inFlight = useRef(false)
  const translate = useT()
  // Read through a ref so a language change does not restart the five-minute timer.
  const tr = useRef(translate)
  tr.current = translate

  const refresh = useCallback(async () => {
    if (inFlight.current) return
    inFlight.current = true
    setLoading(true)
    try {
      setResult(await window.atril.jira.inbox())
    } catch (err) {
      // The bridge itself failed, not Jira: its message stays out, its name goes to the detail.
      const t = tr.current
      setResult({ error: 'failed', message: t("I can't reach {service}: are you online?", { service: 'Jira' }), detail: err instanceof Error ? err.name : 'Error', fix: 'retry' })
    } finally {
      inFlight.current = false
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    void refresh()
    const timer = setInterval(() => void refresh(), REFRESH_MS)
    return () => clearInterval(timer)
  }, [refresh])

  return { result, issues: result && 'issues' in result ? result.issues : [], loading, refresh, show: setResult }
}

interface InboxProps extends TaskProps {
  inbox: InboxState
  /** Why a one-click Start did not finish. */
  /** A plain refusal from main, or a rejected start (W655) with its retry. */
  startError?: string | Failed | null
  /** «Nueva tarea»: works with or without Jira (I26). */
  onNewTask: () => void
  /** «Open another project…»: what follows gets the id of the one opened. */
  onOpenProject: (then: (repoId: string) => void) => void
  /** W1585: the task to have in sight and focused. */
  lit?: { key: string }
}

/** The filter of the tasks with no project. */
const NONE = ''

type Told = { text: string } | { problem: { error: string; detail?: string } | StateProblem; again?: () => void }

export function Inbox({ inbox, startError, onNewTask, onOpenProject, lit, ...row }: InboxProps) {
  const { result, issues, loading, refresh } = inbox
  const t = useT()
  const [splitting, setSplitting] = useState<JiraIssue | null>(null)
  const [told, setTold] = useState<Told | null>(null)
  const [only, setOnly] = useState<string | null>(null)

  // I45: the last one left it, or was given a project: the filter is over, not waiting for the next.
  if (only !== null && issues.length > 0 && !issues.some((i) => (i.repoId ?? NONE) === only)) setOnly(null)

  const place = async (i: JiraIssue, repo: string): Promise<void> => {
    setTold(null)
    try {
      const r = await window.atril.jira.place(i, repo)
      if ('error' in r) return setTold({ problem: r })
      inbox.show(r.list)
      const placed = new Set(issues.filter((x) => x.repoId).map((x) => x.key))
      const n = 'issues' in r.list ? r.list.issues.filter((x) => x.repoId && x.key !== i.key && !placed.has(x.key)).length : 0
      setTold({
        text: i.repoId
          ? t('Only {key} moves to {repo}.', { key: i.key, repo })
          : [t('The tasks of {origin} will go to {repo}.', { origin: originOf(i), repo }), ...(n ? [t('I have placed {n} more too.', { n })] : [])].join(' ')
      })
    } catch (e) {
      setTold({ problem: { error: t("Atril couldn't keep the project of {key}.", { key: i.key }), detail: rejection(e) }, again: () => void place(i, repo) })
    }
  }
  const { setFolded } = useUi()
  const sought = useRef(lit)
  // Each render: the row may still be loading, or in a group the person folded.
  useEffect(() => {
    const row = sought.current && document.querySelector<HTMLElement>(`[data-task="${CSS.escape(sought.current.key)}"]`)
    if (!row) return
    if (row.closest('[hidden]')) return setFolded(row.closest<HTMLElement>('[data-section]')!.dataset.section!, false)
    sought.current = undefined
    void row.scrollIntoView({ block: 'center' })
    row.focus()
  })
  // A board picked in Settings must show up the next time Tasks opens, not five minutes later.
  useEffect(() => void refresh(), [refresh])
  // With no token there is nothing to count or refresh; «New task» still works (I26).
  const connected = !(result && 'error' in result && result.error === 'unconfigured')
  return (
    <section className="tasks-screen" data-tour="tasks">
      <ScreenHeader title={t('Tasks')} count={connected ? issues.length : undefined} lead={t('Your open Jira tasks across all projects.')}>
        {connected && (
          <button className="refresh" onClick={() => void refresh()} disabled={loading}>
            {loading ? t('Updating…') : t('Refresh')}
          </button>
        )}
        <button className="refresh" onClick={onNewTask} data-tour="new-task">
          {t('New task')}
        </button>
      </ScreenHeader>
      {typeof startError === 'string' && startError && (
        <p className="notice" role="alert">
          {startError}
        </p>
      )}
      {startError && typeof startError === 'object' && <Problem what={startError.what} cant={t("I haven't created the work.")} fix={t('Try again')} onFix={startError.retry} detail={startError.detail} />}
      {told && 'text' in told && (
        <p className="notice task-told" role="status">
          {told.text}
        </p>
      )}
      {told && 'problem' in told && (
        <Problem
          what={told.problem.error}
          detail={told.problem.detail ?? ''}
          fix={'fix' in told.problem ? fixLabel(t, told.problem.fix) : told.again && t('Try again')}
          onFix={() => ('file' in told.problem ? void window.atril.revealState(told.problem.file) : told.again?.())}
          onClose={() => setTold(null)}
        />
      )}
      <Body
        {...row}
        result={result}
        issues={issues}
        only={only}
        setOnly={setOnly}
        onSplit={setSplitting}
        onPlace={(i, repo) => void place(i, repo)}
        onOther={(i) => onOpenProject((repo) => void place(i, repo))}
        onRetry={() => void refresh()}
      />
      {splitting && (
        <SplitDialog
          issue={splitting}
          onClose={() => setSplitting(null)}
          onStart={() => {
            setSplitting(null)
            row.onStart(splitting, true)
          }}
          onCreated={() => void refresh()}
        />
      )}
    </section>
  )
}

export function JiraSummary({ inbox, onOpen }: { inbox: InboxState; onOpen: () => void }) {
  const t = useT()
  const groups = inbox.result && 'groups' in inbox.result ? inbox.result.groups : []
  const board = groups.some((g) => g.id.startsWith('col-'))
  const count = (g: JiraIssue['group']): number => inbox.issues.filter((i) => i.group === g).length
  // With a board, its first column is "por empezar" and the other columns "en curso"; «Fuera del tablero» is neither.
  const inColumns = (first: boolean): number =>
    groups.filter((g) => g.id.startsWith('col-') && (g.id === 'col-0') === first).reduce((n, g) => n + g.keys.length, 0)
  const label = !inbox.result
    ? t('Jira: loading…')
    : 'error' in inbox.result
      ? t('Jira: not connected')
      : board
        ? t('Jira: {doing} in progress · {todo} to start', { doing: inColumns(false), todo: inColumns(true) })
        : t('Jira: {doing} in progress · {todo} to start', { doing: count('doing'), todo: count('todo') })
  return (
    <button className="jira-summary" onClick={onOpen}>
      <Icon name="ticket" size={18} />
      <span className="grow">{label}</span> <span aria-hidden>→</span>
    </button>
  )
}

type RowProps = Omit<Parameters<typeof TaskRow>[0], 'i' | 'section'>

function Body({ result, issues, only, setOnly, onRetry, ...row }: { result: InboxResult | null; issues: JiraIssue[]; only: string | null; setOnly: (repoId: string | null) => void; onRetry: () => void } & RowProps) {
  const { openSettings, openJiraSettings } = useContext(NavigationContext)
  const t = useT()
  if (!result) return <div className="empty">{t('Loading your Jira tasks…')}</div>
  if ('error' in result) {
    if (result.error === 'failed')
      return (
        <Problem
          what={result.message}
          cant={t("I can't show you your tasks.")}
          fix={fixLabel(t, result.fix)}
          onFix={result.fix === 'settings' ? openSettings : onRetry}
          detail={result.detail}
        />
      )
    return (
      <Blank
        icon="tasks"
        title={t('Your Jira tasks, one press from starting')}
        example={[
          { title: t('Show the delivery date in the cart'), sub: 'WEB-12 · shop-web' },
          { title: t('Save the address for next time'), sub: 'WEB-15 · shop-web' },
          { title: t('Fix the discount that rounds wrong'), sub: 'WEB-18 · shop-web' }
        ]}
      >
        <p>{t('Each one starts with its own branch and Libretto. “New task” works without Jira too.')}</p>
        <button type="button" className="btn p" onClick={openJiraSettings ?? openSettings}>
          {t('Connect Jira')}
        </button>
      </Blank>
    )
  }
  if (issues.length === 0)
    return (
      <Blank icon="tasks" title={t('You have no open tasks')}>
        <p>{t('Those assigned to you in Jira will be here.')}</p>
      </Blank>
    )
  const goes = [...new Set(issues.map((i) => i.repoId ?? NONE))].sort()
  const byKey = new Map(issues.filter((i) => only === null || (i.repoId ?? NONE) === only).map((i) => [i.key, i]))
  const none = issues.filter((i) => !i.repoId).length
  return (
    <>
      {result.notice && (
        <p className="notice" role="status">
          {result.notice.text}
          {result.notice.detail && (
            <details>
              <summary>{t('Show detail')}</summary>
              <code>{result.notice.detail}</code>
            </details>
          )}
          {result.notice.settings && (
            <>
              {' '}
              <button className="linklike" onClick={openSettings}>
                {t('Open Settings')}
              </button>
            </>
          )}
        </p>
      )}
      {goes.length > 1 && (
        <div className="task-only" role="group" aria-label={t('Filter by project')}>
          {[null, ...goes.filter((g) => g !== NONE), ...(none ? [NONE] : [])].map((g) => (
            <button key={g} type="button" aria-pressed={only === g} onClick={() => setOnly(g)}>
              {g === null ? t('All@@tasks') : g === NONE ? t('No project {n}', { n: none }) : g}
            </button>
          ))}
        </div>
      )}
      {result.groups
        .map((g) => ({ g, rows: g.keys.map((k) => byKey.get(k)).filter((i): i is JiraIssue => !!i) }))
        .filter(({ rows }) => only === null || rows.length > 0)
        .map(({ g, rows }) => (
          <FoldSection key={g.id} id={`tasks-${g.id}`} title={g.title} count={rows.length} defaultFolded={g.folded} className="tgroup">
            {rows.map((i) => (
              <TaskRow key={i.key} i={i} section={g} {...row} />
            ))}
          </FoldSection>
        ))}
    </>
  )
}
