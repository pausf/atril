import { Fragment, memo, useCallback, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { workLine } from '../../preload/activity-i18n'
import type { AgentState, ChatMessage, ChatPage, KeptMessage, OutPlaces } from '../../preload/api'
import { filesIn, nearer } from '../../preload/words'
import { Icon } from '../components/Icon'
import { Problem } from '../components/Problem'
import { useT, useUi } from '../ui'
import { hush } from './aloud'
import { Marks } from './Marks'
import { CodeLinks } from '../code/useCode'
import { setDraft } from '../given'
import { Links, MrLinks } from './Links'
import { Find, Keeping, light, type Goal, type GoTo } from './Find'
import { KeyCard, SignIn } from './Asks'
import { Background, GoalLine, Made } from './GoesOn'
import { Next } from './Next'
import { Places } from './Post'
import { Trials } from './Figures'
import { Markdown, pace } from './Markdown'
import { QaRun } from '../qa/QaRun'
import { LiveCard, useLive } from './Live'
import { useReports, type Pending } from '../qa/useReports'
import { backTo, GoBack, Moved, useBack } from './GoBack'
import { GivenFiles, Named, Shots } from './Shots'
import { Again, BoxTakes } from './Again'
import { Console } from './Console'
import { apart, countOf, didLabel } from './did'
import { TeamCard } from './Team'
import { Day, figures, Files, Who } from './Seen'
import { daysOf, halts, lastSaid, turnsOf } from './turns'
import { Event, Tunes } from './Event'
import { Cut, eventLabel } from './Happened'
import { useSubagentView } from '../flow/Subagents'

/** W1474: what the composer just sent, until the transcript has it. */
export interface Sent {
  key: number
  text: string
  /** When it was sent. */
  at: number
}
const LATE_MS = 10_000
const NEAR = 48
const NOBODY: ReadonlySet<string> = new Set()
const NOWHERE: OutPlaces = {}
/** The Mac's «reduce motion» is the switch for every effect here. */
const isCalm = (): boolean => window.matchMedia('(prefers-reduced-motion: reduce)').matches
const same = (a: string, b: string): boolean => a.replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()

const sizeOf = (el: HTMLElement): string => `${el.clientWidth} ${el.clientHeight}`

const copied = (text: string): Promise<boolean> => navigator.clipboard.writeText(text).then(() => true, () => false)

const Message = memo(function Message({ of, folder, m, live, going, runs, now }: { of: string; folder: string | undefined; m: ChatMessage; /** Arriving now; a stretch of tools, still growing. */ live: boolean; /** W1921: the stretch under way, that has not ended. */ going: boolean; /** Its commands without an answer go on. */ runs: boolean; /** W1677: it left the agent without going on, and nothing came after it. */ now: boolean }) {
  const t = useT()
  /** What the person chose for a stretch of tools; null until they press it. */
  const [chosen, setChosen] = useState<boolean | null>(null)
  const steps = useRef<HTMLUListElement>(null)
  // A long stretch scrolls inside itself: the newest step is the one to see.
  useLayoutEffect(() => {
    if (live && steps.current) steps.current.scrollTop = steps.current.scrollHeight
  }, [live, m])
  if (m.kind === 'cut') {
    return (
      <p className="ch-cut">
        <Cut tokens={m.tokens} />
      </p>
    )
  }
  if (m.kind === 'event') return <Event work={of} e={m} now={now} />
  if (m.kind === 'agent')
    return (
      <>
        <Trials value>
          <Markdown text={m.text} live={live} />
        </Trials>
        {!live && <Again work={of} id={m.id} at={m.at} who="agent" text={m.text} />}
        <Named workspaceId={of} message={m.id} text={m.text} />
        {!live && <Links text={m.text} />}
      </>
    )
  if (m.kind === 'person')
    return (
      <div className="ch-me" role="article" aria-label={t('You@@speaker')}>
        {m.asked && <small>{m.asked}</small>}
        <Said text={filesIn(m.text).words} />
        <GivenFiles workspaceId={of} message={m.id} text={m.text} />
        {m.shots && <Shots workspaceId={of} message={m.id} refs={m.shots} />}
        <Links text={filesIn(m.text).words} />
        <Again work={of} id={m.id} at={m.at} who={m.asked === undefined ? 'person' : 'answer'} text={m.text} />
      </div>
    )
  const { ran, rest } = apart(m.steps)
  const failed = rest.filter((s) => s.failed).length
  const open = chosen ?? live
  return (
    <>
      {rest.length > 0 && (
        <details className={`ch-did${live ? ' live' : ''}${going ? ' going' : ''}`} open={open}>
          <summary
            onClick={(e) => {
              e.preventDefault()
              setChosen(!open)
            }}
          >
            <span className="ch-kinds" aria-hidden="true">
              {countOf(t, rest).map((c) => (
                <span key={c.icon} title={c.words}>
                  <Icon name={c.icon} size={16} />
                  {c.n}
                </span>
              ))}
            </span>
            <span className="sr-only">{didLabel(t, rest)}</span>
            {failed > 0 && <span className="bad">{failed === 1 ? t('1 failed') : t('{n} failed', { n: failed })}</span>}
          </summary>
          <ul ref={steps}>
            {rest.map((s, i) => (
              <li key={i} className={s.failed ? 'bad' : undefined}>
                <b>{s.name}</b> <code>{folder ? nearer(s.arg, folder) : s.arg}</code>
                {s.failed && <span className="sr-only">{t('failed@@step')}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}
      <Console steps={ran} folder={folder} going={going} runs={runs} copy={copied} />
      {m.shots && <Shots workspaceId={of} message={m.id} refs={m.shots} />}
      <Made steps={m.steps} />
    </>
  )
})

/** W1601: the person's words as they wrote them, but for the code between fences. */
const Said = ({ text }: { text: string }) =>
  text.split(/\n?^(`{3,})[^`\n]*\n(?:([^]*?)\n)??\1[ \t]*$\n?/m).map((part, i) => (i % 3 === 1 ? null : i % 3 === 2 ? <pre key={i}>{part}</pre> : part))

/** W1487: it goes away under whoever pressed it, so the focus goes to the messages and not to nowhere. */
function Skip({ onSkip, onGone }: { onSkip: () => void; onGone: () => void }) {
  const t = useT()
  const button = useRef<HTMLButtonElement>(null)
  useLayoutEffect(() => {
    const el = button.current
    return () => {
      if (el && document.activeElement === el) onGone()
    }
  }, [onGone])
  return (
    <button type="button" ref={button} onClick={onSkip}>
      {t('Skip animation')}
    </button>
  )
}

/** W1467: a work's conversation, followed while it is on screen. */
export interface ChatQa extends Pending {
  onAll: () => void
  onWork: (id: string) => void
  /** W1515: the conversation stays mounted behind the other screens, and asks nothing from there. */
  shown: boolean
  /** W1703: the device under test is in front, beside the conversation or instead of it. */
  liveTab?: boolean
}
/** W1921: the same choice as in Settings, where it is missed. */
function Steps() {
  const t = useT()
  const { own, setOwn } = useUi()
  const less = own.steps === 'matters'
  return (
    <div className="ch-less" role="group" aria-label={t('Steps in the chat')}>
      <button type="button" aria-pressed={!less} onClick={() => setOwn({ ...own, steps: undefined })}>
        {t('All@@steps')}
      </button>
      <button type="button" aria-pressed={less} onClick={() => setOwn({ ...own, steps: 'matters' })}>
        {t('Only what matters')}
      </button>
    </div>
  )
}

const NO_QA: Pending = { pending: {}, setPending: () => undefined }

export function Chat({ id, waits = true, tunes = false, talk, folder, qa, doing, state, stopped = false, takes = true, sent, onSub, onLanded, onTerminal, find = 0, goTo, onFound }: { /** W1938: `needs-you` is for an answer, not the end of a turn. */ waits?: boolean; /** W1933: the card of its model is under it: neither a review nor a conversation without a task. */ tunes?: boolean; /** W1668: the message the search opens at; `n` is another each time. */ goTo?: (GoTo & { n: number }) | undefined; /** W1647: changes each time the search is asked for; 0, it is closed. */ find?: number; onFound?: () => void; id: string; /** W1556: it is a project's, not a work's. */ talk?: boolean | undefined; /** The work's, left out of what each step says. */ folder?: string; /** W1513: what a run in the conversation can do; none, no run. */ qa?: ChatQa | undefined; doing: string | null; /** As the hooks tell it; undefined until they do. */ state?: AgentState; /** Its subagents that had not ended were cut (F27). */ stopped?: boolean; /** W1619: the message box takes a message. */ takes?: boolean; sent: Sent[]; /** W1527: a subagent's row was pressed. */ onSub?: ((id: string) => void) | undefined; onLanded: (key: number) => void; onTerminal: () => void }) {
  const way = useContext(MrLinks)
  const { own } = useUi()
  const [places, setPlaces] = useState<OutPlaces>(NOWHERE)
  useEffect(() => {
    void window.atril.chat.places(id).catch(() => NOWHERE).then(setPlaces)
  }, [id, way])
  const t = useT()
  const [kept, setKept] = useState<KeptMessage[]>([])
  useEffect(() => void window.atril.chat.kept(id).then(setKept, () => undefined), [id, find])
  const keeping = useMemo(
    () => ({
      kept,
      keep: async (m: KeptMessage, on: boolean) => {
        const r = await window.atril.chat.keep(id, m, on).catch(() => ({ refused: 'disk' as const }))
        if ('refused' in r) return r.refused
        setKept(r.kept)
        return null
      }
    }),
    [id, kept]
  )
  const [goal, setGoal] = useState<Goal | null>(null)
  /** Where the search left the messages: they stay there until the person moves them. */
  const pinned = useRef<number | null>(null)
  const [messages, setMessages] = useState<ChatMessage[] | null>(null)
  const [before, setBefore] = useState<string | null>(null)
  const [unreadable, setUnreadable] = useState<string | null>(null)
  const [unread, setUnread] = useState(false)
  /** What a screen reader is told; `n` tells apart two answers with the same words. */
  const tell = useRef(t)
  tell.current = t
  const [heard, setHeard] = useState({ n: 0, text: '' })
  const [again, setAgain] = useState(0)
  /** W1486: the agent's messages being drawn word by word. */
  const [arriving, setArriving] = useState(NOBODY)
  const timers = useRef<ReturnType<typeof setTimeout>[]>([])
  const known = useRef(new Set<string>())
  /** Stretches of tools that came, or grew, as news. */
  const grew = useRef(new Set<string>())
  const settle = useCallback((): void => {
    timers.current.forEach(clearTimeout)
    timers.current = []
    setArriving(NOBODY)
  }, [])
  useEffect(() => settle, [settle])
  useEffect(() => {
    const said = (messages ?? []).flatMap((m) => (m.kind === 'person' && m.asked === undefined ? [filesIn(m.text).words] : []))
    // The same twice in a row is one step back.
    setDraft(id, { said: said.filter((s, i) => s !== '' && s !== said[i - 1]) })
  }, [id, messages])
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
        const why = news.messages.findLast((m) => halts(m) && !known.current.has(m.id))
        const fresh = news.messages.flatMap((m) => (m.kind === 'agent' && !known.current.has(m.id) ? [m] : []))
        const told = [...fresh.map((m) => m.text), ...(halts(why) ? [eventLabel(tell.current, why)] : [])]
        if (told.length > 0) setHeard((was) => ({ n: was.n + 1, text: told.join('\n') }))
        if (fresh.length > 0 && atEnd.current && !isCalm()) {
          setArriving((was) => new Set([...was, ...fresh.map((m) => m.id)]))
          for (const m of fresh) timers.current.push(setTimeout(() => setArriving((was) => new Set([...was].filter((x) => x !== m.id))), pace(m.text).ms))
        }
        for (const m of news.messages) {
          known.current.add(m.id)
          if (m.kind === 'did') grew.current.add(m.id)
        }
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
      setHeard({ n: 0, text: '' })
      settle()
      known.current = new Set('messages' in news.page ? news.page.messages.map((m) => m.id) : [])
      grew.current = new Set()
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
  }, [id, again, settle])

  /** Each time something is asked for; another number, and nobody waits for it. */
  const asked = useRef(0)
  /** The page before; with `to`, all of them until its message, drawn at once: one by one, 5,000 messages took 48 s. */
  const older = useCallback(async (to?: string): Promise<void> => {
    if (before === null || asking.current) return
    asking.current = true
    const mine = ++asked.current
    const got: ChatMessage[][] = []
    let cursor: string | null = before
    try {
      do {
        const page: ChatPage = await window.atril.chat.page(id, cursor)
        // A new transcript came in the meantime, or the search was closed: nobody waits for it.
        if (!asking.current || mine !== asked.current) return
        if ('unreadable' in page) return setUnreadable(page.unreadable)
        got.unshift(page.messages)
        cursor = page.more ? page.cursor : null
      } while (to !== undefined && cursor !== null && !got[0]!.some((m) => m.id === to))
      const el = box.current
      hold.current = el ? el.scrollHeight - el.scrollTop : null
      setMessages((was) => [...got.flat(), ...(was ?? [])])
      setBefore(cursor)
    } finally {
      if (mine === asked.current) asking.current = false
    }
  }, [id, before])

  // W1489: the stretch of tools under way is open; it folds only with the end on screen, so nobody reading further up is moved.
  const last = messages?.at(-1)
  const growing = doing !== null && last?.kind === 'did' && grew.current.has(last.id) ? last.id : null
  const lastDid = messages?.findLast((m) => m.kind === 'did')?.id
  const [openDid, setOpenDid] = useState<string | null>(null)
  const under = useRef(growing)
  under.current = growing
  useEffect(() => {
    if (atEnd.current) setOpenDid(growing)
  }, [growing])

  // W1490: only a turn seen ending says so.
  const [ended, setEnded] = useState(false)
  const wasState = useRef(state)
  useEffect(() => {
    if (state === 'done' && wasState.current === 'working') setEnded(true)
    else if (state !== 'done') setEnded(false)
    wasState.current = state
  }, [state])

  const [back, askBack] = useBack(id, state)
  const toBox = useCallback((): void => box.current?.focus({ preventScroll: true }), [])
  const toEnd = useCallback((): void => {
    const el = box.current
    if (el) el.scrollTop = el.scrollHeight
    atEnd.current = true
    pinned.current = null
    setUnread(false)
    setOpenDid(under.current)
  }, [])

  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    if (hold.current !== null) {
      el.scrollTop = el.scrollHeight - hold.current
      hold.current = null
    } else if (atEnd.current) el.scrollTop = el.scrollHeight
  }, [messages, sent, doing, openDid, ended, arriving, back])

  const onGo = useCallback((to: string, words: string): void => {
    settle()
    asking.current = false
    setGoal({ id: to, words, state: 'looking' })
  }, [settle])
  useLayoutEffect(() => {
    if (goTo) onGo(goTo.id, goTo.words)
  }, [goTo, onGo])
  // W1648: page after page until the message is there.
  useLayoutEffect(() => {
    if (goal?.state !== 'looking' || (messages === null && unreadable === null)) return
    // First: what was read is still here, and nothing of it is drawn.
    if (unreadable !== null) setGoal({ ...goal, state: 'gone' })
    else if (messages!.some((m) => m.id === goal.id)) setGoal({ ...goal, state: 'there' })
    else if (before === null) setGoal({ ...goal, state: 'gone' })
    else void older(goal.id)
  }, [goal, messages, before, unreadable, older])
  useLayoutEffect(() => {
    if (goal?.state !== 'there') return
    const el = box.current!
    const said = [...el.querySelectorAll<HTMLElement>('[data-message]')].find((x) => x.dataset['message'] === goal.id)!.nextElementSibling as HTMLElement
    said.tabIndex = -1
    // Before scrolling: it is what leaves room for the outline.
    said.classList.add('ch-found')
    said.scrollIntoView({ block: 'start' })
    said.focus({ preventScroll: true })
    atEnd.current = false
    pinned.current = el.scrollTop
    const off = light(said, goal.words)
    return () => {
      off()
      said.classList.remove('ch-found')
      said.removeAttribute('tabindex')
    }
  }, [goal])

  const size = useRef<string | null>(null)
  /** The person just folded or unfolded something: what they look at stays, even when that leaves the end behind. */
  const unfolded = useRef(false)
  // A card opening above, or a smaller window, must not leave the last message under the edge.
  useEffect(() => {
    const el = box.current
    if (!el || !window.ResizeObserver) return
    const ro = new ResizeObserver(() => {
      size.current = sizeOf(el)
      if (unfolded.current) atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR
      unfolded.current = false
      if (atEnd.current) el.scrollTop = el.scrollHeight
    })
    ro.observe(el)
    // A picture that comes, or that turns out not to exist, moves what is under it.
    ro.observe(el.firstElementChild!)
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
        settle()
        if (Date.now() - s.at < 1000) toEnd()
      }
      const since = (m: ChatMessage): boolean => Date.parse(m.at) >= s.at
      const landed = messages?.find((m) => m.kind === 'person' && since(m) && !taken.current.has(m.id) && same(m.text, s.text))
      if (landed) taken.current.add(landed.id)
      // Everything on screen is newer: its message is further up, in an earlier page.
      if (landed || (before !== null && messages?.[0] && since(messages[0]))) onLanded(s.key)
    }
  }, [sent, messages, before, onLanded, toEnd, settle])

  // W1513: the run goes where it happened: after the last message said before its time.
  const report = useReports(qa ? [id] : [], qa ?? NO_QA, qa?.shown)[id]
  const live = useLive(id, qa !== undefined && qa.shown !== false && !qa.liveTab)
  // W1920: it is not heard from behind another tab, the terminal or another section.
  const behind = qa?.shown === false
  useEffect(() => {
    if (behind) hush()
  }, [behind])
  const tested = qa && report && report.entries.length > 0 ? report : null
  /** After the last message said by then; null while that is further up, in a page not asked for. */
  const placeOf = (ms: number): number | null => {
    if (!messages) return null
    const i = messages.findLastIndex((m) => Date.parse(m.at) <= ms)
    return i >= 0 || before === null ? i : null
  }
  const runAt = tested ? placeOf(tested.at) : null
  // W1523: the hooks count whole seconds, so what was said within that one comes before.
  const subs = useSubagentView(id, stopped)
  const teamSince = subs ? Math.min(...subs.entries.map((e) => e.startedAt)) * 1000 : 0
  const teamAt = subs && onSub ? placeOf(teamSince + 999) : null
  const run = qa && tested && (
    <QaRun key="run" id={id} report={tested} {...qa}>
      <span className="qa-sp" />
      <button type="button" className="btn" onClick={qa.onAll}>
        {t('See all the tests')}
      </button>
    </QaRun>
  )

  // One flat list, so a run that changes place moves instead of starting again, with the focus it had.
  const all = messages ?? []
  const ways = backTo(all, back.at)
  const { files } = useContext(CodeLinks)
  const over = stopped || (state !== undefined && !['working', 'needs-you', 'paused'].includes(state))
  const turns = useMemo(() => turnsOf(messages ?? [], files ?? [], over, folder), [messages, files, over, folder])
  const days = daysOf(all, before === null)
  const cards: [number, number, ReactNode][] = []
  if (runAt !== null) cards.push([runAt, tested!.at, run])
  if (teamAt !== null) cards.push([teamAt, teamSince, <TeamCard key="team" view={subs!} on={qa?.shown !== false} onOpen={onSub!} />])
  const end = lastSaid(all)
  /** Something was sent since, and its line is not here yet. */
  const answered = sent.some((s) => s.at > Date.parse(end?.at ?? ''))
  const halt = halts(end) && !answered ? end : undefined
  const quiet = takes && state !== 'working' && !(state === 'needs-you' && waits)
  const doingNow = doing !== null && !halt ? workLine(doing, true, t) : null
  const byAgent = (m: ChatMessage | undefined): boolean => m?.kind === 'agent' || m?.kind === 'did'
  const cardAt = (i: number) => cards.findLast((c) => c[0] === i)
  /** A card of the day before goes before the day the message opens. */
  const dayAfter = (i: number): boolean => (cardAt(i - 1)?.[1] ?? NaN) < days.get(i)!
  /** What goes between a message and the one after it; before all, with -1. */
  const goesOn = state === 'working' || state === 'needs-you'
  /** W1921: a turn that is only steps nobody sees has no heading either. */
  const unseen = (i: number): boolean => {
    const m = all[i]!
    return own.steps === 'matters' && m.kind === 'did' && !m.shots && m.steps.every((s) => !s.failed) && !(goesOn && i === all.length - 1) && !byAgent(all[i + 1]) && !turns.cards.has(i)
  }
  const between = (i: number): ReactNode => {
    const next = all[i + 1]
    const card = cardAt(i)
    let who = i
    while (all[who]?.kind === 'event') who--
    const speaks = !byAgent(all[who]) && (card || (byAgent(next) && !unseen(i + 1)))
    return (
      <>
        {turns.cards.has(i) && <Files work={id} files={turns.cards.get(i)!} />}
        {days.has(i + 1) && !dayAfter(i + 1) && <Day day={days.get(i + 1)!} />}
        {speaks && <Who at={card ? card[1] : Date.parse(next!.at)} />}
      </>
    )
  }
  const rows: ReactNode[] = [
    <Fragment key="start">{between(-1)}</Fragment>,
    ...all.map((m, i) => (
      <Fragment key={m.id}>
        {dayAfter(i) && <Day day={days.get(i)!} />}
        {/* W1648: to find it by, whatever it is drawn as. */}
        <span hidden data-message={m.id} />
        <Message of={id} folder={folder} m={m} live={m.id === openDid || arriving.has(m.id)} going={goesOn && i === all.length - 1} runs={state === 'working' && m.id === lastDid} now={m === halt} />
        {ways.has(m.id) && <GoBack id={id} to={ways.get(m.id)!} onMoved={askBack} />}
        {between(i)}
      </Fragment>
    ))
  ]
  // From the end, so one does not move the other's place; in the same place the subagents go first.
  for (const [at, , card] of cards.sort((a, b) => b[0] - a[0])) rows.splice(at + 2, 0, card)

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
    // The browser moves what no longer fits before telling the change of size: nobody has scrolled.
    if (size.current !== null && size.current !== sizeOf(el)) return
    if (pinned.current !== null && Math.abs(el.scrollTop - pinned.current) <= 1) return
    pinned.current = null
    atEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight <= NEAR
    if (atEnd.current) {
      setUnread(false)
      setOpenDid(under.current)
    }
    if (el.scrollTop <= NEAR) older()
  }

  return (
    <Places.Provider value={places}>
    <Keeping.Provider value={keeping}>
    <section className="chat" aria-label={t('Conversation')}>
      {find > 0 && (
        <Find
          key={goTo?.n}
          id={id}
          asked={find}
          by={goTo?.words}
          goal={goal}
          onGo={onGo}
          onClose={() => {
            asking.current = false
            setGoal(null)
            onFound!()
            toBox()
          }}
        />
      )}
      <p className="sr-only" aria-live="polite">
        <span key={heard.n}>{heard.text}</span>
      </p>
      <div className="ch-box" ref={box} onScroll={onScroll} onClick={(e) => (unfolded.current = (e.target as Element).closest('summary') !== null)} tabIndex={0} role="group" aria-label={t('Messages')}>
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
                <button type="button" className="btn ch-older" onClick={() => void older()}>
                  {t('Show earlier messages')}
                </button>
              )}
              {messages?.length === 0 && sent.length === 0 && <p className="ch-none">{talk ? t('Ask about the project. Claude can only read here: when something has to change, turn it into a task.') : t('Nothing said yet')}</p>}
              <BoxTakes value={takes}>
                <Tunes value={tunes}>{rows}</Tunes>
                {live.live && !qa?.liveTab && <LiveCard key={id} id={id} {...live} live={live.live} />}
              </BoxTakes>
              {all.some((m) => m.kind === 'did') && <Steps />}
              {ended && (
                <p className="ch-end">
                  <Icon name="done" size={20} />
                  <b>{t('It has finished')}</b>
                  <small>{figures(t, turns.last)}</small>
                </p>
              )}
              <BoxTakes value={takes}>
              {sent.map((s) => (
                <div key={`s${s.key}`} className="ch-me" role="article" aria-label={t('You@@speaker')}>
                  <Said text={filesIn(s.text).words} />
                  <GivenFiles workspaceId={id} message={`sent ${s.key}`} text={s.text} />
                  {Date.now() - s.at < LATE_MS ? <small>{t('Sending…')}</small> : <Again work={id} id={String(s.key)} who="person" text={s.text} />}
                </div>
              ))}
              </BoxTakes>
              {back.undo !== null && <Moved id={id} undo={back.undo} onMoved={askBack} onGone={toBox} />}
              {(doingNow !== null || arriving.size > 0) && (
                <p className={arriving.size > 0 ? 'ch-doing talks' : 'ch-doing'}>
                  <i aria-hidden="true">
                    <i />
                    <i />
                    <i />
                  </i>
                  <span>{doingNow}</span>
                  {arriving.size > 0 && <Skip onSkip={settle} onGone={toBox} />}
                </p>
              )}
            </>
          )}
        </div>
      </div>
      {unreadable === null && messages && <Marks messages={messages} box={box} calm={isCalm} />}
      {unread && (
        <button type="button" className="btn p ch-new" onClick={toEnd}>
          {t('New messages')}
        </button>
      )}
      {!stopped && unreadable === null && messages && (
        <>
          <GoalLine work={id} messages={messages} state={state} takes={takes} />
          <Background work={id} last={messages.at(-1)?.id} state={state} takes={takes} />
          {tunes && !talk && !answered && (
            <>
              <SignIn work={id} messages={messages} quiet={quiet} />
              <KeyCard work={id} messages={messages} quiet={quiet} />
            </>
          )}
        </>
      )}
      {!unread && takes && unreadable === null && messages && !answered && <Next work={id} messages={messages} state={state} />}
    </section>
    </Keeping.Provider>
    </Places.Provider>
  )
}
