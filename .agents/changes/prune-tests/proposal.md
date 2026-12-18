# prune-tests

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Coordinator brief (18 dic 2026): «find redundant tests (assertions fully covered by another test) and delete/merge them. Safety net: for every src file whose tests you touch, run `pnpm mutate` (whole-file mode) BEFORE and AFTER; score must not drop and no new survivor. Never remove a test cited by a lesson's `Check:` or a spec `Proof:` (rules.test.ts enforces). List each removed/merged test, what it duplicated, and before/after scores in the proposal. Conservative: when unsure, keep.»

## What was found (18 Dec)

- 928 `it(`/`test(` across 180 test files. A scan of every pair of tests in the same file whose `expect` lines are a subset of another's gave 14 pairs over 12 candidate tests; 8 of those tests have a title cited in `.agents/` (kept by rule). Of the other 4, three assert the same line on a different setup or path, so they are not duplicates: `src/renderer/doctor.test.ts` «no problems means no chip» (the `TopBar` alone, against an `App` install flow), `src/renderer/inbox/inbox.test.ts` «a context without openJiraSettings falls back to ajustes» (a context without the callback; two pairs), `src/renderer/qa-screen.test.ts` «the QA pane dying ends Probando» (the pane dying, not the report answering). A read of the pure-module tests (`closes`, `ui`, `avisos`, `stage`, `difftext`, `login-path`, `burst`, `net-problem`, `context`, `cost`) found them already one `it` per behaviour.
- One real duplicate: `src/main/ui.test.ts` «starts with the tutorial pending and the automatic theme» asserts `readUi()` on an empty home equals the defaults. The defaults on that path are also asserted whole by «drops invalid values and survives a corrupt file» (a patch of invalid values read back as exactly the defaults) and field by field by the file's other tests, each of which starts from an empty home.
- `pnpm mutate --whole src/main/ui.ts`, before: **75.7 %** (181 mutants, 137 killed, 38 survived, 6 no coverage; 44 survivors listed); the same run with that test removed: **75.7 %**, the same 44 survivors, and every mutant's status identical (`.mutation/mutation.json` compared mutant by mutant: 0 differences). The file sits under the 80 % floor before and after; its survivors are not this change's (named below).

## Decision log

### Session 2026-12-18
- Q: What counts as redundant? → A: a test every assertion of which another test makes on the same path, and whose removal leaves every mutant of its source file with the same status; any doubt keeps it (assumed).
- Q: Merge tests that share setup? → A: no: a merge rewrites titles that lessons and specs cite and buys nothing a reader can see (assumed).
- Q: Only one test goes. Worth a change? → A: yes: the search and its rejections are the result, written here so the next prune starts from them (assumed).

## Outcomes

The suite holds one test fewer, `ui.ts`' mutation result is unchanged mutant by mutant, and every test cited by a lesson or a spec is still there.

## Scope boundaries

**In:** `src/main/ui.test.ts` (one test removed), `.agents/lessons.md`.
**Out (named):** the 44 survivors of `ui.ts` (below the floor before this change; killing them is its own change); merging tests; the cited candidates; tests that spawn processes (a whole-file mutation run of `workspaces.ts` or `status.ts` costs minutes per file and none showed a duplicate by the scan).

## Constraints

- No test cited by a `Check:` or a `Proof:` is removed (`src/main/rules.test.ts`).
- `pnpm mutate --whole` on each touched source file before and after: same score, no new survivor.

## Prior decisions

- (2026-12-18, prune-tests) A test is removed as redundant only when another test makes its assertions on the same path and a whole-file mutation run of its source shows every mutant with the same status without it (assumed).
- (2026-12-18, prune-tests) Redundant tests are removed, not merged, so cited titles never change (assumed).

## Task breakdown

- remove the duplicate from `ui.test.ts`
- mutation before and after, compared mutant by mutant

## Verification criteria

- **W1334** When `ui.json` holds invalid values, `readUi` shall return exactly the defaults (`tutorialSeen: false`, `theme: 'auto'`, `folded: {}`, `language: 'system'`, `palette: 'original'`). Ceiling: the empty-home read is no longer asserted on its own; the whole-file mutation run shows no mutant it alone killed.
  Proof: src/main/ui.test.ts drops invalid values and survives a corrupt file

## Approach

Delete the `it` block; run `pnpm mutate --whole src/main/ui.ts` with and without it and compare `.mutation/mutation.json` per mutant (location, mutator, replacement → status). Video: test count before/after, both mutation scores, gates green.

### Risks
- A mutant killed only by the removed test would show as a new survivor: the per-mutant comparison catches it (seen: none).

## Checklist

- [ ] 1. Remove «starts with the tutorial pending and the automatic theme»; mutation before/after equal mutant by mutant. Closes: W1334
- [ ] 2. Lesson with `Check:`; video `/private/tmp/claude-501/s/595917088769/scratchpad/atril-prune-proof/prune-tests.mp4`: test count before/after, mutation scores, gates green.
