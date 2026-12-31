import { useEffect, useState, useSyncExternalStore, type ReactNode } from 'react'
import type { QaCriterion, QaEntry, QaProblem, QaReport } from '../../preload/api'
import { Large } from '../chat/Shots'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT } from '../ui'
import { Compare } from './Compare'
import { isWaiting, type Pending } from './useReports'

export type Status = QaEntry['status']
export interface Tested {
  c: QaCriterion
  entry: QaEntry | undefined
  status: Status
}

/** The criteria of a report with how each went; one QA said nothing of is untested. */
export const testedOf = (r: QaReport): Tested[] =>
  r.criteria.map((c) => {
    const entry = r.entries.find((e) => e.id === c.id)
    return { c, entry, status: entry?.status ?? 'untested' }
  })

/** Per work, for every card of it on any screen: what is being sent, what failed, and the run its agent was asked to fix. */
interface Asked {
  busy?: boolean
  error?: string | null
  sentFor?: number
}
const asked = new Map<string, Asked>()
const NOTHING: Asked = {}
const cards = new Set<() => void>()
const onAsked = (cb: () => void): (() => void) => {
  cards.add(cb)
  return () => void cards.delete(cb)
}
const setAsked = (id: string, a: Asked): void => {
  asked.set(id, { ...asked.get(id), ...a })
  cards.forEach((cb) => cb())
}

const MARK = { pass: '✓', fail: '✕', untested: '–' } as const

interface RowProps {
  id: string
  at: number
  it: Tested
  shots: Map<string, string>
  onOpen: () => void
  /** W1639: this one is being tried again, and none can be asked for now. */
  waiting: boolean
  held: boolean
  onRepeat: () => void
  more: ReactNode
}

function Row({ id, at, it: { c, entry, status }, shots, onOpen, waiting, held, onRepeat, more }: RowProps) {
  const t = useT()
  const locale = useLocale()
  const [large, setLarge] = useState<number | null>(null)
  const [seen, setSeen] = useState(false)
  const [repeated, setRepeated] = useState(false)
  const steps = entry?.steps ?? []
  const took = steps.length > 0 && steps.every((s) => s.ms !== undefined) ? steps.reduce((a, s) => a + s.ms!, 0) : null
  const srcs = steps.flatMap((s) => (s.shot && shots.has(s.shot) ? [shots.get(s.shot)!] : []))
  const said = { pass: t('Passing'), fail: t('Failing'), untested: t('Untested') }[status]
  const note = entry?.note || (status === 'untested' ? t('QA has not got to test it') : '')
  return (
    <details className="qrun-row" open={status === 'fail' || seen} onToggle={(e) => {
      setSeen(e.currentTarget.open)
      if (e.currentTarget.open) onOpen()
    }}>
      <summary>
        <span className={`qrun-m ${status}`} role="img" aria-label={said}>
          {MARK[status]}
        </span>
        <span>{c.text}</span>
        <small>{status === 'untested' ? said : took !== null ? t('{n} s', { n: (took / 1000).toLocaleString(locale, { maximumFractionDigits: 0 }) }) : ''}</small>
      </summary>
      <div className="qrun-in">
        {steps.length > 0 && (
          <ol>
            {steps.map((s, i) => (
              <li key={i}>{s.text}</li>
            ))}
          </ol>
        )}
        {note && <p className={status}>{note}</p>}
        {seen && <Compare id={id} criterion={c.id} at={at} />}
        {srcs.length > 0 && (
          <div className="shots">
            {srcs.map((src, i) => {
              const name = t('Capture {n} of {total}', { n: i + 1, total: srcs.length })
              return (
                <button key={i} type="button" className="shot" aria-label={name} title={name} onClick={() => setLarge(i)}>
                  <img src={src} alt="" />
                </button>
              )
            })}
          </div>
        )}
        {/* One that was asked again keeps its button when it passes: the focus is on it. */}
        {(status !== 'pass' || repeated || more) && (
          <button type="button" className="btn" aria-disabled={held} onClick={() => {
            if (held) return
            setRepeated(true)
            onRepeat()
          }}>
            {waiting ? t('Testing…') : t('Test this one again')}
          </button>
        )}
        {more}
        {large !== null && srcs[large] !== undefined && <Large srcs={srcs} at={large} onMove={setLarge} onClose={() => setLarge(null)} />}
      </div>
    </details>
  )
}

