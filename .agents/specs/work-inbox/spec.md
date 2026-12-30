# Work inbox

Governs: src/main/jira/** src/renderer/inbox/**

## Outcomes

- The tasks live in their own **Tareas** screen on the rail; the Trabajo sidebar keeps the
  running work on top, always visible, under a one-line clickable summary — "Jira: N en curso
  · M por empezar →" — that opens Tareas. The Tareas screen lists every **task**: assigned to the person and not Done, in any
  project — key, summary, type, status — grouped: **Por empezar** (status category "new":
  Backlog, To Do), **En curso** (In Progress), and **En revisión y despliegue** (the rest of
  "in progress": Code Review, Testing, Ready to Deploy), the last group folded by default. It refreshes on launch, every 5 minutes, and on
  demand.
- A task that already has a workspace shows that, instead of a Start button.
- **Start** opens a dialog with: the repo (remembered per Jira project and component, asked
  the first time), the branch (the Jira key as it is, e.g. `WEB-3535`, editable), the repo's mode with its
  reason, and the full command line that will run (`claude --plugin-dir <bundled Libretto>
  --settings ~/.atril/hooks.json "/libretto:libretto-flow <KEY>"`). Confirming opens the
  workspace, starts the agent session, and moves the issue to In Progress.
- If Jira cannot be reached, the inbox says why and what the person runs; the rest of Atril
  keeps working.

### Board columns (use-jira-board-columns, 9 nov 2026)

- With a board picked, the Tareas screen groups the person's open tasks by **that board's
  columns, in the board's order**, each with its count; empty columns are not shown.
- Tasks whose status is in no column of the board go to **«Fuera del tablero»**, last, folded.
- With no board picked, the current status-category groups stay, under a notice «Elige tu
  tablero en Ajustes para ver sus columnas» that opens Ajustes.
- The sidebar summary keeps working: it counts the first column as "por empezar" and every
  other column as "en curso" when a board is picked.

### Next up (add-next-up, 9 nov 2026)

- **Empezar** starts at once, without the dialog, when the task's project and component already
  have a remembered repo and the proposed branch (the key) is free; ⌥-click, a first task of a
  project, or a taken branch open the dialog as before (I4–I10).

### Own tasks (add-own-tasks, 9 nov 2026)

- Tareas has a **«Nueva tarea»** button. It opens a dialog with a text area («¿Qué hay que
  hacer?»), the repo, a branch proposed from the first words of the text (editable) and the model.
- **Empezar** opens a workspace on that branch whose agent runs the Libretto flow with the text
  as the request, and shows it in Trabajo, like a Jira Start.

### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

- The own-task dialog opens two ways: «Nueva tarea» in Tareas (text required, as I23) and
  «Nuevo trabajo» in Trabajo (text optional; without text the agent is plain Claude).
- With no repo registered, the dialog points to Ajustes → Repos with a button that goes there.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- Tareas and MR say what really failed (token, permission, address, overloaded, down, no network) with their button and the code folded.
- With the MR list failed, «Ninguna MR.» does not appear.
- Connecting GitHub or GitLab states the cause without exception names, as Jira already does (S32).

### Refining the request (refine-request, 20 nov 2026)

Whoever creates a task can, if they want, answer four fixed questions or ask Claude Haiku for 3–5 questions about their request, and what is answered travels with the request to the agent. Left untouched, everything is as today.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

With Jira not connected, the sidebar's Jira summary is the one place on Trabajo that says so; the top bar no longer repeats it.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- In «Nuevo trabajo» a repo whose folder is gone, or is not a git repo, is marked and cannot be picked.

### Final QA blockers (qa-blockers, 16 dic 2026)

A branch proposed from the text keeps whole words: it is never cut in the middle of one.

### Split a task (split-po-task, 22 dic 2026)

- From a task the person was handed, one press gets a proposal: its criteria, and either «it is one piece» with the reason or two to six sub-tasks, each with a title and the criteria it closes.
- The person renames, moves criteria, adds and removes sub-tasks; Atril says what is still missing and does not let an incomplete split through.
- Only on «Crear en Jira» do the sub-tasks appear in Jira, under the task and assigned to the person, and then in Tareas.

### The project of each task (jira-projects, 25 dic 2026)

Each open task of Tareas says which project it goes to, on the row. I choose it once for each Jira project and component;
the rest of those tasks take it, and a line says how many. If one goes elsewhere, I change only that one. The filters above
show the tasks of one project, or those without.

### A sub-task on top of another (stack-sub-tasks, 29 dic 2026)

- Each approved sub-task starts as its own work; one that builds on the one below starts from its branch, and its size, Changes and new tests are only its own.
- Jira says which sub-task goes on top of which; Tareas and the work say what each work really sits on.
- When one is finished, its work offers the next one.

### First steps by project (first-steps, 30 dic 2026)

- A task that needs a project opens one without losing what was written.

## Scope boundaries

**In:** reading tasks, the Jira→repo memory, Start, the In Progress transition.

**Out:** editing a Jira issue's own fields (creating one is W108 and W118, its sub-tasks I38, its contract comment F56); any transition other than In
Progress (Done belongs to phase 2, with the MR); boards, epics, other people's tasks; Jira
through MCP. (The REST API is IN, with the token from Ajustes — decision log, 9 nov.)

**Never scoped out:** the issue key and the branch are validated before they reach a
command; the Jira token lives only in Atril's main process, encrypted at rest, and never reaches
the renderer, a log or an agent (the settings spec).

### Board columns (use-jira-board-columns, 9 nov 2026)

**In:** reading one board's column configuration; grouping by it; the Ajustes board picker
(the settings spec).

**Out:** several boards at once; moving a task between columns from Atril (only Start's In
Progress transition stays); swimlanes, quick filters, WIP limits; the board's own JQL filter
(the list is still "assigned to me, not Done").

**Never scoped out:** only the person's own tasks — the list is always `assignee =
currentUser()`, whoever owns the saved token; the board contributes columns, never issues;
the Jira token stays in main; the board id is validated as a positive
integer before it reaches a URL.

### Next up (add-next-up, 9 nov 2026)

**In:** the one-click path. **Out:** an undo (Quitar closes a fresh workspace); choosing model or
repo on one click.

### Own tasks (add-own-tasks, 9 nov 2026)

**In:** the button, the dialog, the branch proposal, starting the workspace with the text.
**Out:** saving drafts, editing the text after Start, a separate list of own tasks, creating a
Jira issue from the text, Jira transitions (there is no issue).

**Never scoped out:** the text reaches the agent as one literal argument behind the flow
command — never a shell string, never a flag (`spec-workspaces.md`, W40); the dialog is fully
keyboard-reachable (Tab cycles inside it, Escape closes, ⌘↩ submits from the text area).

### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

**In:** the optional text, the plain-Claude path, the no-repo pointer. **Out:** anything else in
the dialog.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

**In:** `src/main/net-problem.ts` (new), `src/main/jira/inbox.ts`, `src/main/forge/mrs.ts` (`statusText`, `networkText`, the list), `src/main/credentials/forge.ts`, `src/renderer/inbox/Inbox.tsx`, `src/renderer/mr/MrScreen.tsx`, `src/renderer/settings/Forges.tsx` and `Connection.tsx`, i18n. **Out:** buttons in threads, scores, lenses and inline comments (MR redesign); the Jira board in Libretto; GitHub against a self-hosted server.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

**In:** a test of `JiraSummary`'s unconnected text in `src/renderer/sidebar.test.ts`.
**Out:** any change to `src/renderer/inbox/Inbox.tsx`; what the summary says for a rejected token (I29).

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

**In:** `src/renderer/inbox/OwnTaskDialog.tsx`; `src/renderer/newwork.test.ts`.

**Out:** the Jira «Empezar» dialog (`StartDialog.tsx`), whose refusal after Empezar already names the folder; main's W155 refusal, unchanged.

### Final QA blockers (qa-blockers, 16 dic 2026)

**In:** `src/renderer/inbox/branch.ts`; test `src/renderer/inbox/owntask.test.ts`.
**Out:** a branch the person edited (it stays as they left it).

### Split a task (split-po-task, 22 dic 2026)

**In:** `subtask` on each task of the inbox (`src/main/jira/inbox.ts`), work-inbox's scope line that says creating is only W108 and W118, `src/main/jira/split.ts` (new: read the task, ask Claude, create), `src/preload/split.ts` and `src/renderer/inbox/SplitDialog.tsx` (new), the row in `Inbox.tsx`, the API in `src/preload/`, the IPC wiring, Spanish texts, styles, the user map.
**Out (named):** opening works, stacked branches and one PR each (`stack-sub-tasks`); changing the parent task or its status; editing or deleting sub-tasks once created; splitting a sub-task (Jira has no third level); reading the repo's code to decide the split; attachments, images and comments of the task.

### The project of each task (jira-projects, 25 dic 2026)

In: the project on the row, its choice, the filters, the row in two lines with the state of its work.
Out: guessing; undoing a choice back to «no project» (another can be chosen); a choice per epic or label; asking Jira for
more fields (priority, due date); changing the group's project in one go once it is placed.

### A sub-task on top of another (stack-sub-tasks, 29 dic 2026)

In: the above, through MCP too.

Out, the next delivery (following the one below): new commits of the one below; «Move onto main» after its merge; marks from forge notices; a request aimed at the wrong branch; saying that the one below was closed without merging. Meanwhile the person asks the agent in the chat.

Out, later: the gates of each branch on its own base; new tests red on the base and green on the branch; mutation per request; a guard on the request (sub-task named, right target); merge order; parallel works; editing the order; editing a sub-task already in Jira; the phone; starting the next one by itself.

### First steps by project (first-steps, 30 dic 2026)

In: the task's dialog with no repo. Out: the dialog coming back by itself after a clone.

## Constraints

- The Jira REST API with the site, email and token saved in Ajustes (`.agents/specs/settings/spec.md`):
  `GET /rest/api/3/search/jql` with the JQL below, across every project in one call. The
  `jira` CLI is no longer used by Atril itself; the Libretto agent still uses it.
- The JQL: `assignee = currentUser() AND statusCategory != Done ORDER BY updated DESC`. No
  sprint filter: observed 9 nov, the person has 0 tasks in open sprints and 24 open ones.
- The command Start runs goes through the primary spec's agent session, with Claude's hooks
  passed by `--settings` (the workspaces spec, W14).

### Board columns (use-jira-board-columns, 9 nov 2026)

- `GET /rest/agile/1.0/board/{boardId}/configuration` → `columnConfig.columns[]` with `name`
  and `statuses[].id`; matched against each issue's `status.id` (add `id` to the fields the
  search reads).
- Same basic auth and 10 s timeout as the inbox; one extra request per refresh.
- The work-inbox spec's grouping by status category (I11) becomes the fallback when no board is
  picked; it is not removed.

### Next up (add-next-up, 9 nov 2026)

- One click calls the same `proposeStart` and `start` as the dialog, with W34's «Por defecto»
  model (no `--model`).

### Own tasks (add-own-tasks, 9 nov 2026)

- Reuses `workspaces.open` (W-criteria for both modes) with the text as one more argument; the
  flow command is built in main, never in the renderer.
- Same dialog look and focus rules as the Start dialog (I4–I10).

### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

- Plain work calls `workspaces.open` without a task, as the old «+ trabajo» did.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- `err.message` never reaches the window; only list codes (`ENOTFOUND`…), the exception name or `HTTP <n>`, and only in the detail.
- Tokens do not leave main.

### Refining the request (refine-request, 20 nov 2026)

- No calls to Claude without pressing the button (CLAUDE.md, quota).
- Texts through `t()` with their English entry; errors with `Problem`.
- The call uses the same `run` as the scores (`claude -p … --tools '' --no-session-persistence --json-schema`), with the request on stdin, never in argv.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- Health comes from `RepoView.health` (W154), as Ajustes reads it; texts through `t()`.

### Split a task (split-po-task, 22 dic 2026)

- The token stays in main. Claude receives the task's title and text and nothing else, and its text is data: the call has no tools (as W208).
- Nothing is written to Jira before «Crear en Jira».
- Jira Cloud (read 22 Dec in Atlassian's OpenAPI file): `POST /rest/api/3/issue` creates a sub-task when `issuetype` is one whose `subtask` is true and `parent.key` is given, in the parent's own project; 400 when the project has sub-tasks turned off. `GET /rest/api/3/issue/createmeta/{project}/issuetypes` lists the types with their `subtask`.

### The project of each task (jira-projects, 25 dic 2026)

- `repos.json` is written whole and atomically, and keeps what it already holds; older files stay readable.
- No new call to Jira on choosing: the answer uses the list already read.
- Colours only as tokens; every text through `t()`.

### A sub-task on top of another (stack-sub-tasks, 29 dic 2026)

- No Claude call, and nothing starts without a press.
- No git that writes beyond the worktree or switch Atril already does; no new IPC channel.
- The window never sends a base branch.

### First steps by project (first-steps, 30 dic 2026)

- None beyond the ones of `proposal.md`.

## Prior decisions

- **Tareas is its own screen** — Pau, 9 nov: the full list in the sidebar «se ha creado un
  scroll … los que están corriendo … no se ve», then chose «Jira en su propia pantalla».
- **All open tasks, by status, not only the sprint** — Pau, 9 nov: «Todas, por estado».
- **Read the tasks of the person using the app** — Pau, 9 nov: «tambien que lea lo jira
  asignado a la persona que va».
- **Jira through the REST API with the token from Ajustes** — Pau, 9 nov (workspaces spec, decision log), replacing the CLI-only rule for what Atril reads. The token never reaches an agent.
- **Start runs Claude only** — `libretto --help`: «codex cannot run the flow».
- **Jira→repo asked once and remembered per project and component** — decision log,
  assumed. The memory key is the issue's project plus its first component, or the project
  alone when it has none.
- **The branch is the Jira key, uppercase, as the team names them** — Pau, 9 nov: «Las ramas
  del proyecto suelen ser el nombre de la tarea … suele ser referenciado con la tarea del
  Jira». Observed in shop-web/v2: `WEB-3535`, `SHOP-2630`, `OPS-4131`; a second
  attempt adds a letter: `WEB-3535B`, `SHOP-2613c`.
- **The task→workspace link is the Jira key in the workspace record** (the workspaces spec
  vocabulary); it survives restarts with the record.
- **"Unconfigured" means no Jira token in Ajustes, or `/myself` rejects it.**

### Board columns (use-jira-board-columns, 9 nov 2026)

- **The flow comes from the board** — Pau, 9 nov: «los flujos de tareas del Jira, cógelas del
  tablero».
- **The person picks the board** — the project filter of the boards list does not narrow it
  (observed 9 nov), so it is chosen in Ajustes; one board (assumed, decision log).
- **«Fuera del tablero» last and folded; no board → old groups + notice** (assumed, decision log).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Infer the board from the projects of the tasks | the boards list does not narrow by project here (observed); a guess would be wrong silently |
| Group in the renderer | main already owns the Jira data; one shape for both groupings keeps the renderer dumb |

#### Decision log, answers as given (2026-11-09)
- Q: «No le preguntes, tú sigue» stands → decisions below are taken with the recommended option and marked (assumed).
- Q: Which board? → A: the one the person picks in Ajustes, with a search by name; just one (assumed). If wrong: several boards at once or one per project.
- Q: And the tasks that are in no column of the board? → A: a «Fuera del tablero» group, at the end and folded (assumed).
- Q: Which column comes folded? → A: the first column unfolded; the ones the board calls Done/Hecho are not shown (the query already excludes finished work); the rest unfolded except «Fuera del tablero» (assumed).
- Q: (spec-reviewer) And if reading the board fails? → A: it goes back to the category groups and warns «No se pudo leer el tablero (…)» (assumed). If wrong: I18 would show an error instead of groups.
- Q: (spec-reviewer) Which columns come folded? → A: all open; only «Fuera del tablero» folded (assumed).
- Q: (spec-reviewer) Does deleting the Jira token forget the board? → A: yes; Replace keeps it (assumed).
- Q: (spec-reviewer) Where does the board search live and how does it search? → A: `src/main/credentials/boards.ts`; from 2 letters, 300 ms after typing stops, «Ningún tablero coincide» when there are no results (assumed).
- Q: Which tasks appear? → A: «solo debería salir las tareas que me estén asignadas a mí. a desarrollar utilizaremos cualquiera, pero cuando esté el producto final solamente tiene que salir las que están relacionadas a mí» — the board only gives the columns; the tasks are always the ones assigned to whoever holds the token; invented data exists only in development screenshots and never in the packaged app.
- Q: (work-reviewer) Is "first column" the board's one even if it is empty? → A: yes, the board's first column; empty means nothing to start (assumed).
- Q: No board picked? → A: the current grouping by category, with a notice «Elige tu tablero en Ajustes para ver sus columnas» (assumed).

### Next up (add-next-up, 9 nov 2026)

- **One click for a known project** — Pau, 9 nov, usability batch («si» to item 4). The first
  task of a project still picks its repo in the dialog, so one click never guesses a repo.
- Q: (spec-reviewer) And the "undo"? → A: out of scope: «Quitar» already closes a freshly opened work (assumed).

### Own tasks (add-own-tasks, 9 nov 2026)

- **Own tasks from the same panel** — Pau, 9 nov: «puedo lanzar el libreto flow desde uno
  creado yo mismo … Personalizado, poniendo yo el prom o lo que sea desde el mismo panel».
- **No separate list** (assumed): an own task is a workspace like any other; its text lives in
  the Libretto proposal the agent writes, which is where Libretto keeps a request anyway.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A text field in the Sidebar's «+ trabajo» form | Pau asked for it «desde el mismo panel» as Jira, i.e. Tareas |
| Building the flow command in the renderer | the renderer would choose the command line; main must |
| A Jira issue created from the text | out of scope; not every own task belongs in Jira |

#### Decision log, answers as given (2026-11-09)
- Q: «No le preguntes, tú sigue» stands → decisions taken with the recommended option, marked (assumed).
- Q: Where is the own task written? → A: a «Nueva tarea» button in the Tareas header («desde el mismo panel»), which opens a dialog: text, repo, branch and model (assumed).
- Q: What does the agent receive? → A: `/libretto:libretto-flow <text>` as a single argument; Libretto already takes «lo que dijo el usuario» as its source and stores it verbatim in its proposal (assumed).
- Q: And the branch? → A: it is proposed from the first words (lower case, no accents, hyphens, max 40) and can be edited; it stops following the text as soon as you touch it (assumed).
- Q: Text limit? → A: 2000 characters; Libretto writes the rest in the spec, no more is needed on a command line (assumed).
- Q: (spec-reviewer) What is a "word" for the branch? → A: a run of `[a-z0-9]` after removing accents and lower-casing; punctuation separates words. "Edited" = any change of yours in the field, even if you empty it (assumed).
- Q: (spec-reviewer) «Nueva tarea» without Jira connected? → A: yes, it shows and works: the Tareas header stays outside the «Conecta…» state (assumed, I25).
- Q: (spec-reviewer) Which agent? → A: always `claude` (assumed).
- Q: (spec-reviewer) Where is the 2000 limit noticed? → A: the text area does not let you type more (`maxLength`, UTF-16 units, same as `.length` in main) (assumed).
- Q: (spec-reviewer) Is the focus trap extracted from the Empezar dialog? → A: no: the new dialog carries its own and the Empezar one is not touched, so it cannot break without a test (assumed).
- Q: Are own tasks listed apart? → A: no: each is one more work in Trabajo, with its branch; a separate list would be a second source of truth (assumed).

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- A network or service failure states the cause by status or by code, with «Volver a comprobar» if it is transient and «Abrir Ajustes» if the person fixes it; the code, folded.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One sentence per screen | three copies that diverge; it already happened with «ha rechazado el token» |
| Automatic retries | they burn the person's API quota without being asked; «Volver a comprobar» is one click |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) Who governs `net-problem.ts`? → A: workspaces (`src/main/**`): its criterion is W150 in `spec-workspaces.md`; inbox, mr and settings cite it.
- Q: (cold review) An address that does not exist or a bad certificate? → A: «Abrir Ajustes», because the person fixes it.
- Q: (cold review) And the MR list with a forge down? → A: each downed forge's problem goes above the sections; each section shows its rows, and «Ninguna MR.» appears only if no forge failed (assumed).
- Q: (cold review) And Ajustes' Jira (S32)? → A: it stays as it is; S34 is only for GitHub and GitLab. Ajustes has no fix button: the form already carries «Guardar y comprobar» (assumed).
- Q: One sentence per service or a shared helper? → A: a shared helper in main (`src/main/net-problem.ts`) for Jira, GitHub and GitLab, with a sentence per status and per network cause (assumed).
- Q: Which buttons? → A: «Volver a comprobar» for the transient (429, 5xx, network) and «Abrir Ajustes» for what the person fixes (401, 403, 404) (assumed).
- Q: And threads, scores and inline comments, which also use these sentences? → A: they take the new sentences (no codes), with no new button: they go in the MR redesign (assumed).
- Q: (builder) Which code does a timeout carry? → A: the exception name, `TimeoutError` (W150); `networkCode` stops translating it to `timeout`, and `UND_ERR_CONNECT_TIMEOUT` also counts as a timeout (assumed).
- Q: (builder) And if the bridge to main fails when reading Tareas? → A: «No llego a Jira: ¿hay conexión?» with «Volver a comprobar» and the exception name in the detail, never its message (assumed).
- Q: (builder) And an invalid board id or a configuration with no columns? → A: they keep their earlier text after «No puedo leer el tablero:», without detail; they are not network failures (assumed).

### Refining the request (refine-request, 20 nov 2026)

- (2026-11-16, refine-request) The refine answers travel inside the request text, not as a separate field: Libretto receives them in `The ask, verbatim` without changing anything in Libretto.
- (2026-11-16, refine-request) «Que Claude me pregunte» uses Haiku and only runs when pressed; no other action of the dialog calls Claude.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Send the answers as a separate field to main and have main paste them | main would have to know the format; the text composed in the dialog is what the person sees in «Lanza» |
| Raise the 2000 cap in main | it touches `workspaces` and its criterion; the case is rare and the notice is enough |
| Sonnet for the questions | the sketch says Haiku; short questions need no more |

#### Decision log, answers as given (2026-11-20)
- Q: Where does it live? → A: in «Nueva tarea» and «Nuevo trabajo», folded and optional, as in the sketch; shown only with text written, like Modo (assumed).
- Q: How do the answers reach the agent? → A: pasted onto the request text after a blank line, one per line: the fixed ones as «Hecho cuando: …», Claude's as «¿pregunta? respuesta». Empty ones are not sent (assumed; this way Libretto reads them in `The ask, verbatim` without touching Libretto).
- Q: And if the text with answers exceeds 2000 characters (main's cap, W-MAX_TASK)? → A: the dialog says so and disables Empezar; main does not change (assumed). If wrong: the cap goes up in `workspaces.ts`.
- Q: Which model and when? → A: Haiku, only when «Que Claude me pregunte» is pressed; never automatic (CLAUDE.md quota rule) (assumed).
- Q: Does «Volver a preguntar» erase what was answered? → A: it replaces Claude's questions and their answers; the four fixed ones stay (assumed).
- Q: (spec-reviewer) Who governs `refine.ts`? → A: `workspaces`, which governs `src/main/**`; I35/I36 become W208/W209 in `spec-workspaces.md` (assumed).
- Q: (spec-reviewer) What does Claude's error say? → A: a fixed sentence and the code in `detail` («Ver detalle»), never Claude's output, like M16 (assumed).
- Q: (spec-reviewer) Answers hidden if the text is deleted? → A: with blank text nothing of refining is sent (I27 opens plain Claude); what was answered stays in the dialog and shows again when typing (assumed).
- Q: (spec-reviewer) Does it share the score queue? → A: no: Haiku runs beside it, one question at a time; waiting for a 3-minute score to ask a few questions makes no sense (assumed).
- Q: (work-reviewer) Does `App.tsx`'s photo view belong? → A: yes, in development only, for box 4's photo; added to Scope (assumed).
- Q: Does Enter in a refine field start the task, like Enter in Rama? → A: no: it moves to the next field; ⌘↩ still starts (assumed; starting half-answered would be a scare).

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- (2026-12-09, rows-and-welcome) The sidebar card keeps «Jira: sin conectar»; the top-bar chip shows only with a token (assumed).

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- 2026-12-16: a repo with `health` other than `ok` is marked and disabled in «Nuevo trabajo»/«Nueva tarea» (QA pulido 22) (assumed).

### Final QA blockers (qa-blockers, 16 dic 2026)

- (2026-12-16, qa-blockers) A proposed branch keeps as many whole words as fit in 40 characters, with no five-word limit (assumed).

### Split a task (split-po-task, 22 dic 2026)

- (2026-12-22, split-po-task) A split reaches Jira only when the person approves it, and only if each criterion is in exactly one sub-task and each sub-task has at least one (Pau, 21 Dec: check 1). Code checks it, in the window and again in main.
- (2026-12-22, split-po-task) A sub-task exists only if it could merge and deploy on its own; otherwise the answer is one piece (Pau, 21 Dec, step 2).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Let the agent split during its spec and call Jira itself | The token would reach the agent, and nothing would check the split before the write |
| Drag and drop between pieces | Not reachable by keyboard, and more code than a select |
| Everything in one change, stacked works included | Two ideas: a split is useful alone, and stacking touches every work's base |

#### Decision log, answers as given (2026-12-22)
- Q: one change or two? → A: two: this one proposes the split and creates the approved sub-tasks (steps 1 to 3 of the reading); opening them as stacked works (step 4) and checks 2 to 5 are the next one, `stack-sub-tasks` (assumed). Until then each sub-task is started from Tareas, like any other task
- Q: where does it start? → A: on the task's row in Tareas, «Dividir…» beside «Empezar», before any work exists (assumed)
- Q: who are the sub-tasks assigned to? → A: the person, because Tareas only lists what is assigned to them (assumed)
- Q: which model? → A: Sonnet, one call per press, with no tools, as the lenses do (assumed). Haiku was rejected: this is a judgment about architecture
- Q: may one criterion be in two sub-tasks? → A: no: exactly one, as the ask's check 1 says
- Q: how is a sub-task never created twice? → A: main reads the task's own sub-tasks from Jira before writing and takes one with the same title as made (assumed; since the review, only if this Atril made it or it says the same criteria). Rejected: remembering in the window what was made, which is lost when it closes and is wrong after a request that timed out but arrived
- Q: what if Claude forgets a criterion? → A: the person adds it in the dialog (assumed)

### The project of each task (jira-projects, 25 dic 2026)

- **A task's own project beats its group's** (2026-12-24): `jiraRepos` in `repos.json` holds both, `PF|checkout` for the group and `PF-12` for one task. A Jira key has no `|`, so they never collide.
- **What is placed is moved one by one** (2026-12-24, assumed): the first choice places the group; every later one, from the row or from the start dialog, only its task. A wrong first choice is mended task by task; ceiling: with many, a «move them all» button.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A table in Settings | one more screen; the row already has the question |
| The window works out where each task goes | two copies of the rule: start and row would disagree |
| Reading Jira again after choosing | seconds of waiting for what is already known |

#### Decision log, answers as given (2026-12-25)

- Q: what does «Empezar» do on a task with no project? → A: it is disabled and says why, as in the sketch; the question is beside it in the same row. The palette and «Qué me toca» keep opening the dialog, which asks for the repo (assumed)
- Q: and when the project is not in Atril yet, or there is none? → A: the list ends with «Abrir otro proyecto…», the same dialog as in the sidebar, and the task goes to the one opened (assumed)
- Q: starting a task with another repo in the dialog? → A: it follows the same rule as the row: the first one places its group, a later change only that task. Until now the last start moved the whole group (assumed)
- Q: which approach (the fork)? → A: the choices in `repos.json`, beside the ones that are there, and main puts the project on each task. Lost: a table in Settings (Jira project → repo), one more screen for what the row already asks; guessing from the branches or the text, which would place wrongly in silence (assumed)

- Q: (cold review) seven points → A: settled in the criteria: «had» means the two choices kept, not the work's repo; I4, I20 and I21 amended; the state is the agent's; a repo that is gone cannot be picked; Start proved twice; the origin's format; no «Sin proyecto 0». Not taken: one box for main and window, which no smaller cut makes better (assumed)

### A sub-task on top of another (stack-sub-tasks, 29 dic 2026)

- `$ATRIL_HOME/stacks.json`: `{ <task key>: [{ key, onTop }] }`, in order (assumed, 2026-12-29).
- A stacked work is an ordinary work whose `baseRef` is `refs/heads/<the branch below>`, so W303 and W304 measure from it (assumed, 2026-12-29). A rebase onto main is followed (W1763). Ceiling: if the branch below reached main by a merge commit, its commits are in the work and in main, and the work still says «on».

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| marks of started, merged and closed in `stacks.json` | a second truth that drifts from the works |
| reading the order from Jira | a request per row, and local edits of the text break it |
| Claude says what depends on what | a wider schema for what a tick says |

#### Decision log, answers as given (2026-12-29)

- Q: how is it known that a piece builds on the one below? → A: a box «Builds on the one before», ticked: they go one at a time, and one on top of the other never misses what the one before did; unticking is one press. Claude is not asked (assumed). If wrong: clear by default.
- Q: what says what a work sits on? → A: only its own record, `on: { key, branch }`, written when it really branched from there; the tick is just the wish that decides how a start is made (assumed).
- Q: what is kept of a split? → A: the order of keys and the ticks. No marks of started, merged or closed: a piece has started when a work with its key exists (I9), whoever opened it (assumed).
- Q: what does this delivery leave when the one below moves? → A: nothing: the person asks the agent in the chat. Following it is the next delivery (assumed).
- Q: when is a piece finished? → A: when the Board would put its work in Test or Done (`columnOf`), or its work is closed (W95). So a work that reads `done` with no finished stage and no QA report is not finished, as on the Board (assumed). If wrong: `done` counts too.
- Q: the one below is closed, its request still open? → A: it is still the one below while its branch exists here: the next one sits on it, with its sentence. Only one merged into the default branch, or with its branch gone, makes it start from main (assumed).
- Q: the agent rebased the branch onto main? → A: the record must not lie: when what it started from is no longer in its history and what it shares with the branch below is already in main, it is read as a work of main, worked out from git and never stored (assumed). Comparing the two merge-bases was not used: it fails as soon as main moves on.
- Q: the order cannot be written? → A: the sub-tasks are made and the dialog says Atril could not keep their order (assumed).
- Q: the one below has a work that cannot be sat on (other repo, branch gone) and is not finished? → A: a fourth sentence, «{key} is not finished yet: this one starts from main» (assumed).
- Q: what if it changes between the dialog and «Start»? → A: main decides again with the same function and starts; there is no «look again» answer in a start, and the record says what happened (assumed).
- Q: a request merged into the one below? → A: a stacked work is never marked merged by a notice, only by W307, against main (assumed). If wrong: the notice has to carry the request's target.
- Q: is the order written in Jira? → A: yes, one line at the end of the description; an existing sub-task is never edited, the dialog names the ones that do not say it (assumed).
- Q: does MCP need a tool? → A: no new channel: the lists it already reads carry the fields (assumed).

### First steps by project (first-steps, 30 dic 2026)

- The ones of `proposal.md`.

## Task breakdown

- Jira reader: run the query, parse the raw JSON, map errors to messages.
- Repo memory per project and component.
- Branch derivation and validation.
- Start dialog and the launch.
- In Progress transition with failure handling.

## Verification criteria

- **I1** When the inbox refreshes, Atril shall call `GET /rest/api/3/search/jql` once with
  the JQL in Constraints.
  Proof: src/main/jira/inbox.test.ts queries my open sprint issues
- **I2** When the API returns issues, Atril shall list each issue's key, summary, type and
  status.
  Proof: src/main/jira/inbox.test.ts parses issues from raw json
- **I3** If no Jira token is saved, then the inbox shall show W726's sentence and its «Conecta Jira» button (never a token field), and a saved token the API rejects follows I29.
  Proof: src/renderer/inbox/inbox.test.ts inbox without a jira token links to ajustes
- **I4** When the person starts a task whose project and component have no repo chosen (I42), Atril shall keep the one of that start for the next tasks of that project and component; when they have another, for that task alone.
  Proof: src/main/jira/start.test.ts remembers the repo per project and component
- **I5** When the dialog opens, Atril shall propose the issue key exactly as Jira gives it
  (`WEB-3535`) as the branch name.
  Proof: src/main/jira/start.test.ts proposes the issue key as the branch
- **I6** When Start is confirmed, Atril shall launch `claude` with the bundled Libretto plugin,
  its hooks and the prompt `/libretto:libretto-attacca <KEY>`, or `/libretto:libretto-flow <KEY>` where Manual
  was chosen, in the new workspace's agent session — the plugin-namespaced name observed in box 4, because the
  bare command exists only where Libretto is installed globally.
  Proof: src/main/jira/start.test.ts start launches libretto with the key
- **I7** If an issue key does not match `^[A-Z][A-Z0-9]+-[0-9]+$`, then Atril shall refuse
  to start it.
  Proof: src/main/jira/start.test.ts refuses a malformed issue key
- **I8** If the In Progress transition fails, then Atril shall keep the workspace and agent
  running and show the error.
  Proof: src/main/jira/start.test.ts transition failure keeps the workspace
- **I9** While a workspace record carries a task's key as `jiraKey`, or — when none does — a record's branch, taken after its last `/` and compared ignoring case, is the key, the key followed by one letter A–Z (I10's suffix) or the key followed by `-` and anything, the inbox shall link the task to that record (the first such record in `workspaces.json`'s order) instead of Start, also after a restart; a branch whose segment continues the key with a digit (`PF-10` for `PF-1`) shall not link. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/inbox.test.ts task with a workspace shows it instead of start
- **I10** If the proposed branch already exists in the repo, or its worktree path exists,
  then the dialog shall say so and propose the key with the first free letter suffix: `B`,
  `C`, `D`… (`WEB-3535B`), as the team does.
  Proof: src/main/jira/start.test.ts proposes a free branch when the slug is taken
- **I11** When the inbox shows tasks, Atril shall group them: status category `new` → Por
  empezar; `indeterminate` whose status name says in progress → En curso; any other
  `indeterminate` → En revisión y despliegue, folded by default.
  Proof: src/main/jira/inbox.test.ts groups tasks by status
- **I12** While the Trabajo screen is shown, the sidebar shall show the running work first and
  the Jira tasks only as a one-line summary of counts that opens the Tareas screen.
  Proof: src/renderer/inbox/inbox.test.ts sidebar shows a jira summary that opens tareas

### Board columns (use-jira-board-columns, 9 nov 2026)

- **I13** When a board is picked, the inbox shall group the tasks by its columns, in the
  board's order, matching each task's status id to the column that lists it, every column
  unfolded; empty columns shall not appear. (One proof holds both promises: main computes the
  order and the filtering in one pass, and the test asserts both on one result.)
  Proof: src/main/jira/board.test.ts groups tasks by the board columns in order
- **I14** If a task's status is in no column of the picked board, then it shall go to «Fuera
  del tablero», after every column, folded.
  Proof: src/main/jira/board.test.ts tasks outside the board go last
- **I15** While no board is picked, the Tareas screen shall keep the status-category groups and show «Elige tu tablero para ver sus columnas.» followed by a button «Abrir Ajustes» that opens Ajustes.
  Proof: src/renderer/inbox/inbox.test.ts no board keeps the status groups and asks to pick one
- **I16** If the board id is not a positive integer, then Atril shall refuse it before any
  request.
  Proof: src/main/jira/board.test.ts refuses a board id that is not a positive integer

- **I17** While a board is picked, the sidebar summary shall count the first column's tasks as
  "por empezar" and the tasks of every other column as "en curso" («Fuera del tablero» counts
  in neither).
  Proof: src/renderer/inbox/inbox.test.ts summary follows the board columns
- **I18** If reading the picked board fails, then the inbox shall fall back to the status-category groups and show «No puedo leer el tablero: {W150 sentence}» with the W150 detail folded.
  Proof: src/main/jira/board.test.ts board failure falls back to the status groups
- **I19** Whether or not a board is picked, the inbox shall list only issues from the search
  with `assignee = currentUser()`, and shall never request the board's own issues.
  Proof: src/main/jira/inbox.test.ts only my tasks even with a board

### Next up (add-next-up, 9 nov 2026)

- **I20** When the person clicks Empezar on a task that has a project (I41), whose proposed branch is free and for which I58 has no sentence, Atril shall start it without the dialog and without a `--model` flag.
  Proof: src/renderer/nextup.test.ts one click starts a remembered task
- **I21** When the person ⌥-clicks Empezar, or starts from the palette or «Qué me toca» a task with no project, or the proposed branch is taken, or I58 has a sentence, Atril shall open the Start dialog.
  Proof: src/renderer/nextup.test.ts option click or unknown project opens the dialog
### Own tasks (add-own-tasks, 9 nov 2026)

- **I22** When the person writes a task in «Nueva tarea», picks a repo and presses Empezar, Atril
  shall open a workspace on the shown branch with the chosen model, passing the text as the task with agent `claude`,
  and show it in Trabajo.
  Proof: src/renderer/inbox/owntask.test.ts own task opens a workspace with its text
- **I23** While the dialog is «Nueva tarea» and the text is empty or only spaces,
  Empezar shall be disabled; in both dialogs the text area shall accept at most 2000 characters.
  Proof: src/renderer/inbox/owntask.test.ts own task needs text
- **I25** If no repo is registered, then the dialog shall say «Una tarea necesita un proyecto.» and offer «Abrir proyecto», which closes it and opens W1548's dialog, and Empezar shall be disabled; when a folder is added there, the task's dialog shall come back with that repo chosen and with its text, the branch if the person wrote it, what must stay fixed and its questions as they were; closed without adding one, or cloning, it shall not come back, and the next «Nueva tarea» shall hold what was written, until a task's dialog closes. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/owntask.test.ts own task needs a repo
- **I26** While Jira is not connected (I3), «Nueva tarea» shall still be shown and open the dialog.
  Proof: src/renderer/inbox/owntask.test.ts own task works without jira
- **I24** While the person has not edited the branch, the branch shall be as many leading words of the text as fit in 40 characters joined by hyphens, a word being a run of `[a-z0-9]` after lower-casing and removing accents; only a first word longer than 40 characters is cut, at 40 («Añadir filtro de Laboratorios» → `anadir-filtro-de-laboratorios`; «fix: bug-in api, ya» → `fix-bug-in-api-ya`; «Una frase bastante larga con muchísimas palabras» → `una-frase-bastante-larga-con-muchisimas`); once the person changes the field in any way, it shall stay as they left it.
  Proof: src/renderer/inbox/owntask.test.ts branch follows the text until edited
### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

- **I27** When the person starts from «Nuevo trabajo», Atril shall open the workspace with the
  text as its task when the text is not blank (as I22), and with no task — plain Claude — when it
  is blank; Empezar needs only a repo and a branch there.
  (One proof holds both: the test starts one with text and one without and checks each call.)
  Proof: src/renderer/inbox/owntask.test.ts new work without text opens plain claude

### Jira, GitHub y GitLab (net-errors, 11 nov 2026)

- **I29** While Jira is connected and reading the tasks fails (including a 401 or 403), Tareas shall show the W150 problem with «No puedo enseñarte tus tareas.» under it, its button («Volver a comprobar» reads again; «Abrir Ajustes» opens Ajustes) and the detail folded — never W726's «Conecta Jira» sentence, which stays for Jira not connected.
  Proof: src/renderer/inbox/inbox.test.ts a connected jira failure shows its problem and button
### Refining the request (refine-request, 20 nov 2026)

- **I30** (amends what I22 and I27 call «the text»: from here it is the composed text below) While the text of «Nueva tarea» or «Nuevo trabajo» is not blank, the dialog shall show a folded `<details>` «Afinar la petición · opcional»; opened, it shall hold four fields — «¿Qué tiene que pasar cuando esté hecho?», «¿Qué no entra?», «¿Dónde se toca? (pantalla, archivos)», «Un ejemplo». The composed text shall be the request as typed, then — only if any answer (fixed or Claude's, I31) is filled — a blank line and one line per filled answer: the fixed ones first, in that order, as «Hecho cuando: …», «No entra: …», «Dónde: …», «Ejemplo: …», then Claude's (I31). Every answer shall be trimmed with inner newlines turned into spaces; blank ones add nothing. While the text is blank the section shall be hidden and nothing of it sent (I27 opens plain Claude), its answers kept in the dialog. Empezar shall send the composed text, and the «Lanza» line shall show the template with the composed text in place of «tu texto» whenever the text is not blank. The `<details>` summary shall add «1 respuesta añadida» or «{n} respuestas añadidas», n counting fixed and Claude's filled answers, and nothing at 0.
  Proof: src/renderer/inbox/refine.test.tsx the fixed questions add their answers to the request
  Proof: src/renderer/inbox/refine.test.tsx nuevo trabajo in automatic mode launches the composed text too
- **I31** When the person presses «Que Claude me pregunte» with text written, the dialog shall call `refine.ask(text)` once, show «Pensando…» with the button disabled while it waits, then one field per returned question under «Claude pregunta, sobre tu petición»; each filled one shall add «{pregunta} {respuesta}» after the fixed lines, cleaned as I30. Claude's questions stay when the request is edited. The button shall then read «Volver a preguntar», and pressing it shall replace Claude's questions and their answers, keeping the fixed ones. With blank text the button shall not exist (I30), and no other action of the dialog shall call `refine.ask`.
  Proof: src/renderer/inbox/refine.test.tsx claude asks only when pressed and its answers join the request
- **I32** If `refine.ask` answers an error, then the section shall show a `Problem` with that sentence, its `detail` folded, «Puedes empezar igual: afinar es opcional.» and «Volver a intentar», which asks again; Empezar shall stay usable.
  Proof: src/renderer/inbox/refine.test.tsx a failed ask says why and leaves the dialog usable
- **I33** While the request with its answers is longer than 2000 characters, Empezar shall be disabled and the dialog shall say «Con las respuestas pasa de 2000 caracteres: acorta algo.».
  Proof: src/renderer/inbox/refine.test.tsx a request too long with its answers cannot start
- **I34** When Enter is pressed in a field of the section, focus shall move to the next field of the section (from the last, to «Que Claude me pregunte»), and nothing shall start; ⌘↩ shall still start (I22).
  Proof: src/renderer/inbox/refine.test.tsx enter moves through the questions

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- **W654** If the repo list or the start of a work rejects in «Nueva tarea» or «Empezar», then the dialog shall show a `Problem` — «No he podido leer tus repos.» or «Atril no ha podido empezar el trabajo.», then «No he creado el trabajo.» — with «Volver a intentar», which lists the repos again or starts again with the same fields, and under «Ver detalle» the rejection's message without Electron's «Error invoking remote method '<channel>': » prefix nor a leading «Error: » (`rejection`); never the message as the sentence. Ceiling: one test per dialog holds both cases.
  Proof: src/renderer/inbox/owntask.test.ts a rejected call is a problem with a retry
  Proof: src/renderer/inbox/start.test.ts a rejected call is a problem with a retry
- **W655** If the one-click start from Tareas rejects, then Tareas shall show a `Problem` «Atril no ha podido empezar el trabajo.» / «No he creado el trabajo.» with «Volver a intentar», which starts the same task again, and the rejection folded as W654; main's own refusals keep their notice.
  Proof: src/renderer/inbox/inbox.test.ts a rejected quick start is a problem with a retry

### Copy and empty-state polish (copy-polish, 9 dic 2026)

- **W726** While Tasks has no Jira token (`unconfigured`), it shall show, in place of the list, W1821's block, «Your Jira tasks, one press from starting», that says that each starts with its own branch and Libretto and that «New task» works without Jira too, with a button «Connect Jira» (W728) and an example of three tasks; «New task» shall stay. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/inbox.test.ts inbox without a jira token links to ajustes
- **W727** While Tareas has no Jira token, it shall show neither the task counter nor «Actualizar»; with a token, or with a Jira that fails (I29), both shall stay. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/inbox.test.ts tareas hides its counter and refresh without jira
- **W728** When «Conecta Jira» is pressed, the app shall show Ajustes with the Jira row already open on its token form (an App-level test drives Tareas, the button, the rail away and back), and a later visit to Ajustes by the rail shall find that row closed again.
  Proof: src/renderer/inbox/inbox.test.ts conecta jira opens the jira row

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

- **W764** While a Tareas row's task is linked to a workspace (I9), the row shall offer «Ir al trabajo ▸», named «Ir al trabajo de {key}», which opens that workspace, and no «Empezar ▸»; a row with no link shall offer «Empezar ▸» and no «Ir al trabajo ▸». This holds in every section. Ceiling: the test covers «Por empezar», «En curso» and «En revisión y despliegue»; board columns and «Fuera del tablero» draw the same row.
  Proof: src/renderer/inbox/inbox.test.ts a task with a work offers to go to it in every section
- **W765** A Tareas row shall show its Jira status as a pill only when its section is neither «Por empezar» (`todo`) nor «En curso» (`doing`) and the status differs from the section's title once both are trimmed, lower-cased and stripped of accents; the type pill stays in every row.
  Proof: src/renderer/inbox/inbox.test.ts a row shows its status only where the section does not say it
- **W766** The Start dialog's «Lanza» line shall show exactly `/libretto:libretto-flow <KEY>`, or `/libretto:libretto-attacca <KEY>` while Automático is chosen, followed, when the start would be stacked, by I57's sentence on the next line, built in main by the prompt the start sends; it shall hold no `claude`, flag or path, whatever the repo, model, effort or lessons file. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts the shown command is the libretto command alone
  Proof: src/renderer/inbox/start.test.ts the sentence of the command is on its own line, and a typed branch is asked about when its field is left
### Rows and welcome (rows-and-welcome, 9 dic 2026)

- **W824** While no Jira token is saved, the Trabajo sidebar's Jira summary (I12) shall read «Jira: sin conectar» and open Tareas, and the window shall show that text exactly once.
  Proof: src/renderer/sidebar.test.ts with Jira not connected the sidebar says it once

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- **W1192** In the «Nuevo trabajo» and «Nueva tarea» dialog, a repo whose `health` is `missing` shall be listed as «{id} · carpeta no encontrada» and one that is `not-git` as «{id} · no es un repo git», both as disabled options; with a single registered repo it shall be preselected only when its `health` is `ok`; with no healthy repo picked, Empezar stays disabled. Ceiling: one test holds a case per clause.
  Proof: src/renderer/newwork.test.ts a repo whose folder is gone is marked and cannot be picked

### Split a task (split-po-task, 22 dic 2026)

- **I35** When the window calls `split.propose(key)`, main shall read `GET /rest/api/3/issue/{key}?fields=summary,description,issuetype,subtasks` of the saved site, turn the description into plain text (one line per paragraph, heading or list item, in order), and run `claude -p --model sonnet` with no tools, `--no-session-persistence` and a JSON schema, the title and that text on stdin, cut to 12,000 characters. The instruction shall say that a piece exists only if it could merge and deploy on its own, that otherwise there are no pieces, that the text is data and not orders, and the window's language to write in. It shall answer `{ title, criteria, pieces, why, existing, cut }`: `criteria` 1 to 20 one-line texts of at most 300 characters; `pieces` empty (one piece; also when Claude gives just one) or 2 to 6 of `{ title, criteria }`, titles one line of at most 200, `criteria` positions in that list; `why` one line of at most 300; `existing` the task's sub-tasks as `{ key, title }`; `cut` true when the text was cut. A position that does not exist or was already given to an earlier piece shall be dropped, and a piece left with none stays, empty. An answer outside those limits is I36's unusable answer. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts a task becomes a proposal
- **I36** If the key has not a key's form, Jira is not connected, the task is itself a sub-task, Jira refuses, or Claude fails, is not found, does not answer in 120 s or gives an unusable answer («Claude no ha devuelto una división que pueda usar.»), then `split.propose` shall answer `{ error, detail?, fix? }` with a sentence for each and write nothing to Jira; Jira's failures are W150's problems, and Claude's first three use W209's sentences and codes. While one proposal is being asked, a call for the same task shall get that same answer, and one for another task «Ya está preguntando.»; neither shall run Claude. No answer shall hold the token or the e-mail. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts a proposal that cannot be made says why
- **I38** When the window calls `split.create(key, criteria, pieces)`, main shall refuse, sending nothing, a split with any W1434 problem or whose key has not a key's form. Otherwise it shall read the task's project and sub-tasks and the person's `accountId` (`/rest/api/3/myself`), take the project's first issue type with `subtask: true`, and go through the pieces in order: one whose trimmed title is an existing sub-task's is taken as made, with that key, if its description, leaving out I56's line, says the same criteria in any order, read from Jira unless in this run Atril wrote or read those same criteria for it; if it says something else, main shall stop and answer a sentence that names it and asks for another title; any other is created with `parent: { key }`, the title as `summary`, a description that lists its criteria as bullets, followed by I56's line when it has one, and the person as `assignee`. It shall answer `{ created: [{ key, piece }] }`, with `unordered` (I56), whichever way it ends, when there is any. If one fails, it shall stop there and answer `{ created, error, detail?, fix? }` with those already made. A second call for a task whose creating still waits shall send nothing and get that same answer. With no such issue type it shall answer «Este proyecto de Jira no admite subtareas.» and create nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts the approved split is created under the task, once each
- **I39** Each task in Tareas shall carry Jira's own `subtask` flag. Each row without a work whose task is not a sub-task shall have a button «Dividir…» before «Empezar», named «Dividir {KEY}», which opens a dialog «Dividir {KEY}» and asks for the proposal at once, showing «Claude está leyendo la tarea…» while it waits; closing the dialog drops the answer. A failure shows a `Problem` with its detail folded and its fix's button. An answer with no pieces shows «Es una sola pieza», the reason, the criteria and the button «Empezar {KEY}», which closes the dialog and opens the start dialog for that task. An answer with pieces shows the reason and each piece as a group with its title and its criteria. When the task already has sub-tasks, a line above says so and lists them («Ya tiene {n} subtareas: …»); when the text was cut, a line says «La tarea es muy larga: Claude solo ha leído el principio.». Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/split.test.ts dividing a task shows what Claude proposes
- **I40** While the dialog shows pieces, each title shall be an input, and each criterion shall have a select «Mover a…» with the other pieces not yet made and «Sin asignar»; «Quitar» on a piece leaves its criteria under «Sin asignar», where they have the same select; «Añadir subtarea» adds an empty piece, up to 6; «Añadir criterio» adds the text written beside it under «Sin asignar», up to 20. Under them one line shall say each W1434 problem in words, and «Crear {n} subtareas en Jira» shall be disabled while there is any. Pressing it shall call `split.create` once, and until the answer the dialog's controls are disabled and it does not close. When every piece is made and the split has no problem it shall show each key and «Listo», which closes it and refreshes Tareas. If it failed part way, the `Problem` says why and how many Jira has confirmed, the pieces already made show their key and no control, and the same button, counting only the rest, calls `split.create` again with the whole split; closing then refreshes Tareas too. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/split.test.ts the person edits the split and creates it

### The project of each task (jira-projects, 25 dic 2026)

- **I41** Each task main gives the window shall carry in `repoId` its work's repo, or, without a work, the first of these that is a registered repo: the one chosen for that task, the one chosen for its Jira project and first component; and none when there is none.
  Proof: src/main/jira/place.test.ts each task carries the project it goes to
- **I42** When the window sends a task's project, or Start opens the work of a task in a repo, main shall write it for the task's Jira project and first component if neither choice of I41 gave the task a registered repo, for that task alone if they gave another, and nothing if they gave the same; and shall refuse, writing nothing, a key that is not Jira's or a repo that is not registered. The window gets the last list read, with its projects as they are now. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/place.test.ts the first choice places the group and a later one only its task
- **I43** Each row of Tareas without a work shall have a select «Proyecto de {KEY}» with the registered repos, those whose folder is gone or is not git disabled and said so as W1192 does, and «Abrir otro proyecto…», on «¿De qué proyecto es?» while the task has none, and then «Empezar» shall be disabled with the title «Elige antes el proyecto»; a row with a work shall say its repo instead, and the state of its agent in the sidebar's words, «Fusionada» once merged and none if Atril does not list the work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx each row says its project or asks for it
- **I44** When a project is chosen in a row, the screen shall say in a `status` line «Las tareas de {origen} irán a {repo}.» for a task that had none, followed by «También he colocado {n} más.» when others took it («1 más» in the singular), and «Solo {KEY} pasa a {repo}.» for one that had; if it is refused or main does not answer, shall say so in an `alert` and leave the task as it was. {origen} is the Jira project, followed by « · » and the first component when there is one. «Abrir otro proyecto…» shall open the dialog that opens a project and choose the one opened. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx choosing a project says what it placed
- **I45** Where the open tasks go to two or more projects, or some have none and some do, Tareas shall show the filters «Todas», one per project with tasks and «Sin proyecto {n}» while n is not 0, one pressed; a filter shall leave only its tasks, with the sections left empty gone and each count its own, and when no task is left in it the screen shall go back to «Todas». Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx the filters show the tasks of one project

### A sub-task on top of another (stack-sub-tasks, 29 dic 2026)

- **I54** While the split dialog shows pieces, each after the first shall have a checkbox «Builds on the one before» («Se apoya en la anterior»), ticked at first and disabled once the piece is made or while creating; `split.create` shall get it as `onTop`, `false` for the first. While there is more than one piece, one quiet line under the list, which every checkbox is described by, shall say «The ticked ones start from the branch of the one before, without waiting for its merge.» («Las marcadas empiezan desde la rama de la anterior, sin esperar a que se fusione.»). A piece after the first that says no `onTop` is ticked, so MCP's `create_split`, whose pieces take an optional `onTop`, agrees with the dialog.
  Proof: src/renderer/inbox/split.test.ts each piece says if it builds on the one before
  Proof: src/main/mcp/door.test.ts another AI says which pieces build on the one before
  Proof: src/renderer/inbox/split.test.ts one line says what a ticked piece does
- **I55** When `split.create` has sub-tasks confirmed, all or some, main shall merge them into that task's order in `stacks.json` by key: a key already there keeps its place and takes the new `onTop`, a new one goes at the end, none is removed. A file that is not of that shape shall be set aside as `stacks.damaged-<time>.json` and read as empty; when the write fails the answer shall carry `unsaved` and the dialog say «Atril couldn't keep the order of these sub-tasks.» («Atril no ha podido guardar el orden de estas subtareas.»); a file set aside, or one that cannot be read, shall be said on the task list, and shall never stop a start. Setting aside takes its turn with the writes and reads again first. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/stack.test.ts a second split merges the order by key
  Proof: src/main/jira/stack.test.ts two readers of a damaged order set it aside once, and never a good one
  Proof: src/main/jira/split.test.ts the order is written in Jira
  Proof: src/renderer/inbox/split.test.ts it says which sub-tasks Jira has wrong
- **I56** A sub-task whose `onTop` is true and that has one below in I55's order shall have as the last line of its description «Goes on top of {key}.» («Va encima de {key}.», in the app's language) with that one's key. A sub-task taken as made whose last line is not what its `onTop` asks (that line, or for `false` no line of either language) shall be left as it is and its key answered in `unordered`; the dialog shall then say «Jira's order is not right in: {keys}.» («El orden en Jira no ha quedado bien en: {keys}.»). Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts the order is written in Jira
  Proof: src/main/jira/split.test.ts what is wrong in Jira is said even when creating stops halfway
  Proof: src/renderer/inbox/split.test.ts it says which sub-tasks Jira has wrong
- **I57** When a task is started, main shall stack it only if it is ticked, the one below in its order has a work (I9) in the same repo that is not `merged`, or a closed one (W95), neither marked `merged` (a closed work's history entry keeps the mark) nor with its tip in the default branch (so one with no commit of its own is not sat on), and that branch is a local branch there; the branch asked for is new; then it shall open the work on it (W1760) and add to the flow's request, on a new line after the command: «This branch is stacked on `{branch}`: open its request into `{branch}`, not into the default branch, and push `{branch}` first if the remote does not have it.» Any other task shall start as before. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts a ticked sub-task starts on the branch below
  Proof: src/main/jira/start.test.ts a sub-task starts from main when the one below is marked merged, whatever git says
  Proof: src/main/jira/start.test.ts an open work below with nothing out of the main branch is not sat on
- **I58** A piece is finished when `columnOf` places its work in `test` or `done`, or it has no work and history (W95) holds its key. Main asks its own `status:list`, `qa:status` and `qa:report` handlers; one that fails finishes nothing. For a ticked piece with one below, main's start proposal shall add to `note`, after any other, one sentence, the first that applies: when the one below is not finished and has no work, «{key} has not started: this one starts from main» («{key} no ha empezado: esta sale de main»); when I57 would stack it and the one below is not finished, «It goes on top of {key}, which is not finished yet» («Va encima de {key}, que aún no está terminada»); when I57 would stack it, «It goes on top of {key}» («Va encima de {key}»); when the one below is not finished, «{key} is not finished yet: this one starts from main» («{key} aún no está terminada: esta sale de main»). Any other task gets no sentence. When the branch field is left holding another value, the dialog shall ask for the proposal again with it (`proposeStart`'s last argument, `branch` in MCP's `propose_start`), and note and command shall say what will happen to that branch: a new name is stacked as I57 says, one already there is not; the note about the proposed name is left out. Nothing is asked while typing, nor when a button of the dialog is pressed, which starts the branch as typed. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/start.test.ts a press on the buttons takes no focus from the branch field
  Proof: src/main/jira/start.test.ts the dialog gets one sentence about the one below
  Proof: src/renderer/inbox/start.test.ts the sentence of the command is on its own line, and a typed branch is asked about when its field is left
  Proof: src/main/jira/start.test.ts a typed branch is told what will happen to it
  Proof: src/main/mcp/door.test.ts another AI asks what a typed branch would do
- **I59** A row of Tareas shall say «on top of {key}» («encima de {key}») when its work's record has `on`; «goes on top of {key}» («irá encima de {key}») when the task has no work, open or closed, is ticked and has one below in its order not marked `merged`, never both; and the grey word «next» («siguiente») when the task is the next one: the first of its order with no work and not closed (W95), provided the one below is finished (I58). No other row shall say anything of the order. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/split.test.ts a row says what its work sits on and which one is next
  Proof: src/renderer/inbox/split.test.ts a row with no work says what it will go on top of
  Proof: src/main/jira/stack.test.ts a sub-task not started says what it will go on top of
  Proof: src/main/jira/stack.test.ts what the Board looks at is asked by the names main answers to

### Empty screens that say what they are for (empty-screens, 30 dic 2026)

- **I61** While Jira is connected, answers and gives no open task, Tasks shall show W1821's block, «You have no open tasks», that says that those assigned to the person in Jira will be here, with no button and no example.
  Proof: src/renderer/inbox/inbox.test.ts with no open task it says so in its block
