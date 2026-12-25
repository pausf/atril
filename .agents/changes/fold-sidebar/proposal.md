# fold-sidebar

Tracker: none
Targets: workspaces
Durable decisions: the one in Prior decisions below

## The ask, verbatim

> Que TAB izquierda y derecha se pueda esconder

## Reading

The left and the right bars can be hidden. The right one (the Libretto panel) already hides with its button in the work's
header and stays hidden (W1460). The left one, with the projects and their works, does not: this change is that one.

## Decision log

### Session 2026-12-25
- Q: which are «TAB izquierda y derecha»? → A: the two side bars, not the tabs of the panel (assumed; if wrong, W1573 stays useful and the tabs are another change)
- Q: where is its button? → A: in the window's top bar, before «Atril», where it never moves (assumed)
- Q: does it stay hidden? → A: yes, across screens and restarts, like the panel (assumed)
- Q: with the left bar hidden the question goes from side to side and the conversation does not → A: one column for all, and it widens with each bar hidden, up to a line one can still read (assumed), from the person's «si se esconde la barra izquierda las preguntas salen full wih pero el chat no»

## Outcomes

- A person who wants the room presses one button, or ⌘B, and the projects go; the conversation takes their place. The same
  button, in the same place, brings them back.
- Asking for the sidebar, or for something that is only there, brings it back by itself. Who waits is still said in the top bar.

## Scope boundaries

In: the sidebar on every screen, its button, its shortcut, its memory.
Out: changing its width by dragging; hiding the rail of screens; a shortcut that hides the right panel (⌘J goes to it).

## Constraints

- The sidebar is unmounted, as focus mode does (W77): nothing in it can be reached with Tab while hidden.
- `src/main/index.ts` does not grow.

## Prior decisions

- The projects are always beside other screens in a wide window (W1483). This change makes that the default, not a rule.

## Task breakdown

- hide and bring back the sidebar

## Verification criteria

- **W1573** The window's top bar shall hold, before «Atril», a button «Sidebar» with `aria-expanded` saying whether the
  sidebar is on screen. When the person presses it, or chooses Trabajo → «Show or hide the sidebar» (⌘B), the window shall
  hide the sidebar on every screen, give its room to what is beside it, and keep that choice across screens and restarts;
  pressing again shall bring it back. When it hides holding the focus, the button shall take it. While focus mode is on
  (W77), on a screen other than Trabajo below 1240 px (W1484), with the tutorial open or with a list of works that cannot be read (W148), the button shall be
  disabled and ⌘B shall do nothing. One test holds a case per clause. Ceiling: jsdom draws nothing, so the room given is seen as
  the class and its CSS rules, and by eye in the app.
  Proof: src/renderer/foldside.test.ts the sidebar hides and stays hidden
- **W1575** The conversation, the box to write and what is shown between them shall share one column, 720 px wide at most,
  880 px with one bar hidden and 1040 px with both.
  Proof: src/renderer/foldside.test.ts the conversation takes the room of a hidden bar
- **W1574** While the sidebar is hidden, when the person goes to it (⌘L) where W1573's button is on, presses «está listo» of a
  cloned project (W1549), or asks from outside its row to close a work (W1500), the window shall bring it back and keep it, a close leaving
  focus mode too, for its question to be seen; a clone that ends on its own shall not. While the tutorial is open, or the list of works cannot be read (W148), which is told there, the sidebar shall be on screen where focus mode and the
  width allow it, without changing the choice. One test holds a case per clause.
  Proof: src/renderer/foldside.test.ts what needs the sidebar brings it back
  Proof: src/renderer/openproject.test.tsx a clone goes on in the background
- **W1483** (amended) While the window is at least 1240 px wide, a screen other than Trabajo is open and the sidebar is not
  hidden (W1573), the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the
  person presses a work's row in it, the window shall show that work in Trabajo, in «Uno». One test holds both clauses; the
  hidden case is W1573's.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room

