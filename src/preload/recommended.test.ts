import { expect, it } from 'vitest'
import { RECOMMENDED } from './recommended'

it('the recommended option is known however it is marked', () => {
  const marked = ['Sí (Recommended)', 'Sí (Recomendado)', 'Sí (Recomendada)', 'Sí (recomendada)', 'Sí [Recommended]', 'Sí ( recomendado ) ', 'Sí(Recommended)']
  expect(marked.map((l) => l.replace(RECOMMENDED, ''))).toEqual(marked.map(() => 'Sí'))
  // Only at the end and between brackets: the word may be part of what the option says.
  expect(['Recomendada', 'Usar la (recomendada) de antes', 'Sí (no recomendada)', 'Sí (Recomendados)'].filter((l) => RECOMMENDED.test(l))).toEqual([])
})
