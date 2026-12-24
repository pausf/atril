import { memo, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChatMessage, ChatStep } from '../../preload/api'
import { Problem } from '../components/Problem'
import { useT, type T } from '../ui'
import { Markdown } from './Markdown'

/** W1474: what the composer just sent, until the transcript has it. */
export interface Sent {
  key: number
  text: string
  /** When it was sent. */
  at: number
}
const LATE_MS = 10_000
const NEAR = 48
const same = (a: string, b: string): boolean => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()

const KINDS: { of: RegExp; say: (t: T, n: number) => string }[] = [
  { of: /^(Read|NotebookRead)$/, say: (t, n) => (n === 1 ? t('read 1 file') : t('read {n} files', { n })) },
  { of: /^(Edit|Write|MultiEdit|NotebookEdit)$/, say: (t, n) => (n === 1 ? t('1 edit') : t('{n} edits', { n })) },
  { of: /^(Bash|BashOutput|KillShell)$/, say: (t, n) => (n === 1 ? t('1 command') : t('{n} commands', { n })) },
  { of: /^(Grep|Glob|LS|ToolSearch)$/, say: (t, n) => (n === 1 ? t('1 search') : t('{n} searches', { n })) },
  { of: /^(WebFetch|WebSearch)$/, say: (t, n) => (n === 1 ? t('1 web lookup') : t('{n} web lookups', { n })) },
  { of: /^(Task|Agent)$/, say: (t, n) => (n === 1 ? t('1 subagent') : t('{n} subagents', { n })) },
  { of: /./, say: (t, n) => (n === 1 ? t('1 more step') : t('{n} more steps', { n })) }
]

/** What a stretch of tools did, counted by kind in the order of KINDS. */
export function didLabel(t: T, steps: ChatStep[]): string {
  const counts = KINDS.map(() => 0)
  for (const s of steps) counts[KINDS.findIndex((k) => k.of.test(s.name))]! += 1
  const said = KINDS.flatMap((k, i) => (counts[i] === 0 ? [] : [k.say(t, counts[i]!)])).join(' · ')
  return said.charAt(0).toUpperCase() + said.slice(1)
}

const Message = memo(function Message({ m }: { m: ChatMessage }) {
  const t = useT()
  if (m.kind === 'cut') return <p className="ch-cut">{t('The conversation was summarised here')}</p>
  if (m.kind === 'agent') return <Markdown text={m.text} />
  if (m.kind === 'person')
    return (
      <div className="ch-me" role="article" aria-label={t('You@@speaker')}>
        {m.asked && <small>{m.asked}</small>}
        {m.text}
      </div>
    )
  const failed = m.steps.filter((s) => s.failed).length
  return (
    <details className="ch-did">
      <summary>
        {didLabel(t, m.steps)}
        {failed > 0 && <span className="bad">{failed === 1 ? t('1 failed') : t('{n} failed', { n: failed })}</span>}
      </summary>
      <ul>
        {m.steps.map((s, i) => (
          <li key={i} className={s.failed ? 'bad' : undefined}>
            <b>{s.name}</b> <code>{s.arg}</code>
            {s.failed && <span className="sr-only">{t('failed@@step')}</span>}
          </li>
        ))}
      </ul>
    </details>
  )
})

