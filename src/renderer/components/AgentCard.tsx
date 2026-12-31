import { Fragment, useCallback, useEffect, useId, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react'
import type { AgentWait, QuickChoice } from '../../preload/api'
import { unmarked, isRecommended } from '../../preload/recommended'
import { takesText } from '../../preload/takes-text'
import { refills, refillWords, useRefill } from '../chat/Happened'
import { useLocale, useT } from '../ui'
import { Icon } from './Icon'
import { Permission, permissionNote } from './Permission'
import { bare, CELL, wireframe, type Wireframe } from './wireframe'
import { ReplyProblem } from './Problem'
import { turnWords } from './turnWords'
import { ApprovalModal } from './ApprovalModal'
import { DocModal } from '../flow/DocModal'
import { ago } from '../flow/ActivityFeed'

interface Props {
  workspaceId: string
  /** Changes with each new activity line: the wait may have changed. */
  activityAt: number | undefined
  /** Tells the row whether the card is there, so it can join it and drop its own cut line. */
  onShown?: (shown: boolean) => void
  /** W1567: over the message box, which takes the answers in writing. Told the question that takes one, `pick` when only an option will do, or `instead` when words take the place of a permission; an end of turn hands it the focus (W202). */
  /** `waits`: for an answer to a question or a permission, or nobody knows yet. */
  onAsks?: (question: Asks, waits: boolean) => void
  /** W82: a card in «Todos» shows no multiSelect question. */
  skipMultiSelect?: boolean
  /** W1687: the conversation in view already says that Claude failed. */
  told?: boolean
  /** W1805: says first, in words, what kind of wait it is. */
  named?: boolean
  /** W800: the sidebar row says what it waits for in one line; the card itself shows in the strip. */
  compact?: boolean
  /** W1825, W1827: which question it shows and whether it is the stop before code; null when it shows none, undefined until it is read. */
  onQuestion?: (question: Question | null | undefined) => void
}

export interface Question {
  key: string
  stop: boolean
  /** W1855: it stands still until it is answered. */
  holds: boolean
}

/** Which workspaces have their card on screen right now. */
export function useAsking(): [Set<string>, (id: string, shown: boolean) => void] {
  const [asking, setAsking] = useState<Set<string>>(new Set())
  const mark = useCallback((id: string, shown: boolean) => {
    setAsking((prev) => {
      if (prev.has(id) === shown) return prev
      const next = new Set(prev)
      if (shown) next.add(id)
      else next.delete(id)
      return next
    })
  }, [])
  return [asking, mark]
}

export const composerId = (workspaceId: string): string => `composer-${workspaceId}`
export type Asks = number | 'pick' | 'instead' | null
const ANSWERED = 'atril-answered'
/** An answer went: every card of that work reads its wait again. */
export const tellAnswered = (workspaceId: string): void => void window.dispatchEvent(new CustomEvent(ANSWERED, { detail: workspaceId }))

/** W294: «Pausar» on a looping turn end goes to the pause, not to the agent. */
type Choice = QuickChoice | 'pause' | 'login'

interface Button {
  label: string
  choice: Choice
  description?: string
  recommended?: boolean
  preview?: string
  /** W201: the key of a permission's button, as in Claude Code's own menu, whatever its place; '' for none. */
  key?: '1' | 'Esc' | ''
  /** W201: the one in colour, and the one that only stands out. */
  look?: 'main' | 'also'
}

const copy = (text: string): Promise<boolean> => navigator.clipboard.writeText(text).then(() => true, () => false)

/** W644: the field behind «Other…»; Enter or «Send» sends, Escape or «Cancel» closes, nothing while an answer is on its way (W649). */
function OtherField({ text, busy, onText, onSend, onClose }: { text: string; busy: boolean; onText: (text: string) => void; onSend: () => void; onClose: () => void }) {
  const t = useT()
  const id = useId()
  const input = useRef<HTMLInputElement>(null)
  useEffect(() => input.current?.focus(), [])
  const blank = text.trim() === ''
  return (
    <form
      className="ask-other"
      onSubmit={(e) => {
        e.preventDefault()
        if (!busy && !blank) onSend()
      }}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && !busy) onClose()
      }}
    >
      <label htmlFor={id}>{t('Your answer')}</label>
      <input ref={input} id={id} type="text" maxLength={2000} value={text} disabled={busy} onChange={(e) => onText(e.target.value)} />
      <button type="submit" className="btn p" disabled={busy || blank}>
        {t('Send')}
      </button>
      <button type="button" className="btn" disabled={busy} onClick={onClose}>
        {t('Cancel')}
      </button>
    </form>
  )
}

