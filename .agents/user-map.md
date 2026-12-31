# Atril, seen from the user

The window is a top bar (name, missing-tools chip, session chip), a left rail of screens (icons; the name is the tooltip and the accessible name), the active screen, and a footer with the Claude quota. The Work screen is a sidebar (projects with their works) + centre (terminal) + right Libretto panel; the other screens fill the whole area. The footer says what is left of the 5 hours and of the week; its button «Hoy {n} tokens» (`.spend > button`) opens a card (`.spend-card`) with «Hoy» / «7 días», what the tokens went on, and by task.
The UI text is Spanish. Photos and drives start the app with `ATRIL_SNAPSHOT_VIEW=<view>` (plus `ATRIL_SNAPSHOT=/abs/path.png`, dev builds only; fake data, no forge or Jira) or by clicking the rail.

## Rail

- `work` · Trabajo (Work): the workspaces, each with its agent terminal and Libretto panel.
- `tasks` · Tareas (Tasks): open Jira tasks; start a work from one or write a new task.
- `board` · Tablero (Board): every task and work in four columns, each where it is; its button or a drag takes the next step.
- `mr` · MR (MR): your merge/pull requests in three lists; page with code, threads, score and review tools.
- `libretto` · Libretto (Libretto): per-repo idea queue, work in flight and lessons, read from `.agents`.
- `qa` · QA (QA): live testing per work, each criterion Pass / Fail / Untested, screenshots, bug reports.
- `notices` · Avisos (Notices): feed of what changed in MRs and agents; unread badge.
- `automations` · Automations (Automatizaciones): what Atril does by itself, its times, the weekly limit and what each run found; the row «En fila» of its list holds the tasks left with «Dejar en fila» in the new-task dialog, with «Empezar la fila» / «Parar la fila».
- `bots` · Bots (Bots): the person's OpenBot bots: talk to one, answer what it asks (`.bot-wait`), its routines (`.bot-routines`, folded), «Editar» (its face in three ways, «Personajes», «Tu imagen» and «Dibújalo»; name, what it takes care of (`.bot-label`: five labels, «Ver las 67», and its icon, that opens the 67 with a box to search), title, description, instructions). «Nuevo bot», or «+» beside «Bots» of the sidebar, opens a dialog (`.bot-new`): a face, name, what you want it to do, label; «Crear bot» leaves what is left to do in OpenBot (`.bot-left`), «Abrir OpenBot» and «Olvidarlo», and asks «¿Es …?» of one with another name. Its number is how many wait for you. With none, three steps (`.bot-steps`) with one button: «Descargar OpenBot», or «Abrir OpenBot» once it is there. They are also at the foot of the sidebar (`.side-bots`), under the works, on every screen with room for it, each with its label under its name (`.bot-cares`), and the one that waits to be made last.
- `skills` · Skills (Skills): Claude Code skills and plugins, on/off state, editor, usage.
- `settings` · Ajustes (Settings): connections, repos, appearance, language, notifications, phone (its code to scan), other AIs, dictation, diagnostics, failures.
- The phone's own page (after scanning that code): at the bottom «Inicio», «MR» and «Más», and apart a round «Nueva tarea» (`.ph-new`), a sheet over what one was seeing (`dialog.ph-over`: what to do, the projects as buttons `.ph-chips`, «Buscar otro repo», «Empezar»); «Más» has the rows «Avisos», «Pods», «Tests» and «Tablero» (`.ph-rows`), each with how it is and its list behind, «Tu plan de Claude» and «Tu Mac»; the magnifying glass, «Buscar», finds projects, repos of GitHub and GitLab (pressed, downloaded, and a new task in it) and files of the Mac (pressed, read there); the title says how many wait; under it, one row of faces: the work that waits (`.ph-face.you`), «+n» for all of them in a list, and every bot («Tus bots»), each of which opens in the balloon (`.ph-balloon`) with its question or what it is at, and at the end «Nuevo bot» (`.ph-face.new`), a sheet from below (`.ph-sheet`); an option of a question is given with one press; a work opens with three sides (`.ph-sides`): «Chat» (under its box, `.ph-under`: the model and effort, and the icon «Compactar la conversación»), «Equipo» (its subagents; pressed, all each one did) and «Cambios» (its files; each opens its changed lines, and a line pressed opens a box, «Pedírselo a Claude»); «Ver cambios» on a ready work opens that side; the name of a bot in the balloon opens its conversation; without the Mac, a line under the title says «Reconectando con tu Mac…»; an MR opens with its threads («Contestar», «Que conteste la IA»), «Conversación», «Archivos» and, when it waits for your review, «Aprobar» then «Sí, aprobar».

## Trabajo (`work`)

