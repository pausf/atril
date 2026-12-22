# calmer-window

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> mejora el diseño y todo para que sea usable etc. continua

## Reading

Seen in the real app on all eight screens. «Up next» shows only in Work: on MR or Tasks nothing says that an agent waits, while a 64 px bar above holds only the word «Atril». Secondary buttons (11 px, grey) read as disabled. QA shows «0 failing» in red. The shortcuts line takes two lines at 1440 px.

## Decision log

### Session 2026-12-22
- Q: where does «Up next» live? → A: in the window's top bar, on every screen; its own strip in Work goes (assumed; if wrong, move one element back)
- Q: does ⌘↩ open the first one on every screen too? → A: no: on MR and Libretto ⌘↩ sends what the person writes. N2 stays, and the hint shows only where the key works (assumed)
- Q: which buttons? → A: the shared `.refresh` rule and nothing else: Tasks, MR, Libretto and Notices use it, and the `.btn` of QA, Settings and Skills already reads as a button (assumed)
- Q: approach? → A: `TopBar` takes the strip or the focus bar as children (assumed). Rejected: a badge on the rail's Work icon: it says that someone waits, not who, and it is one more click

## Outcomes

- On any screen the person sees which agents need them and opens one with a click.
- Work gains the height of the strip.
- The small secondary buttons (`.refresh`) look pressable; red in QA means something fails.
- The shortcuts fit on one line at 1440×900.
- Skills writes its token count as the window's language does («15.428»).

## Scope boundaries

**In:** `TopBar.tsx`, `App.tsx`, `NextUpStrip.tsx`, `Shortcuts.tsx`, `qa/QaScreen.tsx`, `skills/Skills.tsx` (the token count), `styles.css`, Spanish texts, the tour's and the user map's words for the strip.
**Out (named):** N1's order; ⌘↩ on other screens; new palettes or tokens; the Settings and MR layouts; a badge on the rail.

## Constraints

- The bar drags the window: every control in it needs `-webkit-app-region: no-drag`.
- «Up next» never wraps (W762); at 900 px it shares the bar with the tools and session chips.

## Prior decisions

- (2026-12-22, calmer-window) «Up next» belongs to the window and not to Work: what waits for the person matters most when they are elsewhere (assumed).
- (2026-12-22, calmer-window) A zero in QA's summary has no colour (assumed).

## Task breakdown

- «Up next» on every screen.
- QA's results that read at a glance.
- Small controls that read: secondary buttons, shortcuts, the token count.

## Verification criteria

- **W1428** The top bar shall hold «Up next» (W760) on every screen, and the focus bar in its place while focus is on (W77); no other place shall draw either. When the person clicks an agent chip on any screen, the window shall show that work in Trabajo.
  Proof: src/renderer/nextup.test.ts up next is in the top bar on every screen
- **W1429** `styles.css` shall give the buttons of `.nextup` and `.focusbar` `-webkit-app-region: no-drag`, and `.bar > .nextup` and `.bar > .focusbar` `flex: 1` and `min-width: 0`, and hide the bar's own spacer after them (`.bar > .nextup ~ .sp`, `.bar > .focusbar ~ .sp`: `display: none`). Ceiling: jsdom has no layout; that they can be clicked inside the dragging bar is macOS's own behaviour.
  Proof: src/renderer/nextup.test.ts the strip can be pressed and shrinks inside the bar
