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
- **136 files start none** (jsdom renderer, preload, pure main and scripts): 79 s of file time. Slowest: `flow/newtests.test.ts` 13.3 s, `skills.test.tsx` 5.9 s.
- Those 136 alone: 27.2 s with 4 workers, **20.9 s with 8**; with `isolate: false` 18.7 s but 7 tests fail (`away.test.ts`, `boxes.test.ts`: module state shared between files), so isolation stays.
- Both as two projects, the 136 first with 8 workers then the 38 with 4: 134.9 s against 171.2 s for today's config, back to back at the same load.

## Decision log

### Session 2026-12-17
- Q: How to split? → A: two vitest projects in `vitest.config.ts`: `unit` (every test file not in `SLOW`) and `slow` (the 38 files that start a process, listed by name in `SLOW`); `unit` runs first with 8 workers, `slow` after with 4 (vitest needs a distinct `sequence.groupOrder` for projects with different worker counts). `pnpm test` runs both: nothing leaves the gate.
- Q: How does the list stay true? → A: the `unit` project loads `test/no-spawn.ts`, which makes every `child_process` call throw «this test file starts a process: add it to SLOW in vitest.config.ts»; a new or changed test that spawns fails at once in the inner loop instead of slowing it (assumed: a refusal, not a reviewer's eye). A `SLOW` entry that is not a test file fails too.
- Q: `isolate: false`? → A: no: measured 7 failures from module state shared across files; 2 s is not worth hunting them.
- Q: Run the steps in parallel? → A: `scripts/check.mjs` starts the two `tsc` projects, eslint and vitest at once, prints each one's time and outcome, and exits non-zero naming every step that failed; `pnpm check` (everything, the gate) and `pnpm check:fast` (`vitest --project unit`, the inner loop). `pnpm typecheck`, `lint` and `test` stay as they are (the hooks and `CLAUDE.md`'s `if` use them).
- Q: The watcher flakes? → A: the probe run went red on `activity.test.ts` «a burst of activity writes refreshes once» (0 refreshes): the same macOS `fs.watch` arming race `flaky-tests` found in the pause test. Three tests start a watcher and write at once (`activity` and `status` bursts, `subagents`' change); they now go through one helper, `untilWatched(dir, seen)`, which probes the folder until the watcher answers. The pause test uses it too. A faster gate runs more at once, so it must not lean on luck.
- Q: Test tmux servers? → A: seen today: seven `tmux -L atril-test-*` servers of this session's interrupted Stryker runs outlived their tests (killed by hand), one from another session has spun at ~90% CPU for a day. Out of scope here (a test-helper teardown change); noted in the report.

## Outcomes

The inner loop checks types, lint and the 136 process-free test files in about the time `tsc` takes; the gate still runs all 174 files, typecheck and lint, now side by side; a test file that starts a process cannot hide in the fast project.

## Scope

**In:** `vitest.config.ts` (projects, `SLOW`), `test/no-spawn.ts` and `test/no-spawn.test.ts` (new), `scripts/check.mjs` and `scripts/check.test.ts` (new), `package.json` (`check`, `check:fast`, `test:fast`), `src/main/test-helpers.ts` (`untilWatched`), `src/main/activity.test.ts`, `src/main/status.test.ts`, `src/main/subagents.test.ts`, `CLAUDE.md` (the gates line), `.agents/lessons.md`; the `Governs:` line of `workspaces` gains `test/** scripts/check.mjs scripts/check.test.ts`.
**Out (named):** deleting, merging or skipping any test (a later change); splitting `status.test.ts` (78 s, the wall-time floor of `slow`); `isolate: false`; CI; the git hooks; the leaked test tmux servers.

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
- **W1323** `node scripts/check.mjs` shall start typecheck (both projects), lint and the tests at once (with `--fast`, the `unit` project only), print each step's name, outcome and seconds, and exit 0 only when every step did; otherwise exit 1 naming each failed step and showing its output. Ceiling: one test holds a case per clause.
  Proof: scripts/check.test.ts the checks run side by side and a red one fails the whole
- **W1324** A test that starts a folder watcher and then writes what it must see shall first write a probe into that folder until the watcher reacts (at most 5 s), then remove it and let its burst settle.
  Proof: src/main/activity.test.ts a burst of activity writes refreshes once; src/main/status.test.ts a burst of hook writes refreshes once; src/main/status.test.ts a pause drops the stuck line from the feed without a hook event

## Approach

`vitest.config.ts` exports `SLOW` and builds the two projects from it (`extends: true`, each with its own `setupFiles`, `maxWorkers`, `sequence.groupOrder`). `test/no-spawn.ts` replaces the `node:child_process` exports with throwing functions and calls `syncBuiltinESMExports()` so named imports see them. `scripts/check.mjs` exports `runAll(steps)` (spawn each, collect output, time it) for its test, which feeds it `node -e` steps that pass, fail and take different times.

### Risks
- A pure test file that starts a process only on a rare branch throws there: the message says what to do.
- `slow` is bounded by `status.test.ts` (78 s); splitting that file is the next lever.

## Checklist

- [ ] 1. `no-spawn` guard and the projects, red first (no projects, no guard). Closes: W1321, W1322
- [ ] 2. `check.mjs` with its test, red first. Closes: W1323
- [ ] 3. `untilWatched` in the three watcher tests and the pause test. Closes: W1324
- [ ] 4. `CLAUDE.md` gates line; lesson with `Check:`.
- [ ] 5. Video `mutation-proof/fast-gates.mp4`: before (old config) and after timings of the inner loop and the gate.