Reach: rail click, `CmdOrCtrl+1`…`CmdOrCtrl+9` to pick a work, palette «Trabajo». It stays mounted while on other screens so terminals survive; from 1240 px its sidebar stays visible beside them (`.work.beside`), and choosing a work there opens it.
- «Qué me toca» is in the window's top bar, on every screen (agents needing you, tasks to start; «⌘↩ siguiente» on Trabajo and Tareas); in focus mode the focus bar takes its place.
- Sidebar (see Sidebar), centre `Workspace` (one header line: title, repo and state, view switch, focus button, panel button, the chat or the read-only terminal, composer «Escribe al agente» with «Añadir archivos» (`.add-files`; also dropped on the column or pasted; `.given`), «Dictar» (`.dict-mic`, beside «Enviar»; in place of the field, `.dict`: «Elige con qué transcribir», «Te escucho» with «Descartar» and «Listo», «Escribiéndolo…»; under it, `.dict-coming` while a model comes), «@» names a file or a work (`.mentions`), «#» an MR or a task already read, and over each photo `.draw-on` («Dibujar encima») opens `.draw` («Deshacer», «Cancelar», «Listo»), and under its border (`.composer-under`) «Guardadas», the model and effort button (`.eff-chip`, opens «Modelo y esfuerzo») and the icon «Compactar la conversación»), right Libretto panel.
- First launch with no work: «Primeros pasos» card: six steps that tick themselves («Instalar lo que falta» and «Iniciar sesión» open Terminal; the next required one has the primary button); «Ya lo tengo» dismisses.
- Stopped agent: «Volver a abrir» / «Seguir con más esfuerzo».
Selectors:
- `[data-tour="next-up"]`, `[data-tour="new-work"]`, `[data-tour="workspaces"]`, `[data-tour="terminal"]`, `[data-tour="flow"]`
- `getByRole('group', { name: 'Vista de trabajo' })` with buttons `Uno` / `Todos`
- `getByRole('button', { name: 'Modo foco' })`, `getByRole('button', { name: 'Panel de Libretto' })`
- `getByLabel('Escribe al agente')`; `.ws-row`, `.ws-item`, `.ws-card`

## Tablero (`board`)

Reach: rail click, palette «Tablero».
- Four columns (`getByRole('region', { name: 'Tareas' | 'En progreso' | 'Test' | 'Completado' })`, `.bd-col`), their count in the heading; they scroll sideways inside `.bd-cols` in a small window. Nobody places a card (`.bd-card`): it goes where the work is.
- A card: project and key (`.bd-top`), title that opens the work or its row in Tareas (`.bd-name`), one line of what is going on (`.bd-line`), the agent's question with its options, and its steps (`.bd-acts`): «Empezar», «Probar», «Devolver al agente», «Fusionar…» (asks in the card).
- Dragging a card to a column is the same as its button; the columns it can go to have a blue edge, any other says so above the columns (`.bd-said`).
- Projects above (`.task-only`); «Nueva tarea» on top of «Tareas»; «Completado» ends with the ten newest closed works.

## A section with nothing (`Blank`, `.blank`)

MR with no forge («Conectar GitHub», «Conectar GitLab»: Ajustes with that row open), Tareas with no Jira or no open task, QA with no work («Nueva tarea»), Avisos with none, Libretto with no repo («Abrir proyecto»): an `h2`, a line or two, its buttons and, on MR, Tareas, QA and Avisos, a faded example (`.blank-as`, not read out nor pressed). Under 760 px of block the example goes below.

## Tareas (`tasks`)

Reach: rail click, palette «Tareas», sidebar Jira summary, «Qué me toca» tasks link.
- Header «Tareas», buttons «Actualizar» (`.refresh`) and «Nueva tarea» (opens the new-task dialog).
- Jira tasks grouped by status or board column; each row has «Dividir…» (`getByRole('button', { name: 'Dividir KEY' })`: dialog «Dividir KEY», Claude's sub-tasks to edit and create in Jira; not on a sub-task; each piece after the first has the box «Se apoya en la anterior», with a line under the list saying what it does) and, on a split task's sub-tasks, «encima de KEY», «irá encima de KEY» or «siguiente»; under the header of a work, «Esta rama sale de la de KEY» (KEY opens that work) and «Siguiente: KEY título» with «Empezar» (`Empezar KEY`); «Empezar ▸» (Alt-click opens the dialog) or «Ir al trabajo ▸» when it already has a work; «Ver detalle» on errors.
- Each row without a work asks its project with a select (`getByLabel('Proyecto de KEY')`: the repos and «Abrir otro proyecto…»); «Empezar» waits for it; the first choice places its Jira project and component, said in a `status` line (`.task-told`).
- Filters by project (`.task-only`): «Todas», one per project with tasks, «Sin proyecto n».
- Not connected: «Conecta Jira» in the empty block (below); with no open task, the block «No tienes tareas abiertas».
- Snapshot `tasks-board` shows a fake board; `tasks-own` / `tasks-refine` open the new-task dialog.
Selectors:
- `[data-tour="tasks"]`, `[data-tour="new-task"]`
- `getByRole('button', { name: 'Empezar KEY' })`, `getByRole('button', { name: 'Ir al trabajo de KEY' })` (KEY = Jira key, e.g. `SHOP-12`)
- `getByRole('button', { name: 'Nueva tarea' })`

## MR (`mr`)

Reach: rail click (badge «MR: n por revisar»), palette «MR» or an MR item.
- Over the list, group «Ver las MR de» (`getByRole('group', { name: 'Ver las MR de' })`): «Todas», «GitLab», «GitHub» (`aria-pressed`, with how many); the one not connected is «Conectar GitHub» / «Conectar GitLab» and opens Settings on its form. «Abrir siempre en {name}» appears beside it after choosing one that is not the default. With «Todas» and both connected each row's small line begins with the forge.
- Four groups: «Te toca a ti», «Esperando a otros», «Listas para fusionar», «Sigo», the most critical first; rows say «Crítica» / «Alta» / «Media» / «Baja» / «Sin puntuar», «{n} sin contestar», «En conflicto», CI (Pasa / Falla / En curso / Sin CI), size, score chip with «Puntuar». Above them «Solo altas y críticas» and «Puntuar las {n} que faltan».
- An MR's page also has «Commits» and «Pruebas» (`getByRole('tab', { name: 'Pruebas' })`), read when opened: rows `.mr-rows li` with «Ver commit» / «Ver registro» (the forge, in the browser) and «Volver a comprobar»; «Pruebas» reads itself again every 15 s while something runs.
- Tabs «MR» / «Ramas» (`getByRole('tab', { name: 'Ramas' })`). «Ramas»: one card per work with a branch (`.br-card`, `getByRole('listitem', { name: <title>, exact: true })`), by project, hanging from its base branch: a tag (Claude trabaja, Tiene MR, Choca con main, Lista para MR…), commits ahead and behind, its latest commits, and buttons «Poner al día», «Que la IA lo resuelva», «Ver su MR», «Ir al trabajo», «Crear MR». The last opens the page «Crear MR» (`getByRole('region', { name: 'Crear MR' })`): title, description with «Escribir con IA», what is ready, who reviews it, draft; «Crear MR» asks first.
- Click a row: MR page (`‹ Tus MR` goes back; J/K next/previous). Opens on «Conversación» (description, «Todo» / «Sin resolver n», threads, box «Escribe un comentario»), then «Código» (nav «Archivos» with «n de m vistos», checkbox «Visto» per file, a line's number «Comentar la línea n», ⇧ for several, box «Comentar file:n» with «Que lo haga la IA» in one's own MRs, «Comentar», «Cancelar»); a thread offers «Contestar» / «Que conteste la IA» (then «Enviar»), «Que lo arregle la IA», «Resolver» / «Reabrir», «Citar»; side cards «Para fusionar», «Puntuación», «Contra su spec», «Revisores», «CI».
- Under a comment, its reactions (`.mr-reaction`, `aria-pressed` when one is yours; pressing it adds yours or takes it away) and «Reaccionar», which opens a menu of six; with none, the button waits beside «Citar».
- Top buttons: «Revisar ▾» menu (Puntuar, Comentar, A fondo), «Fusionar» (opens confirm), «Abrir en {forge} ↗», «Arreglar CI con Claude».
- Lens drafts per lens (Intención, Seguridad, Diseño, Fiabilidad, Tests): «Publicar», «Mandar al agente», «Descartar».
- A comment with a proposed change shows it as a card (`.mr-change`, «Cambio que propone {author}», − and + lines); in one's own MRs «Aplicar el cambio» asks first (dialog «¿Aplicar este cambio en {branch}?») and then says «Aplicado». In «Me toca revisar» the header offers «Aprobar» (dialog «¿Aprobar «{title}»?»), then «Aprobada».
- Snapshot views `mr-score`, `mr-thread`, `mr-lens` open the first row.
Selectors:
- `[data-tour="mr"]`, `[data-tour="mr-tools"]`, `.mr-screen`, `.mr-page`, `.mr-file`, `.mr-thread`
- `getByRole('tab', { name: 'Código' })`, `getByRole('tab', { name: 'Conversación' })`
- `getByRole('button', { name: 'Revisar ▾' })`, `getByRole('menu', { name: 'Revisar' })`, `getByRole('menuitem')`
- `getByLabel('Responder')` (thread textarea, after «Contestar»), `getByRole('region', { name: 'Escribe un comentario' })`, `getByRole('complementary', { name: 'Esta MR' })`

## Libretto (`libretto`)

Reach: rail click, palette «Libretto», «Ver en Libretto» in the work panel.
- Repo selector group «Repo» (one button per repo; counts «{n} en cola» / «{n} en curso»); «Iniciar Libretto» if the repo has none.
- «Nueva idea» box + «Encolar»; queue list «En cola» with «Empezar», «Editar», «Borrar», «Pasar a Jira».
- «En curso» list (checklist progress, «Lista para aterrizar», «Siguiente:»); «Lecciones» with «Retro».
Selectors:
- `[data-tour="libretto"]`, `.lbrepos`, `.lb-list`, `.lbles`
- `getByRole('group', { name: 'Repo' })`, `getByLabel('Nueva idea')`, `getByLabel('Editar petición')`
- `getByRole('list', { name: 'En cola' })`, `getByRole('list', { name: 'En curso' })`

## QA (`qa`)

Reach: rail click, palette «QA».

- Opens on every run: filters «Todas», «Fallan», «Sin probar», «Pasan» and one per project; each run with «Que lo arregle», «Volver a probar», «Abrir el chat» and «Ver su QA»; «Sin probar nunca» below. A notice opens its work instead; the card «Todas las pruebas» goes back.
- The same run shows in the work's conversation, with «Ver todas las pruebas».
- Cards group «Trabajos» (pick a work), tabs group «Objetivos» (targets), «Elegir a mano» (platform, folder, command, «Guardar»).
- Per criterion: Pasa / Falla / Sin probar, «Probar este», «Ver cómo», «Marcar como bug».
- «También en» (`.qat-also`): boxes «Android» and «iOS», the phones the same QA goes through too.
- When the agent has finished and the message box is empty, up to three quick answers over it (`.ch-next`, group «Respuestas rápidas»): a press writes the words in the box, and sends nothing.
- `CmdOrCtrl+F` opens `.fi` (`role="search"`) over the conversation: searchbox «Buscar en la conversación», `.fi-row` for each match, «Cerrar» or Escape. With nothing written it lists what was kept, each with «Quitar». Pressing a row goes to its message, `.ch-found`. «Guardar» (`aria-pressed`) is under each message.
- Under a message of the agent, on hover: «Copiar el mensaje», «Citar», «Copiar como imagen», «Compartir» (the Mac's menu) and, when the work has a Jira task or an MR in the lists, «Publicar…», which opens `.ch-post`: the words, «Cancelar», «Publicar en WEB-7», «Publicar en la MR !44».
- Under a message that links an MR, a Jira task or a Figma file, a card (`.ch-links button`); an MR of the lists opens in the MR screen, the rest in the browser.
- In a run's row, unfolded: «Repetir esta prueba» (one that fails or was not tried) and, when its screen changed since the run before, both pictures (`.qcmp`) with the range «Comparar antes y después».
- Buttons «Probar en vivo», «Reprobar todo», «Detener QA», «Publicar en la MR» / «Publicar de nuevo».
- «Todas las capturas» grid; click opens a large view (dialog with «Cerrar»).
Selectors:
- `[data-tour="qa"]`, `.qa-screen`, `.qa-cards`, `.qa-all`
- `getByRole('group', { name: 'Trabajos' })`, `getByRole('group', { name: 'Objetivos' })`
- `getByRole('button', { name: 'Probar en vivo' })`, `getByRole('button', { name: /Ver .* en grande/ })`

## Avisos (`notices`)

Reach: rail click (badge «Avisos: n sin leer»), palette «Avisos», clicking a Mac notification.
- Header «Avisos», «Marcar todo leído»; filter group «Filtrar por tipo» (`Todos` + kinds: Agente, MR…).
- Feed rows: te necesita, te pregunta, CI falla, Comentario nuevo, Te piden revisión, Cuota de Claude… Click goes to the MR or workspace and marks it read; «Cerrar su trabajo» on stopped works.
- With the dock it is a diary: «Mientras no estabas», a line that sums up what is unread, and the days (`.notices-day`, an `h2` each) with hour, dot (`li.is-waits`, `.is-failed`, `.is-finished`) and what each opens for (`.go`); a work that waits is answered in its newest row (`.ask`).
- Snapshot `notices` shows a fake feed.
Selectors:
- `[data-tour="notices"]`, `.notices-filter`, `.notices-list`
- `getByRole('list', { name: 'Avisos' })`, `getByRole('group', { name: 'Filtrar por tipo' })`
- `getByRole('button', { name: 'Marcar todo leído' })`

## Reading the conversation (the chat)

- `.ch-me` a bubble of the person's; `.ch-who` «Claude» and the hour before what the agent says or does; `.ch-day` where each day starts.
- The panel's «Código»: «+» (`Pedir algo sobre la línea n`), a number, ⇧ or a drag marks lines and opens `.ask-box` («Qué pedirle a Claude», «Explícame esto» / «Hazlo más simple» / «Quítalo», «Cancelar», «Añadir otra», «Pedírselo a Claude» ⌘↩). Kept ones: `.ask-kept` under their lines («Cambiar», «Quitar») and `.ask-bar` at the foot («n peticiones sin enviar», «Pedirle las n a Claude»).
- `.con` (group «Comandos») the commands of a stretch, under its line: the latest three («Ver los n anteriores»), one `.con-one` each (`.con-failed` when it did) with «Copiar» and the end of its answer, `.con-out` («Ver n líneas más»). The phone draws the same.
- `.ch-did` a stretch of steps, but its commands: icons with their count, what failed apart; its line opens the list. `.ch-changed` after a turn: a row per file changed, whose `summary` unfolds its change (`.ch-diff`); «Abrir archivo» opens its tab, and a line's number does it there with the box for a request; «N más» past six. `.ch-end` «Ha terminado» with time, files and steps, only when the turn was seen ending.
- «Leer en voz alta» / «Dejar de leer» among the buttons of a message of the agent, with a voice of the Mac's own. `.ch-less` at the end (group «Pasos en el chat»): «Todo» / «Solo lo importante», also in Ajustes → A tu gusto → Chat. `.ch-rail` (nav «Lo que has dicho tú») at the left edge from four messages of yours and 760 px on: a mark each, that brings its message.
- In a text (`Markdown`), also on the phone: a flowchart is `.fig` (group «Diagrama») with «Ver su texto» and «Ampliar» («Cerrar» or Escape); a table of figures has «Ver como barras» / «Ver la tabla» (`.bars`). Only in an agent's message on the Mac, a block `html` has «Probarla aquí» (`.fig-text`), and then `.fig-page` with «Ver su código» and «Ampliar».
- Over the message box, one `.ch-on` each: «Meta» (group) while a `/goal` goes on, with «Quitar meta» unless the agent waits; and what runs in the background (`details`), each with «Pídele que lo pare», which writes in the box. The problem of a used up plan says when it refills and has «Usar otro modelo». An automation the agent kept is `.ch-made` (group «Automatización») with «Verla en Automatizaciones».
- What the agent needs from the person, over the message box, one `.ch-key` each: «Una clave» (group) when it asks for one, with a password field named as the key, «Guardar» and «Ahora no»; the same group with «Guardarla en el llavero» while the box holds something that looks like a key; and «Iniciar sesión» (group) when a server asks for it, which opens the browser, with «Seguir sin él».
- `/aparte …` (`/aside`, `/btw`) in the message box asks Claude without the agent knowing: `.ch-aside` (region «Pregunta aparte») over the box, with the answer, «Llevarla al mensaje» and «Cerrar».

## Going back to a message (the chat)

- Hover a message of yours, with the agent at rest and in a work with its own folder: button «Volver aquí» (`.ch-back`). It opens a group of the same name with the files, «Volver» and «Cancelar». Afterwards, at the end of the chat, `.ch-moved` with «Deshacer» and «Dejarlos así». What is kept: `git for-each-ref refs/worktree/atril/` in the work's folder.

## Coming back (any screen)

- After 10 minutes with the window away and something new: `getByRole('region', { name: 'Mientras no estabas' })` (`.sumup`), top right. Groups «Te esperan», «Ha fallado», «Ha terminado»; each row (`.sumup-r`) opens its work, QA or MR; «Ver avisos», «Entendido». Opening a work can show its own card with the same title (`main.center .away`).

## Automations (`automations`)

- Rail → «Automatizaciones». In place of the projects, the sidebar is the list `.auto-side` («Tus automatizaciones»): one row each with its mark, when and the state of its last run, the chosen one `aria-current`; under them the rows «Nueva automatización», «Todas las ejecuciones» and «En fila», and the bots at the foot. It opens on the first one on with something to look at. With the sidebar hidden or under 1240 px, the list is over the right side (`.autos.flat`).
- With the dock: «Semana», «Lista» and «Todas las ejecuciones» (`.auto-views`). It opens on the week (`.auto-week`): over the days what has no hour (`.auto-loose`), then a table by hours (`.auto-days`) with what ran and what is to come (`.auto-ev`); one pressed shows below.
- Right side (`.auto-pane`). An automation: its switch, «Ejecutar ahora», «Editar», the newest run open and the older ones («Antes», `.auto-fold`) that open on press.
- «Nueva automatización»: «Escribir la mía» and the fifteen templates («Empezar desde una plantilla», in five groups, each with «Gratis» or «Usa tu plan»). They and «Editar» open the same dialog (`.auto-dlg`), with «Borrar…» when editing.
- «Limpiar el disco» (a free template): in place of the project, the group «Lo que puede borrar» (`.auto-disk`, one checkbox each) and «Cuando encuentre algo»: «Preguntarme antes» / «Borrar y avisarme». «Cuándo» also has «Cada varios días» and, only here, «Cuando quede poco sitio». When its newest run found something, under it `.auto-clean`: a box per thing and «Borrar {size}».
- «Todas las ejecuciones»: filters, «Crear tarea» on a run with findings, «Abrir» on one with a work.
- `.autos`, `.auto-rows`, `.auto-list`, `.auto-tpls`, `.auto-clean`

## Batuta (`batuta`)

Reach: only with «Batuta» chosen in Ajustes › Apariencia e idioma, group «Cómo ves a tus agentes»; then rail click after «Trabajo», palette «Batuta», and where Atril opens.
One region per project with work in progress (`.bt-col`, its name), an `article` per work (`.bt-work.<state>`): its name (`.bt-name`) opens it in Trabajo, its step, what it asks (`.ask[data-kind]`, answered there) with «Ver su conversación», and its subagents, each in a small loose card (`.bt-sub`, a spark icon); one that finishes stays a minute (`.bt-sub.over`), then «n terminados»; a stopped work has one dashed (`.bt-sub.only`) with its branch. On screen the column goes by kind: every head (`.bt-head`), what each asks (`.bt-note`), the small cards (`.bt-crew`). While its QA runs (between the question and what the agent does), one button `.bt-qa` named «{work} Probando …»: «Probando», its devices, «{n} de {m}» (pass or fail) once the report is of this run and, on one work only (the last pressed by name, project or QA, else the first), the picture or «Arrancando…»; over, «QA pasada · {n} pruebas» (`.pass`) or «QA: {n} no pasan» (`.fail`), until another run or the agent going back to work after it. Pressing it opens QA on that work, the focus on «QA» in the rail. With changed code, «+n −m» beside the state (`.bt-changed`, named «Ver sus cambios: …») opens it in Trabajo on the «Código» tab. Asking before it writes code, «Hará», «No hará» and «n cosas que comprobar · m partes» (`.bt-plan`) over the question. Finished and not accepted, «n de m partes con prueba», what is unfinished and what the reviewer found, with «Revisar» (`.bt-proof`). At its foot, for files it changes that the `Touches:` lines of its change did not name (`.bt-outside`), «Se sale del plan: {fichero}» with «+n» and, where it can be written to, «Preguntarle por qué», which writes the question in the box and sends nothing. Below it, for files another work of the column changes too (`.bt-clash`), «También cambia {fichero}: {trabajo}» with «este va primero» or «va después», two at most and «+n»; on the one that goes after, «Dejarlo para lo último» writes the message in the box and sends nothing. Columns with nobody waiting (`.bt-col.calm`) narrow to 150 px before they scroll. Each project's heading with a sidebar «+» has «Nueva tarea en {project}». A stopped work is dashed: «Ahora no trabaja nadie aquí». With none: «Nada en marcha», «Nueva tarea», «Abrir proyecto». The sidebar is not beside it.
At the foot the box (`form.say`, `getByLabel('Escribe a tus agentes')`): whom it goes to, a project button (`.bt-project`, opens a menu with «Todos los proyectos») and one button per session (`getByRole('group', { name: 'Va a' })`); a column's name or «@» chooses the project; Enter or ⌘↩ sends, ⇧Enter a new line; «A …» with «Deshacer» for 4.5 s (`.bt-pending`); what did not arrive, «No ha llegado» (`.bt-failed`) with «Volver a intentar», «Dáselo a …», «Descartar». When an agent tells another something, a dashed line goes between their two cards for 9 s (`.bt-talk`) with the message along it (`.bt-flights`), and the words in the card of who tells it (`.bt-tells`). The pointer on the message, or the focus on its words, holds it; a press opens the work of who gets it. The name of a subagent is a button: with whom it has talked (`.bt-with`, still dashed lines `.bt-was`).
Each work that waits has a number (`.bt-nth`): its key takes the focus to what it asks, and answers nothing; under a question, what happens without an answer (`.bt-else`). At the left, with Jira tasks to start, «Por empezar {n}» (`aside.bt-tray`, folded): drag one to its project (`[data-col]`), «Empezar {key}» or «Elegir proyecto». A work whose branch has an MR of yours has `.bt-mr` («MR !41 creada»), that opens it in MR.
Between columns, a separator «Ancho de {project}» makes one wider (drag, ← →; double click gives it back).
Threads run from the box to each column and on to each small card (`svg.bt-threads`).
At the start of the foot, with a work, «Lo importante» (`.bt-heard`): it opens at the right, where a bot's conversation does, a region of that name (`role="log"`, `.bt-heard-line`, the newest 80): what was written to each work («a {trabajo}», at the right), what it said, asks, that it got stuck or stopped, and what its ended subagents answered, with the time (and the day when not today). Each work's name opens it; the last line of one that waits is tinted. «Cerrar», Escape or another press closes it; a bot and it take each other's place. Closed each time Batuta is opened. Nothing said: «Nadie ha dicho nada todavía».
After it, only with bots, their faces (`getByRole('group', { name: 'Tus bots' })`, a button each with what it is doing; «+n» opens Bots): a press opens its conversation at the right (`aside.bt-side`, a region with its name), another press, «Cerrar» or Escape closes it. Under 1240 px it covers the columns.

## Pods (`pods`)

Reach: rail click (badge «Pods: n caídos», as last seen), palette «Pods».

«Comparar» (in the header) takes the place of the list (`.pods-compare`): «De» and «A», each a cluster and a namespace, «Intercambiar», «Volver a mirar»; a table with what is not the same first, a press on a service unfolds «Falta por subir a …» and «Solo está en …». «Volver» or Escape.

- Header: «Clúster» select, only with more than one context. Reads with the person's `kubectl` every 10 s while in sight; writes nothing.
- Session ended: «Iniciar sesión» opens the Terminal with the sign-in of its provider; the pods come back by themselves, or with «Volver a comprobar» for one that may open the browser.
- One region per namespace (its name), those with something down first; rows `button.pod.<state>`; `.pods-rest` («n bien · n terminados») unfolds the rest.
- Beside each pod, `button.looker` «Vigilar {name}» (pressed or not): the bot watches what the pod belongs to, every 30 s from any screen; watched ones stay in sight, «Sin pods» when it has none. A fall leaves a «Pod caído» notice that opens it; its route is in Ajustes › Notificaciones, «Se cae un pod que vigilas».
- Of what is watched, «Antes de caer» notices: memory that will not last, a task that did not run, a certificate that ends in days, a disk almost full; each opens it.
- With something watched, the header has the switch «Claude mira por qué»: a fall is then looked at once and the answer goes on its notice. In the detail of a pod that is down, `.pod-why`: «Que Claude mire por qué», «Volver a intentar», «Mira primero:».
- `aside.pod-detail` (named as the pod): last lines (`pre`) and events (`.pod-events`); the first that is down opens by itself.
- In the detail, «Buscar en todo {name}» opens `aside.pod-logs` in its place: «Desde cuándo» (15 min, 1 h, 6 h), «Volver a leer», the box «Buscar en sus líneas», its errors grouped (`.pod-faults`, each unfolds) or its lines (`.pod-said`); «Volver» or Escape goes back.
- Why it cannot be read: `.problem` with «Volver a comprobar» or «Cómo instalarlo».

## Skills (`skills`)

Reach: rail click, palette «Skills».

- Two tabs, «Instaladas {n}» and «Por instalar {n}» (`getByRole('tab', …)`, ← →), one search for both, the repo picker.
- «Fábrica» (only with the dock, and first there): a piece for each of the ten steps from the task to the MR (`.fc ol > li`), with the works in it (pressed, the work opens) and what helps plugged in (`.fc-help`: pressed, it is turned on or off, or its detail opens when it has no switch); «En todos los pasos» below. Beside, or below when narrow, `getByRole('region', { name: 'Lista de skills' })`: each one with its switch, its own search and «Plugins»; a press on a piece leaves only its own, «Ver todas» brings the rest back. What was not there is marked «Nueva», with its step to choose, also in the detail («Paso»).
- «Instaladas»: kinds «Todo / Skills / Comandos», order, the four tiles, «Hay {n} que no usas.» (`getByRole('region', { name: 'Lo que no usas' })`: «Apagarlas», «Ver cuáles»), Libretto's eight phases as buttons, then the groups.
- A row: `.skr` opens the detail; its switch is `getByRole('switch', { name: '/{name} activa' })`.
- The detail (`.skd`): state, use, «Editar», «Duplicar» / «Hacer mi copia», «Borrar» (asks in place; then «Deshacer» for ten seconds).
- «Por instalar»: one card per plugin with what it brings, «Instalar» and its scopes, «Ver su página»; «Añadir marketplace» at the end.
- `getByRole('region', { name: 'Skills' })` (`.skills`), `.skg`, `.skr`, `.skd`

## Ajustes (`settings`)

Reach: rail click (last item), session chip top right, «Ir a Ajustes» links, palette «Ajustes» or the «Conectar …» actions.
- An index «Secciones de Ajustes» (`.set-index`, `aria-current`) shows one section (`.set-section:not([hidden])`) at a time: «Conexiones», «Repos», «Kubernetes» (`.kube`: each cluster of kubectl with its state, «Ver en Pods», «Iniciar sesión», «Comprobar»), «Avisos del Mac», «Apariencia e idioma», «Otras IA» (the MCP door: switches «Dejarlas entrar» and «Dejarlas hacer cosas», `.oai`; what another AI asks for shows over any screen, `.leave`), «Dictado» (the three models, `.dict-list`: «Usar», «Descargar», «Borrar», which asks first), «Ayuda» («Fallos», «Diagnóstico»); under 1000 px it is a row on top.
- «Conexiones» card: Jira, GitHub, GitLab; each with «Conectar» / «Gestionar», «Guardar y comprobar», «Reemplazar», «Borrar»; Jira also «Tablero: {name}» with «Cambiar».
- «Repos»: list with mode select, «Harness», «Archivos que se copian», «Quitar el repo»; buttons «＋ Añadir repo…», «＋ Crear repo…».
- «Apariencia»: Tema, doce tarjetas (`.th-card`): Original, Grafito y diez de un solo lado; con los dos primeros, además Claro / Oscuro / Automático.
- «Idioma» (Sistema / Español / English), «Notificaciones» (switches, quiet hours), «Diagnóstico» («Copiar diagnóstico»), «Fallos» (switch, consent dialog).
- Snapshot views `settings-board`, `create-repo`, `settings-crashes`, `settings-harness`.
Selectors:
- `[data-tour="connections"]`, `[data-tour="repos"]`, `[data-tour="appearance"]`, `[data-tour="session"]`
- `getByRole('group', { name: 'Paleta' })`, `getByRole('group', { name: 'Tema' })`, `getByRole('group', { name: 'Idioma' })`
- `getByRole('button', { name: '＋ Añadir repo…' })`, `getByLabel('Modo de shop-web')`, `getByLabel('Harness de shop-web')`
- `.scard`, `.nt-card`

## Sidebar

Left column of Work (hidden in focus mode).
- Foot, always on screen (`.side-foot`): «Abrir proyecto» (dialog «Abrir proyecto», tabs «Carpeta», «GitHub», «GitLab», «Pegar URL» (`#open-tab-url`); a clone goes on in the top bar, `.clones`) and «Nueva tarea» (`[data-tour="new-work"]`).
- Jira summary line («Jira: {doing} en curso · {todo} por empezar», «Jira: sin conectar») opens Tareas.
- Projects (`.projects`, `[data-tour="workspaces"]`): one `.proj[data-project=<repo id>]` per repo of repos.json, then those only a work names. Heading `.proj-name` (`#project-<repo id>`, aria-expanded) folds it; «+» `.proj-new` (`aria-label` «Nueva tarea en <repo>») opens the new-task dialog with that repo; beside it «Hablar con <repo>» opens the project's conversation (read only, «Convertir en tarea» in its message box) or says why not under the heading; a project with a problem says it instead («Carpeta no encontrada»). «Filtrar tareas» (searchbox) from 8 live works. Inside, one `.ws-item.live[data-work]` per work: `.mark` (`you`, `run`, `unseen`, `done`, `off`, `none`), `.ws-branch` (the task's title, else its branch), «hace 12 min», what it asks (`.ws-ask`), its state in words (`.ws-says`, `.ws-ask.only`, `.stuck-line` or `.ws-fact`) and a bar while it works. Repo, model, Auto and radar clashes are in the work header.
- Fold «Terminados»: merged works, with their history.
- Row actions: click `.ws-row` (aria-pressed) selects; the close button is an icon, over the time, visible on hover, keyboard focus and stopped or merged ones; «Compactar» (`aria-label` «Compactar el contexto de {branch}») when context is full; «Cerrar trabajo…» / «Cerrar trabajo» (`aria-label` «Cerrar trabajo {branch}»); live work shows inline confirm «¿Cerrar {branch}?…» with «Cerrar» and «Cancelar».
- Agent asking: card with option buttons (`.ask-opt`) in group «Lo que espera el agente».
- A permission: `.perm-title` («Parece seguro», «Cuidado», «Quiere ejecutar un comando»), its command with «Copiar» (`.perm-cmd`), what it does (`.perm-facts`), then «Denegar» (Esc), «Permitir siempre» where it looks safe, and «Permitir» or «Permitir esta vez» (1).
Selectors: `getByRole('button', { name: 'Nueva tarea' })`, `getByRole('button', { name: 'Cerrar trabajo feat/x' })`, `.ws-confirm`, `.ws-close`.

## Work view

- Centre: header line (`.whead`), notes under it when there are any (`.wnotes`: stuck, clashes, files carried), switcher (Uno / Todos, focus button, panel button), conversation pane (`[data-tour="terminal"]`) under the tabs (chat by default: `.ch-box`, `.ch-me`, `.md`, `.ch-did`; terminal: xterm, read-only), composer below, then the model and effort button (`.eff-chip`, `aria-label` «Modelo y esfuerzo: …»; its card `.eff-card`: models, the `.eff-rise input` slider 0–5, `.eff-stops`, «Dejarlo así en») and at the right end the icon «Compactar la conversación» (`.ctx-icon`, `.near` from 70 %; pressed, `.ctx-tip`: «Llena al n %», «Compactar»).
- A question of the agent sits on the message box (`.ask`): its options as buttons, or cards side by side with a drawing of each (`.ask-cmp`) when it brings previews; what is typed in the box is the answer.
- Saved requests (`.asks`): the button «Guardadas» in the composer and under the text of the new-task dialog opens `.asks-card` (`getByRole('dialog', { name: 'Peticiones guardadas' })`): `.asks-use` puts one in the box, its × deletes it after asking, a field saves what the box holds with a name; `{{cliente}}` in a text asks for it first.
- «Por revisar» (`.review`, above the terminal): on a finished work, one row per part (`.review-points > li`) with its proof, unfolding to its criteria; «Aceptar», «Devolver…» (text box «Qué falta»). On a waiting work with every part closed it is folded: «Ver las partes».
- Libretto panel (`aside#flow-panel`, `.col.right`): `h2` + tablist «Panel derecho» with tabs `#tab-libretto` («Libretto») and `#tab-activity` («Actividad»); steps group «Pasos de Libretto» (`[data-tour="stages"]`: Entrada, Spec, Plan, Construir, Revisar, Aterrizar; Spec and Plan open the document modal); checklist `[data-tour="flow-checklist"]` («Casillas»); subagents list `[data-tour="flow-subagents"]`; «Copiar informe»; «Publicar en {KEY}» (works with a Jira task: the contract as one comment on it); «Ver en Libretto»; big-branch warning with «Separar en MRs encadenadas» / «Dejarla así». Under each done box, once «✓ {n} casillas hechas» is open: `.fx-ev` «Prueba: …» and «Mutación: …».
- What happens in the conversation and nobody says: one line each (`.ch-ev`, `details` when there is more behind it), «Mientras no estabas» (`.ch-recap`), and when the agent cannot go on a problem (`.problem`, role `note`) with «Iniciar sesión» or «Dile que siga», which writes in the message box and does not send.
- The device under test: card «En directo» (`section.on-air`), last in the conversation while its QA runs on Chrome, Android or iPhone; «Tomar el control» / «Devolvérselo a Claude», and while held the box «Escribir en la pantalla», «Subir», «Bajar», or «Abrir el simulador»; «Señalar» (`aria-pressed`), then a press on the picture puts where it is and its picture in the message box. With several devices, tabs «Chrome» / «Android» / «iPhone» / «Los dos» or «Los tres» (`#live-tab-…`), one `figure` each, and the box says which one it writes on.
- Subagents: card `.team` in the conversation, one `.tm-row` each (its state, what it does, its time and its own branch), which opens the panel's tab «Subagentes» (`.tm-tab`: group «Elegir un subagente»; what it was asked, did and answered), there while the work has any.
- Activity tab: list «Actividad del agente, lo más reciente primero» (`.feed`); over it, while there is any, «No pregunta por» (`.allowed`): each kind always allowed in this work, with «Volver a preguntar».
- Focus mode (`CmdOrCtrl+Shift+F`, snapshot `focus`): sidebar hidden, bar with «Modo foco», jump button `.nx.agent`, `.back` «Volver a {branch}», `.exit` «Salir del foco».
- Tabs (`.tab-pill`, tablist «Ver el trabajo como»), above the conversation: «Chat», «Terminal» and what is opened from the chat: a capture, a video («Abrir en grande»), a changed file named or pressed in a card, the device under test («Abrir en grande» of its card); «+» (`Abrir otra cosa`) opens «Código» and «En directo». Arrows move, Enter brings, Delete or the middle button closes; Escape closes a picture. What is open is `.tab-in`, in the place of the conversation (`.talk-side`), or beside it with «Lado a lado» (`.tabs-beside`, from 760 px of centre). While it hides the chat and Claude waits, `.tab-asks` with «Contestar».
- Big code (`CmdOrCtrl+Shift+E`): region «Código ampliado» (`.bigcode`) with file outline nav «Archivos».
- All agents (`CmdOrCtrl+Shift+A`, snapshot `overview`): section «Todos los agentes» (`.overview`), one card per work with «Pausar» / «Reanudar».

## Tour

Opens with Help → Tutorial, palette «Tutorial», or automatically on first launch (snapshot `tour<N>` starts at step N). Dialog `role="dialog"` labelled `tour-title`: welcome card «Bienvenido a Atril» with «Saltar» and «Enséñamelo · 3 min»; then steps with «Atrás», «Siguiente», «Terminar», «Saltar», «Paso {n} de {total}». Keys: arrows, Enter, Esc.
Steps (`data-tour` targets, in order): `rail`, `next-up`, `new-work`, `workspaces`, `terminal`, `flow`, `stages`, `flow-checklist`, `flow-subagents`, `activity`, `tasks`, `start-mode`, `new-task`, `mr`, `mr-tools`, `notices`, `libretto`, `qa`, `doctor`, `palette`, `usage`, `session`, `connections`, `repos`, `appearance`. Optional steps are skipped when their element is absent; the tour switches screens by itself.

## Command palette

Opens with `CmdOrCtrl+K` (menu «Buscar…») unless a modal is open. From three letters on it also finds what was said in any work's conversation (kind «Mensaje», `.pl-item mark`); choosing one opens the work with its search box on that message. Dialog `role="dialog"` named «Buscar», combobox «Buscar en Atril» (placeholder «Pantallas, trabajos, mensajes, MR, tareas o acciones»), listbox «Resultados» with `.pl-item` options (`.pl-label`, `.pl-kind`: Pantalla, Acción, Trabajo, MR, Tarea). Enter runs, arrows move, Esc closes.
- Items: the screens; actions (Nuevo trabajo, Nueva tarea, Actualizar MR, Marcar avisos leídos, Tutorial, temas claro/oscuro/automático, paletas, idioma, conectar Jira/GitHub/GitLab, Copiar informe when a change is open); every workspace (`name · repo`, found by its branch too); every MR; every Jira task.
- Matching ignores case and accents and also matches the English label; at most 50 shown. Empty result: «Nada coincide con «{query}»».
- Snapshot `palette` opens it with the query `listado`.
Selectors: `getByRole('combobox', { name: 'Buscar en Atril' })`, `getByRole('listbox', { name: 'Resultados' })`, `.pl-item`.

## Dialogs

| Dialog | How it opens | Buttons / notes |
|---|---|---|
| Nueva tarea (`OwnTaskDialog`, `aria-labelledby="own-title"`) | Sidebar «Nueva tarea» and a project's «+», Tareas, palette | text «¿Qué hay que hacer?» (optional for work), repo, branch, model, mode (radiogroup «Modo»: Manual / Automático, the default), `code` «Comando que se ejecutará», «Cancelar», «Empezar» |
| Empezar (`StartDialog`, `start-title`) | Task «Empezar ▸» when the repo is unknown or with Alt-click | Repo, Rama, Dónde, Modelo, Esfuerzo, «Cancelar», «Empezar», «Ir al trabajo» |
| Buscar (palette) | `CmdOrCtrl+K` | see Command palette |
| Tour | Help → Tutorial | see Tour |
| Cerrar trabajo (inline confirm, `.ws-confirm`) | «Cerrar trabajo…» on a live work, or Mac notification | «Cerrar», «Cancelar» |
| ¿Fusionar «{title}» en {target}? (`Confirm`) | «Fusionar» on an MR page | «Cancelar», confirm |
| ¿Aplicar este cambio en {branch}? (`Confirm`) | «Aplicar el cambio» in a comment of one's own MR | «Cancelar», «Aplicar» |
| ¿Aprobar «{title}»? (`Confirm`) | «Aprobar» on an MR to review | «Cancelar», «Aprobar» |
| Crear repo (`CreateRepo`, `newrepo-title`) | Ajustes «＋ Crear repo…» (snapshot `create-repo`) | Dónde, Nombre, Descripción, Visibilidad (Privado / Público), «Clonar y añadir a Atril», «Cancelar»/«Cerrar», «Crear» |
| Revisar y aprobar (`ApprovalModal`) | Agent card asking for approval | «Seguir», «Cambiar el documento», «Parar» |
| Document modal (`DocModal`) | Spec / Plan step in the panel, or agent card | tabs «Archivos», «Guardar ⌘S», «Volver a cargar», «Copiar mi texto» |
| QA: Cómo lo probó, Marcar como bug, Qué irá a la MR, captura grande | «Ver cómo», «Marcar como bug», «Publicar en la MR», thumbnail | «Pasar al agente del trabajo», «Crear en Jira», «Enviar {n} imágenes», «Cerrar» |
| Skills: Nueva skill, Quitar plugin, Cambiar ajustes de Claude Code, Cambios sin guardar | «Nueva skill personal» or «Nueva skill de proyecto», plugin remove, writes, leaving the editor | `.skw` dialogs: «Crear», «Cambiar», «Descartar», «Seguir editando» |
| ¿Enviar los fallos a GitHub? (`Crashes`) | Ajustes «Fallos» switch (snapshot `settings-crashes`) | «Activar», «Cancelar» |
| Herramientas que faltan (popover) | Red top-bar chip (`[data-tour="doctor"]`, snapshot `doctor`) | «Copiar», «Instalar», «Volver a comprobar» |

## Shortcuts

| Accelerator | Menu label | What it does |
|---|---|---|
| `CmdOrCtrl+F` | Buscar en la conversación (Work menu) | opens or refocuses the box over the conversation, while a work is on screen |
| `CmdOrCtrl+Shift+P` | Pausar / Reanudar (Work menu) | pauses a working selected work or resumes a paused one |
| `CmdOrCtrl+Return` | Siguiente | goes to the next work/task waiting for you (Work and Tasks screens) |
| `CmdOrCtrl+Shift+F` | Modo foco | toggles focus mode |
| `CmdOrCtrl+E` | Código del trabajo | opens the panel on «Código», with the files the work changed |
| `CmdOrCtrl+Shift+E` | Ampliar código | enlarges the code of the current box |
| `CmdOrCtrl+Shift+A` | Todos los agentes | toggles the all-agents overview |
| `CmdOrCtrl+Alt+Left` | Atrás | leaves focus mode back to the previous work |
| `CmdOrCtrl+K` | Buscar… | opens the command palette |
| `CmdOrCtrl+L` | Ir a la barra lateral | moves keyboard focus to the sidebar |
| `CmdOrCtrl+B` | Mostrar u ocultar la barra lateral | as the button before «Atril» (`.side-toggle`, «Barra lateral»); remembered; `.body.no-side` while hidden |
| `CmdOrCtrl+J` | Ir al panel de Libretto | shows the panel if it is hidden and focuses it; the panel button hides it at any width |
| `CmdOrCtrl+<n>` (n = 1…9) | Trabajo {n} | selects the n-th work (disabled past the work count) |

Help → «Tutorial» has no accelerator. In MR pages `J` / `K` move to the next / previous MR.

## Snapshot views

Names App.tsx accepts from `snapshotView()` (set `ATRIL_SNAPSHOT_VIEW`):
- `work` Trabajo (selects the first work if `ATRIL_SNAPSHOT` workspace flag is set); `tasks` Tareas; `mr` MR; `libretto` Libretto; `qa` QA; `notices` Avisos; `automations` Automatizaciones; `bots` Bots; `skills` Skills; `settings` Ajustes.
- `skills-state` Skills with the first personal skill's detail; `skills-editor` same in «Editar»; `skills-plugins` the «Por instalar» tab; `skills-usage` a skill's usage.
- `mr-score`, `mr-thread`, `mr-lens` MR screen with the first «Mías» row open (score, threads, Libretto drafts).
- `tasks-board` Tareas with a fake board.
- `settings-board` Ajustes with the Jira card and a picked board; `create-repo` Ajustes with «Crear repo» open; `settings-crashes` Ajustes with the failures consent dialog; `settings-harness` Ajustes with every healthy repo's Harness card open.
- `tasks-own` Tareas with the new-task dialog; `tasks-refine` same with «Afinar la petición» answered.
- `palette` palette open with query `listado`; `focus` focus mode on the first work; `overview` «Todos» view.
- `start` Tareas with the Empezar dialog on a fake issue.
- `tour<N>` (e.g. `tour0`, `tour3`) opens the tutorial at step N.
Handled outside App.tsx (same env var): `doctor` (missing-tools popover open), `doc-plan` (the work panel shows the plan document), `activity` (the panel on its activity tab), `subagents` (fake subagents).
