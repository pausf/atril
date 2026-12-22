# show-box-evidence

Tracker: none
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> mira las cosas nueva de libretto para meterlo en atril

## Reading

Libretto's write-tasks 2.2 (box-closing-line, 17 Dec) puts one indented line under each closed box: `Evidence: … · Mutation: 91.67% (11/12, floor 80) …`. Atril's checklist reader (`src/main/flow/checklist.ts`) skips it. Show it under each closed box in Atril's view of the change, so what proved a box is one glance away.

## Decision log

### Session 2026-12-22
- Q: where does it show? → A: in the panel's timeline, under each closed box, once «✓ n casillas hechas» is unfolded (assumed; if wrong, move it inside the box's own fold)
- Q: how much of it? → A: two lines at most for each of the two paragraphs while the box is folded, all of it when the box is open (assumed)
- Q: is the mutation score judged? → A: no: it is shown as written, with no colour, because the floor is the project's (assumed)
- Q: approach? → A: the checklist reader keeps the text beside each box and it travels in `FlowBox` (assumed). Rejected: a second read from the window when a box is opened: one more request for text main already holds

## Outcomes

- With the done boxes unfolded, the person reads what proved each one without opening its code or the document.
- A change with no such lines looks as it does today.

## Scope boundaries

**In:** `src/main/flow/checklist.ts`, `src/main/flow/boxes.ts`, `FlowBox` in `src/preload/api.ts`, `src/renderer/flow/Boxes.tsx`, `styles.css`, Spanish texts, the user map.
**Out (named):** judging or colouring the score; the evidence of finished works in the history; the copied report; a warning for a closed box with no evidence.

## Constraints

- The text comes from a file an agent wrote: it is drawn as text, never as HTML or Markdown.
- Counting boxes and matching them across commits (F36) stay as they are: the closing line is not part of a box's text.

## Prior decisions

- (2026-12-22, show-box-evidence) The mutation score is shown as the document writes it, never judged by Atril (assumed).

## Task breakdown

- What proved a closed box, read and shown under it.

## Verification criteria

- **F52** When one of the indented lines right below a closed box of the checklist starts with `Evidence:`, main shall send with that box `proof.evidence`: the text after `Evidence:` joined by single spaces with the indented lines that follow it. The lines below a box end at the first blank line, line without indent, box or code fence; and, where that text holds ` · Mutation: `, `proof.evidence` shall be what comes before the last one and `proof.mutation` what comes after. An open box, a closed box with no such line and an `Evidence:` whose joined text is empty shall send no `proof`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/checklist.test.ts a closed box carries the line that proved it
  Proof: src/main/flow/boxes.test.ts the proof of a closed box reaches the window
- **F53** While the done boxes are unfolded (F38), the panel shall show under each closed box with `proof` one paragraph `p.fx-ev` with «Prueba: {evidence}» and, when there is `mutation`, a second `p.fx-ev` with «Mutación: {mutation}», as plain text; the paragraphs shall carry the class `cut`, and the paragraph's whole text, label included, as `title`, only while that box is folded; a box with no `proof` shall show none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/boxes.test.ts a done box says what proved it
- **F54** `styles.css` shall limit `.fx-ev.cut` to two lines (`display: -webkit-box`, `-webkit-box-orient: vertical`, `-webkit-line-clamp: 2`, `overflow: hidden`) and give `.fx-ev` `overflow-wrap: anywhere`. Ceiling: jsdom has no layout; the drive sees the two lines.
  Proof: src/renderer/flow/boxes.test.ts a done box says what proved it

## Approach

### Summary

`listBoxes` already walks the checklist line by line. It also keeps the closing line of the last closed box; `boxes.ts` copies it into `FlowBox`; `ClosedBox` draws it.

### Technical context

TypeScript, React 19, Vitest. Blast radius: 4 source files, `styles.css`, the Spanish catalog, 3 test files.

### The approach

- `BoxItem` gains `proof?: { evidence: string; mutation?: string }`. The walker remembers the closed box it has just read and gathers its lines while they qualify; the split happens once, when the gathering ends.
- `computeRanges`'s box builder copies `item.proof` when present. The plan cache is keyed by the checklist's date and size, so an added line refreshes it.
- `ClosedBox` draws the paragraphs between its button and its code.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Ask main for the evidence when a box is opened | One more request, and it hides what should be one glance away |
| Render it as Markdown | The text is an agent's; plain text is enough and safe |

### Risks

| Risk | What catches it |
|---|---|
| The line changes how boxes are counted or matched | F52's test and the existing tests of the ranges |
| Long evidence makes the panel endless | F54's clamp; the drive |

### Validation and rollback

`pnpm check`, `pnpm mutate`, a drive with a real-looking checklist. One revert.

### Complexity deliberately kept

None.

## Checklist

- [ ] A closed box says what proved it · Closes: F52, F53, F54
