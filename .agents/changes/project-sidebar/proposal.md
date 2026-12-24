# The sidebar by project, with its tasks inside

Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

> cosas a mejorar la barra lateral donde esta lo agente deberia ser separada por workscape , agents etc... no solo se puede abrir proyecto creando tarea si no que se puede abrir por carpeta loca, github , gitlab lo que sea y puede havlar desde alli y crear tareas de alli […]. aparte de esto no em gusta que todo sea en la terminal si son que la ocnversacion sea en un chat […]

> lo que vamos a hacer es que abras un proyecto y dentro del proyecto ahí puedes ir creándole tareas ¿vale? Sobre ese proyecto. Entonces va a crear ahí pues sus como worktrees

> puede que en la barra letarel donde esta cada agente hay demasiada informacion?

> y molaria que la barra de la derecha se pueda esconder o no

> lo que veo la secciond e tareas un poco corta la de atril de antes molaba mas era mas completa

The reading: the project is the container and its tasks hang from it. A task takes two lines: its name with how long, then one
fact, the most useful at that moment. The Libretto panel keeps all it holds and hides at any width.

## Decision log

### Session 2026-12-24
- Q: what is a project? → A: a repo Atril already knows (`repos.json`), with or without tasks; no new store (assumed)
- Q: where does a task's name come from? → A: the first line of what the person asked, or the Jira issue's summary, kept in its record as `title`; older works and works without text keep their branch (assumed)
- Q: which lines does a row keep? → A: two: mark, name and time; then one fact, plus a thin bar while it works. One line alone looked too short to Pau in the sketch
- Q: which fact, when several apply? → A: what it asks, then going round, then a nearly full context, then to review, then its step (assumed)
- Q: where do repo, model, automatic mode, clashes, repeated ids, subagents and last action go? → A: the repo is the group; model, automatic mode, clashes and ids go to the work's header; subagents and last action stay in the panel and on the «Todos» card (assumed)
- Q: do merged works change? → A: no: «Finished» keeps its rows as they are, by branch (assumed)
- Q: what stays named by branch? → A: the ⌘K palette, the close confirmation, the refusals and the Mac's notices, where the branch tells two works apart (assumed)
- Q: what does the project's name do? → A: it folds, as its chevron; talking to a project with no task is `open-anywhere` (assumed)
- Q: in what order? → A: projects as in `repos.json`, tasks inside as `workspaces.json`; ⌘1–9, «Todos» and the sidebar share that order (assumed)
- Q: is the hidden panel remembered? → A: yes from 1240 px up, in `ui.json`'s folds; below, it stays a drawer that starts closed (assumed)
- Q: is there a filter? → A: ⌘K already finds any work; a field shows only from 8 works up (assumed)

## Outcomes

- The sidebar lists every project with its tasks inside; a project with none is listed too and offers to make one.
- With six works over three projects at 1440×900 every row is on screen without scrolling.
- «+» on a project opens the new-task dialog with that project chosen.
- «Open project» adds a folder without going to Settings, and it appears in the sidebar at once.
- A task is called by what was asked, not by its branch.
- The Libretto panel hides and shows with one button at any width, ⌘J brings it back, and it stays as it was left after a restart.

## Scope boundaries

**In:** `Sidebar.tsx`, `WorkspaceList.tsx`, a new `projects.ts` (order and groups), `OwnTaskDialog.tsx` (project chosen), an
`OpenProject.tsx` dialog, `Workspace.tsx` header, `PanelButton.tsx`, `App.tsx`, `styles.css`, `ui.ts`, `api.ts`,
`src/main/workspaces.ts` and `src/main/jira/start.ts` (`title`), texts, tour, user map.
**Out:** the chat (`agent-chat`); GitHub, GitLab, a URL and talking without a task (`open-anywhere`); dragging to reorder, badge
colours, project groups, an icon rail; resizing the sidebar; the look of «Todos», «Qué me toca» and «Terminados»; bots in the sidebar (`add-bots`); the project of a Jira task (`jira-projects`); renaming a task.

