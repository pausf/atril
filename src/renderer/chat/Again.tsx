import { createContext, useContext, useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { flushSync } from 'react-dom'
import { composerId } from '../components/AgentCard'
import { Icon } from '../components/Icon'
import { filesIn } from '../../preload/words'
import { addWords } from '../given'
import { useLocale, useT, type T } from '../ui'
import { hasVoice, hush, listen, read, readingNow } from './aloud'
import { saidIn } from './Markdown'
import { Keeping } from './Find'
import { isPending, mayClose, Places, Post } from './Post'

/** W1619: whether the message box takes a message now. By context: the messages are not drawn again for it. */
export const BoxTakes = createContext(true)
const SAID_MS = 2000
/** Around the words in their picture: less than what there is up to anything else. */
const AIR = 8
/** As main takes them (W1643). */
const MOST_SHARED = 100_000

/** W1617: what is selected inside the message before `row`, whole; '' when it goes out of it. */
function selectedBefore(row: Element): string {
  const s = window.getSelection()!
  if (!s.rangeCount) return ''
  const range = s.getRangeAt(0)
  if (!row.previousElementSibling!.contains(range.startContainer)) return ''
  // Three clicks on the last paragraph end at the start of what comes next, with nothing of it.
  const past = range.cloneRange()
  past.setStartAfter(row)
  return past.toString() ? '' : s.toString().replace(/^\n+|\s+$/g, '')
}
const quoted = (text: string): string => `${text.replace(/^/gm, '> ')}\n\n`

/** W1644: the part of a message inside the conversation's scrolling area, once in sight, and whether it is all of it. */
async function pictureOf(text: Element): Promise<{ whole: boolean } | null> {
  text.scrollIntoView({ block: 'nearest' })
  text.classList.add('ch-pic')
  try {
    // Two frames: the first draws it without its buttons, the second starts once it is on screen.
    await new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))
    const [m, area] = [text.getBoundingClientRect(), text.closest('.ch-box')!.getBoundingClientRect()]
    const [top, bottom] = [Math.max(m.top - AIR, area.top), Math.min(m.bottom + AIR, area.bottom)]
    const done = await window.atril.chat.picture({ x: m.left - AIR, y: top, width: m.width + 2 * AIR, height: bottom - top })
    // A point is the rounding of the screen.
    return done ? { whole: m.top >= area.top - 1 && m.bottom <= area.bottom + 1 } : null
  } catch {
    return null
  } finally {
    text.classList.remove('ch-pic')
  }
}

/** After what the box holds, with the caret at its end. */
export function toBox(work: string, words: string, paths: string[], t: T): void {
  flushSync(() => addWords(work, words, paths, t))
  const box = document.getElementById(composerId(work)) as HTMLTextAreaElement | null
  // From QA the conversation is still to be opened: it keeps the words.
  if (!box) return
  box.focus()
  box.scrollTop = box.scrollHeight
}

/** W1920: its key is the message's, in its work. */
function Aloud({ id, text }: { id: string; text: string }) {
  const t = useT()
  const locale = useLocale()
  const now = useSyncExternalStore(listen, readingNow)
  const can = useSyncExternalStore(listen, () => hasVoice(locale))
  useEffect(() => () => hush(id), [id])
  const on = now === id
  if (!can || saidIn(text).length === 0) return null
  const name = on ? t('Stop reading') : t('Read aloud')
  return (
    <button type="button" className={on ? 'on' : undefined} aria-label={name} title={name} onClick={() => (on ? hush() : read(id, saidIn(text), locale))}>
      <Icon name={on ? 'stopped' : 'aloud'} size={15} />
    </button>
  )
}

