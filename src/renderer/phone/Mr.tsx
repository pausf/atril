import { useCallback, useContext, useEffect, useId, useRef, useState, type ReactNode } from 'react'
import type { ForgeId, MrActResult, MrComment, MrItem, MrPage, MrPageFile, MrPageLine, MrReply, MrScore, MrSuggestResult, MrThread, MrThreads } from '../../preload/api'
import type { PhoneMr } from '../../preload/phone'
import { Markdown, OpenWeb } from '../chat/Markdown'
import { ago } from '../flow/ActivityFeed'
import { levelName } from '../mr/Criticality'
import { criticalityOf } from '../mr/groups'
import { gapsOf } from '../mr/range'
import { useT } from '../ui'
import { Back } from './Back'
import { MacContext, whyNot } from './mac'
import { Look, type MrsRead } from './Mrs'
import { Group } from './Phone'
import { useDraft, useFresh, useGoing, useLanding, useStill, useTold } from './screen'
import { openWeb } from './Talk'

const GENERAL = 'general'
/** M60: what Claude is asked for a comment on no thread with; it is sent to the one above. */
const NEW = 'new'
type Good<X> = Exclude<X, { error: string }>
interface Seen {
  page?: Good<MrPage> | undefined
  said?: Good<MrThreads> | undefined
  at: number
  /** Why what was read last could not be, in the Mac's words. */
  unread: string[]
  failed: object | null
}
const goodOr = <X extends object>(now: X, was: Good<X> | undefined): Good<X> | undefined => ('error' in now ? was : (now as Good<X>))
const forgeName = (forge: ForgeId): string => (forge === 'github' ? 'GitHub' : 'GitLab')

