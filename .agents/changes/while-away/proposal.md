# while-away

Tracker: none (idea «Mientras no estabas», ★ in `bocetos/ideas.html` §11, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the idea:

> Mientras no estabas ★ Al volver a un trabajo tras un rato, una tarjeta resume lo que pasó desde que lo dejaste: casillas cerradas, commits, preguntas. Leído de la actividad; cero cuota.

Brief: when you come back to a work you have not had selected for a while (≥ 10 min), a dismissable card on top of the work screen summarises what happened since: boxes closed (names), commits (count and subjects, from git log in the work's folder), questions asked and answered, and the work's current state. Read only what Atril already records (activity lines, the change's checklist, git). Nothing happened: no card. «Entendido» or selecting another work dismisses it. Criterion ids from W890.

## Reading

A **new feature** on the Trabajo screen. Today Atril records, per work: activity lines in `<ATRIL_HOME>/activity/<session>.jsonl` (`at` in epoch seconds; `asks` for a question or permission, others for what the agent did, `prompt` for what the person sent), the current change's boxes with the short id of the commit that closed each one (`panelBoxes`, F36), and the work's commits over `workBase(ws)..HEAD`. Nothing records when the person last had a work selected: `selected` lives only in `App.tsx`'s state.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: a new card, a new stored file and a new IPC; each behaviour gets a criterion with a red proof (assumed).
- Q: where does «last seen» live? → A: in main, `<ATRIL_HOME>/seen.json` as `{ "<workspace id>": <epoch ms> }` (assumed). Main is where state files live; the window has no storage today, and a temp `ATRIL_HOME` keeps tests and photo runs apart from the person's.
- Q: what counts as «having it selected»? → A: the window tells main each change of the selected work (`away.visit(id | null)`). Main stamps the time on the work it leaves and on the work it arrives at; on quit (`before-quit`) it stamps the selected one (assumed). Stamping on arrival too bounds what a crash costs: the next summary starts at the arrival, so it may repeat what you saw while it was selected, never miss anything. Switching screens (Tareas, MR…) with the same work selected is not a switch (assumed).
- Q: threshold? → A: 10 minutes since the stamp, one constant `AWAY_MS` (assumed).
- Q: a work never stamped? → A: no card: there is no «since» to compare with (assumed). Visiting the same work again (a window reload) returns no card either.
- Q: which commits? → A: the work's own, `git log <workBase>..HEAD` with committer date at or after the stamp, newest first (assumed). Merged-in base commits are left out by the range.
- Q: which boxes? → A: boxes of the current change (the panel's, F36) that are closed and whose closing commit is one of those commits, in checklist order (assumed). A box ticked only in the working tree, or closed before the stamp, is not listed.
- Q: asked and answered? → A: asked = `asks` lines with `at` at or after the stamp (seconds); answered = those followed by a later line of any other kind (the agent moved on after it). The idle reminder is already dropped by `readLines` (W622) (assumed).
- Q: current state? → A: the window's own `StateLabel` for the work, as the header shows it; it is not «something happened» on its own (assumed).
- Q: «nothing happened»? → A: no box, no commit and no question: main returns `null` and no card shows (assumed).
- Q: how many subjects? → A: the first 5, then «y {n} más»; each subject one line cut with «…» and the full text as `title` (assumed).
- Q: where on screen? → A: between the work's header and its terminal, under the steps; `max-height` with its own scroll so W337's terminal minimum holds (assumed).
- Q: a damaged `seen.json`? → A: read as empty and rewritten on the next stamp; no error shown: it only decides whether a summary shows (assumed). Writes go through a temp file and a rename.
- Q: review sessions? → A: no card: `flowWorkspace` excludes them (W91), and their activity is someone else's MR (assumed).
### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) unit of `since`? → A: epoch milliseconds, as stored; the card passes `since / 1000` to `ago`, which takes seconds (assumed).
- Q: (spec-reviewer) «answered» is the next line or any later line? → A: any later line of another kind (`asks, asks, tool` → 2 answered); `asked` and `answered` are counts (assumed).
- Q: (spec-reviewer) the quit stamp had no proof? → A: `stampNow()` is in W890's first proof, and the proof checks no temp file is left; the `before-quit` wiring in `index.ts` is one line, seen in the real-app run (ceiling).
- Q: (spec-reviewer) W894 joined three promises? → A: split: W894 (Entendido, another work), W896 (a late reply) (assumed).
- Q: (spec-reviewer) W895's `max-height` could be anything? → A: `max-height: 30vh`, `overflow-y: auto`, `flex-shrink: 0` (assumed): the card never takes more than a third of the window, the terminal keeps W337's 180 px from the rest.
- Q: (spec-reviewer) where exactly? → A: a direct child of `main.center`, right after `.whead` and before the enlarged code (`big`) and `.panes`; it also shows while the code is enlarged (assumed).
- Q: (spec-reviewer) plurals? → A: «1 pregunta» / «{n} preguntas», then «ninguna respondida» / «1 respondida» / «{m} respondidas», joined by «, » (assumed).
- Q: (spec-reviewer) `find`? → A: `flowWorkspace(id, run)` in the app; tests pass their own (assumed).
- Q: (spec-reviewer) photos in `bocetos/novedades`? → A: `bocetos/` lives only in the main checkout, which this builder must not touch; the photo goes to the session scratchpad and the novedades entry is left for the main checkout (assumed, as stopped-looks-stopped did).
- Q: (spec-reviewer) how is the real app seeded? → A: a temp `ATRIL_HOME` with a repo, a `workspaces.json` record of it, commits and a closed box dated after a `seen.json` stamp an hour old, and `asks` lines in its activity file (assumed).

- Q: (work-reviewer) overlapping switches race on `seen.json` (a lost stamp, a failed rename)? → A: yes, seen red with three switches at once (ENOENT on the shared temp file); writes now go one at a time through a promise chain in `createAway`, and W890 says each switch keeps the others' stamps (assumed).
- Q: (work-reviewer) the card's place and the «…» cut had no assertion? → A: added to W893's and W895's tests (parent `main.center`, siblings `.whead` and `.panes`; `nowrap`, `hidden`, `ellipsis`).

- Q: a forgotten or closed work? → A: its stamp stays in `seen.json` (a few bytes per work); never read again unless the id returns (assumed). Ceiling, not cleaned.

## Outcomes

- Coming back to a work after 10 minutes or more away from it, a card «Mientras no estabas» sits on top of the work: since when, the boxes closed by name, how many commits and their subjects, how many questions it asked and how many got answered, and how the work is now.
- If nothing happened, there is no card. «Entendido» hides it; selecting another work hides it too.
- Atril remembers when you last had each work selected, across restarts, in `seen.json` under its home folder.

## Scope boundaries

**In:** `src/main/away.ts` (new), `src/main/index.ts` (IPC and `before-quit`), `src/preload/api.ts`, `src/preload/index.ts`, `src/renderer/mockApi.ts`, `src/renderer/App.tsx` (visit on selection, card state), `src/renderer/components/AwayCard.tsx` (new), `src/renderer/components/Workspace.tsx` (slot for the card), `src/renderer/styles.css` (`.away`), `src/preload/i18n-es.ts`; tests `src/main/away.test.ts`, `src/renderer/away.test.ts`; `CLAUDE.md` «Last landed».

**Out:** the flow panel (another change adds a section there), the sidebar row, notifications, «Todos», a summary of several works at once, any Claude call, a setting for the threshold, cleaning stamps of closed works.

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Zero quota: main reads files and runs `git` only.
- W337: the terminal keeps its 180 px minimum; the card scrolls inside itself.
- W91: review sessions have no flow workspace.

## Prior decisions

- 2026-12-09: last seen is stored per work in main, `<ATRIL_HOME>/seen.json`, stamped on leaving, arriving and quitting (assumed).
- 2026-12-09: «away» means ≥ 10 min since the stamp; commits are `workBase..HEAD` since the stamp; boxes are those whose closing commit is among them (assumed).

## Verification criteria

- **W890** When the window reports a new selected work (`away.visit(id | null)`), main shall write the current time (epoch ms) to `<ATRIL_HOME>/seen.json` for the work it leaves and for the work it arrives at, keeping every other entry, also when switches overlap (one write at a time); on `before-quit` (`stampNow()`) it shall write it for the work selected then, and nothing when none is. Each write goes through a temp file and a rename, and leaves no temp file. A missing, unreadable or non-object `seen.json`, or a non-number entry, reads as empty and is replaced whole on the next write. Ceiling: one test holds a case per clause; the `before-quit` line in `index.ts` is seen in the real app.
  Proof: src/main/away.test.ts stamps the work left, the work arrived at and the one selected at quit
  Proof: src/main/away.test.ts switches that overlap keep every stamp
  Proof: src/main/away.test.ts a damaged seen file reads as empty
- **W891** When `visit(id)` arrives at a work whose stamp is at least 10 minutes old, main shall return, from the stamp on: `commits`, the work's commits over `workBase..HEAD` with committer time at or after the stamp, newest first, each with its short id and subject; `boxes`, the texts of the current change's closed boxes (F36) whose closing commit is one of `commits`, in checklist order; `asked`, the number of the work's `asks` activity lines with `at` (seconds) at or after the stamp; `answered`, how many of those have any later activity line of another kind (not only the next one); and `since`, the stamp in epoch ms. It shall run no command but `git`. Ceiling: one test holds a case per field.
  Proof: src/main/away.test.ts a work left for a while is summarised since then
- **W892** `visit` shall return `null` when the work has no stamp, when its stamp is less than 10 minutes old, when it is the work already selected, when it is not a flow workspace (W91), when `id` is `null`, or when the summary has no commit, no box and `asked` is 0.
  Proof: src/main/away.test.ts no summary without a stamp, too soon, the same work or nothing new
- **W893** When a summary arrives for the selected work, the work screen shall show, as a child of `main.center` right after `.whead` and before the enlarged code and `.panes` (also while the code is enlarged), a card titled «Mientras no estabas» with «desde {ago}» (the activity feed's `ago` of `since / 1000`); «{n} casillas cerradas» / «1 casilla cerrada» followed by the box texts; «{n} commits» / «1 commit» followed by up to 5 subjects, then «y {n} más»; «1 pregunta» / «{n} preguntas», then «, » and «ninguna respondida» / «1 respondida» / «{m} respondidas»; each of those rows only when its count is above 0; and «Ahora:» with the work's `StateLabel`. A subject or box text shall be one line cut with «…» and carry its full text as `title`. Ceiling: one test holds a case per row.
  Proof: src/renderer/away.test.ts the card says what happened while you were away
- **W894** The card shall hide when the person presses «Entendido», and when another work is selected. Ceiling: one test holds a case per way.
  Proof: src/renderer/away.test.ts understood or another work hides the card
- **W896** A summary that arrives after its work stopped being the selected one shall not show.
  Proof: src/renderer/away.test.ts a late summary for a work left meanwhile never shows
- **W895** The card (`.away`) shall have `max-height: 30vh`, `overflow-y: auto` and `flex-shrink: 0`, and its rules (`.away…`) shall use only colour tokens, so W337's terminal minimum holds. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, the real window is seen in the photo.
  Proof: src/renderer/away.test.ts the card scrolls inside itself

## Approach

### Summary

Main gets `away.ts`: a small store for `seen.json` and `createAway({ run, now, find })` whose `visit(id)` stamps and, when the work was away long enough, builds the summary from `readLines` (activity), `panelBoxes` + the newest change folder (boxes) and one `git log` (commits). `index.ts` wires `atril:away:visit` and stamps on `before-quit`. The window calls `visit(selected)` in an effect on `selected`, keeps `{ id, summary }`, and `Workspace` renders `AwayCard` when it matches the shown work.

### Technical context

Electron + TypeScript + React 19; vitest with jsdom for the window (`mockApi`, `workspace`), plain node with real git repos for main (`test-helpers`). `panelBoxes(ws, change, run)` returns boxes with `commit` (7-char short id). `readLines(session)` returns activity newest first without W199's synthetic top line.

### The approach

- **Store.** `readSeen()` parses `seen.json`, anything but a plain object of numbers → `{}`; `writeSeen()` temp file + rename; `stampSync()` for `before-quit` with `writeFileSync`/`renameSync`.
- **Visit.** `current` held in the closure; `visit(id)`: `t = now()`; if `id === current` return null; stamp `current` (if any) and `id` (if any) in one write, after reading the old stamp of `id`; `current = id`; then decide W892 and build W891.
- **Commits.** `git -C path log --format=%H%x1f%h%x1f%s --since=@<sec> <base>..HEAD`, base from `workBase`; `--since` is by committer date. Seconds are floored, so a commit in the stamp's own second counts.
- **Boxes.** `panelBoxes(ws, change)` with `change` the newest folder (`changeFolders`, as the panel's `currentChange`); a closed box counts when some commit's full hash starts with its `commit`.
- **Questions.** `readLines(ws.session)` reversed to oldest first; walk once.
- **Find.** `find` is `flowWorkspace(id, run)` in the app (W91); tests pass their own.
- **Window.** `App`: `const [away, setAway] = useState<{ id; summary } | null>`; effect on `selected` clears it, calls `visit`, sets it only if `selected` is still the same (a ref). `Workspace` gets `away` and `onAwayDone`; `AwayCard` renders the rows with `useT`, `ago`, `StateLabel`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `localStorage` in the window | Shared between a temp-`ATRIL_HOME` run and the person's real app; nothing in Atril uses it; lost on a quit without unload. |
| Snapshot the closed boxes on leaving and diff on return | A second record of what git already knows; the closing commit plus its date says it. |
| Compute in the window from `boxes` and `activity.get` | Needs commit dates the window has no API for, and the panel's boxes load after selection. |
| Stamp only on leaving | A crash while selected would repeat everything since you left it before, not only since you arrived. |

### Risks

| Risk | What catches it |
|---|---|
| Clock skew between commit dates and the stamp (rebased or amended commits keep old author dates) | `--since` uses committer date, which a rebase or amend renews; noted, not handled further. |
| A slow `git log` delays the card | It shows when ready; the switch never waits on it (async effect). |
| The card squeezes the terminal | W895's rules; the photo. |
| `CLAUDE.md` crosses 7000 bytes at landing | `harness.test.ts`; «Last landed» keeps two entries. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert; `seen.json` left behind is ignored by older builds.

### Complexity deliberately kept

- `before-quit` stamps synchronously: an async write may not finish before the app exits.

## Checklist

- [x] main: `away.ts` store and `visit` (W890–W892), IPC and `before-quit`, preload API and mock, each test red first
- [x] window: `AwayCard` in the work screen, dismiss and late replies (W893–W896), Spanish, each test red first (W896 seen red only with both guards removed: the render's id check alone already hides it)
- [x] the real app: a temp `ATRIL_HOME` with a repo, its record, commits and a closed box after a `seen.json` stamp an hour old and `asks` lines shows the card; photo under the session scratchpad (`bocetos/` is the main checkout's) — seen: «desde hace 1 h», 2 boxes (the one closed before the stamp left out), 4 commits, «2 preguntas, 1 respondida», «Ahora: parado»; `seen.json` restamped on quit
