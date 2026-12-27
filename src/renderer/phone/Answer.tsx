import { useContext, useId, useState } from 'react'
import type { AgentWait, QuickChoice, WaitQuestion } from '../../preload/api'
import type { PhoneAnswer } from '../../preload/phone'
import { isRecommended, unmarked } from '../../preload/recommended'
import { takesText } from '../../preload/takes-text'
import { bare } from '../components/wireframe'
import { turnWords } from '../components/turnWords'
import { useT } from '../ui'
import { MacContext, whyNot } from './mac'
import { useDraft, useGoing } from './screen'

/** PH16, PH17: what a work waits for, answered where it is read. */
export const Answer = ({ id, wait }: { id: string; wait: AgentWait }) => (
  <>
    <Changed id={id} waits />
    {/* Another wait starts afresh: nothing picked for the one before counts for it. */}
    <Waiting key={JSON.stringify({ ...wait, idle: 0 })} id={id} wait={wait} />
  </>
)

/** PH17: that it was answered when it no longer waited for that. */
export function Changed({ id, waits }: { id: string; waits?: boolean }) {
  const t = useT()
  if (useContext(MacContext).changed !== id) return null
  return (
    <p role="status" className="ph-changed">
      {waits ? t('It changed while you were looking: this is what it asks now.') : t('It changed while you were looking: it waits for nothing now.')}
    </p>
  )
}

/** One of the choices, or words for a question that gives none. */
type Given = QuickChoice | { words: string }

function Waiting({ id, wait }: { id: string; wait: AgentWait }) {
  const t = useT()
  const { ask, look, setChanged } = useContext(MacContext)
  const [busy, going] = useGoing(`answer ${id}`)
  const [sent, setSent] = useState(false)
  const [failed, setFailed] = useState<{ why: string; choice: Given } | null>(null)
  const give = async (choice: Given): Promise<boolean> => {
    setFailed(null)
    setChanged('')
    const r = await going(() => ('words' in choice ? ask<PhoneAnswer>('write', id, wait, choice.words) : ask<PhoneAnswer>('answer', id, wait, choice)))
    const said = 'ok' in r ? r.ok : r
    const ok = 'ok' in said
    if (ok) setSent(true)
    else if ('changed' in said) setChanged(id)
    else setFailed({ why: whyNot(t, said, t('Your Mac did not answer: I do not know whether it arrived.')), choice })
    look()
    return ok
  }
  const question = wait.questions[wait.next]
  if (sent || (!question && wait.questions.length > 0)) return <p className="ph-asks">{t('Sent')}</p>
  return (
    <div role="group" aria-label={t('What the agent is waiting for')} aria-busy={busy}>
      {question ? <Question draft={`answer ${id} ${question.question}`} question={question} at={wait.next} busy={busy} onGive={give} /> : wait.kind === 'permission' ? <Permission wait={wait} busy={busy} onGive={give} /> : <TurnEnd wait={wait} busy={busy} onGive={give} />}
      {failed && (
        <div role="alert" className="ph-failed">
          <p>{failed.why}</p>
          <button type="button" className="ph-b" onClick={() => void give(failed.choice)}>
            {t('Try again')}
          </button>
        </div>
      )}
    </div>
  )
}

interface Piece {
  busy: boolean
  onGive: (choice: Given) => Promise<boolean>
}

function Question({ draft, question, at, busy, onGive }: Piece & { draft: string; question: WaitQuestion; at: number }) {
  const t = useT()
  const name = useId()
  const { options, multiSelect } = question
  const best = options.findIndex((o) => isRecommended(o.label))
  const [words, setWords] = useDraft(draft)
  /** Asked in prose, it has nothing to pick. */
  const prose = !options.length
  /** With sketches to compare, a press is how each one is seen: it is picked, and given with «Answer». */
  const sketches = options.some((o) => o.preview)
  const [picked, setPicked] = useState(best)
  const [writing, setWriting] = useState(prose || (takesText(question) && !!words))
  const give = (choice: Given): void => void onGive(choice).then((ok) => ok && setWords(''))
  if (multiSelect)
    return (
      <>
        <p className="ph-asks">{question.question}</p>
        <p>{t('This one is answered on your Mac.')}</p>
      </>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        const said = words.trim()
        give(prose ? { words: said } : writing ? { question: at, other: said } : { question: at, option: picked })
      }}
    >
      <fieldset disabled={busy}>
        <legend className="ph-asks">{question.question}</legend>
        {options.map((o, n) => {
          const says = (
            <span>
              {unmarked(o.label)}
              {n === best && <em>{t('Recommended')}</em>}
              {o.description && <small>{o.description}</small>}
              {sketches && picked === n && o.preview && <pre>{bare(o.preview)}</pre>}
            </span>
          )
          return sketches ? (
            <label key={n} className="ph-opt">
              <input type="radio" name={name} checked={picked === n} onChange={() => setPicked(n)} />
              {says}
            </label>
          ) : (
            <button key={n} type="button" className={n === best ? 'ph-opt best' : 'ph-opt'} onClick={() => give({ question: at, option: n })}>
              {says}
            </button>
          )
        })}
        {!writing && takesText(question) && (
          <button type="button" className="ph-opt" onClick={() => setWriting(true)}>
            {t('Other…')}
          </button>
        )}
        {writing && <textarea aria-label={t('Your answer')} rows={3} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} />}
        {(writing || sketches) && (
          <button type="submit" className="ph-b main" disabled={writing ? !words.trim() : picked < 0}>
            {busy ? t('Sending…') : t('Answer')}
          </button>
        )}
      </fieldset>
    </form>
  )
}

function Permission({ wait, busy, onGive }: Piece & { wait: AgentWait }) {
  const t = useT()
  const { tool, summary } = wait.permission ?? {}
  return (
    <>
      <p className="ph-asks">{tool ? t('Wants to use {tool}', { tool }) : t('Wants permission to go on')}</p>
      {summary ? <pre>{summary}</pre> : <p>{t('Atril knows no more of it: look at it on your Mac to allow it.')}</p>}
      <div className="ph-two">
        <button type="button" className="ph-b" disabled={busy} onClick={() => void onGive({ deny: true })}>
          {t('Deny')}
        </button>
        {summary && (
          <button type="button" className="ph-b main" disabled={busy} onClick={() => void onGive({ allow: true })}>
            {t('Allow')}
          </button>
        )}
      </div>
    </>
  )
}

function TurnEnd({ wait, busy, onGive }: Piece & { wait: AgentWait }) {
  const t = useT()
  return (
    <>
      <p className="ph-asks">{turnWords(t, wait)}</p>
      <button type="button" className="ph-b main" disabled={busy} onClick={() => void onGive({ continue: true })}>
        {t('Go on')}
      </button>
    </>
  )
}
