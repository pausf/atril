# merged-moves-to-finished

Targets: workspaces
Durable decisions: the ones in Prior decisions below
Tracker: GitHub pausf/atril#20 (label `dogfood`). Type: **bug** — something already built behaves wrong.

## The ask, verbatim

> Fix GitHub issue #20 on pausf/atril (gh issue view 20 -R pausf/atril): a merged work keeps the needs-you subtitle and stays under work in progress instead of moving to Finished. Run the full Libretto flow. Use criterion ids W560 and up. Prove it in the real app with a temp ATRIL_HOME. Open a PR against main with "Fixes #20"; never merge it, never push anywhere but pausf/atril.

## The report, in the reporter's words (issue #20, «Merged works stay under 'in progress' and still say 'Claude needs you'»)

- Observed: "After #5 a merged work reads **Merged** in its row state, but: the row keeps the subtitle "Claude needs you" under "Merged", which contradicts it; it stays in the **work in progress** list instead of moving to **Finished** (the Finished group exists and holds others), so with three merged works the live ones are pushed below the fold. Seen with three works whose PRs were merged on GitHub; their agents were idle at the prompt."
- Expected: "a merged work drops the needs-you subtitle and moves to Finished (its agent can still be opened from there); "Remove" stays available."

## The reading

A bug in the window, in `src/renderer/components/`. Read against `origin/main` (27 nov lesson: an issue can predate a landing), two halves, both still true:

- **The subtitle.** «Claude needs you» is not the state label (that already reads «Merged», W309/W313/W336): it is the row's latest-activity line, `.ws-act` in `WorkspaceList.tsx`, fed by `useLatestActivity()` from the hook's last Notification text («Claude te necesita»). W309 promised «Merged» and no agent card; it never promised the line away, and its proof (`radar.test.ts` «a merged work reads Merged with no agent card») seeds no activity, so `not.toContain('te necesita')` passes whatever the code does. That is the hole in the contract.
- **The list.** `Sidebar.tsx` hands every record to the one «Work in progress» list; «Finished» (`History.tsx`, W96) only holds lines of works already removed, so a merged work has nowhere to go.

Main is not involved: `merged` is already on the record (W306/W307) and `agentState` already answers `done` (W332).

## Decision log

