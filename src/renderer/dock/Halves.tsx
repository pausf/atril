import type { ReactNode } from 'react'

/** W1900: two things in one section, one at a time, with their names above. */
export function Halves<K extends string>({ name, halves, at, onPick, children }: { name: string; halves: Record<K, string>; at: K; onPick: (k: K) => void; children: ReactNode }) {
  return (
    <div className="halves">
      <div className="seg" role="group" aria-label={name}>
        {(Object.keys(halves) as K[]).map((k) => (
          <button key={k} type="button" aria-pressed={k === at} onClick={() => onPick(k)}>
            {halves[k]}
          </button>
        ))}
      </div>
      {children}
    </div>
  )
}
