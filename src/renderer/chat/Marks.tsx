import { useEffect, useState, type RefObject } from 'react'
import type { ChatMessage } from '../../preload/api'
import { filesIn } from '../../preload/words'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

const FEWEST = 4
const MOST = 40
const LONG = 80

function nameOf(text: string): string {
  const { words, paths } = filesIn(text)
  return words.replace(/\s+/g, ' ').trim().slice(0, LONG) || paths.map((p) => p.split('/').at(-1)).join(', ')
}

/** W1922: what the person said, a mark each, at the edge of the conversation. */
export function Marks({ messages, box, calm }: { messages: ChatMessage[]; box: RefObject<HTMLDivElement | null>; calm: () => boolean }) {
  const t = useT()
  const mine = messages.flatMap((m) => (m.kind === 'person' && m.asked === undefined ? [m] : [])).slice(-MOST)
  const ids = mine.map((m) => m.id).join(' ')
  const [at, setAt] = useState<string>()
  const [told, setTold] = useState<string>()
  const placeOf = (id: string): Element => box.current!.querySelector(`[data-message="${CSS.escape(id)}"]`)!.nextElementSibling!
  useEffect(() => {
    const el = box.current!
    let frame = 0
    const look = (): void => {
      frame = 0
      const { top, height } = el.getBoundingClientRect()
      setAt(mine.findLast((m) => placeOf(m.id).getBoundingClientRect().top <= top + height / 2)?.id)
    }
    const soon = (): void => {
      frame ||= requestAnimationFrame(look)
    }
    look()
    el.addEventListener('scroll', soon)
    return () => {
      el.removeEventListener('scroll', soon)
      cancelAnimationFrame(frame)
    }
  }, [ids])
  if (mine.length < FEWEST) return null
  return (
    <div className="ch-rail">
      <nav aria-label={t('What you said')}>
        {mine.map((m) => (
          <button
            key={m.id}
            type="button"
            aria-label={nameOf(m.text)}
            aria-current={at === m.id || undefined}
            onMouseEnter={() => setTold(m.id)}
            onMouseLeave={() => setTold(undefined)}
            onFocus={() => setTold(m.id)}
            onBlur={() => setTold(undefined)}
            onClick={() => placeOf(m.id).scrollIntoView({ block: 'start', behavior: calm() ? 'auto' : 'smooth' })}
          >
            {told === m.id && (
              <span>
                <b>{nameOf(m.text)}</b>
                <small>{ago(t, Date.parse(m.at) / 1000, Date.now())}</small>
              </span>
            )}
          </button>
        ))}
      </nav>
    </div>
  )
}
