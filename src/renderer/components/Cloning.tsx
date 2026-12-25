import { useState } from 'react'
import type { CloneAnswer } from '../../preload/api'
import { useT } from '../ui'
import { rejection } from './Problem'

export interface CloneRequest {
  name: string
  address: string
  /** Null: where main proposes. */
  folder: string | null
  /** What to do with the project, besides listing it. */
  then?: (id: string) => void
}
type Failure = { error: string; detail: string }
interface Clone extends CloneRequest {
  n: number
  failed?: Failure
  ready?: string
}

const READY_MS = 10_000
let count = 0

/** W1549: the clones under way, which outlive the dialog that asked for them. */
export function useClones(onCloned: (id: string) => void) {
  const t = useT()
  const [clones, setClones] = useState<Clone[]>([])
  const drop = (n: number): void => setClones((all) => all.filter((c) => c.n !== n))
  const start = ({ name, address, folder, then }: CloneRequest): void => {
    const n = ++count
    setClones((all) => [...all, { name, address, folder, then, n }])
    void window.atril.open
      .clone(address, folder)
      .catch((e: unknown): CloneAnswer => ({ error: t('The clone could not be asked for.'), detail: rejection(e) }))
      .then((r) => {
        const end = 'id' in r ? { ready: r.id } : { failed: { error: r.error, detail: [r.detail, r.command].filter(Boolean).join('\n\n') } }
        setClones((all) => all.map((c) => (c.n === n ? { ...c, ...end } : c)))
        if (!('id' in r)) return
        setTimeout(() => drop(n), READY_MS)
        onCloned(r.id)
        then?.(r.id)
      })
  }
  return { clones, start, drop }
}

export type Clones = ReturnType<typeof useClones>

/** W1549: in the bar of every screen, what is being cloned and what could not be. */
export function CloneChips({ clones: { clones, drop }, onReady, onFailed }: { clones: Clones; onReady: (id: string) => void; onFailed: () => void }) {
  const t = useT()
  if (clones.length === 0) return null
  return (
    <span className="clones" role="status">
      {clones.map(({ name: whole, ...c }) => {
        const name = whole.split('/').at(-1)!
        return c.failed ? (
          <button key={c.n} type="button" title={whole} className="chip bad" onClick={onFailed}>
            {t('{name} could not be cloned', { name })}
          </button>
        ) : c.ready ? (
          <button key={c.n} type="button" className="chip" title={whole} onClick={() => (drop(c.n), onReady(c.ready!))}>
            {t('{name} is ready', { name })}
          </button>
        ) : (
          <span key={c.n} className="cloning" title={whole}>
            {t('Cloning {name}…', { name })}
          </span>
        )
      })}
    </span>
  )
}
