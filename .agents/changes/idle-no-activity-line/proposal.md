# idle-no-activity-line

Tracker: none (GitHub issue pausf/atril #29)
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Fix GitHub issue #29 on pausf/atril (gh issue view 29 -R pausf/atril): Claude Code idle reminder is recorded as an activity line "Claude te necesita" (resources/summarise.mjs, Notification branch) and becomes a finished work row subtitle. Run the full Libretto flow; likely the trivial lane. Use criterion ids W620 and up. Tests use a temp ATRIL_HOME; never touch the real ~/.atril. Open a PR against main with "Fixes #29"; never merge it, never push anywhere but pausf/atril.

### The issue, in the reporter's words

- **#29** «After #21 a finished agent reads **finished**, but its row's last activity line still says **Claude needs you**. Cause: Claude Code's idle reminder ("Claude is waiting for your input", a minute after the agent stops) is turned into an `asks` activity line "Claude te necesita" by `resources/summarise.mjs` (the Notification branch). W195 already says the idle reminder is no new question for the state; the activity feed still records it as one, and since it is the newest line it becomes the row's subtitle.» Expected: «the idle reminder adds no activity line (the last real line — what the agent said or did — stays the subtitle). A real question or permission keeps its line.»

## Reading

A bug in `workspaces`: W195/W87 say the idle reminder is no new wait, but `summarise` still writes it to the activity feed, where it is the newest line. Two parts: the hook stops writing it, and lines already stored by older hooks are skipped when main reads the file (a work whose agent has been idle since before the fix would otherwise keep the wrong subtitle for good).

## Decision log

### Session 2026-12-08
- Q: Is this the trivial lane? → A: no; it changes what the hook writes and what main shows, and the old stored lines are a fork someone could disagree about, so it gets a contract of three criteria (assumed; if wrong, the contract is overhead on a small fix).
- Q: What counts as the idle reminder? → A: the same test as W195 and W87: `notification_type` `idle_prompt` or a message containing «waiting for your input» (assumed; if wrong, a differently worded reminder still leaves a line).
- Q: A Notification with an empty message and no type, which also wrote «Claude te necesita»? → A: unchanged; it is not the idle reminder and the issue does not name it (assumed; if wrong, it is one more clause in W620).
- Q: Old stored lines? → A: skipped in `readLines` when exactly «Claude te necesita» of kind `asks`, or «Te pregunta: Claude is waiting for your input» (the pre-W203 wording); the files are never rewritten (assumed; fixing only new writes would leave today's wrong subtitles, per «fix, don't sidestep»). Ceiling: a legacy empty-message Notification line has the same text and is skipped too.
- Q: Does the state file change? → A: no; W195 already keeps a waiting state as it was, and for another state the text falls back to «Claude te necesita» where it is shown (assumed).
- Q: (phase 5) Which approach? → A: `summarise` returns null for the idle reminder and `readLines` skips the two stored texts; rewriting stored files and filtering in the renderer lost (assumed per CLAUDE.md autonomy; if wrong, a one-off migration of `activity/*.jsonl` is added).
- Q: (spec-reviewer F1) W203's proof waits for an activity line from the idle message → A: it now waits for the state file; W203 itself is unchanged (assumed).
- Q: (spec-reviewer F2) Does W620's proof run the hook? → A: yes, `the hook appends nothing for an idle reminder` fires the real hook with both spellings; the `summarise` cases sit beside it (assumed).
- Q: (spec-reviewer F3) Exact or prefix match for the legacy text? → A: exact; the pre-W203 hook wrote the message verbatim, nothing was ever appended to it (assumed; if wrong, a suffixed line keeps showing).
- Q: (spec-reviewer F4) Text of a state file written by an idle reminder over a non-waiting state? → A: no `text`; wherever a wait shows it falls back to «Claude te necesita» (W177), and W205's `decidedLine` compares against the newest remaining line (assumed).

## Outcomes

- After an agent finishes and Claude Code sends the idle reminder, the work's activity feed and row subtitle still show the last real line.
- A permission or a question still leaves its line.
- A work whose activity file already holds the reminder as its newest line shows the last real line too.

## Scope boundaries

**In:** `resources/summarise.mjs` (the Notification branch); `src/main/activity.ts` (`readLines`); new cases in `src/main/activity.test.ts`; `src/main/status.test.ts` W203's proof, which waited for an activity line the idle reminder no longer writes (it now waits for the state file; its English-never-shown assertions are unchanged); the criteria in `.agents/specs/workspaces/spec.md`.

**Out:**
- The state file, W195, W87, the idle notice (W177 `idle`) and Avisos: they read the state, not the feed.
- Rewriting stored activity files.
- The empty-message Notification.
- `activity-i18n.ts` and `status.ts` translations of the old text: they stay for lines shown elsewhere.

## Constraints

- `summarise` already returns `null` for events that leave no line; the hook appends nothing then.
- `readLines` skips a damaged line silently; a skipped idle line is skipped the same way, newest-first order kept.
- Tests use a temp `ATRIL_HOME`; the real `~/.atril` is never read.

## Prior decisions

- (2026-12-08, idle-no-activity-line) The idle test is W195's: `idle_prompt` or «waiting for your input» (assumed).
- (2026-12-08, idle-no-activity-line) Old stored idle lines are skipped when read, never rewritten (assumed).
- (2026-12-08, idle-no-activity-line) The empty-message Notification keeps its line (assumed).

## Task breakdown

- Tests first, red: `summarise('Notification', idle)` returns null for both spellings; a permission and a plain message keep their lines; `readLines` skips stored idle lines.
- The Notification branch and `readLines`.
- The spec: W620–W622.
- Drive the real app with a temp `ATRIL_HOME` holding a finished work whose activity file ends with the reminder.

## Verification criteria

- **W620** When Claude Code's idle reminder arrives (a `Notification` with `notification_type` `idle_prompt` or a message containing «waiting for your input»), the hook shall add no line to the work's activity file.
  Proof: src/main/activity.test.ts the hook appends nothing for an idle reminder
- **W621** When a `Notification` is a permission request or any message that is not the idle reminder, the hook shall add its line as before (W203's Spanish wording).
  Proof: src/main/activity.test.ts a permission or a plain notification keeps its line
- **W622** When main reads an activity file, it shall skip a stored line of kind `asks` whose text is «Claude te necesita» or «Te pregunta: Claude is waiting for your input», so the newest remaining line is the row's subtitle.
  Proof: src/main/activity.test.ts a stored idle reminder is not the newest line

## Approach

### Summary

Two small guards at the two ends of the feed: the Notification branch of `summarise.mjs` returns `null` for the idle reminder (so the hook appends nothing), and `readLines` in `activity.ts` skips the two stored texts older hooks wrote for it.

### Technical context

Plain ESM in `resources/summarise.mjs` (run by the hook with `node`, typed by `summarise.d.mts`), TypeScript in `src/main/activity.ts`, vitest in `src/main/activity.test.ts` (it already imports `summarise` and reads hook-written files from a temp `ATRIL_HOME`). Gates: `pnpm -s typecheck`, `lint`, `test`. Blast radius: 2 source files, 1 test file, the workspaces spec.

### The approach

In `summarise`, the idle test of `claude-hook.mjs` (`notification_type === 'idle_prompt'` or `/waiting for your input/i` on the message) runs first in the Notification case and returns `null`; the old `/waiting for your input/` clause in the empty-message line is removed, leaving `!message` alone. In `readLines`, after parsing, a line with `kind === 'asks'` and text `'Claude te necesita'` or `'Te pregunta: Claude is waiting for your input'` is not pushed. `readActivity`, `latest`, `newestLine` and the row subtitle all go through `readLines`, so one filter covers them.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Stop writing only, leave old lines | Works already idle since before the fix keep the wrong subtitle forever: their agents send no new event. |
| Rewrite the stored `activity/*.jsonl` once at launch | Main would write a file the hook owns, for a closed population a read filter already handles. |
| Filter in the renderer's subtitle | Avisos, `newestLine` and the activity panel would still see the line; main is the one reader. |

### Risks

| Risk | Mitigation |
|---|---|
| The idle test drifts from the hook's (W195/W87) | Same two clauses; W620's test sends both spellings. |
| The filter hides a real line | It matches exact texts of kind `asks`; W621's test keeps permission and plain-message lines. |

### Validation and rollback

Three new cases in `activity.test.ts`, written red first. Each must be seen failing before the fix: W620 against the current branch, W622 against the current `readLines`. W621 passes today by design (it guards the neighbours), so it is proven by breaking the branch on purpose, not by a red run. Drive the real app with a temp `ATRIL_HOME`. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The two stored texts are listed in `readLines` rather than derived, so that the empty-message line (same text) stays a documented ceiling and not a hidden one.

## Checklist

- [x] the idle reminder leaves no new activity line, a permission and a plain notification keep theirs: tests red first, then the Notification branch · Closes: W620, W621
- [x] stored idle lines are skipped when main reads the feed: test red first, then `readLines` · independent of box 1 · Closes: W622
- [x] driven in the real app with a temp `ATRIL_HOME`: a finished work whose activity file ends with the reminder shows its last real line; photo and `bocetos/` notes · waits on boxes 1 and 2 · Closes: Outcomes 1 and 3
