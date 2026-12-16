import { useEffect, useState } from 'react'
import type { AwaySummary, WorkspaceView } from '../../preload/api'
import { stateOf, useAgentStates } from '../agents'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { StateLabel } from './StateLabel'

const SUBJECTS = 5

/** W893: what happened in this work while it was not the selected one. */
export function AwayCard({ ws, summary, onDone }: { ws: WorkspaceView; summary: AwaySummary; onDone: () => void }) {
  const t = useT()
  const states = useAgentStates()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const i = setInterval(() => setNow(Date.now()), 60_000)
    return () => clearInterval(i)
  }, [])
  const { boxes, commits, asked, answered } = summary
  const more = commits.length - SUBJECTS
  return (
    <section className="away" aria-label={t('While you were away')}>
      <div className="away-head">
        <b>{t('While you were away')}</b>
        <span className="m">{t('since {ago}', { ago: ago(t, summary.since / 1000, now) })}</span>
        <span className="sp" />
        <button type="button" className="btn" onClick={onDone}>
          {t('Understood')}
        </button>
      </div>
      {boxes.length > 0 && (
        <div className="away-row">
          <span>{boxes.length === 1 ? t('1 box closed') : t('{n} boxes closed', { n: boxes.length })}</span>
          <ul className="away-boxes">
            {boxes.map((b, i) => (
              <li key={i} title={b}>
                {b}
              </li>
            ))}
          </ul>
        </div>
      )}
      {commits.length > 0 && (
        <div className="away-row">
          <span>{commits.length === 1 ? t('1 commit') : t('{n} commits', { n: commits.length })}</span>
          <ul className="away-commits">
            {commits.slice(0, SUBJECTS).map((c) => (
              <li key={c.sha} title={c.subject}>
                {c.subject}
              </li>
            ))}
            {more > 0 && <li className="m">{t('and {n} more', { n: more })}</li>}
          </ul>
        </div>
      )}
      {asked > 0 && (
        <div className="away-row">
          {asked === 1 ? t('1 question') : t('{n} questions', { n: asked })}
          {', '}
          {answered === 0 ? t('none answered') : answered === 1 ? t('1 answered') : t('{n} answered', { n: answered })}
        </div>
      )}
      <div className="away-row away-now">
        {t('Now:')} <StateLabel state={stateOf(states, ws)} merged={ws.merged} />
      </div>
    </section>
  )
}