## Constraints

- Every state keeps its words for a screen reader and in the title (W22).
- Closing keeps its confirmation, its refusals and the kept-folder problems (W133–W136, W1158, W1208) under the row.
- `src/main/index.ts` stays at 1106 lines or fewer. Texts through `t()`, colours as tokens.

## Prior decisions

- A project is a repo of `repos.json`; the window groups, main stores nothing new (2026-12-24, assumed).
- One function gives the order of the works to the sidebar, ⌘1–9 and «Todos» (2026-12-24, assumed).
- A row is a name and one fact (Pau, 2026-12-24: «demasiada información», and then «un poco corta»).

## Task breakdown

- A work remembers its title and the window names it so.
- The sidebar by project, a name and one fact per task.
- A new task and a new project from the sidebar.
- The Libretto panel hides at any width.

## Verification criteria

- **W1450** When a work is opened with a task text or from a Jira issue, main shall keep in its record as `title` the first non-blank line of the text, or the issue's summary, with its spaces collapsed and cut to 80 characters ending in «…» when longer; without either the record shall have no `title`.
  Proof: src/main/title.test.ts a work keeps the first line of what was asked
- **W1451** Where a work has a `title`, its sidebar row while it is not merged, the work header's `h1`, its «Todos» card and its «Qué me toca» and focus-bar chips shall name it by that title, with the whole title and its branch in the element's `title` attribute; otherwise by its branch. Ceiling: one test holds a case per place.
  Proof: src/renderer/projects.test.ts a work is named by its title everywhere
- **W1452** The sidebar shall list one group per repo of `repos.json` in that file's order, then one per other repo id named by a work that is not merged, each with its works that are not merged in the order of the `workspaces` list; a group with none shall show «No tasks yet» («Sin tareas»). Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts works hang from their project in one order
- **W1453** A group's heading shall be a button with `aria-expanded` that holds the repo's id and its first two letters, followed by its number of works when there is any; pressing it shall fold the group, remembered as W28 does; while folded it shall show one mark, that of its first work in the order needs-you, to review, working, or none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts a folded project shows its most urgent work
- **W1454** The row of a work that is not merged shall hold one mark for its state, the first that applies of: a grey dot while it is stopped or paused, an amber dot while `needs-you`, a green ring while its flow is `aterrizado` and it has no accepted commit, a spinner while `working`, and an empty slot otherwise; with the state's words («To review» for the ring) as its `title` and as text for a screen reader. Ceiling: one test holds a case per mark and one per pair that can hold at once; any accepted commit clears the ring, so later commits do not bring it back.
  Proof: src/renderer/projects.test.ts a row has one mark with its words
- **W1455** Under the name, the row of a work that is not merged shall show one fact, the first that applies of: the state's words while it is stopped or paused; W800's line; W933's line; W914's text; «To review» while its mark is the green ring; the step's name with «{closed} of {total} parts» when it has a checklist; the state's words. While it is `working` with a checklist it shall also show a bar whose width is closed over total. It shall show no repo, model, automatic mode, subagents, clashes or last action. Ceiling: one test holds a case per fact and one per neighbouring pair.
  Proof: src/renderer/projects.test.ts a row says one fact, the most useful first
- **W1456** While a work's hits share files or ids, its header shall show W168's and W311's lines, with their titles; the sidebar shall show neither.
  Proof: src/renderer/radar.test.ts clashes are told in the work header
