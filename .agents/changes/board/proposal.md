# Board

Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Molaría una sección que sea un tablero como hora con la columna de tarea , un progresa , test y completado busca por internet ideas

## The reading

With several works at once, the sidebar says which one asks and the rail has a screen for each kind of thing, but nothing shows
all the work in one look and how far each one is. A section with four columns: Tasks, In progress, Test, Done.

## Decision log

### Session 2026-12-25
- Q: who moves the cards? → A: they move by themselves, from what Atril already knows of each work; the person only pushes one when they want something to happen (assumed; if wrong, a stored column is another change)
- Q: what does dragging do? → A: what the button of that card does, and nothing else; a drop that means nothing is refused in words (assumed)
- Q: what goes in Tasks? → A: the Jira issues with no work yet, in the order of Tareas (assumed; tasks written by hand and not started need a store of their own, `night-queue` brings one)
- Q: may a drop merge? → A: no: it asks in the card first, with the focus on «Cancelar» (assumed)
- Q: are the questions answered in the card? → A: yes, with the card there is in «Todos», unfolded from the board's one (assumed)

### After the cold read, 2026-12-25
- Q: a merged work is swept away; what stays in Completado? → A: the merged works that are still there and the ten newest closed ones of the history, by their branch, as «Terminados» names them (assumed)
- Q: what happens to a card between its merge and Atril marking the work? → A: the board remembers what it merged and shows it in Completado at once (assumed)
- Q: how does it know that a test runs, with nothing that says so? → A: it asks while it is on screen, every 5 s for the works with a live test, and once for the others and again when their state changes (assumed; the constraint against polling said more than could be kept)
- Q: does a start leave the board? → A: no: the card moves and the person stays (assumed)
- Q: can a card go from En progreso straight to Completado? → A: no: a drop does only what a button of that card does, and nothing merges untested (assumed)

## Outcomes

- «Tablero» is a section of the rail. It shows every project's tasks and works in four columns, or one project's.
- A card is where its work is without anybody moving it, and moves when the agent moves it.
- Each step forward is one press or one drag: start, test, send back, merge.
- What waits for the person is first in its column and is answered there.

## Scope boundaries

In: the screen, its rule for each column, its filter by project, its buttons, dragging with the mouse.

Out:
- Columns of the person's own, limits per column, and moving Jira's cards: Tareas has Jira's own board.
- An order kept by hand inside a column.
- Tasks that are neither in Jira nor started.
- Reading merges that Atril neither marks nor has just made from the board.
- Closing works or answering a question of several choices: the card leads to Trabajo.
- Dragging with the keyboard: each card has its button, which does the same.

## Constraints

- Works, states, stages, issues and MRs are the ones the window already holds. QA has no push: it is asked for as W1587 says, only while the board is on screen.
- It starts no agent and calls no Claude by itself.
- 900×520 is the smallest window: the columns scroll sideways inside the screen, never the page.
- Colours only tokens; texts through `t()`.

## Prior decisions

- W313: a merged work is done, whatever its agent says.
- W116: «Reprobar todo» types the request into the live QA pane; W113's launch comes first when nothing is live.
- W117, W118: what failed goes to the agent with `qa.bug` `to: 'agent'`.
- M41–M43: a merge needs `confirmed === true`, and its question starts on «Cancelar».
- The column is worked out and never stored: a stored one would disagree with the agent the first time it moved by itself.

## Task breakdown

- The rule that says where a card goes, and the screen that shows it.
- The buttons of each column.
- Dragging, on top of the buttons.

## Verification criteria

- [ ] **W1576** The rail shall have «Tablero» after «Tareas», and its screen four columns with their count: «Tareas», «En progreso», «Test» and «Completado», with every task and work once and in one only.
  Proof: src/renderer/board/board.test.tsx the board shows each thing once
- [ ] **W1577** The board shall leave out the works that only review an MR and place each other one by the first that holds: merged, or merged from the board, «Completado»; its QA live, «Test»; its agent working, asking or paused, «En progreso»; its stage finished or landed, or with an entry in its QA report, «Test»; else «En progreso». Ceiling: one table test over the pure rule, a case per line.
  Proof: src/renderer/board/columns.test.ts where each work goes
