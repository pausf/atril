import type { SplitPiece } from './api'

/** I35, I38, I40: the limits of a split, the same in the window, in main and in what Claude is asked for. */
export const SPLIT = { criteria: 20, criterion: 300, pieces: 6, title: 200, why: 300 }

export interface SplitProblem {
  kind: 'loose' | 'twice' | 'empty' | 'untitled' | 'same' | 'few'
  /** Positions: of criteria for `loose` and `twice`, of pieces for the rest. */
  at: number[]
}

/** W1434: what a split still lacks; none means every criterion is in exactly one piece and every piece can stand. */
export function splitProblems(criteria: string[], pieces: SplitPiece[]): SplitProblem[] {
  const given = pieces.flatMap((p) => p.criteria)
  const times = criteria.map((_, c) => given.filter((x) => x === c).length)
  const titles = pieces.map((p) => p.title.trim())
  const where = (list: boolean[]): number[] => list.flatMap((yes, i) => (yes ? [i] : []))
  const found: SplitProblem[] = [
    { kind: 'loose', at: where(times.map((n) => n === 0)) },
    { kind: 'twice', at: where(times.map((n) => n > 1)) },
    { kind: 'empty', at: where(pieces.map((p) => p.criteria.length === 0)) },
    { kind: 'untitled', at: where(titles.map((x) => x === '')) },
    { kind: 'same', at: where(titles.map((x, i) => x !== '' && titles.indexOf(x) < i)) }
  ]
  return [...found.filter((p) => p.at.length > 0), ...(pieces.length < 2 ? [{ kind: 'few' as const, at: [] }] : [])]
}
