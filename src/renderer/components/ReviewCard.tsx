import { useEffect, useRef, useState, type FormEvent } from 'react'
import type { FlowStage, ReviewCriterion, ReviewPoint, WorkReview, WorkspaceView } from '../../preload/api'
import { stateOf, useAgentStates } from '../agents'
import { assumedOf } from '../flow/assumed'
import { findingsOf } from '../flow/findings'
import { CLASS, findingLabels } from '../flow/ReviewFindings'
import { useT, useUi } from '../ui'
import { rejection, ReplyProblem } from './Problem'

/** W1448: words for Claude, not the person, so Spanish whatever the window's language. */
const missing = (points: ReviewPoint[]): string => {
  const bare = points.filter((p) => !p.proof).map((p) => `«${p.text}»`) // i18n-ignore: words for Claude
  return bare.length > 0 ? `Falta la prueba de: ${bare.join(', ')}.` : '' // i18n-ignore: words for Claude
}

/** W1444: how many parts have their proof. */
export const proven = (points: ReviewPoint[]): number => points.filter((p) => p.proof).length

function Criteria({ items }: { items: ReviewCriterion[] }) {
  return (
    <ul className="review-criteria">
      {items.map((c) => (
        <li key={c.id}>
          <b>{c.id}</b> <span>{c.text}</span>
          {c.tests.map((test) => (
            <code key={test}>{test}</code>
          ))}
        </li>
      ))}
    </ul>
  )
}

function Point({ point }: { point: ReviewPoint }) {
  const t = useT()
  const { proof, closed } = point
  return (
    <li className={proof ? undefined : 'bare'}>
      <details>
        <summary>
          <span className="review-text">{point.text}</span>
          <span className="review-proof">{proof ? t('Proof: {text}', { text: proof.evidence }) : closed ? t('Done, without proof') : t('Not finished')}</span>
        </summary>
        {proof?.mutation && <p>{t('Mutation: {text}', { text: proof.mutation })}</p>}
        <Criteria items={point.criteria} />
      </details>
    </li>
  )
}

/** W1445: once the change has landed the Libretto panel cannot show these two lists any more. */
function Landed({ doc }: { doc: string }) {
  const t = useT()
  const label = findingLabels(t)
  const findings = findingsOf(doc) ?? []
  const assumed = assumedOf(doc)
  return (
    <>
      {findings.length > 0 && (
        <details className="review-more">
          <summary>{t('What the reviewer saw ({n})', { n: findings.length })}</summary>
          <ul>
            {findings.map((f, i) => (
              <li key={i}>
                <span className={`ff-state ${CLASS[f.state]}`}>{label[f.state]}</span> {f.text}
              </li>
            ))}
          </ul>
        </details>
      )}
      {assumed.length > 0 && (
        <details className="review-more">
          <summary>{t('Decisions it took alone ({n})', { n: assumed.length })}</summary>
          <ul>
            {assumed.map((d) => (
              <li key={d.question}>{`${d.question} → ${d.answer}`}</li>
            ))}
          </ul>
        </details>
      )}
    </>
  )
}

/** W1448: the work goes back to the agent with what is missing, through the composer's path. */
function SendBack({ workspaceId, start, onClose, onSent }: { workspaceId: string; start: string; onClose: () => void; onSent: () => void }) {
  const t = useT()
  const [text, setText] = useState(start)
  const [busy, setBusy] = useState(false)
  const [problem, setProblem] = useState<{ error: string; fix?: 'reopen' } | null>(null)
  const send = (): void => {
    const words = text.trim()
    if (!words || busy) return
    setBusy(true)
    void window.atril.status
      .compose(workspaceId, `Te devuelvo el trabajo. ${words}`) // i18n-ignore: words for Claude
      .then((r) => ('ok' in r ? onSent() : setProblem(r)), (e: unknown) => setProblem({ error: rejection(e) }))
      .finally(() => setBusy(false))
  }
  const submit = (e: FormEvent): void => {
    e.preventDefault()
    send()
  }
  return (
    <form className="review-back" onSubmit={submit}>
      <textarea
        aria-label={t('What is missing')}
        rows={3}
        autoFocus
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key !== 'Escape') return
          e.preventDefault()
          onClose()
        }}
      />
      <button type="submit" className="btn p" disabled={busy || text.trim() === ''}>
        {t('Send')}
      </button>
      <button type="button" className="btn" onClick={onClose}>
        {t('Cancel')}
      </button>
      {problem && <ReplyProblem key={problem.error} workspaceId={workspaceId} what={problem.error} gone={problem.fix === 'reopen'} cant={t('The work is as it was.')} onRetry={send} onReopened={() => setProblem(null)} />}
    </form>
  )
}