### Session 2026-12-08
- Q: Interview? → A: zero questions; the issue and the code settle the shape, the rest is assumed below (the repo's autonomy rule: don't ask, take the recommended option and mark it).
- Q: What is «Finished» for a merged work: the existing «Terminados» section, or a new group? → A: the existing section (W96): the issue names it, and one «Finished» is what the person already knows (assumed). If wrong: a second group beside it, same rows.
- Q: Does moving to Finished mean closing the work (agent stopped, history line)? → A: no: it stays a live record whose row only changes section, because the issue says its agent «can still be opened from there»; «Remove» still closes it into a history line (W95, W136) (assumed). If wrong: main would remove merged works by itself, which stops agents nobody asked to stop.
- Q: Is the section unfolded when it holds a merged work? → A: no: it keeps W96's «folded by default», and a person's own fold choice is kept; the count tells how many are in it (assumed). If wrong: one condition on `defaultFolded`.
- Q: What does a merged row drop, exactly? → A: the activity line (`.ws-act`) and nothing else: branch, repo line, «Merged», radar lines and subagent count stay as W309 left them (assumed). If wrong: hide more in the same `merged` condition.
- Q: ⌘1–⌘9 pick `workspaces[index]`, which would no longer match the visible order once merged works leave the list. → A: they pick the n-th work that is not merged, so the shortcut matches «Work in progress» (assumed). If wrong: a merged work reachable by shortcut again means indexing all records and sorting merged last.
- Q: (phase 5 fork) How do the merged rows get into «Terminados»? → A: `Sidebar` splits the records by `merged`; the live ones go to the existing «Work in progress» `WorkspaceList`, the merged ones to a second `WorkspaceList` passed as `children` of `History`, which learns to show itself and count for them (assumed, recommended: the rows, their hooks, W136's confirmation and «Remove» are reused as they are, about 25 lines). Rejected: (B) one `WorkspaceList` rendering both groups and owning the fold: moves `History`'s fold and its tests into the list for no behaviour gained; (C) main closing merged works into history lines: stops agents the issue says stay openable. If wrong: B, same criteria.
- Q: (review-spec) Where do the merged rows sit against W173's «Where most time goes» line? → A: first in the fold, then that line, then the history lines; W173 is amended to say the line leads the history lines, not the whole fold (assumed). If wrong: the line first, one reorder in `History.tsx`.
- Q: (review-spec) W136's sentence «…the work moves to Finished» on a merged row, which is already in Finished? → A: left as it is (assumed): the work does become a history line; a merged-specific sentence would be a new text key for no behaviour. If wrong: one `t()` key and its Spanish entry, chosen by `w.merged`.
- Q: (review-spec) A work that merges while its «Close» confirmation is open in «Work in progress»? → A: the row moves to the other list and the confirmation goes with it; the person presses «Remove» again (assumed, accepted: it stops nothing and loses nothing).
- Q: (review-spec) ⌘K? → A: the palette keeps listing every work, merged included; only ⌘1–⌘9 change (assumed). If wrong: the palette filter joins W562.
- Q: (review-spec) Stop before code: carry on? → A: the findings are acted on below and the stop is answered by the repo's autonomy rule («don't ask, take the recommended option»), not by a person (assumed). Acted on: W560's «count» named as the title's count; W561 split into W561 (what the row shows) and W563 (select and remove); empty-list clause added as W564; «ahead of the history lines» owned by W96 only; the 20-line cap named as history lines only; W309 now «whatever its text» and «in either section»; W173 amended; W562 says which order to seed. Noted, no change: Box 4 does not name W562 or W96 on purpose; Governs: untouched.
- Q: Does the «Work in progress» empty text show when every work is merged? → A: yes, it is the list's own empty state (W97's «Primeros pasos» keeps reading all records, so it does not appear) (assumed).

## Outcomes

- A work whose record is `merged` is not in «Trabajo en marcha», does not count there, and is in «Terminados» as a row: selecting it opens it like any other, «Quitar» closes it as before.
- Its row says «Fusionada» and no activity line, so it no longer says «Claude te necesita».
- With three merged works the live ones sit at the top again.

## Scope boundaries

In: `src/renderer/components/Sidebar.tsx`, `WorkspaceList.tsx`, `History.tsx`, the one shortcut line in `src/renderer/App.tsx`, their tests, the workspaces spec at landing, `CLAUDE.md` «Last landed».

Out, named:
- No change in main, in `merged` detection (W306/W307) or in the state (W313/W332).
- No auto-removal of a merged work, no auto-unfold of «Terminados».
- The «All agents» cards (`AgentsOverview`), the focus bar and «Up next» keep their own rules (W333, W336); a merged card there is not touched.
- The ⌘K palette keeps listing every work.
- No new texts: every string already exists in `t()` and `i18n-es.ts`.

Never scoped out: «Quitar» stays reachable on a merged row (the issue says so); the row stays a real button reachable by keyboard.

## Constraints

- Texts through `t()`; colours as tokens (no new ones needed). Tests in jsdom with `mockApi`; criterion ids W560+.
- `Governs:` of workspaces already covers `src/renderer/**` (minus `settings`, `inbox`, `flow`, `mr`, `avisos`, `skills`, `crash`); `Sidebar`, `WorkspaceList`, `History` and `App.tsx` are inside it.

## Prior decisions

- W309, W313, W332, W336 stand; W309 is amended only to add the activity line.
- W96 stands, amended to hold merged works.
- All `(assumed)` answers in the decision log above, each with what changes if it is wrong.
- Root cause (8 dec 2026): the subtitle is the latest-activity line, not the state label; the list is `Sidebar` handing all records to one list. W309's proof seeded no activity, so it could never fail on the subtitle.

