import { mkdirSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { cleanTmp, tmp } from '../test-helpers'
import { listBoxes, readChecklist } from './checklist'

afterEach(cleanTmp)

describe('readChecklist', () => {
  it('fenced and out of section boxes do not count', async () => {
    const dir = tmp()
    writeFileSync(
      join(dir, 'proposal.md'),
      [
        '# P',
        '- [ ] stray before the section',
        '## Checklist',
        '- [x] one',
        '```',
        '- [ ] inside a fence',
        '```',
        '* [ ] two',
        '### Sub heading still counts? no: ## only closes',
        '## Notes',
        '- [ ] after the section'
      ].join('\n')
    )
    expect(await readChecklist(dir)).toEqual({ file: 'proposal.md', total: 2, closed: 1, firstOpen: 'two' })
  })

  it('a closed box carries the line that proved it', () => {
    const proofs = (text: string) => listBoxes(`## Checklist\n${text}`, true).map((b) => b.proof)
    expect(proofs('- [x] a · Closes: F1\n  Evidence: unit green; 3 · Mutation: 2 red · Mutation: 91% (11/12)')).toEqual([{ evidence: 'unit green; 3 · Mutation: 2 red', mutation: '91% (11/12)' }])
    // Its text goes on in the next indented lines, and may start after the box's own wrapped text.
    expect(proofs('- [x] a box that\n  wraps\n  Evidence:   one\n\ttwo  \n    three')).toEqual([{ evidence: 'one two three' }])
    expect(proofs('- [x] a\n  Evidence:\n  below')).toEqual([{ evidence: 'below' }])
    // The lines below a box end at a blank line, a line without indent, a box or a fence.
    for (const end of ['', 'plain text', '- [ ] b', '  - [ ] b', '```', '  ```']) {
      expect(proofs(`- [x] a\n  Evidence: yes\n${end}\n  no`)[0], end).toEqual({ evidence: 'yes' })
      expect(proofs(`- [x] a\n${end}\n  Evidence: no`)[0], end).toBeUndefined()
    }
    // One box's line is not another's.
    expect(proofs('- [x] a\n- [x] b\n  Evidence: of b\n- [x] c')).toEqual([undefined, { evidence: 'of b' }, undefined])
    // An open box, no line, nothing written, and a line that only mentions it.
    expect(proofs('- [ ] a\n  Evidence: x')).toEqual([undefined])
    expect(proofs('- [x] a')).toEqual([undefined])
    expect(proofs('- [x] a\n  Evidence:  ')).toEqual([undefined])
    expect(proofs('- [x] a\n  see Evidence: x\nEvidence: x')).toEqual([undefined])
    // The box's own text is what it was, and one with no proof carries no such field.
    expect(listBoxes('- [x] a  ', false)).toStrictEqual([{ text: 'a', closed: true }])
    expect(listBoxes('- [x] a\n  Evidence: x', false)).toEqual([{ text: 'a', closed: true, proof: { evidence: 'x' } }])
  })

  it('falls back to tasks.md then plan.md', async () => {
    const dir = tmp()
    writeFileSync(join(dir, 'proposal.md'), '## Checklist\nnothing\n')
    writeFileSync(join(dir, 'plan.md'), '- [ ] old\n')
    expect(await readChecklist(dir)).toMatchObject({ file: 'plan.md', total: 1 })
    writeFileSync(join(dir, 'tasks.md'), '- [X] a\n- [ ] b\n')
    expect(await readChecklist(dir)).toEqual({ file: 'tasks.md', total: 2, closed: 1, firstOpen: 'b' })
    mkdirSync(join(dir, 'x'))
    expect(await readChecklist(join(dir, 'x'))).toBeNull()
  })
})