/** PH29: one MR; `review`: it waits for the person's. */
export function Mr({ row, review, mrs, lost }: { row: MrItem; review: boolean; mrs: MrsRead; lost: (at: number) => ReactNode }) {
  const t = useT()
  const { ask } = useContext(MacContext)
  const { url, forge } = row
  const [{ page: code, said, at, unread, failed }, setSeen] = useState<Seen>({ at: 0, unread: [], failed: null })
  const [reading, setReading] = useState(false)
  /** What was sent, until the forge lists it. */
  const [sent, setSent] = useState<{ thread: string; comment: MrComment }[]>([])
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const read = useCallback(async (): Promise<void> => {
    setReading(true)
    const r = await ask<PhoneMr>('mr', url)
    setReading(false)
    if (!('ok' in r)) return setSeen((was) => ({ ...was, failed: r }))
    const { page, said } = r.ok
    // What cannot be read now does not take away what was.
    setSeen((was) => ({ page: goodOr(page, was.page), said: goodOr(said, was.said), at: Date.now(), unread: [page, said].flatMap((x) => ('error' in x ? [x.error] : [])), failed: null }))
  }, [ask, url])
  useFresh(true, at, () => void read())
  /** The Mac only knows those of its last listing: one it does not is looked for there first. */
  const again = async (listed: boolean): Promise<void> => {
    if (listed) await mrs.read()
    await read()
  }
  const threads = said?.threads
  const saidIn = (id: string): MrComment[] => {
    const there = threads?.find((th) => th.id === id)?.comments ?? []
    return [...there, ...sent.filter((s) => s.thread === id && !there.some((c) => c.id === s.comment.id)).map((s) => s.comment)]
  }
  /** Where each came when it was first seen: answering one does not take it from under the person's eyes. */
  const places = useRef(new Map<string, number>())
  const lines = threads?.filter((th) => th.id !== GENERAL) ?? []
  for (const th of lines) if (!places.current.has(th.id)) places.current.set(th.id, th.resolved ? 2 : th.yourTurn ? 0 : 1)
  lines.sort((a, b) => places.current.get(a.id)! - places.current.get(b.id)!)
  const reply = (id: string) => ({ url, id, onSent: (comment: MrComment) => setSent((was) => [...was, { thread: id, comment }]), onLanded: () => void read() })
  const score = mrs.got?.scores[url]
  return (
    <div className="ph-talk">
      <header className="ph-top">
        <Back />
        <div>
          <h1>{row.title}</h1>
          <p>{[row.project, row.author].join(' · ')}</p>
        </div>
        <Look busy={reading} onLook={() => void again(unread.length > 0)} />
      </header>
      <main ref={box} onClickCapture={still}>
        <OpenWeb.Provider value={openWeb}>
          {failed || unread.length > 0 ? (
            <div role="alert" className="ph-lost">
              {failed ? whyNot(t, failed, t('Your Mac did not answer. Try again.')) : [...new Set(unread)].map((why) => <p key={why}>{why}</p>)}
            </div>
          ) : (
            lost(at)
          )}
          {!at && reading && <p className="ph-none">{t('Reading…')}</p>}
          {code?.about?.body.trim() && (
            <div className="ph-about">
              <Markdown text={code.about.body} plain />
            </div>
          )}
          {score && <Score score={score} />}
          {lines.length > 0 && (
            <Group name={t('Threads')}>
              {lines.map((th) => (
                <Thread key={th.id} th={th} comments={saidIn(th.id)} files={code?.files ?? []} reply={reply(th.id)} />
              ))}
            </Group>
          )}
          {threads && (
            <Group name={t('Conversation')}>
              {saidIn(GENERAL).map((c) => (
                <article key={c.id} className="ph-work">
                  <Comment c={c} />
                </article>
              ))}
              <Reply {...reply(GENERAL)} label={t('Write a comment')} always />
            </Group>
          )}
          {said?.more && <p className="ph-none">{t('There are more: open them on {forge}', { forge: forgeName(forge) })}</p>}
          {code && (
            <Group name={t('Files')}>
              {code.cut && <p className="ph-none">{t('Too large to show here: open it in {forge}', { forge: forgeName(forge) })}</p>}
              {code.files.map((f) => (
                <File key={f.path} f={f} forge={forge} />
              ))}
            </Group>
          )}
        </OpenWeb.Provider>
      </main>
      {review && code?.head && <Approve url={url} head={code.head} approved={!!code.approved} busy={reading} onLook={() => again(true)} onLanded={() => void read()} />}
    </div>
  )
}

function Score({ score }: { score: MrScore }) {
  const t = useT()
  return (
    <article className="ph-work">
      <h3>{levelName(t)[criticalityOf(score)!]}</h3>
      <p>{score.ai.what}</p>
      <p>{score.ai.why}</p>
    </article>
  )
}

function Comment({ c }: { c: MrComment }) {
  const t = useT()
  return (
    <div className="ph-said">
      <p>
        <b>{c.author}</b> <small>{ago(t, Date.parse(c.at) / 1000, Date.now())}</small>
      </p>
      <Markdown text={c.body} plain />
    </div>
  )
}

const SIGN: Record<MrPageLine['kind'], string> = { added: '+', removed: '−', context: ' ' }
const Code = ({ lines, gaps }: { lines: MrPageLine[]; gaps?: Set<number> }) => (
  <pre className="ph-code">
    {lines.map((l, i) => (
      <span key={i} className={gaps?.has(i) ? `${l.kind} gap` : l.kind}>
        {SIGN[l.kind] + l.text}
      </span>
    ))}
  </pre>
)

/** The line a thread is about and the two before it, when they are in the diff. */
function near(files: MrPageFile[], th: MrThread): MrPageLine[] {
  const f = th.outdated ? undefined : files.find((x) => x.path === th.file || x.oldPath === th.file)
  const i = f ? f.lines.findIndex((l) => (th.side === 'old' ? l.kind !== 'added' && l.old === th.line : l.new === th.line)) : -1
  if (i < 0) return []
  const cut = Math.max(0, i - 2, ...[...gapsOf(f!.lines)].filter((g) => g <= i))
  return f!.lines.slice(cut, i + 1)
}

