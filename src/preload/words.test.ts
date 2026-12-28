import { expect, it } from 'vitest'
import { flat, fold, nearer } from './words'

it('words are compared without capitals nor accents, one character for one', () => {
  expect(['ÁRBOL', 'Straße', 'İ', '한'].map(fold)).toEqual(['arbol', 'straße', 'i', '한'])
  // The marks of a heading are at the start of a line.
  expect(flat('a # b **c**\n## `d`')).toBe('a # b c d')
})

it('a command reads from the folder of its work', () => {
  const from = (text: string): string => nearer(text, '/wt/sh(op')
  expect(from('cd /wt/sh(op && node /wt/sh(op/a.ts "/wt/sh(op/b" /wt/sh(oping/c /wt/sh(op-2 /wt/sh(op.old')).toBe('cd . && node ./a.ts "./b" /wt/sh(oping/c /wt/sh(op-2 /wt/sh(op.old')
  expect(from('/wt/sh(op/gradlew build && /wt/sh(op/bin/x /wt/sh(op/src/a.ts')).toBe('./gradlew build && bin/x src/a.ts')
  // Without the folder a `cd` would go home.
  expect(from('cd /wt/sh(op/ && ls "/wt/sh(op/"; ls /wt/sh(op/')).toBe('cd ./ && ls "./"; ls ./')
})
