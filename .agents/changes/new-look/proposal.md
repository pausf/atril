# new-look

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below
Queued: 2026-12-24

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
- **W1483** While the window is at least 1240 px wide and a screen other than Trabajo is open, the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the person chooses a work in it, the window shall show that work in Trabajo. One test holds both clauses.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room
- **W1484** While the window is narrower than 1240 px, a screen other than Trabajo shall take the whole width beside the rail.
  Proof: src/renderer/look.test.ts a narrow window gives another screen all its width
- **W1485** The message box shall hold, inside one border, the text field, the context line with «Compactar» (W1475) and a round button named «Enviar», disabled while there is no text. One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
- **W822** (amended) Trabajo shall show no line of shortcuts under the composer; the keys stay in the «Trabajo» menu.
  Proof: src/renderer/look.test.ts no line of shortcuts sits under the message box
- **W112** (amended: «above the branch» becomes «after the title, on the same line»).
  Proof: src/renderer/focus.test.ts the work header shows the state and a focus button
- **W521** (amended: the left track is 288 px and the drawer starts 48 px below the top edge of `.body`, under the header).
  Proof: src/renderer/layout.test.ts below 1240 px the right panel leaves the grid and opens over the centre
- **W522** (amended: the button is an icon in the header's tools at any width, never a tab of its own).
  Proof: src/renderer/layout.test.ts the panel button folds and opens the Libretto panel
- **W523** (amended) The steps (`.seg6`) shall be six equal bars at any width, over one line with the current step's name, its place «paso {n} de {total}» and the Spec and Plan buttons reached so far; the other names shall stay in the accessibility tree. One test holds every clause.
  Proof: src/renderer/layout.test.ts the steps are six bars with only the current name
- **W524** (amended: the title keeps at least 120 px and the repo's text gives way before it).
  Proof: src/renderer/layout.test.ts the work header keeps its tools on one line
- **W1157** (amended) While the window is narrower than 1240 px, the centre shall have no strip above its header, and the open panel shall start where the 48 px header ends. Ceiling: read from `styles.css`; seen in the 900 px photo.
  Proof: src/renderer/layout.test.ts the panel button sits in the header, over no strip of its own
- **W782** (amended) The seven screens shall share one box: a header of at least 48 px from side to side whose `h1` is 14 px, and under it one centred column of 960 px at most with 24 px at each side; Ajustes uses the whole width in two columns. No other rule shall set their padding or width. Ceiling: read from `styles.css`; the layout is seen in the photos.
  Proof: src/renderer/screens.test.ts every screen shares one width and left edge
- **W893** (amended: the card follows the notes row, `.wnotes`, instead of `.whead`).
  Proof: src/renderer/away.test.ts the card says what happened while you were away
- **W1435** (amended: drops the line of shortcuts, which no longer exists).
  Proof: src/renderer/quickreplies.test.ts in a short window the terminal gives way to the card

`spec-flow-status.md` holds F29's delta.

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

- [ ] frame, rail and the projects beside every screen · Closes: W1482, W1483, W1484
- [ ] work header, notes, message box and steps · Closes: W1485, W822, W112, W521, W522, W523, W524, W1157, W893, W1435, F29
- [ ] the other screens' header and column · Closes: W782