- **W760** (amended) «Qué me toca» shall show, in this order: W874's approvals chip when it applies; one chip «{branch} te necesita» per `agent` item of N1 without `stop` whose workspace the window knows, in N1's order, at most 3, then «+{n}» with n the rest of those known agents; then, when N1 holds `task` items, exactly one chip «1 tarea por empezar ›» or «{n} tareas por empezar ›», n being the number of `task` items (this count leaves out tasks with a work, so it may differ from the sidebar's I12/I17 count); then, only on Trabajo and Tareas, where N2 answers it, «⌘↩ siguiente». It shall show no chip naming a task. An `agent` item with no known workspace is neither drawn nor counted; when nothing is drawable the strip shall not render. Ceiling: one test holds a case per clause.
  Proof: src/renderer/nextup.test.ts the strip shows agents first and one chip for the tasks
  Proof: src/renderer/nextup.test.ts up next is in the top bar on every screen
- **W1430** `.refresh` shall set `color: var(--text)`, `font-size: 12px` and `padding: 4px 12px`.
  Proof: src/renderer/screens.test.ts secondary buttons read as buttons
- **W1431** In QA's summary, the passing count shall carry the class `pass` and the failing count the class `fail` only when they are above zero.
  Proof: src/renderer/qa-screen.test.ts a zero in the summary has no colour
- **W1432** `styles.css` shall put a criterion's actions on its first line (`grid-row: 1`) when the row has no thumbnail and no note. Ceiling: jsdom has no layout; the drive sees the single line.
  Proof: src/renderer/qa-screen.test.ts a criterion with nothing to show is one line
- **W822** (amended) While a workspace is selected and its code is not enlarged, Trabajo shall show under the composer the line «⌘1…9 trabajos · ⌘⇧E código · ⌘J panel · ⌘L lista · ⌘K buscar · ⌘⇧F foco», each key in a `<kbd>` inside a `nowrap` span with its label, its whole text as `title`, wrapping between those spans and never ending in an ellipsis; every key it shows shall be an accelerator of the «Trabajo» menu (⌘1…9 meaning ⌘1 to ⌘9); with no workspace selected, or while the code is enlarged (F39), it shall not show. Ceiling: one test holds a case per clause; the single line at 1440×900 is seen in the drive.
  Proof: src/renderer/components/workspace.test.tsx the line under the terminal lists only real shortcuts
- **W1433** Skills shall write its context token count with the window language's thousands separator.
  Proof: src/renderer/skills/skills.test.tsx the token count reads as a number

## Approach

### Summary

`TopBar` renders its `children` after the name; `App` passes the strip or the focus bar. The rest are rules and words.

### Technical context

React 19, one `styles.css`, Vitest with jsdom. Blast radius: 6 components, 4 test files.

### The approach

- `App`: `<TopBar …>{focused ? <FocusBar/> : <NextUpStrip hint={screen is work or tasks}/>}</TopBar>`; `.bar` keeps `.sp` for when there is no strip; W1429 hides it otherwise.
- QA: a `:not(:has(.qa-thumb, .qa-note:not(:empty)))` rule moves `.qa-ev` to column 4 of the first line.
- Shortcuts: same keys, the words of W822 as amended.
- Skills: the token count through `toLocaleString(locale)`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A badge on the rail | Says that, not who; one more click |
| The strip as its own row on every screen | Costs 52 px on eight screens; the bar above is empty |

### Risks

| Risk | What catches it |
|---|---|
| Chips crowd the bar at 900 px | They shrink with «…» (W762); the drive looks at 960 px |
| The chips drag the window instead of clicking | W1429's rule |

### Validation and rollback

`pnpm check`, `pnpm mutate`, a drive over the eight screens at 1440 and 960 px. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] «Up next» on every screen, in the top bar · Closes: W1428, W1429, W760
  Evidence: nextup.test.ts red on the old code, then green; real window: the strip shows on the eight screens at 1440 and 960 px, a chip pressed from Settings opens its work, all chips read no-drag · Mutation: App.tsx 7/7, NextUpStrip.tsx 4/4 (floor 80), no survivor
- [x] QA's results read at a glance · Closes: W1431, W1432
  Evidence: qa-screen.test.ts red, then green; real window: grey zeros, one line per untested criterion · Mutation: QaScreen.tsx 24/24 (floor 80), no survivor
- [x] Secondary buttons, shortcuts and the token count read · Closes: W1430, W822, W1433
  Evidence: screens, workspace and skills tests red, then green; real window: the shortcuts are one line (27 px) at 1440×900 · Mutation: Shortcuts.tsx 15/15, Tour.tsx 6/6 (floor 80), no survivor; Skills.tsx's line makes no mutant
