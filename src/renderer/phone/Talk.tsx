import { memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChatEvent, ChatMessage, ChatPage, ContextReading, QuickAnswer } from '../../preload/api'
import type { PhoneAnswer, PhoneWork } from '../../preload/phone'
import { filesIn } from '../../preload/words'
import { Console } from '../chat/Console'
import { apart, didLabel } from '../chat/did'
import { Cut, eventLabel, Happened, haltWords, refills } from '../chat/Happened'
import { Markdown, OpenWeb } from '../chat/Markdown'
import { halts, lastSaid } from '../chat/turns'
import { CompactIcon } from '../components/CompactIcon'
import { Icon } from '../components/Icon'
import { compacted } from '../context'
import { runsWords } from '../effort'
import { useLocale, useT } from '../ui'
import { Answer, Changed } from './Answer'
import { copied } from './copied'
import { MacContext, refusal, useFollowed } from './mac'
import { useDraft, useGoing, useStill, useTold, useWhy } from './screen'

/** So near the end that what comes next is followed. */
export const NEAR = 80
export const openWeb = (url: string): void => void window.open(url, '_blank', 'noopener')
const one = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** PH18: a work's conversation. */
export function Talk({ work }: { work: PhoneWork }) {
  const { id, wait } = work
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const [page, setPage] = useState<ChatPage | null>(null)
  const [reading, setReading] = useState(false)
  /** What was sent and the conversation has not yet: with how many of the person's messages it had. */
  const [sent, setSent] = useState<{ text: string; after: number }[]>([])
  const [failed, setFailed] = useWhy(id)
  /** Why the messages before did not come. */
  const [undone, setUndone] = useState('')
  /** PH72: why it was not compacted, kept for who went to another conversation. */
  const [refused, setRefused] = useTold(`compact ${id}`)
  const clear = (): void => (setUndone(''), setRefused(''))
  const box = useRef<HTMLElement>(null)
  /** How far from its end the person was at their last scroll: 0 follows it. */
  const fromEnd = useRef(0)
  /** What comes next is put above what is seen: it is left as far from the end as it was. */
  const above = useRef(false)

  const still = useStill(box)
  useFollowed<ChatPage>('page', [id, ''], useCallback((r) => void ('ok' in r && setPage((was) => joined(was, r.ok))), []))

  const messages = page && 'messages' in page ? page.messages : []
  const lastDid = messages.findLast((m) => m.kind === 'did')?.id
  // A command sent with «!» comes back as what it ran.
  const mine = messages.flatMap((m) => (m.kind === 'person' ? [one(m.text)] : m.kind === 'event' && m.what === 'ran' ? [one(`!${m.command}`)] : []))
  const going = sent.filter((s) => !mine.slice(s.after).includes(one(s.text)))
  const end = lastSaid(messages)
  const halt = halts(end) && end.what !== 'stopped' && going.length === 0 ? end : undefined
  // The reminder that nobody has written asks nothing, and the card says why it stopped.
  const waits = halt && wait?.kind !== 'question' && wait?.kind !== 'permission' ? undefined : wait
  useLayoutEffect(() => {
    const el = box.current!
    // What is added under the person leaves the box where it is by itself.
    if (fromEnd.current === 0 || above.current) el.scrollTop = el.scrollHeight - el.clientHeight - fromEnd.current
    above.current = false
  }, [page, going.length, wait])
  const left = (): number => box.current!.scrollHeight - box.current!.clientHeight - box.current!.scrollTop
  const moved = (): void => {
    fromEnd.current = left() < NEAR ? 0 : left()
  }

  const earlier = async (cursor: string): Promise<void> => {
    setReading(true)
    const r = await ask<ChatPage>('page', id, cursor)
    setReading(false)
    if ('ok' in r && 'messages' in r.ok) {
      const { ok } = r
      // Read again, and to the pixel: more may have come below since the last scroll.
      fromEnd.current = left()
      above.current = true
      setPage((was) => (was && 'messages' in was ? { ...ok, messages: [...ok.messages, ...was.messages] } : was))
      clear()
    } else setUndone(t('Your Mac did not answer. Try again.'))
  }
  const send = async (text: string): Promise<boolean> => {
    const why = refusal(t, await ask<PhoneAnswer>('write', id, wait ?? null, text), t('It changed while you were writing: look at what it asks now.'))
    setFailed(why)
    clear()
    look()
    if (!why) {
      fromEnd.current = 0
      setSent([...going, { text, after: mine.length }])
    }
    return !why
  }
  const question = wait?.kind === 'question' ? wait.questions[wait.next] : undefined

  return (
    <>
      <main ref={box} onScroll={moved} onClickCapture={still}>
        {!page && <p className="ph-none">{t('Reading…')}</p>}
        {page && 'unreadable' in page && <p className="ph-none">{t('This conversation cannot be read.')}</p>}
        {page && 'messages' in page && (
          <>
            {page.more && (
              <button type="button" className="ph-b" disabled={reading} onClick={() => void earlier(page.cursor)}>
                {t('Earlier messages')}
              </button>
            )}
            {messages.length === 0 && going.length === 0 && <p className="ph-none">{t('Nothing said yet')}</p>}
          </>
        )}
        <OpenWeb.Provider value={openWeb}>
          {messages.map((m) => (m === halt ? <Halted key={m.id} id={id} e={halt} takes={work.alive && !waits} /> : <Message key={m.id} m={m} runs={work.state === 'working' && m.id === lastDid} />))}
        </OpenWeb.Provider>
        {going.map((s, n) => (
          <p key={n} className="ph-me going">
            {s.text}
          </p>
        ))}
        {waits ? (
          <article className="ph-work you">
            <Answer id={id} wait={waits} />
          </article>
        ) : (
          <Changed id={id} />
        )}
      </main>
      <p role="alert" className="ph-why">
        {undone || refused || failed}
      </p>
      {/* A question is answered in its card, that has a place for other words. */}
      {!(question && !question.multiSelect) && (
        <>
          <Box name={id} label={t('Write to the agent')} onSend={send} />
          {work.alive && <Under work={work} onWhy={(why) => (setUndone(''), setRefused(why))} />}
        </>
      )}
    </>
  )
}

