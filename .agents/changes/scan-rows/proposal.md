# scan-rows

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> eres la nueva version de claude asi revisa el proyecto y que mejorarias a nivel de usabilidad , feature etc.. sigue con el proeycto

## Reading

A review of the real app with four seeded works (one asking, one wanting permission, one working, one finished) at 1440×900. The sidebar is where one person follows 3 works at once, and it fails at that:

- the fourth work does not fit: each row is about 155 px tall, a line of it only for «Close work…»;
- a selected row that needs you looks like any other that needs you: `.ws-item.asks .ws-card` overrides the selected border;
- no row says which step its work is on, nor how long it has been waiting for you;
- «Clashes with {branch} in {file}» is always cut before the file.

## Decision log

### Session 2026-12-22
- Q: which improvement first? → A: the sidebar rows: they are the goal (3 works at once) and every work passes through them (assumed; if wrong, the next change is another one, nothing is lost)
- Q: where does the waiting time go? → A: on the step's line, at the right, only while the work needs you; inside the «Asks you something · Reply ›» line it would push «Reply ›» out (assumed)
- Q: when does «Close work…» show? → A: on the selected row, and always on a stopped or merged one, where closing is the usual next action. On hover it would cover «Reply ›» or move the rows under the pointer (assumed; if wrong, one CSS rule)
- Q: what does the clash line drop to fit? → A: the folder of the file and the prefix of the branch: «Clashes in date.ts +2 · holiday-calendar»; the whole names stay in the title (assumed; the first try kept the branch whole and the real window still cut it)
- Q: approach? → A: change the row in place, with the hooks «All agents» already uses (assumed). Rejected: a second, dense list mode with a switch: two layouts to keep, and a setting nobody asked for

## Outcomes

- With four works in flight at 1440×900, the four rows are whole on screen.
- The selected row is told apart at a glance, also when it needs you.
- Each row says its work's step («Build 1/3») and, while it needs you, since when («12 min ago»).
- The clash line names the file and the branch without being cut, for names of ordinary length.

## Scope boundaries

**In:** `WorkspaceList.tsx`, `Sidebar.tsx`, the compact line of `AgentCard.tsx`, their rules in `styles.css`, `since` on `AgentWait`, the Spanish texts, `.agents/user-map.md`.
Also, found while building: `pnpm mutate` skips the Spanish catalog (first half of the queued `mutate-skips-data`) and vitest ignores `bocetos/`, whose nested worktrees ran their own tests in our gate; Testing Library waits 5 s instead of 1, since a busy Mac made whole-App tests fail with nothing wrong.
**Out (named):** sorting rows by urgency (W224 fixes the order on purpose); the cards of «All agents»; the criterion-ids line (W311); the strip «Up next»; a density setting; a limit of works at once.

## Constraints

- The row is one `<button>`; the close action stays outside it, in the same `.ws-card` (W702).
- Colours only as tokens; texts through `t()`.
- jsdom has no layout: rules are read from `styles.css`, and the fit is measured in the real window.

## Prior decisions

- (2026-12-22, scan-rows) «Close work…» shows only on the selected row and on stopped or merged ones; the button is in every row's markup, hidden by CSS on the rest, so the keyboard reaches it by selecting the row first (assumed).
- (2026-12-22, scan-rows) The waiting time is the hook's `at`, which the idle reminder keeps (W195), so it counts from the question and not from the reminder.
- (2026-12-22, scan-rows) The clash line shows only the file's name and the branch without its prefix; two files called `index.ts` read the same, and the title tells them apart. If that confuses, add the parent folder.

## Task breakdown

- The selected row, seen when it needs you, and the close action only where it is used.
- The step and the waiting time on the row.
- The clash line that fits.

## Verification criteria

- **W1422** The selected row's card shall carry a ring (`box-shadow: 0 0 0 1px var(--text)`) that no rule of `.ws-item.asks .ws-card` overrides, over the amber left border of W802.
  Proof: src/renderer/rows.test.ts the selected row keeps its ring while it needs you
- **W1423** `styles.css` shall give `.ws-close` `display: none` inside a `.ws-card` whose `.ws-row` is not pressed, unless that `.ws-card` has the class `over`; a work's `.ws-card` shall carry `over` exactly while the work is stopped (W700) or merged. Ceiling: jsdom loads no stylesheet; the test reads the rule and the class, and the drive reads which buttons are visible.
  Proof: src/renderer/rows.test.ts close shows on the selected row and on works that are over
