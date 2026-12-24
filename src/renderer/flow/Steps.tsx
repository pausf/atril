import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import type { FlowStage, StageName, WorkspaceView } from '../../preload/api'
import { Icon } from '../components/Icon'
import { useT } from '../ui'
import { DocModal } from './DocModal'
import type { Part } from './highlight'

// F13: a stage opens its document once the flow has reached it.
const DOC_OF: Partial<Record<StageName, Part>> = { spec: 'spec', plan: 'plan' }

/** F29: the six steps on top of the panel, the current one named; Spec and Plan open their documents. */
export function Steps({ ws, flow }: { ws: WorkspaceView; flow: FlowStage | null }) {
  const t = useT()
  const [doc, setDoc] = useState<Part | null>(null)
  useEffect(() => setDoc(null), [ws.id])
  // ponytail: dev-only, ATRIL_SNAPSHOT_VIEW=doc-plan opens the Plan for a photo.
  useEffect(() => {
    void window.atril.snapshotView().then((v) => v === 'doc-plan' && setDoc('plan'))
  }, [ws.id])
  if (!flow?.change) return null

  const steps: { name: Exclude<StageName, 'sin-libretto'>; label: string }[] = [
    { name: 'entrada', label: t('Intake') },
    { name: 'spec', label: t('Spec') },
    { name: 'plan', label: t('Plan') },
    { name: 'construir', label: t('Build') },
    { name: 'terminado', label: t('Review') },
    { name: 'aterrizado', label: t('Land') }
  ]
  const current = steps.findIndex((s) => s.name === flow.stage)
  const c = flow.checklist
  const now = steps[current]
  const counting = now?.name === 'construir' && c !== undefined && c.total > 0
  return (
    <>
      <div className="seg6" role="group" aria-label={t('Libretto steps')} data-tour="stages">
        {steps.map((s, i) => {
          const fill = i < current ? 100 : i > current ? 0 : counting ? (c.closed / c.total) * 100 : 100
          return (
            <div className={`stp ${i < current ? 'd' : i === current ? 'c' : 'p'}`} key={s.name} aria-current={i === current ? 'step' : undefined}>
              <span className="sr-only">{s.label}</span>
              <span className="sr-only"> {i < current ? t('done') : i === current ? t('now') : t('pending')}</span>
              <i className="stp-bar">
                <b style={{ width: `${fill}%` }} />
              </i>
            </div>
          )
        })}
        {now && (
          <div className="stp-line">
            <b>{counting ? `${now.label} ${t('{closed}/{total}', { closed: c.closed, total: c.total })}` : now.label}</b>
            <small>{t('step {n} of {total}', { n: current + 1, total: steps.length })}</small>
            {steps.slice(0, current + 1).map((s) => {
              const part = DOC_OF[s.name]
              return (
                part && (
                  <button key={s.name} type="button" className="dk" title={t('View and edit what Claude wrote')} onClick={() => setDoc(part)}>
                    <Icon name="s-spec" size={12} />
                    {s.label}
                  </button>
                )
              )
            })}
          </div>
        )}
      </div>
      {/* Out of the panel: a window made narrow hides the panel, never an edit under way. */}
      {doc && createPortal(<DocModal workspaceId={ws.id} auto={ws.auto === true} part={doc} onClose={() => setDoc(null)} />, document.body)}
    </>
  )
}
