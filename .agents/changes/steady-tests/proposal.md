# steady-tests

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Estás haciendo mutation test y test determinista como dictamina la skills de libretto

## Reading

Mutation, yes. Deterministic tests, mostly: 41 places in the tests wait a fixed time, and a few measure the clock. On a busy Mac the first kind can pass having checked nothing, and the second can fail with nothing broken. Each is read one by one and changed for a signal, and a rule keeps new ones out.

## Decision log

### Session 2026-12-25
- Q: one change over every branch in flight, or from main? → A: from main; each branch above meets the rule when main reaches it, and fixes its own waits then (assumed)
- Q: an absence with a real folder watcher has no signal: macOS never says «no more events». Forbid it or name it? → A: name it: `still(ms, why)`, and a list in the rule's test of the files that may use it (assumed)
- Q: put a longer limit on every wait? → A: on `until`, 15 s: a limit is only reached when something is broken, so a long one costs nothing when green. Testing Library's 5 s and `untilWatched`'s (W1324, W1328) stay (assumed)
- Q: (spec-reviewer) An absence that hangs neither on a promise nor on a folder watcher has no form? → A: it has a signal: a follower that reads every so often has done a whole round when its clock waits again, and a stopped one leaves no clock; a saved answer is quiet once asking costs no process. `still` is for `flow/watch.test.ts`, `subagents.test.ts` and `untilWatched` alone (assumed)
- Q: (spec-reviewer) F8 and F11 promise one second and a held clock measures none? → A: it measures the watcher's own second better: once the event is in, 1000 ms of its clock must leave nothing waiting. The delay of macOS itself is not ours to promise; their words do not change (assumed)
- Q: (spec-reviewer) How does a held clock know that every event came? → A: it need not: a late one only starts a wait that never ends, as nobody moves the clock again (assumed)
- Q: (spec-reviewer) Does the rule catch a resolver wrapped in a function, or `timers/promises`? → A: the second, yes; the first is a double that answers late, whose test moves the clock (assumed)
- Q: (spec-reviewer) The rules cannot be seen failing? → A: a planted case is read by both (assumed)
- Q: (spec-reviewer) What if `read` throws? → A: it goes up at once: a wait never hides an error (assumed)

## Outcomes

- A test that waits for something waits for that thing, and says what it last saw when it does not come.
- A test that checks nothing happens first lets everything already under way finish, or says in words why it can only wait.
- No test fails because the Mac is busy: none compares the clock with a limit near the time the work takes.
- A new fixed wait turns `pnpm check` red, naming its line.

## Scope boundaries

**In:** `test/wait.ts` and its test (new); every test file with a fixed wait or a tight clock limit; `src/main/rules.test.ts`; `src/main/test-helpers.ts` (`untilWatched`).
**Out:** the app's own code; the waits of branches not merged yet; the tests' random names (they only keep files and sockets apart); the 4 s ceilings of `markdown.test.ts` and the 5 s one of `run.test.ts`, thousands of times over the work they guard.

## Constraints

- No test is removed, and none checks less than it did.
- No new dependency.

## Prior decisions

- What only hangs on promises needs one turn of the event loop, not milliseconds: `turn()`.
- A debounce is proved with the clock held still: the events are real, and the time moves only when the test says.
- `still(ms, why)` is the one fixed wait left. Ceiling: an event later than `ms` is missed; what replaces it is a watcher that says it is up to date.

## Task breakdown

- the helpers and the rule
- the window's tests
- main's tests: processes and watchers

## Verification criteria

- **W1561** If a test file (`*.test.ts` or `*.test.tsx` under `src/`, `scripts/`, `evals/` or `test/`), a `test/*harness.ts` or `src/main/test-helpers.ts` hands a promise's resolver straight to `setTimeout` or takes a timer from `node:timers/promises`, then `pnpm check` shall fail naming the file and the line.
  Proof: src/main/rules.test.ts «no test waits a fixed time»
  Proof: src/main/rules.test.ts «a planted fixed wait is seen»