/** W1425: how long the row has been waiting; its own clock, so only this text renders again. */
export function Waited({ since }: { since: number }) {
  const t = useT()
  const [now, setNow] = useState(Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return <span className="ws-wait">{ago(t, since, now)}</span>
}

/** W1569: a drawing with more letters than this in a line is laid one under the other. */
const SIDE_BY_SIDE = 40

/** W1569: what an option shows: a sketch when it is a drawing, else the text as it came. */
function Look({ id, text, sketch }: { id: string; text: string; sketch: Wireframe | null }) {
  if (!sketch)
    return (
      <pre id={id} className="ask-look">
        {text}
      </pre>
    )
  const { cols, rows, strokes, shades, words } = sketch
  return (
    <svg id={id} className="ask-look" viewBox={`0 0 ${cols * CELL.w} ${rows * CELL.h}`} style={{ maxWidth: cols * CELL.w * 1.15 }}>
      {shades.map((s) => (
        <rect key={`${s.x} ${s.y}`} className="sk-shade" x={s.x * CELL.w} y={s.y * CELL.h} width={CELL.w} height={CELL.h} opacity={s.dark} />
      ))}
      <path d={strokes} />
      {words.map((w) => (
        <Fragment key={`${w.x} ${w.y}`}>
          {w.as === 'button' && <rect className="sk-btn" x={w.x * CELL.w} y={w.y * CELL.h + 0.5} width={w.cols * CELL.w} height={CELL.h - 1} rx={4} />}
          <text className={w.as === 'button' ? 'sk-on' : undefined} x={(w.x + (w.as === 'start' ? 0 : w.cols / 2)) * CELL.w} y={(w.y + 0.76) * CELL.h} textAnchor={w.as === 'start' ? 'start' : 'middle'}>
            {w.text}
          </text>
        </Fragment>
      ))}
    </svg>
  )
}

const KIND_ICON = { question: 'needs-you', permission: 'lock', failed: 'warning', done: 'done' } as const
const toBox = (workspaceId: string): void => document.getElementById(composerId(workspaceId))?.focus()

/** W76, W200–W202: one card per kind of wait; mounted only while the workspace is needs-you. */
export function AgentCard({ workspaceId, activityAt, onShown, onAsks, skipMultiSelect, told, compact, named, onQuestion }: Props) {
  const t = useT()
  const locale = useLocale()
  const id = useId()
  const [wait, setWait] = useState<AgentWait | null | undefined>(undefined)
  const [result, setResult] = useState<{ sent: boolean; text: string; choice?: Choice; gone?: boolean } | null>(null)
  // W644: the text of the open «Other…» field, null while it is closed.
  const [other, setOther] = useState<string | null>(null)
  // W872–W873: the approval modal, or F13's editor opened from it.
  const [modal, setModal] = useState<'approve' | 'edit' | null>(null)

  // The row and the strip above the terminal show the same wait: an answer in one moves both on.
  const [answers, setAnswers] = useState(0)
  useEffect(() => {
    const on = (e: Event): void => {
      if ((e as CustomEvent<string>).detail === workspaceId) setAnswers((n) => n + 1)
    }
    window.addEventListener(ANSWERED, on)
    return () => window.removeEventListener(ANSWERED, on)
  }, [workspaceId])
  // W1713: a second request may come in the same second as the first, so with the same `activityAt`.
  useEffect(() => window.atril.activity.onChange((of) => of === workspaceId && setAnswers((n) => n + 1)), [workspaceId])
  // W1712: one may also take the place of another with no line of its own.
  useEffect(() => window.atril.status.onChange((of) => of === workspaceId && setAnswers((n) => n + 1)), [workspaceId])
  const seen = useRef<{ at: number | undefined; since: number | undefined; next: number } | null>(null)
  useEffect(() => {
    let live = true
    void window.atril.status.wait(workspaceId).then((w) => {
      if (!live) return
      setWait(w)
      // «Enviado» stays until something new is asked: a new line, another wait, or the next question of the call.
      // A failed answer moves nothing (W648), so it keeps the field and its text; a new question or the end of the wait closes it.
      if (seen.current?.at !== activityAt || seen.current?.since !== w?.since || seen.current?.next !== w?.next) {
        setResult(null)
        setOther(null)
      }
      seen.current = { at: activityAt, since: w?.since, next: w?.next ?? 0 }
    })
    return () => {
      live = false
    }
  }, [workspaceId, activityAt, answers])

  const tell = useRef(onShown)
  tell.current = onShown
  const multi = wait?.kind === 'question' && wait.questions[wait.next]?.multiSelect === true
  const shown = !!wait && !(skipMultiSelect && multi)
  useEffect(() => {
    tell.current?.(shown)
    return () => tell.current?.(false)
  }, [shown])

  // W340: above the terminal the strip scrolls (W337), so a problem that arrives under its fold is brought into view.
  const box = useRef<HTMLDivElement>(null)
  const failed = result !== null && !result.sent && result.text !== ''
  useEffect(() => {
    if (failed) box.current?.querySelector('[role=alert]')?.scrollIntoView?.({ block: 'nearest' })
  }, [failed, result])

  const over = onAsks !== undefined
  const turnEnd = !!wait && wait.kind !== 'question' && wait.kind !== 'permission'
  useEffect(() => {
    if (turnEnd && over) toBox(workspaceId)
  }, [turnEnd, over, workspaceId])

  const due = wait?.kind === 'question' ? wait.questions[wait.next] : undefined
  const asks: Asks = wait?.kind === 'permission' ? 'instead' : !wait || !due || due.multiSelect || due.options.length === 0 ? null : takesText(due) ? wait.next : 'pick'
  useEffect(() => {
    onAsks?.(asks, !turnEnd)
    return () => onAsks?.(null, true)
  }, [asks, turnEnd, onAsks])

  const which = wait && shown ? `${wait.since} ${wait.next} ${due?.question ?? wait.why ?? wait.kind}` : null
  const stopping = wait?.stop !== undefined
  const heard = wait !== undefined
  const holds = due !== undefined || wait?.kind === 'permission'
  const report = useRef(onQuestion)
  report.current = onQuestion
  useEffect(() => {
    if (heard) report.current?.(which === null ? null : { key: which, stop: stopping, holds })
  }, [heard, which, stopping, holds])
  useEffect(() => () => report.current?.(undefined), [])

  useRefill(wait?.until)
  // Short, for a row of the sidebar.
  const ended = { limit: t("You have reached Claude's limit"), login: t('Sign in to Claude again'), failed: t('Claude has failed') }[wait?.why as string]
  if (!wait || !shown || (ended && told)) return null
  const question = wait.kind === 'question' ? wait.questions[wait.next] : undefined
  // Every question of the call answered: the agent takes it from here.
  if (compact) {
    if (wait.kind === 'question' && !question && wait.questions.length > 0) return <span className="ws-ask only">{t('Sent')}</span>
    const what = question?.question ?? (wait.kind === 'question' ? t('Asks you something') : wait.kind === 'permission' ? t('Asks for permission') : ended ?? t('Finished its turn'))
    return (
      <>
        {wait.since !== undefined && <Waited since={wait.since} />}
        <span className={question ? 'ws-ask' : 'ws-ask only'} title={what}>
          {what}
        </span>
        {question && <span className="ws-says">{t('Asks you')}</span>}
      </>
    )
  }
  if (wait.kind === 'question' && !question && wait.questions.length > 0)
    return (
      <div className="ask" role="group" aria-label={t('What the agent is waiting for')}>
        <span className="quick-sent">{t('Sent')}</span>
      </div>
    )
  let head: string | undefined
  let buttons: Button[] = []
  if (wait.kind === 'permission') {
    const careful = wait.judged?.verdict === 'careful'
    buttons = [
      { label: t('Deny'), choice: { deny: true }, key: 'Esc' },
      ...(wait.judged?.kind ? [{ label: t('Always allow'), choice: { always: wait.permission!.summary! }, key: '' as const, look: 'also' as const }] : []),
      { label: careful ? t('Allow this time') : t('Allow'), choice: { allow: true }, key: '1', ...(!careful && { look: 'main' as const }) }
    ]
  } else if (question) {
    head = question.question
    if (!question.multiSelect)
      buttons = question.options.map((o, option) => ({
        label: unmarked(o.label),
        description: o.description,
        recommended: isRecommended(o.label),
        preview: o.preview,
        choice: { option, question: wait.next }
      }))
  } else {
    head = turnWords(t, wait)
    // W1780: until the plan refills, going on would fail again.
    buttons = wait.why === 'login' ? [{ label: t('Sign in'), choice: 'login' }] : refills(wait) ? [] : [{ label: t('Go on'), choice: { continue: true } }, ...(wait.why === 'loop' ? [{ label: t('Pause'), choice: 'pause' as const }] : [])]
  }

  const press = (choice: Choice): void => {
    setResult({ sent: false, text: '', choice })
    if (choice === 'login') {
      void window.atril.installTool('claude-login').then((r) => setResult('error' in r ? { sent: false, text: r.error, choice } : null))
      return
    }
    void (choice === 'pause' ? window.atril.status.pause(workspaceId) : window.atril.status.answer(workspaceId, choice)).then((r) => {
      if (!('ok' in r)) return setResult({ sent: false, text: r.error, choice, gone: r.fix === 'reopen' })
      setResult({ sent: true, text: t('Sent'), choice })
      // Several questions in one call: the next one shows once main has moved on, here and in the other card.
      tellAnswered(workspaceId)
    })
  }
  const sent = result?.sent === true
  // W340: pressed and main has not answered yet; it waits for the answer to land (W339).
  const sending = result !== null && !result.sent && !result.text
  const busy = sent || sending
  // W644: one number past the options, for the person's own words: «Other…» in «Todos», the message box under this card in «Uno».
  const canOther = takesText(question)
  const write = (): void => (over ? toBox(workspaceId) : setOther((text) => text ?? ''))
  const chosen = busy ? JSON.stringify(result.choice) : undefined
  // W1569: side by side only when all there is to see are drawings that fit so.
  const looks = buttons.map((b) => (b.preview ? { text: bare(b.preview), sketch: wireframe(bare(b.preview)) } : null))
  const drawn = looks.filter((l) => l !== null)
  const widest = Math.max(0, ...drawn.map((l) => l.sketch?.cols ?? Infinity))
  const onKey = (e: KeyboardEvent): void => {
    // W649: the field is text; a digit typed in it is a word, never an option.
    // With ⌘ it goes to a work, and answers nothing on its way.
    if (busy || e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
    const named = buttons.find((b) => b.key && b.key === (e.key === 'Escape' ? 'Esc' : e.key))
    if (named) {
      e.preventDefault()
      return press(named.choice)
    }
    const n = Number(e.key)
    if (!Number.isInteger(n) || n < 1 || n > buttons.length + (canOther ? 1 : 0)) return
    if (n <= buttons.length && buttons[n - 1]!.key !== undefined) return
    e.preventDefault()
    if (n > buttons.length) return write()
    press(buttons[n - 1]!.choice)
  }

  const stop = question ? wait.stop : undefined
  const kind = wait.kind === 'question' || wait.kind === 'permission' ? wait.kind : wait.why ? 'failed' : 'done'
  const note = permissionNote(t, wait.judged)

  return (
    <>
      <div ref={box} className="ask" data-kind={kind} role="group" aria-label={t('What the agent is waiting for')} tabIndex={0} onKeyDown={onKey}>
        {named && (
          <p className="ask-kind">
            <Icon name={KIND_ICON[kind]} size={14} />
            {{ question: t('Question@@wait'), permission: t('Permission@@wait'), failed: t('It has stopped@@wait'), done: t('Finished@@wait') }[kind]}
          </p>
        )}
        {stop && (
          <div className="ask-stop">
            <span className="ask-ready">{t('Ready to approve')}</span>
            <button type="button" className="btn p" disabled={busy} onClick={() => setModal('approve')}>
              {t('Review and approve')}
            </button>
          </div>
        )}
        {question && (question.header || wait.questions.length > 1) && (
          <div className="ask-top">
            {question.header && <p className="ask-head">{question.header}</p>}
            {wait.questions.length > 1 && (
              <span className="ask-step">
                {t('{n} of {total}', { n: wait.next + 1, total: wait.questions.length })}
                {wait.questions.map((_, i) => (
                  <i key={i} className={i <= wait.next ? 'on' : undefined} />
                ))}
              </span>
            )}
          </div>
        )}
        {wait.kind === 'permission' ? <Permission key={wait.permission?.summary} wait={wait} copy={copy} /> : <p className="ask-q">{head}</p>}
        {refills(wait) && <p className="ask-note">{refillWords(t, locale, wait.until!)}</p>}
        {wait.box && <p className="ask-note">{t('On: {box}', { box: wait.box })}</p>}
        <div className={drawn.length > 0 && widest <= SIDE_BY_SIDE ? 'ask-cmp' : question ? 'ask-opts' : wait.kind === 'permission' ? 'ask-acts perm-acts' : 'ask-acts'} style={{ '--w': widest } as CSSProperties}>
          <div className="ask-list">
            {buttons.map((b, i) => {
              const mine = chosen === JSON.stringify(b.choice)
              const look = looks[i]
              return (
                <button
                  key={i}
                  type="button"
                  className={`ask-opt${b.recommended ? ' rec' : ''}${b.look ? ` ${b.look}` : ''}${mine ? ' picked' : chosen ? ' faded' : ''}`}
                  disabled={busy}
                  aria-label={b.label}
                  aria-describedby={[b.recommended && `${id}-${i}-rec`, b.description && `${id}-${i}-about`, look && `${id}-${i}-look`].filter(Boolean).join(' ') || undefined}
                  onClick={() => press(b.choice)}
                >
                  {(mine || b.key !== '') && <kbd aria-hidden="true">{mine ? <Icon name="check" size={13} /> : (b.key ?? i + 1)}</kbd>}
                  <span className="ask-text">
                    <span className="ask-label">{b.label}</span>
                    {b.recommended && <span className="ask-rec" id={`${id}-${i}-rec`}>{t('Recommended')}</span>}
                    {b.description && <span className="ask-desc" id={`${id}-${i}-about`}>{b.description}</span>}
                  </span>
                  {look && <Look id={`${id}-${i}-look`} {...look} />}
                </button>
              )
            })}
            {canOther && !over && (
              <button type="button" className="ask-opt" disabled={busy} aria-label={t('Other…')} onClick={write}>
                <kbd aria-hidden="true">{buttons.length + 1}</kbd>
                <span className="ask-text">
                  <span className="ask-label">{t('Other…')}</span>
                </span>
              </button>
            )}
          </div>
        </div>
        {canOther && other !== null && (
          <OtherField text={other} busy={busy} onText={setOther} onSend={() => press({ question: wait.next, other })} onClose={() => setOther(null)} />
        )}
        {question?.multiSelect && (
          <>
            <ul className="ask-multi">
              {question.options.map((o, i) => (
                <li key={i}>
                  <span className="ask-label">{unmarked(o.label)}</span>
                  {isRecommended(o.label) && <span className="ask-rec">{t('Recommended')}</span>}
                  {o.description && <span className="ask-desc">{o.description}</span>}
                </li>
              ))}
            </ul>
            <p className="ask-note">{t('Answer in writing below')}</p>
          </>
        )}
        {note && <p className="ask-note">{note}</p>}
        {wait.idle && <p className="ask-note">{t('It has been waiting for you a while')}</p>}
        {sending && <span className="quick-sent">{t('Sending…')}</span>}
        {result?.text && result.sent && <span className="quick-sent">{result.text}</span>}
        {result?.text && !result.sent && result.choice && (
          <ReplyProblem workspaceId={workspaceId} what={result.text} gone={result.gone === true} cant={t('The agent is still waiting for your answer.')} onRetry={() => press(result.choice!)} onReopened={() => setResult(null)} />
        )}
      </div>
      {/* Outside the card: its number keys must never see what is typed in a modal. */}
      {stop && modal === 'approve' && (
        <ApprovalModal
          workspaceId={workspaceId}
          question={question!.question}
          onApprove={() => {
            setModal(null)
            press({ option: stop.approve, question: stop.question })
          }}
          onHalt={() => {
            setModal(null)
            press({ option: stop.halt, question: stop.question })
          }}
          onEdit={() => setModal('edit')}
          onClose={() => setModal(null)}
        />
      )}
      {modal === 'edit' && <DocModal workspaceId={workspaceId} part="spec" onClose={() => setModal(null)} />}
    </>
  )
}
