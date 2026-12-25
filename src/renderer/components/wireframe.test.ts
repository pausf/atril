import { expect, it } from 'vitest'
import { bare, wireframe } from './wireframe'

const words = (text: string): string[] => wireframe(text)!.words.map((w) => `${w.x},${w.y} ${w.cols} ${w.as} ${w.text}`)

it('a drawing made of letters becomes a sketch', () => {
  const w = wireframe('┌───────────┐\n│    foto   │\n├─────┬─────┤\n│ Uno │ [Ok] │  \n└─────┴─────┘\n\n')!
  expect([w.cols, w.rows]).toEqual([14, 5])
  // A corner is round and a line goes from edge to edge of its cell.
  expect(w.strokes.startsWith('M3.5 15V10.5Q3.5 7.5 6.5 7.5H7M7 7.5H14M10.5 7.5V7.5M14 7.5H21')).toBe(true)
  expect(wireframe('┐')!.strokes).toBe('M3.5 15V10.5Q3.5 7.5 0.5 7.5H0')
  expect(wireframe('┘')!.strokes).toBe('M3.5 0V4.5Q3.5 7.5 0.5 7.5H0')
  expect(wireframe('┤\n└')!.strokes).toBe('M0 7.5H3.5M3.5 0V15M3.5 15V19.5Q3.5 22.5 6.5 22.5H7')
  expect(wireframe('┼')!.strokes).toBe('M0 7.5H7M3.5 0V15')
  expect(wireframe('┤├┬┴')!.strokes).toBe('M0 7.5H3.5M3.5 0V15M10.5 7.5H14M10.5 0V15M14 7.5H21M17.5 7.5V15M21 7.5H28M24.5 0V7.5')
  expect(w.words).toEqual([
    { x: 5, y: 1, cols: 4, text: 'foto', as: 'middle' },
    { x: 2, y: 3, cols: 3, text: 'Uno', as: 'start' },
    { x: 8, y: 3, cols: 4, text: 'Ok', as: 'button' }
  ])
})

it('its words keep their place', () => {
  // Two spaces part them; one does not. What is close to a wall, or nearer to one, starts there.
  expect(words('│ S  M  L   24,90 € ┤')).toEqual(['2,0 1 start S', '5,0 1 start M', '8,0 1 start L', '12,0 7 start 24,90 €'])
  expect(words('│   ab     ┤')).toEqual(['4,0 2 middle ab'])
  expect(words('│   ab      ┤')).toEqual(['4,0 2 start ab'])
  expect(words('│     ab   ┤')).toEqual(['6,0 2 middle ab'])
  expect(words('│      ab   ┤')).toEqual(['7,0 2 start ab'])
  expect(words('│  ab  ┤')).toEqual(['3,0 2 start ab'])
  expect(words('   │   ab   ┤')).toEqual(['7,0 2 middle ab'])
  // With no wall at a side, the edge of the drawing is one.
  expect(words('    ab\n┌──────────┐')).toEqual(['4,0 2 middle ab'])
  expect(words('     ab\n┌──────────┐')).toEqual(['5,0 2 middle ab'])
  expect(words('│ hola mundo ┤')).toEqual(['2,0 10 start hola mundo'])
  // Buttons, a box to tick, a bracket on its own; a letter of two units is one cell.
  expect(words('│[ ] Recordarme [a] b [c ┤')).toEqual(['1,0 3 button ', '5,0 10 start Recordarme', '16,0 3 button a', '20,0 1 start b', '22,0 1 start [', '23,0 1 start c'])
  expect(words('│😀  ab┤')).toEqual(['1,0 1 start 😀', '4,0 2 start ab'])
})

it('shades and boxes of plain letters are drawn too', () => {
  const s = wireframe('┐░▒▓█ a')!
  expect(s.shades).toEqual([{ x: 1, y: 0, dark: 0.25 }, { x: 2, y: 0, dark: 0.5 }, { x: 3, y: 0, dark: 0.75 }, { x: 4, y: 0, dark: 1 }])
  expect(s.words.map((w) => w.text)).toEqual(['a'])
  const plain = wireframe('+---+---+\n|a-b|c  |\n+---+---+')!
  const fine = wireframe('┌───┬───┐\n│a-b│c  │\n└───┴───┘')!
  expect(plain).toEqual(fine)
  // A sign that touches no other of its kind is a letter, and a letter under a stroke stays one.
  expect(words('┐ x-- --x | y\n|\n|\na')).toEqual(['2,0 11 start x-- --x | y', '0,3 1 start a'])
  expect(wireframe('┐\n|\n+')).toEqual({ cols: 1, rows: 3, strokes: 'M3.5 15V10.5Q3.5 7.5 0.5 7.5H0M3.5 22.5H3.5M3.5 15V30M3.5 37.5H3.5M3.5 30V37.5', shades: [], words: [] })
  expect(wireframe('+-+\n| |\n+-+\n| |\n+-+')).toEqual(wireframe('┌─┐\n│ │\n├─┤\n│ │\n└─┘'))
})

it('what draws no box is not a sketch', () => {
  for (const text of ['', 'const a = b - 1 + c', 'a+b', 'x--', '├── src\n│   └── a.ts\n└── b.ts', '| a | b |\n|---|---|\n| 1 | 2 |', 'a ─── b']) expect([text, wireframe(text)]).toEqual([text, null])
})

it('a preview comes out of its fence', () => {
  expect(bare('```\n┌┐\n└┘\n```\n')).toBe('┌┐\n└┘')
  expect(bare('  ```ts\n\tconst a = 1\n\n\tb\n```')).toBe('  const a = 1\n\n  b')
  expect(bare('```\na```')).toBe('a')
  // With words around the fence, all of it stays.
  for (const all of ['Así:\n```\na\n```', '```\na\n```\nfin', 'x']) expect(bare(all)).toBe(all)
})