function Thread({ th, comments, files, reply }: { th: MrThread; comments: MrComment[]; files: MrPageFile[]; reply: ReplyTo }) {
  const t = useT()
  const id = useId()
  const [open, setOpen] = useState(!th.resolved)
  const place = th.line === undefined ? (th.file ?? t('General')) : `${th.file}:${th.line}`
  const about = near(files, th)
  return (
    <article className={th.yourTurn && !th.resolved ? 'ph-work you' : 'ph-work'} aria-labelledby={id}>
      <h3>
        {th.resolved ? (
          <button type="button" id={id} className="ph-open" aria-expanded={open} onClick={() => setOpen(!open)}>
            {place}
          </button>
        ) : (
          <span id={id}>{place}</span>
        )}
        {(th.resolved || th.yourTurn) && <small>{th.resolved ? t('Resolved') : t('Your turn to reply')}</small>}
      </h3>
      {open && (
        <>
          {about.length > 0 ? <Code lines={about} /> : th.code && <pre className="ph-code">{th.code}</pre>}
          {comments.map((c) => (
            <Comment key={c.id} c={c} />
          ))}
          <Reply {...reply} label={t('Reply')} />
        </>
      )}
    </article>
  )
}

interface ReplyTo {
  url: string
  /** The thread's. */
  id: string
  onSent: (comment: MrComment) => void
  onLanded: () => void
}
/** PH30, PH31: an answer, in the person's words or in Claude's; `always`: the box is there with nothing written. */
function Reply({ url, id, label, always, onSent, onLanded }: ReplyTo & { label: string; always?: boolean }) {
  const t = useT()
  const { ask } = useContext(MacContext)
  const [text, setText] = useDraft(`mr ${url} ${id}`)
  /** What the person had before Claude wrote over it, and what Claude wrote. */
  const [over, setOver] = useDraft(`mr ${url} ${id} mine`)
  const [mine, written] = (over ? JSON.parse(over) : []) as [string?, string?]
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLTextAreaElement>(null)
  const [sending, send] = useGoing(`reply ${url} ${id}`)
  const [writing, write] = useGoing(`suggest ${url} ${id}`)
  const [failed, setFailed] = useTold(`reply ${url} ${id}`)
  const busy = sending || writing
  useLanding(sending, onLanded)
  const post = async (): Promise<void> => {
    setFailed('')
    const r = await send(() => ask<MrReply>('reply', url, id, text.trim()))
    const got = 'ok' in r ? r.ok : r
    if ('comment' in got) {
      setText('')
      setOver('')
      setOpen(false)
      onSent(got.comment)
    } else setFailed(whyNot(t, got, t('Your Mac did not answer: I do not know whether it arrived.')))
  }
  const suggest = async (): Promise<void> => {
    setFailed('')
    // Changed since, what Claude wrote is the person's.
    const hint = mine !== undefined && text === written ? mine : text
    const r = await write(() => ask<MrSuggestResult>('suggest', url, id === GENERAL ? NEW : id, hint))
    const got = 'ok' in r ? r.ok : r
    if ('text' in got) {
      setOver(JSON.stringify([hint, got.text]))
      setText(got.text)
    } else setFailed(whyNot(t, got, t('Your Mac did not answer. Try again.')))
  }
  const boxed = always || open || busy || !!text || !!over
  return (
    <div className="ph-reply">
      {boxed && (
        <textarea
          ref={box}
          aria-label={label}
          placeholder={label}
          rows={text ? 4 : 2}
          value={text}
          readOnly={busy}
          autoFocus={open}
          onChange={(e) => {
            setText(e.target.value)
            setFailed('')
          }}
        />
      )}
      <div className="ph-two">
        {boxed ? (
          <button type="button" className="ph-b main" disabled={busy || !text.trim()} onClick={() => void post()}>
            {sending ? t('Sending…') : t('Send')}
          </button>
        ) : (
          <button type="button" className="ph-b" onClick={() => setOpen(true)}>
            {t('Reply@@verb')}
          </button>
        )}
        <button type="button" className="ph-b" disabled={busy} onClick={() => void suggest()}>
          {writing ? t('Writing…') : boxed ? t('Let the AI write it') : t('Let the AI reply')}
        </button>
      </div>
      {mine !== undefined && !busy && (
        <button
          type="button"
          className="ph-b"
          onClick={() => {
            setText(mine)
            setOver('')
            setOpen(true)
            box.current!.focus()
          }}
        >
          {t('Back to mine')}
        </button>
      )}
      {failed && (
        <p role="alert" className="ph-failed">
          {failed}
        </p>
      )}
    </div>
  )
}