## Task breakdown

- A merged row shows no activity line (W309 amended).
- Merged works leave «Work in progress» and its count.
- «Terminados» shows them as rows, appears without history lines, counts them.
- ⌘1–⌘9 skip merged works.
- Drive the real app with a temp `ATRIL_HOME`.

## Verification criteria

- **W560** While a work's record is `merged`, «Trabajo en marcha» shall hold no row for it and the count in its section title shall be the number of works that are not merged, folded or not.
  Proof: src/renderer/sidebar.test.ts a merged work leaves Work in progress and its count
- **W561** While a work's record is `merged`, the «Terminados» section (W96) shall show it as a row with its branch, its repo line, its state label and its «Quitar».
  Proof: src/renderer/sidebar.test.ts a merged work is a row in Finished
- **W563** When the person clicks a merged work's row in «Terminados», the window shall select that work; when they press its «Quitar», the work shall be closed as W136 says, and its row shall leave the section while a history line (W95) takes its place.
  Proof: src/renderer/sidebar.test.ts a merged work in Finished opens and is removed
- **W564** While every work's record is `merged`, «Trabajo en marcha» shall show its empty text and the window shall not show «Primeros pasos» (W97).
  Proof: src/renderer/sidebar.test.ts with every work merged Work in progress is empty and no first steps show
