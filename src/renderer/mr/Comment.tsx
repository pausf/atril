import type { MrComment } from '../../preload/api'
import { Markdown } from '../chat/Markdown'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'

const TONES = 8
/** M63: one of the eight tones, the same for a name always. */
export const toneOf = (name: string): number => [...name].reduce((n, c) => (n * 31 + c.codePointAt(0)!) % 9973, 0) % TONES

export function Person({ name }: { name: string }) {
  return (
    <span className={`mr-who tone-${toneOf(name)}`} aria-hidden="true">
      {[...name][0]?.toUpperCase()}
    </span>
  )
}

/** M63: what somebody wrote, with its format; `onQuote` offers «Citar». */
export function Comment({ c, author, onQuote }: { c: MrComment; author: string; onQuote?: (() => void) | undefined }) {
  const t = useT()
  return (
    <div className="mr-comment">
      <Person name={c.author} />
      <div>
        <p className="mr-said">
          <span className="who">{c.author}</span>
          {c.author === author && <span className="tag">{t('Author')}</span>}
          <span className="age">{ago(t, Date.parse(c.at) / 1000, Date.now())}</span>
          {onQuote && (
            <button type="button" className="linklike" onClick={onQuote}>
              {t('Quote')}
            </button>
          )}
        </p>
        <Markdown text={c.body} plain />
      </div>
    </div>
  )
}
