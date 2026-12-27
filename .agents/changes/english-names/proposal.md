Targets: notices
Durable decisions: the three in Prior decisions below

# english-names

## The request

> Los ficheros no deberían tener nombre español como avisos.ts todo el código es en inglés

## Decision log

### Session 2026-12-26
- Q: only the files, or every name in the code? → A: every name a programmer reads: files, folders, types, functions, channels, ids. What the person reads stays in both languages through `t()`. (assumed) If wrong: the types and ids go back, the files stay.
- Q: what of the names already kept on the person's disk? → A: read as before and written in English from then on; no migration step. (assumed) If wrong: a one-off rewrite at launch.
- Q: where do the words the hook writes fall («Claude dice: », «Te pregunta: »)? → A: they are sentences, already translated on screen; not names, and not touched. (assumed)
- Q: an older Atril that opens a home with `graphite`? → A: it shows its original palette, and keeps that if a setting is changed there; choosing a palette again is one press. (assumed)
- Q: do the tests' names and the words a double says get translated? → A: no: they are prose, and `Proof:` lines cite them. (assumed)

A cold reader found, before any code: a stage missing from the list (`sin-libretto`), V4 left contradicting W1654, no list for the guard, and which box renames what. All settled here.

## Outcomes

- No file, folder, name, channel or id of the code has a Spanish word.
- Who already uses Atril loses nothing: their palette, notices and history are all there after updating.

## Scope boundaries

In: `src/`, `resources/`, `scripts/`; the files of the tests, and in their bodies what has to follow the code; `.agents/specs/avisos` (→ `notices`); the user map; and in the other specs the names they cite (`flow-status` F50 and F59, the palette in `workspaces`), whose promises stay as they are.
Out: tests' titles, the Spanish catalog, the examples inside tests, and the sentences the hook writes in its state files and Atril matches.

## Constraints

- What people have on disk: the palette `grafito` in `ui.json`, the file `avisos.json`, and in `history.jsonl` the stages (`sin-libretto` too) and the steps `construir` and `cierre`.
- An older Atril opened after the new one must open, and lose no notice nor history.

## Prior decisions

- A name kept on disk is read in its old and its new form, and written in the new one.
- `avisos.json` is read only while `notices.json` does not exist or cannot be opened, and is never deleted: an older Atril still finds its own.
- The guard takes its words from the catalog, which grows with the app; a list by hand would be as short as the day it was written.

## Task breakdown

- The names kept on disk, renamed and read in both forms.
- Every other name, and the guard.

## Verification criteria

- **V4** (amended) Atril shall keep the notices and the baseline in `$ATRIL_HOME/notices.json` across restarts, bounded as V19 says: past 300, the oldest read go first, then the oldest unread.
  Proof: src/main/notices.test.ts notices survive a restart and stay bounded
- **W1653** When Atril reads a palette `grafito`, a history entry whose stage is `sin-libretto`, `entrada`, `construir`, `terminado` or `aterrizado`, or one whose steps have `construir` or `cierre`, it shall read them as `graphite`; `no-libretto`, `intake`, `build`, `done` or `landed`; `build` or `wrapup`, and what it adds from then on shall carry only the English ones; the history lines that were there shall stay as they are.
  Ceiling: one test holds a case per name.
  Proof: src/main/renamed.test.ts names kept in spanish are read in english
- **W1654** While `notices.json` does not exist or cannot be opened, Atril shall read the notices of `avisos.json`; it shall write only `notices.json`, and leave the old file as it was.
  Ceiling: one test holds both files.
  Proof: src/main/renamed.test.ts the notices of before are still there
- **W1655** The code of `src/`, `resources/` and `scripts/`, tests aside, shall have no name with a Spanish word in it. A name is a file's, a folder's, any identifier, and any quoted text of only letters, digits, `.`, `:`, `_` and `-`; its words are what is left after cutting it at those signs and at each capital. A Spanish word is one of four letters or more that a Spanish text of the catalog has and no English one does, whatever its accents. The guard shall name what it lets by, one by one with its reason: words that are English too, and what reads the names of before.
  Proof: src/main/rules.test.ts names are in english

## Approach

### Summary

First the reading of the old names, each with its test over a file as today's Atril writes it. Then the rename in one go, by script over whole words, with typecheck, lint and all the tests as its net; then the guard.

### Technical context

`src/main/notices.ts`, `src/renderer/avisos/`, `src/renderer/settings/{Ajustes,Diagnostico}.tsx`, `src/renderer/mr/ReviewMenu.tsx`; `StageName`, `HistorySteps`, `PALETTES`; the `atril:avisos:*` channels. About 60 files.

### The approach

