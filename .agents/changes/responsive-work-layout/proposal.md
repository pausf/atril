# responsive-work-layout

Targets: workspaces
Durable decisions: the ones in Prior decisions below
Tracker: GitHub pausf/atril#17 (label `dogfood`, open). Type: **bug** — something already built behaves wrong.
Criterion ids: W520 and up.

## The ask, verbatim

> Fix GitHub issue #17 on pausf/atril (gh issue view 17 -R pausf/atril): the work screen grid squeezes the terminal below ~1100 px and starves the Libretto panel on wide windows. Run the full Libretto flow. Use criterion ids W520 and up. Drive the real app at 900, 1280 and 1920 px to prove it. Open a PR against main with "Fixes #17"; never merge it, never push anywhere but pausf/atril.

## The report, in the reporter's words (issue #17)

Title: Work screen squeezes the terminal on narrow windows and starves the Libretto panel on wide ones

The work screen is a fixed grid: `grid-template-columns: 300px 1fr 330px` (src/renderer/styles.css, `.body`).

**At ~900 px wide** the sidebar and the Libretto panel keep their widths and the centre drops to ~350 px: the six step labels pile up unreadably, the work id wraps, the terminal header wraps, the terminal itself is ~300 px (Claude Code unusable), and Uno/Todos and the focus-mode button vanish.

**At 1920 px** the Libretto panel stays at ~330 px, so each box's diff is cut off while the terminal takes ~1200 px.

Expected:
- below ~1100 px, fold the right panel (or the sidebar) instead of squeezing the terminal; the steps collapse to the current one only (e.g. "Build 2/4");
- on wide windows the right panel grows with the window (or the diff wraps).

Found in a QA tour of the app (findings 29 and 30).

## The reading

A bug in the Trabajo layout. Checked against `origin/main` on 8 dec 2026: the fixed track list is still at `styles.css:278` (`.body`) and `:2333` (`.body.focus`, `1fr 330px`), and `Steps` (F29) still draws six segments in the centre column. Three things the issue does not say and the code shows:

- `createWindow` sets `minWidth: 1080` (`src/main/index.ts:325`, there since the first commit), so by hand nobody reaches 900 px: the issue's 900 was seen by resizing the viewport. Without a lower minimum the fold would fire only between 1080 and 1239 px.
- W22 says ⌘J moves focus to the right panel, and `focusRegion('flow')` calls `.focus()` on its first control. A folded panel (`display: none`) takes no focus, so the fold would silently break a keyboard rule.
- The tour (W23) measures `[data-tour="flow"]` with `getBoundingClientRect`; a folded panel answers a 0×0 box at the corner.

## Decision log

