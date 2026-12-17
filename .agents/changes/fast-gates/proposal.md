# fast-gates

Tracker: none
Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> «El bucle tiene que ser rápido: unitarios en paralelo en segundos, e2e y smoke con cuidado» — «El gate tarda unos 2 min y hay 2 tests inestables» (Pau's table, 17 dic 2026). Coordinator brief: measure where the gate's time goes first, write it here, then make it faster without dropping coverage: vitest pool and isolation settings, the slow files that start real processes in their own project that still runs before landing but not in the inner loop, typecheck/lint/test in parallel, a `pnpm check:fast` for the inner loop; target: inner-loop unit tests in seconds; every test still runs before a change lands; the split documented in CLAUDE.md; before/after timings in the video. No test is pruned here.

## Measurement (17 Dec, this Mac, 10 cores, load average 16–26 from other work)

| Step | Time |
|---|---|
| `pnpm -s typecheck` (two `tsc` one after the other) | 23.9 s |
| `pnpm -s lint` | 15.7 s |
| `pnpm -s test`, 174 files, 942 tests, `maxWorkers: 4` | 171 s wall (109–197 s over the ten flaky-tests runs) |
| the gate, one after the other | ≈ 210 s |

Per file, from a full run with a probe that logged every `child_process` call by test file:
- **38 files start real processes** (tmux, git, node, the hook script): 588 s of the 667 s of file time (88%). Slowest: `status.test.ts` 78.6 s, `agent.test.ts` 58.5 s, `workspaces.test.ts` 44.1 s, `flow/quiet.test.ts` 37.9 s, `evals/run.test.ts` 23.5 s.
- **136 files start none** (135 once `scripts/check.test.ts` joined `SLOW`) (jsdom renderer, preload, pure main and scripts): 79 s of file time. Slowest: `flow/newtests.test.ts` 13.3 s, `skills.test.tsx` 5.9 s.
- Those 136 alone: 27.2 s with 4 workers, **20.9 s with 8**; with `isolate: false` 18.7 s but 7 tests fail (`away.test.ts`, `boxes.test.ts`: module state shared between files), so isolation stays.
- Both as two projects, the 136 first with 8 workers then the 38 with 4: 134.9 s against 171.2 s for today's config, back to back at the same load.

### After (17 Dec, same Mac, load average 20–36)

| Step | Before | After |
|---|---|---|
| inner loop: `pnpm test:fast` (135 files) | — (no such loop: 171 s) | 21–46 s by load (21 s and 27 s at load 32–34 back to back); the guard costs nothing (A/B: 29–34 s without it at the same load) |
| `slow` project alone, 4 workers | — | 114 s (6 workers: 113 s, no gain, so 4 stays) |
| gate `pnpm check` (all side by side) | ≈ 210 s one after the other; 132 s in the video at load 16 | first cut (one `vitest` step running both projects in turn): 169 s, and 131 s in a video at load 16, no better than before. So the two projects became two parallel steps: 101 s at load 29 (unit 43 s, slow 101 s, tsc 14 + 23 s, lint 22 s) |

## Decision log

### Session 2026-12-17
- Q: How to split? → A: two vitest projects in `vitest.config.ts`: `unit` (every test file not in `SLOW`) and `slow` (the 38 files that start a process, listed by name in `SLOW`); `unit` runs first with 8 workers, `slow` after with 4 (vitest needs a distinct `sequence.groupOrder` for projects with different worker counts). `pnpm test` runs both: nothing leaves the gate.
- Q: How does the list stay true? → A: the `unit` project loads `test/no-spawn.ts`, which makes every `child_process` call throw «this test file starts a process: add it to SLOW in vitest.config.ts»; a new or changed test that spawns fails at once in the inner loop instead of slowing it (assumed: a refusal, not a reviewer's eye). A `SLOW` entry that is not a test file fails too.
- Q: `isolate: false`? → A: no: measured 7 failures from module state shared across files; 2 s is not worth hunting them.
- Q: Run the steps in parallel? → A: `scripts/check.mjs` starts the two `tsc` projects, eslint and vitest at once, prints each one's time and outcome, and exits non-zero naming every step that failed; `pnpm check` (everything, the gate) and `pnpm check:fast` (typecheck, lint and the `unit` project only: the inner loop); `pnpm test:fast` is the `unit` project alone. `pnpm typecheck`, `lint` and `test` stay as they are (the hooks and `CLAUDE.md`'s `if` use them).
- Q: The watcher flakes? → A: the probe run went red on `activity.test.ts` «a burst of activity writes refreshes once» (0 refreshes): the same macOS `fs.watch` arming race `flaky-tests` found in the pause test. The two burst tests (`activity`, `status`) start a watcher and write at once; they now go through one helper, `untilWatched(dir, calls)`, which probes the folder until the watcher's refresh count moves, then waits for it to settle. The pause test uses it too. Seen red first: with `watch()` delayed 400 ms in `status.ts`, the old status burst test failed and the new one passed. `subagents.test.ts` writes after `start()` too, but its refresh is not observable without changing the module; left as is (named in Out). A faster gate runs more at once, so it must not lean on luck.
- Q: The first video showed the gate no faster (131 s vs 132 s): `vitest` ran `unit` then `slow`, one after the other, so the gate was the sum. → A: `check.mjs` runs `vitest --project unit` and `vitest --project slow` as two steps at once; the gate is now as long as `slow` (≈ 100 s). `pnpm test` still runs both in one process, in turn.
- Q: Spec review (cold, 17 Dec) → settled:
  - Counts: `scripts/check.test.ts` starts `node -e`, so it joined `SLOW`: 39 slow files; with the two new test files, 137 unit, 176 in all (work review, `vitest list --filesOnly` against `git ls-files`).
  - W1321 is read from the config object and `package.json` (the test imports `vitest.config.ts`); worker counts are config values, not observed concurrency.
  - W1322 is per worker: `setupFiles` run before the test file's imports, and the guard replaces the functions on the one shared `node:child_process` module (plus `syncBuiltinESMExports` for named ESM imports), so a library that spawns is refused too. `test/setup.ts` runs first and starts nothing. Promisified `exec` goes through `exec`, refused.
  - W1323: only a failed step's output is shown; `--fast` keeps typecheck and lint and narrows the tests to `unit`.
  - W1324: after 5 s with no answer `untilWatched` throws «no watcher answered in <dir>»; «settle» is «the refresh count did not move for 400 ms» (twice the burst's quiet wait). Its proof is the late-armed red above plus the gate runs (the old activity test still passed with its `watch()` delayed, by a path not traced; the status one is the one seen red).
  - `pnpm mutate` under projects: the Stryker vitest runner loads the same config; checked by a `pnpm mutate --whole` run on `burst.ts` and `paths.ts` (run: Stryker loaded both projects and finished in 11 min at load ~30; `burst.ts` 100%, so its tests ran under `unit`; whole-file `paths.ts` 69.2%, from lines this branch never touched: `--whole` is not the gate, the changed-lines run is, at 80% in `mutation-testing`).
  - `CLAUDE.md` cap: the gates paragraph is rewritten, not added to (stays ≤ 7000 bytes, W1312).
  - The video and the «seconds» target are evidence, not criteria: timings are load-bound on this shared Mac (below).
- Q: Test tmux servers? → A: seen today: seven `tmux -L atril-test-*` servers of this session's interrupted Stryker runs outlived their tests (killed by hand), one from another session has spun at ~90% CPU for a day. Out of scope here (a test-helper teardown change); noted in the report.

## Outcomes

The inner loop checks types, lint and the 136 process-free test files in about the time `tsc` takes; the gate still runs all 174 files, typecheck and lint, now side by side; a test file that starts a process cannot hide in the fast project.

## Scope

**In:** `vitest.config.ts` (projects, `SLOW`), `test/no-spawn.ts` and `test/no-spawn.test.ts` (new), `scripts/check.mjs` and `scripts/check.test.ts` (new), `package.json` (`check`, `check:fast`, `test:fast`), `src/main/test-helpers.ts` (`untilWatched`), `src/main/activity.test.ts`, `src/main/status.test.ts`, `CLAUDE.md` (the gates line), `.agents/lessons.md`; the `Governs:` line of `workspaces` gains `test/** scripts/check.mjs scripts/check.test.ts`.
**Out (named):** `subagents.test.ts`'s write after `start()` (same race, no refresh to observe); deleting, merging or skipping any test (a later change); splitting `status.test.ts` (78 s, the wall-time floor of `slow`); `isolate: false`; CI; the git hooks; the leaked test tmux servers.

## Constraints

- No new dependency. Every test still runs in `pnpm test` and `pnpm check`.
- Tests keep their own tmux socket and temp `ATRIL_HOME`; no Claude call.

## Prior decisions

- (2026-12-17, fast-gates) Tests that start a process live in the `slow` project, named in `SLOW`; the `unit` project refuses any process start.
- (2026-12-17, fast-gates) The inner loop is `pnpm check:fast`; the gate before a commit is `pnpm check` (or the three commands), which runs every test.
- (2026-12-17, fast-gates) `isolate` stays on: sharing module state across files broke 7 tests.
- (2026-12-17, fast-gates) A test that starts an `fs.watch` and then writes waits for the watcher to answer (`untilWatched`).

## Verification criteria

- **W1321** `vitest.config.ts` shall define a project `unit` (every test file not in `SLOW`, 8 workers, first) and a project `slow` (exactly the files in `SLOW`, 4 workers, after); every `SLOW` entry shall be an existing test file; `pnpm test` shall run both projects and `pnpm test:fast` only `unit`. Ceiling: one test holds a case per clause.
  Proof: test/no-spawn.test.ts every test file runs in exactly one project and pnpm test runs both
- **W1322** While a test file in the `unit` project runs, any `child_process` call (`spawn`, `spawnSync`, `exec`, `execSync`, `execFile`, `execFileSync`, `fork`) shall throw an error naming `SLOW` in `vitest.config.ts`.
  Proof: test/no-spawn.test.ts a unit test that starts a process is refused
- **W1323** `node scripts/check.mjs` shall start typecheck (both projects), lint and the `unit` and `slow` test projects as separate steps, all at once (with `--fast`, without `slow`), print each step's name, outcome and seconds, and exit 0 only when every step did; otherwise exit 1 naming each failed step and showing its output. Ceiling: one test holds a case per clause.
  Proof: scripts/check.test.ts the checks run side by side and a red one fails the whole
- **W1324** A test that starts a folder watcher and then writes what it must see shall first write a probe into that folder until the watcher reacts (at most 5 s), then remove it and let its burst settle.
  Proof: src/main/activity.test.ts a burst of activity writes refreshes once; src/main/status.test.ts a burst of hook writes refreshes once; src/main/status.test.ts a pause drops the stuck line from the feed without a hook event

## Approach

`vitest.config.ts` exports `SLOW` and builds the two projects from it (`extends: true`, each with its own `setupFiles`, `maxWorkers`, `sequence.groupOrder`). `test/no-spawn.ts` replaces the `node:child_process` exports with throwing functions and calls `syncBuiltinESMExports()` so named imports see them. `scripts/check.mjs` exports `runAll(steps)` (spawn each, collect output, time it) for its test, which feeds it `node -e` steps that pass, fail and take different times.

### Risks
- A pure test file that starts a process only on a rare branch throws there: the message says what to do.
- `slow` is bounded by `status.test.ts` (78 s); splitting that file is the next lever.

## Checklist

- [x] 1. `no-spawn` guard and the projects, red first (no projects, no guard). Closes: W1321, W1322
- [x] 2. `check.mjs` with its test, red first. Closes: W1323
- [x] 3. `untilWatched` in the three watcher tests and the pause test. Closes: W1324
- [x] 4. `CLAUDE.md` gates line; lesson with `Check:`.
- [ ] 5. Video `mutation-proof/fast-gates.mp4`: before (old config) and after timings of the inner loop and the gate.

## Review findings

Work review (cold, 17 Dec): no blocking issue. Fixed: the stale file counts (176 = 137 unit + 39 slow, same set as `git ls-files`); `untilWatched`'s settle loop had no bound (now throws after 10 rounds). Read, not run: `pnpm check` end to end (run in the video).
