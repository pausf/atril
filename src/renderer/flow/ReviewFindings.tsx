import { useEffect, useState } from 'react'
import type { FlowStage } from '../../preload/api'
import { useT, type T } from '../ui'
import { findingsOf, type Finding, type FindingState } from './findings'

export const CLASS = { fixed: 'ff-fixed', stopped: 'ff-stopped', 'not-ours': 'ff-notours', accepted: 'ff-accepted' } as const

export const findingLabels = (t: T): Record<FindingState, string> => ({ fixed: t('fixed'), stopped: t('stopped'), 'not-ours': t("wasn't ours"), accepted: t('accepted') })

/** W1101–W1102: what the cold work-reviewer found, as review-work settled it in the change document. */
export function ReviewFindings({ workspaceId, flow }: { workspaceId: string; flow: FlowStage | null | undefined }) {
  const t = useT()
  const [items, setItems] = useState<Finding[] | null>(null)

  // `flow` is a fresh object on every watcher event, so a rewrite of the section reads again.
  useEffect(() => {
    let live = true
    void window.atril.flow.docs(workspaceId).then((docs) => {
      const proposal = docs?.files.find((f) => f.name === 'proposal.md')
      if (live) setItems(proposal ? findingsOf(proposal.text) : null)
    })
    return () => {
      live = false
    }
  }, [workspaceId, flow])

  if (!items) return null
  const label = findingLabels(t)
  return (
    <section className="ffindings" aria-label={t('Review findings')}>
      <p className="ff-title">
        {items.length === 0 ? t('The reviewer found nothing') : items.length === 1 ? t('1 reviewer finding') : t('{n} reviewer findings', { n: items.length })}
      </p>
      {items.length > 0 && (
        <ul>
          {items.map((f, i) => (
            <li key={i}>
              <span className={`ff-state ${CLASS[f.state]}`}>{label[f.state]}</span>
              <span className="ff-text" title={f.text}>
                {f.text}
              </span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