- **W96** (amended) While history has lines or a work is `merged`, Trabajo shall show a «Terminados» section, folded by default (W28), its count the number of history lines plus the number of merged works, with the rows of all the merged works first (the 20-line cap is the history's only) and then the 20 newest history lines, each line with its branch, repo, stage, «duró» as «< 1 min» / «{m} min» / «{h} h {m} min» / «{d} d {h} h» when `createdAt` is known, no text with «$», «≈» or «tokens», and «hoy» or «hace {n} d» by calendar day; it shall update when main pushes a new line. One test holds a case per clause.
  Proof: src/renderer/history.test.ts finished works show in their own section
- **W309** (amended) While a work's record is `merged`, its row shall show «Merged» in place of its agent state, no agent card even while its agent waits for the person, and no latest-activity line, whatever the hook's last text, in whichever section the row sits; «Remove» behaves as before (W136).
  Proof: src/renderer/radar.test.ts a merged work reads Merged with no agent card
- **W173** (amended) Terminados shall show, under each history line with steps, its steps in order as «Spec {d} · Plan {d} · Construir {d} · Cierre {d}» (only those it has), with {d} as «<1 min», «{n} min», «{n} h» or «{n} d»; and, above the history lines (after any merged works' rows), when at least three of the 20 newest history lines have steps, «Donde más tiempo se va: {step} (mediana {d})» for the step with the highest median over the lines that have it (an even count takes the mean of the two middle values; a tie goes to the earlier step).
  Proof: src/renderer/history.test.ts each finished work shows its steps and the slowest one leads
- **W562** When the person presses ⌘1 to ⌘9, the window shall select the n-th work that is not merged, in the order of «Trabajo en marcha».
  Proof: src/renderer/focus.test.ts a digit shortcut skips merged works (seeded with a merged work first, so ⌘1 must reach the second record)

## Approach

### Summary

`Sidebar` splits the records by `merged`. Live works go to «Work in progress» as today; merged works go to a second `WorkspaceList` inside the «Finished» fold, which `History` now shows and counts for them. The row stops printing the latest-activity line when its work is merged. One line in `App.tsx` makes ⌘1–⌘9 skip merged works.

### Technical context

Electron renderer, React 19, TypeScript, vitest + jsdom with `mockApi` (`src/renderer/mockApi.ts`). Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`. Blast radius: 4 source files (`Sidebar.tsx`, `WorkspaceList.tsx`, `History.tsx`, `App.tsx`), 3 test files (`sidebar.test.ts`, `history.test.ts`, `radar.test.ts`, plus `focus.test.ts`), the workspaces spec and `CLAUDE.md` at landing. No new text: `Finished`, `Work in progress`, `Merged` and the row strings exist in `t()` and `i18n-es.ts`.

### The approach

- `WorkspaceList.tsx`: the `.ws-act` span renders only when `!w.merged` (W309).
- `Sidebar.tsx`: `const live = workspaces.filter((w) => !w.merged)`, `const done = workspaces.filter((w) => w.merged)`. «Work in progress» uses `live` for its count and list. `<History finished={done.length}>` receives, when `done.length > 0`, a `WorkspaceList` of `done` (no `problem`, same `selected`, `onSelect`, `onRemove`, `onForget`) as children.
- `History.tsx`: new props `finished = 0` and `children`; it returns `null` only when `entries.length === 0 && finished === 0`; the count is `entries.length + finished`; the children render first inside the fold, then the «Where most time goes» line (W173 amended), then the list. `defaultFolded` stays.
- `App.tsx` `select` action: `workspaces.filter((w) => !w.merged)[a.index]`.
- The two lists never hold the same id, so W136's module-level `pendingClose` opens the confirmation in the one instance that renders that row.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| One `WorkspaceList` rendering both groups and owning the «Finished» fold | Moves `History`'s fold, its empty rule and its tests into the list; no behaviour gained, larger diff. |
| Main closes a merged work into a history line by itself | Stops an agent nobody asked to stop; the issue says the agent stays openable from Finished. |
| Keep merged rows in place and only sort them last | The issue asks for «Finished»; the count and the fold would still say they are in progress. |

### Risks

| Risk | What catches it |
|---|---|
| A second `WorkspaceList` doubles the per-row subscriptions (states, activity, subagents, radar) | Accepted at a handful of rows; ceiling: if merged works pile up, lift those hooks into one context. The 20-line cap does not apply to merged rows (they are live records, few). |
| A merged row hides inside a folded section the person never opens | The count in the title says how many are in it; W96's «folded by default» is kept on purpose (assumed). |
| ⌘N no longer reaches a merged work | W562 states it; the work stays reachable by click in «Finished». |
| `row('PF-1')` in the old W309 test still passes while its work sits in a hidden fold, proving nothing about where it is | W560 and W561 assert the section a row is in, not only that it exists. |

### Validation and rollback

Gates above. New tests: `sidebar.test.ts` (W560, W561, W563, W564), a case added to `history.test.ts` (W96: the section appears with no history lines, its count adds the merged works, merged rows come first), `history.test.ts` W173 case amended to hold a merged work above the slowest line, `focus.test.ts` (W562, with the merged work seeded first), and `radar.test.ts` amended to seed `activity` with «Claude te necesita». **The old W309 test must be seen red first with the activity seeded** (it passes today only because nothing is seeded), and each new test is forced red by reverting its line (W560: `live` back to all records; W562: filter removed). Then drive the real app with a temp `ATRIL_HOME` seeded with three merged records whose state files say `needs-you` and activity says «Claude te necesita». Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The second `WorkspaceList` instance is the simplest reuse, and its doubled subscriptions are the ceiling named under Risks; a context for the shared hooks is the upgrade, not built now.

## Checklist

- [x] a merged row prints no activity line: `radar.test.ts` seeded with «Claude te necesita» seen red, then `.ws-act` skipped when merged · Closes: W309
- [ ] merged works leave «Work in progress» and its count and show as rows in «Terminados», which appears and counts for them without history lines; `sidebar.test.ts` and a `history.test.ts` case seen red first · waits on box 1 · Closes: W560, W561, W563, W564, W96, W173
- [ ] ⌘1–⌘9 pick the n-th work that is not merged; `focus.test.ts` case seen red first · waits on box 2 · Closes: W562
- [ ] driven in the real app with a temp `ATRIL_HOME` seeded with three merged works whose state says needs-you, the result recorded in the PR and the lessons · waits on box 3 · Closes: W309, W560, W561 seen in the real window
