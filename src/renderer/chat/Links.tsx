import { createContext, useContext, useEffect, useMemo, useState } from 'react'
import type { LinkCard, MrLists } from '../../preload/api'
import { Icon } from '../components/Icon'
import { linksIn } from './Markdown'

/** W1642: the lists of MRs, for when they are read again, and the way into the screen of one. */
export const MrLinks = createContext<{ lists: MrLists | null; openMr: (url: string) => void }>({ lists: null, openMr: () => undefined })

const ICONS = { mr: 'mr', task: 'ticket', figma: 'link' } as const

/** W1642: under a message, what the links it draws are. */
export function Links({ text }: { text: string }) {
  const urls = useMemo(() => linksIn(text), [text])
  return urls.length === 0 ? null : <Cards urls={urls} />
}

function Cards({ urls }: { urls: string[] }) {
  const { lists, openMr } = useContext(MrLinks)
  const [cards, setCards] = useState<LinkCard[]>([])
  useEffect(() => {
    let live = true
    void window.atril.chat.links(urls).catch(() => []).then((c) => live && setCards(c))
    return () => {
      live = false
    }
  }, [urls, lists])
  if (cards.length === 0) return null
  return (
    <div className="ch-files ch-links">
      {cards.map((c) => (
        <button key={c.url} type="button" title={c.url} onClick={() => (c.here ? openMr(c.url) : void window.atril.chat.open(c.url))}>
          <Icon name={ICONS[c.kind]} size={16} />
          <b>{c.title ?? c.ref}</b>
          {c.title !== undefined && (
            <small>
              {c.ref}
              {c.state !== undefined && (
                <>
                  {' · '}
                  <span className={c.tone}>{c.state}</span>
                </>
              )}
            </small>
          )}
        </button>
      ))}
    </div>
  )
}