One module, `src/main/renamed.ts`, holds the old names and what each is now; `ui.ts`, `history.ts` and `notices.ts` ask it. The styles follow the palette's and the stage icons' ids. Box 1 renames the four kinds of name that are kept (the palette, the stages, the steps, the notices' file) wherever they are used; box 2, all the rest, the spec's folder included, and from there `Targets:` says `notices`. The script works on the pieces of a name, not on whole words, so `createAvisos` is `createNotices`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Rewriting the person's files at launch | One more thing that can fail before the window opens, and an older Atril would then read nothing |
| Files only | The ask says all the code, and a file `notices.ts` full of `createAvisos` is worse than before |

### Risks

| What | What catches it |
|---|---|
| A string id renamed on one side only (a channel, a CSS selector) | the guard, the tests of each screen, and the app driven over a home written by today's version |
| Branches in flight that touch the same files | it goes after the chat's changes and before the board; the script runs again on each of those |

### Validation and rollback

All the gates; the app opened over a home of today's version, with its palette, notices and history on screen. Rollback: one revert; what was written in English meanwhile reads as unknown (palette «original», no stage in those entries), and no notice nor history is lost, only the palette has to be chosen again.

### Complexity deliberately kept

The reading of old names stays: people update late.

## Checklist

- [x] names kept on disk, read in both forms · Closes: V4, W1653, W1654
  Evidence: names.gif; the four proofs green · Mutation: stage.ts 91.7% (33/36), hooks.ts 100.0% (3/3), report.ts 100.0% (0/0), history.ts 100.0% (16/16), notices.ts 89.6% (60/67), notify.ts 95.2% (20/21), renamed.ts 100.0% (31/31), status.ts 100.0% (14/14), stop.ts 100.0% (13/13), ui.ts 100.0% (7/7), themes.ts 100.0% (1/1), App.tsx 97.0% (64/66), AgentsOverview.tsx 100.0% (5/5), Appearance.tsx 100.0% (1/1), History.tsx 100.0% (15/15), Mark.tsx 100.0% (9/9), Rail.tsx 100.0% (7/7), Crashes.tsx 100.0% (18/18), FlowPanel.tsx 100.0% (29/29), Steps.tsx 100.0% (26/26), stages.ts 100.0% (16/16), useFlow.ts 100.0% (0/0), FixCi.tsx 100.0% (8/8), MrPage.tsx 100.0% (2/2), Thread.tsx 100.0% (5/5), Back.tsx 100.0% (2/2), Notices.tsx 100.0% (61/61), items.ts 90.0% (9/10), Repos.tsx 100.0% (4/4), Settings.tsx 100.0% (1/1), Skills.tsx 100.0% (21/21), Tour.tsx 100.0% (5/5); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] every name in English, and a guard · waits on box 1 · Closes: W1655
  Evidence: names.gif; the four proofs green · Mutation: stage.ts 91.7% (33/36), hooks.ts 100.0% (3/3), report.ts 100.0% (0/0), history.ts 100.0% (16/16), notices.ts 89.6% (60/67), notify.ts 95.2% (20/21), renamed.ts 100.0% (31/31), status.ts 100.0% (14/14), stop.ts 100.0% (13/13), ui.ts 100.0% (7/7), themes.ts 100.0% (1/1), App.tsx 97.0% (64/66), AgentsOverview.tsx 100.0% (5/5), Appearance.tsx 100.0% (1/1), History.tsx 100.0% (15/15), Mark.tsx 100.0% (9/9), Rail.tsx 100.0% (7/7), Crashes.tsx 100.0% (18/18), FlowPanel.tsx 100.0% (29/29), Steps.tsx 100.0% (26/26), stages.ts 100.0% (16/16), useFlow.ts 100.0% (0/0), FixCi.tsx 100.0% (8/8), MrPage.tsx 100.0% (2/2), Thread.tsx 100.0% (5/5), Back.tsx 100.0% (2/2), Notices.tsx 100.0% (61/61), items.ts 90.0% (9/10), Repos.tsx 100.0% (4/4), Settings.tsx 100.0% (1/1), Skills.tsx 100.0% (21/21), Tour.tsx 100.0% (5/5); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reviewer re-ran the four proofs (pass) and returned 7 should-fix and 3 nits; all fixed but one.

- The guard did not see 869 lines, accented names nor what is inside a template: rebuilt on TypeScript's parser, with a test of planted names.
- The allowlist and nine criteria of four other specs kept the old names: brought to the new ones.
- `{hace}`, `{rama}` and the class `uno`: now `{ago}`, `{branch}` and `one-work`; a place in a text is checked as a name.
- The photo's palette search had changed from `listado`: put back, it is a search over Spanish titles.
- A `notices.json` that cannot be opened had no case: added.
- Not done: the content of `.py`, `.sh` and `.json` files is not read by the guard, only their names. There are few, and none has a Spanish name.
