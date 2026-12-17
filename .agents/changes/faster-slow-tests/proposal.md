# faster-slow-tests

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Coordinator brief (17 dic 2026): «the `slow` project takes ~100–115 s, floored by `status.test.ts` (78 s) and `agent.test.ts` (58 s). Split those files (by describe block / concern) so vitest parallelises them, and cut needless real waits (sleeps → condition polling). Measure before/after per file and total gate time; write the numbers in the proposal. No coverage dropped.»

## Measurement before (17 Dec, 10 cores, load average 17–41 from other work)

`pnpm vitest run --project slow --reporter=json`, 40 files, 343 tests, `maxWorkers: 4`: **97.2 s wall**; the files add up to **371.5 s**, so four workers cannot finish under ~93 s whatever the split. Slowest files: `status.test.ts` 83.3 s, `agent.test.ts` 67.0 s, `workspaces.test.ts` 52.0 s, `flow/boxes` 16.1 s, `activity` 15.3 s. `pnpm check`: 107.5 s in all (typecheck 15.0 / 24.5 s, lint 21.4 s, unit 45.6 s, slow 107.5 s); earlier runs today 111.6 s and 152–175 s under heavier load.

Inside the two files, by describe: `agent.test.ts` «subagents hook» 51.3 s (23 tests, each fires the real hook through a fresh workspace), «automatic mode» 13.2 s; `status.test.ts` «answers» 27.1 s, «free-text answers» 15.4 s, «status» 15.1 s, «status notices» 10.7 s, the four small ones 15.0 s. The CPU time of the run is 247 s for 97 s of wall: the workers spend most of it waiting (process starts under load, polls, fixed sleeps).

## Decision log

### Session 2026-12-17
- Q: Where do the shared helpers of a split file live? → A: one harness module per split file in `test/` (`test/status-harness.ts`, `test/hook-harness.ts`): `pnpm mutate` only mutates `src/`, so a helper there would be mutated for nothing; the helpers keep their names and bodies, the per-file `beforeEach`/`afterEach` become a `use…()` each split file calls once (assumed).
- Q: `rules.test.ts`' «tests use their own tmux» scan reads `src/**` and `scripts/**` only; a harness in `test/` would hide its tmux calls. → A: the scan also reads `test/**` (assumed).
- Q: Splitting alone cannot beat 371 s / 4 workers. More workers? → A: measure 4 against 6 after the split, back to back at the same load, and keep the faster only if no test times out in three runs; otherwise 4 stays and the numbers say so (assumed).
- Q: Which waits go? → A: only waits that stand in for a condition: fixed `sleep 1` in a pane that should exit, or fire later, on the test's cue becomes a gate file the test writes; poll intervals of 100 ms in the test-side `until`/`fireIn` loops become 25 ms. Waits that are the behaviour under test (the burst's 900 ms quiet window, the one-a-second refresh) stay (assumed).
- Q: Split by what? → A: by concern, describe blocks whole: `status.test.ts` → `status.test.ts` («status», «status notices»), `status-answers.test.ts` («answers»), `status-free-text.test.ts` («free-text answers»), `status-later.test.ts` («automatic», «a merged work», «a finished work from an older hook», «an agent going round»); `agent.test.ts` keeps «agentArgv», «model», «trust prompt», «automatic mode»; «subagents hook» moves out, cut by concern into `agent-hook-subagents.test.ts` (subagent records and the list), `agent-hook-stop.test.ts` (keep-going on Stop) and `agent-hook-waits.test.ts` (wait kinds, questions, permissions, idle reminder, branch size, lessons) (assumed).

## Outcomes

The `slow` project's wall time drops and no file of the two holds more than a third of it; every test that ran before runs after, by the same title, with the same assertions; the before/after numbers per file and for `pnpm check` are written here.

## Scope boundaries