- [ ] **W1587** While the board is on screen, it shall read the QA status and report of each work not merged once, again when that work's state changes, and every 5 s while its QA is live; off screen it shall read nothing.
  Proof: src/renderer/board/board.test.tsx the tests are read only while they are looked at
- [ ] **W1588** «Completado» shall end with the ten newest works of the history, each by its branch, its project and when it closed, with no button.
  Proof: src/renderer/board/board.test.tsx what was closed stays in sight
- [ ] **W1578** «Tareas» shall hold every issue of the Tareas screen, whatever its Jira column, whose key no work on the board carries, in that screen's order; without Jira connected it shall say so with a button to connect it, and in both cases offer «Nueva tarea».
  Proof: src/renderer/board/board.test.tsx the tasks column is what is left to start
- [ ] **W1579** In each column the works whose agent needs the person shall come first; the rest shall keep the sidebar's order. A card shall say its project, its key when it has one, its title, and one line of what is going on, the first that holds: merged, testing, what passed and failed, the stage with its parts, the state.
  Proof: src/renderer/board/board.test.tsx a card says where it is
- [ ] **W1580** While a work needs the person, its card shall show, open, the card of «Todos» (a question, a permission, a turn that ended); for a question of several choices, a button that opens the work. Answering shall not leave the board.
  Proof: src/renderer/board/board.test.tsx a question is answered on the board
- [ ] **W1581** Each card shall have the steps of its column: in «Tareas», «Empezar»; in «En progreso», «Probar»; in «Test», «Devolver al agente» only when a criterion failed, «Probar» only when no QA is live, and «Fusionar…». «Empezar» shall do what it does in Tareas and stay on the board; «Probar», launch live QA of the work's chosen target; «Devolver al agente», send every failed criterion with its note and its steps; «Fusionar…», ask in the card with the focus on «Cancelar» and, confirmed, merge the work's own MR and show the card in «Completado» at once.
  Proof: src/renderer/board/board.test.tsx each step does what it says
- [ ] **W1582** If a step cannot be done (no target chosen, no MR open, an MR the forge does not say can be merged, or an error), then the card shall stay where it is and say why, with the button that gets past it when there is one.
  Proof: src/renderer/board/board.test.tsx a step that cannot be done says why
- [ ] **W1583** When a card is dropped on a column, the board shall do the step that leads there: from «Tareas» to «En progreso», «Empezar»; from «En progreso» to «Test», «Probar»; from «Test» to «En progreso», «Devolver al agente», if that card has it; from «Test» to «Completado», «Fusionar…», which still asks; any other drop shall change nothing and say so in a sentence. While a card is dragged, the columns it can go to shall be marked.
  Proof: src/renderer/board/board.test.tsx a drop does what the button does
- [ ] **W1584** When a project is chosen above the columns, only its cards shall show, and the counts be theirs; the choice shall last while the window is open.
  Proof: src/renderer/board/board.test.tsx one project at a time
- [ ] **W1585** When a card's title is pressed, Trabajo shall open on that work, or Tareas with no filter and that issue's row in sight and with the focus.
  Proof: src/renderer/board/board.test.tsx a card opens its work
- [ ] **W1586** In a window 900 px wide the four columns shall scroll inside the screen, each 240 px wide at least, and the page shall not. Ceiling: the test reads the stylesheet; that nothing moves is measured in the real app.
  Proof: src/renderer/board/board.test.tsx the columns scroll and the page does not

## Approach

### Summary

`columns.ts` has one pure function, from a work, its stage, its state, whether its QA is live and has entries, and what was merged here, to a column. `Board.tsx` draws the four, with a
table of steps by column: each step is one function, and the button and the drop both call it, so they cannot differ.

### Technical context

