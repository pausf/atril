# mutation-testing

Tracker: none
Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> «habla de test mutation?» … «haz todo» (Pau, 17 dic 2026), after a talk listing «Mutation testing: comprobar que los tests son de verdad y no trampas al solitario» as the big gap. Coordinator brief: Stryker with its vitest runner, only on the source files a branch changes (git diff of `src/**` non-test .ts/.tsx against the merge-base with main), `pnpm mutate` plus explicit files, incremental, report in a gitignored folder; a per-file floor picked from a measured baseline; surviving mutants either killed by a better test or listed with a one-line reason in a committed allowlist, and the command fails on unjustified ones; not in `pnpm test`; a gate in CLAUDE.md and the recording recipe; run it on this branch's files and 2–3 important modules, kill the real survivors; a lesson with its `Check:`.

## Decision log

### Session 2026-12-17
- Q: Which Stryker? → A: `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10.1.1 (peer `vitest >=2`), checked against the current docs: `testRunner: vitest`, `vitest.related` (default true: only the tests that import the mutated file), `--mutate` with globs or `file:start-end` ranges, `--incremental` with `incrementalFile`, `jsonReporter.fileName`. Under pnpm the runner is not found unless listed in `plugins` (measured: «no TestRunner plugins were loaded»).
- Q: Whole files or changed lines by default? → A: changed lines (assumed). Measured: `findings.ts` (40 lines) is imported by `App.tsx`, so `related` pulls 478 tests and the dry run alone takes 3 min; whole `App.tsx` (~1000 lines, ~1500 mutants) would take hours. A zero-context `git diff` against the merge-base gives each changed hunk as a Stryker range; untracked files go whole; `--whole` widens changed files to whole files; named files are always whole.
- Q: The base? → A: `git merge-base HEAD origin/main`, else `main`; a stacked branch (this one sits on two unmerged ones) passes `--base <ref>` (assumed) (lesson of 2026-12: a local `main` can be far behind); `git diff <base>` without a second ref covers committed and uncommitted work.
- Q: The floor? → A: **80%** per file. Baseline measured with Stryker on four representative modules: `findings.ts` 94.0%, `assumed.ts` 92.2%, `avisos.ts` 89.5% (82.0% once static mutants are ignored, as configured), `burst.ts` 75.0% (no test of its own; its three survivors were real gaps). 80 is Stryker's own «high», under every module the suite tests on purpose and over the one it only reached by accident; the score counts justified survivors as survivors, so the allowlist cannot whitewash a file below the floor.
- Q: Score formula? → A: Stryker's: (killed + timeout) / (killed + timeout + survived + no coverage); compile and runtime errors and ignored mutants don't count; a file with no valid mutants scores 100.
- Q: Allowlist format? → A: `.agents/mutation-allowlist.md`, one line per survivor `- <file> | <mutator> | <replacement> — <reason>`, matched on all three (not on line numbers, which move); a line without a reason fails the command. The failing run prints the exact line to add (assumed).
- Q: Static mutants? → A: `ignoreStatic: true`. Measured: 77 static mutants (module-level constants) were 10% of the mutants and ~95% of the time, each rerunning all 478 related tests. They are reported as ignored, not counted (assumed: the constants are copy and maps, covered by the i18n and render tests).
- Q: The suite under Stryker? → A: its vitest runner uses worker threads, and two tests stub `HOME` (`qa.test.ts`, `repos.test.ts`): `os.homedir()` reads the process-wide env, so in a thread the stub never reached it and the dry run failed («Falta: node» vs «Falta: node, adb, emulator»: this Mac's real Android SDK counted). Fixed at the source: `userHome()` reads `HOME` first, and `qa.ts` uses it.
- Q: `concurrency`, timeouts? → A: 4 runners (the suite's own `maxWorkers`), `dryRunTimeoutMinutes: 20` (the default 5 timed out on an `App.tsx`-wide dry run under load), `timeoutMS: 20000` like `testTimeout`.
- Q: (spec-reviewer) W1315's edges? → A: `main` only when `origin/main` does not exist or shares no merge-base; a rename counts under its new path (`--diff-filter=AMR`); untracked files pass the same exclusions; a run with nothing to mutate says so and exits 0 (not a criterion: no proof runs `main`).
- Q: (spec-reviewer) W1316's statuses? → A: Killed and Timeout are detected; Survived and NoCoverage are undetected and both can be allowlisted; CompileError, RuntimeError and Ignored don't count; the same verdict for changed lines, `--whole` and named files.
- Q: (spec-reviewer) The `findings.ts` edit? → A: behaviour-preserving: `seen` was only true when `inside` had been, and then `found`/`nothing` decide alone; W1100's own test (unchanged cases plus two new ones) proves it. No `flow-status` criterion changes.
- Q: (spec-reviewer) `atrilHome()` and `claudeDir()` still call `homedir()`? → A: out: every test sets `ATRIL_HOME`/`ATRIL_CLAUDE_DIR` (W42), so threads never reach those fallbacks.
- Q: (spec-reviewer) `main()` and the Stryker call are untested? → A: yes, by design: the pure functions carry the logic; `main` is shown running in the change's video (`mutation-proof/mutation-testing.mp4`), with its exit code.
- Q: What did the first `pnpm mutate --base corrections-as-checks` find? → A: red, as it should: `qa.ts` 0% (6/6 survived: no test ever found adb in an SDK folder), `App.tsx` 87.5% with 12 survivors on lines `flaky-tests` re-indented (⌘↩ in a textarea outside the composer, ⌘⇧E with no current box, ⌘⇧A away from Trabajo, ⌘L on a folded panel: none was tested), `paths.ts` 80% (one static mutant). Each got a test, checked by applying the mutant by hand (red) and reverting; two are allowlisted with their reason.
- Q: Pre-push or pre-commit hook? → A: no: minutes per run; a written gate for changes that touch logic, like the evals are by hand (assumed).

## Outcomes

A branch can ask whether its tests would notice its own code being wrong: `pnpm mutate` mutates the lines it changed under `src`, runs only the tests that import them, and fails naming each file under the floor and each surviving mutant with the allowlist line that would justify it.

## Scope

**In:** `package.json` (`mutate` script, two dev dependencies), `pnpm-lock.yaml`, `stryker.config.json` (new), `.gitignore` (`.mutation/`), `scripts/mutate.mjs` and `scripts/mutate.test.ts` (new), `.agents/mutation-allowlist.md` (new), `src/main/paths.ts` and `src/main/qa.ts` (`userHome`), `src/main/paths.test.ts`, the survivors killed in `src/main/burst.test.ts` (new), `src/renderer/flow/findings.ts` (a dead flag the mutants exposed), `src/renderer/flow/findings.test.ts`, `src/renderer/flow/assumed.test.ts`, the tests that killed the survivors of this branch's own lines (`src/main/qa.test.ts`, `src/renderer/components/composer.test.tsx`, `src/renderer/flow/boxes.test.ts`, `src/renderer/overview.test.ts`, `src/renderer/a11y.test.ts`), `CLAUDE.md` (gate and recipe), `.agents/lessons.md`, `eslint.config.mjs` and `vitest.config.ts` (ignore `.mutation/`); the `Governs:` line of `workspaces` gains `stryker.config.json vitest.config.ts scripts/mutate.mjs scripts/mutate.test.ts .agents/mutation-allowlist.md`.
**Out (named):** `pnpm test` and the git hooks (too slow); CI; the TypeScript checker plugin (compile errors already don't count); killing every survivor of `avisos.ts` (measured and reported; it is not this branch's file); a mutation run over the whole repo.

## Constraints

- Stryker never runs from `pnpm test`, a hook or CI.
- Reports, incremental file and sandbox live in `.mutation/`, ignored by git.
- The sandbox runs the same tests: own tmux socket, temp `ATRIL_HOME`, no Claude call.

## Prior decisions

- (2026-12-17, mutation-testing) `pnpm mutate` mutates the lines a branch changed under `src` since its merge-base with `origin/main`; named files go whole.
- (2026-12-17, mutation-testing) The floor is 80% per file, measured from a baseline of four well-tested modules (75–94%); justified survivors still count against it.
- (2026-12-17, mutation-testing) A survivor is killed by a test or justified by one allowlist line matched on file, mutator and replacement; the command fails on any other.
- (2026-12-17, mutation-testing) `userHome()` honours `HOME` before `os.homedir()`, which a worker thread's `HOME` never reaches.

## Verification criteria

- **W1315** When `pnpm mutate` runs with no files, it shall mutate only non-test `.ts`/`.tsx` files under `src` (not `*.d.ts`, `mockApi.ts`, `test-helpers.ts`) that still exist, and in them only the lines changed since the merge-base of `HEAD` with `origin/main` (else `main`; with `--base <ref>`, that ref), committed or not; untracked files whole; with `--whole`, the changed files whole; with files named, those files whole.
  Proof: scripts/mutate.test.ts only the changed source lines are mutated
- **W1316** After a run, each mutated file whose score is under 80%, or that has a surviving or uncovered mutant not matched by an allowlist line on file, mutator and replacement, shall fail the command (non-zero) with its score, the floor and, per unjustified mutant, the line to add and where it is.
  Proof: scripts/mutate.test.ts a file under the floor or with an unjustified survivor fails
- **W1317** An allowlist line that is not `- <file> | <mutator> | <replacement> — <reason>` with a non-empty reason shall fail the command; the committed allowlist shall parse clean and name only files that can be mutated. Ceiling: one test holds a case per clause.
  Proof: scripts/mutate.test.ts an allowlist line without a reason is refused
- **W1318** `pnpm test` shall not run Stryker; `pnpm mutate` shall be `node scripts/mutate.mjs`; reports, the incremental file and the sandbox shall live under the git-ignored `.mutation/`; `CLAUDE.md` shall name `pnpm mutate` and the allowlist. Ceiling: one test holds a case per clause.
  Proof: scripts/mutate.test.ts the mutation gate stays out of pnpm test and is a written gate
- **W1319** `userHome()` shall return `HOME` when it is set and not empty, else the system's home; the tests that stub `HOME` shall pass under vitest's threads pool, as Stryker runs them. Ceiling: one test holds a case per clause.
  Proof: src/main/paths.test.ts the user home is HOME when set, else the system one; scripts/mutate.test.ts the tests that stub HOME pass in threads, as Stryker runs them
- **W1320** `burst` shall run `fn` `wait` ms after the last call of a burst and at least every `maxWait` ms while calls keep coming, counted from the burst's first call; `cancel` shall drop a pending run and start the next burst afresh. Ceiling: one test holds a case per clause.
  Proof: src/main/burst.test.ts a burst of pokes runs once, after the quiet wait or the max wait; src/main/burst.test.ts cancel drops a pending run and the next poke waits in full

## Approach

`scripts/mutate.mjs` (no new runtime dependency): pure functions `mutable`, `hunks`, `changedTargets`, `parseAllowlist`, `verdict`, `summary`, exported for `scripts/mutate.test.ts`; `main` runs `pnpm exec stryker run --incremental --mutate <targets>` and reads `.mutation/mutation.json`. `stryker.config.json` carries the runner, plugins, reporters, paths and timeouts.

### Risks
- A small hunk with one equivalent mutant can sit under the floor with nothing to kill; the allowlist does not lift the score. Accepted: rare, and the fix is then a wider test or a reworded line, said in the lesson.
- `related` follows imports transitively: a hunk in a file `App.tsx` imports runs hundreds of tests (minutes).

## Checklist

- [x] 1. `mutate.mjs` + tests, red first (module missing). Closes: W1315, W1316, W1317, W1318
- [x] 2. `userHome()` honours `HOME`; qa and repos tests green under `--pool threads` (red before). Closes: W1319
- [x] 3. Baseline and the branch's own files measured; survivors in `burst.ts`, `findings.ts`, `assumed.ts` killed (`burst.test.ts` new), each seen surviving before and killed after. Closes: W1320
- [x] 4. CLAUDE.md gate and recipe; allowlist file; lesson with `Check: scripts/mutate.test.ts «a file under the floor or with an unjustified survivor fails»`; `Governs:` widened at landing by hand, then `land.py`.
- [x] 5. Video `mutation-proof/mutation-testing.mp4` (session scratchpad): `pnpm mutate` on this branch with each file's score and its exit code, and the gates.

## Review findings
Nothing found.
