# The subagents on the phone, with their branch

Targets: mobile

## Outcomes

«Team» on the phone says of each subagent the branch it made.

## Scope boundaries

- Out: the home, that lists the subagents of a work by name (PH51).

## Constraints

- Nothing wider than 390 px, whatever the name of the branch.

## Prior decisions

- The branch goes under the text, and not at the right as on the Mac: there is no room beside the name (his choice, in the drawing).

## Task breakdown

- `team` carries the branch, and the page draws it.

## Verification criteria

- **PH55** (amended) While «Team» is on screen, the page shall ask with each look of the works for the subagents of that work, and list them as PH56 orders them, each with its state as a sign (W1524) and in words, its kind, how long it has run or ran beside it (nothing when it was cut off: it is not known), its own branch (W1707) under the rest, with its symbol and in one line, cut where it does not fit, what it was asked in a line, its last step or, once it ended, the first line of its answer, and how many steps, of the latest 200; the step of Libretto with its parts is in the heading, that every side has. Pressed, one shall show its whole ask as the Mac keeps it when it says more than that line, its latest steps and its answer. Without subagents it shall say so. Ceiling: jsdom has no layout: that nothing is wider than the screen is seen in the real app.
  Proof: src/renderer/phone/team.test.tsx each subagent says what it is at, and pressed, all it did
  Proof: src/renderer/phone/team.test.tsx the team is asked for only while it is on screen
  Proof: src/renderer/phone/team.test.tsx each subagent says the branch it made
- **PH56** (amended) When a phone asks for `team` with a work, the system shall answer its subagents joined by id, those that run first and the latest of each first, with what each was asked (its description, and its prompt), its latest 40 steps and how many of them the Mac read, its answer, and its own branch (W1707) if any; in the first three a file of the work from its folder and the home as `~`; a subagent whose transcript cannot be read shall come with its kind, its times and its description alone.
  Proof: src/main/phone/ops.test.ts a team goes with what each one did, and nothing of where
  Proof: src/main/phone/ops.test.ts a team goes with the branch each one made