function File({ f, forge }: { f: MrPageFile; forge: ForgeId }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  const count = <small>{`+${f.added} −${f.removed}`}</small>
  return (
    <article className="ph-work ph-file">
      <h3>
        {f.lines.length > 0 ? (
          <button type="button" className="ph-open" aria-expanded={open} onClick={() => setOpen(!open)}>
            {f.path}
          </button>
        ) : (
          <span>{f.path}</span>
        )}
        {count}
      </h3>
      {(f.cut || f.tooLarge) && <p>{t('Too large to show here: open it in {forge}', { forge: forgeName(forge) })}</p>}
      {open && <Code lines={f.lines} gaps={gapsOf(f.lines)} />}
    </article>
  )
}

/** PH32. */
function Approve({ url, head, approved, busy, onLook, onLanded }: { url: string; head: string; approved: boolean; busy: boolean; onLook: () => Promise<void>; onLanded: () => void }) {
  const t = useT()
  const { ask } = useContext(MacContext)
  /** The commit the question was asked for: with another on screen it is no longer asked. */
  const [asked, setAsked] = useState('')
  if (asked && asked !== head) setAsked('')
  const [done, setDone] = useTold(`approved ${url}`)
  const [failed, setFailed] = useTold(`approve ${url}`)
  const box = useRef<HTMLElement>(null)
  const still = useStill(box)
  const pressed = useRef(false)
  // What was pressed goes with its press: the focus stays in here.
  useEffect(() => {
    if (pressed.current && document.activeElement === document.body) (box.current!.querySelector<HTMLElement>('button:enabled') ?? box.current!).focus()
  })
  const [sending, send] = useGoing(`approve ${url}`)
  useLanding(sending, onLanded)
  const approve = async (): Promise<void> => {
    setAsked('')
    const r = await send(() => ask<MrActResult>('approve', url, head))
    const got = 'ok' in r ? r.ok : r
    if ('done' in got) setDone(head)
    else setFailed(whyNot(t, got, t('Your Mac did not answer: I do not know whether it arrived.')))
  }
  let shown: ReactNode
  if (approved || done) shown = <p role="status">{t('Approved@@mr')}</p>
  else if (failed)
    shown = (
      <>
        <p role="alert">{failed}</p>
        <button type="button" className="ph-b" disabled={busy} onClick={() => void onLook().then(() => setFailed(''))}>
          {t('Check again')}
        </button>
      </>
    )
  else if (asked)
    shown = (
      <>
        <p>{t('Everybody will see it.')}</p>
        <div className="ph-two">
          <button type="button" className="ph-b" onClick={() => setAsked('')}>
            {t('Cancel')}
          </button>
          <button type="button" className="ph-b main" onClick={() => void approve()}>
            {t('Yes, approve')}
          </button>
        </div>
      </>
    )
  else
    shown = (
      <button type="button" className="ph-b main" disabled={sending} onClick={() => setAsked(head)}>
        {sending ? t('Sending…') : t('Approve')}
      </button>
    )
  return (
    <footer
      ref={box}
      tabIndex={-1}
      className="ph-foot"
      onClickCapture={(e) => {
        pressed.current = true
        still(e)
      }}
    >
      {shown}
    </footer>
  )
}
