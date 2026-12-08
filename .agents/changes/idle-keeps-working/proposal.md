# idle-keeps-working

Tracker: none (GitHub issue #23 on pausf/atril, label `dogfood`)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, issue #23 «Idle reminder turns an agent waiting on its background shell into 'needs you'»:

> An agent that stopped behind its own background shell is written as `working` with `waiting: 'shell'` (W290). A minute later Claude Code sends its idle reminder (Notification, `idle_prompt` / "waiting for your input"). The hook only keeps the previous state on that reminder when it was `needs-you` or `done` (W195); from `working` it falls to `STATES.Notification` = `needs-you` and writes `{state: 'needs-you', idle: true, text: 'Claude te necesita'}`.
>
> Seen live: a work running its full gates in the background read **needs you** for minutes, with nothing to answer, and resumed by itself when the shell ended.
>
> Expected: the idle reminder never turns a `working` state into a wait; in particular a `waiting: 'shell'` state stays working (resources/claude-hook.mjs, the `idle` branch).

Pau's brief: fix it in `resources/claude-hook.mjs` (the idle branch); criterion ids W600 and up; tests on a temp `ATRIL_HOME`; PR against main with «Fixes #23», never merged.

## Reading

A **bug**: something already built (W195, W290) behaves wrong. Observed: from `working` (+ `waiting: 'shell'`) the idle reminder writes `needs-you` with `idle: true` and the text «Claude te necesita». Expected: the state file stays as it was. Produced by: `Stop` behind a running shell (W229) then a `Notification` of `idle_prompt` about a minute later. Governed by `.agents/specs/workspaces/spec.md` (W195, W197, W290).

## Decision log

### Session 2026-12-08
- Q: lane? → A: contract lane, not trivial: a bug in behaviour W195/W290 left unowned, so a criterion with a red proof comes first (write-spec step 0). No questions asked: the issue and the hook settle every fork (assumed).
- Q: does the reminder from `working` still write `idle: true`? → A: no, the file is left untouched; `idle` only drives «It has been waiting for you a while» on a wait card (AgentCard.tsx), and a working agent has none. If wrong: a working row would need a different «quiet for a while» signal, a new criterion (assumed).
- Q: the reminder with no state file at all? → A: unchanged, it writes `needs-you` + `idle: true` as before; nothing is known to be working (assumed).
- Q: approach? (superseded by the correction below: only a shell wait is spared) (A) in the hook's idle branch, a `working` prev leaves the file untouched; (B) same branch but write `{...prev, idle: true}` like W195; (C) main ignores a `needs-you` + `idle` that follows a `working` → A, recommended: the hook is the only place that still knows the previous state, and a no-write cannot be wrong about anything else (assumed). If wrong: B if a working row ever needs a «quiet a while» note; C lost, see the table.
- Q: after the cold review, how to go on? → A: "Corregir el documento y construir (Recommended)"
- Q: correction from Pau before building → A: "do NOT accept the Esc-interrupt risk. After Esc no Stop fires, so the idle reminder is the only signal that the agent waits; if idle never writes from working, an interrupted agent reads working forever. Narrow the fix: the idle reminder keeps the previous state only when it is working with waiting: "shell" (and keeps W195 for needs-you/done); from any other working state it still writes needs-you as today. Put that in the criteria and test both cases."

## Outcomes

- An agent working behind its own background shell (`working`, `waiting: 'shell'`) still reads «Esperando a una shell en segundo plano» after Claude Code's idle reminder; no notice, no card, no «needs you», until the shell ends and the agent's next hook says otherwise.
- Any other `working` state (an agent interrupted with Esc, where no Stop fires, W463) still turns `needs-you` + `idle: true` on the reminder, as today: the reminder is the only signal that it waits.
- `needs-you` and `done` keep W195's behaviour; a reminder with no state file writes `needs-you` as before.

## Scope boundaries

**In:** `resources/claude-hook.mjs` (the `idle` branch only); `src/main/agent.test.ts` (one new test; a `done` case added to «the idle reminder keeps the question»).

**Out:** a new «quiet for a while» signal for a shell wait; main/renderer (`status.ts` already reads `working` + `waiting` per W290); other Notification kinds (a permission prompt or a prose notification still make a wait); the `STATES` table.

## Constraints

- The «Not waiting» lines of «the idle reminder keeps the question» (from `{state:'working', at: 1}` the reminder writes `needs-you` + `idle: true`) are now W601 and stay as they are, not weakened.
- The paused mark (W87) stays untouched by the reminder, as today.
- A hook never disturbs Claude: the branch stays inside the existing `try`; a failed write is swallowed as before.
- «Left exactly as it was» is a `toEqual` of the whole parsed state file before and after the reminder, so `at` cannot change because nothing is written. The `activity/` file is out of the claim: the hook builds no activity line for a Notification (it appears only in the `needs-you` text and idle detection).

## Prior decisions

- 2026-12-08, Pau's brief and issue #23: the fix lives in the hook's `idle` branch, not in main.
- 2026-12-08, Pau's correction: only `working` with `waiting: 'shell'` is spared; every other `working` still waits on the reminder, because after an Esc no hook fires and the reminder is the only signal.
- 2026-12-08: the reminder from a shell wait leaves the file untouched, `idle` not set (assumed: `idle` only feeds a wait card's note). If wrong: a shell row needing a «quiet a while» note is a new criterion.
- 2026-12-08: dealt with in the hook, where the previous state is still known (assumed).
- W195 and W197 are amended to say `needs-you` or `done`, as the code already does, so neither reads as covering `working`.

## Task breakdown

- W600/W601 test: a Stop behind a running shell then the reminder, and an interrupted-style `working` state then the reminder; seen red on W600 first.
- The hook's first arm: `working` with `waiting: 'shell'`.
- A `done` case in W195's test; W195 and W197 amended.

## Verification criteria

- **W600** While a session's state file says `working` with `waiting: 'shell'`, when Claude Code's idle reminder fires (a `Notification` with `notification_type` `idle_prompt` or «waiting for your input»), the hook shall leave the state file exactly as it was, so it stays `working` with its `waiting`, `at` and `blocks`.
  Proof: src/main/agent.test.ts the idle reminder keeps only a shell wait working
- **W601** While a session's state file says `working` without `waiting: 'shell'`, or no state file exists, when the idle reminder fires, the hook shall write `needs-you` with `idle: true` as before.
  Proof: src/main/agent.test.ts the idle reminder keeps only a shell wait working
- **W195** (amended) When Claude Code's idle reminder fires (a `Notification` with `notification_type` `idle_prompt` or «waiting for your input») while the session's state file says `needs-you` or `done`, the hook shall keep that file's `text`, `kind`, `questions`, `permission` and `at` as they were and set `idle: true`.
  Proof: src/main/agent.test.ts the idle reminder keeps the question
- **W197** (amended) When the hook writes `needs-you`, it shall also write `kind`: `question` for a `PreToolUse` of `AskUserQuestion` or a `Stop` under W219, `permission` for a `Notification` with `notification_type` `permission_prompt` or a message starting «Claude needs your permission», and `turn-end` for a `Stop` under W218's fallback; a `Stop` otherwise follows W217 or W220; an idle reminder (`idle_prompt` or «waiting for your input») while the file says `needs-you` or `done` shall leave `kind` as it was and set `idle: true` (W195). Ceiling: one test walks every event kind, as before this change; the new `Stop` branches have their own proofs below.
  Proof: src/main/agent.test.ts the hook says what kind of wait it is

## Approach

### Summary

One new first arm in the hook's idle branch: when the reminder arrives and the previous state is `working` with `waiting: 'shell'`, write nothing. Everything else (W195's keep for `needs-you`/`done`, the fall-through to a fresh write for any other state) stays.

### Technical context

Node ESM hook, `resources/claude-hook.mjs`, line ~296 (`if (idle && (prev.state === 'needs-you' || prev.state === 'done')) … else {…}`). `prev` is `readState(stateFile)`; `idle` is computed at ~292. Tests: `src/main/agent.test.ts` runs the real hook through `fireIn` with a temp `ATRIL_HOME`. Gates: `pnpm -s typecheck`, `lint`, `test`. Blast radius: 1 source file (one arm and a comment), 1 test file, the capability spec at landing.

### The approach

```js
if (idle && prev.state === 'working' && prev.waiting === 'shell') {
  // W600: nothing to say; the agent resumes by itself when its shell ends (W229, W290).
} else if (idle && (prev.state === 'needs-you' || prev.state === 'done')) replace(…)
else {…}
```

No write means the file keeps `waiting`, `at`, `blocks`, `turn` and the rest. The paused-mark line above is unaffected. `trackSubagents` and `claimSize` below still run.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Leave any `working` state untouched | Pau's correction: after Esc no hook fires, so the reminder is the only signal that an interrupted agent waits; it would read `working` forever. |
| Write `{...prev, idle: true}` for a shell wait | `idle` only feeds a wait card's note; on a working state it is a flag nobody reads. |
| Main discards a `needs-you` + `idle` that follows a shell wait | By then the previous state is gone: the hook overwrote it. |
| Add `Notification` to `STATES` as `working` | Breaks permission prompts and real notifications (W197). |

### Risks

| Risk | What catches it |
|---|---|
| An agent interrupted with Esc while a background shell still runs keeps `waiting: 'shell'` and the reminder no longer says it waits | Accepted, named: until its next hook (any prompt, tool or Stop) rewrites the state; reported at phase 7. |
| W601 passes without the arm being scoped (a too-wide arm keeps every `working`) | The one test holds both cases, and the arm is widened on purpose once to see W601 go red. |
| The test passes without the fix (idle never reaching the hook) | W600 is seen red on the current hook first, asserting the file equal to the one after the Stop. |

### Validation and rollback

One test, «the idle reminder keeps only a shell wait working»: (a) a Stop behind a running shell (the transcript helpers of «a stop while a background shell runs is working»), then the reminder; the parsed file after `toEqual` the one before; the wording without `notification_type` too; (b) from `{state:'working', at: 1}` and from no file the reminder writes `needs-you` + `idle: true`. Forced red twice: W600 on the current hook, W601 with the arm widened to every `working`. A `done` case is added to W195's test. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The empty first arm with a comment instead of folding the condition into the `else`: an empty branch reads as intent and keeps W195's arm unchanged.

## Checklist

- [x] a shell wait survives the idle reminder: the test «the idle reminder keeps only a shell wait working» written with both cases and W600 seen red on the current hook, the first arm added in `resources/claude-hook.mjs`, W601 seen red with the arm widened · Closes: W600, W601
- [x] a finished turn survives it too, in writing: a `done` case in «the idle reminder keeps the question» (green at once, mutated red by dropping `done` from the arm) and W195 and W197 amended in this document · waits on box 1 · Closes: W195, W197
