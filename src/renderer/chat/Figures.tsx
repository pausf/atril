import { useRef, useState, type ReactNode } from 'react'
import { useT } from '../ui'
import { BOX, layOut, type Flow } from './diagram'

/** W1925: in its place in the text or over the window, always the same element: what is in it does not start again. */
function Figure({ name, tools, children }: { name: string; tools?: ReactNode; children: ReactNode }) {
  const t = useT()
  const box = useRef<HTMLDialogElement>(null)
  const button = useRef<HTMLButtonElement>(null)
  const [large, setLarge] = useState(false)
  const enlarge = (): void => {
    box.current!.close()
    box.current!.showModal()
    setLarge(true)
  }
  // The one that comes from `enlarge` finds it open again.
  const closed = (): void => {
    if (box.current!.open) return
    box.current!.show()
    setLarge(false)
    button.current!.focus()
  }
  return (
    <dialog ref={box} open className="fig" role={large ? undefined : 'group'} aria-label={name} onClose={closed}>
      <div className="fig-h">
        <span>{name}</span>
        {!large && tools}
        <button ref={button} type="button" onClick={() => (large ? box.current!.close() : enlarge())}>
          {large ? t('Close') : t('Enlarge')}
        </button>
      </div>
      {children}
    </dialog>
  )
}

/** W1924: `code` is the same as text. */
export function Diagram({ flow, code }: { flow: Flow; code: ReactNode }) {
  const t = useT()
  const [asText, setAsText] = useState(false)
  if (asText) {
    return (
      <div className="fig-text">
        <button type="button" autoFocus onClick={() => setAsText(false)}>
          {t('See the diagram')}
        </button>
        {code}
      </div>
    )
  }
  const { width, height, boxes, lines } = layOut(flow)
  const named = (id: string): string => flow.nodes.get(id)!
  const said = flow.links.map((l) => `${named(l.from)} → ${named(l.to)}${l.label && ` (${l.label})`}`).join('; ') || [...flow.nodes.values()].join('; ')
  return (
    <Figure name={t('Diagram')} tools={<button type="button" onClick={() => setAsText(true)}>{t('See its text')}</button>}>
      <div className="fig-scroll" tabIndex={0} role="img" aria-label={said}>
        <div className="fig-draw" style={{ width, height, '--w': width, '--h': height } as object}>
          <svg width={width} height={height} aria-hidden="true">
            {lines.map((l, i) => (
              <g key={i} className={l.kind}>
                <path d={l.d} />
                {l.head && <path className="head" d={l.head} />}
              </g>
            ))}
          </svg>
          {boxes.map((b) => (
            <div key={b.id} className="fig-box" title={b.text} style={{ left: b.x, top: b.y, width: BOX.w, height: BOX.h }}>
              <span>{b.text}</span>
            </div>
          ))}
          {lines.map((l, i) => l.label && (
            <span key={i} className="fig-label" title={l.label} style={{ left: l.x, top: l.y }}>
              {l.label}
            </span>
          ))}
        </div>
      </div>
    </Figure>
  )
}

export interface Bar {
  name: ReactNode
  said: ReactNode
  part: number
}
const FIGURE = /^([€$]?)\s?(\d+(?:[.,]\d{1,2})?)\s?(%|ms|s|min|h|KB|MB|GB|€|\$|)$/
/** W1926: how long each bar is, over the largest; null when they cannot be compared. */
export function parts(rows: string[][]): number[] | null {
  if (rows.length < 2 || rows.length > 12 || rows.some((r) => r.length !== 2)) return null
  const read = rows.map((r) => FIGURE.exec(r[1]!.replace(/[*_`]/g, '').trim()))
  const [first] = read
  if (!first || read.some((m) => !m || m[1] !== first[1] || m[3] !== first[3])) return null
  const numbers = read.map((m) => Number(m![2]!.replace(',', '.')))
  const most = Math.max(...numbers)
  return most > 0 ? numbers.map((n) => n / most) : null
}

/** W1926: another way to see a table, its child; never in its place until it is asked. */
export function Bars({ bars, children }: { bars: Bar[]; children: ReactNode }) {
  const t = useT()
  const [on, setOn] = useState(false)
  return (
    <div className="bars">
      <button type="button" onClick={() => setOn(!on)}>
        {on ? t('See the table') : t('See as bars')}
      </button>
      {on ? (
        <ul>
          {bars.map((b, i) => (
            <li key={i}>
              <span>{b.name}</span>
              <i aria-hidden="true">
                <i style={{ width: `${b.part * 100}%` }} />
              </i>
              <b>{b.said}</b>
            </li>
          ))}
        </ul>
      ) : (
        children
      )}
    </div>
  )
}