Reused: `history.list`, `qa.status`, `useFlows`, `useAgentStates`, `stateOf`, `AgentCard`, `useInbox`, `beginStart` of `App.tsx`, `qa.report`, `qa.launch`,
`qa.bug`, `qa.mrFor`, `mr.merge`, `ScreenHeader`, `Problem`. HTML's own drag and drop: no library.
New: `src/renderer/board/`, an icon, a line in the rail, the palette and the user map. Nothing in main.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A stored column per work | it lies as soon as the agent goes on by itself |
| A drag library | one kind of drag, between four targets, is what the browser already does |
| Another view of Tareas | Tareas is Jira's; half of the works have no issue |
| Merging on the drop | a slip of the hand would publish code |

### Risks

| Risk | What catches it |
|---|---|
| A card that jumps between two columns while the agent works after a test | the rule reads whether the agent has something in hand before the report; W1577's table |
| The QA read too often | only on screen, and again only for what is live or changed; W1587 counts the calls |
| Dropping where the page is not the board | the drop is only taken by a column, and carries its id in the window's state, not in the data |

### Validation and rollback

`pnpm check`, mutation, the real app at three sizes and both themes. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Checklist

- [x] the board with its columns, its cards and its filter · Closes: W1576, W1577, W1578, W1579, W1584, W1585, W1586, W1587, W1588
  Evidence: driven in the app with seven works of two projects, light and dark; the proofs red, then green · Mutation: App.tsx 96.6% (56/58), Board.tsx 99.4% (508/511), columns.ts 100.0% (35/35), useTests.ts 96.8% (30/31), Rail.tsx 100.0% (4/4), Inbox.tsx 100.0% (17/17), StartDialog.tsx 100.0% (3/3), TaskRow.tsx 100.0% (1/1), items.ts 100.0% (4/4); survivors justified in the allowlist
- [x] the steps by button, and the question answered there · waits on box 1 · Closes: W1580, W1581, W1582
  Evidence: driven in the app with seven works of two projects, light and dark; the proofs red, then green · Mutation: App.tsx 96.6% (56/58), Board.tsx 99.4% (508/511), columns.ts 100.0% (35/35), useTests.ts 96.8% (30/31), Rail.tsx 100.0% (4/4), Inbox.tsx 100.0% (17/17), StartDialog.tsx 100.0% (3/3), TaskRow.tsx 100.0% (1/1), items.ts 100.0% (4/4); survivors justified in the allowlist
- [x] the same steps by dragging · waits on box 2 · Closes: W1583
  Evidence: driven in the app with seven works of two projects, light and dark; the proofs red, then green · Mutation: App.tsx 96.6% (56/58), Board.tsx 99.4% (508/511), columns.ts 100.0% (35/35), useTests.ts 96.8% (30/31), Rail.tsx 100.0% (4/4), Inbox.tsx 100.0% (17/17), StartDialog.tsx 100.0% (3/3), TaskRow.tsx 100.0% (1/1), items.ts 100.0% (4/4); survivors justified in the allowlist

## Review findings

Cold work-reviewer, 2026-12-25: 7 findings, all fixed, each red first; one lesson each.

- should-fix · sometimes · sticks: «Start» left the board when the start had to ask first (a branch that exists, a project not known). Fixed; «a start that asks first stays on the board too».
- should-fix · sometimes · sticks: A drop went on while another step was still running, so the agent got its report twice. Fixed; «one step at a time».
- should-fix · rare · sticks: A merge that ended late wrote over what had changed meanwhile: another merge, or the project chosen. Fixed; «a merge asks the forge again and keeps the project chosen meanwhile».
- should-fix · always · self-heals: Each work was read twice on opening: once with a made-up state, once with the real one. Fixed; «a work is read once though its agent is known late».
- should-fix · always · sticks: «Tablero» was not in the palette, though the user map said so. Fixed; «the palette filters by every word».
- should-fix · sometimes · self-heals: «Merge…» judged by the list of five minutes ago: a request just opened was said not to exist. Fixed; «a merge asks the forge again and keeps the project chosen meanwhile».
- nit · rare · self-heals: A start that broke lost its «Try again» on the card. Fixed; «a start that breaks can be tried again from its card».

Its two questions: a card that moves by itself while it is dragged is now let go («a card that moves while it is held is let go»); a closed work whose issue is still open shows both, on purpose: the issue is a task to start, the closed work is history.