**In:** `src/main/status.test.ts` and `src/main/agent.test.ts` (split), the new test files beside them, `test/status-harness.ts`, `test/hook-harness.ts`, `vitest.config.ts` (`SLOW` entries, maybe `maxWorkers`), `src/main/rules.test.ts` (scan `test/**`), `.agents/lessons.md`, and any lesson `Check:` or spec `Proof:` line that names a moved test's file (same title, new file).
**Out (named):** `workspaces.test.ts` (52 s, next floor; a later change); any change to code under `src/` other than tests; removing or merging tests (`prune-tests`); the `unit` project.

## Constraints

- No test dropped: the multiset of `(describe, title)` pairs across the split files equals the one before (titles are what lessons and specs cite).
- Each split file still runs in `slow` (listed in `SLOW`), owns its tmux socket and temp `ATRIL_HOME` per test.
- The video and numbers are measured back to back, same machine, load written beside them.

## Prior decisions

- (2026-12-17, faster-slow-tests) A slow test file is split by describe block when it is the `slow` project's floor; its shared setup lives in a `test/*-harness.ts` module with a `use…()` that registers the hooks (assumed).
- (2026-12-17, faster-slow-tests) A wait that stands for a condition is a gate file or a poll, not a fixed sleep; a wait that is the behaviour under test stays (assumed).
- (2026-12-17, faster-slow-tests) The worker count of `slow` changes only on a measured, timeout-free win (assumed).

## Task breakdown

- split `status.test.ts` by describe
- split `agent.test.ts`, its «subagents hook» by concern
- gate files and tighter polls for the condition waits
- measure, choose the worker count, write the numbers

## Verification criteria

- **W1330** The `slow` project shall run every test the two files held before the split, by the same describe and title, and no split file shall hold tests of another file's concern. Ceiling: the comparison is of titles; the assertions are moved verbatim, which the diff shows.
  Proof: src/main/rules.test.ts the split status and agent tests keep every title
- **W1331** The tests of `status.test.ts`, `status-answers.test.ts`, `status-free-text.test.ts`, `status-later.test.ts`, `agent.test.ts`, `agent-hook-subagents.test.ts`, `agent-hook-stop.test.ts` and `agent-hook-waits.test.ts` shall each be listed in `SLOW`.
  Proof: test/no-spawn.test.ts every test file runs in exactly one project and pnpm test runs both
- **W1332** While a status test waits for an agent pane to exit, or for one workspace's hook to fire after another opened, the pane shall wait on a gate file the test writes, not on a fixed sleep.
  Proof: src/main/status.test.ts exited agent marks stopped; src/main/status.test.ts hook writes the state of its own session when several exist
- **W1333** The tests of the `rules.test.ts` tmux scan shall read `test/**` too, so a harness there that calls tmux without `-L` fails it.
  Proof: src/main/rules.test.ts drives attach verified, film only the window and tests use their own tmux

## Approach

Move each describe block verbatim (a script, not by hand), with the top-level helpers it uses moved to the harness and exported; each split file imports what it names and calls `useStatus()` / `useHook()`. W1330's proof keeps a frozen list of the 89 `(describe, title)` pairs taken from the files before the split and compares it with the titles parsed from the split files. Measure `--reporter=json` per file and `pnpm check` before (above) and after, back to back.

### Risks
- A helper reading module state (`sock`, `home`) through an `export let` live binding: Vite's SSR transform keeps the binding live; if not, the first run says so.
- `vi.resetModules()` in the harness' `beforeEach` resets modules for the file that called it, as before.
- With six workers, process-heavy tests may time out under load (the reason for 4): three runs decide.

## Checklist

- [ ] 1. Frozen title list and its test, red (split files missing). Closes: W1330
- [ ] 2. Split `status.test.ts` into four files with `test/status-harness.ts`; `SLOW`. Closes: W1331
- [ ] 3. Split `agent.test.ts` into four files with `test/hook-harness.ts`; `SLOW`. Closes: W1331
- [ ] 4. Gate files in the two status waits, 25 ms polls. Closes: W1332
- [ ] 5. Rules scan reads `test/**`, seen red with a bare tmux call in a harness. Closes: W1333
- [ ] 6. Measure after; 4 vs 6 workers; numbers here; lesson; video `/private/tmp/claude-501/s/595917088769/scratchpad/atril-prune-proof/faster-slow-tests.mp4` with before/after timings.
