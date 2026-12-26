import { useId, useRef, type KeyboardEvent } from 'react'
import { ReplyProblem } from '../components/Problem'
import { useT, type T } from '../ui'
import { asksOf, change, placeOf, send, settled, type Ask, type Asks } from './asks'

const lineOf = (t: T, a: Ask): string => (a.from === a.to ? t('line {n}', { n: a.to }) : t('lines {a}-{b}', { a: a.from, b: a.to }))
export const unsent = (t: T, n: number): string => (n === 1 ? t('1 request not sent') : t('{n} requests not sent', { n }))

interface Props {
  work: string
  asks: Asks
}

function Refused({ work, asks: { problem }, onRetry }: Props & { onRetry: () => void }) {
  const t = useT()
  return <ReplyProblem workspaceId={work} what={problem!.error} gone={problem!.fix === 'reopen'} cant={t('What you wrote is still here.')} onRetry={onRetry} onReopened={() => change(work, { problem: null })} />
}

/** W1503, W1601: what to ask Claude about the lines pointed at. */
export function AskBox({ work, asks, ask, onClose }: Props & { ask: Ask; onClose: () => void }) {
  const t = useT()
  const id = useId()
  const box = useRef<HTMLTextAreaElement>(null)
  const going = asks.going.length > 0
  const mine = asks.going.includes(ask.id)
  const blank = ask.words.trim() === ''
  const words = (text: string): void => change(work, { open: { ...ask, words: text }, problem: settled(asks.problem, ask.id) })
  // What was pressed is disabled or goes away: the focus waits in the words.
  const go = (it: Ask): void => {
    if (!it.words.trim()) return
    box.current!.focus()
    void send(work, [it], t)
  }
  const onKey = (e: KeyboardEvent): void => {
    if (e.key === 'Escape') {
      // Of this box, and not of the drawer it may be in.
      e.stopPropagation()
      if (!mine) onClose()
    } else if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
      e.preventDefault()
      go(ask)
    }
  }
  return (
    <div className="ask-box" role="group" aria-labelledby={id} onKeyDown={onKey}>
      <p id={id}>
        {ask.path.split('/').pop()}, {lineOf(t, ask)}
      </p>
      <textarea ref={box} rows={2} aria-label={t('What to ask Claude')} placeholder={t('Ask Claude what to change here')} value={ask.words} readOnly={mine} onChange={(e) => words(e.target.value)} />
      {blank && (
        <div className="ask-ready">
          {[t('Explain this to me'), t('Make it simpler'), t('Remove it')].map((ready) => (
            <button type="button" className="btn" key={ready} disabled={going} onClick={() => {
                words(ready)
                go({ ...ask, words: ready })
              }}>
              {ready}
            </button>
          ))}
        </div>
      )}
      <div className="ask-acts">
        <button type="button" className="linklike" disabled={mine} onClick={onClose}>
          {t('Cancel')}
        </button>
        <button type="button" className="btn" disabled={blank || mine} onClick={() => change(work, { open: null, kept: [...asks.kept, ask], problem: settled(asks.problem, ask.id) })}>
          {t('Add another')}
        </button>
        <button type="button" className="btn p" disabled={blank || going} onClick={() => go(ask)}>
          {t('Ask Claude')}
        </button>
      </div>
      {asks.problem?.ids.includes(ask.id) && <Refused work={work} asks={asks} onRetry={() => go(ask)} />}
    </div>
  )
}

const without = (work: string, id: number): void => {
  const { kept, problem } = asksOf(work)
  change(work, { kept: kept.filter((a) => a.id !== id), problem: settled(problem, id) })
}

/** W1602: one kept, under its lines. */
export function Kept({ work, asks, ask }: Props & { ask: Ask }) {
  const t = useT()
  const id = useId()
  const going = asks.going.includes(ask.id)
  return (
    <div className="ask-kept" role="group" aria-labelledby={id}>
      <p id={id}>{lineOf(t, ask)}</p>
      <p>{ask.words}</p>
      <div className="ask-acts">
        <button
          type="button"
          className="linklike"
          disabled={going || !!asks.open?.words.trim()}
          onClick={() => {
            without(work, ask.id)
            change(work, { open: ask })
          }}
        >
          {t('Change')}
        </button>
        <button type="button" className="linklike" disabled={going} onClick={() => without(work, ask.id)}>
          {t('Remove')}
        </button>
      </div>
    </div>
  )
}

/** W1602: how many are kept, in any file of the work, and the way to send them. */
export function AskBar({ work, asks }: Props) {
  const t = useT()
  const { kept, going, problem, sent } = asks
  const count = useRef<HTMLElement>(null)
  if (kept.length === 0) return sent ? <p className="ask-bar" role="status">{t('Sent to Claude')}</p> : null
  const go = (): void => {
    count.current!.focus()
    void send(work, kept, t)
  }
  return (
    <div className="ask-bar" role="group" aria-label={t('Requests not sent')}>
      <details>
        <summary ref={count}>{unsent(t, kept.length)}</summary>
        <ul>
          {kept.map((a) => (
            <li key={a.id}>
              <code>{placeOf(a)}</code> {a.words}{' '}
              <button type="button" className="linklike" disabled={going.includes(a.id)} onClick={() => without(work, a.id)}>
                {t('Remove')}
              </button>
            </li>
          ))}
        </ul>
      </details>
      <button type="button" className="btn p" disabled={going.length > 0} onClick={go}>
        {kept.length === 1 ? t('Ask Claude') : t('Ask Claude for the {n}', { n: kept.length })}
      </button>
      {sent && <p role="status">{t('Sent to Claude')}</p>}
      {problem?.ids.some((id) => kept.some((a) => a.id === id)) && <Refused work={work} asks={asks} onRetry={go} />}
    </div>
  )
}
