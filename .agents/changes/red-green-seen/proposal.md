# red-green-seen

Tracker: none (idea «Rojo visto, verde visto» ★ in `bocetos/ideas.html`, local-only)
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the idea:

> Rojo visto, verde visto: por cada test nuevo, Atril apunta si la actividad del agente lo enseñó en rojo antes que en verde, y lo pinta como un punto en el panel Libretto del trabajo. Evidencia, no narración.

Brief: find what Atril already captures about agent activity (hook events, the activity log, the transcripts it reads); pick the smallest reliable signal; decide what a «new test» is (for example test files added on the work's branch since its base, W303); per new test show one dot for «seen red, then green», another for «only green», none when it has not run yet; write the limits down honestly. Zero quota. Build on `origin/main`, not on PR #47 (unmerged). Ids from W1120.

## Reading

A **new behaviour** on built things. What Atril already captures:

- **Hook events** (`resources/claude-hook.mjs`, registered by `src/main/agent.ts`): on `origin/main` the hook gets `PostToolUse` and writes a `✗ <first 60 chars of the command> falló` activity line only when the tool response carries a non-zero code. Claude Code reports a failed Bash call through `PostToolUseFailure`, which `origin/main` does not register (PR #47 `agent-going-round` adds it), so today a red test run leaves no hook trace at all. No hook event carries the command's output.
- **Activity log** (`$ATRIL_HOME/activity/<session>.jsonl`, A1): one short line per event, at most 60 chars of a command and never its output. It cannot say which test file failed.
- **Transcripts** (W92/W93): the hook lists every transcript path a session used in `$ATRIL_HOME/transcripts/<session>`; `src/main/cost.ts` reads them and their `subagents/*.jsonl` incrementally. Each Bash call is an assistant `tool_use` block (`id`, `name: 'Bash'`, `input.command`) and, later in the same file, a user `tool_result` block (`tool_use_id`, `content`, `is_error: true` on a non-zero exit), on lines carrying an ISO `timestamp`. When a result is too large, Claude Code writes the whole output to `<session dir>/tool-results/<x>.txt` and the transcript holds `Output too large (…). Full output saved to: <path>` plus a 2 KB preview (seen in this session's own tool output).

So the transcript is the only place that holds, together, the command, whether it failed, and the runner's output that names the test files. It is already on disk, already read by main, and reading it costs no quota and writes nothing.

The Libretto panel (`src/renderer/flow/FlowPanel.tsx`) shows, from Construir on, the boxes timeline (F38), asked again every 3 s by `useBoxes` (`tick`). The work's base is W303's `workBase`; `quietly` (F46) reuses a git answer while nothing counted changed in the work.

## Decision log

### Session 2026-12-16
- Q: lane? → A: contract lane: a listing rule, a parsing rule, a verdict rule, an IPC and a panel section (assumed).
- Q: which signal? → A: the transcripts, not the hook nor the activity log (assumed). The hook on `origin/main` never sees a failed Bash call (no `PostToolUseFailure`), and neither hook nor log keeps any output, so neither can name the failing file; capturing output in the hook would write test output to disk, against A1's «never file contents or command output». Main reads the transcripts in memory and keeps only test file paths.
- Q: what is a test run? → A: a Bash `tool_use` whose command, with every `'…'` and `"…"` string removed and cut into segments at `;`, `&`, `|` and newlines, has a segment whose first word (after any `NAME=value` words, compared by its last path segment so `./vendor/bin/phpunit` counts) is a runner (`vitest`, `jest`, `pytest`, `phpunit`, `mocha`, or `go` followed by `test`), or is a launcher (`npx`, `bunx`, `pnpm`, `npm`, `yarn`, `bun`, `uv`, `poetry`, `python`, `python3`) and the segment holds a runner word or the word `test` (assumed). `pnpm -s typecheck` is not one (`test` is not a word there); `npm run test:unit` and `python -m pytest` are; `git commit -m "add vitest case"` and `rg vitest src` are not (their first word is no runner nor launcher).
- Q: did a run fail? → A: its `tool_result` has `is_error: true` (assumed). A run with no result yet counts nothing, and neither does a result whose text starts with `Command running in background` (a background start, whose output Claude Code returns later through another tool, if at all) (assumed, from the shape in `src/main/agent.test.ts`).
- Q: a run's text? → A: the result's `content`: a string as is, or its `text` blocks joined by newlines; when that text holds `Full output saved to: <path>` and `<path>` lies inside `<main transcript without .jsonl>/tool-results/` and `lstat` calls it a regular file, its first 4 MiB are read instead (assumed). Without that, a whole-suite run (the gate) shows only a 2 KB preview, which rarely names the new file.
- Q: which files does a run name? → A: every token of the command and of the text (ANSI colour codes removed) made of `[A-Za-z0-9_@.+/-]` whose last path segment is a test file name (rule below); a token names a new file `F` when it equals `F`, ends with `/F` (an absolute path), or `F` ends with `/<token>` (a runner rooted in a sub-folder, or a bare file name) (assumed).
- Q: red for a file? → A: a failed run with a line of its text that names the file and, once that line's test-file tokens are removed, still carries the word `FAIL`, `FAILED` or `failed` or one of `✗`, `×`, `✕` (so `src/failed-login.test.ts` alone is no failure word) (vitest `FAIL  src/x.test.ts > …` and `❯ src/x.test.ts (3 tests | 1 failed)`, jest `FAIL src/x.test.ts`, pytest `FAILED tests/test_x.py::test_a`) (assumed).
- Q: green for a file? → A: a run that did not fail and names the file in its command or its text (assumed). A failed run that names the file only on lines without a failure word is neither red nor green for it: another file failed, and «this one passed» is read only from runs that passed whole.
- Q: the verdict? → A: the runs that are red or green for the file, in order of their result line's `timestamp` (a line without one takes the previous line's in that file; equal times keep reading order): `red-green` when the last is green and an earlier one was red; `green` when all are green; `red` when the last is red; nothing when there is none (assumed). The brief names two dots; a third, red-only, says «seen red, not green yet» instead of hiding a failing test, which is the evidence the idea is after (assumed).
- Q: what is a new test? → A: a file, per file and not per test case, that `git diff --name-only --no-renames --diff-filter=A <workBase>` (working tree against W303's base, committed or not) or `git ls-files --others --exclude-standard` lists, whose last segment matches a test file name: `.test.` or `.spec.` before its last extension, `_test.<ext>`, `test_*.py` (those three ignoring case), or `Test.php|java|kt|cs` (case-sensitive, the M10 xUnit rule) (assumed). A file under `tests/` that is not named as a test (a fixture) is not one. A test case added to a file that already existed is not tracked (limit).
- Q: which transcripts? → A: each `.jsonl` path in `$ATRIL_HOME/transcripts/<session>`, then each `.jsonl` in `<path without .jsonl>/subagents/`, as cost reads them (W93): Libretto's builders often run in subagents (assumed).
- Q: how much is read? → A: incrementally, like cost: per session, main keeps each file's offset (at a line's end), the Bash test calls still waiting for their result, and per run only `{ at, failed, names, red }` (test file paths); only bytes appended since the last ask are read; a file that shrank makes main forget that whole session (every file's offset and run) and read it again (assumed). Nothing is written to disk.
- Q: where does it show? → A: in the Libretto panel, from Construir on (F38's stages), after the boxes: a «Pruebas nuevas» section, one row per new test file (its file name, the path in `title`) with the dot before it; no section without new test files (assumed).
- Q: the dots? → A: `red-green` a dot half `--bad`, half `--ok`, named «Vista en rojo y luego en verde»; `green` a solid `--ok` dot, «Solo vista en verde»; `red` a solid `--bad` dot, «Vista en rojo, aún no en verde»; none: no dot, the row named «{file}: aún no se ha ejecutado» (assumed). `--ok` is a new token (a solid green; the palettes only had `--ok-bg` and `--ok-line`), defined in every palette block beside `--bad`.
- Q: when does it refresh? → A: the window asks again on each boxes answer (`useBoxes`'s `tick`, every 3 s), never twice at once (assumed); the git listing is reused through `quietly` while nothing in the work changed, and the transcript read only reads what was appended.
- Q: a failure? → A: a git listing that fails answers `{ error, detail }`, shown as a `Problem`: «No he podido leer las pruebas nuevas de este trabajo.», cant «Sus puntos rojo y verde no se ven hasta que se lean.», fix «Volver a intentar» (asks again), git's stderr under «Ver detalle» (assumed). The next answer replaces it: with files, the list; with no files or `null`, nothing (assumed). An unreadable or missing transcript is not a failure: it has no runs.
- Q: the same as M10's test files? → A: no, on purpose: M10 (mr) also counts any file under `test/`, `tests/`, `__tests__/`, which would list fixtures as tests here; W1120 names only test-named files (assumed).
- Q: where is the panel's condition? → A: the stage only (Construir, Terminado, Aterrizado), with or without a checklist: tests are often written before the checklist's boxes close, and `useBoxes` ticks in those stages whether or not there are boxes (assumed).
- Q: overlap with PR #47 (`agent-going-round`, unmerged)? → A: #47 registers `PostToolUseFailure` in the hook and keeps a failing-command streak in the state file. This change reads transcripts and touches neither the hook nor the state file, so it does not depend on #47 and #47 does not change its answer; the two only meet as lines in `src/main/index.ts`, `src/preload/api.ts`, `src/preload/i18n-es.ts` and `src/renderer/styles.css` (assumed).

- Q: (spec-reviewer) a background Bash start reads as a passing run? → A: no: a result starting `Command running in background` counts nothing (W1121).
- Q: (spec-reviewer) `git commit -m "vitest …"` or `rg vitest x.test.ts` as a test run? → A: no: quoted strings go, and the runner or launcher must be a segment's first word (W1121).
- Q: (spec-reviewer) `failed` inside a file name? → A: the line's test-file tokens are removed before looking for the failure word (W1122).
- Q: (spec-reviewer) a shrunk transcript forgets what? → A: the whole session, every file (W1124, Decision log, Approach agree).
- Q: (spec-reviewer) «only appended bytes» is not observable? → A: W1124 now names it: bytes overwritten in place before the offset do not change the answer.
- Q: (spec-reviewer) who answers `null`? → A: `tests(id, run)` in `redgreen.ts` resolves the work itself, so its test reaches it.
- Q: (spec-reviewer) stage or timeline? → A: the stage only, with or without a checklist (W1125).
- Q: (spec-reviewer) after an error, an empty answer? → A: nothing replaces the Problem (W1126).
- Q: (spec-reviewer) a timestamp-less line across asks? → A: each file keeps its last timestamp across asks (Approach).
- Q: (spec-reviewer) how is the photo seeded, and CLAUDE.md? → A: a real main reading a seeded temp `ATRIL_HOME`; a landing box holds CLAUDE.md.

- Q: (work-reviewer) a rejected `flow.tests` left `busy` set forever and showed nothing? → A: a rejection now ends the ask and shows the same Problem with the rejection as detail (W1126); seen red without the handler.
- Q: (work-reviewer) «Volver a intentar» ignored while a poll ask hangs? → A: the press always asks, and only the newest ask's answer shows (W1126); seen red with the press going through the busy guard.
- Q: (work-reviewer) a linked folder inside `tool-results/`? → A: refused: the real path must stay inside (W1121); seen red without the check.
- Q: (work-reviewer) error → `null`, Aterrizado and an unreadable transcript had no assertion? → A: added; all three green at once (the code already did it, the proof was missing).
- Q: (work-reviewer) `useBoxes` has the same rejection gap? → A: noted, not fixed here: F38 is another change's.

## Outcomes

- From Construir on, the Libretto panel lists the work's new test files under «Pruebas nuevas», each with a dot that tells what the agent's own test runs showed: red then green, only green, or red and not green yet; no dot when no run named it.
- The dot is evidence read from the agent's transcripts (the command, whether it failed, and the runner's output), not what the agent says it did.
- Nothing is called, sent or written to read it.

## Scope boundaries

**In:** `src/main/flow/redgreen.ts` (new: new test files, test runs, verdicts); `src/main/index.ts` (`atril:flow:tests`); `src/preload/api.ts` (`FlowApi.tests`, `NewTest`, `TestSeen`); `src/preload/index.ts`; `src/preload/i18n-es.ts`; `src/renderer/flow/NewTests.tsx` (new); `src/renderer/flow/FlowPanel.tsx`; `src/renderer/mockApi.ts` (`flow.tests`); `src/renderer/styles.css` (`--ok` in each palette block, `.ftests` rules); tests `src/main/flow/redgreen.test.ts` and `src/renderer/flow/newtests.test.ts` (new); `CLAUDE.md` «Last landed» and «Untested with real data».

**Out:** the hook, the activity log and the state file; PR #47's `PostToolUseFailure`; test cases inside a file; tests changed but not added; runs outside the agent's transcript (the person's terminal, CI, background shells whose output Claude Code did not return); any notice, card or message to the agent; storing anything on disk.

**Limits:**

- **Per file, not per test case.** A new `it(...)` in a file that already existed is not tracked, and a file is red when any of its cases failed.
- **Only what the transcript holds.** Runs in the person's terminal, in CI, or in a background shell whose output Claude Code never returned are not seen; nor is history from before the hook listed the session's transcripts (W92).
- **Runners that do not name the file on a failure line** read as never red: PHPUnit (its failure lines name the class and the line, its `FAILURES!` names no file), mocha (test titles only), Go (`--- FAIL: TestX` and `ok  <package>` name no file; a Go test file gets a dot only when the command names it). vitest, jest and pytest are covered.
- **Red is «a run failed naming this file»,** not «failed for the right reason»: a test file that does not compile reads red as well.
- **Green from a passing run that only names the file in its command** counts even if the runner then filtered it out.
- **Name collisions:** a bare file name in the output (`x.test.ts`) names every new file with that name.
- **The 4 MiB cap** on a saved full output: a failure line past it is not seen; when Claude Code's saved file is gone, only the 2 KB preview is read.
- **The output format of Claude Code's transcripts** (`tool_use`/`tool_result`, `is_error`, the saved-output sentence) is internal to Claude Code and was taken from this session's own output and Atril's existing readers, not from a published schema: listed under «Untested with real data».

## Constraints

- No Claude call (CLAUDE.md «Quota»); nothing is sent to an agent.
- Transcript contents never leave main's memory and are never written: only test file paths are kept.
- Texts through `t()` with the English key and the Spanish in `src/preload/i18n-es.ts`; colours only as tokens; the error is a `Problem`.
- Tests use a temp `ATRIL_HOME` and fixture transcripts; none reads a real transcript.

## Prior decisions

- 2026-12-16: a test's red and green are read from the work's transcripts (Bash `tool_use` + `tool_result`), not from hook events or the activity log (assumed).
- 2026-12-16: a new test is a test-named file added against W303's base or untracked, per file (assumed).
- 2026-12-16: three dots (red then green, only green, red not yet green) and no dot when no run named the file (assumed).

## Task breakdown

- Tests first, red: new files (W1120), runs (W1121), names (W1122), verdicts (W1123), the answer (W1124), the panel (W1125), the error (W1126).
- Main: `redgreen.ts`, the IPC.
- Window: `NewTests.tsx`, its place in `FlowPanel`, CSS, Spanish.
- Real-app photo of a work with three new test files, one per dot.

## Verification criteria

- **W1120** When asked for a work's new tests, main shall list the repo-relative paths that `git diff --name-only --no-renames --diff-filter=A <base>` (W303's base against the working tree) or `git ls-files --others --exclude-standard` print in the work's folder, keep those whose last segment has `.test.` or `.spec.` before its last extension, ends `_test.<ext>`, or starts `test_` and ends `.py` (all three ignoring case), or ends `Test.php`, `Test.java`, `Test.kt` or `Test.cs` (case-sensitive), and answer them once each, sorted by `localeCompare`; a file added and deleted again, a modified test file and a non-test file under `tests/` are not listed. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts new tests are the test files added since the base
- **W1121** A test run shall be an assistant `tool_use` block named `Bash` whose `input.command`, with `'…'` and `"…"` strings removed and cut at `;`, `&`, `|` and newlines, has a segment whose first word after any `NAME=value` words, by its last path segment, is `vitest`, `jest`, `pytest`, `phpunit`, `mocha`, or `go` followed by `test`, or is `npx`, `bunx`, `pnpm`, `npm`, `yarn`, `bun`, `uv`, `poetry`, `python` or `python3` with one of those runner words or the word `test` later in the segment, paired with the `tool_result` of the same `tool_use_id` in the same file whose text does not start with `Command running in background`; it failed when that result has `is_error: true`; its text is the result's `content` (a string, or its `text` blocks joined by newlines), replaced by the first 4 MiB (4 194 304 bytes) of the file named after `Full output saved to: ` when that file lies inside `<main transcript without .jsonl>/tool-results/`, `lstat` calls it a regular file, and its real path (links resolved) lies inside that folder's real path. Runs are read from each `.jsonl` listed in `$ATRIL_HOME/transcripts/<session>` and each `.jsonl` in its `subagents/` folder; any other tool, a non-test command (`rg vitest x.test.ts`, `git commit -m "vitest x.test.ts"`), a background start, a result with no matching call, and a saved-output path outside that folder, that is a link, or that passes through a linked folder count nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts a test run is a bash test command and its result
- **W1122** A run shall name a new file `F` when a token of its command or its text (ANSI `ESC[…m` codes removed), a maximal run of `[A-Za-z0-9_@.+/-]`, equals `F`, ends with `/F`, or is such that `F` ends with `/<token>`. A run shall be red for `F` when it failed and a line of its text names `F` and, with that line's tokens that are test file names removed, holds the word `FAIL`, `FAILED` or `failed` or the sign `✗`, `×` or `✕`; green for `F` when it did not fail and its command or text names `F`; a failed run that names `F` only on lines with none of those words is neither. Ceiling: one test holds a case per clause, with vitest, jest and pytest output and a file named `failed-login.test.ts`.
  Proof: src/main/flow/redgreen.test.ts a run is red or green for the files it names
- **W1123** For each new file, main shall order the runs that are red or green for it by their result line's `timestamp` (a line without one takes the last timestamp read before it in the same file, across asks; equal times keep the order read) and answer `red-green` when the last is green and an earlier one is red, `green` when every one is green, `red` when the last is red, and `null` when there is none. Ceiling: one test holds a case per verdict, one with runs from a subagent's transcript between the main transcript's.
  Proof: src/main/flow/redgreen.test.ts the verdict is the order of red and green
- **W1124** `flow.tests(workspaceId)` (`atril:flow:tests`, handled by `redgreen.ts`'s `tests(id, run)`) shall answer `{ files: [{ path, seen }] }` for a work in the flow (`flowWorkspace`, base by W303's `workBase`), `null` for an unknown id or a review, and `{ error, detail }` when a git listing exits non-zero, with `error` «No he podido leer las pruebas nuevas de este trabajo.» and `detail` git's stderr; a missing or unreadable transcript, or none listed, gives every file `seen: null`. On a second ask main shall read only the bytes appended to each transcript since the first: bytes before that point overwritten in place (same size) do not change the answer, while appended runs do; a transcript that shrank makes main forget every run of that session and read all its files again from the start. Main shall write nothing under `$ATRIL_HOME`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts the answer reads only what was appended
- **W1125** While the stage is Construir, Terminado or Aterrizado, with or without a checklist, when `flow.tests` answers at least one file, the Libretto panel shall show after the boxes a section named «Pruebas nuevas» with one row per file in the answer's order: its last path segment, the whole path as `title`, and before it a dot `.rg.both` named «Vista en rojo y luego en verde» for `red-green`, `.rg.green` «Solo vista en verde» for `green`, `.rg.red` «Vista en rojo, aún no en verde» for `red`, and no dot with the row named «{file}: aún no se ha ejecutado» for `null`; `.rg.both` is half `--bad` and half `--ok`, `.rg.green` `--ok`, `.rg.red` `--bad`, and `--ok` is defined in `:root`, `[data-theme='dark']` and both Grafito blocks. With no files, a `null` answer, or in an earlier stage, there is no section. The window shall ask again on each boxes answer (F38's 3-s `tick`) and never while an ask is pending. Ceiling: one test holds a case per clause; the colours are read from `styles.css`.
  Proof: src/renderer/flow/newtests.test.ts new tests show a dot per verdict
  Proof: src/renderer/flow/newtests.test.ts there is no section without files, outside the flow or before construir
- **W1126** An `{ error, detail }` answer, or an ask that rejects (then with «No he podido leer las pruebas nuevas de este trabajo.» and the rejection's text as `detail`), shall show in that section's place a `Problem` with main's text, «Sus puntos rojo y verde no se ven hasta que se lean.», «Volver a intentar», which asks main again at once even while a poll's ask is pending (only the newest ask's answer shows), and `detail` under «Ver detalle»; the next answer replaces it: with files, by the list; with no files or `null`, by nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/newtests.test.ts a failed listing shows a problem that retries
  Proof: src/renderer/flow/newtests.test.ts an error then a null answer leaves nothing, and a rejected ask is a problem
  Proof: src/renderer/flow/newtests.test.ts volver a intentar asks at once even while a poll ask is pending

## Approach

### Summary

`src/main/flow/redgreen.ts` exports `isTestFile(path)`, `isTestRun(command)`, `newTestFiles(path, base, run)` (the two git listings through `quietly`, key `tests:<base>`), and `createRedGreen()` returning `seen(session, files)` (the incremental transcript reader and the verdicts) and `tests(id, run)`, the IPC's answer; `redGreen` is main's one instance. `index.ts` registers `atril:flow:tests`. The window gets `NewTests({ workspaceId, tick })` in `LibrettoFlow` after `Boxes` while the stage is Construir or later.

### The approach

- **Resolution.** `tests(id, run)` in `redgreen.ts` calls `flowWorkspace` and `workBase` itself, so its test reaches the `null` cases; `index.ts` only registers the handler.
- **Listing.** Two `run('git', …)` calls; a non-zero exit throws inside `quietly`'s compute (nothing cached) and becomes `{ error, detail }` outside it.
- **Reading.** Per session `{ files: Map<file, { offset, at, pending: Map<id, command> }>, runs: Run[] }` (`at`: the last timestamp read in that file, kept across asks); `readNew` as cost's (complete lines after the offset, `null` when the file shrank). Only lines containing `"tool_use"` or `"tool_result"` are parsed. `Run = { at, failed, names: string[], red: string[] }`: the test-file tokens of command and text, and those on failure lines.
- **Verdict.** For each new file, filter runs red/green for it, stable-sort by `at`, fold.
- **Window.** `useEffect` on `[workspaceId, tick]` with a `busy` ref the poll respects and a `latest` counter so only the newest ask's answer shows; a rejection becomes the same `Problem`; `onFix` asks at once, past `busy`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Hook `PostToolUse` / PR #47's `PostToolUseFailure` | `origin/main` has no failure event; neither carries output that names the file without writing it to disk (A1). |
| The activity log's `✗ … falló` | 60 chars of the command, no output, and it never fires on `origin/main`. |
| Per test case (`it` titles) | Runner-specific parsing of titles and nesting; the file is what the branch adds and what all runners print. |
| Re-read whole transcripts on each ask | Transcripts reach hundreds of MiB; cost already reads incrementally. |
| Treat a passing file line inside a failed run as green | Needs a pass marker per runner (`✓`, `PASS`, `.`); a run that passed whole is the plain evidence. |

### Risks

| Risk | What catches it |
|---|---|
| A whole-suite run's output saved aside, only a preview inline | W1121's saved-output case. |
| `rg x.test.ts` counted as a run | W1121's non-test command case. |
| Huge transcripts re-read every 3 s | W1124's appended-only case. |
| A saved-output path pointing elsewhere | W1121's outside-folder and link cases. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert: nothing is stored.

### Complexity deliberately kept

- The saved-output read: without it the gate's whole-suite run, the usual green, is mostly invisible.
- The subagents' transcripts: Libretto's builders often run there.

## Checklist

- [x] main: `redgreen.ts` (W1120–W1124) and `atril:flow:tests`, each test red first (5 red on a stub; mutations of the name strip, background skip, lstat, ANSI strip, shrink reset, timestamp carry and quote strip each turned one red)
- [x] window: `NewTests`, panel place, dots, `--ok`, Problem, Spanish (W1125, W1126), each test red first (3 red before the component; dropping the busy guard or the empty-list return turned them red)
- [x] the real app: main really reads a seeded temp `ATRIL_HOME` (a workspace record on a scratch git repo with a base commit and four new test files, `transcripts/<session>` listing a fixture transcript with red, green and red-then-green runs, a tmux session on its own socket running a fake `claude`), driven over CDP with `attachVerified`; photo of the panel with one row per dot and one without — seen: discount.test.ts green, shipping.spec.ts no dot, total.test.ts half red/half green, test_vat.py red; photo `red-green-seen.png` in the session scratchpad, cropped above the quota bar
- [x] landing: `CLAUDE.md` «Last landed» and «Untested with real data» (the transcript shapes), lessons
