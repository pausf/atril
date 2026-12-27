import type { ReactNode } from 'react'
import type { MrPageLine } from '../../preload/api'
import { useT } from '../ui'

const SIGN: Record<MrPageLine['kind'], string> = { added: '+', removed: '−', context: ' ' }
interface Props {
  lines: MrPageLine[]
  gaps?: Set<number>
  /** PH57: pressing one that is in the file. */
  onLine?: (n: number) => void
  /** The one pressed, and what goes under it. */
  at?: MrPageLine | undefined
  under?: ReactNode
}
/** Lines of a file, coloured and signed; `gaps`, those that come after some left out. */
export function Code({ lines, gaps, onLine, at, under }: Props) {
  const t = useT()
  const part = (from: number, to: number): ReactNode => (
    <pre className="ph-code">
      {lines.slice(from, to).map((l, i) => {
        const look = gaps?.has(from + i) ? `${l.kind} gap` : l.kind
        const text = SIGN[l.kind] + l.text
        return onLine && l.new !== undefined ? (
          <button key={i} type="button" className={look} aria-expanded={l === at} aria-label={`${t('line {n}', { n: l.new })} ${text}`} onClick={() => onLine(l.new!)}>
            {text}
          </button>
        ) : (
          <span key={i} className={look}>
            {text}
          </span>
        )
      })}
    </pre>
  )
  if (!at) return part(0, lines.length)
  const cut = lines.indexOf(at) + 1
  return (
    <>
      {part(0, cut)}
      {under}
      {cut < lines.length && part(cut, lines.length)}
    </>
  )
}
