# Skills

Governs: src/main/skills/** src/renderer/skills/**

The skills and slash commands the person's Claude Code has at hand, read from their folders and
settings without calling Claude.

## Outcomes

### Skills: list (skills-list, 20 nov 2026)

The Skills screen, in the rail, shows every skill and command that Claude Code loads for each Atril repo, where each one comes from, its state according to the settings, which ones are not loaded because another with the same name wins, and the detail of each. It writes nothing and does not call Claude.

### Skills: turning on and off (skills-toggle, 23 nov 2026)

From the Skills screen the person turns a skill or command off, on, or to «solo el nombre», and turns a whole plugin off or on, without opening a JSON. Atril writes only the key that changes, in the personal file that really decides, warns the first time, never overwrites a file it does not understand and never touches the `settings.json` that is committed to the repo.

### Skills: editor (skills-editor, 24 nov 2026)

From Skills the person changes the text of their own skill or command, or creates a new one, without leaving Atril and without losing what was there: what changed outside is not overwritten without asking, a broken header is flagged, and leaving with changes asks.

### Skills: plugins (skills-plugins, 24 nov 2026)

From Skills the person sees which plugins their marketplaces offer, installs one for themselves in all repos or only in one, updates or removes it, and adds a new marketplace, without opening the terminal or spending quota; whatever asks to accept a third-party command is done in Terminal, in plain sight.

### Skills: usage (skills-usage, 25 nov 2026)

In Skills the person sees which skills and commands they really use and which have gone 30 days unused, to decide which to turn off, without spending quota: Atril counts it by reading the sessions that Claude Code already stores on the Mac.

### Skills: dense list (skills-dense, 26 nov 2026)

With 150+ skills, the Skills screen reads as a list: one 36 px line per skill with its name, its description, when it was last used, and a mark only when there is something to know (off, a clash, a command, a broken header). Groups by origin fold, with their counts. Plugins and Atril start folded, so a plugin's 40 skills do not bury the person's own. Rows are sorted by most recent use, or by name. The four tiles filter. ↑/↓, Enter and / work from the keyboard. Everything the screen did before still works: search, Todas/Activas/Apagadas, repo selector, detail, state, plugin switch, editor, «Nueva skill», plugins, and usage.

### Skills room (skills-room, 25 dic 2026)

- «Skills y comandos» has two views, «Instaladas» and «Por instalar», with one search that stays when changing view.
- Libretto comes first: its eight phases by their plain names, each in its place or missing.
- Each skill of one's own has its switch on its row, and can be edited, duplicated or deleted, with «Deshacer».
- A piece of Libretto or of a plugin is not edited: «Hacer mi copia».
- What nobody uses is said once, at the top, with one button that turns it off and «Deshacer».
- Before installing, the person reads what a plugin brings and whether it runs commands on this Mac.

### Skill factory (skill-factory, 31 dic 2026)

- Opening Skills with the dock one sees the path of a task, what helps in each step, and which works are in each one now.
- Turning one off there, its place says so at once.

### Skill pieces (skill-pieces, 31 dic 2026)

- One sees the ten pieces, with what is plugged into each and the works that are there.
- One turns a skill off in the list and sees it come unplugged in its piece.
- One installs a skill and sees it, marked as new, in its step; and moves it when it is not that one.

## Scope boundaries

### Skills: dense list (skills-dense, 26 nov 2026)

**In:** `src/renderer/skills/Skills.tsx`; `src/renderer/skills/SkillRow.tsx`, renamed from `SkillCard.tsx` (the card becomes a row; the file keeps `fullName`, `stateLabel`, `originLabel` and `lastUsed`, which the detail uses); `src/renderer/styles.css` (the `.sk*` rules); `src/preload/i18n-es.ts`; `src/renderer/skills/skills.test.tsx`; `bocetos/novedades.html`, `bocetos/novedades/skills-densa.png`, `bocetos/novedades/skills-densa-lista.png`, `bocetos/fase1-nucleo.html`; `scripts/seed-skills.mjs` (the seeded example catalog for the real-app drive); the amended K5, K6, K7, K15, K24, K33 and K37, and the new K40–K44 in the skills spec.
**Out (named):** an on/off switch on each row; remembering folds or sort across visits; virtualised rendering (170 rows of plain buttons need none; if a list ever passes ~1000, window it); drag to reorder; bulk actions on several rows; changes in main or the IPC; the detail panel itself.

### Skills room (skills-room, 25 dic 2026)

In: `src/main/skills/**`, `src/renderer/skills/**`, their styles, texts, types and mock.

Out: editing in a rich editor; a store of our own; ratings; sharing a skill with the team; skills of one's own by drag;
hooks, agents and MCP servers as things to manage here; turning Libretto's pieces off; restoring from the Mac's Trash.

### Skill factory (skill-factory, 31 dic 2026)

In: the view, with the dock. Out: moving a skill to another step by hand, the skills of plugins one by one, the phone, the usual design, how the list works (K5 to K53).

### Skill pieces (skill-pieces, 31 dic 2026)

In: «Factory» with the dock. Out: the usual design, «Installed» and «To install», the phone, dragging a skill from one piece to another, turning on or off one skill of a plugin, telling a step what to run.

## Constraints

### Skills: list (skills-list, 20 nov 2026)

- No call to Claude; only file reads.
- `lstat`/`stat` with caps; an unreadable file does not take the list down.
- Texts through `t()` with an English entry; colors through tokens; errors with `Problem`.
- A skill's body is shown as text, never as HTML.

### Skills: turning on and off (skills-toggle, 23 nov 2026)

- The whole file is never rewritten from the merge: that file is read, one key is changed and it is saved; the other keys and their order stay the same; 2 spaces and a final newline.
- Atomic write: `<file>.tmp` and `rename`. `.claude/` folder created if it does not exist.
- No call to Claude. Tests use `ATRIL_CLAUDE_DIR` and temporary repos; never the real `~/.claude`.
- Texts through `t()` with an English entry; colors through tokens; errors with `Problem`.

### Skills: editor (skills-editor, 24 nov 2026)

- Atomic write (`.tmp` + `rename`) through `realpath` when it exists; folder created on create.
- Cap of 256 KB on save (K9); above it, nothing is saved and it says so.
- No call to Claude. Tests with `ATRIL_CLAUDE_DIR` and temporary repos.
- Texts through `t()` with an English entry; colors through tokens; errors with `Problem`.

### Skills: plugins (skills-plugins, 24 nov 2026)

- Arguments as an array (`execFile`), never a shell string; the plugin name and the source are validated in main.
- Cap of 120 s per operation; past it, the error «Claude Code no ha contestado a tiempo.».
- No call to the model. Tests with a fake `Runner` that records the arguments; never the real `claude`.
- Texts through `t()` with an English entry; colors through tokens; errors with `Problem`.

### Skills: usage (skills-usage, 25 nov 2026)

- No call to Claude; never `~/.claude.json`. Read-only on `claudeDir()/projects`.
- Line-by-line streaming read; a line is looked at with `JSON.parse` only if it contains `"name":"Skill"` or `<command-name>`.
- Texts through `t()` with an English entry; colors through tokens.
- Tests with a temporary `ATRIL_CLAUDE_DIR` and seeded sessions.

### Skills: dense list (skills-dense, 26 nov 2026)

- Renderer only: no new IPC, no change to what main answers, no new dependency.
- Minimal style: grey and the one accent, colours only as tokens; row height 36 px.
- Texts through `t()` with an English entry; the S16/S19 scans stay green.
- Keyboard and screen reader: group headers are buttons with `aria-expanded`; tiles are buttons with `aria-pressed`; rows stay buttons inside a list.
- Test names cited by other criteria are not renamed (lesson mr-page-wide); new test names in double quotes (lesson skills-editor · 8).

### Skills room (skills-room, 25 dic 2026)

- No call to Claude; reading is capped as K9 says. Settings are written only as K13 says.
- Only a listed `personal` or `project` item can be deleted (K20's rule). A symbolic link is deleted as a link, never
  what it points to.
- `src/main/index.ts` does not grow: the handlers register from `src/main/skills/`.

### Skill factory (skill-factory, 31 dic 2026)

- It spends nothing: no call to Claude.
- Whatever is on or off is as the list says it, read from the same place.
- It reads as a list of steps without seeing the drawing; colour never alone.
- With eighty skills it is still a plan: each step shows a few and says how many more.

### Skill pieces (skill-pieces, 31 dic 2026)

- A write goes the way of today: the first asks (K16), a failure says so (K17), what is locked is not pressed (K47).
- Nothing has a place of its own: more in a piece pushes what is below, and no name is on top of another.
- Colour is never the only sign of what is off or new.
- The keyboard reaches everything, and turning one does not lose its focus.

## Prior decisions

### Skills: list (skills-list, 20 nov 2026)

- (2026-11-20, skills-list) Atril reads skills, commands, plugins and their state only from the files Claude Code documents; it never calls Claude for that.
- (2026-11-20, skills-list) With the same name, personal wins over project and a skill over a command of the same origin; plugins do not clash.
- (2026-11-20, skills-list) `skillOverrides` does not apply to plugin skills; a plugin is turned off whole with `enabledPlugins`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Ask `claude` (`/skills`, `claude plugin list`) | spends quota or starts a process per screen; the files are the documented source |
| YAML library (`yaml`) | a new dependency for ~10 flat keys; if full YAML is ever needed, `frontmatter.ts` is changed |
| Write `skillOverrides` already in this change | writing to Claude Code's settings needs its own confirmation and its own contract |

#### Decision log, answers as given (2026-11-20)
- Q: The whole Skills sketch in one change? → A: no: this one is the list, read-only (where each comes from, its state, clashes, search and detail). Turning off (`skills-toggle`), creating and editing (`skills-editor`), plugins (`skills-plugins`) and usage (`skills-usage`) come later (assumed).
- Q: Where are they read from? → A: what Claude Code documents (code.claude.com/docs/en/skills, plugins/loading): personal ones in `~/.claude/skills/<n>/SKILL.md` and commands in `~/.claude/commands/<n>.md`; from each Atril repo, `<repo>/.claude/skills` and `.claude/commands`; plugins from `~/.claude/plugins/installed_plugins.json` (`installPath`), with `skills/<n>/SKILL.md` and `commands/<n>.md` inside; Atril's own from its `librettoDir()` (assumed).
- Q: A skill's state? → A: `skillOverrides` from Claude Code's settings (`on`, `name-only`, `user-invocable-only`, `off`; no key = `on`), merged user < the repo's `.claude/settings.json` < the repo's `.claude/settings.local.json`; a plugin is turned off whole if `enabledPlugins["<plugin>@<marketplace>"]` is `false` in the same merge. `skillOverrides` does not affect plugin skills (documented) (assumed).
- Q: Who wins with the same name? → A: what is documented: personal wins over project; within the same origin, a skill wins over a command. Plugins do not clash (they go with `plugin:`) (assumed).
- Q: `~/.claude` in tests? → A: `claudeDir()` in `paths.ts` with `envPath('ATRIL_CLAUDE_DIR', …)`, like `ATRIL_HOME` (assumed).
- Q: (spec-reviewer) Where does it go in the rail? → A: after Avisos, so that W113 (QA between Libretto and Avisos) stays true; and in ⌘K like Libretto and QA (assumed).
- Q: (spec-reviewer) And `workspaces`, which governs `src/**`? → A: on landing, its `Governs:` gains `!src/main/skills/** !src/renderer/skills/**` by hand (as in mr); `spec-workspaces.md` says so (assumed).
- Q: (spec-reviewer) Do Atril's own follow `skillOverrides`? → A: no: Atril loads Libretto with `--plugin-dir`, so they are plugin ones: state `on`, `enabled: true`, shown as `/libretto:name` (assumed).
- Q: (spec-reviewer) A repo command with the same name as a personal one and as a repo skill? → A: `shadowedBy` is the first that wins: personal before skill. A personal command is also covered by a personal skill (assumed).
- Q: (spec-reviewer) Does `skillOverrides` apply to commands? → A: yes: Claude Code treats commands as old-format skills; same key by name (assumed).
- Q: (spec-reviewer) What do the summary tiles count? → A: Activas = state `on` or `name-only`, not shadowed and with its plugin on; Apagadas = state `off` or plugin off; Choques = how many are shadowed. `user-invocable-only` is in neither of the first two. The «Activas» and «Apagadas» filters use the same (assumed).
- Q: (spec-reviewer) Which repo shows on open? → A: the first in Atril's list, without remembering; with no repos, there is no selector or Proyecto group and it shows «Añade un repo en Ajustes → Repos para ver sus skills.»; if the repo list fails, the Proyecto group is empty with a notice (assumed).
- Q: (spec-reviewer) Plugin name in `/{plugin}:name`? → A: the part of `name@marketplace` before `@` (assumed).
- Q: (spec-reviewer) Commands in subfolders (`commands/a/b.md`)? → A: outside this change; they are ignored (assumed).
- Q: (spec-reviewer) Search in `whenToUse`? → A: yes: name, description and `whenToUse`, case-insensitive (assumed).
- Q: Symbolic links in `~/.claude/skills`? → A: they are followed (linking skills is common), with caps: 300 entries per folder (`skills/` and `commands/` each) and 256 KB per file; whatever passes the cap is not read and it says so (assumed).

### Skills: turning on and off (skills-toggle, 23 nov 2026)

- (2026-11-20, skills-toggle) Atril writes a skill's state in the personal file that wins (user for personal ones and plugins, the repo's `settings.local.json` for project ones) and never in the repo's `settings.json`.
- (2026-11-20, skills-toggle) If a file that wins over it already fixes the key, Atril does not offer the change and says which file fixes it.
- (2026-11-20, skills-toggle) A settings file that is not JSON is never written; it says so and offers to open it.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Always write to `~/.claude/settings.json` | a project skill turned off there would be turned off in every repo with that name |
| Write to the repo's `settings.json` | it belongs to the team and is committed; one click in Atril would change the repo for everyone |
| Write to the file that wins even if it is the repo's | same problem; better to say «Lo fija …» |
| Rewrite from the merge | would lose keys from the other files or copy them where they do not belong |

#### Decision log, answers as given (2026-11-23)
- Q: Where does Atril write a skill's state? → A: in the person's file that wins in K3's merge without touching anything that is committed to the repo: a personal skill or command in `~/.claude/settings.json` (`ATRIL_CLAUDE_DIR`), a project one in `<repo>/.claude/settings.local.json`, always under `skillOverrides[name]` (assumed: `settings.local.json` is personal and wins over the repo's `settings.json`; the repo's `settings.json` belongs to the whole team and is not touched).
- Q: And a plugin? → A: `enabledPlugins["<plugin>"]` in `~/.claude/settings.json`; turning on writes `true` (does not delete the key) (assumed).
- Q: And if a file that wins over it (the repo's `settings.json` or `settings.local.json`, for a personal one or a plugin) already fixes that key? → A: the change is not offered: the control comes out disabled with «Lo fija {archivo}» (path relative to the repo) (assumed: writing where it has no effect misleads).
- Q: Is there a prompt before writing? → A: the first time Atril is about to write to Claude Code's settings, a dialog «Atril va a cambiar tus ajustes de Claude Code» with the file, the key and the value, «Cambiar» and «Cancelar», and the checkbox «No volver a preguntar»; when ticked, it is remembered in Atril's state (`ui.json`, `skillsWriteOk: true`) (assumed).
- Q: What happens with an unreadable settings file or one that is not JSON? → A: it is never overwritten: `Problem` «No he podido cambiar tus ajustes de Claude Code.» with the file and «Abrir el archivo» (assumed: K10 treats it as empty for reading; writing over it would erase whatever the person has).
- Q: Where is the control? → A: in the detail panel (K7): «Estado» with four options (Activa, Solo el nombre, Solo si la llamas tú, Apagada) for personal and project; in each plugin's bar, an «Activo» switch; Atril's own stays read-only (assumed).
- Q: (spec-reviewer) The plugin with no repo? → A: the call carries the repo picked on the screen (`{ plugin, enabled, repoId? }`) and the lock is computed with it (assumed).
- Q: (spec-reviewer) A skill that comes from a plugin? → A: it is rejected: `skillOverrides` does not apply to plugin skills (skills-list Prior decision); the plugin is turned off whole (assumed).
- Q: (spec-reviewer) `skillOverrides` or `enabledPlugins` that already exist and are not an object? → A: rejected like invalid JSON; never overwritten (assumed).
- Q: (spec-reviewer) Two with the same name (personal and project, or skill and command)? → A: `skillOverrides` goes by name, so the change holds for every one of that name that this file reads; the list main answers shows it as is and the note says «También cambia {n} más con el mismo nombre.» when there are any (assumed).
- Q: (spec-reviewer) How does the screen know the file? → A: main gives each changeable item `writesTo` (absolute path of the target file) in addition to `lockedBy` (assumed).
- Q: (spec-reviewer) «Abrir el archivo»? → A: it becomes «Ver en Finder» with a new IPC `atril:skills:reveal` that receives the item, not a path, and shows its `writesTo` in Finder (or its folder if it does not exist); it shows whenever the item has `writesTo` (assumed: main never opens a path the renderer sends).
- Q: (spec-reviewer) Does `skillsWriteOk` survive in `ui.json`? → A: yes, with W215 in `spec-workspaces.md` and its test in `src/main/ui.test.ts` (assumed).
- Q: Do open sessions notice? → A: not promised: after writing, a note «Hecho. Las sesiones nuevas de Claude Code ya lo cargan así.» (assumed: it is not verified whether Claude Code rereads settings live).

- Q: (builder) How is the detail photographed? → A: dev-only view `ATRIL_SNAPSHOT_VIEW=skills-state` that opens the first personal skill; named in Scope (assumed).

### Skills: editor (skills-editor, 24 nov 2026)

- (2026-11-24, skills-editor) Only personal and project skills and commands are edited; plugin and Atril ones are read-only.
- (2026-11-24, skills-editor) Atril does not overwrite a file that changed outside since it was opened unless the person chooses «Guardar el mío encima».
- (2026-11-24, skills-editor) Main only reads or writes the `path` of a personal or project item that it lists itself, inside `claudeDir()` or the repo's `.claude`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Open the file in the system editor | it leaves Atril and there is no telling when it ends; Pau wants everything inside |
| CodeMirror/Monaco | a big dependency for markdown with a header |
| Compare by modification date | a `touch` or a checkout gives a false conflict; content is exact |
| Reject a broken header | it is the person's file; they may want to save it half-done |

#### Decision log, answers as given (2026-11-24)
- Q: What can be edited? → A: the whole file (header and body) of `personal` and `project` skills and commands; plugin and Atril ones stay read-only (assumed: plugin ones are overwritten by the plugin's next update; Atril's come with the app).
- Q: How? → A: «Editar» in the detail (K7) swaps the text for a monospaced text area with the file as is; «Guardar» and «Descartar»; ⌘S saves (assumed: a code editor with highlighting is a new dependency for a markdown file).
- Q: And if the file changed on disk since it was opened? → A: it is not saved: «Este archivo ha cambiado fuera de Atril.» with «Cargar el de disco» (loses what was typed) and «Guardar el mío encima» (assumed: it compares by content, not by date).
- Q: And a broken header? → A: it is saved anyway, because it is the person's file, but first it warns «La cabecera no se entiende: Claude Code puede ignorar esta skill.» with «Guardar igual» and «Seguir editando» (assumed).
- Q: Leaving with unsaved changes? → A: Escape, «Cerrar», opening another card or changing repo ask «Tienes cambios sin guardar. ¿Descartarlos?» (assumed: like M43).
- Q: Creating a new one? → A: «Nueva skill» in the Personal and Proyecto groups: a name (lowercase, digits and hyphens, 1–64, starts with a letter) and «Crear», which writes `<carpeta>/skills/<nombre>/SKILL.md` with `name` and an empty `description`, and opens it in «Editar»; if a skill with that name already exists in that origin, it is not created (assumed).
- Q: Deleting? → A: outside this change (assumed: a delete needs trash and undo; it goes separately).
- Q: (spec-reviewer) A symbolic link that points outside? → A: it is written through, as in skills-toggle; what is checked is that the listed path (unresolved) falls inside `claudeDir()` or the repo's `.claude` (assumed).
- Q: (spec-reviewer) What counts as a broken header worth a warning? → A: main decides it with K2's same parser: broken, or no header (`---` on the first line); the renderer does not parse (assumed: that way there are not two parsers that drift apart and `frontmatter.ts` does not move).
- Q: (spec-reviewer) Leaving the screen with changes? → A: the draft is kept in memory per file; on returning and opening that skill, the editor comes up with it and «Tienes cambios sin guardar de antes.» (assumed: there is no need to stop the rail or ⌘K).
- Q: (spec-reviewer) Where does the whole file come from? → A: an IPC `atril:skills:read` gives it; a file over 256 KB is not opened («Es demasiado grande para editarla aquí.») (assumed).
- Q: (spec-reviewer) And if I change `name:` in the header? → A: the item is identified by its `path` (which main checks against the list), not by name, so the panel stays on the same file with the new name (assumed).
- Q: (spec-reviewer) Lock the repo while saving? → A: yes, like K18 (assumed).
- Q: (builder) The editor's photo? → A: a photo view `skills-editor` in `App.tsx` and `Skills.tsx`, like `skills-state` (assumed: App.tsx falls outside the written Scope, it is added).
- Q: How does main know which file? → A: the request carries an item's `path` and the `repoId`; main rereads the list and only accepts a `path` that is exactly that of a listed `personal` or `project` item (assumed).

### Skills: plugins (skills-plugins, 24 nov 2026)

- (2026-11-24, skills-plugins) Atril manages plugins only through `claude plugin … --json`, never by writing their files.
- (2026-11-24, skills-plugins) Atril never accepts a plugin's command on the person's behalf (`-y`, `--accept-command`); that is done in Terminal.
- (2026-11-24, skills-plugins) `user` and `local` scopes only; never `project`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Write `installed_plugins.json` and clone by hand | the documentation says they are internal records; it would break in any version |
| Pass `-y` so it does not fail | it would accept a third-party command on the person's behalf |
| `project` scope | it writes the repo's `settings.json`, which is committed |

#### Decision log, answers as given (2026-11-24)
- Q: How does Atril install a plugin? → A: with Claude Code's documented CLI, `claude plugin … --json`, through the `Runner` in `src/main/run.ts`; never by hand-writing `installed_plugins.json` or cloning (assumed: the documentation says those files are «records», not an API; `--json` is an interface: an object on the last line of stdout with `outcome`).
- Q: Does it spend quota? → A: no: according to the documentation, install/uninstall/update/list and `marketplace add` are local, git and network operations; only `claude plugin eval` uses the model, and Atril does not call it (assumed: the documentation does not say it outright for every command).
- Q: In which scope? → A: «Para mí, en todos los repos» (`--scope user`, the default) or «Solo para mí en {repo}» (`--scope local`, with the repo as working directory); never `project`, which writes the `settings.json` that is committed (assumed: same rule as skills-toggle).
- Q: And if the plugin asks to accept a command (`--accept-command`, `-y`)? → A: Atril never passes `-y` or `--accept-command`: if the CLI fails for that, the error offers «Hacerlo en Terminal» with the exact command, so the person reads and accepts it there (assumed: accepting a third-party command is a decision not made with an Atril click).
- Q: What can be done? → A: see the catalog of the added marketplaces with search and install; on each installed plugin, «Actualizar» and «Quitar» (with confirmation); add a marketplace by its source (`owner/repo` or URL) (assumed).
- Q: What is left out? → A: removing marketplaces, updating marketplaces, auto-update, configuring plugins (`configure`), `eval`, `project` and `managed` scope (assumed).
- Q: And if `claude` is missing? → A: the usual `Problem` «No encuentro Claude Code en este Mac.» with the doctor's fix (assumed).
- Q: Several at once? → A: no: one plugin operation at a time; the buttons stay disabled while it lasts and so does the repo selector (K18) (assumed).

- Q: (spec-reviewer) With which scope does it update or remove an installed plugin? → A: the CLI says: K27's `installed` carries `scope` and `projectPath`; the bar uses the `user` install, or the `local` one whose `projectPath` is the picked repo; if there are only others (`project`, `managed`, `local` of another repo), there are no buttons and it shows «Instalado en otro ámbito: se gestiona fuera de Atril.» (assumed: `installed_plugins.json` is not read for this).
- Q: (spec-reviewer) How does the screen tell failures apart? → A: main does not reject: it answers `{ list }`/`{ catalog }` or `{ error, code }` with `code` `invalid`, `missing`, `timeout`, `busy` or `failed`; with `missing`, the `Problem` is «No encuentro Claude Code en este Mac.» with the doctor's fix for `claude` (`atril:doctor:install`) and without «Hacerlo en Terminal» (assumed).
- Q: (spec-reviewer) Terminal with `user` scope and no repo? → A: no `cd`; with a repo, with `cd`; it answers `{ ok: true }` or `{ error }`, like `inTerminal` (assumed).
- Q: (spec-reviewer) Two operations at once in main? → A: main prevents that too: a second K28/K29 while another runs answers `{ error, code: 'busy' }` without running anything (assumed: like `refine.ts`).
- Q: (builder) Files outside Scope? → A: `bocetos/qa-final.html` (the step «Plugins desde Atril contra la CLI real», requested by the brief) and `src/renderer/App.tsx` (one line: the photo view `skills-plugins`); they enter Scope (assumed).
- Q: (builder) Does K27 block with `busy`? → A: only while a K28/K29 runs; a catalog read does not block another, because the screen and the dialog ask for it at once (the photo uncovered it); a test covers it (assumed).

### Skills: usage (skills-usage, 25 nov 2026)

- (2026-11-25, skills-usage) Usage comes from Claude Code's sessions in `claudeDir()/projects`, never from `~/.claude.json` or a call to Claude; a line that is not understood is skipped.
- (2026-11-25, skills-usage) Only 30 days are looked at and only the files modified within them; what was counted is kept in memory per file (`mtime` + size) — ponytail: in memory, persist if the first open is slow.
- (2026-11-25, skills-usage) An invocation matches the card by the name the card shows without the slash (`name` or `{plugin before @}:name`).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Read `~/.claude.json` | touching it is forbidden; and we do not know that it stores dates |
| Claude Code hooks that record each use | writes to the person's settings and only counts from today |
| Persist the count in `ATRIL_HOME` | more code and a cache to invalidate; in memory is enough until measured |
| Reread everything every time | ~3.5 GB; even with the 30-day filter, the cache saves almost everything |

#### Decision log, answers as given (2026-11-25)
- Q: Where does usage come from? → A: from the sessions Claude Code stores in `claudeDir()/projects/*/*.jsonl` (and their `*/<session>/subagents/*.jsonl`): a line with a `tool_use` `"name":"Skill"` counts `input.skill`; a line from the person with `<command-name>/x</command-name>` counts `x` (assumed: Claude Code documents no other usage record; `~/.claude.json` is not touched; the format is not documented, so a line that is not understood is skipped and never breaks the screen).
- Q: How far back? → A: 30 days, and only files modified in those 30 days are opened (assumed: there are ~3.5 GB of sessions; reading everything every time is not viable).
- Q: Does every opening of Skills reread everything? → A: no: main keeps in memory what was counted per file together with its `mtime` and size and only rereads those that changed; one read at a time (assumed: persist it to disk if the first open turns out slow).
- Q: How is an invocation matched to a card? → A: by the name the card shows without the slash: `name` for personal and project, `{plugin before @}:name` for plugin and Atril (assumed: it is what is typed and what `Skill` receives).
- Q: What does it show? → A: on each card, «usada hace {n} días» / «usada hoy» / «sin usar en 30 días»; a tile «Sin usar en 30 días» next to Activas, Apagadas and Choques, which filters; in the detail, «Uso · últimos 14 días» with 14 bars, «{n} veces en 30 días» and «Según las sesiones de Claude Code en este Mac.» (assumed: like the sketch, without the donut).
- Q: «Apagar todas» the unused ones? → A: out (assumed: it is N writes at once and deserves its own change with undo).
- Q: (spec-reviewer) Which cards state usage and which count as «sin usar»? → A: all state it except those that are not loaded (`shadowedBy`), which say nothing; a name with no entry is «sin usar en 30 días»; the tile and the filter count those Claude can use: not `off`, not `shadowedBy` and `enabled` other than `false` (includes «Solo si la llamas tú», which is exactly the one that only counts if you type it) (assumed).
- Q: (spec-reviewer) Two cards with the same name in different repos? → A: they share the count: the sessions do not say which repo a skill with that name came from; per-repo usage is out (assumed).
- Q: (spec-reviewer) Is usage requested again when changing repo? → A: no: once per visit to the screen; usage does not depend on the repo (assumed).
- Q: (spec-reviewer) Scale and date of the bars? → A: proportional to the maximum of those 14 days; with everything at 0, all at the minimum (2 px); the label with short day and month from the locale, e.g. «25 nov: 3» (assumed).
- Q: (spec-reviewer) Empty «sin usar» filter? → A: «No tienes ninguna sin usar.» (assumed).
- Q: (photo) Do Atril's own count as candidates to turn off? → A: no: they come with the app and are not turned off one by one; their card does state usage (assumed).
- Q: And if reading usage fails or is slow? → A: the list never waits for usage; if it fails, the cards say nothing about usage and there is no tile (assumed: usage is an extra, not the screen).

### Skills: dense list (skills-dense, 26 nov 2026)

- (2026-11-26, skills-dense) A row shows its state but does not change it; the detail and the plugin group's switch do (assumed).
- (2026-11-26, skills-dense) While a search or filter narrows the list, groups with matches open and groups without hide; otherwise each group keeps its own fold, plugins and Atril starting folded (assumed).
- (2026-11-26, skills-dense) The tiles and Todas/Activas/Apagadas are one filter; «Choques» is a fourth filter (assumed).
- (2026-11-26, skills-dense) No virtualisation — ponytail: plain rows up to ~1000 items; window the list past that.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| ARIA `grid`/`treegrid` with roving tabindex | more keyboard contract than asked (cells, Home/End, row vs cell focus); a list of buttons is what it is, and it reads better |
| Keep `<details>`, controls outside the summary | a plugin's controls in two places; forcing `open` while narrowing fights the element's own toggle event |
| Virtualised list (react-window or by hand) | a new dependency or a scroll engine for 170 rows that render in a few ms; named in Prior decisions with its ceiling |
| Row as a `<table>` | columns are nice, but a table of buttons announces worse and fights the group headers |

#### Decision log, answers as given (2026-11-26)
- Q: Where does the Spanish go? → A: ~~the Spanish text is the `t()` key, English in `i18n-en.ts`~~ → wrong: that was read off a stale branch. Main had already made English the source (`16d8158`); the keys are English and the Spanish goes in `src/preload/i18n-es.ts`, as the brief said. Fixed when merging main.
- Q: Does a row switch the skill on and off itself? → A: no: the row shows the state; changing it stays in the detail (K15) and in the plugin group's switch (assumed: an inline switch puts a settings write one stray click away in a list built for scanning; if wrong, it is one switch per row calling the same `setState`).
- Q: Which marks does a row keep? → A: only what the group and the filter do not already say: «comando», a state other than «Activa», the clash («No se carga: …»), «Claude no la usa sola», «Cabecera ilegible». No origin and no «Activa». The plugin name is already in the row's `/plugin:name` (assumed).
- Q: A collapsed plugin group while searching? → A: while a search or a filter narrows the list, every group with matches opens and every group without matches hides; clearing gives each group back the state it had (assumed: a search that finds a row inside a closed group and hides it reads as «nothing found»).
- Q: The plugin controls (switch, Actualizar, Quitar) once each plugin is its own group? → A: in the group's header, beside the button that folds it; «Añadir plugin» and the plugin notes stay in a «Plugins» line above the plugin groups (assumed: a control inside `<summary>` is not reachable cleanly, so the header is a fold button plus its controls).
- Q: «Recientes» before the usage answers? → A: by name until it answers; also when it fails (assumed: K37 already says nothing about use then).
- Q: Is the fold state remembered across visits? → A: no: per visit, kept across repo picks (assumed: one more `ui.json` key for little gain).
- Q: How do the tiles and the Todas/Activas/Apagadas buttons relate? → A: they are one filter: the «Activas» tile and the «Activas» button are pressed together; «Choques» adds a filter of its own (assumed).
- Q: «20+ rows on a screen»? → A: rows are 36 px, and the tiles become one-line buttons so the header takes less room; checked in the real app at Pau's window size (1440×884) with a seeded catalog of 170 example skills, photos in `bocetos/novedades/skills-densa.png` and `skills-densa-lista.png` (assumed: «a screen» means the list once scrolled past the header).
- Q: The seeded catalog? → A: ~~a scratchpad script~~ → `scripts/seed-skills.mjs` after the spec review: it writes a temporary `ATRIL_CLAUDE_DIR` (skills, two plugins, sessions for usage) and `ATRIL_HOME`, example names only (assumed).
- Q: (phase 5) How to build it? → A: rows and fold groups inside the existing screen: `SkillCard` becomes `SkillRow`, a small `SkillGroup` (header button + controls slot + list) replaces `<details>`, one sort and one filter state in `Skills.tsx`, arrows handled on the list, «/» on the window while the screen is mounted. Lost: an ARIA `grid`/`treegrid` with roving tabindex (more keyboard contract than asked, and screen readers announce grids worse for a list of buttons); keeping `<details>` and putting the plugin controls outside the summary (two places for one plugin, and `<details>` cannot be forced open while narrowing without fighting its own toggle) (assumed).
- Q: (spec-reviewer) K6, K15, K24, K33 still say card and bar? → A: amended in this change: «row» for card, «plugin group header» for bar; K6 keeps the Activas/Apagadas empty messages, K42 adds only Choques (assumed).
- Q: (spec-reviewer) Which segmented button is pressed under «Choques» or «Sin usar»? → A: none (assumed: «Todas» pressed would say every item shows).
- Q: (spec-reviewer) What is «narrowed», and what does a header do then? → A: narrowed = the search holds non-blank text or the filter is not «Todas»; the sort never narrows. While narrowed the headers are disabled (the groups are forced open) and the remembered folds do not change (assumed).
- Q: (spec-reviewer) The two numbers on a plugin header? → A: the fold button counts the rows it shows now; «{n} skills» counts all of that plugin's items (assumed).
- Q: (spec-reviewer) Footers while narrowed? → A: «Nueva skill» and the project's empty note show only when not narrowed; the «Plugins» line («Añadir plugin», notes, problems) always shows (assumed: they are actions, not results).
- Q: (spec-reviewer) Sorting shadowed rows and ties? → A: a shadowed row sorts with the rows with no use; equal `last` goes by name (assumed).
- Q: (spec-reviewer) Enter, the editor and leaving the search box? → A: Enter on a row opens its detail; «text field» includes the editor's textarea; ↓ in the search box moves to the first visible row (assumed).
- Q: (spec-reviewer) K44 is a string check? → A: accepted ceiling: jsdom has no layout; the test also checks no other `.skr` rule sets a height, and the real-app photo carries the rest (assumed).
- Q: (spec-reviewer) «20+ rows» has no threshold and its script is not committed? → A: the seed goes to `scripts/seed-skills.mjs` (example names only) so the drive can be repeated; the photo at 1440×884, scrolled into the list, must show at least 20 whole rows, counted in the report (assumed).
- Q: (spec-reviewer) A row in a switched-off plugin? → A: dimmed, with no mark: a row is dimmed when `state` is `off`, `enabled` is false or it is shadowed; the header says «apagado entero» (assumed).
- Q: (spec-reviewer) `i18n-es.ts` is governed by workspaces? → A: as in every skills change: new entries only, covered by the S16/S19 scans; no workspaces delta (assumed).
- Q: (work-reviewer) The photo shows 15 rows, not 20? → A: the first photo is the top of the screen; a second, `bocetos/novedades/skills-densa-lista.png`, is scrolled past the header and shows 21 whole rows, counted by the drive script. Both are cropped above the bottom quota bar, which shows the real account's numbers (assumed).
- Q: (work-reviewer) 171 or 203? → A: 171 seeded example items plus Atril's own 32 = 203 in the heading; the docs say both (assumed).
- Q: (work-reviewer) The «Resumen» label on the tiles? → A: kept: the tiles and the Todas/Activas/Apagadas buttons share names, and the group label is what tells them apart for a screen reader and for the tests; in scope (assumed).
- Q: Interview? → A: none: CLAUDE.md says to go on without asking and mark the recommended option `(assumed)`; every line above is that.

### Skills room (skills-room, 25 dic 2026)

- A row changes its state with a switch: this replaces skills-dense's «A row shows its state but does not change it».
- What Atril cannot recognise in a plugin counts as something that runs: a false «it runs nothing» is the one mistake
  this screen must not make.
- Atril shows of a plugin not installed only what it can read on this Mac, and says when it cannot.
- A deleted skill goes to the Mac's Trash AND keeps one copy in Atril's home until the next delete or launch: that copy
  is what «Deshacer» uses. Ceiling: only the last delete can be undone, and nothing over 50 MB.
- Turning many off is one write per settings file, checked whole before the first byte.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Delay the real delete ten seconds and call that «Deshacer» | closing Atril in between would leave a skill the person was told is gone |
| Cloning each plugin to say what it brings | network and disk for 318 plugins, before anybody asked for one |
| A «Repair» for Libretto | Atril cannot write inside its own signed app |

#### Decision log, answers as given (2026-12-25)
- Q: a new screen, or the Skills one? → A: the Skills one: it already lists, edits, creates, turns on and off, installs plugins and shows use (assumed)
- Q: what can be known of a plugin before it is installed? → A: its contents only when its marketplace carries them on this Mac (checked: 57 of 318 today); of the rest, its author and its page, and Atril says so rather than guess (assumed)
- Q: can Libretto lack a phase? → A: Atril gives its own Libretto to every agent, inside the app: a missing piece means a damaged app, so the way out is to download Atril again, not a «Repair» that cannot repair (assumed)
- Q: undoing a delete, when the Mac's Trash cannot be told to give back? → A: Atril keeps its own copy of the last thing deleted until the next delete or the next launch (assumed)
- Q: turn off unused plugin skills too? → A: no, a plugin is switched whole; the button counts only what it can turn off (assumed)

### Skill factory (skill-factory, 31 dic 2026)

- The step of a skill comes from a fixed list of words, tried in order; the first that is in its name wins over any in its description.
- The steps are the ten skills of Libretto that end in a merge request, with their plain names.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| an SVG with fixed places, as in the sketch | it does not fit at 1000 px, and names are cut |
| Claude sorts the skills | it spends the plan for what a few words say |
| a library for diagrams | ten boxes in a row need none |

#### Decision log, answers as given (2026-12-31)
- Q: what is the path? → A: Libretto's ten steps, the ones Atril brings, from the task to the MR (assumed, as in the sketch)
- Q: how does Atril know which step a skill of one's own helps in? → A: by the words of its name and description, a fixed list in the code; Claude is not asked (assumed; if it is wrong often, a choice by hand is the next change)
- Q: and what fits nowhere? → A: «In every step», with the ones of Libretto that act in all (assumed)
- Q: can a step of Libretto be turned off? → A: no, Atril brings them read-only (K14); one that is missing is stepped over (assumed)
- Q: does the list go? → A: no: «Factory», «Installed», «To install»; the factory first (assumed)
- Q: in the usual design? → A: no (assumed, by «el de siempre»)

### Skill pieces (skill-pieces, 31 dic 2026)

- The step of a skill is worked out from its words (K54); what the person chose wins over it, and is kept in `ui.json`, never in the skill.
- What is new is what the person has not had in front in this screen, kept by its name: the date of a file is that of its copy, not of its install.
- The factory has the skills of plugins, which K56 left out: they are what is installed.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a belt, a metro line, a score, music stands | shown; he chose the pieces |
| the switch inside each plugged one | too small a target, and four per piece hide the rest |
| the date of the file to know what is new | a copy keeps the old date, and an update changes it |
| the step written in the skill's header | it would change a file of the person, or of their team |

#### Decision log, answers as given (2026-12-31)
- Q: belt, metro, pieces, score or stands? → A: the pieces
- Q: how are they turned on and off? → A: a list beside, with a switch each
- Q: a note as the mark of each one? → A: no icons of music; its first letter
- Q: what does a press on a plugged one do? → A: turns it off or on, when it has a switch of its own; one of a plugin or of Libretto opens its detail (assumed)
- Q: and the skills of a plugin? → A: they are plugged in too, and are turned on or off with their plugin, from its row in the list (assumed)
- Q: and one turned off, does it go last? → A: not while it is in sight: it stays where it was pressed (assumed, after the cold reading)
- Q: "cada vez que instala una skill, se replantea" → A: yes, also one installed outside Atril: it is read again on coming back to the window
- Q: one that landed in the wrong step? → A: its step is chosen by hand and kept in this Mac (assumed)

## Task breakdown

## Verification criteria

### Skills: list (skills-list, 20 nov 2026)

- **K1** When the window asks `atril:skills:list(repoId?)`, main shall answer `{ items, warnings }` with one item per skill (`skills/<n>/SKILL.md`) and per command (`commands/<n>.md`, top level only) found in: `claudeDir()` (origin `personal`); the `.claude` folder of the repo `repoId` from Atril's repo list (origin `project`; none when `repoId` is absent, unknown or the repo list fails, which adds one warning); each plugin in `claudeDir()/plugins/installed_plugins.json` by its `installPath` (origin `plugin`, `plugin` = its `name@marketplace`); and Atril's Libretto folder (origin `atril`, `plugin` = `libretto`). Each item shall carry `name` (frontmatter `name`, else the folder or file name), `kind` (`skill` | `command`), `origin`, `path`, `description`, `whenToUse`, `argumentHint`, `allowedTools`, `model`, `effort`, `disableModelInvocation`, `userInvocable`, and `body` (the text after the frontmatter).
  Proof: src/main/skills/skills.test.ts lists skills and commands from every origin with their header
- **K2** If a folder is missing, then main shall add nothing for it; if a `SKILL.md` or command file has no valid frontmatter, then main shall list it with `broken: true`, its name from the folder or file and the rest of the answer intact.
  Proof: src/main/skills/skills.test.ts a broken header never hides the rest
- **K9** If a file passes 256 KB, or a `skills/` or `commands/` folder holds more than 300 entries, then main shall not read that file or the entries past the 300th, and shall add one warning naming the folder.
  Proof: src/main/skills/skills.test.ts a huge file or folder is cut with a warning
- **K10** If `installed_plugins.json` or any of K3's settings files is unreadable or not JSON, then main shall treat it as empty and add one warning naming the file.
  Proof: src/main/skills/skills.test.ts an unreadable settings or plugins file is a warning
- **K3** Main shall set each `personal` and `project` item's `state` from `skillOverrides[name]` (`on`, `name-only`, `user-invocable-only`, `off`; absent or unknown = `on`), commands included, merged user `settings.json` < repo `.claude/settings.json` < repo `.claude/settings.local.json` (only the user file when there is no repo); each `plugin` item's `state` shall be `on` with `enabled` from `enabledPlugins["<plugin>"]` in the same merge (absent = `true`); each `atril` item shall be `on` and `enabled`.
  Proof: src/main/skills/skills.test.ts state comes from skillOverrides and plugins from enabledPlugins
- **K4** Main shall set `shadowedBy` on a `personal` or `project` item to the first that applies: `'personal'` when it is a project item and a personal item has its `name`; `'skill'` when it is a command and a skill of its origin has its `name`. Plugin and Atril items are never shadowed; a shadowed item keeps its `state`.
  Proof: src/main/skills/skills.test.ts a personal skill wins over the repo's and a skill over a command
- **K5** When the person opens «Skills» from the rail (after Avisos) or from ⌘K, the screen shall show the heading «Skills y comandos» with the number of items; the lead «Las skills y los comandos / que tu Claude Code tiene a mano en cada trabajo. Los lee de sus carpetas, sin gastar cuota.»; a repo selector of Atril's repos with the first picked (with none: no selector, no Proyecto group, and «Añade un repo en Ajustes → Repos para ver sus skills.»); the tiles «Activas» (items with `state` `on` or `name-only`, not shadowed, and `enabled` when they have it, with «~{n} tokens de contexto», n = characters of name + description + whenToUse of those items ÷ 3.2, rounded), «Apagadas» (`state` `off`, or `enabled` false) and «Choques» (shadowed items); and the groups «Libretto» («solo lectura», K46), «Personal», «Proyecto ({repo})» and one group per plugin, each with a header button naming it and the number of rows it shows, a plugin's header also showing «{plugin} · {n} skills · activo | apagado entero» and its controls (K15, K33). Each row shall show `/name` (plugin and Atril items `/{plugin before @}:name`), the description on one line, and only these marks when they apply: «comando» for commands, the state when it is not `on` («Solo el nombre», «Solo si la llamas tú» or «Apagada»), «No se carga: gana la personal» or «No se carga: gana la skill» when shadowed, «Claude no la usa sola» when `disableModelInvocation`, «Cabecera ilegible» when `broken`; a row shall not show its origin nor «Activa»; a row shall be dimmed when its `state` is `off`, its `enabled` is false or it is shadowed. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx the screen groups every skill by where it comes from
- **K6** When the person types in «Buscar por nombre o por lo que hace» (matching name, description or whenToUse, case-insensitive) or picks «Todo», «Skills» or «Comandos» (its `kind`), the screen shall show only the matching rows; with a search and none it shall say «Nada se llama «{q}».» with «Borrar la búsqueda»; with no search and none, «No tienes ninguna activa.», «No tienes ninguna apagada.» or, by kind, «No tienes ninguna.»; a repo with no project items shall say «{repo} aún no tiene skills propias.» while nothing narrows the list (K40).
  Proof: src/renderer/skills/skills.test.tsx search and filter narrow the cards
- **K11** If the reply for a repo arrives after the person has picked another repo, then the screen shall drop it and show only the picked repo's items.
  Proof: src/renderer/skills/skills.test.tsx a late reply for the previous repo is dropped
- **K7** When the person activates a row, a detail panel shall open with `/name`, origin, state, the description, the header fields that are set, the instructions as plain text (markup shown literally) and the path; Escape or «Cerrar» shall close it and return focus to the row.
  Proof: src/renderer/skills/skills.test.tsx a card opens its detail and escape closes it
- **K8** If `atril:skills:list` rejects, then the screen shall show a `Problem` «No he podido leer tus skills.» with «Volver a intentar» and the error in its detail; each of `warnings` shall show as a note under the heading.
  Proof: src/renderer/skills/skills.test.tsx a failed read says why and offers to retry

### Skills: turning on and off (skills-toggle, 23 nov 2026)

- **K12** Main shall give each `personal`, `project` and `plugin` item `writesTo`, the absolute path of the file K13 writes its key to, and a `lockedBy` naming the settings file (path relative to the repo) that fixes its key when a file later in K3's merge than `writesTo` sets that key (`skillOverrides[name]`, or `enabledPlugins[plugin]` for a plugin item); otherwise no `lockedBy`. `atril` items shall have neither.
  Proof: src/main/skills/skills.test.ts a key fixed by a later file is locked
- **K13** When `atril:skills:set` is called with an item (origin, name, repoId) and a state, main shall set `skillOverrides[name]` to that state in `~/.claude/settings.json` for a `personal` item or in `<repo>/.claude/settings.local.json` for a `project` item (creating the file and `.claude/` when missing); when called with a plugin, a boolean and the repoId the screen has picked, it shall set `enabledPlugins[plugin]` in `~/.claude/settings.json`; every other key of the file, and its order, shall stay as it was, written with 2-space indent and a final newline, through `<file>.tmp` and `rename`; when the file is a symlink it shall write through to its target and leave the link in place; it shall answer the new list (K1–K4). One test holds every clause.
  Proof: src/main/skills/skills.test.ts set writes one key in the file that decides
- **K14** If the file to write is not valid JSON or not an object, or its `skillOverrides`/`enabledPlugins` exists and is not an object, or the item is `atril` or `plugin` origin (a plugin is switched whole), or its `lockedBy` (computed with the call's repoId) is set, or the state is not one of K3's four, then main shall reject (and `atril:skills:reveal` shall reject an `atril` item) naming the file or the reason and leave every file byte-identical.
  Proof: src/main/skills/skills.test.ts set refuses and leaves the files alone
- **K15** When the person opens a `personal` or `project` item's detail (K7), the panel shall show «Estado» with «Activa», «Solo el nombre», «Solo si la llamas tú» and «Apagada» (the current one picked); picking another shall call `atril:skills:set` and, when it answers, show the new state on the row and «Hecho. Las sesiones nuevas de Claude Code ya lo cargan así.», plus «También cambia {n} más con el mismo nombre.» when other personal or project items share the name and read the same file; each plugin group header shall have a switch «Activo» doing the same with `enabledPlugins`, shown whether the group is folded or not; with `lockedBy` the control shall be disabled with «Lo fija {file}»; an `atril` item shall have no control. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx state and plugin switch write through set
- **K18** While a write (K13) is pending, the repo selector shall be disabled, so the answer for one repo never lands under another (K11).
  Proof: src/renderer/skills/skills.test.tsx the repo cannot change while a write is pending
- **K16** While `skillsWriteOk` is not set in Atril's state, when the person changes a state or a plugin switch, the screen shall first show the dialog «Atril va a cambiar tus ajustes de Claude Code» with `writesTo`, the key (`skillOverrides.{name}` or `enabledPlugins.{plugin}`) and the value, «Cambiar», «Cancelar» and «No volver a preguntar»; «Cancelar» or Escape shall write nothing and leave the control as it was; «Cambiar» shall write; with the box ticked it shall also store `skillsWriteOk: true`, after which no dialog shall show. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx the first write asks and can be told not to again
- **K17** If `atril:skills:set` rejects, then the screen shall show the `Problem` «No he podido cambiar tus ajustes de Claude Code.» with «Ver en Finder» (calls `atril:skills:reveal` with the item, which shows `writesTo` in Finder, or its folder when the file does not exist) and the error in its detail, and the control shall show the state it had. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx a failed write says why and keeps the old state

### Skills: editor (skills-editor, 24 nov 2026)

- **K19** When `atril:skills:save` is called with `{ path, repoId?, base, text, force?, allowBroken? }` where `path` is a listed `personal` or `project` item's `path`, main shall answer in this order — if the file no longer equals `base` and `force` is not set, answer `{ conflict: true, disk }` (the file's current text) and write nothing; else if `text`'s header is broken by K2 or missing (first line not `---`) and `allowBroken` is not set, answer `{ brokenHeader: true }` and write nothing; else write `text` to that file (through `realpath`, via `.tmp` and `rename`) and answer `{ list }` with the new list. One test holds every clause.
  Proof: src/main/skills/skills.test.ts save writes the item's file unless it changed underneath
- **K20** If `atril:skills:save` or `atril:skills:read` gets a `path` that is not exactly a listed `personal` or `project` item's `path`, or one not under `claudeDir()` or the repo's `.claude` as listed, or (save) a `text` over 256 KB, or (read) a file over 256 KB, then main shall reject saying why and leave every file byte-identical.
  Proof: src/main/skills/skills.test.ts save refuses outside its folders and leaves files alone
- **K26** When `atril:skills:read` is called with a listed `personal` or `project` item's `path` and `repoId?`, main shall answer the whole file's text, header included.
  Proof: src/main/skills/skills.test.ts read gives the whole file of a listed item
- **K21** When `atril:skills:create` is called with `origin` (`personal` or `project`), `repoId?` and a `name` matching `^[a-z][a-z0-9-]{0,63}$`, main shall create `claudeDir()/skills/<name>/SKILL.md` (personal) or `<repo>/.claude/skills/<name>/SKILL.md` (project) holding `---\nname: <name>\ndescription: \n---\n\n` (`wx`, folders created) and answer the new list; if the name does not match, a skill with that name already exists in that origin or its folder exists, or a `project` create has no known repo, it shall reject and create nothing. One test holds every clause.
  Proof: src/main/skills/skills.test.ts create makes a new skill and refuses a bad or taken name
- **K22** When the person opens a `personal` or `project` item's detail, the panel shall offer «Editar», which reads the file (K26) and shows it in a monospaced text area labelled «Texto de {name}» with «Guardar» (also ⌘S) and «Descartar»; «Guardar» shall call `atril:skills:save` and, on `{ list }`, show the item at the same `path` (with its new name if the header changed it) read-only and «Guardado.»; while saving, the repo selector shall be disabled; a `plugin` or `atril` item shall offer no «Editar»; a read rejection shall show «Es demasiado grande para editarla aquí.» or the error and keep the panel read-only. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx edit and save a skill from its detail
- **K23** When the save answers `{ conflict: true, disk }`, the panel shall say «Este archivo ha cambiado fuera de Atril.» with «Cargar el de disco» (text and `base` become `disk`) and «Guardar el mío encima» (saves again with `force`); when it answers `{ brokenHeader: true }`, it shall ask «La cabecera no se entiende: Claude Code puede ignorar esta skill.» with «Guardar igual» (saves again with `allowBroken`, keeping any `force`) and «Seguir editando»; any rejection shall show the `Problem` «No he podido guardar la skill.» with the error in its detail and keep the text. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx a save that conflicts or has a broken header asks first
- **K24** While the editor holds text different from `base`, when the person presses Escape, «Cerrar», «Descartar», activates another row, changes tab (K45) or changes repo, the screen shall ask «Tienes cambios sin guardar. ¿Descartarlos?» with «Descartar cambios» and «Seguir editando», and leave the editor only on «Descartar cambios»; with no changes it shall leave without asking; when the person leaves the Skills screen instead, the text shall be kept in memory per `path` and, on opening that item's «Editar» again in the same run, come back with «Tienes cambios sin guardar de antes.». One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx leaving with unsaved changes asks first
- **K25** When the person activates «Nueva skill personal» in Personal or «Nueva skill de proyecto» in Proyecto, a dialog shall ask «Nombre» (with the rule «Minúsculas, números y guiones.» shown) and «Crear»; «Crear» shall be disabled while the name does not match K21; on success the new skill's detail shall open in «Editar»; a rejection shall show its reason in the dialog. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx new skill creates and opens it in the editor

### Skills: plugins (skills-plugins, 24 nov 2026)

- **K27** When `atril:skills:catalog(repoId?)` is called, main shall run `claude plugin list --available --json` (working directory: the repo's path when `repoId` is known) and answer `{ catalog: { installed, available } }` from the JSON on the last line of stdout, each installed entry with `pluginId`, `scope` and `projectPath` when present, each available entry with `pluginId` (`name@marketplace`), `name`, `marketplace`, `description` and `version` when present.
  Proof: src/main/skills/plugins.test.ts the catalog comes from the cli json
- **K28** When `atril:skills:plugin({ action, plugin, scope, repoId? })` is called, while no other K28/K29 operation runs, with `action` one of `install`, `uninstall`, `update`, `plugin` matching `^[A-Za-z0-9][A-Za-z0-9._-]*@[A-Za-z0-9][A-Za-z0-9._-]*$` (no part starts with `-`) and `scope` `user` or `local`, main shall run `claude plugin <action> <plugin> --scope <scope> --json` as an argument array (working directory: the repo's path, required for `local`), never with `-y`, `--yes` or `--accept-command`, and, when the last stdout line's `outcome` is `ok`, answer `{ list }` with the new list (K1). One test holds every clause.
  Proof: src/main/skills/plugins.test.ts plugin actions run the cli with fixed arguments
- **K29** When `atril:skills:marketplace({ source })` is called with a `source` of 1–500 characters, no whitespace and not starting with `-`, main shall run `claude plugin marketplace add <source> --scope user --json` and, on `outcome` `ok`, answer the new catalog as K27 does.
  Proof: src/main/skills/plugins.test.ts adding a marketplace runs the cli
- **K30** If a K27, K28 or K29 request fails validation, `local` comes without a known repo, another operation is running, the CLI is not found (127), passes 120 s, exits non-zero, its last stdout line is not JSON, or (K28/K29) its `outcome` is not `ok`, or (K27) it is `failed`, then main shall not reject but answer `{ error, code }` with `code` `invalid`, `invalid`, `busy`, `missing`, `timeout`, `failed`, `failed`, `failed` respectively and `error` the CLI's `message` when there is one, else «No encuentro Claude Code en este Mac.», «Claude Code no ha contestado a tiempo.» or the last 300 characters of stderr; `invalid` and `busy` shall run nothing. One test holds every clause.
  Proof: src/main/skills/plugins.test.ts a failed plugin action says why and bad input runs nothing
- **K31** When `atril:skills:plugin-terminal` is called with the same shape as K28 and it passes K28's validation, main shall open Terminal through `inTerminal` (`src/main/doctor.ts`) with `claude plugin <action> <plugin> --scope <scope>` (no `--json`), preceded by `cd '<repo>' && ` when the repo is known, and answer `{ ok: true }` or `{ error }`; failing validation it shall answer `{ error }` and open nothing. One test holds every clause.
  Proof: src/main/skills/plugins.test.ts doing it in terminal runs the same command visibly
- **K32** When the person opens «Por instalar» (K45), the screen shall load the catalog (K27) and show the not-installed plugins that match the search by name or description, 48 at first with «Ver más», each as a card with its name, «{by} · {marketplace}», its description, what it brings in words («2 skills · 1 comando»), and one line: «Puede ejecutar programas en tu Mac» when `runs` (K53), «Solo son instrucciones: no ejecuta nada por su cuenta» when not, or «Hasta instalarlo no puedo ver qué trae.» when that is unknown, with «Ver su página» when it has one; and «Instalar», which offers «Para mí, en todos los repos» and «Solo para mí en {repo}» (only with a repo). While it runs every plugin button and the repo selector shall be disabled; on success the card shall go, the list update and «Instalado. Las sesiones nuevas de Claude Code ya lo cargan.» show. The tab shall end with «Añadir marketplace», a field «owner/repo o URL» and «Añadir», which reloads the catalog.
  Proof: src/renderer/skills/skills.test.tsx add plugin installs from the catalog
  Proof: src/renderer/skills/room.test.tsx a plugin says what it brings before installing
- **K33** When the Skills screen shows, it shall load the catalog (K27) and give each plugin group header «Actualizar» and «Quitar» acting on its `user` install, or else on its `local` install whose `projectPath` is the picked repo's path; with neither, the header shall show «Instalado en otro ámbito: se gestiona fuera de Atril.» and no buttons. «Actualizar» shall run K28's `update` with that scope; «Quitar» shall first ask «¿Quitar {plugin}? Sus skills dejan de cargarse.» with «Quitar» and «Cancelar», and only on «Quitar» run `uninstall`; success shows «Hecho.»; `atril` items have neither. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx update and remove a plugin from its bar
- **K34** If a plugin action or marketplace add answers `{ error, code }`, then the screen shall show, under its tabs and in either one, the `Problem` «No he podido completar la operación del plugin.» with `error` in its detail and «Hacerlo en Terminal» (K31, plugin actions only), except with `code` `missing`, where it shall show «No encuentro Claude Code en este Mac.» with the doctor's fix for `claude` and no Terminal button; K33's «Hecho.» shall show in that same place; if the catalog answers an error, «Por instalar» shall carry no number and hold «No he podido leer los marketplaces.» with «Volver a intentar» (or the `missing` problem) instead of the cards, and «Instaladas» shall say nothing of it. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx a failed plugin action offers terminal
### Skills: usage (skills-usage, 25 nov 2026)

- **K35** When `atril:skills:usage` is called, main shall read every `*.jsonl` under `claudeDir()/projects/<dir>/` and `claudeDir()/projects/<dir>/<session>/subagents/` whose `mtime` is within the last 30 days, and answer `{ usage }` mapping each name to `{ last, days }` — `last` the newest ISO `timestamp` seen for it, `days` a 30-number array (index 0 today, local time) of uses per day — counting once per line an assistant line holding a `tool_use` named `Skill` (its `input.skill`) and once per line a user line whose content holds `<command-name>/x</command-name>` (as `x`); lines older than 30 days, unparsable lines and lines without `timestamp` shall count nothing; a file whose `mtime` is older than 30 days shall count nothing even when its lines carry recent timestamps (it is not opened). Day `k` is the number of local calendar days between today and the line's `timestamp`. One test holds every clause.
  Proof: src/main/skills/usage.test.ts "counts Skill tool uses and typed commands per day within 30 days"
- **K36** If a file's `mtime` and size are unchanged since the last `atril:skills:usage`, then main shall not read it again and shall reuse what it counted; a file that changed shall be read again whole and a file that disappeared shall stop counting. One test holds every clause.
  Proof: src/main/skills/usage.test.ts "reuses an unchanged file and rereads a changed one"
- **K39** While one `atril:skills:usage` read runs, a second call shall get the same answer without starting another read; if `claudeDir()/projects` cannot be listed for a reason other than not existing, main shall answer `{ error }` and not reject, and with no `projects` folder it shall answer `{ usage: {} }`. One test holds every clause.
  Proof: src/main/skills/usage.test.ts "shares a running read and answers an error instead of rejecting"
- **K37** When the Skills screen shows and the usage answers, each row not shadowed shall show «usada hoy», «usada hace 1 día», «usada hace {n} días» or (no entry for its name) «sin usar en 30 días», matching the row's name without the slash (K5), and a shadowed row shall say nothing about usage; a fourth tile «Sin usar en 30 días» shall count the items that are not `atril`, not `off`, not shadowed, not `enabled: false` and have no use, with «candidatas a apagar» (or «todas en uso» at 0), and activating it shall filter to those items, of the kind picked (K6; the number is of every kind), as a pressed toggle that a second press or another tile undoes, showing «No tienes ninguna sin usar.» when none; the usage shall be asked once per visit to the screen, not again on a repo pick; while it has not answered, or it answered `{ error }`, rows shall say nothing about usage and the tile shall not show. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "shows when each skill was last used and filters the unused ones"
- **K38** When the detail (K7) opens and the usage has answered, it shall show «Uso · últimos 14 días» with 14 bars (oldest left, height proportional to that day's uses over the 14-day maximum, 2 px when 0, each with an accessible label «{día mes corto}: {n}», e.g. «25 nov: 3»), «{n} veces en 30 días» («1 vez en 30 días» for one, «Sin usar en 30 días.» for none) and «Según las sesiones de Claude Code en este Mac.»; without usage it shall show none of these. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "the detail shows the last 14 days of use"

### Skills: dense list (skills-dense, 26 nov 2026)

- **K40** The Skills screen shall show «Personal» and «Proyecto» unfolded and every plugin group and «Libretto» folded when it opens; activating a group's header button shall fold or unfold it (`aria-expanded`), and that fold shall hold across repo picks for the visit; each header button shall count the rows its group shows now. While the list is narrowed — the search holds non-blank text or a tile or a kind other than «Todo» is pressed; the sort never narrows — every group with matching rows shall show unfolded, every group without one shall not show, the header buttons shall be disabled, and «Nueva skill» and the project's empty note shall not show. When the search and filter are cleared each group shall return to the fold it had. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "groups fold, plugins start folded, a search opens what matches"
- **K41** The Skills screen shall offer «Orden» with «Recientes» (pressed when the screen opens) and «Nombre»; with «Recientes» and the usage answered, rows inside each group shall go by their `last` use, newest first, then the rows with no use (shadowed rows count as no use) by displayed name, equal `last` by displayed name; with «Nombre», or before the usage answers, or when it answered `{ error }`, by displayed name, case-insensitive. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "rows go by most recent use, or by name"
- **K42** When the person activates the «Activas», «Apagadas» or «Choques» tile, the screen shall show only those items (K5's definitions), of the kind picked (K6), with that tile pressed, and activating it again shall show every item of that kind; with «Choques» and none it shall say «No tienes ningún choque.». One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "the tiles filter and a second press clears"
- **K43** When focus is on a row, ↓ and ↑ shall move it to the next and previous visible row across groups, staying put at either end, and Enter shall open its detail (K7); ↓ in the search box shall move focus to the first visible row; when the person presses «/» while focus is not in a text field (an input or a textarea, the editor's included), a select or an open dialog, the search box shall take focus and no «/» shall be typed; inside a text field «/» shall type as usual. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "arrows move between rows and slash goes to search"
- **K44** Each row shall be one line 36 px high: the `.skr` rule in `styles.css` sets `height: 36px` and no other `.skr` rule sets a height, and the description does not wrap (`white-space: nowrap` with `text-overflow: ellipsis`).
  Proof: src/renderer/skills/skills.test.tsx "a row is one 36 px line"

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- **W656** If creating a skill rejects, then the «Nueva skill» dialog shall show a `Problem`: when main's words are «Ya hay una skill con ese nombre.» or «Ya hay una carpeta con ese nombre.», those words as the sentence, «No se ha creado nada.» and «Cambiar el nombre», which puts the focus in the name field; otherwise «No he podido crear la skill.» / «No se ha creado nada.» with «Volver a intentar», which creates with the same name again, and the rejection folded as W654.
  Proof: src/renderer/skills/skills.test.tsx a rejected new skill is a problem with a retry

### Skills room (skills-room, 25 dic 2026)

- **K45** The Skills screen shall be titled «Skills y comandos» and hold two tabs, «Instaladas {n}» (n = the items) and «Por instalar {n}» (n = the plugins the catalog offers and are not installed; no number until the catalog answers), the first selected on opening, but with the dock (K55); ← and → shall move between them. One search box shall serve these two and keep its text when the tab changes; when nothing installed matches, the empty message shall also offer «Buscar entre las que no tienes», which changes tab with the search kept. Changing tab shall close an open detail, asking first when it holds unsaved text (K24).
  Proof: src/renderer/skills/room.test.tsx two views share one search
- **K46** The list shall begin with the group «Libretto» (the `atril` items). Between its header button and its rows, in sight also while the group is folded and hidden only while the list is narrowed (K40), it shall hold the eight phases in order; unfolding shall add the rows of all its items, the phases' own included: Encontrar `find-work`, Acordar `write-spec`, Planear `write-plan`, Repartir `write-tasks`, Construir `build-and-check`, Revisar `review-work`, Presentar `present-work`, Guardar `record-work`; each phase shall be a button that opens its piece's detail. A phase is in its place when an `atril` skill has that name and is not `broken`. With the eight it shall say «Las 8 fases están en su sitio»; else «Falta «{phase}»: tus tareas se saltarían ese paso.» for the first one, naming how many more, with «Descargar Atril», which opens `https://github.com/pausf/atril/releases`; a missing phase's button shall be disabled and say «falta» in its accessible name.
  Proof: src/renderer/skills/room.test.tsx the eight phases of Libretto are in their place or missing
- **K47** Each `personal` or `project` row that is not shadowed shall have a switch named «{name} activa», pressed unless its `state` is `off`; pressing it shall ask K13 for `off`, or for `on` when it was `off`, with K16's dialog and K17's failure; it shall be disabled while a write is pending or the item has `lockedBy`, whose file its title shall name. A change from the row shall be announced as K15 says, with the detail closed too, and shall not open the detail. ↑ and ↓ (K43) shall still move between rows, not switches.
  Proof: src/renderer/skills/room.test.tsx each row of one's own has its switch
- **K48** When `atril:skills:trash({ path, repoId? })` is called with a listed `personal` or `project` item (K20's refusals), main shall copy the skill's folder (or the command's file) to `<atrilHome>/deleted/`, dropping what a former delete left there, move the original to the Mac's Trash, and answer `{ list, undo }`; over 50 MB or 5000 files and folders, or when the copy fails, it shall answer without `undo` and still delete; if the Trash refuses, it shall reject and leave the original in place. A symbolic link shall be copied and deleted as a link. When `atril:skills:untrash(undo)` is called with that token, main shall put the copy back at its path and answer the list; if something is there again, or the token is not the last one, it shall reject and write nothing. Main shall empty `<atrilHome>/deleted/` on launch.
  Proof: src/main/skills/trash.test.ts a skill goes to the trash and comes back
  Proof: src/main/skills/trash.test.ts a link, a big folder and an occupied path
- **K49** The detail of a `personal` or `project` item shall offer «Borrar», which asks in the same place «¿Borrar {name}?», «Va a la papelera del Mac, por si cambias de idea.» — for a `project` item also «Está en el repo: tu equipo también la tiene.» — with «Borrar» and «Cancelar» (Escape too, which leaves the detail open). On «Borrar» it shall call K48, close the detail, drop any unsaved text of that file, move focus to the search box and say «{name} está en la papelera.» with «Deshacer» when there is an `undo`, for 10 seconds or until another message, and not while the pointer or the focus is on it; a rejection shall show the `Problem` «No he podido borrarla.» with its detail.
  Proof: src/renderer/skills/room.test.tsx a skill is deleted after asking and can come back
  Proof: src/renderer/skills/room.test.tsx what it says with a way back stays ten seconds, and longer while it is looked at
- **K50** When `atril:skills:copy({ path, repoId? })` is called with the path of a listed item of any origin, main shall create in `claudeDir()` a personal copy — the whole folder of a skill, the file of a command, links followed — named from the item's folder (a command: its file, without `.md`), never from its header, put in K21's pattern (lower case, any other run of characters a single `-`, 50 at most, so that the whole name fits in 64; nothing left: `skill`), plus `-copia`, or `-copia-2`, `-copia-3`… the first with neither a personal skill's folder nor a personal command's file of that name, with the header's `name:` changed to it when it has one, every other byte the same, and answer `{ list, path }`; an unlisted item, a `broken` one, or a folder over 50 MB or 5000 files and folders shall be rejected with nothing written, and the detail shall show the `Problem` «No he podido hacer la copia.» with why in its detail; for a `broken` item the button shall not show. The detail of every item shall offer it, as «Duplicar» for one's own and «Hacer mi copia» for the others, and then open the copy in «Editar»; a `plugin` or `atril` detail shall say why it is not edited: «Se actualiza con {Libretto | el plugin}, así que no se edita. ¿Quieres cambiarla? Haz tu copia.»
  Proof: src/main/skills/trash.test.ts a copy is one's own and keeps the rest
  Proof: src/renderer/skills/room.test.tsx a piece that is not yours gives you a copy
- **K51** When `atril:skills:setMany(repoId, items)` is called with 1 to 1200 `{ origin, name, state }` (K9's 300 for each of the four folders), main shall check every one as K14 does before writing, then write each settings file once (K13's way) and answer the list; one refusal, or one file that cannot be replaced, shall refuse all, with every file byte-identical.
  Proof: src/main/skills/skills.test.ts many change in one write or none does
- **K52** While the usage has answered, the list is not narrowed and at least one item can go, the list shall say at its top «Hay {n} que no usas.» («Hay 1 que no usas.») «Aun así, el agente lee su resumen en cada conversación.» with «Apagarlas» («Apagarla») and «Ver cuáles», which opens under the notice, in the notice itself, the names of exactly those items as buttons that open their detail, and folds them on a second press (`aria-expanded`). An item can go when it is idle (K37), `personal` or `project`, `state` `on` or `name-only`, not `lockedBy`, and does not share its name with an `atril` item. «Apagarlas» shall, only while `skillsWriteOk` is not set, show K16's dialog once, with one line for each settings file it writes and how many keys go in it instead of the key («`skillOverrides`: {n} skills»), and call K51 with `off`; then say «{n} apagadas.» (1: «1 apagada.») with «Deshacer», on screen as long as K49's message, which calls K51 with the state each had, without asking; a rejection as K17.
  Proof: src/renderer/skills/room.test.tsx what nobody uses goes off at once and comes back
- **K53** Each plugin of the catalog that is not installed shall carry, when its marketplace's `installLocation` (`claudeDir()/plugins/known_marketplaces.json`) holds it — its entry in `.claude-plugin/marketplace.json` has a relative `source` that stays inside that folder with links resolved — `brings: { skills, commands, agents, runs }`; else no `brings`. The three numbers count `skills/*/SKILL.md`, `commands/**/*.md` and `agents/**/*.md` in its folder plus the paths that the keys `skills`, `commands` and `agents` declare in the marketplace's entry or in the plugin's `.claude-plugin/plugin.json`, each file once; a declared path that leaves the folder or cannot be read means no `brings`. `runs` shall be true when the folder holds `hooks/`, `bin/`, `monitors/`, `.mcp.json`, `.lsp.json` or `settings.json`, or when either of those two files has a key that is not one of the three above, `outputStyles` or a known piece of its card (`$schema`, `name`, `displayName`, `description`, `version`, `author`, `homepage`, `repository`, `license`, `keywords`, `category`, `tags`, `source`, `strict`): what Atril does not know counts as something that runs; and also when one of the counted files has a `hooks:` line. A marketplace that declares `metadata.pluginRoot` shall give no `brings`. It shall also carry `by` (the entry's author name) and `page` (its `homepage`, only when `https:`). Nothing unreadable shall fail the catalog.
  Proof: src/main/skills/plugins.test.ts what a plugin brings is read only from this Mac

### Skill factory (skill-factory, 31 dic 2026)

- **K54** When asked which step a skill or command helps in, the window shall answer by the first of these lists, in this order, that has a word of its name, and with none by the first that has a word of its description, whole words in either case: the review of the work (review, audit, lint), the merge request (pr, mr, pull, merge, changelog, release), saving (commit, commits, git, worktree, worktrees), building (test, tests, testing, debug, debugging, build, implement, refactor, simplify, migration), finding (jira, issue, issues, ticket, tickets, backlog), agreeing (spec, specs, design, figma, requirements, interview), planning (plan, architecture), splitting (tasks, checklist, split), presenting (doc, docs, document, readme, slides, report, video); or that it helps in all, when there is none.
  Proof: src/renderer/skills/steps.test.ts the step of a skill comes from its name, then from its description
- **K55** While the design is the dock, Skills shall open on «Factory», before «Installed» and «To install» (K45), and the arrows shall move among the three. It shall hold ten steps in order: Libretto's eight (K46) with `review-spec` after `write-tasks` and `create-pull-request` last, each with its plain name, and «Your yes» in the one that reads the contract. A step whose skill is missing or broken shall be drawn as stepped over and say that it is missing. It shall have a search of its own (K59), apart from the one of the other two (K45), which «/» (K43) and what is deleted (K49) shall take the focus to while the factory is in sight; it shall have neither the filters nor the order. In the usual design there shall be no «Factory».
  Proof: src/renderer/skills/factory.test.tsx with the dock the ten steps are a path
  Proof: src/renderer/skills/factory.test.tsx the usual design opens on the list
- **K56** Each step shall have plugged in the personal and project skills and commands, and those of the plugins that are on, that help in it (K54) and that are neither shadowed nor broken: those on (K5), then «Only when you call it», then those off, and in each the ones with most uses in 30 days first (K37) and then by name, or by name while the use is not known; that order shall be the one there was when the factory came in sight, so that one turned on or off does not move; four at most and how many more, a press on which leaves only that step in the list (K59). Each shall have its first letter and its name; one that is not on shall say how it is in words, and one that is off shall be drawn unplugged. The pieces of Libretto that are not steps, and those that help in all, shall be in «In every step», in the same way. A press on one whose switch (K47) can be pressed shall do what the switch does; a press on any other shall open its detail (K7).
  Proof: src/renderer/skills/factory.test.tsx each step has what helps in it
  Proof: src/renderer/skills/factory.test.tsx one turned off comes unplugged in its place
  Proof: src/renderer/skills/factory.test.tsx a press on one with no switch opens its detail
- **K57** Each step shall show the works, neither merged nor stopped, that are in it by their stage: `intake` in finding, `spec` in agreeing, `plan` in planning, `build` in building, `done` in the review of the work and `landed` in the merge request; two at most and how many more; a press shall open the work. One without Libretto, or whose stage is not known, shall be in none.
  Proof: src/renderer/skills/factory.test.tsx the works are in the step they are at

### Skill pieces (skill-pieces, 31 dic 2026)

- **K58** Each step shall be a piece with its number, its icon, its plain name and the works in it (K57), joined to the next one of its row; a piece with works shall stand out and carry their names, and one of more than two lines shall be cut there and have it whole as its title. While the Skills screen itself, not the window, is 1180 px wide or more the pieces shall be in rows of five with the list beside them; narrower, in as many as fit, five at most, with the list below. «In every step» shall be under all the pieces. All the pieces of a row shall be as tall as the tallest, and nothing shall go past the width of the screen.
  Proof: src/renderer/skills/factory.test.tsx the ten pieces have their icon and their works
  Proof: src/renderer/look.test.ts the pieces go in rows and the list below when narrow
- **K59** With the pieces there shall be a list of all that K56 puts in them, under the name of each step in order and «In every step» last, with how many are on of how many; under a step, first the skill of Libretto that is that step, when it is there. Each row shall have its name and, under it, what it does, a press that opens its detail (K7) and, when it is personal or project, its switch (K47); one of a plugin shall say of which. The list shall end with «Plugins», one row with a switch for each, on or off, that turns it whole as the one of «Installed» does. A search shall leave the rows whose name, description or plugin has what is written, in any case, and say when there is none. A press on a piece, on «In every step» or on how many more, shall leave in the list only that step, without the plugins, with its name over the list; a second press on the piece or on «In every step», or «See all», shall bring the rest back and leave what is written in the search, which looks only in what is left. After a switch the focus shall stay on it.
  Proof: src/renderer/skills/factory.test.tsx the list has every one with its switch
  Proof: src/renderer/skills/factory.test.tsx a switch in the list unplugs it in its piece
  Proof: src/renderer/skills/factory.test.tsx a plugin is turned whole
  Proof: src/renderer/skills/factory.test.tsx a piece leaves only its own in the list
  Proof: src/renderer/skills/factory.test.tsx the search of the list
- **K60** While the factory is in sight, one that K56 puts in a piece or in «In every step» and that is not among those seen (W1923) shall be new, whether it was there on opening or came later, installed here or outside, for which the skills shall be read again when the window gets the focus while nothing is being changed: it shall be the first of its place, marked «New» in it and in the list, until the factory stops being in sight, another tab of Skills included; over the pieces it shall say «{name} helps in {step}», or how many are new when they are more than one. Those of a repo that the factory shows for the first time, the plugins that are on only there included, and all of them the first time ever, shall not be new. The detail of a personal, project or plugin skill, and the line of a single new one, shall have «Step», with the ten and «In every step»; what is chosen shall be kept (W1923) by its full name, in whatever repo, and win over K54, and «The one Atril chose» shall forget it.
  Proof: src/renderer/skills/factory.test.tsx one that was not there is new
  Proof: src/renderer/skills/factory.test.tsx the first time none is new
  Proof: src/renderer/skills/factory.test.tsx one installed outside comes on going back to the window
  Proof: src/renderer/skills/factory.test.tsx its step is chosen by hand
