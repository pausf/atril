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
