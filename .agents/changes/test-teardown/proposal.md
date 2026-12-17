# test-teardown

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Coordinator brief (17 dic 2026): «tests leak `tmux -L atril-test-*` servers (one has been running a day at ~90% CPU). Make every test helper that starts a tmux server (or fs watcher, child process) tear it down in afterEach/afterAll even when a test fails or times out, and add a check that fails the run if an `atril-test-*` socket created by this run is still alive at the end (vitest globalTeardown). Also fix the watcher race in `subagents.test.ts` (writes right after `start()`; same macOS fs.watch late-start issue already solved elsewhere on this branch, reuse that helper). Only kill servers whose socket name this run created — never others, never the default tmux server, never `tmux kill-server` without `-L <own socket>`.»

## What was found (17 Dec)

- One live leak: `tmux -L atril-test-fic6lgfy new-session -d -s atril-xdmen0bn -c …/atril-t-PpcStA/wt/demo/feat/back … sleep 86400`, up 26 h at 98% CPU. Its argv is `newSession` (`src/main/tmux.ts`) called from `workspaces.test.ts` «a stopped work reopens where it was». Every file that calls `tmuxSock()` already runs `killTmux(sock)` in `afterEach`, so the leak is a **late start**: a test that timed out left `openWorktree` running; `afterEach` killed a server that did not exist yet, then the pending `new-session` started it, in a folder `cleanTmp` had already removed. Nothing after that `afterEach` ever looks again. Not this run's socket: left alone and reported.
- 67,965 `atril-test-*` socket files sit in `/private/tmp/tmux-501`; only that one answers. Not this change's (named below).
- `subagents.test.ts` writes the entries file right after `sub.start()` in two tests and polls 5 s with an `until` that returns silently on timeout: if macOS arms the `fs.watch` late, the write is never reported and the test fails on the next `expect` with no hint why. Its `sub.stop()` sits at the end of each test body, so a failing test leaves its watcher running for the rest of the file.
- Other process-owning helpers: `git(…)` and the hook runs are synchronous (`execFileSync`) and end with their call; the watchers in `activity`, `status`, `usage` and `radar` tests are closed in `finally` or `afterEach`.

## Decision log

### Session 2026-12-17
- Q: Where does the run remember which sockets it made? → A: `tmuxSock()` appends each name to a registry file in a folder a vitest `globalSetup` creates and names in `ATRIL_TEST_RUN`; the teardown reads that list and nothing else (assumed: a file, because test workers are separate processes; if wrong, a `provide`/`inject` channel does the same).
- Q: Teardown on the slow project only, or both? → A: the `slow` project only: `unit` refuses every process start, so it can never make a server, and two projects' setups would both write the same env name (assumed).
- Q: When the final check finds a live socket of this run, kill it or only fail? → A: both: kill it with `tmux -L <name> kill-server`, then fail the run naming it — a check that only shouts leaves the 90% CPU server behind (assumed).
- Q: A per-file sweep too? → A: yes: `test/setup.ts` kills, in `afterAll`, every socket that file's `tmuxSock()` made, so a late start inside one file is caught when that file ends, not only when the whole run does (assumed).
- Q: subagents' watcher probe? → A: `untilWatched` gains an optional `poke(n)` that replaces its default probe file: the subagents watcher only emits on a registered workspace's content change, so its probe writes a fourth, probe-only workspace's entries file and counts that workspace's emits (assumed).
- Q: The 67,965 stale socket files and the 26-hour server? → A: out of scope: neither was created by this run; reported, not touched.

## Outcomes

A test run ends with no tmux server of its own left alive, even when a test failed or timed out with a tmux start still pending; when one is found at the end, it is killed and the run goes red naming it. Servers the run did not create, the default server and `atril-rec-*` sockets are never touched. The subagents tests wait for their watcher before writing and always close it.

## Scope boundaries

