Targets: flow-status

## Outcomes

The files that changed are the work's own.

## Scope boundaries

In: the change list. Out: how it is shown.

## Constraints

As in `proposal.md`.

## Prior decisions

None new.

## Task breakdown

- a worktree inside another is not one of its files

## Verification criteria

- **F18** (amended) The change list shall contain every file that differs from the workspace's base commit — committed, uncommitted, and untracked-but-not-ignored — each with its status (A, M or D; a rename as D of the old path and A of the new) and its added and removed line counts (0 and 0 for a binary file, tracked or untracked), and never another worktree that lives inside it.
  Proof: src/main/flow/changes.test.ts lists committed, uncommitted and untracked changes
  Proof: src/main/flow/changes.test.ts another worktree inside is not a changed file