### Session 2026-12-08
- Q: Interview? → A: zero questions. The issue and the code settle the shape; the repo's autonomy rule says take the recommended option and mark it `(assumed)`. The assumptions are below, each with what changes if it is wrong.
- Q: Which side folds below 1240 px, the sidebar or the Libretto panel? → A: the Libretto panel (assumed). The sidebar is how a person switches work; the panel is detail they open when they want it. Focus mode (W77) already hides the sidebar for whoever wants every pixel. If wrong: fold the sidebar instead; W521 and W522 swap sides and the button moves to the sidebar's head.
- Q: How does a folded panel come back? → A: a button in the work header (`.wtools`, beside Uno/Todos and focus), `aria-expanded`, opening the panel over the right edge of the centre column as a drawer; no stored state, closed on every load (assumed). The panel stays mounted (hidden by CSS), so its polling and tab survive. If wrong: persist the choice in `ui.json`, one field.
- Q: Does the drawer close on Escape or when the person clicks outside? → A: no; only its button closes it, and opening a box's code (`onBig`) closes it so the code is not covered (assumed). Escape is already taken by the document modals and the code view. If wrong: add a keydown on the aside that ignores events from inside a modal.
- Q: Wide windows: grow the panel or wrap the diff? → A: grow, `clamp(330px, 26vw, 560px)` (assumed). 330 px stays the floor, so 1280 px looks as it does today (26vw = 333 px); 1920 px gives ~499 px. Wrapping would break a diff's columns, which is what the panel exists to show. If wrong: keep the track fixed and add `white-space: pre-wrap` to the diff text.
- Q: Collapse the steps with JS or CSS? → A: CSS only, one breakpoint (`max-width: 1239px`, chosen at the stop of 8 dec 2026 in place of the issue's ~1100: with the panel in the grid the terminal is ~352 px at 1100 and at least 480 px from 1240; the MR screen folds at 1100, a different number on purpose) (assumed). Non-current steps become visually hidden, not `display: none`, so a screen reader still hears done/pending; when no step is current nothing is hidden. If wrong: a container query on the centre column instead of the viewport.
- Q: Lower the window's minimum width? → A: yes, from 1080 to 900 (assumed): the target size named in the run request, and the MR and Libretto-panel CSS already say "Pau's window is ~900 px". If wrong: restore 1080; the fold then shows only between 1080 and 1239 px and in a resized viewport, and W526 goes.
- Q: Narrow the sidebar too? → A: no (assumed). At 900 px with the panel folded the terminal pane is 900 − 74 (rail) − 300 − 44 (padding) = 482 px, about 60 columns, against ~300 px today. Whoever wants more uses focus mode. If wrong: a `clamp` on the sidebar track, one line.
- Q: (phase 5, the fork) How is the layout built? → A: CSS decides everything, one `@media (max-width: 1239px)` block plus a `clamp` track; React holds one boolean, `panelOpen`, that puts `panel-open` on `.body` (assumed, the recommended one: the rules and their proofs are the same text, no matchMedia mock, no flash on load). Rejected: a `useMediaQuery` hook choosing layout classes in React (a second source of truth for the breakpoint, and jsdom needs a mock); the panel stacked under the terminal (takes back the height fit-flow-panel fought for); a container query on the centre column (the repo has none yet, and the issue speaks in window widths). If wrong: the hook replaces the media block, the tests read the hook instead of the CSS.
- Q: (stop before code, 8 dec 2026) The cold review computed the terminal at ~352 px with the panel in the grid at 1100 px. Breakpoint 1100 or 1240 px? → A: «Subir el breakpoint a 1240 px (Recommended)». 1239 px folds, 1240 px does not; at 1240 the terminal is 1240 − 74 − 300 − 330 − 44 ≈ 492 px.
- Q: (phase 6, the drive at 900 and 1239 px) The header tools floated over the open drawer's tab row (the photo, not the numbers, showed it): how does the button stay clickable without overlap? → A: the button becomes a 22 px tab hanging from the top edge of `.body`, above the drawer, which starts 22 px below (assumed; replaces `.wtools` z-index 6). If wrong: a close button inside the drawer instead, in `FlowPanel`.
- Q: (phase 6) `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`, which CLAUDE.md says each landed function updates: → A: not updated (assumed): `bocetos/` is local-only on Pau's disk and absent from this worktree, so nothing there could be edited or checked; reported in phase 7. If wrong: Pau adds the section and the photos by hand from the PR's numbers.
- Q: (stop before code) What of the cold review's other findings? → A: applied with that answer: descendant selectors (`.uno` is `display: contents`), the drawer measured against `.body`, the false MR-breakpoint claim removed, W77's folded clause proved by W521, ⌘J opens whatever the width, «one test holds every clause» on W521, W523 and W524, the `id` carried by the flow-status delta, and the Spec and Plan buttons of a hidden step out of tab and pointer reach (assumed: the issue asks for the current step only; if wrong, keep those two buttons visible and show more than one step).

## Outcomes

- At 900 px the Trabajo screen shows sidebar and terminal; the Libretto panel is folded behind a «Libretto» button in the work header; the terminal pane is at least 480 px wide; the work id and the terminal header are on one line; Uno/Todos, the focus button and the panel button are all inside the window; the six steps show only the current one (`Build 2/4` while building).
- At 1280 px the layout is what it is today: sidebar 300 px, panel ~333 px, no panel button.
- From 1240 px up the terminal pane is at least 480 px wide with the panel in the grid; at 1239 px the panel is folded (the drive reads both sides of the breakpoint).
- At 1920 px the panel is at least 480 px wide, so a box's diff shows ~25 more characters per line.
- ⌘J reaches the panel at every width; the tour never spotlights a corner.
- Driven in the real app at 900, 1239, 1240, 1280 and 1920 px, with the numbers recorded in the PR.

## Scope boundaries

**In:** the `.body`, `.body.focus` and `.body.all` track lists, a narrow-window block and the drawer rules, the `.seg6`/`.stp` collapse, the header and terminal-header line rules in `src/renderer/styles.css`; the panel button in `src/renderer/App.tsx` (state, `onBig`, ⌘J) and its icon-less text button, plus the `id` its `aria-controls` names on the aside in `src/renderer/flow/FlowPanel.tsx` (a flow-status file: the delta names it); the zero-box guard in `src/renderer/tour/Tour.tsx`; `minWidth` in `src/main/index.ts`; the button's Spanish entry in `src/preload/i18n-es.ts`; the amended W22, W77 and F29 (delta in `spec-flow-status.md`).

**Out (named):**
- Narrowing or folding the sidebar; drag-resize of columns; persisting the drawer's state.
- Any change to the Libretto panel's contents or tabs; any change to the other screens (MR, Skills, Ajustes, QA) at 900 px.
- A container-query rewrite of the layout; a phone or tablet layout.
- Touching `Steps.tsx`: the collapse is CSS over the markup F29 already renders.

**Never scoped out:** the panel button is a native `button` with `aria-expanded` and `aria-controls`, reachable by keyboard; ⌘J reaches a folded panel (W22); folded steps stay readable to a screen reader; texts go through `useT()`; colours only as tokens.

## Constraints

- No new dependency; CSS and the existing React state only.
- Texts through `t()`, Spanish in `src/preload/i18n-es.ts` (scans S16/S19); colours as tokens.
- jsdom has no layout, so the criteria below prove the rules and the wiring; what they produce is watched in the real-app drive (the ceiling W337 already names).
- The window's `minWidth` is read from `src/main/index.ts` as text: `createWindow` needs Electron and no test starts it.

## Prior decisions

- (2026-12-08, responsive-work-layout) The Libretto panel folds, not the sidebar (assumed). If wrong: swap the side.
- (2026-12-08, responsive-work-layout) A button in the work header opens the panel as a drawer over the centre; nothing is stored; Escape does not close it; opening a box's code closes it (assumed). If wrong: persist it, or add Escape.
- (2026-12-08, responsive-work-layout) The panel's track is `clamp(330px, 26vw, 560px)`; the diff does not wrap (assumed). If wrong: wrap the diff, fixed track.
- (2026-12-08, responsive-work-layout) One breakpoint, 1240 px (chosen by Pau at the stop, 8 dec 2026; the issue said ~1100), in CSS, for the fold and the steps. If wrong: 1100 px, with a terminal of ~352–480 px between 1100 and 1240, or a container query.
- (2026-12-08, responsive-work-layout) Below 1240 px the Spec and Plan buttons of a hidden step are out of tab and pointer reach (assumed: the issue asks for the current step only). If wrong: keep them visible beside the current step.
- (2026-12-08, responsive-work-layout) W525 composes with W540 (tour-skips-missing, landed on main during this build): W540 skips an optional step whose element is not in the document; W525 shows without a spotlight a step whose element is there but measures 0×0, as the folded panel's do. A folded panel's steps are therefore shown, centred, not skipped (assumed). If wrong: treat a 0×0 target as missing in W540's scan too, one condition.
- (2026-12-08, responsive-work-layout) `minWidth` 1080 → 900 (assumed). If wrong: restore it and drop W526.
- (2026-12-08, responsive-work-layout) The sidebar keeps 300 px at every width (assumed). If wrong: one `clamp`.
- Ceiling: the rules are proved from `styles.css` text, as W337 does; the box sizes at 900, 1280 and 1920 px are proved only by the drive.

## Task breakdown

- Red first: the `styles.css` rule tests, the panel-button test, the ⌘J test, the tour test and the window test, each seen failing.
- Wide: the panel track grows.
- Narrow: the fold, the drawer, the button, ⌘J, `onBig`.
- The steps collapse and the header lines.
- The tour guard and the window minimum.
- Drive the real app at 900, 1280 and 1920 px and record the numbers.

## Verification criteria

- **W520** The Trabajo screen's right track (`.body` and `.body.focus`) shall be `clamp(330px, 26vw, 560px)`, so that the Libretto panel is never narrower than 330 px, grows with the window and stops at 560 px.
  Proof: src/renderer/layout.test.ts the right panel grows with the window from a floor of 330 px
- **W521** While the window is narrower than 1240 px, the Trabajo grid shall have no right track and the Libretto panel (`.col.right`, a descendant of `.body` through `.uno`, which is `display: contents`) shall be out of the layout and out of the tab order, except while `.body` carries `panel-open`, when it shall sit over the right edge of `.body`, starting 22 px below `.body`'s top edge (the strip that holds the panel button, W522), 330 px wide at most and never wider than `.body`, above the centre column; the panel shall stay mounted either way; «Todos» (`.body.all`) and focus mode (`.body.focus`) shall follow the same rule. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the right panel leaves the grid and opens over the centre
- **W522** The work header shall render a «Libretto» button, shown only while the window is narrower than 1240 px as a 22 px tab on the top edge of `.body`, above the drawer and clear of the header's own controls, with `aria-expanded` and `aria-controls` naming an id that the panel's aside carries; pressing it shall toggle `panel-open` on the body; opening a box's code (`onBig`) shall close the panel. One test holds every clause.
  Proof: src/renderer/layout.test.ts the panel button folds and opens the Libretto panel
- **W22** (amended) The sidebar, panes and every button shall be reachable by keyboard — `⌘L` moves focus from the terminal to the sidebar and `⌘J` to the right panel, as menu accelerators the terminal never receives, and `⌘J` shall open a folded panel (W521) first, by setting `panel-open` whatever the width (the class only has an effect below 1240 px), and then focus its first control — and every state colour shall carry a text label.
  Proof: src/renderer/a11y.test.ts the J shortcut opens a folded Libretto panel before it takes focus
- **W523** While the window is narrower than 1240 px and a step is current, the steps (`.seg6`) shall show only that step on screen and keep every other one in the accessibility tree, visually hidden like `.sr-only`, except that the Spec and Plan buttons (F13) of a hidden step shall be `visibility: hidden`, out of the tab order and out of the pointer's reach, while that step's status text stays; when no step is current none shall be hidden. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the steps keep only the current one on screen
- **W524** The work id (`.whead h1`) shall stay on one line and end in an ellipsis when it does not fit, the tools beside it (`.wtools`) shall never shrink or wrap, and the terminal header (`.ph`) shall stay on one line. One test holds every clause.
  Proof: src/renderer/layout.test.ts the work header keeps its tools on one line
- **W525** If a tour step's target has no box (zero width or height), then the tour shall show the step's text without a spotlight, the same as for a target that is not there.
  Proof: src/renderer/tutorial.test.ts a tour step whose target has no box shows no spotlight
- **W526** `createWindow` shall set `minWidth` to 900.
  Proof: src/main/window.test.ts the window can shrink to 900 px
- **W77** (amended) When the person chooses Trabajo → Modo foco (⌘⇧F) with a workspace selected, the Trabajo screen shall hide the sidebar and «Qué me toca» and keep that workspace's terminal and Libretto panel (folded behind its button below 1240 px, W521), showing «Salir del foco»; choosing it again, pressing «Salir del foco» or entering «Todos» (W81) shall restore them; the menu item shall be disabled unless Trabajo is shown with a workspace selected; switching workspace keeps focus on the new one; focus shall not be stored across restarts. One test holds a case per clause. The clause about the folded panel is proved by W521's `.body.focus` case; this test is unchanged.
  Proof: src/renderer/focus.test.ts focus keeps only the chosen workspace

## Approach

### Summary

The layout stays in CSS. The right track becomes `clamp(330px, 26vw, 560px)`; one `@media (max-width: 1239px)` block takes the panel out of the grid, turns it into a drawer on demand and keeps only the current step. React adds one boolean, `panelOpen`, behind a header button; ⌘J, opening a box's code and the tour each get a one-line adjustment. The window's `minWidth` drops to 900 so the narrow layout is reachable by hand.

### Technical context

Electron + React 19 + TypeScript, pnpm; vitest with jsdom (no layout, no `styles.css`, so the rule tests read the file as text, as `theme.test.ts` and W337's test do). Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`, before every commit; `.githooks/pre-commit` runs the first two. `:has()` needs Chromium 105 or later: Electron's bundled one is far past it (builder confirms the version in `package.json`). Blast radius: six source files (`styles.css`, `App.tsx`, `Tour.tsx`, `FlowPanel.tsx` for one `id`, `src/main/index.ts`, possibly `i18n-es.ts`), one new test file `src/renderer/layout.test.ts`, one new `src/main/window.test.ts`, additions to `a11y.test.ts` and `tutorial.test.ts`, and the two specs at landing.

### The approach

- **Wide (W520).** `.body` and `.body.focus` take `clamp(330px, 26vw, 560px)` as their last track, written out in both rules (two places, no custom property).
- **Narrow (W521).** One `@media (max-width: 1239px)` block, after the base rules so it wins by order: `.body { grid-template-columns: 300px 1fr; position: relative }`, `.body.focus { grid-template-columns: 1fr }`, `.body .col.right { display: none }`, and `.body.panel-open .col.right { display: block; position: absolute; inset: 22px 0 0 auto; width: min(330px, 100%); z-index: 5 }` with a left border and a shadow from existing tokens. These are descendant selectors on purpose: `FlowPanel`'s aside is a child of `.uno` (`display: contents`, no box of its own), not of `.body`; the drawer's containing block is therefore `.body`, and its width is measured against `.body`, which includes the sidebar. The panel never unmounts: `display: none` keeps its polling, tabs and scroll. `.body.all` keeps `grid-column: 2 / -1` on the overview and needs nothing.
- **The button (W522).** `App.tsx` already builds `switcher` (`ViewSwitch` and `FocusButton`); it gains a third child, a `button.panel-toggle` reading «Libretto», `aria-expanded={panelOpen}`, `aria-controls="flow-panel"`. `.panel-toggle { display: none }` in the base rules and, inside the media block, a tab: `position: absolute; top: 0; right: 14px; height: 22px; z-index: 6` with square top corners, above the drawer, which starts 22 px below. `panelOpen` is `useState(false)` in `App`; the body's class list gains `panel-open` when true; a `useEffect` on `big` calls `setPanelOpen(false)`, so every way of opening the code (a box's «Ampliar», the menu) closes the drawer. `FlowPanel`'s aside gains `id="flow-panel"` (builder checks no other element has it).
- **⌘J (W22).** In the menu handler, for `a.target === 'flow'`: `flushSync(() => setPanelOpen(true))` and then `focusRegion('flow')`. The class must be on the DOM before `.focus()` runs, which is why it is `flushSync` and not an effect.
- **Steps (W523).** Inside the media block: `.seg6 { grid-template-columns: 1fr }` and `.seg6:has(.stp.c) > .stp:not(.c)` with the declarations of `.sr-only` (clipped to 1px, not `display: none`); the Spec and Plan buttons inside a hidden step (`.dk`) get `visibility: hidden`, so a clipped button never takes focus. The `:has(.stp.c)` guard is what leaves everything visible when no step is current. `Steps.tsx` is untouched.
- **Header (W524).** `.whead > div:first-child { min-width: 0 }`, `.whead h1 { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0 }`, `.wtools { flex: none }`, `.ph { white-space: nowrap }` with its text spans ellipsised. At every width, not only narrow.
- **Tour (W525).** `setBox(r && r.width > 0 && r.height > 0 ? {...} : null)`: a folded panel answers 0×0, and a null box is the path that already exists for a missing target.
- **Window (W526).** `minWidth: 900` in `createWindow`.
- **The tests.** `layout.test.ts` reads `styles.css` once and has a small helper that returns the declarations of a selector, inside or outside the media block; the button test renders `App` with `mockApi` as `focus.test.ts` does. Each is written and seen red before the code.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A `useMediaQuery` hook choosing layout classes in React | The breakpoint would live twice (hook and CSS), jsdom needs a `matchMedia` mock that already has one fixed answer (`dark`), and the first paint flashes the wrong layout. |
| Fold the sidebar instead of the panel | The sidebar is how a person switches work; focus mode already hides it for whoever wants the room. |
| Stack the panel under the terminal | Takes back the vertical room `fit-flow-panel` spent a change winning; at 900 px tall the terminal is already short. |
| A container query on the centre column | The repo has none; the issue speaks in window widths; and the same breakpoint then serves the fold, the steps and the button. Worth reconsidering if the centre gets narrow for another reason (a bigger font, a wider sidebar). |
| Wrap the diff on wide windows | A diff's columns are what the panel is for; growing the panel shows more of them. |
| Store the drawer's state in `ui.json` | A new persisted field for something the person re-opens in one click; named as the first extension if it annoys. |

### Risks

| Risk | What catches it |
|---|---|
| jsdom passes while the real window is wrong (the lesson of `panel-c`, `add-repo-by-path`, `carry-ignored-config`) | The drive at 900, 1280 and 1920 px measures boxes (`getBoundingClientRect`) and takes a photo of each, with its own CDP port and `attachVerified`; the numbers go in the PR. |
| The drawer covers the button that closes it, or the button floats over the drawer's own header | The button is a tab on `.body`'s top edge, above a drawer that starts 22 px below it (a first version put `.wtools` over the drawer: the drive photo showed the overlap); the drive opens the drawer at 900 and 1239 px, clicks the button, reads `aria-expanded` back to `false`, and a photo shows no overlap. |
| `:has()` or `clamp()` not applied in the packaged Chromium | The drive reads the computed `grid-template-columns` and the steps' clip, not just the rules. |
| ⌘J at 1280 px leaves `panelOpen` true, so shrinking the window later shows the drawer already open | Accepted: harmless and rare; reported in phase 7. |
| Other screens (MR, Skills, Ajustes, QA) at 900 px are untested now that 900 is reachable | No mechanism: their CSS already says it is written for ~900 px. Accepted and reported; the drive takes one look at each. |
| Tour steps for the folded panel read as skipped | W525 shows the text without a spotlight; the step is not removed. |
| The breakpoint is off by one, or the terminal is under 480 px just above it | The drive measures at 1239 px (folded) and 1240 px (panel in the grid, terminal ≥ 480 px). |
| Below 1240 px the Spec and Plan documents cannot be opened from a hidden step | Accepted (the issue asks for the current step only); they open from the step while it is current and at 1240 px and up. Reported in phase 7. |

### Validation and rollback

Gates carry it. New tests: `layout.test.ts` (four), `window.test.ts` (one), one case each in `a11y.test.ts` and `tutorial.test.ts`. Seen red first, each. The ones that would pass for the wrong reason: W523's test must assert both the clip rule and the `:has(.stp.c)` guard (force it red by deleting the guard); W522's test must press the button, press a box and read `panel-open` come and go (force it red by removing the `onBig` close); W526 must match `minWidth: 900` inside the `new BrowserWindow({...})` call, not anywhere in the file (force it red with a comment holding `minWidth: 900` and the real value 1080). The real proof is the drive; the unit tests prove the rules and the wiring. Rollback: one revert; nothing migrates, `ui.json` is untouched.

### Complexity deliberately kept

- `flushSync` in the ⌘J handler: focus needs the class applied now. `// ponytail:` at the site.
- The `clamp` written twice instead of a custom property: two uses, and the test reads the literal.
- The panel stays mounted when folded (CSS hide, not conditional render): unmounting would restart its polling and lose its tab each time.

## Checklist

- [x] 1. wide windows: the right track of `.body` and `.body.focus` is `clamp(330px, 26vw, 560px)`, with `layout.test.ts` and its first test seen red · Closes: W520
- [x] 2. the work header and terminal header stay on one line and the tools never shrink or wrap, at every width, test seen red · Closes: W524
- [x] 3. a tour step whose target has no box shows its text without a spotlight, test seen red in `tutorial.test.ts` · Closes: W525
- [x] 4. narrow windows fold the Libretto panel out of the grid and open it as a drawer from a header «Libretto» button (`panelOpen`, `panel-open`, the `id` on the aside, the button as a tab on the top edge above the drawer, `onBig` closes it), in «Todos» and focus mode too (the `.body.focus` case in `layout.test.ts`); the focus test still green · waits on box 1 · Closes: W521, W522, W77
- [x] 5. ⌘J opens a folded panel (`flushSync`) and then focuses it, test seen red in `a11y.test.ts` · waits on box 4 · Closes: W22
- [x] 6. below 1240 px the steps show only the current one and stay readable to a screen reader with the Spec and Plan buttons of hidden steps out of tab and pointer reach, the `:has(.stp.c)` guard forced red; the F29 wording amended in `spec-flow-status.md` · waits on box 4 · Closes: W523
- [x] 7. the window can shrink to 900 px (`minWidth: 900`), test in `window.test.ts` seen red against 1080 and against a comment holding the new value · waits on boxes 4, 5, 6 and 2 · Closes: W526
- [x] 8. drive the real app at 900, 1239, 1240, 1280 and 1920 px (own CDP port, `attachVerified`, fixture work): measure the boxes, open and close the drawer by its button, one look at each other screen at 900 px, photo of each width; record the numbers for the PR · waits on boxes 1 to 7 · Closes: the Outcomes at 900, 1239, 1240, 1280 and 1920 px
