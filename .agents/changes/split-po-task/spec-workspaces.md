# split-po-task — workspaces

Targets: workspaces

## Outcomes

One rule says when a split is complete, and the window and main both read it.

## Scope boundaries

**In:** `src/preload/split.ts`. **Out (named):** everything else of the split, which is work-inbox's.

## Constraints

- Pure: no DOM, no Node, no `t()`; the window puts the words.

## Prior decisions

- (2026-12-22, split-po-task) The rule lives in `src/preload/`, the one folder both sides may import.

## Task breakdown

- The rule and its test.

## Verification criteria

- **W1434** `splitProblems(criteria, pieces)` shall return, in this order: `{ kind: 'loose', at }` with the positions no piece has, `{ kind: 'twice', at }` with the positions more than one piece has, `{ kind: 'empty', at }` with the pieces with no criterion, `{ kind: 'untitled', at }` with the pieces whose trimmed title is empty, `{ kind: 'same', at }` with the pieces whose trimmed title an earlier piece has, and `{ kind: 'few', at: [] }` with fewer than two pieces; each only when it has something, and `[]` for a complete split. Ceiling: one test holds a case per kind.
  Proof: src/preload/split.test.ts a split is complete only when nothing is loose, repeated, empty or untitled
