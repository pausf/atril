import { useState } from 'react'
import type { QaReport, WorkspaceView } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useTrees } from '../components/Trees'
import { ago } from '../flow/ActivityFeed'
import { fullName, nameOf } from '../projects'
import { placeIcon, placeLabel, placesOf } from '../qa/kinds'
import { testedOf, type Status } from '../qa/QaRun'
import { isWaiting, type Pending } from '../qa/useReports'
import { useT } from '../ui'
import { WorkTrees } from './WorkTrees'

type Reports = Record<string, QaReport | null>

/** One that fails, fails; one passes when all it promises does. */
export function wentOf(r: QaReport | null | undefined): Status {
  const rows = r ? testedOf(r) : []
  if (rows.some((x) => x.status === 'fail')) return 'fail'
  return rows.length > 0 && rows.every((x) => x.status === 'pass') ? 'pass' : 'untested'
}

const ORDER: readonly Status[] = ['fail', 'untested', 'pass']
export const byFailing = (works: WorkspaceView[], reports: Reports): WorkspaceView[] => works.toSorted((a, b) => ORDER.indexOf(wentOf(reports[a.id])) - ORDER.indexOf(wentOf(reports[b.id])))

/** W1883: the works with how their QA went, in the place and the shape they have in Work. */
export function QaWorks({ works, reports, pending, selected, onOpen }: { works: WorkspaceView[]; reports: Reports; pending: Pending['pending']; selected: string | null; onOpen: (id: string) => void }) {
  const t = useT()
  const [only, setOnly] = useState<Status | null>(null)
  const [of, setOf] = useState<string | null>(null)
  const [trees, look] = useTrees(String(works.map((w) => w.id)))
  const now = Date.now()
  const names: Record<Status, string> = { fail: t('Failing@@filter'), untested: t('Untested'), pass: t('Passing@@filter') }
  const chip = (label: string, to: Status | null, n: number) => (
    <button key={label} type="button" className="chip" aria-pressed={only === to} onClick={() => setOnly(to)}>
      {label} {n}
    </button>
  )
  const repos = [...new Set(works.map((w) => w.repoId))]
  // Its last work can leave with the filter on.
  const repo = of !== null && repos.includes(of) ? of : null
  const mine = works.filter((w) => !repo || w.repoId === repo)
  const shown = byFailing(mine, reports).filter((w) => !only || wentOf(reports[w.id]) === only)
  return (
    <div className="works">
      <div className="qrun-chips" role="group" aria-label={t('Filter the tests')}>
        {chip(t('All@@tests'), null, mine.length)}
        {ORDER.map((s) => chip(names[s], s, mine.filter((w) => wentOf(reports[w.id]) === s).length))}
        {repos.length > 1 && (
          <select aria-label={t('Project')} value={repo ?? ''} onChange={(e) => setOf(e.target.value || null)}>
            <option value="">{t('All the projects')}</option>
            {repos.map((r) => (
              <option key={r}>{r}</option>
            ))}
          </select>
        )}
      </div>
      {shown.length === 0 && <p className="empty">{t('No tests like that')}</p>}
      <ul aria-label={t('Works')}>
        {shown.map((w) => {
          const on = w.id === selected
          const r = reports[w.id]
          const rows = r ? testedOf(r) : []
          const went = wentOf(r)
          const testing = isWaiting(pending, w.id)
          const passing = rows.filter((x) => x.status === 'pass').length
          const failing = rows.filter((x) => x.status === 'fail')
          return (
            <li key={w.id} className={`wk qa-${testing ? 'run' : went}${on ? ' on' : ''}`} data-work={w.id}>
              <div className="wk-main">
                <button type="button" className="wk-open" aria-current={on || undefined} title={fullName(w)} onClick={() => onOpen(w.id)}>
                  {nameOf(w)}
                </button>
                <p className="wk-branch">
                  <span className="wk-of">{w.repoId}</span>
                  <Icon name="worktree" size={13} />
                  <span>{w.branch}</span>
                </p>
                {r?.target && (
                  <p className="wk-on">
                    {placesOf(r.target).map((x) => (
                      <span key={x}>
                        <Icon name={placeIcon(x)} size={13} />
                        {placeLabel(t, x)}
                      </span>
                    ))}
                  </p>
                )}
                {failing[0] && <p className="wk-says">{failing[0].c.text}</p>}
                {rows.length > 0 && (
                  <div className="qrun-bar" aria-hidden="true">
                    {rows.map((x) => (
                      <i key={x.c.id} className={x.status} />
                    ))}
                  </div>
                )}
                <p className="wk-foot">
                  <b>{testing ? t('Testing…') : went === 'fail' ? t('{n} of {total} fail', { n: failing.length, total: rows.length }) : went === 'pass' ? t('Passing') : passing > 0 ? t('{p} of {n} pass', { p: passing, n: rows.length }) : t('Untested')}</b>
                  {r && r.at > 0 && <time>{ago(t, r.at / 1000, now)}</time>}
                </p>
              </div>
              <WorkTrees of={w.id} trees={trees[w.id]} now={now} onGone={look} />
            </li>
          )
        })}
      </ul>
    </div>
  )
}
