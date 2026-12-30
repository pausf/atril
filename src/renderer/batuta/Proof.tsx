import { proven } from '../components/ReviewCard'
import { findingsOf } from '../flow/findings'
import { useT } from '../ui'
import { useRead } from './PlanCard'

/** W1826: a finished work, with what proves it; `waiting` while it also asks something. */
export function Proof({ id, when, waiting, onOpen }: { id: string; when: string | null; waiting: boolean; onOpen: () => void }) {
  const t = useT()
  const review = useRead(when, async () => {
    const [r, saved] = await Promise.all([window.atril.flow.review(id), window.atril.ui.get()])
    return r && r.head !== saved.reviewed?.[id] ? r : null
  })
  if (!review) return null
  const { points } = review
  const unfinished = points.filter((p) => !p.closed).length
  // As the card to review has it: a question halfway through the build is not finished work.
  if (waiting && unfinished > 0) return null
  const findings = review.landed ? (findingsOf(review.doc) ?? []) : []
  const still = findings.filter((f) => f.state === 'stopped' || f.state === 'not-ours').length
  return (
    <div className="bt-proof">
      <p>{t('{n} of {m} parts with proof', { n: proven(points), m: points.length })}</p>
      {unfinished > 0 && <p>{t('Not finished: {k}', { k: unfinished })}</p>}
      {findings.length > 0 && <p>{still > 0 ? t('The reviewer found {n}, {k} still open', { n: findings.length, k: still }) : t('The reviewer found {n}, all settled', { n: findings.length })}</p>}
      <button type="button" className="btn" onClick={onOpen}>
        {t('Review')}
      </button>
    </div>
  )
}
