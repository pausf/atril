import { expect, it } from 'vitest'
import { flat, fold } from './words'

it('words are compared without capitals nor accents, one character for one', () => {
  expect(['ÁRBOL', 'Straße', 'İ', '한'].map(fold)).toEqual(['arbol', 'straße', 'i', '한'])
  // The marks of a heading are at the start of a line.
  expect(flat('a # b **c**\n## `d`')).toBe('a # b c d')
})