/** PH67: why the agent does not go on; `takes`, what is written now reaches it. */
function Halted({ id, e, takes }: { id: string; e: ChatEvent; takes: boolean }) {
  const t = useT()
  const locale = useLocale()
  const [text, setText] = useDraft(id)
  const login = e.what === 'login'
  return (
    <article className="ph-work bad">
      <h3>{eventLabel(t, e)}</h3>
      <p className="ph-of">{login ? t('It cannot go on until you do: sign in from Atril, on your Mac.') : haltWords(t, locale, e)}</p>
      {e.text && (
        <details>
          <summary>{t('Show detail')}</summary>
          <p>{e.text}</p>
        </details>
      )}
      {!login && !refills(e) && takes && !text.trim() && (
        <button type="button" className="ph-b" onClick={() => setText(t('Go on from where you left off'))}>
          {t('Tell it to go on')}
        </button>
      )}
    </article>
  )
}

/** PH60: under the box, what the work runs with and compacting. */
function Under({ work: { id, runs, state }, onWhy }: { work: PhoneWork; onWhy: (why: string) => void }) {
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const [reading, setReading] = useState<ContextReading | null>()
  const [busy, going] = useGoing(`compact ${id}`)
  const [refused] = useTold(`compact ${id}`)
  /** How full it was when it was pressed. */
  const [full, setFull] = useTold(`compact full ${id}`)
  useFollowed<ContextReading | null>('context', [id], useCallback((r) => void ('ok' in r && setReading(r.ok)), []))
  // PH72: compacted by any way, or at work again, the refusal is of what is gone.
  const over = !!refused && (state === 'working' || compacted(full ? Number(full) : undefined, reading))
  useEffect(() => {
    if (over) onWhy('')
  })
  const compact = async (): Promise<void> => {
    onWhy('')
    setFull(String(reading?.percent ?? ''))
    onWhy(refusal(t, await going(() => ask<QuickAnswer>('compact', id))))
    look()
  }
  return (
    <div className="ph-under">
      <span>{runs && runsWords(t, runs)}</span>
      <CompactIcon reading={reading} working={state === 'working'} busy={busy} onCompact={() => void compact()} />
    </div>
  )
}

/** The last page in its place, after what was read before it; one that shares nothing with that takes its place. */
function joined(was: ChatPage | null, last: ChatPage): ChatPage {
  if (!was || 'unreadable' in was || 'unreadable' in last) return last
  const ids = new Set(last.messages.map((m) => m.id))
  const from = was.messages.findIndex((m) => ids.has(m.id))
  return from < 1 ? last : { ...was, messages: [...was.messages.slice(0, from), ...last.messages] }
}

const Message = memo(
  function Message({ m, runs }: { m: ChatMessage; /** Its commands without an answer go on. */ runs: boolean }) {
    const t = useT()
    if (m.kind === 'cut') return <p className="ph-did"><Cut tokens={m.tokens} /></p>
    if (m.kind === 'event') return <Happened e={m} />
    if (m.kind === 'agent') return <Markdown text={m.text} />
    if (m.kind === 'did') {
      const { ran, rest } = apart(m.steps)
      return (
        <>
          {rest.length > 0 && <p className="ph-did">{didLabel(t, rest)}</p>}
          <Console steps={ran} runs={runs} copy={copied} />
        </>
      )
    }
    const { words, paths } = filesIn(m.text)
    return (
      <div className="ph-me" role="article" aria-label={t('You@@speaker')}>
        {m.asked && <small>{m.asked}</small>}
        {words}
        {paths.map((p) => (
          <small key={p}>{p.split('/').at(-1)}</small>
        ))}
        {m.shots && <small>{m.shots.length === 1 ? t('1 picture') : t('{n} pictures', { n: m.shots.length })}</small>}
      </div>
    )
  },
  // Every reading brings them all again: only what changed is drawn.
  (a, b) => a.runs === b.runs && JSON.stringify(a.m) === JSON.stringify(b.m)
)

/** PH19: `name`, of what is being written. */
export function Box({ name, label, onSend }: { name: string; label: string; onSend: (text: string) => Promise<boolean> }) {
  const t = useT()
  const [text, setText] = useDraft(name)
  const [busy, going] = useGoing(`write ${name}`)
  return (
    <form
      className="ph-box"
      onSubmit={(e) => {
        e.preventDefault()
        void going(() => onSend(text.trim())).then((ok) => ok && setText(''))
      }}
    >
      <textarea aria-label={label} placeholder={label} rows={1} value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="ph-round main" aria-label={t('Send')} disabled={busy || !text.trim()}>
        <Icon name="send" size={20} />
      </button>
    </form>
  )
}
