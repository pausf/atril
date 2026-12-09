# rows-and-welcome — flow-status

Targets: flow-status

## Outcomes

The checklist's done boxes fold into one «✓ N casillas hechas» line that opens them, so the current box sits near the top of the panel.

## Scope boundaries

**In:** `src/renderer/flow/Boxes.tsx`, `src/renderer/flow/boxes.test.ts`, the fold row's rule in `src/renderer/styles.css`.
The fold row's class is `fx-done`, not the pending row's `fx-fold`.
**Out:** storing the fold; «ahora · file · n subagentes» on the current box; the pending boxes' «+{n} más».

## Constraints

- jsdom has no layout: «near the top» is proved by the DOM order (the fold row, then the current box) and seen in the real window.

## Prior decisions

- (2026-12-09, rows-and-welcome) Done boxes fold behind one button, folded by default, per panel mount (assumed).

## Verification criteria

- **F38** (amended) While the stage is Construir or later and there is a checklist, the panel shall show it as a timeline:
  when there are closed boxes, first one button «✓ {n} casillas hechas» («✓ 1 casilla hecha» for one), folded by default with `aria-expanded`, which when pressed shows the closed boxes under it — each a button, folded, that opens its files and diff — and when pressed again hides them; then the current box open with its files and the
  diff of its first file; the first 3 pending boxes greyed and «+{n} más» for the rest; the timeline asked again every
  3 seconds while it shows, skipping a tick while one is pending. Ceiling: the fold's clauses (singular, plural, folded, open, folded again, absent with no closed box) are one test.
  Proof: src/renderer/flow/boxes.test.ts the checklist shows each box with its code
  Proof: src/renderer/flow/boxes.test.ts done boxes fold into one line
