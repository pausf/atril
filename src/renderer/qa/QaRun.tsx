import { useEffect, useRef, useState, type ReactNode } from 'react'
import type { QaCriterion, QaEntry, QaReport } from '../../preload/api'
import { Large } from '../chat/Shots'
import { ago } from '../flow/ActivityFeed'
import { useLocale, useT } from '../ui'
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

/** The run each work's agent was already asked to fix, by the run's time: it outlives the screen. */
const sentFor = new Map<string, number>()

const MARK = { pass: '✓', fail: '✕', untested: '–' } as const

function Row({ it: { c, entry, status }, shots, onOpen }: { it: Tested; shots: Map<string, string>; onOpen: () => void }) {
  const t = useT()
  const locale = useLocale()
  const [large, setLarge] = useState<number | null>(null)
  const steps = entry?.steps ?? []
  const took = steps.length > 0 && steps.every((s) => s.ms !== undefined) ? steps.reduce((a, s) => a + s.ms!, 0) : null
  const srcs = steps.flatMap((s) => (s.shot && shots.has(s.shot) ? [shots.get(s.shot)!] : []))
  const said = { pass: t('Passing'), fail: t('Failing'), untested: t('Untested') }[status]
  const note = entry?.note || (status === 'untested' ? t('QA has not got to test it') : '')
  return (
    <details className="qrun-row" open={status === 'fail'} onToggle={(e) => e.currentTarget.open && onOpen()}>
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
        {large !== null && srcs[large] !== undefined && <Large srcs={srcs} at={large} onMove={setLarge} onClose={() => setLarge(null)} />}
      </div>
    </details>
  )
}

/** W1510: what QA tested of one work and how it went; the same in the conversation and in the list. */
export function QaRun({ id, report, only, onWork, pending, setPending, children }: { id: string; report: QaReport; /** That work's own QA, where a launch that fails has its fix. */ onWork: (id: string) => void; /** W1512: the rows shown; all when absent. */ only?: Status | undefined; children?: ReactNode } & Pending) {
  const t = useT()
  const [shots, setShots] = useState(new Map<string, string>())
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [, setSent] = useState(0)
  const all = testedOf(report)
  const failing = all.filter((x) => x.status === 'fail')
  const hasShots = (x: Tested): boolean => x.entry?.steps.some((s) => s.shot) === true
  const [wanted, setWanted] = useState(false)
  const want = wanted || failing.some(hasShots)
  const mounted = useRef(true)
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  useEffect(() => {
    if (!want) return
    void window.atril.qa.status(id).then((s) => mounted.current && setShots(new Map(s?.shots.map((x) => [x.name, x.src]))), () => undefined)
  }, [want, id, report.at])

  const testing = isWaiting(pending, id)
  const act = async (send: () => Promise<object>, done: () => void): Promise<void> => {
    if (busy) return
    setBusy(true)
    setError(null)
    const r = await send().catch((e: unknown) => ({ error: String(e) }))
    if (!('error' in r)) done()
    else if (mounted.current) setError(String(r.error))
    if (mounted.current) setBusy(false)
  }
  const fix = (): Promise<void> => {
    const body = failing.map(({ c, entry }) => [`${c.id}: ${c.text}`, entry!.note, ...entry!.steps.map((s, i) => `${i + 1}. ${s.text}`)].filter(Boolean).join('\n')).join('\n\n')
    const title = t('QA found this failing. Fix it:')
    return act(
      () => window.atril.qa.bug(id, { to: 'agent', title, body }),
      () => {
        sentFor.set(id, report.at)
        setSent((n) => n + 1)
      }
    )
  }
  const retest = (): Promise<void> => {
    const since = Date.now()
    return act(
      () => window.atril.qa.retest(id, null),
      () => setPending((p) => ({ ...p, ...Object.fromEntries(report.criteria.map((c) => [`${id}:${c.id}`, { since, live: false }])) }))
    )
  }
  return (
    <div className="qrun">
      <div className="qrun-h">
        <b>{testing ? t('Testing…') : t('{p} of {n} pass', { p: all.filter((x) => x.status === 'pass').length, n: all.length })}</b>
        <span>{ago(t, report.at / 1000, Date.now())}</span>
      </div>
      <div className="qrun-bar" aria-hidden="true">
        {all.map((x) => (
          <i key={x.c.id} className={x.status} />
        ))}
      </div>
      {all.filter((x) => !only || x.status === only).map((x) => (
        <Row key={x.c.id} it={x} shots={shots} onOpen={() => hasShots(x) && setWanted(true)} />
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
        {failing.length > 0 &&
          (sentFor.get(id) === report.at ? (
            <span role="status">{t('Sent to the agent')}</span>
          ) : (
            <button type="button" className="btn p" disabled={busy} onClick={() => void fix()}>
              {t('Have it fixed')}
            </button>
          ))}
        <button type="button" className="btn" disabled={busy || testing} onClick={() => void retest()}>
          {testing ? t('Testing…') : t('Test again')}
        </button>
        {children}
      </div>
    </div>
  )
}