- **W1457** When the «+» of a group, named «New task in {repo}», is pressed, the new-task dialog shall open with that repo chosen; a group whose folder is missing, that is not a git repo or whose repo is not in `repos.json` shall show no «+» and, beside its name, «Folder not found», «Not a git repo» or «Not in your repos». Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts a project makes its own tasks
- **W1458** When «Open project» is pressed, the sidebar shall open a dialog with the path field and the folder picker of Settings (W440–W446), and once the repo is added shall close it, list its group unfolded and put the focus on its heading; a refusal shall show in the dialog with its fix; Escape shall close it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts a folder opens as a project from the sidebar
- **W1459** While 8 works or more are not merged, the sidebar shall show a field «Filter tasks» that leaves the rows whose name, branch or repo contains its text whatever the case, only the groups that hold one, unfolded, and «Nothing with that name» when none does; ⌘1–9 shall keep the unfiltered order; below 8 it shall show no field. Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts a long list can be filtered
- **W1460** When the panel button is pressed at 1240 px or more, or in focus mode at that width, the Libretto panel shall leave the grid and the tab order and the centre take its room, or come back, remembered as any folded section (W28, id `panel`). Ceiling: one test holds a case per clause; the room is measured in the real window.
  Proof: src/renderer/panel.test.ts the Libretto panel hides at any width and stays hidden
- **W1500** When closing a work is asked from outside its row (a Mac notice or Avisos), the sidebar shall show that row's confirmation in sight: its project or, for a merged work, «Finished» unfolded, and the filter cleared; asked while the sidebar is away, it shall show when it is back.
  Proof: src/renderer/projects.test.ts a close asked from outside opens on its own work
- **W1461** `styles.css` shall give a row's name and its fact one line each, cut with an ellipsis, and `.ws-close` a place that is always kept, `visibility: hidden` unless its row is hovered, holds the focus or is the selected one, or it carries `over`; the selected row a raised background with a 2 px `--ring` edge that a row that needs the person keeps. Ceiling: jsdom loads no stylesheet; the test reads the rules and the drive measures the rows.
  Proof: src/renderer/projects.test.ts the close button never moves a row
- **W22** (amended) The sidebar, panes and every button shall be reachable by keyboard — `⌘L` moves focus from the terminal to the sidebar and `⌘J` to the right panel, as menu accelerators the terminal never receives; `⌘J` shall first show the panel when it is not on screen, by setting `panel-open` below 1240 px and unfolding it from there up, and then focus its first control; it shall never hide it — and every state colour shall carry a text label.
  Proof: src/renderer/a11y.test.ts the J shortcut opens a folded Libretto panel before it takes focus
- **W23** (amended) When Atril launches for the first time, it shall run the tutorial over the 26 steps of «Pasos» in that order, after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; the `workspaces` step shall highlight the list of projects and tell the project, its tasks, the mark and the fact; a step that is not optional and has no element (start-mode and palette always, mr-tools while no MR is listed) shows centred, and the optional steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
- **W66** (amended) A «Todos» card shall show «{n} subagentes» («1 subagente») while n > 0 of its entries have no `endedAt` and the work is not stopped (W701 while it is), and nothing otherwise; the sidebar row shall show no count.
  Proof: src/renderer/subagents.test.ts the card counts running subagents and the row does not
- **W700** (amended) While a work is stopped (`isStopped`: `stateOf` answers `stopped`, or the record is `merged` and its session is not `alive`), its sidebar row's fact shall be its state's words, whatever its last question, stuck line or context was.
  Proof: src/renderer/stopped.test.ts a stopped row reads as stopped
- **W112** (amended) While «Uno» shows a workspace, the work header shall show, above the name, the work's repo id, then « · Revisión» («Review») for a review session, « · {model}» for a model other than `default` and « · Auto» for an automatic work, in that order, never the agent's name; beside the name the state's words and icon (no pill), and to the right one group with the Uno/Todos switch and an icon button named «Modo foco», titled «Modo foco (⌘⇧F)», `aria-pressed` while focus is on.
  Proof: src/renderer/projects.test.ts the header holds what left the row