/** W1467: a work's conversation, followed while it is on screen. */
export function Chat({ id, doing, sent, onLanded, onTerminal }: { id: string; doing: string | null; sent: Sent[]; onLanded: (key: number) => void; onTerminal: () => void }) {
  const t = useT()
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  const [before, setBefore] = useState<string | null>(null)
  const [unreadable, setUnreadable] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)
  const [heard, setHeard] = useState('')
  const [again, setAgain] = useState(0)
  const box = useRef<HTMLDivElement>(null)
  const atEnd = useRef(true)
  /** Distance to the bottom to restore once an older page is above. */
  const hold = useRef<number | null>(null)
  const asking = useRef(false)

  useEffect(() => {
    const off = window.atril.chat.onNews((wid, news) => {
      if (wid !== id) return
      if ('messages' in news) {
        if (!atEnd.current) setUnread(true)
        const last = news.messages.findLast((m) => m.kind === 'agent')
        if (last?.kind === 'agent') setHeard(last.text)
        return setMessages((was) => {
          const next = [...(was ?? [])]
          for (const m of news.messages) {
            const at = next.findIndex((x) => x.id === m.id)
            if (at < 0) next.push(m)
            else next[at] = m
          }
          return next
        })
      }
      atEnd.current = true
      asking.current = false
      setUnread(false)
      setHeard('')
      if ('unreadable' in news.page) return setUnreadable(news.page.unreadable)
      setUnreadable(null)
      setMessages(news.page.messages)
      setBefore(news.page.more ? news.page.cursor : null)
    })
    window.atril.chat.follow(id)
    return () => {
      off()
      window.atril.chat.follow(null)
    }
  }, [id, again])

  const older = useCallback((): void => {
    if (before === null || asking.current) return
    asking.current = true
    void window.atril.chat
      .page(id, before)
      .then((page) => {
        // A new transcript came in the meantime: what was asked for is from the other one.
        if (!asking.current) return
        if ('unreadable' in page) return setUnreadable(page.unreadable)
        const el = box.current
        hold.current = el ? el.scrollHeight - el.scrollTop : null
        setMessages((was) => [...page.messages, ...(was ?? [])])
        setBefore(page.more ? page.cursor : null)
      })
      .finally(() => (asking.current = false))
  }, [id, before])

  const toEnd = useCallback((): void => {
    const el = box.current
    if (el) el.scrollTop = el.scrollHeight
    atEnd.current = true
    setUnread(false)
  }, [])

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    if (hold.current !== null) {
      el.scrollTop = el.scrollHeight - hold.current
      hold.current = null
    } else if (atEnd.current) el.scrollTop = el.scrollHeight
  }, [messages, sent, doing])

  // A card opening above, or a smaller window, must not leave the last message under the edge.
  useEffect(() => {
    const el = box.current
    if (!el || !window.ResizeObserver) return
    const ro = new ResizeObserver(() => {
      if (atEnd.current) el.scrollTop = el.scrollHeight
    })
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // W1474: each sent text gives way to the first message with it said since; the clock is the same Mac's.
  /** Messages that already stood for a sent text. */
  const taken = useRef(new Set<string>())
  const shown = useRef(0)
  useEffect(() => {
    for (const s of sent) {
      if (s.key > shown.current) {
        shown.current = s.key
        if (Date.now() - s.at < 1000) toEnd()
      }
      const since = (m: ChatMessage): boolean => Date.parse(m.at) >= s.at
      const landed = messages?.find((m) => m.kind === 'person' && since(m) && !taken.current.has(m.id) && same(m.text, s.text))
      if (landed) taken.current.add(landed.id)
      // Everything on screen is newer: its message is further up, in an earlier page.
      if (landed || (before !== null && messages?.[0] && since(messages[0]))) onLanded(s.key)
    }
  }, [sent, messages, before, onLanded, toEnd])

  const [, tick] = useState(0)
  useEffect(() => {
    const left = sent.map((s) => s.at + LATE_MS - Date.now()).filter((ms) => ms > 0)
    if (left.length === 0) return
    const timer = setTimeout(() => tick((n) => n + 1), Math.min(...left))
    return () => clearTimeout(timer)
  })

  const onScroll = (): void => {
    const el = box.current
    if (!el) return
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR
    if (atEnd.current) setUnread(false)
    if (el.scrollTop <= NEAR) older()
  }

  return (
    <section className="chat" aria-label={t('Conversation')}>
      <p className="sr-only" aria-live="polite">
        {heard}
      </p>
      <div className="ch-box" ref={box} onScroll={onScroll} tabIndex={0} role="group" aria-label={t('Messages')}>
        <div className="ch-in">
          {unreadable !== null ? (
            <Problem
              what={t('I cannot read this conversation.')}
              cant={t('The agent is not affected: it goes on in its terminal.')}
              fix={t('Open the terminal')}
              onFix={onTerminal}
              alt={t('Try again')}
              onAlt={() => setAgain((n) => n + 1)}
              detail={unreadable}
            />
          ) : (
            <>
              {before !== null && (
                <button type="button" className="btn ch-older" onClick={older}>
                  {t('Show earlier messages')}
                </button>
              )}
              {messages?.length === 0 && sent.length === 0 && <p className="ch-none">{t('Nothing said yet')}</p>}
              {messages?.map((m) => <Message key={m.id} m={m} />)}
              {sent.map((s) => (
                <div key={`s${s.key}`} className="ch-me" role="article" aria-label={t('You@@speaker')}>
                  {s.text}
                  {Date.now() - s.at < LATE_MS && <small>{t('Sending…')}</small>}
                </div>
              ))}
              {doing !== null && (
                <p className="ch-doing">
                  <i aria-hidden="true" />
                  <span>{doing}</span>
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {unread && (
        <button type="button" className="btn p ch-new" onClick={toEnd}>
          {t('New messages')}
        </button>
      )}
    </section>
  )
}
