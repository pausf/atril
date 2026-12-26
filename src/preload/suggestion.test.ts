import { expect, it } from 'vitest'
import { alreadyIn, changesOf, piecesOf, rangeOf, sameChange } from './suggestion'

const F = '```'

it('a comment is cut into its text and its changes', () => {
  expect(piecesOf(`Mejor:\n\n${F}suggestion\nconst a = 1\n\n${F}\n\n¿Qué te parece?`)).toEqual([{ text: 'Mejor:\n' }, { change: { lines: ['const a = 1', ''] } }, { text: '\n¿Qué te parece?' }])
  // With the lines it takes, in a longer fence that holds a fence, indented, with Windows line ends.
  expect(piecesOf(`${F}\`suggestion:-2+13\r\n${F}\r\nx\r\n${F}\r\n${F}\``)).toEqual([{ change: { lines: [F, 'x', F], above: 2, below: 13 } }])
  expect(piecesOf(`${F}suggestion  \n   ${F}  `)).toEqual([{ change: { lines: [] } }])
  expect(changesOf(`${F}suggestion\na\n${F}\n${F}suggestion:-0+0\nb\n${F}`)).toEqual([{ lines: ['a'] }, { lines: ['b'], above: 0, below: 0 }])
  // Not one: never closed, closed by less, another word, other numbers, wavy, or written inside another fence.
  for (const body of [`${F}suggestion\na`, `${F}\`suggestion\na\n${F}`, `${F}suggestions\na\n${F}`, `${F}ts\na\n${F}`, `${F}suggestion:-1\na\n${F}`, `${F}suggestion:-a+b\na\n${F}`, '~~~suggestion\na\n~~~', `~~~md\n${F}suggestion\na\n${F}\n~~~`, `  ${F}suggestion\n  a\n  ${F}`, `> ${F}suggestion\n> a\n> ${F}`, 'nada']) expect(piecesOf(body), body).toEqual([{ text: body }])
  // One with no word, first and among others.
  for (const body of [`${F}\ncode\n${F}`, `${F}\n${F}suggestion\na\n${F}`, `antes\n${F}js\nx\n${F}\ndespués`]) expect(piecesOf(body), body).toEqual([{ text: body }])
  // Three ticks with more ticks after them open nothing.
  expect(changesOf(`${F}npm test${F} falla\n\n${F}suggestion\na\n${F}`)).toEqual([{ lines: ['a'] }])
  expect([piecesOf(''), piecesOf(' \n ')]).toEqual([[], []])
})

it('a change says which lines it takes out', () => {
  const lines: string[] = []
  expect([rangeOf({ lines }, { line: 7 }), rangeOf({ lines }, { line: 7, from: 5 }), rangeOf({ lines, above: 2, below: 1 }, { line: 7, from: 5 }), rangeOf({ lines, above: 0, below: 0 }, { line: 7, from: 5 })]).toEqual([[7, 7], [5, 7], [5, 8], [7, 7]])
})

it('a change that is already in the code is seen', () => {
  const inside = (code: string, from: number, to: number, ...lines: string[]): boolean => alreadyIn((n) => code.split('\n')[n - 1], [from, to], lines)
  // The same lines, with Windows line ends, and added after, before or around the one they hang from.
  expect([inside('a\nb\nc', 2, 2, 'b'), inside('a\nb\r\nc', 2, 2, 'b'), inside('a\nb\nX\nc', 2, 2, 'b', 'X'), inside('a\nX\nb\nc', 3, 3, 'X', 'b'), inside('X\nb\nY', 2, 2, 'X', 'b', 'Y')]).toEqual([true, true, true, true, true])
  // Another text, part of it, fewer lines than go, none, and lines nobody has seen.
  expect([inside('a\nb\nc', 2, 2, 'x'), inside('a\nb\nc', 2, 2, 'b', 'X'), inside('a\nb\nc', 2, 3, 'b'), inside('a\nb', 2, 2), inside('a\nb', 2, 2, 'b', 'undefined'), inside('a\rb', 1, 1, 'ab')]).toEqual([false, false, false, false, false, false])
})

it('two readings of a change are told apart', () => {
  const one = { lines: ['a'], above: 1, below: 2 }
  expect(sameChange(one, { ...one, lines: ['a'] })).toBe(true)
  for (const other of [{ ...one, above: 0 }, { ...one, below: 0 }, { ...one, lines: ['a', 'b'] }, { ...one, lines: ['b'] }]) expect(sameChange(one, other), JSON.stringify(other)).toBe(false)
})
