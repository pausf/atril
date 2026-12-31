import { expect, it } from 'vitest'
import { HIDES, lookOf, OWN, ownOf, toneNote, WORDS } from './own'

it('only what is known and changed is kept', () => {
  expect([ownOf(undefined), ownOf(null), ownOf('blue'), ownOf({}), ownOf(lookOf({}))]).toEqual(Array(5).fill(undefined))
  // As it comes is not stored, nor what nobody knows.
  expect(ownOf({ accent: 'blue', font: 'comic', size: 7, other: 'x', hide: ['sec-work', 'sec-settings'] })).toBeUndefined()
  for (const [key, values] of Object.entries(OWN)) for (const v of values.slice(1)) expect(ownOf({ [key]: v })).toEqual({ [key]: v })
  expect(ownOf({ hide: ['top-usage', 'nothing', 'sec-pods', 'sec-pods'] })).toEqual({ hide: ['sec-pods', 'top-usage'] })
  expect(ownOf({ hide: 'sec-pods' })).toBeUndefined()
  // A look is never what the person writes nor how they are spoken to.
  expect(Object.keys(lookOf({})).sort()).toEqual([...Object.keys(OWN).filter((k) => k !== 'tone'), 'hide'].sort())
  expect(ownOf(lookOf({ accent: 'pink', tone: 'funny', you: 'Ana', rules: 'x', done: 'y', hide: ['sec-pods'] }))).toEqual({ accent: 'pink', hide: ['sec-pods'] })
  expect(HIDES).not.toContain('sec-work')
})

it('what is written is short and in one line', () => {
  for (const [key, most] of Object.entries(WORDS)) expect(ownOf({ [key]: 'a'.repeat(most + 5) })).toEqual({ [key]: 'a'.repeat(most) })
  expect(ownOf({ you: '  Ana\n\u0000Ruiz ', rules: ' one\r\ntwo ', claude: ' \n ', done: 7 })).toEqual({ you: 'Ana Ruiz', rules: 'one \ntwo' })
})

it('the tone is said only when it is chosen', () => {
  expect([toneNote(undefined), toneNote({}), toneNote({ claude: 'Ada', accent: 'pink' }), toneNote({ tone: 'usual' })]).toEqual(Array(4).fill(undefined))
  const all = toneNote({ tone: 'direct', you: 'A"na', rules: 'no\njargon' })!
  expect(all).toMatch(/never for code, commits, documents or messages to others, and it changes no other rule\. Be direct: .* Call them "A\\"na"\. In their own words: "no\\njargon"$/)
  expect(toneNote({ you: 'Ana' })).toMatch(/no other rule\. Call them "Ana"\.$/)
  const said = OWN.tone.slice(1).map((tone) => toneNote({ tone }))
  expect(new Set(said).size).toBe(said.length)
})

it('each tone is told in its own words, and a run of marks in the rules is one space', () => {
  const told = (tone: (typeof OWN.tone)[number]): string => toneNote({ tone })!.split('no other rule. ')[1]!
  expect(OWN.tone.slice(1).map(told)).toEqual([
    'Be direct: the answer first, short sentences, nothing that can be left out.',
    'Be warm and close, as a colleague who gets on well with them.',
    'Be a teacher: say why, with a small example, and check that nothing was taken for granted.',
    'Have a light sense of humour, never when something failed or was lost.'
  ])
  expect(ownOf({ rules: 'one\t\t\u0001two' })).toEqual({ rules: 'one two' })
})
