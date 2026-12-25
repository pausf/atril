# skills-room

Tracker: none
Targets: skills
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Luego ten en cuenta que estamos utilizando el libreto como harness, así que tiene que cumplir con lo del libreto. Se
> puede ver las skills que tienes instaladas o no instaladas, o los comandos, y se puedan desinstalar o se puedan borrar o
> editar, lo que quieras. Haz un apartado, si quieres me lo puedes mostrar en el boceto, siguiendo el diseño que estamos
> teniendo y la UX.

> Piensa que tiene que ser muy usable, ¿eh?

## Decision log

### Session 2026-12-24
- Q: a new screen, or the Skills one? → A: the Skills one: it already lists, edits, creates, turns on and off, installs plugins and shows use (assumed)
- Q: what can be known of a plugin before it is installed? → A: its contents only when its marketplace carries them on this Mac (checked: 57 of 318 today); of the rest, its author and its page, and Atril says so rather than guess (assumed)
- Q: can Libretto lack a phase? → A: Atril gives its own Libretto to every agent, inside the app: a missing piece means a damaged app, so the way out is to download Atril again, not a «Repair» that cannot repair (assumed)
- Q: undoing a delete, when the Mac's Trash cannot be told to give back? → A: Atril keeps its own copy of the last thing deleted until the next delete or the next launch (assumed)
- Q: turn off unused plugin skills too? → A: no, a plugin is switched whole; the button counts only what it can turn off (assumed)

## Outcomes

- «Skills y comandos» has two views, «Instaladas» and «Por instalar», with one search that stays when changing view.
- Libretto comes first: its eight phases by their plain names, each in its place or missing.
- Each skill of one's own has its switch on its row, and can be edited, duplicated or deleted, with «Deshacer».
- A piece of Libretto or of a plugin is not edited: «Hacer mi copia».
- What nobody uses is said once, at the top, with one button that turns it off and «Deshacer».
- Before installing, the person reads what a plugin brings and whether it runs commands on this Mac.

## Scope boundaries

In: `src/main/skills/**`, `src/renderer/skills/**`, their styles, texts, types and mock.

Out: editing in a rich editor; a store of our own; ratings; sharing a skill with the team; skills of one's own by drag;
hooks, agents and MCP servers as things to manage here; turning Libretto's pieces off; restoring from the Mac's Trash.

## Constraints