- **W1562** If a file that is not on the rule's list calls `still`, then `pnpm check` shall fail naming the file.
  Proof: src/main/rules.test.ts «only folder watchers wait for nothing»
- **W1563** When what `until` reads satisfies its condition, `until` shall answer that reading.
  Proof: test/wait.test.ts «until answers what it was waiting for»
- **W1564** If what `until` reads does not satisfy its condition within its limit, 15 s unless the caller names another, then `until` shall throw an error with the limit and the last reading.
  Proof: test/wait.test.ts «until says what it last saw»
- **W1565** While the test's clock is a fake one, `until` and `turn` shall still go on by the real one.
  Proof: test/wait.test.ts «a held clock does not hold a wait»

## Approach

### Summary

Three small helpers in `test/wait.ts` replace every hand-written wait, and two rules in `rules.test.ts` read the test files to keep it so.

### Technical context

vitest 2 projects (`unit`, `slow`), Testing Library with jsdom, real tmux, git and `fs.watch` in `slow`. About 25 test files change; no file of the app does. Gates: `pnpm check`.

### The approach

- `until(read, done?, { ms = 15000, every = 25 })`: reads, returns the first reading that satisfies `done` (truthy when left out), and throws with the last one. It keeps the real `setTimeout` it finds when the file loads, so a test can hold the clock and still wait for a real event.
- A `read` that throws is not tried again.
- `turn()`: one turn of the event loop, by which every promise already resolved has run what hangs from it. In the window's tests it goes inside `act`.
- `still(ms, why)`: a fixed wait that says why there is no signal.
- Fixed waits after a promise is resolved become `turn()`. Hand-written loops become `until`. A runner that slowed a call with a timer to show an overlap waits on a gate instead.
- `check.test.ts`: the three steps wait for each other to have started, so they end only if they run side by side.
- `status.test.ts`, `activity.test.ts` and `flow/watch.test.ts`: the clock is held, the real events arrive, and the test moves the clock by the debounce.
- The search box's one-letter case holds the clock too.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Retrying a red test | It hides a real race, like the one found in `project-sidebar` |
| Only longer waits | Slower, and an absence would still be checked by luck |
| An ESLint rule of our own | The repo already reads its files in `rules.test.ts`; a plugin for two lines is more to keep |

### Risks

| Risk | What catches it |
|---|---|
| A test that used to catch a break no longer does | Each changed absence or order check is seen red once with the code broken by hand |
| `turn()` is too short for something that hangs on a real process | Those keep `until`; three runs with the Mac loaded on purpose |

### Validation and rollback

`pnpm check`, and the slow project three times with every core busy. Rollback: one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] The helpers, and the window's tests on them · Closes: W1563, W1564, W1565
  Evidence: wait.test.ts green; the late answers of AddRepo, HarnessCard, ReviewCard and App, the board search's clock and the documents' drafts each seen red with their guard removed · Mutation: not run — no app code changed
- [x] Every other test on them, each changed one seen red with its code broken, and the rules that keep it so · Closes: W1561, W1562
  Evidence: rules.test.ts green with a planted case; the project lock, the sweep queue, the pool, the QA start, the subagent list, the chat's follower, both bursts, the folder watcher and the quiet answers each seen red with the code broken; three passes of the 424 slow tests under a load of 15 to 24, green · Mutation: not run — no app code changed

## Review findings

One cold work reviewer, 2026-12-25: every proof passed; two proofs had got weaker and one gap in the rule, all fixed.
The check of a refresh at least once a second passed with the limit at three: its clock moved before the event came; now
each step waits for an event of its own. The one that sweeps do not overlap missed half of the overlaps: now it looks at
what the second one asks git, which starts at once when it does not wait. The rule missed `() => r()` and a resolver on
the next line. Running them again under load, one more: a test took the state every work is born with for the hook's.
