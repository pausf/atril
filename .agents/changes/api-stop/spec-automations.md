# The line of the night stops when Claude fails for all

Targets: automations

## Outcomes

A night with the session expired costs one task, not all of them.

## Scope boundaries

- Out: starting again by itself.

## Constraints

- It looks only at the works it opened since the person's press.

## Prior decisions

- An error that is not the session nor the limit may be of one task alone: two in a row are needed (assumed).

## Task breakdown

- The line asks why the last ones stopped before it opens another.

## Verification criteria

- **AU20** When it is about to open a task and the last work it opened since the press stopped for `login` or `limit` (W1684), or the last two for `failed`, the line shall turn off and say which, as AU15. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the line does not spend its tasks while Claude fails
  Proof: src/main/automations-start.test.ts a work of the line that only waits for its own shell lets the next one go