- **W145** (amended) While `workspaces.json` is damaged, the status poll and the workspace list shall not raise unhandled rejections, and the sidebar shall show W144's sentence, «Tus agentes siguen en tmux, pero no puedo enseñártelos.» and «Mostrar en Finder» above the projects, whose groups shall then show no «No tasks yet». A damaged `repos.json` alone leaves the works listed, each under its repo id.
  Proof: src/main/status.test.ts a damaged list does not break the poll
  Proof: src/renderer/statefiles.test.ts a damaged list shows its problem instead of the empty state
- **W168** (amended) The header of a work whose collisions share files shall show, in the secondary grey, «Clashes in {file} · {branch}» for the first collision with files, with the last «/» segment of its first file and of its branch, or «Clashes in {file} +{n} · {branch}» where n is the total of files across all its collisions minus one, with every «{branch}: {file}», both whole, as the line's title; without shared files it shows no such line. The window asks the radar every 10 s.
  Proof: src/renderer/radar.test.ts a colliding work says with whom and where
  Proof: src/renderer/radar.test.ts a work without collisions shows nothing new
- **W311** (amended) When a work's hits share ids, its header shall show, after the file line, «Criterion id {id} also in {branch}» for the first hit with ids and its first id, or «Criterion ids {id} and {n} more also in {branch}» where n is that hit's ids minus one, the id before the branch so a cut line keeps it, with every «{branch}: {id}» of every hit as the line's title.
  Proof: src/renderer/radar.test.ts a work with shared criterion ids says which and with whom
- **W224** (amended) «Todos» shall order its cards as the sidebar shows the works: the works that are not merged, in W1452's order, then the merged ones in the order of the `workspaces` list; a stopped or paused work keeps its place among the unmerged; a state change, a new activity line, a folded group, the filter or the strip's order (N1) moves no card. Ceiling: one test holds a case per clause.
  Proof: src/renderer/agents.test.ts todos keeps the sidebar order
- **W520** (amended) While the Libretto panel is shown at 1240 px or more, the Trabajo screen's right track (`.body` and `.body.focus`) shall be `clamp(330px, 26vw, 560px)`, so that the panel is never narrower than 330 px, grows with the window and stops at 560 px.
  Proof: src/renderer/layout.test.ts the right panel grows with the window from a floor of 330 px
- **W522** (amended) The work header shall render a button named «Panel de Libretto» at any width, with `aria-expanded` telling whether the panel is on screen and `aria-controls` naming an id that the panel's aside carries; below 1240 px it shall be a 22 px tab on the top edge of `.body`, above the drawer and clear of the header's own controls, and pressing it shall toggle `panel-open` on the body; opening a box's code (`onBig`) shall close the drawer. One test holds every clause.
  Proof: src/renderer/layout.test.ts the panel button folds and opens the Libretto panel
- **W560** (amended) While a work's record is `merged`, no project shall hold a row for it, and the number in its project's heading shall leave it out, folded or not.
  Proof: src/renderer/sidebar.test.ts a merged work leaves its project and its count
- **W562** (amended) When the person presses ⌘1 to ⌘9, the window shall select the n-th work that is not merged, in W1452's order, whatever is folded or filtered.
  Proof: src/renderer/focus.test.ts a digit shortcut skips merged works
- **W564** (amended) While every work's record is `merged`, every project shall show «No tasks yet» and the window shall not show «Primeros pasos» (W97).
  Proof: src/renderer/sidebar.test.ts with every work merged the projects are empty and no first steps show
