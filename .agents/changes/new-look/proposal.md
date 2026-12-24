# new-look

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

> Que en el nuevo atril hagas el nuevo diseño, que hemos estado hablando.

## The reading

The agreed sketch becomes the app: one quiet frame, one line of header per screen, one column to read and one box to write in.

## Decision log

### Session 2026-12-24
- Q: the sketch has no title bar; keep one? → A: a slim one of 38 px, because the Mac's window buttons and «Up next» need a place (assumed)
- Q: where do the six steps go? → A: on top of the Libretto panel, with only the current one named (assumed; back to the centre if they are missed)
- Q: the line of shortcuts under the message box? → A: gone; every key is still in the «Trabajo» menu and in the tooltips (assumed)
- Q: the projects on the other screens? → A: beside them from 1240 px; below, the screen takes all the width (assumed)

## Outcomes

- The rail is 52 px of icons, each with its name on hover and for a screen reader.
- Every screen opens with the same 48 px line: title, a short description and its actions.
- The conversation and the message box share one 720 px column. The box holds the context, «Compactar» and a round send button.
- The steps of Libretto are on top of the panel, whose button is in the header at any width.
- From 1240 px the projects stay in place on every screen, and choosing a work there opens it.

## Scope boundaries

In: frame, headers, message box, steps, buttons and the place of the projects, in the four themes.
Out: new themes, the effort bar, the spend strip, the QA list, the skills room and any new data: each has its own change.

## Constraints

Colours only as the existing tokens. The terminals stay mounted while another screen shows. No criterion about what a control does changes, only where it sits.

## Prior decisions

- The projects beside another screen are the same mounted sidebar, not a second one: its folds, filter and scroll survive a change of screen.
- What is worth saying about a work (stuck, clashes, files carried) has its own row under the header, drawn only when there is something.
- Buttons and fields have an 8 px corner; the pill is kept for counts, states and switches.

## Task breakdown

1. Frame, rail and the projects beside every screen.
2. Work header, notes, message box and steps.
3. The other screens' header and column.

## Verification criteria

- **W1482** The rail shall be 52 px wide and draw each screen as an icon whose button keeps the screen's name as its accessible name and as its `title`.
  Proof: src/renderer/look.test.ts the rail shows icons that keep their names
- **W1483** While the window is at least 1240 px wide and a screen other than Trabajo is open, the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the person presses a work's row in it, the window shall show that work in Trabajo, in «Uno». One test holds both clauses.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room
- **W1491** While the sidebar is beside Ajustes, it shall show every list of repos Ajustes shows, so one added or removed there is added or removed beside it.
  Proof: src/renderer/look.test.ts the projects beside Ajustes follow what changes there
- **W1484** While the window is narrower than 1240 px, a screen other than Trabajo shall take the whole width beside the rail.
  Proof: src/renderer/look.test.ts a narrow window gives another screen all its width
- **W1485** The message box shall hold, inside one border, the text field, the context line with «Compactar» (W1475) and a round button named «Enviar», disabled while there is no text but spaces, while it is being sent and while the work is stopped (W204). One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
- **W822** (amended) Trabajo shall show no line of shortcuts under the composer; the keys stay in the «Trabajo» menu.
  Proof: src/renderer/look.test.ts no line of shortcuts sits under the message box
- **W112** (amended) While «Uno» shows a workspace, the work header shall show, after the name (under it below 1240 px), the work's repo id, then « · Revisión» («Review») for a review session, « · {model}» for a model other than `default` and « · Auto» for an automatic work, in that order, never the agent's name; beside the name the state's words and icon (no pill), and to the right one group with the Uno/Todos switch and an icon button named «Modo foco», titled «Modo foco (⌘⇧F)», `aria-pressed` while focus is on.
  Proof: src/renderer/projects.test.ts the header holds what left the row
- **W521** (amended) While the window is narrower than 1240 px, the Trabajo grid shall have no right track and the Libretto panel (`.col.right`, a descendant of `.body` through `.uno`, which is `display: contents`) shall be out of the layout and out of the tab order, except while `.body` carries `panel-open`, when it shall sit over the right edge of `.body`, starting 48 px below `.body`'s top edge (under the header, whose button closes it, W522), 330 px wide at most and never wider than `.body`, above the centre column; the panel shall stay mounted either way; «Todos» (`.body.all`) and focus mode (`.body.focus`) shall follow the same rule. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the right panel leaves the grid and opens over the centre
- **W522** (amended) The work header shall render a button named «Panel de Libretto» at any width, with `aria-expanded` telling whether the panel is on screen and `aria-controls` naming an id that the panel's aside carries; it shall be an icon among the header's tools; pressing it shall toggle `panel-open` on the body below 1240 px and fold the panel as W1460 says from there up; opening a box's code (`onBig`) shall close the drawer. One test holds every clause.
  Proof: src/renderer/layout.test.ts the panel button folds and opens the Libretto panel
- **W523** (amended) The steps (`.seg6`) shall be six equal bars at any width, over one line with the current step's name, its place «paso {n} de {total}» and the Spec and Plan buttons reached so far; the other names shall stay in the accessibility tree. One test holds every clause.
  Proof: src/renderer/layout.test.ts the steps are six bars with only the current name
- **W1460** (amended) When the panel button is pressed at 1240 px or more, or in focus mode at that width, the Libretto panel shall leave the grid and the tab order and the centre take its room, or come back, remembered as any folded section (W28, id `panel`); ⌘J shall land on the panel's first tab. Ceiling: one test holds a case per clause; the room is measured in the real window.
  Proof: src/renderer/panel.test.ts the Libretto panel hides at any width and stays hidden
