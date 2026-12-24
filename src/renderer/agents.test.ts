import { describe, expect, it } from 'vitest'
import { stateOf } from './agents'
import { inOrder } from './projects'
import { workspace } from './mockApi'

describe('inOrder', () => {
  it('todos keeps the sidebar order', () => {
    const merged = (id: string, b: string) => ({ ...workspace(id, b, true), merged: true as const })
    const ws = [workspace('a', 'A', true), merged('m1', 'M1'), workspace('b', 'B', false), workspace('c', 'C', true), merged('m2', 'M2'), workspace('d', 'D', true)]
    // The unmerged in the records' order, then the merged in that order; a stopped one keeps its place.
    expect(inOrder([], ws).map((w) => w.id)).toEqual(['a', 'b', 'c', 'd', 'm1', 'm2'])
  })
  it('a merged work counts as done', () => {
    const w = { ...workspace('a', 'A', true), merged: true as const }
    expect(stateOf({ a: 'needs-you' }, w)).toBe('done')
    expect(stateOf({}, { ...w, alive: false })).toBe('done')
    expect(stateOf({ a: 'needs-you' }, workspace('a', 'A', true))).toBe('needs-you')
  })
})
