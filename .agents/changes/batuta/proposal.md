# batuta

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Implementa en Atril la pantalla Batuta, adaptada a cómo está Atril ahora y a lo que ya tiene en el lateral.

> pero todo lo de mr toda la secciones deantes dejala como estaban original sabes solo quero la nueva de la batuta y que sea en ajstes si quiere ese diseño o el anterior

## Reading

One more section, «Batuta», that shows every project with work in progress at once: what each work is doing, what it asks and the subagents it has running. Every section that exists stays as it is. Settings chooses between the usual design and Batuta.

First of four deliveries. The second brings the box to write to one or to all, the threads and the bots with their conversation; the third, the single conversation of what matters and the code changes; the fourth, the phone.

## Decision log

### Session 2026-12-29

- Q: does Batuta replace anything? → A: «todo lo de mr toda la secciones deantes dejala como estaban original»
- Q: is it always there? → A: «que sea en ajstes si quiere ese diseño o el anterior»
- Q: which one comes chosen? → A: the usual one (assumed). If wrong: one constant.
- Q: where does Atril open with Batuta chosen? → A: on Batuta (assumed). If wrong: one line.
- Q: what opens when a work is pressed? → A: its conversation in Work, the one of always: «me gustaría que se abriera como el chat que se está viendo en ese momento»
- Q: how is a subagent told from a bare worktree? → A: «a los subagentes pues ponles un icono»: a person for a subagent, a branch and a dashed border for a work where nobody is working (assumed)
- Q: which projects show? → A: the ones with a work not merged; the others are in the sidebar of Work (assumed).

## Outcomes

- With Batuta chosen in Settings, the rail has it right after Work, and Atril opens there.
- All the projects with work in progress are seen side by side, each work with its state, its step and what it asks, answered there.
- A subagent appears while it runs and folds into a count when it ends.
- With the usual design, nothing in the window differs from today.

## Scope boundaries

In: the choice (Settings and MCP), the section on the Mac, the palette.

Out, next deliveries: writing from Batuta, threads and pulses, bots and their conversation, accepting several recommended answers, undoing an answer, the conversation of what matters, code changes and their counts, messages between projects, the phone.

Out: any change to another section; a new reading of the disk or a new IPC channel; Claude calls.

## Constraints

- Questions are answered with `AgentCard`, so they carry its rules (W76, W82, W200–W202, W1712, W1713).
- Subagents with a bot's face or a letter are forbidden: only the state and the person icon.
- Colours are the tokens there are; minimal, thin lines; light, dark and the ten themes.

## Prior decisions

- Batuta is one more section behind a choice; the usual design stays whole and is the default (Pau, 2026-12-29).
- It reads what the window already has (`useAgentStates`, `useFlows`, `useSubagents`, `useLatestActivity`) and `subagents.team` for the branch (assumed, 2026-12-29).

## Task breakdown

- choose the design and have the section
- the columns, their works and questions
- the subagents

## Verification criteria

- **W1800** `ui.json` shall keep `view: 'batuta'` and drop any other value; without it the design is the usual one. MCP's `set_atril` shall take `view` as `usual` or `batuta`; as with its other choices, a window already open wears it from its next start.
  Proof: src/main/ui.test.ts the design is kept only when it is Batuta
  Proof: src/main/mcp/door.test.ts another AI chooses the design
- **W1801** Settings, Appearance shall show a group «How you see your agents» («Cómo ves a tus agentes») with two buttons, «The usual» («El de siempre») and «Batuta», the one worn pressed, and one line that says what Batuta adds and that the other sections do not change. A press shall wear it at once and store it.
  Proof: src/renderer/batuta/batuta.test.tsx the design is chosen in appearance
- **W1802** While Batuta is chosen, the rail shall have «Batuta» right after «Work», the palette shall offer it among the screens, and the first screen after a start shall be Batuta, unless something else had already been opened. While it is not, the rail and the palette shall not have it, and Atril shall open on Work. While the list of works cannot be read (W148), which is told in the sidebar (W1574), the window shall be as with the usual design.
  Proof: src/renderer/batuta/batuta.test.tsx the section is there only when chosen
  Proof: src/renderer/batuta/batuta.test.tsx atril opens on it