- **W760** (amended) «Qué me toca» shall show, in this order: W874's approvals chip when it applies; one chip «{name} te necesita», named as W1451 says, per `agent` item of N1 without `stop` whose workspace the window knows, in N1's order, at most 3, then «+{n}» with n the rest of those known agents; then, when N1 holds `task` items, exactly one chip «1 tarea por empezar ›» or «{n} tareas por empezar ›», n being the number of `task` items (this count leaves out tasks with a work, so it may differ from the sidebar's I12/I17 count); then, only on Trabajo and Tareas, where N2 answers it, «⌘↩ siguiente». It shall show no chip naming a task. An `agent` item with no known workspace is neither drawn nor counted; when nothing is drawable the strip shall not render. Ceiling: one test holds a case per clause.
  Proof: src/renderer/nextup.test.ts the strip shows agents first and one chip for the tasks
  Proof: src/renderer/nextup.test.ts up next is in the top bar on every screen
- **W800** (amended) While a workspace in the sidebar is needs-you and not merged and its wait is known, its row shall show inside the row's button, as its fact, the next question's text for a `question`, «Asks for permission» for a `permission`, «Finished its turn» for any other kind, or «Sent» once every question of the call is answered, whole in its `title`; the row shall show no option, «Otra…», text field or answer button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W802** (amended) `styles.css` shall give `.ws-ask` `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis` and `color: var(--you-text)`. Ceiling: jsdom has no layout; the rules are read from the file and the single line is seen in the real window.
  Proof: src/renderer/components/agentcard.test.tsx the needs-you row stays one line
- **W820** (amended) A merged work's row in «Finished» shall read on its second line its repo, then « · Revisión» for a review session, then « · {model}» when the record holds a model other than `default` (`opus`, `sonnet`, `haiku`), then « · Auto» when the work is automatic; it shall never show the agent's name. A record with no model or `default` shows no model. Ceiling: one test holds a case per clause.
  Proof: src/renderer/sidebar.test.ts a finished row names its model, never the agent
- **W914** (amended) While a work is not stopped (W700) and its reading is 90 % or more, its row shall have beside the row's button, whatever its fact, a «Compactar» button named «Compactar el contexto de {branch}» with «Contexto {n} %» as its `title`, and that text, in `--you-text`, shall be its fact when nothing before it in W1455 applies; below 90 % or with no reading, neither. Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts the row shows the context only when it is nearly full
  Proof: src/renderer/context.test.ts a full context keeps its button while the row says something else
- **W1167** (amended) A «Todos» card of a work that is not stopped shall show «Contexto {n} %» from 70 %, and from 90 % with class `full` and a «Compactar» button named «Compactar el contexto de {branch}», the button outside the card's main button so pressing it never opens the work (W82), and W915's busy text, refusals and their «Cerrar aviso» / «Volver a abrir» under that card; each card's refusal is its own (another card's press neither shows nor clears it), and a refusal on a card and on the same work's row are independent. Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts a todos card shows the context and compacts
- **W1423** (amended) The row of a work that is stopped or merged shall carry the class `over`, and no other.
  Proof: src/renderer/rows.test.ts close shows on the selected row and on works that are over
- **W1424** (amended) While a work's flow is unknown or `sin-libretto`, its row shall show no step and no bar.
  Proof: src/renderer/rows.test.ts a row says its step and how far it is
- **W1425** (amended) `waitOf` shall answer `since`, the state file's `at` in seconds, when that is a number, and no `since` otherwise. While a not merged work needs the person, its wait has `since` and not every question of the call is answered, its row shall show at the end of its first line, in one `.ws-wait`, how long ago that was («now», «{n} min ago», «{n} h ago», «{n} d ago»), updated every 30 s.
  Proof: src/main/status-answers.test.ts a wait says since when
  Proof: src/renderer/rows.test.ts a row that needs you says since when
- **W1426** (amended) The sidebar shall show under the Jira line the projects with no section title or introductory sentence around them, and at its foot, always on screen, «Open project» and «New task».
  Proof: src/renderer/rows.test.ts the projects start at once and the foot stays
