import { describe, expect, it } from 'vitest'
import { criterionText, splitCloses } from './closes'

describe('Closes segment', () => {
  it('the Closes segment gives its ids', () => {
    expect(splitCloses('a box · Closes: W640, W641').ids).toEqual(['W640', 'W641'])
    // Either order of segments, spaces without commas, repeats once, prose and labels around ids ignored.
    expect(splitCloses('a box · Closes: W1 W2, W1 (amended) · waits on box 2').ids).toEqual(['W1', 'W2'])
    expect(splitCloses('a box · Closes: F36, the field round-trips, I29').ids).toEqual(['F36', 'I29'])
    // Only ids of the repo's shape: one to three capitals and digits.
    expect(splitCloses('a box · Closes: w1, ABCD1, W, 12').ids).toEqual([])
  })

  it('the Closes segment leaves the text', () => {
    expect(splitCloses('a box · Closes: W640').text).toBe('a box')
    expect(splitCloses('a box · waits on box 1 · Closes: W640').text).toBe('a box · waits on box 1')
    expect(splitCloses('a box · Closes: W640 · waits on box 1').text).toBe('a box · waits on box 1')
    expect(splitCloses('Closes: W640 · a box').text).toBe('a box')
  })

  it('a line without usable ids stays as it was', () => {
    for (const line of ['a box', 'a box · waits on box 1', 'a box · Closes:', 'a box · Closes: the field round-trips', 'Closes W640', 'a box, Closes: W640', '']) {
      expect(splitCloses(line)).toEqual({ text: line, ids: [] })
    }
  })
})

describe('criterion block', () => {
  const doc = [
    '## Verification criteria',
    '',
    '- **W1** (amended) When  the  user presses it,',
    '  the app shall   answer.',
    '  Proof: src/a.test.ts it answers',
    '- **W2** When x, y.',
    '',
    '- **W3** Last one.'
  ].join('\n')
  it('reads a block to the next criterion, without Proof', () => {
    expect(criterionText(doc, 'W1')).toBe('When the user presses it, the app shall answer.')
    expect(criterionText(doc, 'W2')).toBe('When x, y.')
    expect(criterionText(doc, 'W3')).toBe('Last one.')
    expect(criterionText(doc, 'W4')).toBeUndefined()
    expect(criterionText(doc, 'W')).toBeUndefined()
  })
  it('cuts to 400 characters with the ellipsis included', () => {
    const long = criterionText(`- **W9** ${'word '.repeat(200)}`, 'W9')!
    expect(long).toHaveLength(400)
    expect(long.endsWith('…')).toBe(true)
  })
})
