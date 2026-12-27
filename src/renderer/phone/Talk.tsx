import { memo, useCallback, useContext, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import type { ChatMessage, ChatPage } from '../../preload/api'
import type { PhoneAnswer, PhoneWork } from '../../preload/phone'
import { filesIn } from '../../preload/words'
import { didLabel } from '../chat/did'
import { Markdown, OpenWeb } from '../chat/Markdown'
import { Icon } from '../components/Icon'
import { stateWords } from '../components/StateLabel'
import { useT } from '../ui'
import { Answer, Changed } from './Answer'
import { Back } from './Back'
import { MacContext, whyNot } from './mac'
import { useDraft, useGoing, useStill } from './screen'
import { partsWords, stageWords } from './Step'

/** So near the end that what comes next is followed. */
const NEAR = 80
export const openWeb = (url: string): void => void window.open(url, '_blank', 'noopener')
const one = (text: string): string => text.replace(/\s+/g, ' ').trim()

/** PH18: a work's conversation; `at` is when the works were last seen, and it is read again with them. */
export function Talk({ work, at, lost, onChanges }: { work: PhoneWork; at: number; lost: ReactNode; onChanges: () => void }) {
  const t = useT()
  const { ask, look } = useContext(MacContext)
  const { id, title, project, state, wait, step } = work
  const [page, setPage] = useState<ChatPage | null>(null)
  const [reading, setReading] = useState(false)
  /** What was sent and the conversation has not yet: with how many of the person's messages it had. */
  const [sent, setSent] = useState<{ text: string; after: number }[]>([])
  const [failed, setFailed] = useState('')
  const box = useRef<HTMLElement>(null)
  /** How far from its end it is to be left: 0 follows it. */
  const fromEnd = useRef(0)

  const still = useStill(box)
  /** One at a time and none thrown away: a long conversation may take more than there is between two looks. */
  const asked = useRef(false)
  useEffect(() => {
    if (asked.current) return
    asked.current = true
    void ask<ChatPage>('page', id, '').then((r) => {
      asked.current = false
      if ('ok' in r) setPage((was) => joined(was, r.ok))
    })
  }, [ask, id, at])

  const messages = page && 'messages' in page ? page.messages : []
  const mine = messages.filter((m) => m.kind === 'person')
  const going = sent.filter((s) => !mine.slice(s.after).some((m) => one(m.text) === one(s.text)))
  useLayoutEffect(() => {
    const el = box.current!
    el.scrollTop = el.scrollHeight - el.clientHeight - fromEnd.current
  }, [page, going.length, wait])
  const moved = (): void => {
    const { scrollHeight, clientHeight, scrollTop } = box.current!
    const left = scrollHeight - clientHeight - scrollTop
    fromEnd.current = left < NEAR ? 0 : left
  }

  const earlier = async (cursor: string): Promise<void> => {
    setReading(true)
    const r = await ask<ChatPage>('page', id, cursor)
    setReading(false)
    if ('ok' in r && 'messages' in r.ok) {
      const { ok } = r
      setPage((was) => (was && 'messages' in was ? { ...ok, messages: [...ok.messages, ...was.messages] } : was))
    } else setFailed(t('Your Mac did not answer. Try again.'))
  }
  const said = useCallback(
    (r: Awaited<ReturnType<typeof ask<PhoneAnswer>>>): boolean => {
      const got = 'ok' in r ? r.ok : r
      setFailed('ok' in got ? '' : 'changed' in got ? t('It changed while you were writing: look at what it asks now.') : whyNot(t, got, t('Your Mac did not answer: I do not know whether it arrived.')))
      look()
      return 'ok' in got
    },
    [t, look]
  )
  const send = async (text: string): Promise<boolean> => {
    const ok = said(await ask<PhoneAnswer>('write', id, wait ?? null, text))
    if (ok) {
      fromEnd.current = 0
      setSent([...going, { text, after: mine.length }])
    }
    return ok
  }
  const turn = state === 'working' ? 'pause' : state === 'paused' ? 'resume' : null
  const [turning, turned] = useGoing(`turn ${id}`)
  const question = wait?.kind === 'question' ? wait.questions[wait.next] : undefined

  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{title}</h1>
          <p>{[project, state && stateWords(t, state)].filter(Boolean).join(' · ')}</p>
          {step && <p>{[stageWords(t, step), step.parts && partsWords(t, step.parts)].filter(Boolean).join(' · ')}</p>}
        </div>
        <button type="button" className="ph-round" aria-label={t('See changes')} onClick={onChanges}>
          <Icon name="a-edit" size={20} />
        </button>
        {turn && (
          <button type="button" className="ph-round" aria-label={turn === 'pause' ? t('Pause') : t('Resume')} disabled={turning} onClick={() => void turned(() => ask<PhoneAnswer>(turn, id)).then(said)}>
            <Icon name={turn === 'pause' ? 'pause' : 'play'} size={20} />
          </button>
        )}
      </header>
      <main ref={box} onScroll={moved} onClickCapture={still}>
        {lost}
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
          {messages.map((m) => (
            <Message key={m.id} m={m} />
          ))}
        </OpenWeb.Provider>
        {going.map((s, n) => (
          <p key={n} className="ph-me going">
            {s.text}
          </p>
        ))}
        {wait ? (
          <article className="ph-work you">
            <Answer id={id} wait={wait} />
          </article>
        ) : (
          <Changed id={id} />
        )}
      </main>
      <p role="alert" className="ph-why">
        {failed}
      </p>
      {/* A question is answered in its card, that has a place for other words. */}
      {!(question && !question.multiSelect) && <Box id={id} onSend={send} />}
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
  function Message({ m }: { m: ChatMessage }) {
    const t = useT()
    if (m.kind === 'cut') return <p className="ph-did">{t('The conversation was summarised here')}</p>
    if (m.kind === 'agent') return <Markdown text={m.text} />
    if (m.kind === 'did') return <p className="ph-did">{didLabel(t, m.steps)}</p>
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
  (a, b) => JSON.stringify(a.m) === JSON.stringify(b.m)
)

function Box({ id, onSend }: { id: string; onSend: (text: string) => Promise<boolean> }) {
  const t = useT()
  const [text, setText] = useDraft(id)
  const [busy, going] = useGoing(`write ${id}`)
  return (
    <form
      className="ph-box"
      onSubmit={(e) => {
        e.preventDefault()
        void going(() => onSend(text.trim())).then((ok) => ok && setText(''))
      }}
    >
      <textarea aria-label={t('Write to the agent')} placeholder={t('Write to the agent')} rows={1} value={text} readOnly={busy} onChange={(e) => setText(e.target.value)} />
      <button type="submit" className="ph-round main" aria-label={t('Send')} disabled={busy || !text.trim()}>
        <Icon name="send" size={20} />
      </button>
    </form>
  )
}
