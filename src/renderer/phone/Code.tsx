import type { MrPageLine } from '../../preload/api'

const SIGN: Record<MrPageLine['kind'], string> = { added: '+', removed: '−', context: ' ' }
/** Lines of a file, coloured and signed; `gaps`, those that come after some left out. */
export const Code = ({ lines, gaps }: { lines: MrPageLine[]; gaps?: Set<number> }) => (
  <pre className="ph-code">
    {lines.map((l, i) => (
      <span key={i} className={gaps?.has(i) ? `${l.kind} gap` : l.kind}>
        {SIGN[l.kind] + l.text}
      </span>
    ))}
  </pre>
)
