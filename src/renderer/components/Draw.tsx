import { useEffect, useRef, useState, type PointerEvent } from 'react'
import { useT } from '../ui'

/** How wide the line is seen, in points of the screen. */
const WIDE = 4

/** W1931: a line over a photo, to say «this». The SVG is in the photo's own measure, so what is seen is what is painted. */
export function Draw({ src, name, onClose }: { src: string; name: string; onClose: (drawn?: Blob) => void }) {
  const t = useT()
  const box = useRef<HTMLDialogElement>(null)
  const photo = useRef<HTMLImageElement>(null)
  const svg = useRef<SVGSVGElement>(null)
  const drawing = useRef(false)
  const [size, setSize] = useState({ w: 1, h: 1 })
  const [lines, setLines] = useState<{ d: string; wide: number }[]>([])
  useEffect(() => void box.current!.showModal(), [])

  const at = (e: PointerEvent): { point: string; scale: number } => {
    const r = svg.current!.getBoundingClientRect()
    const scale = size.w / r.width
    return { point: `${Math.round((e.clientX - r.left) * scale)} ${Math.round((e.clientY - r.top) * scale)}`, scale }
  }
  const start = (e: PointerEvent<SVGSVGElement>): void => {
    if (e.button !== 0) return
    e.currentTarget.setPointerCapture(e.pointerId)
    drawing.current = true
    const { point, scale } = at(e)
    setLines([...lines, { d: `M${point}L${point}`, wide: WIDE * scale }])
  }
  const move = (e: PointerEvent): void => {
    if (!drawing.current) return
    const { point } = at(e)
    setLines((all) => all.map((l, i) => (i === all.length - 1 ? { ...l, d: `${l.d}L${point}` } : l)))
  }
  const end = (): void => {
    drawing.current = false
  }
  const done = (): void => {
    const canvas = Object.assign(document.createElement('canvas'), { width: size.w, height: size.h })
    const c = canvas.getContext('2d')!
    c.drawImage(photo.current!, 0, 0)
    c.lineCap = c.lineJoin = 'round'
    for (const line of svg.current!.querySelectorAll('path')) {
      c.strokeStyle = getComputedStyle(line).stroke
      c.lineWidth = Number(line.getAttribute('stroke-width'))
      c.stroke(new Path2D(line.getAttribute('d')!))
    }
    // With none, main says that it is no picture.
    canvas.toBlob((drawn) => onClose(drawn ?? new Blob()), 'image/png')
  }
  return (
    <dialog ref={box} className="draw" aria-label={t('Draw on {name}', { name })} onClose={() => onClose()} aria-modal="true">
      <div className="draw-on-photo">
        <img ref={photo} src={src} alt={name} draggable={false} onLoad={(e) => setSize({ w: e.currentTarget.naturalWidth, h: e.currentTarget.naturalHeight })} />
        <svg ref={svg} viewBox={`0 0 ${size.w} ${size.h}`} aria-hidden="true" onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          {lines.map((l, i) => (
            <g key={i}>
              <path className="edge" d={l.d} strokeWidth={l.wide * 2} />
              <path d={l.d} strokeWidth={l.wide} />
            </g>
          ))}
        </svg>
      </div>
      <div className="draw-tools">
        <span>{t('Draw a ring over what you mean')}</span>
        <button type="button" className="btn" disabled={lines.length === 0} onClick={() => setLines(lines.slice(0, -1))}>
          {t('Undo')}
        </button>
        <button type="button" className="btn" onClick={() => onClose()}>
          {t('Cancel')}
        </button>
        <button type="button" className="btn p" disabled={lines.length === 0} onClick={done}>
          {t('Done@@finish')}
        </button>
      </div>
    </dialog>
  )
}
