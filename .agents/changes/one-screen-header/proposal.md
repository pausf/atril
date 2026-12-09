# one-screen-header

Tracker: none (finding #22 of the 11 Nov tour, `bocetos/hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the four in Prior decisions below

## Ask

Verbatim, finding #22 (diseño, media, todas las pantallas):

> Cada pantalla coloca la cabecera a su manera: en Tareas «Actualizar» flota en mitad de la fila (x≈800) y «Nueva tarea» a la derecha; en MR y Avisos el botón va a la derecha a 1413 px; en Libretto y QA el título baja (y≈170), es más grande y el ancho útil es 1207 px; Ajustes empieza 10 px más a la izquierda y ocupa 1785 px. Al saltar entre pantallas todo baila. Esperado: una sola cabecera (título + texto + acciones a la derecha) y un solo ancho de contenido.

Brief: ONE shared header component (title + optional count + one-line description + actions right-aligned together) and ONE content width and left edge for all screens; keep each screen's actions and texts, only layout changes; a test proving every screen uses the shared header; criterion ids from W780.

## Reading

A **design fix** of built screens. Today each rail screen writes its own `<h1>`: Tareas, MR and Avisos put their buttons inside the `h1` (so the heading's accessible name carries the button texts), and `.refresh`'s `margin-left: auto` pushes the first button right, which leaves Tareas' «Actualizar» mid-row with «Nueva tarea» after it; Libretto and QA wrap everything in `.lbw` (`max-width: 760px`), where `.tasks-screen > h1` no longer matches, so the `h1` falls back to the browser's size and margins; Skills widens to 1100 px; Ajustes is a `main.ajustes` with its own padding (22/28 instead of 28/36), its own `h1` and `.intro`, and up to 1240 px. The Work screen and «Todos» (`.whead` with the workspace switcher) are a different kind of screen and are not in the finding.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: what «the same header» means can be argued, and the proof must fail when one screen goes its own way (assumed).
- Q: which screens? → A: the rail's seven non-Work screens: Tareas, MR, Libretto, QA, Avisos, Skills, Ajustes. Trabajo and «Todos» keep `.whead`: their header carries a workspace and the Uno/Todos switch, not a title and a description (assumed). If wrong: they get the same component in a change of their own.
- Q: one width — which one? → A: 1100 px of `max-width`, padding 28 px top and 36 px sides, for all seven: the widest a list screen already uses (Skills), and wide enough for Ajustes' two columns (S31) at ~514 px each (assumed). If wrong: one number in one rule.
- Q: the opened MR page (M43, «across the screen»)? → A: keeps `max-width: none` while an MR is open: it is a page, not the list screen, and M43 promises the width; its left edge and padding are the shared ones above 1100 px of window (assumed).
- Q: «one-line description»: cut with «…»? → A: no: one `p.lead` under the title, wrapping when long. Ajustes' lead says the tokens cannot be seen again, which must never be cut (assumed).
- Q: a screen with no actions (QA, Skills)? → A: no actions group is drawn; the title row is the same height (assumed).
- Q: MR's «Fusionada: …» note and Problems used to sit between the title and the lead? → A: the lead moves up under the title, the notes follow the header; the lead still hides while an MR is open, as today (assumed).
- Q: which capability owns the criteria? → A: workspaces: the shared component (`src/renderer/components/ScreenHeader.tsx`), `styles.css`, Libretto, QA and the cross-screen test live there; the other screens only change how they call it, and no criterion of work-inbox, mr, avisos, skills or settings promises a header layout (K5's heading and lead, S31's columns and M43's width hold as written) (assumed). If wrong: each capability gets a one-line «uses W780» criterion.
### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) the `@media (min-width: 1100px)` `.ajustes` rule sets `max-width: 1240px`, against W782? → A: it goes; that media rule keeps only the grid (`display`, `grid-template-columns`, `align-items`, `align-content`), which is all S31's test reads (assumed).
- Q: (spec-reviewer) the lesson «a criterion goes in the capability whose `Governs:` holds the file it changes» (plain-errors-rest)? → A: seen and kept in workspaces: what changes is the shared component and stylesheet (workspaces), and the screens' own files change only their call site, with every criterion of theirs holding as written (K5, K8, W726, W727, W729, M43, M44, S31 checked by the reviewer). The lesson's case was behaviour coded inside another capability's files; here no behaviour moves (assumed). If wrong: a one-line criterion per capability citing W781.
- Q: (spec-reviewer) what may `.mr-screen.open` set? → A: anything: its rules are M43's opened page (`max-width: none`, and its narrow-window padding), exempt from W782 as a whole (assumed).
- Q: (spec-reviewer) `lead`'s type? → A: a `ReactNode`, so Ajustes keeps its `<b>` (assumed).
- Q: (spec-reviewer) what closes the photo box? → A: the window at 1440×882 driven over CDP, Tareas, Libretto and Ajustes photographed to the session scratchpad (`header-tareas.png`, `header-libretto.png`, `header-ajustes.png`; `bocetos/` is the main checkout's, off limits), and the `h1`'s `getBoundingClientRect()` left and top plus the screen's content width read on all seven screens and equal (assumed). The photos are three; the numbers cover all seven.
- Q: (spec-reviewer) code existed before the review came back? → A: yes: under the autonomy rule there is no person to stop for, and the red test was written while the reviewer ran. The findings changed the document and the CSS only where it already agreed; nothing built had to be undone (assumed). Logged as a lesson.
- Q: the count's look? → A: the global `.n` chip, as Tareas has it today; Skills' own larger `.n` rule goes (assumed).

## Outcomes

- Switching between Tareas, MR, Libretto, QA, Avisos, Skills and Ajustes, the title sits at the same place and size, the description right under it, the actions together at the right end of the title row, and the content starts at the same left edge and stops at the same width.
- Every screen keeps its texts and actions: Tareas «Actualizar» (connected only) and «Nueva tarea», MR «Actualizar», Libretto «Actualizar», Avisos «Marcar todo leído» (when there are notices); counts on Tareas (connected) and Skills.
- The headings' names are the title (and count) only: buttons no longer sit inside the `h1`.

## Scope boundaries

**In:** `src/renderer/components/ScreenHeader.tsx` (new); `src/renderer/inbox/Inbox.tsx`, `src/renderer/mr/MrScreen.tsx`, `src/renderer/libretto/Libretto.tsx`, `src/renderer/qa/QaScreen.tsx`, `src/renderer/avisos/Avisos.tsx`, `src/renderer/skills/Skills.tsx`, `src/renderer/settings/Ajustes.tsx` (their header markup and container class only); `src/renderer/styles.css` (`.tasks-screen`, `.screen-head`, `.lbw`, `.skills`, `.ajustes`, `.ajustes-head`, `.ajustes .intro`); test `src/renderer/screens.test.ts` (new); any existing test whose query read the old header markup.

**Out:** the Work screen and «Todos» (`.whead`); dialogs and the MR page's own header (M44); what any screen does; texts (no catalog change); the opened MR page's width (M43); Ajustes' columns (S31); a lead cut to one line.

## Constraints

- Texts through `t()`/`useT()`; this change adds no text. Colours only as tokens; widths and paddings are plain lengths, as today.
- jsdom has no layout: the shared width and left edge are proved by the rules in `styles.css` (read as text, as `layout.test.ts` does) and seen in the real window's photos.
- S31's test reads `\n.ajustes {` for `flex-direction: column` and the `@media (min-width: 1100px)` `.ajustes` rule for the grid: both rules stay.
- `connections.test.ts` and `crash.test.tsx` select `main.ajustes` and `.ajustes-col`: Ajustes stays a `main.ajustes` with its two `.ajustes-col`.

## Prior decisions

- 2026-12-09: the seven non-Work rail screens share `ScreenHeader` and `.tasks-screen`'s box (28/36 padding, `max-width: 1100px`); Trabajo and «Todos» keep `.whead` (assumed).
- 2026-12-09: the opened MR page keeps `max-width: none` (M43) (assumed).
- 2026-12-09: the lead wraps; it is never cut (assumed).
- 2026-12-09: the criteria live in workspaces, which governs the component, the stylesheet and the cross-screen test (assumed).

## Task breakdown

- Test first, red: every screen opened from the rail has one shared header with its title, count and actions; one width rule.
- `ScreenHeader` component and its CSS.
- Seven screens call it; `.lbw`, `.skills`, `.ajustes` width and padding rules go; Ajustes takes `.tasks-screen`.
- Real-app photos of three screens.

## Verification criteria

- **W780** The shared header (`ScreenHeader`) shall render one `header.screen-head` holding, in this order: an `h1` with the screen's title and, when a count is given, the count in a `span.n`; when actions are given, one `div.screen-actions` with all of them; when a description is given, one `p.lead` with it. The `h1` shall hold no button, and with no actions there shall be no `.screen-actions`. Ceiling: one test holds a case per clause.
  Proof: src/renderer/screens.test.ts the shared header puts title, count, actions and description in that order
- **W781** When the person opens Tareas, MR, Libretto, QA, Avisos, Skills or Ajustes from the rail, the screen's container shall carry the class `tasks-screen` and its first element child shall be the only `header.screen-head` in it, whose `h1` reads the screen's title (Tareas also its count while Jira is connected, Skills its count), whose `.screen-actions` holds exactly that screen's existing header buttons (Tareas «Actualizar» and «Nueva tarea» while Jira is connected, only «Nueva tarea» while not; MR and Libretto «Actualizar»; Avisos «Marcar todo leído» while there are notices; none on QA, Skills and Ajustes), and whose `p.lead` holds the screen's existing description; no other `h1` shall be in the screen. Ceiling: one test walks the seven screens with a case each.
  Proof: src/renderer/screens.test.ts every screen uses the shared header
  Proof: src/renderer/screens.test.ts tareas without jira keeps only nueva tarea in the header
- **W782** The seven screens shall share one box: the `.tasks-screen` rule shall set `padding: 28px 36px` and `max-width: 1100px`; no other rule shall set `padding`, `max-width` or `margin-left` for `.ajustes` (in any media rule), `.lbw`, `.skills`, `.libretto`, `.qa-screen`, `.avisos` or `.mr-screen`; rules for `.mr-screen.open` (M43's opened page) are exempt; `.screen-head h1` shall set `font-size: 24px` and `margin: 0`, and `.screen-actions` shall sit at the end of the title row (`margin-left: auto` or `justify-self: end`). Ceiling: jsdom has no layout; the test reads these rules from `styles.css`, and in the real window at 1440×882 the `h1`'s left and top and the content width are read on all seven screens and are equal (three photos).
  Proof: src/renderer/screens.test.ts every screen shares one width and left edge

## Approach

### Summary

One presentational component, `ScreenHeader({ title: string, count?: number, lead?: ReactNode, children?: ReactNode })`, renders `header.screen-head` (title row: `h1` + `.screen-actions`; then `p.lead`). The seven screens replace their hand-written `h1`/`p.lead` with it and keep their buttons, now passed as children. `.tasks-screen` becomes the one box (28/36 padding, 1100 px), Ajustes joins it as `main.tasks-screen.ajustes`, and the per-screen width/padding rules (`.lbw`, `.skills`, `.ajustes`) go.

### Technical context

Electron + TypeScript + React 19; vitest with jsdom (`mockApi`, `App`) for the window. Blast radius: one new component, seven screen files (header markup only), `styles.css`, one new test file `src/renderer/screens.test.ts`. Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`.

### The approach

- **Component.** `src/renderer/components/ScreenHeader.tsx`: `<header className="screen-head"><div className="screen-title"><h1>{title}{count !== undefined && <span className="n">{count}</span>}</h1>{children && <div className="screen-actions">{children}</div>}</div>{lead && <p className="lead">{lead}</p>}</header>`. No `t()` inside: the screens pass translated text.
- **CSS.** `.screen-head { margin-bottom: 14px }`; `.screen-title { display: flex; align-items: center; gap: 10px; min-height: 32px }`; `.screen-head h1 { margin: 0; font-size: 24px; letter-spacing: -0.02em; display: flex; align-items: center; gap: 10px }`; `.screen-actions { margin-left: auto; display: flex; gap: 8px }` with `.screen-actions .refresh { margin-left: 0 }`; `.screen-head .lead { margin: 4px 0 0 }`. `.tasks-screen { max-width: 1100px }`; `.tasks-screen > h1` goes (no screen has a bare `h1` any more). `.lbw` and `.lbw h1` go with the wrapper; `.skills { max-width }` and `.skills > h1 .n` go; `.ajustes` keeps `display/flex-direction/gap` and its 1100 px grid (S31) but loses `flex`, `overflow`, `padding`, `max-width`, and the media rule loses its `max-width: 1240px`; `.ajustes-head` rules become `.ajustes > .screen-head { grid-column: 1 / -1; margin-bottom: 0 }` (the grid's 14 px gap replaces the margin); `.ajustes h1` and `.ajustes .intro` go.
- **Screens.** Tareas: count while connected, actions Refresh (connected) + New task. MR: actions Refresh; lead only while no MR is open, as today. Libretto: Refresh; QA: none; both lose the `.lbw` wrapper (no test or other rule hangs off it), so their header is the section's first child like the rest. Avisos: Mark all read while there are notices. Skills: count. Ajustes: `main.tasks-screen.ajustes`, lead = the intro with its `<b>`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Only fix the CSS per screen (no component) | Seven copies of the same markup drift again; the finding is exactly that drift. |
| Put `ScreenHeader` around the whole screen (a `Screen` layout component with the container) | Bigger change: Ajustes is `main`, MR toggles classes, Libretto/QA wrap in `.lbw`; the header alone fixes the jump. |
| Keep buttons inside the `h1` | The heading's accessible name keeps reading «Tareas 3 Actualizar Nueva tarea». |
| 980 px (Tareas' width) for all | Ajustes' two columns at ~454 px each are tight for its forms; Skills loses room it has today. |

### Risks

| Risk | What catches it |
|---|---|
| An existing test queried the old `h1` with buttons inside or `.lbw` width | The full suite run after the change. |
| S31's regexes stop matching | `connections.test.ts` «settings use two columns when wide» in the full suite. |
| Ajustes' grid places the header in one column | `.ajustes > .screen-head { grid-column: 1 / -1 }`, seen in the Ajustes photo. |
| The real window still jumps | three photos at the same window size. |

### Validation and rollback

`screens.test.ts` is written first and seen red (no `.screen-head` anywhere today). W782's CSS case could pass for the wrong reason if it only looked for the `.tasks-screen` rule: it also asserts no other screen rule sets width or padding, which fails today on `.lbw`, `.skills` and `.ajustes`. Rollback: one revert, nothing stored changes.

### Complexity deliberately kept

None: the component has no state and no option beyond the four the finding names.

## Checklist

- [x] `ScreenHeader` and its CSS, the seven screens calling it, the one `.tasks-screen` box, `screens.test.ts` seen red first, then the full suite green · Closes: W780, W781, W782
- [x] the real app at 1440×882 (seen: `h1` at x 110, y 82, content 1028 px on all seven): `h1` left/top and content width equal on all seven screens, photos of Tareas, Libretto and Ajustes in the session scratchpad · waits on box 1 · Closes: W782