/** W1510: what QA tested of one work and how it went; the same in the conversation and in the list. */
export function QaRun({ id, report, only, onWork, onProblem, pending, setPending, more, children }: { id: string; report: QaReport; /** That work's own QA, where a launch that fails has its fix. */ onWork: (id: string) => void; /** Told of what keeps a launch from starting, instead of that. */ onProblem?: (p: QaProblem) => void; /** W1512: the rows shown; all when absent. */ only?: Status | undefined; /** W1885: more buttons of a criterion; with them, one that passes is tried again too. */ more?: (it: Tested) => ReactNode; children?: ReactNode } & Pending) {
  const t = useT()
  const [shots, setShots] = useState(new Map<string, string>())
  const { busy = false, error, sentFor } = useSyncExternalStore(onAsked, () => asked.get(id) ?? NOTHING)
  const all = testedOf(report)
  const failing = all.filter((x) => x.status === 'fail')
  const rows = all.filter((x) => !only || x.status === only)
  const hasShots = (x: Tested): boolean => x.entry?.steps.some((s) => s.shot) === true
  const [wanted, setWanted] = useState(false)
  // A row that starts open, a failing one, also says that it opened.
  useEffect(() => {
    if (!wanted) return
    let live = true
    void window.atril.qa.status(id).then((s) => live && setShots(new Map(s?.shots.map((x) => [x.name, x.src]))), () => undefined)
    return () => {
      live = false
    }
  }, [wanted, id, report.at])

  const testing = isWaiting(pending, id)
  const fixing = sentFor === report.at
  const act = async (send: () => Promise<object>, done: () => void): Promise<void> => {
    if (asked.get(id)?.busy) return
    setAsked(id, { busy: true, error: null })
    const r = await send().catch((e: unknown) => ({ error: String(e) }))
    if (!('error' in r)) done()
    const problem = onProblem && 'problem' in r ? (r.problem as QaProblem) : null
    if (problem) onProblem!(problem)
    setAsked(id, { busy: false, error: 'error' in r && !problem ? String(r.error) : null })
  }
  const fix = (): Promise<void> => {
    const body = failing.map(({ c, entry }) => [`${c.id}: ${c.text}`, entry!.note, ...entry!.steps.map((s, i) => `${i + 1}. ${s.text}`)].filter(Boolean).join('\n')).join('\n\n')
    const title = t('QA found this failing. Fix it:')
    return act(
      () => window.atril.qa.bug(id, { to: 'agent', title, body }),
      () => setAsked(id, { sentFor: report.at })
    )
  }
  const retest = (only: string | null): Promise<void> => {
    const since = Date.now()
    return act(
      () => window.atril.qa.retest(id, only),
      () => setPending((p) => ({ ...p, ...Object.fromEntries(report.criteria.filter((c) => only === null || c.id === only).map((c) => [`${id}:${c.id}`, { since, live: false }])) }))
    )
  }
  return (
    <div className="qrun">
      <div className="qrun-h">
        <b>{testing ? t('Testing…') : t('{p} of {n} pass', { p: all.filter((x) => x.status === 'pass').length, n: all.length })}</b>
        {report.at > 0 && <span>{ago(t, report.at / 1000, Date.now())}</span>}
      </div>
      <div className="qrun-bar" aria-hidden="true">
        {all.map((x) => (
          <i key={x.c.id} className={x.status} />
        ))}
      </div>
      {rows.map((x) => (
        <Row key={x.c.id} id={id} at={report.at} it={x} shots={shots} onOpen={() => hasShots(x) && setWanted(true)} waiting={`${id}:${x.c.id}` in pending} held={busy || testing} onRepeat={() => void retest(x.c.id)} more={more?.(x)} />
      ))}
      {error && (
        <p className="qrun-err" role="alert">
          <span>{error}</span>
          <button type="button" className="btn" onClick={() => onWork(id)}>
            {t('See its QA')}
          </button>
        </p>
      )}
      <div className="qrun-f">
        <span className="sr-only" role="status">
          {fixing ? t('Sent to the agent') : ''}
        </span>
        {/* Never `disabled`: that would drop the focus of who just pressed it. */}
        {failing.length > 0 && (
          <button type="button" className={fixing ? 'btn' : 'btn p'} aria-disabled={busy || fixing} onClick={() => fixing || void fix()}>
            {fixing ? t('Sent to the agent') : t('Have it fixed')}
          </button>
        )}
        <button type="button" className="btn" aria-disabled={busy || testing} onClick={() => testing || void retest(null)}>
          {testing ? t('Testing…') : t('Test again')}
        </button>
        {children}
      </div>
    </div>
  )
}
