import { useEffect, useRef, useState } from 'react'
import type { Spend, WorkspaceView } from '../preload/api'
import { useLocale, useT } from './ui'

const POLL_MS = 60_000
const TOP = 5

/** W1519: today's tokens, and on what they went. */
export function SpendCard({ works, onOpen }: { works: WorkspaceView[]; onOpen: (id: string) => void }) {
  const t = useT()
  const locale = useLocale()
  const [spend, setSpend] = useState<{ today: Spend; week: Spend } | null>(null)
  const [open, setOpen] = useState(false)
  const [span, setSpan] = useState<'today' | 'week'>('today')
  const root = useRef<HTMLSpanElement>(null)
  const button = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    let live = true
    const read = (): void => void window.atril.cost.spend().then((s) => live && setSpend(s), () => undefined)
    read()
    const timer = setInterval(read, POLL_MS)
    return () => {
      live = false
      clearInterval(timer)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent): void => {
      if (e.key !== 'Escape') return
      setOpen(false)
      button.current?.focus()
    }
    const onDown = (e: MouseEvent): void => {
      if (!root.current?.contains(e.target as Node)) setOpen(false)
    }
    document.addEventListener('keydown', onKey)
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('mousedown', onDown)
    }
  }, [open])

  if (!spend) return null
  const short = (n: number): string => new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(n)
  const total = (s: Spend): number => s.reread + s.fresh + s.written
  const s = spend[span]
  const rest = s.works.slice(TOP).reduce((n, w) => n + w.tokens, 0)
  const most = Math.max(s.works[0]?.tokens ?? 0, rest)
  const kinds: [string, string, number][] = [
    [t('Going over the conversation'), t('Each time it answers it reads again what was said. The cheapest.'), s.reread],
    [t('Reading new things'), t('Your code, your messages and what the commands print.'), s.fresh],
    [t('Writing'), t('What it tells you, what it thinks and the code. The dearest.'), s.written]
  ]
  const usd = s.usd === null ? null : s.usd.toLocaleString(locale, { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  const row = (key: string, name: string, tokens: number, id?: string) => (
    <li key={key}>
      {id !== undefined && works.some((w) => w.id === id) ? (
        <button
          type="button"
          className="linklike"
          title={name}
          onClick={() => {
            setOpen(false)
            onOpen(id)
          }}
        >
          {name}
        </button>
      ) : (
        <span title={name}>{name}</span>
      )}
      <span className="spend-bar" aria-hidden="true">
        <i style={{ width: `${(100 * tokens) / most}%` }} />
      </span>
      <b>{short(tokens)}</b>
    </li>
  )
  return (
    <span className="spend" ref={root}>
      <button ref={button} type="button" className="btn" aria-haspopup="dialog" aria-expanded={open} onClick={() => (setSpan('today'), setOpen(!open))}>
        {t('Today {n} tokens', { n: short(total(spend.today)) })}
      </button>
      {open && (
        <div className="spend-card" role="dialog" aria-label={t('What the tokens went on')}>
          <div className="seg" role="group" aria-label={t('Period')}>
            <button type="button" aria-pressed={span === 'today'} onClick={() => setSpan('today')}>
              {t('Today@@spend')}
            </button>
            <button type="button" aria-pressed={span === 'week'} onClick={() => setSpan('week')}>
              {t('7 days')}
            </button>
          </div>
          {total(s) === 0 ? (
            <p className="empty">{t('Nothing yet@@spend')}</p>
          ) : (
            <>
              <p className="spend-sum">
                <b>{short(total(s))}</b> {t('tokens')}
                {usd !== null && <small>{t('{usd} $ if you paid for them loose; with your plan they are already paid', { usd })}</small>}
                {s.unpriced && <small>{t('without the models whose price I do not know')}</small>}
              </p>
              <h3>{t('What the tokens went on')}</h3>
              <div className="spend-kinds" aria-hidden="true">
                {kinds.map(([name, , n], i) => (
                  <i key={name} className={`k${i}`} style={{ flexGrow: n }} />
                ))}
              </div>
              <ul className="spend-legend">
                {kinds.map(([name, what, n], i) => (
                  <li key={name}>
                    <i className={`k${i}`} aria-hidden="true" />
                    <span>
                      {name}
                      <small>{what}</small>
                    </span>
                    <b>{short(n)}</b>
                  </li>
                ))}
              </ul>
              <h3>{t('By task')}</h3>
              <ul className="spend-works">
                {s.works.slice(0, TOP).map((w, i) => row(w.id ?? `closed ${i}`, w.name, w.tokens, w.id))}
                {rest > 0 && row('rest', t('The rest@@spend'), rest)}
              </ul>
            </>
          )}
          <p className="hint2">{t("Only Atril's tasks. What you use of Claude outside also counts in your plan, and is not here.")}</p>
        </div>
      )}
    </span>
  )
}
