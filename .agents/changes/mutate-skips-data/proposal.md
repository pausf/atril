# mutate-skips-data

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> sigue sin parar

(found while landing lens-classification, PR #67)

## Reading

`pnpm mutate` with no arguments reads red on any branch that edits a data file: `src/preload/i18n-es.ts` (catalog strings) or the dev snapshot samples in `src/main/index.ts`. Their string mutants survive, the file scores 0%, and the allowlist cannot help because a justified survivor still counts against the floor. Earlier changes passed files by hand, so these were never scored. `scripts/mutate.mjs` already skips test helpers (`HELPERS`); skip the catalog the same way, and move the snapshot samples out of `index.ts` into a file it skips, so the gate measures logic only.

## Decision log

### Session 2026-12-29

- Q: what of the ask is already done? → A: the gate already skips the Spanish catalog, the test helpers and the invented tasks of the photographs; left are the photograph samples in `src/main/index.ts` and the two files that only wire (assumed)
- Q: skip `index.ts` as a name? → A: no: by exact path, so a file of the same name elsewhere is still mutated (assumed)
- Q: `src/main/index.ts` is not only wiring, it has branches; is skipping it honest? → A: yes with a ceiling: no test imports it, so its mutants all survive whatever it says; what must not happen is logic arriving there unseen, and a count of its branches and loops refuses that (assumed)
- Q: does `fakeQaForge` move too? → A: no: it is a stand-in that reads and writes, not a sample (assumed)

## Outcomes

- A branch that edits the photograph samples or the wiring no longer reads red in `pnpm mutate` for that.
- Logic put into a file the gate does not look at turns a test red.

## Scope boundaries

In: `scripts/mutate.mjs`, the photograph samples in their own file, a ceiling on the branches of each file skipped by path.

Out: testing what `index.ts` already decides, or moving it out; skipping any other file; changing the floor or the allowlist.

## Constraints

- Skips added by this change are exact paths, never a pattern.
- What the app shows, photographed or not, does not change.

## Prior decisions

- A file that only wires or only holds data is skipped by its exact path, with a ceiling on its branches and loops (assumed, 2026-12-29). Ceiling: a branch swapped for another, or logic with no branch (a sum, a chain of calls), is not seen.

## Task breakdown

- the samples leave `index.ts`, and the gate skips the three files under their ceilings

## Verification criteria

- **W1315** (amended) When `pnpm mutate` runs with no files, it shall mutate only non-test `.ts`/`.tsx` files under `src` (not `*.d.ts`, `mockApi.ts`, `test-helpers.ts`, the Spanish catalog `i18n-es.ts`, the invented tasks of the photographs `jira/fake.ts`, nor the files of W1740) that still exist, and in them only the lines changed since the merge-base of `HEAD` with `origin/main` (else `main`; with `--base <ref>`, that ref), committed or not; untracked files whole; with `--whole`, the changed files whole; with files named, those files whole.
  Proof: scripts/mutate.test.ts only the changed source lines are mutated
- **W1740** `pnpm mutate` shall not mutate `src/main/index.ts`, `src/preload/index.ts` nor `src/main/snapshot-samples.ts`, each taken by its exact path: a file of the same name in another folder shall be mutated.
  Proof: scripts/mutate.test.ts the wiring and the samples are skipped by their exact path
- **W1741** Each file that `pnpm mutate` skips by its path shall have at most its ceiling of branches and loops (`if`, `?:`, `case`, `catch`, `for`, `while`, `do`, `&&`, `||`, `??`, `?.` and their assignments): none in `src/preload/index.ts` and `src/main/snapshot-samples.ts`, and in `src/main/index.ts` those it had when it was skipped; a path skipped with no ceiling shall fail. Ceiling: one test holds a case per clause.
  Proof: scripts/mutate.test.ts a file skipped by path gains no branch
- **W1742** The invented MR list, notices, scores, threads, subagents and their log, drafts and MR page of the photographs shall be declared in `src/main/snapshot-samples.ts`, not in `src/main/index.ts`.
  Proof: scripts/mutate.test.ts the photograph samples live outside the wiring

## Approach

### Summary

`src/main/snapshot-samples.ts` takes the `fake*` samples; `scripts/mutate.mjs` gains `UNMUTATED`, three exact paths; `scripts/mutate.test.ts` holds the ceiling of each, counted on the syntax tree with `typescript`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a line ratchet only | a branch fits in a line that is already there |
| skip every `index.ts` | it would hide any logic file of that name |
| test `index.ts` with Electron doubled | a large harness for what is one call after another |
| a `// Stryker disable` in each file | the file still counts as scored, and the reason is spread around |

### Risks

| Risk | What catches it |
|---|---|
| logic lands in a skipped file | W1741's test |
| a sample lost or changed in the move | typecheck; the text is moved as it was |

### Validation and rollback

The tests above and both typechecks. One revert.

## Checklist

- [x] the samples move and the gate skips the three files by path, each under its ceiling · Closes: W1315, W1740, W1741, W1742
  Evidence: three tests seen red, then mutate, rules and harness tests 37/37, both typechecks and eslint clean · Mutation: nothing to mutate, the only source changed is in skipped files
