# current-box-closes

Tracker: none (idea «Casilla actual y lo que la cierra», `bocetos/ideas.html`)
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, Pau's brief: checklist boxes in a Libretto change document carry a `Closes:` line naming the criterion ids they close (see the write-tasks skill under `resources/libretto/skills/write-tasks`). Atril already tracks the current box (F36) but never reads `Closes:`. Wanted: the current box in the right panel shows «Cierra W640, W641» and, on hover/click of an id, the criterion's EARS text (read from the same proposal's criteria, or from `.agents/specs/<cap>/spec.md` for amended ones). Parse defensively; no `Closes:` → nothing extra. Criterion ids start at W970.

## Reading

A **feature** on the checklist timeline (F36/F38). Today a box is its raw line, `Closes:` segment included, and nothing says what the criteria mean. Expected: the person watching the agent build sees which criteria the current box closes and can read each one without opening the proposal.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: new behaviour in a screen whose boxes F36 already specs; nobody could be sure what «Closes» parses to without writing it down (assumed).
- Q: how is a `Closes:` segment recognised? → A: the last segment of the box line, split on ` · `, that starts with `Closes:` and holds at least one id (so `… · Closes: W1 · waits on box 2` also counts: write-tasks allows either order); its ids are the tokens matching `^[A-Z]{1,3}\d+$` after splitting on commas and whitespace, in order, without repeats; everything else in the segment (prose, «(amended)») is ignored. A segment with no id is not a `Closes:` (the box keeps its text). Removing it takes one adjacent ` · ` with it: the one before it, or the one after when it is the first segment (assumed). If wrong: the id shape widens in one regex.
- Q: does the box text keep the segment? → A: no, when it had ids it is removed from the text main sends for every box (the line «Cierra…» replaces it); the matching key across commits stays the raw line, so F36's «matched by its text» holds for the raw line and its `text` field is the one amended (W977) (assumed).
- Q: which boxes show it? → A: the current box only, the one that already shows branches and code; closed and pending boxes stay one line (assumed).
- Q: where does the criterion's text come from? → A: first the same change's `proposal.md` (`## Verification criteria` or anywhere: a line `- **ID** …` and its indented continuation lines up to the next `- **`, heading or blank line); an id not there, from the first such block in `.agents/specs/*/spec.md` of the work's folder (amended ones live there, W76 in `workspaces`); else no text. Spec files are read in capability-name order. A criterion with a blank line inside is cut there, accepted (assumed).
- Q: what is shown of a block? → A: its text without the `Proof:` line and a leading `(amended)`, whitespace collapsed first, then cut to 400 characters including the final «…» (assumed).
- Q: the shape sent? → A: `FlowBox.closes?: { id: string; text?: string }[]` (assumed).
- Q: second press on another id? → A: the note switches to that id; the same id hides it; ids are separated by «, » after a `Closes` label (assumed).
- Q: capability and ids? → A: the criteria land on flow-status with W ids (the repo's ids are global); `src/preload/**`, `i18n-es.ts` and `styles.css` are plumbing for the same feature, no other capability's behaviour changes (assumed).
- Q: hover or click? → A: both: the id is a button whose `title` is the text (hover) and whose press shows it as a note under the line, a second press hides it (assumed; keyboard and touch have no hover).
- Q: refresh? → A: the criteria are read with the plan, so they follow the plan cache's key (HEAD, checklist file mtime and size). An edit to a spec file, or to `proposal.md` while the checklist source is `tasks.md`, shows on the next commit or checklist change (assumed, accepted).
- Q: (phase 5 fork) which approach? → A: (A) a pure `closes.ts` in `src/main/flow/` parsing the line and the criteria, called by `boxes.ts` for the current box only, shipped as `FlowBox.closes`. Rejected below.
  - Rejected (B) the renderer reads the proposal itself: it has no file access, and a second parse would drift from `checklist.ts`'s rules.
  - Rejected (C) read the spec files for every box on every poll: the current box is the only one shown, and the plan cache already bounds the work.

## Outcomes

- The current box in the right panel reads «Cierra W640, W641» under its text; the ids are buttons.
- Hovering an id shows its criterion's EARS text; pressing it shows the text under the line, pressing again hides it.
- A box without `Closes:`, with prose after it, or whose ids no document defines shows nothing broken: no line, or ids without text.
- No `Closes:` segment shows twice: the box's own text no longer carries it.

## Scope boundaries

**In:** `src/main/flow/closes.ts` (new), `src/main/flow/boxes.ts`, `src/preload/api.ts` (`FlowBox`), `src/renderer/flow/Boxes.tsx`, `src/renderer/styles.css` (new rules use colour tokens only), `src/preload/i18n-es.ts`.

**Out:** `Closes:` on closed or pending boxes; marking which criteria a commit proved; editing criteria from the panel; reading `Closes:` for the Libretto screen's `firstOpen`; criteria outside the work's own folder; a live refresh of uncommitted spec edits.

## Constraints

- Files are read in main only; the window gets plain data (`FlowBox`).
- Parsing never throws: a malformed line, a missing file or an unreadable `.agents/specs` gives no `closes` or ids without text.
- Texts through `t()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours as tokens; no markdown renderer: the criterion text is shown as React text.
- Box identity across commits (`keys` in `boxes.ts`) stays the raw line, so existing ranges do not move.
- Tests on their own tmux socket where tmux is used and a temp `ATRIL_HOME`; this change needs neither.

## Prior decisions

- 2026-12-09, Pau's brief: ids from W970; read from the proposal, or the specs for amended criteria; no `Closes:` → nothing extra.
- 2026-12-09: current box only; segment removed from the text; both hover and click (all assumed, Decision log).

## Task breakdown

- Tests first, red: the parser, the criteria lookup (proposal, spec, none), the plan cache, the box in the panel.
- `closes.ts`; `boxes.ts` calls it for the current box.
- The line and the note in `Boxes.tsx`; Spanish; CSS with tokens.
- Real-app photo.

## Verification criteria

- **W970** When the last segment of a checklist box's line, split on ` · `, starts with `Closes:` and holds at least one criterion id (a token matching `^[A-Z]{1,3}\d+$` after splitting on commas and whitespace), main shall send the box's `closes` as `{ id, text? }[]` in that order without repeats when it is the current box. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/closes.test.ts the Closes segment gives its ids
- **W971** If a box line has no `Closes:` segment, or its segment holds no id (empty, prose only), main shall send the text unchanged, and a box that is closed or pending shall carry no `closes`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/closes.test.ts a line without usable ids stays as it was
- **W977** When a box line's `Closes:` segment held at least one id, main shall send that box's text, whichever its state, without the segment and without one adjacent ` · ` (the one before it, or after it when it is the first segment).
  Proof: src/main/flow/closes.test.ts the Closes segment leaves the text
- **W972** When the current box has ids, main shall give each one the text of its criterion block in the same change's `proposal.md`: from its `- **ID**` line to the next `- **` line, heading or blank line, without the `Proof:` line and a leading `(amended)`, whitespace collapsed and cut to 400 characters including the final «…».
  Proof: src/main/flow/boxes.test.ts the current box's ids carry their criteria from the proposal
- **W973** When an id of the current box is not defined in the change's `proposal.md`, main shall take the first `- **ID**` block of the work's `.agents/specs/*/spec.md` files in capability-name order, and when no file defines it, shall send the id with no text; a missing or unreadable `.agents/specs` is the same as no definition.
  Proof: src/main/flow/boxes.test.ts an id outside the proposal is read from the specs or left without text
- **W974** When the checklist document changes (its modification date or size), the next read of the boxes shall carry the new ids and criterion texts, and while it did not change, the criteria are not read again, observed as an uncommitted edit of a spec file's criterion not showing. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/boxes.test.ts criteria follow the checklist's key
- **W975** While the current box has ids, the right panel shall show under its text «Cierra {ids}» (English «Closes {ids}»), each id a button whose `title` is its criterion's text; the ids are separated by «, »; pressing a button shall show that text under the line (replacing another id's note), pressing it again hide it; an id with no text shall be plain text and no button.
  Proof: src/renderer/flow/boxes.test.ts the current box says what it closes
- **W976** While the current box has no `closes`, and for every closed and pending box, the panel shall draw no «Cierra» line and no note.
  Proof: src/renderer/flow/boxes.test.ts a box without Closes draws nothing extra

## Approach

### Summary

`src/main/flow/closes.ts` holds two pure functions: `splitCloses(line)` (ids and the text without the segment) and `criterionText(doc, id)` (a block of a markdown document). `plan()` in `boxes.ts` already holds the checklist document; for the current box it asks `criterionText` of that document and, for ids still unresolved, of the work's spec files, and stores the result in the cached `Plan`, so it follows the plan cache's key. `computeRanges` builds each `FlowBox` with the stripped text and, for the current box, `closes`. `Boxes.tsx` draws the line and the note. Real-app photo: a temp git repo with a proposal whose current box has `Closes:` ids, a seeded `ATRIL_HOME` work record pointing at it, driven as in earlier changes (`ATRIL_SNAPSHOT`).

### Technical context

Electron + TypeScript + React 19, vitest. `src/main/flow/boxes.test.ts` builds real git repos in a temp folder and calls `boxRanges`; `src/renderer/flow/boxes.test.ts` renders `Boxes` through the app with a stubbed `window.atril`. `checklist.ts` gives `listBoxes`; `plan()` has `source.text`.

### The approach

- **Parse.** `splitCloses(text)` splits on ` · `, finds the last segment starting `Closes:` (case-sensitive, as write-tasks writes it), takes ids by regex, and returns `{ text, ids }`; no ids → the input text, `ids: []`.
- **Lookup.** `criterionText(doc, id)` scans lines: a line matching `^\s*[-*]\s+\*\*ID\*\*` starts the block, which runs over following lines until a line matching `^\s*[-*]\s+\*\*`, `^#` or blank; drops lines starting `Proof:`; strips a leading `(amended…)`; collapses whitespace; cuts at 400.
- **Plan.** In `plan()`, once the current item is known: its `closes` ids are resolved against `source.text` when the source is `proposal.md`, else against `proposal.md` read beside it; unresolved ones against `.agents/specs/*/spec.md` (read only then). Failures are swallowed to «no text».
- **Panel.** `Boxes.tsx` draws, inside the current `li`, a `<p className="fx-cl">` with `t('Closes')` and the ids as `button.lnk` with `title`; the open id's text in a `<p className="fx-cn">`; state is the open id, reset by the box.
- **Texts and style.** `Closes` → «Cierra»; `.fx-cl`, `.fx-cn` with tokens.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| (B) the window reads the proposal | No file access in the window; a second parser drifting from `checklist.ts`. |
| (C) read specs for every box every poll | Only the current box shows it; the plan cache already bounds the cost. |
| Keep the `Closes:` segment in the box text | It would show twice. |
| Hover only | Not reachable by keyboard or touch. |

### Risks

| Risk | What catches it |
|---|---|
| A prose `Closes:` is mistaken for ids | W971's test with a prose segment. |
| A criterion text swallows the next criterion | W972's test with two adjacent criteria. |
| Spec files are huge and read every poll | W974's test spies the reads: none while the key holds. |
| An uncommitted spec edit shows stale | Accepted, in Decision log. |

### Validation and rollback

New tests: `closes.test.ts` (W970, W971, W977), `boxes.test.ts` main (W972–W974), `boxes.test.ts` renderer (W975, W976); each written first and watched red. Rollback: drop `closes.ts` and the panel line; `FlowBox.closes` is optional.

### Complexity deliberately kept

- Pure functions in their own file, not inside `checklist.ts`: that file is the box rule of Libretto's find-work; criteria are Atril's own reading.
- The raw line stays the box identity: no change to the ranges.

## Checklist

- [x] main reads `Closes:` and its criteria: `closes.ts`, the current box's `closes` in `FlowBox` with the proposal's text, the specs' as fallback and none as last resort, kept in the plan cache; the segment leaves every box's text · Closes: W970, W971, W972, W973, W974, W977
- [x] the current box says «Cierra …» with hoverable, pressable ids and shows nothing extra without them; Spanish, tokens in CSS · waits on box 1 · Closes: W975, W976
- [x] the real app shows it on a seeded work, photographed (evidence of W975, closes no criterion of its own) · waits on box 2