- **W702** (amended) Each workspace row shall hold in its markup its close action as a `<button>` inside the same bordered `.ws-card` element as the row's button, after it, whose text is «Cerrar trabajo…» while the workspace's `alive` is true and «Cerrar trabajo» while it is false, with the accessible name «Cerrar trabajo {branch}» in both (when it is visible is W1423's); no button named «Quitar» or «Quitar {branch}» shall remain in a workspace row. One test holds a case per clause.
  Proof: src/renderer/closework.test.ts the close action sits inside the card
- **W1424** While a work is not merged and its flow is known and is not `sin-libretto`, its row shall show under the repo line its step's name and, when it has a checklist, «{closed}/{total}», in one `.ws-stage`; otherwise no `.ws-stage`.
  Proof: src/renderer/rows.test.ts a row says its step and how far it is
- **W1425** `waitOf` shall answer `since`, the state file's `at` in seconds, when that is a number, and no `since` otherwise. While a not merged work needs the person, its wait has `since` and not every question of the call is answered, its row shall show in one `.ws-wait` how long ago that was («now», «{n} min ago», «{n} h ago», «{n} d ago»), updated every 30 s.
  Proof: src/main/status-answers.test.ts a wait says since when
  Proof: src/renderer/rows.test.ts a row that needs you says since when
- **W168** (amended) A workspace row whose collisions share files shall show, under its repo line and in the secondary grey, «Clashes in {file} · {branch}» for the first collision with files, with the last «/» segment of its first file and of its branch, or «Clashes in {file} +{n} · {branch}» where n is the total of files across all its collisions minus one, with every «{branch}: {file}», both whole, as the line's title; a row without shared files shows no such line. The window asks the radar every 10 s.
  Proof: src/renderer/radar.test.ts a colliding row says with whom and where
  Proof: src/renderer/radar.test.ts a row without collisions shows nothing new
- **W1427** When the window asks main for a work's step, main shall answer it and send every later change of it, whichever other works are asked for or selected after, until that work is closed or forgotten.
  Proof: src/main/flow/watch.test.ts every asked work keeps telling its step until it is forgotten
- **W1315** (amended) When `pnpm mutate` runs with no files, it shall mutate only non-test `.ts`/`.tsx` files under `src` (not `*.d.ts`, `mockApi.ts`, `test-helpers.ts`, nor the Spanish catalog `i18n-es.ts`) that still exist, and in them only the lines changed since the merge-base of `HEAD` with `origin/main` (else `main`; with `--base <ref>`, that ref), committed or not; untracked files whole; with `--whole`, the changed files whole; with files named, those files whole.
  Proof: scripts/mutate.test.ts only the changed source lines are mutated
- **W1426** `styles.css` shall give `.ws-branch` the whole first line of the row (`grid-column: 1 / -1`) and put its state on the second (`.ws-row > .state`, `grid-row: 2`), and «Work in progress» shall show no introductory sentence (`p.lead`) under its title; W145's damaged-file message stays. Ceiling: that four rows fit at 1440×900 is measured in the real window.
  Proof: src/renderer/rows.test.ts the branch has the first line and the rows start at once

## Approach

### Summary

The row changes in place. The branch takes the first line; the repo and the state share the second; the step (left) and the waiting time (right) share the third; the clash and the ask or activity lines follow. The close button stays in the markup and CSS shows it where it is used.

### Technical context

React 19 and one `styles.css`. `useFlows` (`agents.ts`) and `stagesOf` already feed «All agents»; `ago` already words the age. Vitest with jsdom. Blast radius: 3 components, `status.ts`, `api.ts`, `i18n-es.ts`, `styles.css`, 3 test files.

### The approach

- `status.ts`: `waitOf` adds `since: file.at` when it is a number.
- `AgentCard` with `compact` renders `.ws-wait` before `.ws-ask`; a small `Waited` component holds the 30 s clock, so only that text re-renders.
- `WorkspaceList` calls `useFlows` and renders `.ws-stage`; `.ws-stage` and `.ws-wait` are both placed on `grid-row: 3`, in columns 1 and 2, so either can be missing.
- The ring is a `box-shadow` on the existing `aria-pressed` rule: the amber rule sets borders only, so nothing competes.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A dense mode with a switch | Two layouts and a setting to maintain; the default would still fail |
| «Close work…» on hover | It covers «Reply ›» or shifts the rows under the pointer |
| Raising the selected border's specificity | It would drop the amber left border W802 asks for |

### Risks

| Risk | What catches it |
|---|---|
| `useFlows` asks main for every work from launch, not only in «All agents» | One `flow.get` per work, then pushes. Main closed every other watcher on each ask, so rows froze (found by the work review; «All agents» had it already): W1427 |
| Someone does not find «Close work…» | It shows on the selected row, which is one click away; stopped and merged rows always show it |

### Validation and rollback

`pnpm check`, `pnpm mutate` on the changed lines, a drive with four works at 1440×900 that measures the rows. The CSS tests would pass on a rule that something else overrides: the drive reads the computed styles. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [x] The selected row stands out while it needs you, the close action shows only where it is used, and the branch has its line · Closes: W1422, W1423, W702, W1426
  Evidence: rows.test.ts red, then green; real window at 1440×900 with four works: the last row ends at 806 of 855 px, the selected amber row has its ring, one close button visible · Mutation: 97.6% (41/42, floor 80), WorkspaceList.tsx:174 optional chaining, equivalent
- [x] The row says its step and since when it waits · Closes: W1424, W1425, W1427
  Evidence: rows.test.ts and status-answers.test.ts and watch.test.ts red, then green; seen «Construir 1/3» and «hace 12 min» in the real window · Mutation: 94.7% (18/19, floor 80), AgentCard.tsx constant effect deps, equivalent
- [x] The clash line fits · Closes: W168
  Evidence: radar.test.ts red, then green; no clash line cut in the real window · Mutation: in WorkspaceList.tsx, above
- [x] The gates measure this repo's logic only · Closes: W1315
  Evidence: mutate.test.ts green with the catalog in its list; `pnpm mutate` no longer scores i18n-es.ts; the unit run no longer picks tests under bocetos/ · Mutation: not run — scripts and config, outside src
