import { useContext, useId, useState } from 'react'
import type { AgentWait, QuickChoice, WaitQuestion } from '../../preload/api'
import type { PhoneAnswer, PhoneWork } from '../../preload/phone'
import { isRecommended, unmarked } from '../../preload/recommended'
import { takesText } from '../../preload/takes-text'
import { bare } from '../components/wireframe'
import { turnWords } from '../components/turnWords'
import { useT } from '../ui'
import { MacContext } from './mac'

/** PH16, PH17: what a work waits for, answered where it is read. */
export function Answer({ work }: { work: PhoneWork }) {
  const t = useT()
  const [changed, setChanged] = useState(false)
  if (!work.wait) return null
  return (
    <>
      <p role="status" className="ph-changed">
        {changed ? t('It changed while you were looking: this is what it asks now.') : ''}
      </p>
      {/* Another wait starts afresh: nothing picked for the one before counts for it. */}
      <Waiting key={JSON.stringify({ ...work.wait, idle: 0 })} id={work.id} wait={work.wait} onChanged={setChanged} />
    </>
  )
}

function Waiting({ id, wait, onChanged }: { id: string; wait: AgentWait; onChanged: (changed: boolean) => void }) {
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const [step, setStep] = useState<'idle' | 'going' | 'sent'>('idle')
  const [failed, setFailed] = useState<{ why: string; choice: QuickChoice } | null>(null)
  const give = async (choice: QuickChoice): Promise<void> => {
    setStep('going')
    setFailed(null)
    onChanged(false)
    const r = await ask<PhoneAnswer>('answer', id, wait, choice)
    const said = 'ok' in r ? r.ok : r
    if ('ok' in said) setStep('sent')
    else {
      setStep('idle')
      if ('changed' in said) onChanged(true)
      else setFailed({ why: 'error' in said ? said.error : t('Your Mac did not answer: I do not know whether it arrived.'), choice })
    }
    look()
  }
  const busy = step !== 'idle'
  const question = wait.kind === 'question' ? wait.questions[wait.next] : undefined
  if (step === 'sent' || (wait.kind === 'question' && !question && wait.questions.length > 0)) return <p className="ph-asks">{t('Sent')}</p>
  return (
    <div role="group" aria-label={t('What the agent is waiting for')} aria-busy={busy}>
      {question ? <Question question={question} at={wait.next} busy={busy} onGive={give} /> : wait.kind === 'permission' ? <Permission wait={wait} busy={busy} onGive={give} /> : <TurnEnd wait={wait} busy={busy} onGive={give} />}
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
  onGive: (choice: QuickChoice) => Promise<void>
}

function Question({ question, at, busy, onGive }: Piece & { question: WaitQuestion; at: number }) {
  const t = useT()
  const name = useId()
  const { options, multiSelect } = question
  const best = options.findIndex((o) => isRecommended(o.label))
  /** An option, or `options.length`: the person's own words. */
  const [picked, setPicked] = useState(best)
  const [words, setWords] = useState('')
  const own = takesText(question)
  const other = own && picked === options.length
  if (multiSelect || !options.length)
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
        void onGive(other ? { question: at, other: words.trim() } : { question: at, option: picked })
      }}
    >
      <fieldset disabled={busy}>
        <legend className="ph-asks">{question.question}</legend>
        {options.map((o, n) => (
          <label key={n} className="ph-opt">
            <input type="radio" name={name} checked={picked === n} onChange={() => setPicked(n)} />
            <span>
              {unmarked(o.label)}
              {n === best && <em>{t('Recommended')}</em>}
              {o.description && <small>{o.description}</small>}
              {picked === n && o.preview && <pre>{bare(o.preview)}</pre>}
            </span>
          </label>
        ))}
        {own && (
          <label className="ph-opt">
            <input type="radio" name={name} checked={other} onChange={() => setPicked(options.length)} />
            <span>{t('Other…')}</span>
          </label>
        )}
        {other && <textarea aria-label={t('Your answer')} rows={3} maxLength={2000} value={words} onChange={(e) => setWords(e.target.value)} />}
        <button type="submit" className="ph-b main" disabled={picked < 0 || (other && !words.trim())}>
          {busy ? t('Sending…') : t('Answer')}
        </button>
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
