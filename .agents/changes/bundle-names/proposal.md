# The bundled Libretto names no other app

Tracker: conversation
Targets: workspaces
Touches: scripts/libretto-own.mjs scripts/libretto-own.test.ts resources/libretto/**
Durable decisions: the one in Prior decisions below

## The ask

He asked for every reference to other tools of the kind to go from the code, the specs and the comments (30 December).

## The reading

Atril's own files name none. Three files of the bundled Libretto do: its script that cleans worktrees asks another app first, a section says how to make a worktree in it, and a table names where an item that is not bundled comes from.

## Decision log

### Session 2026-12-30

- Q: in Libretto itself, or only in Atril's copy? → A: only in Atril's copy (assumed): Libretto runs outside Atril too, where that app may be there. If wrong: the same cut in Libretto's repository, and these patches go

## Outcomes

- No file of the repository names them, and no later version of Libretto brings them back.

## Scope boundaries

In: the three files, on each bundling. Out: Libretto's own repository; the licences of what is bundled, that stay whole.

## Constraints

- The patches do not write the name either: it is read from the text.

## Prior decisions

- **Atril's copy of Libretto knows only git's worktrees**, 2026-12-30. Atril makes and removes its own (W1416 stays: a locked one is refused by git).

## Task breakdown

- the three patches

## Verification criteria

- **W1404** (amended) Where `~/gitrepos/libretto-automata` holds the commit `resources/libretto/.claude-plugin/plugin.json` records as `version`, every file Libretto's `skills`, `agents`, `commands`, `LICENSE`, `THIRD-PARTY.md` and `licenses` hold at that commit (dotfiles included) shall be in the bundle at the same path: `agents/<name>.md` equal to `pinModels(<upstream>, <name>)`, the five files of W1405, W1412 and W1864 equal to their patch of upstream, every other one byte-identical; and the bundle shall hold no further file but `.claude-plugin/plugin.json`, `hooks/hooks.json` and what is under `bin/`. Libretto landing commits past the recorded one shall not change this check's result.
  Proof: src/main/libretto-bundle.test.ts the bundle is libretto at its recorded commit plus atril's patches
- **W1864** The bundling shall take out of `skills/record-work/worktree-cleanup` all that asks another app for a worktree, leaving what git does, out of `skills/build-and-check/SKILL.md` the section that makes one in it, and out of `THIRD-PARTY.md` the section of what is not vendored; if any of those places is absent or repeated, or the app's name is still in the script, then it shall throw naming the file. Ceiling: one test holds a case per clause.
  Proof: scripts/libretto-own.test.ts the other app that upstream knows is taken out whole or refused

## Approach

### Summary

Three more entries in `OWN`, where Atril's edits to Libretto already are.

### Technical context

`scripts/libretto-own.mjs`, run by `bundle-libretto.mjs`. Blast radius: that file, its test and three bundled ones.

### The approach

Each patch cuts by the shape of the text and refuses when it is another. The script's own self-test goes on passing.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Edit the three files by hand | the next version brings them back, now by itself |

### Risks

| Risk | What catches it |
|---|---|
| Upstream rewrites one of those places | the bundling throws, and the workflow leaves an issue (D7) |

### Validation and rollback

The test, the self-test of the script, and a search of the whole repository. Rollback: one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the bundled copy names no other app · Closes: W1404, W1864
  Evidence: libretto-own.test.ts 3 of 3, libretto-bundle.test.ts 6 of 6, the script's self-test 11 of 11, no name left in the repository · Mutation: not run — scripts/ is outside the gate
