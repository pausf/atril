import { Fragment, type ReactNode } from 'react'
import type { MrComment } from '../../preload/api'
import { piecesOf, type Change } from '../../preload/suggestion'
import { Markdown } from '../chat/Markdown'
import { ago } from '../flow/ActivityFeed'
import { useT } from '../ui'
import { Reactions, type OnReact } from './Reactions'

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

/** M63: what somebody wrote, with its format; `onQuote` offers «Citar» and `change` draws each change it proposes (M78). */
export function Comment({ c, author, onQuote, change, onReact }: { c: MrComment; author: string; onReact: OnReact; onQuote?: (() => void) | undefined; change?: ((x: Change, nth: number, of: number) => ReactNode) | undefined }) {
  const t = useT()
  const pieces = change ? piecesOf(c.body) : [{ text: c.body }]
  const changes = pieces.filter((p) => 'change' in p)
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
        {pieces.map((p, i) => ('change' in p ? <Fragment key={i}>{change!(p.change, changes.indexOf(p), changes.length)}</Fragment> : <Markdown key={i} text={p.text} plain />))}
        <Reactions c={c} onReact={onReact} />
      </div>
    </div>
  )
}
