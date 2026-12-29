# automations-list: workspaces

Targets: workspaces

## Outcomes

As in `proposal.md`: «Automations» has a list of its own.

## Scope boundaries

Only the sentence that named what this change moves.

## Constraints

None of its own.

## Prior decisions

None of its own.

## Task breakdown

- With the list, in `proposal.md`.

## Verification criteria

- **W1483** (amended) While the window is at least 1240 px wide, a screen other than Trabajo, Batuta (W1803) and Automatizaciones (AU21) is open and the sidebar is not hidden (W1573), the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the person presses a work's row in it, the window shall show that work in Trabajo, in «Uno». One test holds both clauses; the hidden case is W1573's.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room