/** W1444–W1449: what a finished work promised, part by part, with what proved each one, to accept or send back. */
export function ReviewCard({ ws, flow }: { ws: WorkspaceView; flow: FlowStage | null | undefined }) {
  const state = stateOf(useAgentStates(), ws)
  // Another state unmounts it, so an open box or a «Sent» never outlives the turn it belongs to.
  return !ws.merged && (state === 'done' || state === 'needs-you') ? <Review id={ws.id} waiting={state === 'needs-you'} flow={flow} /> : null
}

function Review({ id, waiting, flow }: { id: string; waiting: boolean; flow: FlowStage | null | undefined }) {
  const t = useT()
  const ui = useUi()
  const [review, setReview] = useState<WorkReview | null>(null)
  const [accepted, setAccepted] = useState<string>()
  const [open, setOpen] = useState(false)
  const [back, setBack] = useState(false)
  const [sent, setSent] = useState(false)
  const opener = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let live = true
    void Promise.all([window.atril.flow.review(id), window.atril.ui.get()]).then(
      ([r, saved]) => {
        if (!live) return
        setAccepted((had) => had ?? saved.reviewed?.[id])
        setReview(r)
      },
      () => undefined
    )
    return () => {
      live = false
    }
  }, [id, waiting, flow])

  if (!review || review.head === accepted) return null
  const { points, loose, dirty, head } = review
  // A question or a permission halfway through the build is not finished work.
  if (waiting && points.some((p) => !p.closed)) return null
  const accept = (): void => {
    setAccepted(head)
    ui.accept(id, head)
  }
  const closeBack = (): void => {
    setBack(false)
    opener.current?.focus()
  }
  return (
    <section className={waiting ? 'review waiting' : 'review'} aria-label={t('To review@@work')}>
      <div className="review-head">
        <b>{t('To review@@work')}</b>
        <span className="m">{t('{n} of {m} parts with proof', { n: proven(points), m: points.length })}</span>
        {dirty > 0 && (!waiting || open) && <span className="m">{dirty === 1 ? t('1 uncommitted file') : t('{n} uncommitted files', { n: dirty })}</span>}
        <span className="sp" />
        {sent && <span role="status">{t('Sent to the agent')}</span>}
        {waiting ? (
          <button type="button" className="btn" aria-expanded={open} onClick={() => setOpen(!open)}>
            {t('See the parts')}
          </button>
        ) : (
          <>
            <button type="button" className="btn" ref={opener} aria-expanded={back} onClick={() => setBack(!back)}>
              {t('Send back…')}
            </button>
            <button type="button" className="btn p" onClick={accept}>
              {t('Accept')}
            </button>
          </>
        )}
      </div>
      {back && !waiting && (
        <SendBack
          workspaceId={id}
          start={missing(points)}
          onClose={closeBack}
          onSent={() => {
            closeBack()
            setSent(true)
          }}
        />
      )}
      {(!waiting || open) && (
        <>
          <ul className="review-points">
            {points.map((p, i) => (
              <Point key={i} point={p} />
            ))}
            {loose.length > 0 && (
              <li className="bare">
                <details>
                  <summary>
                    <span className="review-text">{t('No box closes it')}</span>
                    <span className="review-proof">{loose.map((c) => c.id).join(', ')}</span>
                  </summary>
                  <Criteria items={loose} />
                </details>
              </li>
            )}
          </ul>
          {review.landed && <Landed doc={review.doc} />}
        </>
      )}
    </section>
  )
}