- **W77** (amended) When the person chooses Trabajo → Modo foco (⌘⇧F) with a workspace selected, the Trabajo screen shall hide the sidebar and «Qué me toca» and keep that workspace's chat or terminal, as chosen (W1470), and Libretto panel (folded behind its button below 1240 px, W521), showing «Salir del foco»; choosing it again, pressing «Salir del foco» or entering «Todos» (W81) shall restore them, the sidebar unless the person has it hidden (W1573); the menu item shall be disabled unless Trabajo is shown with a workspace selected; switching workspace keeps focus on the new one; focus shall not be stored across restarts. One test holds a case per clause. The clause about the folded panel is proved by W521's `.body.focus` case; this test is unchanged.
  Proof: src/renderer/focus.test.ts focus keeps only the chosen workspace
- **W1426** (amended) The sidebar shall show under the Jira line the projects with no section title or introductory sentence around them, and at its foot, on screen while the sidebar is, «Open project» and «New task».
  Proof: src/renderer/rows.test.ts the projects start at once and the foot stays
- **W136** (amended) While a workspace's session is alive (its `alive` field from the workspace list), «Cerrar trabajo…» shall first ask in its row «¿Cerrar {branch}? Su agente se para y el trabajo pasa a Terminados.» with «Cerrar» and «Cancelar», and close only on «Cerrar»; a stopped workspace's «Cerrar trabajo» closes on the first click. When that question is answered or cancelled, the window shall go on as it was: only the question leaves (PR #96, landed without its sentence).
  Proof: src/renderer/closework.test.ts closing a live agent asks first
- **W1500** (amended) When closing a work is asked from outside its row (a Mac notice or Avisos), the sidebar shall show that row's confirmation in sight: its project or, for a merged work, «Finished» unfolded, and the filter cleared; a hidden sidebar shall come back for it (W1574).
  Proof: src/renderer/projects.test.ts a close asked from outside opens on its own work

## Approach

### Summary

One remembered flag, `useFolded('sidebar', false)`, beside the panel's. The sidebar is on screen when it is not hidden (or the
tutorial is open) and focus mode is off.

### Technical context

`App.tsx` (the flag, the class, the button, the menu action), `TopBar.tsx`, `menu.ts` and `MenuAction`, `styles.css`,
`i18n-es.ts`. Tests: `foldside.test.ts` (new), `layout.test.ts`.

### The approach

- `.body` carries `no-side` when the sidebar is not on screen, for any reason, and every rule written for `.body.focus` about
  columns is now `.body.no-side`: one class for one layout.
- `beside` is false when hidden, so another screen takes the whole width as it does in a narrow window.
- `showSide()` turns the flag off; ⌘L, `showProject` and the two callers of `askClose` use it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Hide it with CSS, still mounted | Its rows would keep their timers and need `inert`; focus mode already unmounts it |
| A thin strip that opens on hover | Opens by accident, and the rail is already a strip |

### Risks

| Risk | What catches it |
|---|---|
| Something waits for an answer in a bar nobody sees | W1574; the top bar still says who waits (W1428) |

### Validation and rollback

The two tests, red first; the real app at three widths and both themes. One revert; the flag left in `ui.json` is ignored.

### Complexity deliberately kept

None.

## Checklist

- [x] hide and bring back the sidebar · Closes: W136, W1575, W1573, W1574, W1483, W77, W1426, W1500
  Evidence: the tests of the bar green, each red first; driven in the real app at 1600x900, 1440x900, 1240x700 and 960x640 in both themes: the button never moves, chat, question and box share one width (720, 880, 1040 px), nothing overflows · Mutation: menu.ts 100.0% (6/6), App.tsx 97.9% (95/97), SideButton.tsx 100.0% (5/5), floor 80, every survivor justified in the allowlist

## Review findings

Cold spec-reviewer, 2026-12-25: 7 findings, all settled in the criteria. Cold work-reviewer, same day: 4 findings (a damaged
list told nowhere while hidden, a close not seen in focus mode, two clauses with no case), all fixed, each with its test.
