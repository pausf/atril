import { createContext, useContext, useEffect, useLayoutEffect, useRef, useState } from 'react'
import type { ChatFinds, ChatFound, KeptMessage } from '../../preload/api'
import { flat, fold } from '../../preload/words'
import { useLocale, useT, useUi } from '../ui'

const PAUSE_MS = 200
const START = 120

/** W1649: what is kept of the work, and how to keep; `keep` answers why it could not. */
export const Keeping = createContext<{ kept: KeptMessage[]; keep: (m: KeptMessage, on: boolean) => Promise<'full' | 'disk' | null> }>({ kept: [], keep: async () => 'disk' })

/** W1648: the message to go to. */
export interface Goal {
  id: string
  words: string
  state: 'looking' | 'there' | 'gone'
}

/** W1668: a message to go to that was found elsewhere: in which work, and by which words. */
export interface GoTo {
  of: string
  id: string
  words: string
}

/** Marks the words where the text has them in one piece, changing nothing of what is drawn; answers how to take it off. */
export function light(el: Element, words: string): () => void {
  const sought = fold(flat(words))
  const texts = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
  while (sought && texts.nextNode()) {
    const node = texts.currentNode as Text
    // An accent on its own is one more character: it looks the same joined.
    node.data = node.data.normalize('NFC')
    const from = fold(node.data).indexOf(sought)
    if (from < 0) continue
    const range = new Range()
    range.setStart(node, from)
    range.setEnd(node, from + sought.length)
    CSS.highlights.set('found', new Highlight(range))
    break
  }
  return () => void CSS.highlights.delete('found')
}

/** W1647, W1650: the box over the conversation. `asked` changes each time it is asked for. */
export function Find({ id, asked, by = '', goal, onGo, onClose }: { id: string; asked: number; /** What it opens with. */ by?: string | undefined; goal: Goal | null; onGo: (id: string, words: string) => void; onClose: () => void }) {
  const t = useT()
  const { own } = useUi()
  const locale = useLocale()
  const { kept, keep } = useContext(Keeping)
  const [words, setWords] = useState(by)
  const [got, setGot] = useState<{ of: string; finds: ChatFinds | null } | null>(null)
  const [refused, setRefused] = useState(false)
  const box = useRef<HTMLInputElement>(null)
  useLayoutEffect(() => {
    box.current!.focus()
    box.current!.select()
  }, [asked])
  const sought = flat(words)
  const searching = sought.length > 1
  useEffect(() => {
    if (!searching) return
    let live = true
    const timer = setTimeout(() => {
      void window.atril.chat
        .find(id, sought)
        .catch((e: unknown): ChatFinds => ({ unreadable: String(e) }))
        .then((finds) => live && setGot({ of: sought, finds }))
    }, PAUSE_MS)
    return () => {
      live = false
      clearTimeout(timer)
    }
  }, [id, sought, searching])
  const finds = got?.of === sought ? got.finds : null
  const found = finds && 'found' in finds ? finds.found : []
  const list: ChatFound[] = searching ? found : kept.map((k) => ({ ...k, before: flat(k.text).slice(0, START), match: '', after: '' }))

  const told = (): string => {
    if (goal?.state === 'looking') return t('Looking for it…')
    // Of a row that is here, or of the words it was found by: with others it is no longer what was asked.
    if (goal?.state === 'gone' && ((searching && goal.words === sought) || list.some((m) => m.id === goal.id))) return t('That message is no longer in the conversation')
    if (refused) return t('It was not kept')
    if (!searching) return kept.length === 0 ? t('What you keep will be here') : ''
    if (!finds) return t('Searching…')
    if ('unreadable' in finds) return t('I cannot read this conversation.')
    if (found.length === 0) return t('Nobody has said that here')
    return finds.more ? t('There is more: write something more precise') : ''
  }
  const drop = async (m: KeptMessage): Promise<void> => {
    // Its row goes away under whoever pressed it.
    box.current!.focus()
    setRefused((await keep(m, false)) !== null)
  }
  return (
    <div
      className="fi"
      role="search"
      onKeyDown={(e) => {
        if (e.key === 'Escape') onClose()
      }}
    >
      <div className="fi-top">
        <input ref={box} type="search" aria-label={t('Search in the conversation')} placeholder={t('Search in the conversation')} value={words} maxLength={200} onChange={(e) => {
            setWords(e.target.value)
            setRefused(false)
          }} />
        <button type="button" className="btn" onClick={onClose}>
          {t('Close')}
        </button>
      </div>
      <p role="status">{told()}</p>
      {list.length > 0 && (
        <ul>
          {list.map((m) => {
            const mine = goal?.id === m.id
            const copy = searching ? undefined : kept.find((k) => k.id === m.id)
            return (
              <li key={m.id}>
                <button type="button" className="fi-row" aria-current={mine || undefined} onClick={() => onGo(m.id, searching ? sought : '')}>
                  <b>{m.who === 'agent' ? (own.claude ?? 'Claude') : t('You@@speaker')}</b>
                  {m.at && <time>{new Date(m.at).toLocaleString(locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</time>}
                  <span>
                    {m.before}
                    {m.match && <mark>{m.match}</mark>}
                    {m.after}
                  </span>
                </button>
                {copy && (
                  <button type="button" className="btn" onClick={() => void drop(copy)}>
                    {t('Remove')}
                  </button>
                )}
                {copy && mine && goal.state === 'gone' && <p className="fi-whole">{copy.text}</p>}
              </li>
            )
          })}
        </ul>
      )}
    </div>
  )
}
