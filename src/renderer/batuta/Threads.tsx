import { useCallback, useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react'
import { placeOf, type Talk, type Hold } from './talks'

/** A message that left: which projects got it; `n` tells one from the next. */
export interface Sent {
  n: number
  to: string[]
}

/** W1874: the middle of the baton's disc. */
interface Podium {
  x: number
  y: number
}

interface Thread {
  to: string
  /** Its way from the box to the foot of the column. */
  d: string
  /** What the column asks for, that tints it. */
  kind: string | undefined
  /** From there to each small card, and from what is over them. */
  twigs: string[]
  nodes: [number, number][]
}

/** From the box to the foot of each column on screen and on to its small cards, told from the boxes of the drawing's own parent. */
function measure(root: Element): Thread[] {
  const all = root.getBoundingClientRect()
  const at = (el: Element): { x: number; top: number; bottom: number } => {
    const b = el.getBoundingClientRect()
    return { x: Math.round(b.left + b.width / 2 - all.left), top: Math.round(b.top - all.top), bottom: Math.round(b.bottom - all.top) }
  }
  const box = at(root.querySelector('[data-thread="box"]')!)
  return [...root.querySelectorAll<HTMLElement>('[data-col]')].flatMap((col) => {
    const c = at(col)
    if (c.x < 0 || c.x > all.width) return []
    const mid = Math.round((box.top + c.bottom) / 2)
    const cards = [...col.querySelectorAll('.bt-sub')].map(at).filter((s) => s.top < c.bottom - 12 && s.bottom > c.top)
    // Scrolled away, they leave from the column's top.
    const over = Math.max(c.top, ...[...col.querySelectorAll('.bt-head, .bt-note')].map((el) => at(el).bottom))
    const twigs = cards.flatMap((s) => {
      const bend = Math.min(40, Math.round((s.top - over) * 0.6))
      const out = `M${c.x} ${over}C${c.x} ${over + bend} ${s.x} ${s.top - bend} ${s.x} ${s.top}`
      return [
        ...(s.top > over ? [out] : []),
        ...(s.bottom < c.bottom ? [`M${s.x} ${s.bottom}C${s.x} ${Math.min(c.bottom, s.bottom + 46)} ${c.x} ${c.bottom - 24} ${c.x} ${c.bottom}`] : [])
      ]
    })
    if (cards.length === 0 && over < c.bottom) twigs.push(`M${c.x} ${over}V${c.bottom}`)
    const kind = ['failed', 'question', 'permission'].find((k) => col.querySelector(`.ask[data-kind='${k}']`))
    const nodes: [number, number][] = [[c.x, c.bottom], ...(over < c.bottom ? [[c.x, over] as [number, number]] : []), ...cards.filter((s) => s.top > over).map((s): [number, number] => [s.x, s.top])]
    return [{ to: col.dataset['col']!, d: `M${box.x} ${box.top}C${box.x} ${mid} ${c.x} ${mid} ${c.x} ${c.bottom}`, kind, twigs, nodes }]
  })
}

/** The disc keeps its room over the box; the baton itself is drawn with the threads that leave from it. */
function place(root: Element): Podium {
  const [all, b] = [root.getBoundingClientRect(), root.querySelector('[data-thread="box"]')!.getBoundingClientRect()]
  return { x: Math.round(b.left + b.width / 2 - all.left), y: Math.round(b.top + b.height / 2 - all.top) }
}

/** W1848: the least that makes each column fit; what still does not, scrolls. */
function fit(root: Element): void {
  for (const col of root.querySelectorAll<HTMLElement>('[data-col]')) {
    const at = col.scrollTop
    for (const tight of ['', 'rows', 'rows cards', 'rows cards plan', 'rows cards plan last', 'rows cards plan last over']) {
      col.dataset['tight'] = tight
      if (col.scrollHeight <= col.clientHeight) break
    }
    col.scrollTop = at
  }
}

/** W1847: from one card to the other, by their nearest sides; one out of sight has no line. */
function between(root: Element, talk: Talk): { d: string; /** Both in one column, that is one project. */ own: boolean } | null {
  const all = root.getBoundingClientRect()
  const cols = [...root.querySelectorAll('[data-col]')]
  const [a, b] = [talk.from, talk.to].map((end) => {
    const el = [...root.querySelectorAll<HTMLElement>('[data-end]')].find((e) => e.dataset['end'] === placeOf(end))
    const col = el?.closest('[data-col]')?.getBoundingClientRect()
    const r = el?.getBoundingClientRect()
    if (!r || !col || r.bottom <= col.top || r.top >= col.bottom || r.right <= all.left || r.left >= all.right) return null
    // Of a card cut by its column, the part that is seen.
    const [t, b] = [Math.max(r.top, col.top) - all.top, Math.min(r.bottom, col.bottom) - all.top]
    return { col: cols.indexOf(el!.closest('[data-col]')!), l: Math.round(r.left - all.left), r: Math.round(r.right - all.left), y: Math.round((t + b) / 2), t: Math.round(t), b: Math.round(b), top: Math.round(col.top - all.top), left: Math.round(col.left - all.left), right: Math.round(col.right - all.left) }
  }) as [Side | null, Side | null]
  return a && b && { d: way(a, b), own: a.col === b.col }
}
function way(a: Side, b: Side): string {
  // In one column: side by side, over the two; one over the other, out by the right, along the gap and back.
  if (a.col === b.col && a.t < b.b && b.t < a.b) {
    const [from, to, over] = [Math.round((a.l + a.r) / 2), Math.round((b.l + b.r) / 2), Math.min(a.t, b.t) - 18]
    return `M${from} ${a.t}C${from} ${over} ${to} ${over} ${to} ${b.t}`
  }
  if (a.col === b.col) {
    const g = a.right + GAP
    return `M${a.r} ${a.y}${corner(a.r, a.y, g, b.y)}${corner(b.r, b.y, g, a.y, true)}`
  }
  const on = a.l < b.l ? 1 : -1
  const [x1, x2] = on > 0 ? [a.r, b.l] : [a.l, b.r]
  // With columns between them it goes over the names, by the gaps, so that it crosses no words.
  if (Math.abs(a.col - b.col) > 1) {
    const [g1, g2, up] = [(on > 0 ? a.right : a.left) + GAP * on, (on > 0 ? b.left : b.right) - GAP * on, a.top - 6]
    return `M${x1} ${a.y}${corner(x1, a.y, g1, up)}V${up + TURN}Q${g1} ${up} ${g1 + TURN * on} ${up}H${g2 - TURN * on}Q${g2} ${up} ${g2} ${up + TURN}${corner(x2, b.y, g2, up, true)}`
  }
  const bend = Math.round((x2 - x1) / 2)
  return `M${x1} ${a.y}C${x1 + bend} ${a.y} ${x2 - bend} ${b.y} ${x2} ${b.y}`
}
/** The middle of the gap between two columns, from the side of one; and how round a turn is. */
const GAP = 5
const TURN = 8
/** From a card at `x` to the gap `g` and on towards `to`; or, `back`, from the gap to the card. */
function corner(x: number, y: number, g: number, to: number, back = false): string {
  const [side, on] = [g - Math.sign(g - x) * Math.min(TURN, Math.abs(g - x)), y + Math.sign(to - y) * Math.min(TURN, Math.abs(to - y) / 2)]
  return back ? `V${on}Q${g} ${y} ${side} ${y}H${x}` : `H${side}Q${g} ${y} ${g} ${on}`
}
interface Side {
  col: number
  top: number
  /** Its column's sides. */
  left: number
  right: number
  l: number
  r: number
  y: number
  /** What is seen of it, from top to bottom. */
  t: number
  b: number
}

/** What the tip of the baton draws in a bar of four, as a conductor's: down, to the left, across to the right and up. */
const FOUR = 'M0 -42C-2 -34 -1 -24 4 -16C-4 -22 -24 -18 -33 -7C-18 -1 18 -1 33 -7C28 -22 10 -32 0 -42'

interface Told {
  key: string
  d: string
  own: boolean
  /** Its two ends, whichever of them tells. */
  pair: string
  text: string
  held: boolean
  to: string
}
/** `slot`: its place among those told between the same two, one under the other. */
type Line = Told & { slot: number }
interface Dot {
  key: string
  to: string
  /** Its message, and whether that one is for several. */
  n: number
  all: boolean
}

/** Each keeps its place while it stands; a new one takes the first that is free. */
function stack(was: Line[], told: Told[]): Line[] {
  const now: Line[] = told.map((l) => ({ ...l, slot: was.find((w) => w.key === l.key)?.slot ?? -1 }))
  for (const l of now) {
    const taken = now.filter((o) => o.pair === l.pair).map((o) => o.slot)
    if (l.slot < 0) l.slot = [0, 1, 2, 3].find((n) => !taken.includes(n)) ?? 0
  }
  return now
}

/** From straight up, clockwise, to the foot of the one it points at; to none or to several, up. */
function towards(from: Podium, threads: Thread[], to: string[]): number {
  const at = threads.filter((t) => to.includes(t.to))
  if (at.length !== 1) return 0
  const [x, y] = at[0]!.nodes[0]!
  return Math.round((Math.atan2(x - from.x, from.y - y) * 180) / Math.PI)
}

/** W1817: behind the columns, a thread to each project and a dot along those a message goes by. */
export function Threads({ chosen, sent, talks, before, onHold, onOpen }: { chosen: string[]; sent: Sent | null; talks: Talk[]; /** W1854: what the one looked at has told, or was told. */ before: Talk[]; onHold: Hold; onOpen: (work: string) => void }) {
  const svg = useRef<SVGSVGElement>(null)
  const [threads, setThreads] = useState<Thread[]>([])
  const [podium, setPodium] = useState<Podium | null>(null)
  const [lines, setLines] = useState<Line[]>([])
  const [old, setOld] = useState<string[]>([])
  const [dots, setDots] = useState<Dot[]>([])
  const read = useCallback(() => {
    const next = measure(svg.current!.parentElement!)
    setThreads((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
    const disc = place(svg.current!.parentElement!)
    setPodium((was) => (JSON.stringify(was) === JSON.stringify(disc) ? was : disc))
    const told = talks.flatMap((talk) => {
      const at = between(svg.current!.parentElement!, talk)
      return at ? [{ ...at, key: talk.key, pair: [placeOf(talk.from), placeOf(talk.to)].sort().join(' '), text: talk.text, held: talk.held, to: talk.to.work }] : []
    })
    setLines((was) => {
      const now = stack(was, told)
      return JSON.stringify(was) === JSON.stringify(now) ? was : now
    })
    const were = before.flatMap((talk) => between(svg.current!.parentElement!, talk)?.d ?? [])
    setOld((was) => (JSON.stringify(was) === JSON.stringify(were) ? was : were))
    // One whose column has left the screen would never end, and run when it came back.
    setDots((was) => (was.every((d) => next.some((t) => t.to === d.to)) ? was : was.filter((d) => next.some((t) => t.to === d.to))))
  }, [talks, before])
  // Every render may have moved something, or brought what is to be watched; unchanged threads render nothing more.
  const settle = useCallback(() => {
    fit(svg.current!.parentElement!)
    read()
  }, [read])
  useLayoutEffect(settle)
  useEffect(() => {
    const root = svg.current!.parentElement!
    const watch = new ResizeObserver(settle)
    for (const el of [root, ...root.querySelectorAll('[data-col], .bt-head, .bt-note, .bt-crew, [data-thread="box"]')]) watch.observe(el)
    root.addEventListener('scroll', read, true)
    return () => {
      watch.disconnect()
      root.removeEventListener('scroll', read, true)
    }
  })

  const seen = useRef(sent?.n)
  useEffect(() => {
    if (!sent || sent.n === seen.current) return
    seen.current = sent.n
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    // `read` drops at once those with no thread.
    setDots((was) => [...was, ...sent.to.map((to) => ({ key: `${sent.n}:${to}`, to, n: sent.n, all: sent.to.length > 1 }))])
  }, [sent])

  // While a message is on its way it points at who gets it, whoever is chosen by then.
  // It cannot point at several: it conducts them, in four beats, and the messages leave with the last.
  const last = dots.at(-1)
  const aim = podium && (last?.all ? 0 : towards(podium, threads, last ? [last.to] : chosen))
  return (
    <>
      <svg className="bt-threads" ref={svg} aria-hidden="true">
        {threads.map((t) => (
          <g key={t.to} data-kind={t.kind}>
            <path data-to={t.to} className={chosen.includes(t.to) ? 'on' : undefined} d={t.d} />
            {t.twigs.map((d, i) => (
              <path key={i} d={d} />
            ))}
            {t.nodes.map(([x, y], i) => (
              <circle key={i} className="bt-node" cx={x} cy={y} r="2.5" />
            ))}
          </g>
        ))}
        {old.map((d) => (
          <path key={d} className="bt-was" d={d} />
        ))}
        {lines.map((l) => (
          <g key={l.key} className={l.held ? 'bt-talk held' : 'bt-talk'}>
            {/* A dashed line cannot be drawn little by little: what is, is what lets it be seen. */}
            <mask id={`bt-${l.key}`} maskUnits="userSpaceOnUse" x="0" y="0" width="100%" height="100%">
              <path className="bt-draw" d={l.d} pathLength={1} />
            </mask>
            <path className="bt-dashes" d={l.d} mask={`url("#bt-${CSS.escape(l.key)}")`} />
          </g>
        ))}
        {dots.map((dot) => {
          const path = threads.find((t) => t.to === dot.to)?.d
          return (
            path && <circle key={dot.key} data-to={dot.to} className={dot.all ? 'bt-pulse last' : 'bt-pulse'} r="3.5" style={{ offsetPath: `path('${path}')` }} onAnimationEnd={() => setDots((was) => was.filter((d) => d.key !== dot.key))} />
          )
        })}
        {podium && (
          <g className="bt-baton" transform={`translate(${podium.x} ${podium.y})`}>
            <circle r="22" />
            {last?.all && <path key={last.n} className="bt-trace" pathLength={1} d={FOUR} />}
            <g className="bt-aims" style={{ transform: `rotate(${aim}deg)` }}>
              <g key={last?.n} className={last && (last.all ? 'bt-four' : 'bt-beat')}>
                <path d="M0 9V-13" />
                <circle cy="9" r="3.5" />
              </g>
            </g>
          </g>
        )}
      </svg>
      {/* Over the cards, where the lines are under them; the card of who tells it has it for a screen reader. Within one project it would stand on that very card. */}
      <div className="bt-flights" aria-hidden="true">
        {lines.filter((l) => !l.own).map((l) => (
          <button key={l.key} type="button" tabIndex={-1} className={l.held ? 'held' : ''} style={{ offsetPath: `path('${l.d}')`, '--slot': l.slot } as CSSProperties} onPointerEnter={() => onHold(l.key, 'pointer', true)} onPointerLeave={() => onHold(l.key, 'pointer', false)} onClick={() => onOpen(l.to)}>
            {l.text}
          </button>
        ))}
      </div>
    </>
  )
}
