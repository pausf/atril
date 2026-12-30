import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** A message that left: which projects got it; `n` tells one from the next. */
export interface Sent {
  n: number
  to: string[]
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
  // Say's form: the two are drawn together.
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

/** W1817: behind the columns, a thread to each project and a dot along those a message goes by. */
export function Threads({ chosen, sent }: { chosen: string[]; sent: Sent | null }) {
  const svg = useRef<SVGSVGElement>(null)
  const [threads, setThreads] = useState<Thread[]>([])
  const [dots, setDots] = useState<{ key: string; to: string }[]>([])
  const read = useCallback(() => {
    const next = measure(svg.current!.parentElement!)
    setThreads((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next))
    // One whose column has left the screen would never end, and run when it came back.
    setDots((was) => (was.every((d) => next.some((t) => t.to === d.to)) ? was : was.filter((d) => next.some((t) => t.to === d.to))))
  }, [])
  // Every render may have moved something, or brought what is to be watched; unchanged threads render nothing more.
  useLayoutEffect(read)
  useEffect(() => {
    const root = svg.current!.parentElement!
    const watch = new ResizeObserver(read)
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
    setDots((was) => [...was, ...sent.to.map((to) => ({ key: `${sent.n}:${to}`, to }))])
  }, [sent])

  return (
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
      {dots.map((dot) => {
        const path = threads.find((t) => t.to === dot.to)?.d
        return (
          path && <circle key={dot.key} data-to={dot.to} className="bt-pulse" r="3.5" style={{ offsetPath: `path('${path}')` }} onAnimationEnd={() => setDots((was) => was.filter((d) => d.key !== dot.key))} />
        )
      })}
    </svg>
  )
}