**In:** `test/tmux-leaks.ts` (new: the `globalSetup` and its teardown), `test/tmux-leaks.test.ts` (new), `src/main/test-helpers.ts` (`tmuxSock` registers, `killMine`, `untilWatched`'s `poke`), `test/setup.ts` (the per-file `afterAll`), `vitest.config.ts` (`globalSetup` on `slow`), `src/main/subagents.test.ts`, `.agents/lessons.md`.
**Out (named):** deleting the 67,965 stale socket files and killing the 26-hour server (not this run's: reported); `atril-rec-*` sockets (`scripts/cdp-record.mjs` owns their stop); cancelling pending async work inside a timed-out test; the `unit` project.

## Constraints

- No new dependency. Only `tmux -L <name>` with a name from this run's registry; never `tmux kill-server` without `-L`, never the default server (`rules.test.ts` already refuses an unprefixed test-side tmux call).
- The registry lives under the OS temp dir and is removed by the teardown.

## Prior decisions

- (2026-12-17, test-teardown) A test run tracks the tmux sockets it creates (`tmuxSock()` → `ATRIL_TEST_RUN` registry); each test file kills its own in `afterAll`, and the `slow` project's teardown kills any still alive and fails the run naming them (assumed).
- (2026-12-17, test-teardown) Teardown code only ever acts on a socket name this run registered (assumed).
- (2026-12-17, test-teardown) A watcher whose change is only visible through a domain effect probes with `untilWatched(dir, calls, poke)` (assumed).

## Task breakdown

- the run's registry and the final check
- the per-file sweep
- subagents: wait for the watcher, close it on failure

## Verification criteria

- **W1325** When a test file calls `tmuxSock()` while `ATRIL_TEST_RUN` names a folder, the helper shall append the returned name to that folder's registry.
  Proof: test/tmux-leaks.test.ts tmuxSock registers each name with the run
- **W1326** When the `slow` project's teardown runs, it shall `tmux -L <name> kill-server` every registered name whose server still answers and then throw an error naming each one; it shall not throw when none answers, and it shall never act on a name absent from the registry.
  Proof: test/tmux-leaks.test.ts the run fails on its own live socket and leaves others alone
- **W1327** When a test file ends, the setup's `afterAll` shall kill every socket that file's `tmuxSock()` created, including a server started after that test's `afterEach` ran.
  Proof: test/tmux-leaks.test.ts a server started after its test ended dies with the file
- **W1328** When a subagents test starts the watcher, it shall wait until the watcher reports a probe workspace's change (at most 5 s, else fail) before writing what it checks, and the watcher shall be closed even when the test fails.
  Proof: src/main/subagents.test.ts the subagent list reaches the window; src/main/subagents.test.ts the description comes from the meta file

## Approach

`test/tmux-leaks.ts` default-exports the `globalSetup`: make `mkdtemp(atril-test-run-)`, set `ATRIL_TEST_RUN`, return the teardown, which calls the exported `sweep(dir)`: read `sockets`, for each name `tmux -L name list-sessions` (alive when it exits 0), kill the alive ones, remove the folder, throw if any. `src/main/test-helpers.ts`: `tmuxSock()` pushes onto a module list and appends to the registry; `killMine()` kills and empties the list; `test/setup.ts` calls `afterAll(killMine)` (a no-op in `unit`, where the list stays empty). The leak the test replays: start a server on a registered name after the owning test's `killTmux`, then `killMine()`/`sweep()`.

### Risks
- A tmux client spawned by a worker that was killed mid-start may create its server after the teardown ran: the per-file sweep narrows that window; the rest is named, not solved.
- `sweep` costs one `tmux` call per registered name (hundreds per run): ~5 ms each.

## Checklist

- [ ] 1. Registry and final check, red first. Closes: W1325, W1326
- [ ] 2. Per-file sweep, red first. Closes: W1327
- [ ] 3. subagents: `untilWatched` with a probe workspace, `stop` in `afterEach`. Closes: W1328
- [ ] 4. Lesson with `Check:`; video `atril-prune-proof/test-teardown.mp4`: suite, then no leftover socket of the run.
