# flaky-tests

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> «mira la parte de los test» … «haz todo» (Pau, 17 dic 2026), on a talk about test quality. Coordinator brief: `findings.test.ts` («the panel lists the review findings with their state») and `focus.test.ts` fail intermittently and pass alone; `corrections-as-checks` already tried a fix for findings and it still flaked elsewhere. Find the real cause with systematic debugging, reproduce first, fix the root cause (not retries or bigger timeouts), and prove it with the full suite run 10 times in a row with zero failures, recorded.

## Decision log

### Session 2026-12-17
- Q: What is failing, measured? → A: five full runs on `b1e7141` (machine load 7–18): 4 of 5 red, never the same test twice in a row: `focus.test.ts` (3 tests, «Unable to find heading WEB-1»), `boxes.test.ts` «the large code opens and closes from the menu and the keyboard», `status.test.ts` «a card answer counts only once the agent leaves the prompt» (twice), `activity.test.ts` «stop quotes the last thing claude said». `findings.test.ts` did not fail in those 5 runs nor in 15 runs alone under 14 busy loops (assumed: the `corrections-as-checks` wait fixed it; its timing range 0.27–3.5 s is load, and nothing in it reads state through a stale path).
- Q: Root cause of `focus` and `boxes`? → A: `App.tsx` subscribes to `menu.onAction` inside a `useEffect` whose closure holds `workspaces`, `boxes`, `big`, … and re-subscribes after every render. React commits the rows to the DOM and only later (a scheduler task, not a microtask) runs the passive effect that swaps in the new closure. `findByRole` resolves on the DOM change, the test fires the menu action, and the action lands on the previous render's closure: `workspaces` was `[]` (seen with a probe: «select missed: workspaces in closure 0» in each red run, none in the green ones). Under load the gap is wide enough to hit. It is a real app bug too: a ⌘1 pressed in that gap does nothing. Fix: one subscription for the App's life calling a `useEffectEvent`, which React updates during the commit, before anything can observe the DOM (assumed: React 19.3 ships it stable).
- Q: Root cause of `status`? → A: the test started a 120 ms timer to write «the hook moved on» when it called `answerLanded`; under load `answerLanded`'s own tmux calls take longer than 120 ms, so the hook file had already moved before the call read the question, and the call refused as not waiting. The move is now written when the spied runner sees the `Enter` key go out: what really makes a hook move.
- Q: Root cause of `activity`? → A: the hook writes the activity line, then the state file (`resources/claude-hook.mjs`); the test waited for the line and read the state at once. It now waits for the state file as its neighbours do.
- Q: Bigger timeouts or retries? → A: no; none of the four is slowness: three read before the thing they read was written, one acted on a closure the DOM had already left behind.

## Outcomes

A menu action is handled against what is on screen at the moment it arrives; the four tests that failed under load wait for the event they check instead of a clock; the full suite passes ten times in a row.

## Scope

**In:** `src/renderer/App.tsx` (the menu subscription), `src/renderer/focus.test.ts` (new test), `src/main/status.test.ts`, `src/main/activity.test.ts`, `.agents/lessons.md`.
**Out (named):** `findings.test.ts` (not reproduced; unchanged); `openmr.test.ts` and `pause.test.ts` (CLAUDE.md's note; not seen in these runs); the other `App.tsx` listeners (they subscribe once and only call setters); vitest pool settings (the `fast-gates` change).

## Constraints

- No retries, no larger timeouts, no `testTimeout` change.
- Tests keep their own tmux socket and temp `ATRIL_HOME`; no Claude call.

## Prior decisions

- (2026-12-17, flaky-tests) An IPC listener that reads render state subscribes once and reads it through `useEffectEvent`, never by re-subscribing per render.
- (2026-12-17, flaky-tests) A test that waits for a side effect waits for that effect's own file or call, not for a sibling written before it, nor a timer started before the action.
- (2026-12-17, flaky-tests) A flake is reproduced (full runs or synthetic load) and its cause named before any fix; a timeout bump needs a measurement that shows slowness, not a race.

## Verification criteria

- **W1314** When a menu action arrives after a render has committed to the DOM and before React has run that render's passive effects, the App shall handle it against that render's state (a ⌘1 with the rows on screen opens the first row).
  Proof: src/renderer/focus.test.ts a menu action right after a render reads that render
## Approach

`App.tsx`: move the body of the `menu.onAction` callback into `const onMenu = useEffectEvent((a: MenuAction) => …)` and subscribe with `useEffect(() => window.atril.menu.onAction((a) => onMenu(a)), [])`. Tests: the new focus test observes the DOM with a `MutationObserver` and fires `select` in the microtask right after the rows appear, the gap the full suite hit by chance; it fails 3/3 on the old code. `status.test.ts`: a runner that, after passing `Enter` through, writes the moved state. `activity.test.ts`: `until(() => stateFile(…), f => f?.state === 'done')`.

### Risks
- `useEffectEvent` must not be passed down or called during render; it is only called from the subscription.
- The two test fixes add no criterion: they keep proving W339 and the Stop hook's existing criterion, now without a race.

## Checklist

- [ ] 1. New focus test red on the old code (3/3), green after `useEffectEvent`. Closes: W1314
- [ ] 2. `status.test.ts` moves the hook on the sent `Enter`; seen red with a slowed runner on the old version. Keeps: W339
- [ ] 3. `activity.test.ts` waits for the state file; seen red with a delayed state write. Keeps: the Stop hook's quote
- [ ] 4. Full suite 10 times in a row, zero failures, recorded (log + video).
- [ ] 5. Lesson with its `Check:` line.