- No call to Claude; reading is capped as K9 says. Settings are written only as K13 says.
- Only a listed `personal` or `project` item can be deleted (K20's rule). A symbolic link is deleted as a link, never
  what it points to.
- `src/main/index.ts` does not grow: the handlers register from `src/main/skills/`.

## Prior decisions

- A row changes its state with a switch: this replaces skills-dense's «A row shows its state but does not change it».
- What Atril cannot recognise in a plugin counts as something that runs: a false «it runs nothing» is the one mistake
  this screen must not make.
- Atril shows of a plugin not installed only what it can read on this Mac, and says when it cannot.
- A deleted skill goes to the Mac's Trash AND keeps one copy in Atril's home until the next delete or launch: that copy
  is what «Deshacer» uses. Ceiling: only the last delete can be undone, and nothing over 50 MB.
- Turning many off is one write per settings file, checked whole before the first byte.

## Task breakdown

- The list: views, kinds, Libretto's phases, switches.
- Delete and undo; copy.
- Turn off what nobody uses.
- What a plugin brings, in «Por instalar».

## Verification criteria

- **K45** The Skills screen shall be titled «Skills y comandos» and hold two tabs, «Instaladas {n}» (n = the items) and «Por instalar {n}» (n = the plugins the catalog offers and are not installed; no number until the catalog answers), the first selected on opening; ← and → shall move between them. One search box shall serve both and keep its text when the tab changes; when nothing installed matches, the empty message shall also offer «Buscar entre las que no tienes», which changes tab with the search kept. Changing tab shall close an open detail, asking first when it holds unsaved text (K24).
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
- **K32** (amended) When the person opens «Por instalar» (K45), the screen shall load the catalog (K27) and show the not-installed plugins that match the search by name or description, 48 at first with «Ver más», each as a card with its name, «{by} · {marketplace}», its description, what it brings in words («2 skills · 1 comando»), and one line: «Puede ejecutar programas en tu Mac» when `runs` (K53), «Solo son instrucciones: no ejecuta nada por su cuenta» when not, or «Hasta instalarlo no puedo ver qué trae.» when that is unknown, with «Ver su página» when it has one; and «Instalar», which offers «Para mí, en todos los repos» and «Solo para mí en {repo}» (only with a repo). While it runs every plugin button and the repo selector shall be disabled; on success the card shall go, the list update and «Instalado. Las sesiones nuevas de Claude Code ya lo cargan.» show. The tab shall end with «Añadir marketplace», a field «owner/repo o URL» and «Añadir», which reloads the catalog.
  Proof: src/renderer/skills/skills.test.tsx add plugin installs from the catalog
  Proof: src/renderer/skills/room.test.tsx a plugin says what it brings before installing
- **K34** (amended) If a plugin action or marketplace add answers `{ error, code }`, then the screen shall show, under its tabs and in either one, the `Problem` «No he podido completar la operación del plugin.» with `error` in its detail and «Hacerlo en Terminal» (K31, plugin actions only), except with `code` `missing`, where it shall show «No encuentro Claude Code en este Mac.» with the doctor's fix for `claude` and no Terminal button; K33's «Hecho.» shall show in that same place; if the catalog answers an error, «Por instalar» shall carry no number and hold «No he podido leer los marketplaces.» with «Volver a intentar» (or the `missing` problem) instead of the cards, and «Instaladas» shall say nothing of it. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx a failed plugin action offers terminal
- **K24** (amended) While the editor holds text different from `base`, when the person presses Escape, «Cerrar», «Descartar», activates another row, changes tab (K45) or changes repo, the screen shall ask «Tienes cambios sin guardar. ¿Descartarlos?» with «Descartar cambios» and «Seguir editando», and leave the editor only on «Descartar cambios»; with no changes it shall leave without asking; when the person leaves the Skills screen instead, the text shall be kept in memory per `path` and, on opening that item's «Editar» again in the same run, come back with «Tienes cambios sin guardar de antes.». One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx leaving with unsaved changes asks first
- **K6** (amended) When the person types in «Buscar por nombre o por lo que hace» (matching name, description or whenToUse, case-insensitive) or picks «Todo», «Skills» or «Comandos» (its `kind`), the screen shall show only the matching rows; with a search and none it shall say «Nada se llama «{q}».» with «Borrar la búsqueda»; with no search and none, «No tienes ninguna activa.», «No tienes ninguna apagada.» or, by kind, «No tienes ninguna.»; a repo with no project items shall say «{repo} aún no tiene skills propias.» while nothing narrows the list (K40).
  Proof: src/renderer/skills/skills.test.tsx search and filter narrow the cards
- **K42** (amended) When the person activates the «Activas», «Apagadas» or «Choques» tile, the screen shall show only those items (K5's definitions), of the kind picked (K6), with that tile pressed, and activating it again shall show every item of that kind; with «Choques» and none it shall say «No tienes ningún choque.». One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "the tiles filter and a second press clears"
- **K5** (amended) When the person opens «Skills» from the rail (after Avisos) or from ⌘K, the screen shall show the heading «Skills y comandos» with the number of items; the lead «Las skills y los comandos / que tu Claude Code tiene a mano en cada trabajo. Los lee de sus carpetas, sin gastar cuota.»; a repo selector of Atril's repos with the first picked (with none: no selector, no Proyecto group, and «Añade un repo en Ajustes → Repos para ver sus skills.»); the tiles «Activas» (items with `state` `on` or `name-only`, not shadowed, and `enabled` when they have it, with «~{n} tokens de contexto», n = characters of name + description + whenToUse of those items ÷ 3.2, rounded), «Apagadas» (`state` `off`, or `enabled` false) and «Choques» (shadowed items); and the groups «Libretto» («solo lectura», K46), «Personal», «Proyecto ({repo})» and one group per plugin, each with a header button naming it and the number of rows it shows, a plugin's header also showing «{plugin} · {n} skills · activo | apagado entero» and its controls (K15, K33). Each row shall show `/name` (plugin and Atril items `/{plugin before @}:name`), the description on one line, and only these marks when they apply: «comando» for commands, the state when it is not `on` («Solo el nombre», «Solo si la llamas tú» or «Apagada»), «No se carga: gana la personal» or «No se carga: gana la skill» when shadowed, «Claude no la usa sola» when `disableModelInvocation`, «Cabecera ilegible» when `broken`; a row shall not show its origin nor «Activa»; a row shall be dimmed when its `state` is `off`, its `enabled` is false or it is shadowed. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx the screen groups every skill by where it comes from
- **K37** (amended) When the Skills screen shows and the usage answers, each row not shadowed shall show «usada hoy», «usada hace 1 día», «usada hace {n} días» or (no entry for its name) «sin usar en 30 días», matching the row's name without the slash (K5), and a shadowed row shall say nothing about usage; a fourth tile «Sin usar en 30 días» shall count the items that are not `atril`, not `off`, not shadowed, not `enabled: false` and have no use, with «candidatas a apagar» (or «todas en uso» at 0), and activating it shall filter to those items, of the kind picked (K6; the number is of every kind), as a pressed toggle that a second press or another tile undoes, showing «No tienes ninguna sin usar.» when none; the usage shall be asked once per visit to the screen, not again on a repo pick; while it has not answered, or it answered `{ error }`, rows shall say nothing about usage and the tile shall not show. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "shows when each skill was last used and filters the unused ones"
- **K40** (amended) The Skills screen shall show «Personal» and «Proyecto» unfolded and every plugin group and «Libretto» folded when it opens; activating a group's header button shall fold or unfold it (`aria-expanded`), and that fold shall hold across repo picks for the visit; each header button shall count the rows its group shows now. While the list is narrowed — the search holds non-blank text or a tile or a kind other than «Todo» is pressed; the sort never narrows — every group with matching rows shall show unfolded, every group without one shall not show, the header buttons shall be disabled, and «Nueva skill» and the project's empty note shall not show. When the search and filter are cleared each group shall return to the fold it had. One test holds every clause.
  Proof: src/renderer/skills/skills.test.tsx "groups fold, plugins start folded, a search opens what matches"

## Approach

### Summary

The Skills screen grows; no second screen. Main gains three calls (`trash`/`untrash`, `copy`, `setMany`) in
`src/main/skills/trash.ts` and `write.ts`, and the catalog learns to say what a plugin brings. The window gains
`Room.tsx` (phases, the notice of what nobody uses, the message with «Deshacer») and `Shop.tsx`, which is today's
`PluginAddDialog` turned into the second tab.

### Technical context

`Skills.tsx` (460 lines) holds state and groups; `SkillDetail.tsx` the panel; `SkillRow.tsx` the row. Main reads through
`listSkills` and writes through `write.ts`, one key at a time, atomically. `skills.test.tsx` has 74 KB of tests by text.

### The approach

- Tabs: `role="tablist"`; `Shop` mounts only when selected, but the catalog is already loaded on opening (K33): its
  answer moves up to `Skills` and both use it.
- `trash.ts` takes `trash: (path) => Promise<void>` (Electron's `shell.trashItem`) injected, so tests never touch the
  real Trash. The copy is made with `cp({ recursive, verbatimSymlinks })` after `lstat`; size is summed while walking and
  stops at the cap.
- `setMany` groups by file, reads each once, checks all, then writes with the same `.tmp` + `rename`.
- `brings` is read in `plugins.ts` from the marketplace's folder, `realpath` checked to stay inside.
- The filter `Todas/Activas/Apagadas` goes: the tiles already do it. Its place is for the kinds.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Delay the real delete ten seconds and call that «Deshacer» | closing Atril in between would leave a skill the person was told is gone |
| Cloning each plugin to say what it brings | network and disk for 318 plugins, before anybody asked for one |
| A «Repair» for Libretto | Atril cannot write inside its own signed app |

### Risks

| Risk | What catches it |
|---|---|
| Deleting a link's target, somebody's shared folder | the link test in `trash.test.ts` |
| A marketplace entry pointing outside its folder | the `..` and link cases in K53's test |
| Turning off a phase of Libretto the person installed on their own | K52 leaves out names Libretto has |

### Validation and rollback

One revert; `<atrilHome>/deleted/` can be deleted by hand.

### Complexity deliberately kept

The copy beside the Trash: the system gives no way to take something back out of it.

## Checklist

- [x] two views, kinds, Libretto's phases and the switches · Closes: K45, K46, K47, K6, K24, K42, K5, K37, K40, K34, K32's loading, cards, «Instalar» and marketplace as the second tab
  Evidence: room.test.tsx, skills.test.tsx green; driven in the real app at 1240 and 900 px, both themes · Mutation: Room.tsx 100% (162/162), SkillRow.tsx 100% (51/51), Skills.tsx 99.0% (381/385, floor 80), the four in the allowlist
- [x] deleting with a way back, and copies · waits on box 1 · Closes: K48, K49, K50
  Evidence: trash.test.ts, ipc.test.ts, room.test.tsx green · Mutation: trash.ts 99.0% (196/198), ipc.ts 100% (56/56), SkillDetail.tsx 98.1% (102/104), the four in the allowlist; wiring in main and the preload, no unit test
- [x] turning off what nobody uses · waits on box 2 (its message with «Deshacer») · Closes: K51, K52
  Evidence: skills.test.ts, room.test.tsx green · Mutation: write.ts 97.4% (76/78), the two in the allowlist
- [x] what a plugin brings before installing it · waits on box 1 · Closes: K53, K32's what-it-brings, line and page
  Evidence: plugins.test.ts, room.test.tsx green · Mutation: brings.ts 94.3% (148/157), the nine in the allowlist, plugins.ts 100% (7/7), Shop.tsx 100% (163/163)

## Review findings

Eleven, from the cold review, all fixed: a failed copy leaving an editor that no longer asks; a copy asked for by name, which two skills can share; a header behind a byte order mark keeping its old name; the cap of 5000 files missing here; «Deshacer» leaving the switches live; a second file that cannot be replaced leaving the first changed; temporaries inside the folder Claude Code reads; a file put back over one that had just appeared; no proof that a launch empties what was kept; K24's test without the tab; tabs without panels.
From its questions: the real Trash takes a link as a link (tried on a Mac on 2026-12-24); a plugin's `settings.json` counts as something that runs, and commands in folders of their own are read (K53, amended above); a held switch keeps the focus.
Found by the tests written for the mutation run: the copy of an item whose closing `---` is indented, right under its name, lost that line and came out broken. Fixed.
Also from them: a deletion or a copy answered after its detail closed shut, or covered, the detail open by then. Now only its own closes, and a late copy is told by name. Fixed.
