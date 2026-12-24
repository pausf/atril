import { describe, expect, it, vi } from 'vitest'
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

describe('odd shapes of a change document', () => {
  it('ids, blocks and sections hold with odd spacing', async () => {
    // ID and the regexes of the module are built at import: a fresh import runs them inside this test.
    vi.resetModules()
    const m = await import('./closes')
    expect(m.splitCloses('a · Closes: AW640,  F1, 1W2, W640x, ab1').ids).toEqual(['AW640', 'F1'])
    expect(m.splitCloses('a · Closes:W1')).toEqual({ text: 'a', ids: ['W1'] })
    const md = [
      'see - **W1** in the middle of a line',
      '  *  **W1** (amended W2) (amended) one - **W9** and # two',
      '\tthree, whose Proof: word stays',
      'flush # four - **W8** end',
      '    Proof: x.test.ts',
      ' \t',
      'after',
      '- **W2** stops at a heading',
      '# heading',
      'after',
      '- **W3** stops at a sibling',
      '  -  **W4** sibling',
      '- **W5**   (amended W1 later) five',
      '- **W6** says (amended) inside'
    ].join('\n')
    expect(m.criterionText(md, 'W1')).toBe('(amended) one - **W9** and # two three, whose Proof: word stays flush # four - **W8** end')
    expect(m.criterionText(md, 'W2')).toBe('stops at a heading')
    expect(m.criterionText(md, 'W3')).toBe('stops at a sibling')
    expect(m.criterionText(md, 'W5')).toBe('five')
    expect(m.criterionText(md, 'W6')).toBe('says (amended) inside')
    expect(m.criterionText('- **w7** x', 'w7')).toBeUndefined()
    expect(m.criterionText(`- **W1** ${'x'.repeat(400)}`, 'W1')).toBe('x'.repeat(400))
    expect(m.criterionText(`- **W1** ${'x'.repeat(401)}`, 'W1')).toBe(`${'x'.repeat(399)}…`)
  })

  it('the listed criteria skip what is no criterion', async () => {
    vi.resetModules()
    const m = await import('./closes')
    const text = [
      'a ## Verification criteria in a line',
      '##   Verification criteria  ',
      'Proof: of nothing',
      'loose words',
      '- **AB12** one  ',
      '   two ```not a fence``` ',
      '     Proof: a.test.ts  ',
      '  ```',
      '- **W9** fenced',
      '  ```',
      'after the fence',
      '- **W2** two',
      ' ',
      'after a blank',
      'a ## Other in a line',
      '- **W3** three',
      '',
      'x ``` y',
      'z```',
      '## Next',
      '- **W4** in another section'
    ].join('\n')
    expect(m.listedCriteria([{ name: 'proposal.md', text }])).toEqual(['- **AB12** one two ```not a fence```', '  - Proof: a.test.ts', '- **W2** two', '- **W3** three'])
    expect(m.listedCriteria([{ name: 'proposal.md', text: '# nothing' }])).toEqual([])
  })
})
