import { expect, it } from 'vitest'
import { splitProblems } from './split'

const p = (title: string, ...criteria: number[]) => ({ title, criteria })
const C = ['a', 'b', 'c']

it('a split is complete only when nothing is loose, repeated, empty or untitled', () => {
  expect(splitProblems(C, [p('one', 0, 1), p('two', 2)])).toEqual([])
  expect(splitProblems(C, [p('one', 1), p('two')])).toEqual([{ kind: 'loose', at: [0, 2] }, { kind: 'empty', at: [1] }])
  expect(splitProblems(C, [p('one', 0, 1), p('two', 1, 2, 2)])).toEqual([{ kind: 'twice', at: [1, 2] }])
  expect(splitProblems(C, [p('one', 0), p('  ', 1), p('three', 2)])).toEqual([{ kind: 'untitled', at: [1] }])
  // Two with no title are untitled, not the same.
  expect(splitProblems(C, [p('', 0), p(' ', 1, 2)])).toEqual([{ kind: 'untitled', at: [0, 1] }])
  expect(splitProblems(C, [p('one', 0), p(' one ', 1), p('two', 2)])).toEqual([{ kind: 'same', at: [1] }])
  expect(splitProblems(C, [p('one', 0, 1, 2)])).toEqual([{ kind: 'few', at: [] }])
  expect(splitProblems(['a', 'b'], [p('', 1, 1)]).map((x) => x.kind)).toEqual(['loose', 'twice', 'untitled', 'few'])
})