- **W1803** Batuta shall show one column for each project with a work not merged, in the sidebar's order (W1452), headed by the project's name, and in it its works in order; the sidebar shall not be beside it. Columns shall share the width and never be narrower than 220 px: past that they scroll sideways inside the section. Ceiling: the test reads the width in `styles.css`; the photos at 900 px show the scroll.
  Proof: src/renderer/batuta/batuta.test.tsx every project with work in progress has its column
- **W1804** Each work shall show its name, its Jira key when it has one, its state (`StateLabel`), its Libretto step with the bar of six and «{closed}/{total}» while building, and its latest activity with how long ago; pressing its name shall open it in Work as its row in the sidebar does, with the focus in the box to write to it, or on «Work» in the rail where there is none.
  Proof: src/renderer/batuta/batuta.test.tsx a work says what it is doing and opens
- **W1805** While a work needs the person, its card shall hold `AgentCard` as «Todos» has it (W82, W644) in place of the latest activity, with `data-kind` on its root and, first, an icon and words: `question` «Question», `permission` «Permission», `failed` «It has stopped» for an end of turn that has a `why`, else `done` «Finished». Each kind shall have its tint. Answering shall not leave Batuta. Under it, «See its conversation» («Ver su conversación») shall open the work as its name does: a question of several answers, or with no options, is answered there. No other card shall say its kind.
  Proof: src/renderer/batuta/batuta.test.tsx a question is answered without leaving
  Proof: src/renderer/batuta/batuta.test.tsx each kind of wait has its own mark
- **W1806** Under a work that is not stopped, each subagent with no end shall have a card with the person icon, its description (its type without one), how long it has been running, its last step and its own branch when `team` gives them, read at once and every 10 s while one runs. The ones that ended shall be one line, «{n} finished» («{n} terminados»).
  Proof: src/renderer/batuta/batuta.test.tsx a subagent shows while it runs and folds when it ends
  Proof: src/renderer/batuta/batuta.test.tsx a subagent says its own branch
- **W1807** A stopped work shall have a dashed border, the branch icon, its branch and «Nobody is working here now» («Ahora no trabaja nadie aquí») in place of its activity, and nothing of its subagents, running or ended.
  Proof: src/renderer/batuta/batuta.test.tsx a work with nobody in it is told apart
- **W1808** With no work in progress, Batuta shall say «Nothing in progress» («Nada en marcha») with «New task» and «Open project», which do what the sidebar's do.
  Proof: src/renderer/batuta/batuta.test.tsx with nothing in progress it says how to begin
- **W1809** On Batuta, ⌘1–9 shall open in Work the n-th work not merged, and ⌘↩ shall go to what comes next (N2) as it does in Work. A project opened from it (W1808) shall be seen in Work, with the focus on its name in the sidebar. Until the works have been read once it shall say nothing.
  Proof: src/renderer/batuta/batuta.test.tsx the shortcuts work from it
  Proof: src/renderer/batuta/batuta.test.tsx a project opened from batuta is seen in work
  Proof: src/renderer/batuta/batuta.test.tsx nothing is said until the works are read
- **W1483** (amended) While the window is at least 1240 px wide, a screen other than Trabajo and Batuta (W1803) is open and the sidebar is not hidden (W1573), the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the person presses a work's row in it, the window shall show that work in Trabajo, in «Uno». One test holds both clauses; the hidden case is W1573's.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room
- **W1573** (amended) The window's top bar shall hold, before «Atril», a button «Sidebar» with `aria-expanded` saying whether the sidebar is on screen. When the person presses it, or chooses Trabajo → «Show or hide the sidebar» (⌘B), the window shall hide the sidebar on every screen, give its room to what is beside it, and keep that choice across screens and restarts; pressing again shall bring it back. When it hides holding the focus, the button shall take it. While focus mode is on (W77), on a screen other than Trabajo below 1240 px (W1484), on Batuta (W1803), with the tutorial open or with a list of works that cannot be read (W148), the button shall be disabled and ⌘B shall do nothing. One test holds a case per clause. Ceiling: jsdom draws nothing, so the room given is seen as the class and its CSS rules, and by eye in the app.
  Proof: src/renderer/foldside.test.ts the sidebar hides and stays hidden
  Proof: src/renderer/batuta/batuta.test.tsx every project with work in progress has its column

