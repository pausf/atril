import { expect, it } from 'vitest'
import { planOf } from './plan'

const proposal = (body: string): { name: string; text: string }[] => [{ name: 'proposal.md', text: body }]

it('the plan is read from the proposal', () => {
  const full = [
    '# mail',
    '## Outcomes',
    '',
    '- A **mail** goes to `ops`',
    '  when the price moves.',
    '- It says why.',
    '- A third one.',
    '## Scope boundaries',
    '',
    'In: the mail. Out: the phone,',
    'and **texts**.',
    '',
    'Something else.',
    '## Verification criteria',
    '- **W1** one',
    '  Proof: a.test.ts one',
    '- [W2] two',
    '  - not one',
    '- plain',
    '```',
    '- **W9** fenced',
    '```',
    '## Checklist',
    '- [x] first',
    '- [ ] second'
  ].join('\n')
  const spec = { name: 'spec-mr.md', text: '## Verification criteria\n- **M1** (amended) three\n## Checklist\n- [ ] not counted\n' }
  const other = { name: 'notes.md', text: '## Verification criteria\n- **N1** not read\n' }
  expect(planOf([...proposal(full), spec, other])).toEqual({ will: 'A mail goes to ops when the price moves. It says why.', wont: 'the phone, and texts.', checks: 3, parts: 2 })
  // Without a list, the first paragraph.
  expect(planOf(proposal('## Outcomes\n\nThe person sees\nthe price.\n\nMore.\n'))).toEqual({ will: 'The person sees the price.', wont: '', checks: 0, parts: 0 })
  // An «Out:» in a list ends with its item, its continuation included.
  expect(planOf(proposal('## Scope boundaries\n- In: a.\n- Out: b,\n  and c.\n- Ceiling: d.\n'))!.wont).toBe('b, and c.')
  // What the document does not have is empty.
  expect(planOf(proposal('# only a title\n## Scope boundaries\nIn: all.\n'))).toEqual({ will: '', wont: '', checks: 0, parts: 0 })
  // A smaller heading is no section and no text, and more than one space after the marks is still a heading.
  expect(planOf(proposal('##  Outcomes\n### Part\nIt works.\n'))!.will).toBe('It works.')
  // Only the specs beside it count, by their whole name.
  const criteria = '## Verification criteria\n- **M1** a\n'
  expect(planOf([...proposal(criteria), { name: 'my-spec-a.md', text: criteria }, { name: 'spec-a.md.bak', text: criteria }])!.checks).toBe(1)
  // Headings inside a fence are text, and another kind of fence does not close it.
  expect(planOf(proposal('```\n~~~\n## Outcomes\n- no\n```\n'))!.will).toBe('')
  expect(planOf(proposal('```\n## Outcomes\n- no\n```\n'))!.will).toBe('')
  expect(planOf([spec])).toBeNull()
})
