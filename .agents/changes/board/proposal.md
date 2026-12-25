# Board

Queued: 2026-12-25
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
- Reading merges that Atril does not already mark.
- Dragging with the keyboard: each card has its button, which does the same.

## Constraints

- It adds no polling: works, states, stages, issues and MRs are the ones the window already holds; the QA report is read once per work and again when its QA notice or state changes.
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
- [ ] **W1577** A work that only reviews an MR shall not be on the board; of the others, a merged one shall be in «Completado»; else one whose live QA runs, or whose agent has nothing in hand and either finished building or has a QA report, in «Test»; else in «En progreso». Ceiling: one table test over the pure rule.
  Proof: src/renderer/board/columns.test.ts where each work goes
- [ ] **W1578** «Tareas» shall hold the Jira issues to do that no work carries, in the order of the Tareas screen; without Jira connected it shall say so with a button to connect it, and in both cases offer «Nueva tarea».
  Proof: src/renderer/board/board.test.tsx the tasks column is what is left to start
- [ ] **W1579** In each column the works that wait for the person shall come first; the rest shall keep the sidebar's order. A card shall say its project, its key when it has one, its title, and one line of what is going on: the question, the stage with its parts, what passed and failed, or that it is merged.
  Proof: src/renderer/board/board.test.tsx a card says where it is
- [ ] **W1580** While a work waits with a question, its card shall show the same card as «Todos» to answer it there; answering it shall not leave the board.
  Proof: src/renderer/board/board.test.tsx a question is answered on the board
- [ ] **W1581** When the person presses a card's step, the board shall do it: «Empezar» what Empezar does in Tareas; «Probar» live QA of the work's chosen target; «Devolver al agente», shown when a criterion failed, send every failed criterion with its note and steps; «Fusionar…» ask in the card and, confirmed, merge its MR.
  Proof: src/renderer/board/board.test.tsx each step does what it says
- [ ] **W1582** If a step cannot be done (no target chosen, no MR open, an MR the forge does not say can be merged, or an error), then the card shall stay where it is and say why, with the button that gets past it when there is one.
  Proof: src/renderer/board/board.test.tsx a step that cannot be done says why
- [ ] **W1583** When a card is dropped on a column, the board shall do the step that leads there: from «Tareas» to «En progreso», «Empezar»; from «En progreso» to «Test», «Probar»; from «Test» to «En progreso», «Devolver al agente»; from either to «Completado», «Fusionar…»; any other drop shall change nothing and say so in a sentence. While a card is dragged, the columns it can go to shall be marked.
  Proof: src/renderer/board/board.test.tsx a drop does what the button does
- [ ] **W1584** When a project is chosen above the columns, only its cards shall show, and the counts be theirs; the choice shall last while the window is open.
  Proof: src/renderer/board/board.test.tsx one project at a time
- [ ] **W1585** When a card's title is pressed, Trabajo shall open on that work, or Tareas on that issue.
  Proof: src/renderer/board/board.test.tsx a card opens its work
- [ ] **W1586** In a window 900 px wide the four columns shall scroll inside the screen, each 240 px wide at least, and the page shall not.
  Proof: src/renderer/board/board.test.tsx the columns scroll and the page does not

## Approach

### Summary

`columns.ts` has one pure function, from a work, its stage, its state and its QA to a column. `Board.tsx` draws the four, with a
table of steps by column: each step is one function, and the button and the drop both call it, so they cannot differ.

### Technical context

Reused: `useFlows`, `useAgentStates`, `stateOf`, `AgentCard`, `useInbox`, `beginStart` of `App.tsx`, `qa.report`, `qa.launch`,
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
| The QA report read too often | once per work, and again only on its change; a count in W1579's test |
| Dropping where the page is not the board | the drop is only taken by a column, and carries its id in the window's state, not in the data |

### Validation and rollback

`pnpm check`, mutation, the real app at three sizes and both themes. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Checklist

- [ ] the board with its columns, its cards and its filter · Closes: W1576, W1577, W1578, W1579, W1584, W1585, W1586
- [ ] the steps by button, and the question answered there · waits on box 1 · Closes: W1580, W1581, W1582
- [ ] the same steps by dragging · waits on box 2 · Closes: W1583
