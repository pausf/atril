import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react'
import { useT, useUi } from '../ui'

/** That of one with nobody waiting. */
const LEAST = 150
const MOST = 900
const STEP = 40
const within = (w: number): number => Math.min(MOST, Math.max(LEAST, Math.round(w)))

/** W1849: a project's column, and at its right side what makes it wider or narrower. */
export function Column({ id, calm, can, children }: { id: string; calm: boolean; /** W1856: what is held can be left here. */ can: boolean; children: ReactNode }) {
  const t = useT()
  const { ui, setBatutaWidth } = useUi()
  const col = useRef<HTMLElement>(null)
  const from = useRef<{ x: number; w: number; now?: number } | null>(null)
  const [drag, setDrag] = useState<number | null>(null)
  const [drawn, setDrawn] = useState(LEAST)
  const kept = ui?.batutaWidths?.[id]
  const wide = drag ?? kept
  const width = (): number => col.current!.getBoundingClientRect().width
  useEffect(() => {
    const watch = new ResizeObserver(() => setDrawn(within(width())))
    watch.observe(col.current!)
    return () => watch.disconnect()
  }, [])
  const down = (e: PointerEvent<HTMLDivElement>): void => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    from.current = { x: e.clientX, w: width() }
  }
  const move = (e: PointerEvent): void => {
    // Kept here too: the last move and the letting go can come before the next render.
    if (from.current) setDrag((from.current.now = within(from.current.w + e.clientX - from.current.x)))
  }
  const end = (): void => {
    if (from.current?.now) setBatutaWidth(id, from.current.now)
    from.current = null
    setDrag(null)
  }
  const onKey = (e: KeyboardEvent): void => {
    const by = e.key === 'ArrowRight' ? STEP : e.key === 'ArrowLeft' ? -STEP : 0
    if (!by && e.key !== 'Home') return
    e.preventDefault()
    setBatutaWidth(id, by ? within((kept ?? width()) + by) : undefined)
  }
  const style: CSSProperties | undefined = wide === undefined ? undefined : { flex: `0 0 ${wide}px`, minWidth: 0 }
  return (
    <>
      <section ref={col} className={['bt-col', calm && 'calm', can && 'can'].filter(Boolean).join(' ')} aria-label={id} data-col={id} style={style}>
        {children}
      </section>
      <div
        className={drag === null ? 'bt-grip' : 'bt-grip on'}
        role="separator"
        tabIndex={0}
        aria-orientation="vertical"
        aria-label={t('Width of {repo}', { repo: id })}
        aria-valuemin={LEAST}
        aria-valuemax={MOST}
        aria-valuenow={wide ?? drawn}
        title={t('Drag to make it wider; double click to leave it as it was')}
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={end}
        onLostPointerCapture={end}
        onDoubleClick={() => setBatutaWidth(id, undefined)}
        onKeyDown={onKey}
      />
    </>
  )
}