- **W702** (amended) Each workspace row shall hold in its markup its close action as a `<button>` inside the same bordered `.ws-card` element as the row's button, after it, an icon for a work that is not merged and, for a merged one, the text «Cerrar trabajo…» while the workspace's `alive` is true and «Cerrar trabajo» while it is false, with the accessible name «Cerrar trabajo {branch}» in all (when it is visible is W1461's); no button named «Quitar» or «Quitar {branch}» shall remain in a workspace row. One test holds a case per clause.
  Proof: src/renderer/closework.test.ts the close action sits inside the card
- **W79** (amended) While focus is on, the window shall show «{name} te necesita», named as W1451 says, (plus «+{n}») for every needs-you
  workspace other than the selected one, without changing the selection, and hide it when there is none;
  ⌘↩ or pressing it shall select the oldest waiting one (N1 order) and keep focus on, with ⌘↩ disabled
  when none waits; «Volver a {name}» or ⌘⌥← shall then select the workspace selected at the first jump,
  which later jumps or manual switches do not change and which is forgotten on return, on leaving focus or
  when that workspace is removed. One test holds a case per clause.
  Proof: src/renderer/focus.test.ts jump to the waiting agent and back
- **W1436** (amended) Each «Todos» card shall be as tall as its content (`.ov-grid` with `align-items: start`), and its name (W1451) shall take one line, cut with an ellipsis when it does not fit, with the whole name and the branch as its `title`. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures the cards at 1440×900 and 960×700.
  Proof: src/renderer/overview.test.ts a card fits its content and its branch takes one line
- **W1422** (amended) A row that needs the person shall carry no border or background of its own: its mark and its fact say it.
  Proof: src/renderer/rows.test.ts the selected row keeps its look while it needs you
- **W61** (amended) Empezar's dialog, Nueva tarea and Nuevo trabajo once it has text shall offer Manual (default)
  and Automático as two selectable cards in one radio group, each radio named by its title and described
  by its own line — Manual «Se para con la spec y el plan escritos y te pregunta», Automático «Sin parar
  en spec y plan; antes de subir te pregunta»; Nuevo trabajo without text offers none; Empezar's one
  click (I20) is always Manual; an automatic work shows «Auto» in its header (W112), and in its row once merged (W820).
  Proof: src/renderer/inbox/mode.test.ts the start dialogs offer manual or automatic
- **A7** (amended) While a workspace is selected, the Actividad tab shall list its lines newest first and update live; the sidebar row shall show none of them (W1455). One proof holds both clauses.
  Proof: src/renderer/activity.test.ts the feed shows the latest activity and the row does not
- **W43** (amended) While Trabajo is shown, the sidebar shall show «New task», which opens the new-task dialog with no repo chosen beyond W1457's.
  Proof: src/renderer/sidebar.test.ts sidebar offers a new task

## Approach

### Summary

A pure `groups(repos, workspaces)` gives the order. App keeps the repos beside the works and passes the groups down; the sidebar
draws a heading and a `WorkspaceList` per group. The row keeps two lines. Three small additions sit beside it: the title in main's
record, the open-project dialog and the panel's remembered state.

### Technical context

React 19, `ui.json` through `patchUi` (`ui.ts`), tests with `mockApi`. About 12 source files and the row tests: radar, rows, sidebar,
subagents, stopped, context, activity, stuck, layout.

### The approach

- `title`: `openWorkspace` takes it from its input; the own-task handler passes the text, `jira/start.ts` the issue's summary, which the start dialog sends in its request (`summary`, a string cut like the text). The
  store's reader accepts only a string. The window's `nameOf(ws)` is `ws.title ?? ws.branch`.
- `projects.ts`: `groups(repos, live)` and `inOrder(repos, all)`; App uses the second for ⌘1–9 and passes it to «Todos».
- App loads the repos with the works' list and again when the sidebar adds one or Settings closes.
- `useFolded('project:' + id)` for the fold. `ui.folded` already takes any key.
- Mark: one component `Mark` beside `StateLabel`, sharing its words.
- `OpenProject` takes the path form out of `Repos.tsx` into a component both use, so its refusals stay in one place.
- Panel: `body` gains `no-panel` while the section `panel` is folded in `ui.json`; from 1240 px a two-column grid. Below, `panel-open` as today. The width comes
  from `matchMedia`, so the button's `aria-expanded` follows the window.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| One line per row | the sketch looked too short to Pau: step and progress were missed |
| All of today's lines | Pau found it too much; six facts per row and none stands out |
| A `projects.json` of its own | the same list as `repos.json`, to keep in step for nothing |
| Asking Claude for each task's title | spends quota; the person's own first line is enough |
| The branch as the name | it is git's word, not the person's |

### Risks

| Risk | What catches it |
|---|---|
| A repo removed from `repos.json` hides its works | W1452 lists ids only works name |
| ⌘1–9 opens another work than the one shown | W1452's order case |
| A state known only by colour | W1454's words clause, and a11y tests |
| `mockSystemTheme` answers every media query | it answers only the colour one before the width query lands |

### Validation and rollback

`pnpm check`, mutation on `projects.ts`, `WorkspaceList.tsx`, `OpenProject.tsx`, `workspaces.ts` and `ui.ts`; driven in the app at
1440×900 and 1240×640 with four and nine works over three projects. One revert; `title` and the new fold ids are ignored by an older Atril.

### Complexity deliberately kept

The name is a fallback chain, because works made before this change have no title.

## Checklist

- [x] a work remembers its title and is named by it everywhere · Closes: W1450, W1451, W79, W760, W1436
  Evidence: `pnpm check` parts green (717 unit, 416 slow, types, lint), each cited proof red first; driven in the real app in both themes at 1440, 1240 and 900 px · Mutation: 97.8% over `start.ts`, `state.ts`, `workspaces.ts`, `App.tsx` (floor 80); 2 survivors in `App.tsx`, equivalent, in the allowlist
- [x] the sidebar lists projects with a name and one fact per task, the rest in the header · waits on box 1 · Closes: W1452, W1500, W1453, W1454, W1455, W1456, W1459, W1461, W23, W66, W700, W112, W145, W168, W311, W224, W560, W562, W564, W800, W802, W820, W914, W1167, W702, W1422, W1423, W1424, W1425, W1426, W61, A7
  Evidence: `pnpm check` parts green (717 unit, 416 slow, types, lint), each cited proof red first; driven in the real app in both themes at 1440, 1240 and 900 px · Mutation: 99.4% over `Projects.tsx`, `WorkspaceList.tsx`, `Sidebar.tsx`, `StateLabel.tsx`, `Mark.tsx`, `projects.ts` (floor 80); 3 survivors, equivalent, in the allowlist
- [x] a task and a project are made from the sidebar · waits on box 2 · Closes: W1457, W1458, W43
  Evidence: `pnpm check` parts green (717 unit, 416 slow, types, lint), each cited proof red first; driven in the real app in both themes at 1440, 1240 and 900 px · Mutation: 100% over `AddRepo.tsx`, `OwnTaskDialog.tsx`, `StartDialog.tsx`, `OpenProject.tsx` (floor 80); no survivor
- [x] the Libretto panel hides at any width · Closes: W1460, W22, W520, W522
  Evidence: `pnpm check` parts green (717 unit, 416 slow, types, lint), each cited proof red first; driven in the real app in both themes at 1440, 1240 and 900 px · Mutation: 100% over `ui.tsx`, `Workspace.tsx`, `FocusBar.tsx` (floor 80); no survivor

## Review findings

One cold reviewer, 2026-12-24: every cited proof passed; 4 should-fix and 4 nits, all fixed, each with a test that was red
on the reviewed code: «Compact» squeezing its row; a close asked from a Mac notice lost, or opened inside a folded or
filtered project; «Copy report» leaving the panel hidden; folding behind a filter; the filtered count; a stored title that
is not text; a cut emoji.

Found by the mutation run, not by the reviewer: the close asked for a merged work opened inside «Finished», folded by
default, so the button in Avisos seemed to do nothing. Fixed with W1500.