/** W1616–W1618: what can be done with a message already said. `answer`: the person's to a question. */
export function Again({ work, id, at, who, text }: { work: string; id: string; /** When it was said; none, it is still on its way. */ at?: string; who: 'agent' | 'person' | 'answer'; text: string }) {
  const t = useT()
  const takes = useContext(BoxTakes)
  const row = useRef<HTMLDivElement>(null)
  const [said, setSaid] = useState<{ text: string } | null>(null)
  const places = useContext(Places)
  const key = `${work} ${id}`
  const [posting, setPosting] = useState(isPending(key))
  const publish = useRef<HTMLButtonElement>(null)
  const close = (): void => {
    if (!mayClose(key)) return
    setPosting(false)
    publish.current?.focus()
  }
  useEffect(() => {
    if (!said) return
    const timer = setTimeout(() => setSaid(null), SAID_MS)
    return () => clearTimeout(timer)
  }, [said])
  const { words, paths } = who === 'agent' ? { words: text, paths: [] } : filesIn(text)
  const copy = (): void => void navigator.clipboard.writeText(words).then(() => setSaid({ text: t('Copied') }), () => setSaid({ text: t('It was not copied') }))
  const picture = async (): Promise<void> => {
    const r = await pictureOf(row.current!.previousElementSibling!)
    setSaid({ text: r === null ? t('It was not copied') : r.whole ? t('Copied') : t('Copied: only what fits on screen') })
  }
  const share = (e: { currentTarget: Element }): void => {
    const { x, y, width, height } = e.currentTarget.getBoundingClientRect()
    void window.atril.chat.share(text, { x, y, width, height }).catch(() => undefined).then((ok) => ok || setSaid({ text: t('It could not be shared') }))
  }
  const { kept, keep } = useContext(Keeping)
  const isKept = kept.some((k) => k.id === id)
  const toKeep = async (): Promise<void> => {
    const no = await keep({ id, at: at!, who: who === 'agent' ? 'agent' : 'person', text: words }, !isKept)
    if (no) setSaid({ text: no === 'full' ? t('No more fit: take one away') : t('It was not kept') })
  }
  const long = text.length > MOST_SHARED
  return (
    <>
    {/* A press would take away what is selected before it is quoted. */}
    <div className="ch-acts" ref={row} onMouseDown={(e) => e.preventDefault()}>
      <button type="button" aria-label={t('Copy the message')} title={t('Copy the message')} onClick={copy}>
        <Icon name="copy" size={15} />
      </button>
      {who === 'agent' && (
        <button type="button" aria-label={t('Quote')} title={t('Quote')} disabled={!takes} onClick={() => toBox(work, quoted(selectedBefore(row.current!) || text), paths, t)}>
          <Icon name="quote" size={15} />
        </button>
      )}
      {who === 'agent' && (
        <>
          <Aloud id={key} text={text} />
          <button type="button" aria-label={t('Copy as a picture')} title={t('Copy as a picture')} onClick={() => void picture()}>
            <Icon name="picture" size={15} />
          </button>
          <button type="button" aria-label={t('Share')} title={long ? t('It is too long to share') : t('Share')} disabled={long} onClick={share}>
            <Icon name="share" size={15} />
          </button>
          {(places.task ?? places.mr) !== undefined && (
            <button ref={publish} type="button" aria-label={t('Post…')} title={t('Post…')} aria-expanded={posting} onClick={() => (posting ? close() : setPosting(true))}>
              <Icon name="post" size={15} />
            </button>
          )}
        </>
      )}
      {who === 'person' && (
        <button type="button" aria-label={t('Write it again')} title={t('Write it again')} disabled={!takes} onClick={() => toBox(work, words, paths, t)}>
          <Icon name="again" size={15} />
        </button>
      )}
      {at !== undefined && (
        <button type="button" aria-label={t('Keep')} title={t('Keep')} aria-pressed={isKept} onClick={() => void toKeep()}>
          <Icon name="keep" size={15} />
        </button>
      )}
      <span role="status">{said?.text}</span>
    </div>
    {posting && (
      <Post
        work={work}
        id={key}
        text={text}
        onClose={close}
        onPosted={(place) => {
          close()
          setSaid({ text: t('Posted on {place}', { place }) })
        }}
      />
    )}
    </>
  )
}