## Approach

### Summary

A `Screen` more, `batuta`, that the rail and the palette offer only when `ui.view` is `batuta`, and one folder, `src/renderer/batuta/`, whose component draws what the hooks of «Todos» already bring.

### Technical context

- `src/main/ui.ts` `clean`, `UiState` in `src/preload/api.ts`, `useUi` (`setView`), `set_atril` in `src/main/mcp/tools.ts`.
- `Rail.tsx`: `SCREENS` gains `batuta` (the snapshot view uses it); `ITEMS` filters it with a prop `batuta`. `palette/items.ts` takes the same flag.
- `App.tsx`: draws it; `beside` is false there. The screen is null until something is opened, and reads then as the design's own.
- `AgentCard` gains `data-kind` on its root and `named`, which only Batuta sets.
- `Batuta.tsx` with `Column`, `Work` and `Crew`; steps from `StepLine`, taken out of `flow/Steps.tsx`, which keeps drawing the same. The subagents' step and branch from `useTeam` (W1525), which takes how often.
- Styles under `.bt-*` in `styles.css`; `.agents/user-map.md`; `src/preload/i18n-es.ts`; `mockApi`.
- The tour is not touched: it teaches the usual design.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Batuta as another mode of Work | Pau asked that the sections of before stay as they were |
| a card of question of its own | a second place for the rules of answering, which are many |
| always in the rail | he asked to choose it in Settings |

### Risks

| Risk | What catches it |
|---|---|
| the usual design changes by accident | the existing tests of the rail, the palette and the shell, untouched |
| many transcripts read for the branch | every 10 s, only for works with one running, only on Batuta |
| a long question fills a column | the column scrolls; photos at 900 and 1240 px |

### Validation and rollback

Tests with the mock API, then the real app with doubles: five projects, light and dark, 900, 1240 and 1440 px, on video. One revert; a `view` left in `ui.json` is dropped.

## Checklist

- [x] the design is chosen in Settings and by MCP, and the section is in the rail, the palette and the start only then · Closes: W1800, W1801, W1802, W1808, W1809
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ui.ts 100.0% (8/8), App.tsx 95.0% (133/140), Batuta.tsx 100.0% (99/99), Team.tsx 100.0% (12/12), AgentCard.tsx 100.0% (20/20), Appearance.tsx 100.0% (11/11), Rail.tsx 100.0% (4/4), Steps.tsx 100.0% (79/79), items.ts 100.0% (2/2), ui.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] the columns with their works, steps and questions · waits on box 1 · Closes: W1803, W1804, W1805, W1807
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ui.ts 100.0% (8/8), App.tsx 95.0% (133/140), Batuta.tsx 100.0% (99/99), Team.tsx 100.0% (12/12), AgentCard.tsx 100.0% (20/20), Appearance.tsx 100.0% (11/11), Rail.tsx 100.0% (4/4), Steps.tsx 100.0% (79/79), items.ts 100.0% (2/2), ui.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] the subagents under their work · waits on box 2 · Closes: W1806
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ui.ts 100.0% (8/8), App.tsx 95.0% (133/140), Batuta.tsx 100.0% (99/99), Team.tsx 100.0% (12/12), AgentCard.tsx 100.0% (20/20), Appearance.tsx 100.0% (11/11), Rail.tsx 100.0% (4/4), Steps.tsx 100.0% (79/79), items.ts 100.0% (2/2), ui.tsx 100.0% (2/2); survivors justified in the allowlist