- **W1476** (amended) While the window is under 760 px high and the chat shows, the centre shall hide the line of shared criterion ids, so that at 900x600 the conversation has at least 200 px. Ceiling: jsdom has no layout; the test reads the rules and the heights are measured in the real app.
  Proof: src/renderer/chat.test.ts a short window gives its room to the conversation
- **W524** (amended) The work id (`.whead h1`) shall stay on one line and end in an ellipsis when it does not fit, keeping at least 120 px, the repo's text giving way before it and going under it below 1240 px, never away, the tools beside it (`.wtools`) shall never shrink or wrap, and the terminal header (`.ph`) shall stay on one line. One test holds every clause.
  Proof: src/renderer/layout.test.ts the work header keeps its tools on one line
- **W1157** (amended) While the window is narrower than 1240 px, the centre shall have no strip above its header, and the open panel shall start where the 48 px header ends. Ceiling: read from `styles.css`; seen in the 900 px photo.
  Proof: src/renderer/layout.test.ts the panel button sits in the header, over no strip of its own
- **W782** (amended) The seven screens shall share one box: a header from side to side, at least 48 px high, whose `h1` is 14 px and whose actions sit at the end of its line, and under it one centred column of 960 px at most with 24 px at each side; Ajustes and an opened MR (M43) use the whole width. A description that does not fit shall take a second line before it is cut. No other rule shall set their padding or width. Ceiling: read from `styles.css`; the layout is seen in the photos.
  Proof: src/renderer/screens.test.ts every screen shares one width and left edge
- **W1492** While a work is selected, the page shall have under the work header a row, `.wnotes`, with, in this order, its stuck line (W933), its clashes (W168, W311) and the files it carried (W487); with none of them the row shall take no room. Ceiling: one test holds the clashes; the order is read in the real app.
  Proof: src/renderer/radar.test.ts clashes are told in the work header
- **W893** (amended) When a summary arrives for the selected work, the work screen shall show, as a child of `main.center` right after the notes row (W1492), which is always in the page, and before the enlarged code and `.panes` (also while the code is enlarged), a card titled «Mientras no estabas» with «desde {ago}» (the activity feed's `ago` of `since / 1000`); «{n} casillas cerradas» / «1 casilla cerrada» followed by the box texts; «{n} commits» / «1 commit» followed by up to 5 subjects, then «y {n} más»; «1 pregunta» / «{n} preguntas», then «, » and «ninguna respondida» / «1 respondida» / «{m} respondidas»; each of those rows only when its count is above 0; and «Ahora:» with the work's `StateLabel`. A subject or box text shall be one line cut with «…» and carry its full text as `title`. Ceiling: one test holds a case per row.
  Proof: src/renderer/away.test.ts the card says what happened while you were away
- **W1435** (amended) While the window is under 800 px high and the strip holds a card (`.term-ask .ask`), the terminal's floor shall be `min-height: 96px`; at 800 px or more, or with no card, it shall not change. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures at 960×700 that every answer of a question with three options and of a permission is inside the strip.
  Proof: src/renderer/quickreplies.test.ts in a short window the terminal gives way to the card

## Approach

### Summary

Styles and a few moved pieces of markup; no new state but one derived flag (`beside`) in `App.tsx`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A second sidebar for the other screens | Two folds, filters and scrolls to keep equal |
| No title bar at all | The window buttons would sit on the rail and «Up next» would lose its place on every screen |

### Risks

| Risk | What catches it |
|---|---|
| A header that overflows at 900 px | the drive reads `scrollWidth` of each part at 1440 and 900 px |
| A terminal of zero size while hidden | the centre is hidden as «Todos» already hides it |

### Validation and rollback

Unit and slow suites, the drive over the eight screens in both themes, and photos. One revert; nothing migrates.

## Checklist

- [x] frame, rail and the projects beside every screen · Closes: W1482, W1483, W1484, W1491
  Evidence: `pnpm check` all green on 550c26f3; the eight screens driven in the real app at 1440 and 900 px, dark, no overflow and no console error · Mutation: App.tsx 96.7% (29/30, floor 80), its survivor is in the allowlist; Rail.tsx 100% (6/6), Tour.tsx 100% (6/6)
- [x] work header, notes, message box and steps · Closes: W1485, W1492, W822, W112, W1460, W1476, F13, W521, W522, W523, W524, W1157, W893, W1435, F29
  Evidence: the same check; the work screen driven at 1440 and 900 px in both themes · Mutation: Workspace.tsx 100% (55/55), Steps.tsx 100% (74/74), Composer.tsx 100% (12/12), FlowPanel.tsx 100% (7/7), PanelButton.tsx 100% (3/3), StateLabel.tsx 100% (2/2)
- [x] the other screens' header and column · Closes: W782
  Evidence: the same check; the eight screens in light at 1440 px, only the first two of them in light at 900 · Mutation: ScreenHeader.tsx 100% (7/7), Ajustes.tsx and Repos.tsx 100% (1/1 each); src/main/index.ts 0% (0/16): the gate is red for it, its wiring has no unit test

## Review findings

Nine, from the cold review. Fixed: ⌘J landing on a title nobody sees; descriptions cut with no way to read them; the repo, the model and «Auto» gone from the narrow header; the opened MR held in 960 px; an edit hidden with the panel; the projects beside Ajustes going stale; W1476 changed without saying so; the enlarged code without margins.
Accepted: below 1240 px the tutorial's steps about the panel have nothing to point at while it is closed; W525 keeps their text, as it already did for the panel itself.
