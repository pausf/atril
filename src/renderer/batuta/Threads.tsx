import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'

/** A message that left: which projects got it; `n` tells one from the next. */
export interface Sent {
  n: number
  to: string[]
}

interface Thread {
  to: string
  d: string
}

/** From the box to the last card of each column on screen: together under the columns, then straight up its own, so none goes behind the cards of another. Told from the boxes of the drawing's own parent. */
function measure(root: Element): Thread[] {
  // Say's form: the two are drawn together.
  const from = root.querySelector('[data-thread="box"]')!.getBoundingClientRect()
  const all = root.getBoundingClientRect()
  const x = Math.round(from.left + from.width / 2 - all.left)
  const y = Math.round(from.top - all.top)
  const under = Math.round(root.querySelector('.bt-cols')!.getBoundingClientRect().bottom - all.top)
  const mid = Math.round((y + under) / 2)
  return [...root.querySelectorAll<HTMLElement>('[data-col]')].flatMap((col) => {
    const c = col.getBoundingClientRect()
    const cx = Math.round(c.left + c.width / 2 - all.left)
    const cy = Math.round(c.bottom - all.top)
    return cx < 0 || cx > all.width ? [] : [{ to: col.dataset['col']!, d: `M${x} ${y}C${x} ${mid} ${cx} ${mid} ${cx} ${under}V${cy}` }]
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
  // Every render may have moved something; unchanged threads render nothing more.
  useLayoutEffect(read)
  const ids = threads.map((t) => t.to).join()
  useEffect(() => {
    const root = svg.current!.parentElement!
    const watch = new ResizeObserver(read)
    for (const el of [root, ...root.querySelectorAll('[data-col], [data-thread="box"]')]) watch.observe(el)
    root.addEventListener('scroll', read, true)
    return () => {
      watch.disconnect()
      root.removeEventListener('scroll', read, true)
    }
  }, [read, ids])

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
        <path key={t.to} data-to={t.to} className={chosen.includes(t.to) ? 'on' : undefined} d={t.d} />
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
