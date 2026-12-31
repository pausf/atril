# What the factory keeps

Targets: workspaces

## Outcomes

- What one chose in the factory, and what one has already seen there, is still so after opening Atril again.

## Scope boundaries

In: two keys of `ui.json`. Out: what the factory does with them (skills, K60).

## Constraints

- A file edited by hand, or from another version, never breaks the window.

## Prior decisions

- What was seen is kept by repo, with `*` for the ones that are in all: only so the first look at a repo is not all new.

## Task breakdown

- the two keys, clean

## Verification criteria

- **W1923** `ui.json` shall keep `skillSteps`, the step the person chose for a skill by its full name, and `skillsSeen`, by repo id or `*`, the full names already seen in the factory. A step that is not one of the ten nor `all`, a name that is not text of 1 to 200 characters, and a value of another shape shall be dropped on reading and on writing, alone; at most 1000 steps, 100 repos and 2000 names in each shall stay, the last ones. `skillSteps` shall be merged name by name, `null` forgets one; `skillsSeen` repo by repo.
  Proof: src/main/ui.test.ts the steps chosen and the skills seen are kept clean
