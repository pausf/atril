import { useState } from 'react'
import type { QaReport, WorkspaceView } from '../../preload/api'
import { nameOf } from '../projects'
import { useT } from '../ui'
import { QaRun, testedOf, type Status } from './QaRun'
import { useReports, type Pending } from './useReports'

type Filter = { status: Status } | { repo: string } | null
const STATUSES = ['fail', 'untested', 'pass'] as const

/** W1511: what QA found in every task, what fails first. */
export function QaAll({ works, onChat, onWork, ...pending }: { works: WorkspaceView[]; onChat: (id: string) => void; onWork: (id: string) => void } & Pending) {
  const t = useT()
  const [filter, setFilter] = useState<Filter>(null)
  const reports = useReports(works.map((w) => w.id), pending)
  const read = works.flatMap((w) => (reports[w.id] ? [{ w, r: reports[w.id]!, rows: testedOf(reports[w.id]!) }] : []))
  // W1511: a run is a report that says something of a criterion.
  const runs = read.filter((x) => x.r.entries.length > 0)
  const never = read.filter((x) => x.r.entries.length === 0 && x.rows.length > 0)
  const fails = (x: { rows: { status: Status }[] }): number => (x.rows.some((y) => y.status === 'fail') ? 1 : 0)
  runs.sort((a, b) => fails(b) - fails(a) || b.r.at - a.r.at)
  const count = (s: Status): number => runs.flatMap((x) => x.rows).filter((x) => x.status === s).length
  const total = runs.reduce((n, x) => n + x.rows.length, 0)
  const status = filter && 'status' in filter ? filter.status : undefined
  const shown = runs.filter((x) => (status ? x.rows.some((y) => y.status === status) : !filter || !('repo' in filter) || x.w.repoId === filter.repo))
  const repos = [...new Set(runs.map((x) => x.w.repoId))]
  if (works.some((w) => !(w.id in reports))) return null
  if (runs.length === 0 && never.length === 0) return <div className="empty">{t('Nothing tested yet')}</div>
  const chip = (label: string, to: Filter, on: boolean) => (
    <button key={label} type="button" className="chip" aria-pressed={on} onClick={() => setFilter(to)}>
      {label}
    </button>
  )
  const names: Record<Status, string> = { fail: t('Failing@@filter'), untested: t('Untested'), pass: t('Passing@@filter') }
  return (
    <div className="qrun-all">
      {runs.length > 0 && (
        <>
          <p className="qrun-sum">{[t('{p} of {n} pass', { p: count('pass'), n: total }), runs.length === 1 ? t('1 task') : t('{n} tasks', { n: runs.length })].join(' · ')}</p>
          <div className="qrun-chips" role="group" aria-label={t('Filter the tests')}>
            {chip(`${t('All@@tests')} ${total}`, null, filter === null)}
            {STATUSES.map((s) => chip(`${names[s]} ${count(s)}`, { status: s }, status === s))}
            {repos.length > 1 && repos.map((repo) => chip(repo, { repo }, filter !== null && 'repo' in filter && filter.repo === repo))}
          </div>
        </>
      )}
      {runs.length > 0 && shown.length === 0 && <div className="empty">{t('No tests like that')}</div>}
      {shown.map(({ w, r }) => (
        <section key={w.id} aria-label={nameOf(w)}>
          <header>
            <h2>{nameOf(w)}</h2>
            <span>{w.repoId}</span>
          </header>
          <QaRun key={status ?? ''} id={w.id} report={r} only={status} onWork={onWork} {...pending}>
            <span className="qa-sp" />
            <button type="button" className="btn" onClick={() => onChat(w.id)}>
              {t('Open the chat')}
            </button>
            <button type="button" className="btn" onClick={() => onWork(w.id)}>
              {t('See its QA')}
            </button>
          </QaRun>
        </section>
      ))}
      {never.length > 0 && filter === null && <Never list={never} onWork={onWork} />}
    </div>
  )
}

function Never({ list, onWork }: { list: { w: WorkspaceView; r: QaReport }[]; onWork: (id: string) => void }) {
  const t = useT()
  return (
    <section aria-label={t('Never tested')}>
      <header>
        <h2>{t('Never tested')}</h2>
      </header>
      <ul className="qrun-never">
        {list.map(({ w }) => (
          <li key={w.id}>
            <span>{nameOf(w)}</span>
            <small>{w.repoId}</small>
            <button type="button" className="btn" aria-label={`${t('See its QA')}: ${nameOf(w)}`} onClick={() => onWork(w.id)}>
              {t('See its QA')}
            </button>
          </li>
        ))}
      </ul>
    </section>
  )
}
