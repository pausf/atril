import { QaRun } from '../qa/QaRun'
import { useReports } from '../qa/useReports'
import { useT } from '../ui'
import type { PanelTests } from './FlowPanel'

/** W1890: what QA tested of this work, beside its conversation. */
export function TestsTab({ id, on, onWork, ...waits }: PanelTests & { id: string; on: boolean }) {
  const t = useT()
  const report = useReports([id], waits, on)[id]
  if (report === undefined) return null
  const go = (
    <button type="button" className="btn" onClick={() => onWork(id)}>
      {t('See its QA')}
    </button>
  )
  if (report?.criteria.length) return <QaRun id={id} report={report} onWork={onWork} {...waits}>{go}</QaRun>
  return (
    <div className="empty">
      <p>{t('This work has no criteria to test')}</p>
      {go}
    </div>
  )
}
