# mutate-skips-data

Tracker: none
Queued: 2026-12-21

## The ask, verbatim

> sigue sin parar

(found while landing lens-classification, PR #67)

## Reading

`pnpm mutate` with no arguments reads red on any branch that edits a data file: `src/preload/i18n-es.ts` (catalog strings) or the dev snapshot samples in `src/main/index.ts`. Their string mutants survive, the file scores 0%, and the allowlist cannot help because a justified survivor still counts against the floor. Earlier changes passed files by hand, so these were never scored. `scripts/mutate.mjs` already skips test helpers (`HELPERS`); skip the catalog the same way, and move the snapshot samples out of `index.ts` into a file it skips, so the gate measures logic only.
