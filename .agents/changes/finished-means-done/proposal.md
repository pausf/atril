# finished-means-done

Tracker: none (GitHub issue pausf/atril #21)
Targets: workspaces
Durable decisions: the three dated 2026-12-08 in Prior decisions below, and the amended 2026-11-27 ceiling

## The ask, verbatim

> Fix GitHub issue #21 on pausf/atril (gh issue view 21 -R pausf/atril): a finished agent whose state file predates the hook rule W220 keeps reading needs-you with a Go on card forever. Main must apply the rule itself when it reads the file (src/main/status.ts hookState / waitOf; reuse the hook open-boxes logic, do not duplicate it if it can be shared). Run the full Libretto flow. Use criterion ids W580 and up. Prove it in the real app with a temp ATRIL_HOME holding an old-style state file. Never read or touch the real ~/.atril. Open a PR against main with "Fixes #21"; never merge it, never push anywhere but pausf/atril.

### The issue, in the reporter's words

- **#21** «Four works whose agents finished long ago (PR opened, nothing left) still read **needs you** with a single **Go on** card.» Cause: «their state files were written by the hook before W220 (`done` when nothing is open and nothing asked). They hold `state: needs-you`, `kind: turn-end`, a `Claude dice: …` text, no `why: cap`, no `blocks`, and the worktree has no change with open boxes. The agents sit idle at the prompt, so no new Stop ever rewrites the file, and main trusts the stored state (`hookState` in src/main/status.ts).» Expected: «*if it has finished, it has finished.* Main applies W220 itself when it reads the file: a needs-you turn end that is not a question (prose or tool), not a permission, not the cap, and whose worktree has no open checklist boxes reads **done**, without a Go on card. A turn end with open boxes, a question, or the cap keeps needing you.»

## Reading

A bug in `workspaces`: W220 is applied only when the hook writes, so a state file from an older hook keeps its
`needs-you` turn end until the next Stop, which an idle agent never sends. The ceiling was named and accepted in
finished-means-finished (Prior decisions, 2026-11-27); this change removes it. Main reads such a file through the
same rules the hook uses (`openBoxes`, `proseQuestion` from `resources/keepgoing.mjs`), imported, not copied.

## Decision log

### Session 2026-12-08
- Q: How does main tell a file written before W220 from a turn end the current hook wrote on purpose (W225 cap or pause with open boxes, W228 a stop after a question or permission)? → A: the current hook writes an integer `blocks` on every write (W218, introduced with W217–W220); a file without it predates W220. Only those files are re-read under W220 (assumed; if wrong, a file from a hook between W218 and W220 would keep its needs-you, which no hook in the history wrote).
- Q: Which old turn ends stay a wait? → A: one with stored questions (a stop after a question, W228's shape), one whose text after «Claude dice: » ends with a question under W219's `proseQuestion`, and one whose work has an open box under W217's `openBoxes`; a permission or question kind is not a turn end and is untouched (assumed; if wrong, a finished old work that ended on a rhetorical question keeps its card, the safe direction).
- Q: Where is the work's folder read from? → A: the work's record (`path`), looked up by session only when the file is a candidate, so `hookState(session)` and `waitOf(session)` keep their signatures (assumed; if wrong, the callers pass the path instead).
- Q: Is the state file rewritten as `done`? → A: no; main reads it as `done` and leaves the file alone, the hook stays its only writer (assumed; if wrong, a migration writes `done` once).
- Q: (spec-reviewer F1) The stored text is flattened and clipped to 200 characters with «…»: is a clipped long message that ended in «?» a question? → A: no; W219's test runs on the stored text as it is, and a clipped one reads as not a question. The question in an old file is lost information, and the old files are a closed population (assumed; if wrong, such a work reads done and its question shows only in its text and terminal; the upgrade is reading the transcript, which the old file does not name).
- Q: (spec-reviewer F2) A record whose `path` no longer exists? → A: keeps needing you: `openBoxes` cannot tell «nothing open» from «nothing to look at», so main checks the folder exists first (assumed).
- Q: (spec-reviewer F5) Do the works that flip to done at launch notify? → A: no; the status poll's first pass only records (W15, «reopening Atril must not announce»); a flip after the first pass notifies as W15 says (assumed, read from status.ts).
- Q: (stop before code) Carry on to phase 6? → A: yes, with the findings above folded in; CLAUDE.md's autonomy rule answers the stop (assumed).
- Q: (phase 5) Which approach? → A: one predicate `finishedBefore220(session, file)` in status.ts, read by `hookState` and `waitOf` (assumed; alternatives in Approach).

## Outcomes

- A work whose state file is an old-hook `needs-you` turn end, with no question and no open box in its folder, reads `done` in the row, chip and sidebar and shows no Go on card, from the first read after launch.
- The same old file with an open box, stored questions or a prose question keeps reading `needs-you` with its card, as today.
- Every file the current hook wrote (it carries `blocks`) reads exactly as today.

## Scope boundaries

**In:** `src/main/status.ts` (the predicate, read by `hookState` and `waitOf`); `resources/keepgoing.d.mts` only if a
type is missing; new cases in `src/main/status.test.ts`; the criteria and the amended ceiling in
`.agents/specs/workspaces/spec.md`.

**Out:**
- The hook (`resources/claude-hook.mjs`) and the state file format; rewriting state files from main.
- A copy of `openBoxes` or `proseQuestion` in TypeScript (`src/main/flow/checklist.ts` counts boxes for the panel and stays as is).
- Files the current hook wrote (with `blocks`): their turn ends are deliberate (W225, W228).
- The renderer: the row, chip, sidebar and card read main's `agentState` and `waitOf`; `notificationBody` and `waitingLine` read the file only for text and for working states and need no rule.
- A notice for the switch: entering `done` notifies as W15 already says.

## Constraints

- Precedence in `hookState` stays: pause (W86) first, then W460 answered and W199 subagent, then this rule; W332 (merged) still outranks all in `agentState`.
- Failing towards asking: a missing record or a `path` that no longer exists keeps `needs-you`.
- No notice at launch: the status poll's first pass records states without notifying (W15); four works flipping to done at launch announce nothing.
- `keepgoing.mjs` stays plain ESM the hook runs with `node`; main imports it as the tests already do.

## Prior decisions

- (2026-11-27, finished-means-finished) No «final report» heuristic from prose — **amended here**: the ceiling «a `needs-you` written by a hook older than W220 keeps reading needs you until its next Stop or its merge» is lifted by W580; still no guessing from the report's words beyond W219's question test.
- (2026-12-08, finished-means-done) A file without an integer `blocks` predates W220 and is re-read under W220 in main; files with `blocks` are trusted as written (assumed).
- (2026-12-08, finished-means-done) Main never rewrites the state file; the hook stays its only writer (assumed). Ceiling: every read of such a file runs `openBoxes` on the work folder (one readdir plus a few small reads per poll); fine for a handful of works, cache by mtime if it ever shows.
- (2026-12-08, finished-means-done) The rules are imported from `resources/keepgoing.mjs`, never copied (the ask).

## Task breakdown

- Tests first, red: an old-style turn end with no box reads `done` and has no wait; with an open box, stored questions, or a prose question, it keeps `needs-you` and its card; a current-hook turn end (with `blocks`) and no box stays `needs-you`.
- The predicate in `status.ts`, importing `openBoxes` and `proseQuestion`, read by `hookState` and `waitOf`.
- The spec: W580–W582, the amended prior decision.
- Drive the real app with a temp `ATRIL_HOME` holding an old-style state file.

## Verification criteria

- **W580** When main reads a work's state file that holds `state: needs-you`, a turn end (W197's `kind: turn-end`, or its legacy text «Claude dice: …» / «Claude ha terminado»), no integer `blocks`, and no stored questions, and the stored `text` with «Claude dice: » removed is not a question under W219's `proseQuestion` (a text clipped with «…» is not one), and the work's record has a `path` that exists where `openBoxes` finds no open box, then `agentState` shall answer `done` and `waitOf` shall return null.
  Proof: src/main/status.test.ts an old turn end with nothing open reads done
- **W581** If such an old-style turn end has an open box at the work's `path`, stored questions, or a stored text that is a question under W219, or the work has no record, or its `path` no longer exists, then `agentState` shall keep `needs-you` and `waitOf` shall keep its turn-end wait. Ceiling: one test, each of the five cases asserted on its own file.
  Proof: src/main/status.test.ts an old turn end with a box or a question keeps needing you
- **W582** While a state file carries an integer `blocks`, main shall read its state and wait as written, a `needs-you` turn end with no open box included.
  Proof: src/main/status.test.ts a current hook turn end is read as written

## Approach

### Summary

One async predicate in `status.ts`, `finishedBefore220(session, file)`, true for an old-hook `needs-you` turn end
with no question and no open box in the work's folder. `hookState` answers `done` when it holds; `waitOf` answers
null. The folder comes from the work's record; the rules come from `resources/keepgoing.mjs`, imported.

### Technical context

Electron main, TypeScript strict, vitest with real tmux on its own socket. `src/main/status.ts`: `hookFile` reads the
state file, `kindOfWait` classifies it (legacy text included), `questionsOf` reads stored questions, `hookState` feeds
`agentState` (row, chip, poller, pause/resume), `waitOf` feeds the card and `quickReplies`. `readRecords` (workspaces.ts,
already imported) gives each record's `session` and `path`. `resources/keepgoing.mjs` exports `openBoxes(cwd)` and
`proseQuestion(text)` with types in `keepgoing.d.mts`; `agent.test.ts` already imports it from `src/main`, so typecheck
and electron-vite bundle it the same way. Gates: `pnpm -s typecheck`, `lint`, `test`. Blast radius: `src/main/status.ts`,
`src/main/status.test.ts`, `.agents/specs/workspaces/spec.md` (README regenerated by `libretto wiki`).

### The approach

1. Cheap checks first, no I/O: `file.state === 'needs-you'`, `kindOfWait(file) === 'turn-end'`, `!Number.isInteger(file.blocks)`
   (add `blocks?: unknown` to `HookFile`), `questionsOf(file).length === 0`, `!proseQuestion(str(file.text).replace(/^Claude dice: /, ''))`.
2. Only then `readRecords()`, find the record whose `session` matches; none, or `existsSync(rec.path)` false → false. `openBoxes(rec.path).length === 0` → true.
3. `hookState`: after the W460/W199 line, `if (await finishedBefore220(session, file)) return 'done'`.
   `waitOf`: add `|| (await finishedBefore220(session, file))` to its null guard.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Rewrite old state files to `done` once at launch | A second writer of the hook's file, racing a live hook; and a migration for something a read can answer |
| Port `openBoxes` to TypeScript, or reuse `flow/checklist.ts` | Two definitions of «open box» drift; the ask says share; checklist.ts counts per change for the panel, not the repo-wide W217 scan |
| Apply the rule to every turn end, `blocks` or not | Would turn W225's cap and W228's stop-after-permission into `done`, both deliberate waits |
| Pass `ws.path` into `hookState`/`waitOf` | Changes four call sites (index.ts, quickReplies, pause, resume) for a lookup needed only on the rare candidate file |

### Risks

| Risk | What catches it |
|---|---|
| A new-hook file is reclassified | W582's case: a turn end with `blocks: 0` and no box stays `needs-you` |
| An old finished work that ended on a question loses its card | W581 cases for stored questions and a prose «…?» text |
| A missing record reads done | Predicate returns false without a record; W581 case |
| Poll cost of `openBoxes` per tick | Only on candidate files (step 1 first); ceiling named in Prior decisions |

### Validation and rollback

Three `it`s in `status.test.ts`, red before the code: W580 writes an old-style file for a real worktree with no
`.agents/changes` and asserts `agentState` → `done`, `waitOf` → null (would pass wrongly if the file were already
`done`: the test writes `needs-you` and asserts the raw file). W581 adds a proposal with an open box, then swaps to stored
questions and to a prose question, each keeping `needs-you`. W582 writes the same file plus `blocks: 0`. Then the real
app with a temp `ATRIL_HOME`. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The `blocks` test: it is what keeps W225 and W228 deliberate waits from being swallowed by the same rule.

## Reviewer findings acted on

- F1 clipped text: W580 names the stored text and the clipped case; decision logged with its ceiling.
- F2 missing folder: `existsSync(rec.path)` before `openBoxes`; W581 and its test carry the case.
- F3 joined W581: ceiling named on the criterion.
- F4 outcomes vs criteria: Scope says which readers follow main; box 2 observes row, chip and card.
- F5 launch notices: Constraint added, from status.ts's first-pass rule.
- Box 2's temp home: spelled out in the box.

## Checklist

- [x] `finishedBefore220` in status.ts read by `hookState` and `waitOf`, importing `openBoxes` and `proseQuestion`; three tests written red first · Closes: W580, W581, W582
- [x] drive the real app: a temp `ATRIL_HOME` with a registered scratch repo, a work opened through Atril (its record, worktree and tmux session), then its state file replaced by an old-style turn end (no `blocks`); pass = the row and chip read done and no Go on card shows; then an open box in the worktree brings needs-you and the card back · waits on box 1 · Closes: W580, W581
