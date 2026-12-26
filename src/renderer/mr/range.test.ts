import { expect, it } from 'vitest'
import type { MrPageFile, MrPageLine } from '../../preload/api'
import { bodyOf, digest, gapsOf, pickOf, taken } from './range'

const line = (old: number | undefined, nu: number | undefined, text = 'x'): MrPageLine => ({ kind: old === undefined ? 'added' : nu === undefined ? 'removed' : 'context', text, ...(old !== undefined && { old }), ...(nu !== undefined && { new: nu }) })
const file = (...lines: MrPageLine[]): MrPageFile => ({ path: 'a.ts', oldPath: 'a.ts', added: 0, removed: 0, lines })

it('a jump in either numbering starts a hunk', () => {
  expect([...gapsOf([line(5, 7), line(6, undefined), line(undefined, 8), line(7, 9)])]).toEqual([])
  // Only the old numbers jump, then only the new ones; what is between has just one of them.
  expect([...gapsOf([line(1, 1), line(undefined, 2), line(9, undefined), line(10, 3), line(11, 9)])]).toEqual([2, 4])
})

it('a pick stays inside its hunk', () => {
  // Hunks at 0–1, 2–4 and 5–6.
  const f = file(line(1, 1), line(2, 2), line(10, 10), line(11, 11), line(12, 12), line(30, 30), line(31, 31))
  const ends = (from: number, to: number): number[] => {
    const p = pickOf(f, to, pickOf(f, from, null))
    return [p.from, p.a, p.b]
  }
  expect([ends(2, 4), ends(4, 2), ends(5, 6), ends(0, 1)]).toEqual([[2, 2, 4], [4, 2, 4], [5, 5, 6], [0, 0, 1]])
  expect([ends(1, 2), ends(4, 5), ends(0, 6)]).toEqual([[2, 2, 2], [5, 5, 5], [6, 6, 6]])
  expect(pickOf(file(...f.lines), 3, pickOf(f, 2, null)).a).toBe(3)
})

it('what is taken says its lines, and the old number only when there is one', () => {
  const f = file(line(4, 4, 'a'), line(5, undefined, 'b'), line(undefined, 5, 'c'))
  expect(taken({ file: f, from: 0, a: 0, b: 2 })).toStrictEqual({ from: 4, to: 5, at: 'a.ts:4-5', code: 'a\nc' })
  expect(taken({ file: f, from: 0, a: 0, b: 0 })).toStrictEqual({ from: 4, to: 4, at: 'a.ts:4', code: 'a', old: 4 })
})

it('a fence is longer than any run of backticks inside', () => {
  expect(bodyOf({ from: 1, to: 2, code: 'a ```` b `c`' }, 'w')).toBe('`````\na ```` b `c`\n`````\n\nw')
})

it('a digest is kept on disk, so it stays the same', () => {
  const one = file(line(undefined, 1, 'uno'), line(1, 2, 'dos'))
  expect(digest(one)).toBe('9-1o1oezl')
  const others = [file(line(undefined, 1, 'uno'), line(1, 2, 'tos')), file(line(1, 1, 'uno'), line(2, 2, 'dos')), file(line(undefined, 1, 'unocdos')), file(line(undefined, 1, 'uno c'), line(1, 2, 'os'))]
  expect(others.map(digest)).not.toContain(digest(one))
})
