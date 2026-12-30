# The panel rests with the window

Targets: flow-status

## Outcomes

- With the window hidden nobody asks for the boxes, and coming back shows them at once.

## Scope boundaries

In: when they are asked. Out: how they are worked out (F46).

## Constraints

- In sight, everything as until now.

## Prior decisions

- **Hidden, the panel asks nothing**, 2026-12-30: no notice comes from it.

## Task breakdown

- the poll

## Verification criteria

- **F22** (amended) While the stage is Construir or later, Atril shall ask for the boxes (F36) every 3 seconds with the window in sight, not while it is hidden and at once on coming back,
  skipping a tick while the previous request has not answered, and keep a slower answer for the same workspace, box
  and file instead of dropping it.
  Proof: src/renderer/flow/boxes.test.ts the live diff shows even when it answers slower than the 3 s poll
  Proof: src/renderer/flow/boxes.test.ts hidden, nobody asks for the boxes
- **F38** (amended) While the stage is Construir or later and there is a checklist, the panel shall show it as a timeline:
  when there are closed boxes, first one button «✓ {n} casillas hechas» («✓ 1 casilla hecha» for one), folded by default with `aria-expanded`, which when pressed shows the closed boxes under it — each a button, folded, that opens its files and diff — and when pressed again hides them; then the current box open with its files and the
  diff of its first file; the first 3 pending boxes greyed and «+{n} más» for the rest; the timeline asked again as
  F22 says while it shows. Ceiling: the fold's clauses (singular, plural, folded, open, folded again, absent with no closed box) are one test.
  Proof: src/renderer/flow/boxes.test.ts the checklist shows each box with its code
  Proof: src/renderer/flow/boxes.test.ts done boxes fold into one line
