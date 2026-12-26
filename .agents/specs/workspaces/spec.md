# Workspaces

Governs: src/main/** src/preload/** src/renderer/** resources/** electron-builder.config.cjs build/** eslint.config.mjs test/** vitest.config.ts .githooks/** .claude/** scripts/cdp-drive.mjs scripts/land.py scripts/land.test.ts CLAUDE.md scripts/cdp-drive.test.ts scripts/cdp-record.mjs scripts/cdp-record.test.ts .agents/user-map.md .agents/lessons.md stryker.config.json scripts/mutate.mjs scripts/mutate.test.ts .agents/mutation-allowlist.md scripts/check.mjs scripts/check.test.ts scripts/build-libretto-bin.mjs scripts/build-libretto-bin.test.ts scripts/bundle-libretto.mjs scripts/libretto-own.mjs scripts/libretto-own.d.mts scripts/libretto-own.test.ts scripts/libretto-models.d.mts package.json .gitignore !src/main/jira/** !src/renderer/inbox/** !src/main/flow/** !src/renderer/flow/** !src/main/credentials/** !src/renderer/settings/** !src/main/forge/mrs.ts !src/main/forge/page.ts !src/main/forge/checks.ts !src/main/forge/newmr.ts !src/main/forge/branches.ts !src/main/forge/apply.ts !src/main/forge/approve.ts !src/main/forge/act.ts !src/main/forge/linecomments.ts !src/main/forge/waiting.ts !src/main/forge/suggest.ts !src/main/forge/talk.ts !src/main/forge/merge.ts !src/renderer/mr/** !src/main/forge/scores.ts !src/main/forge/threads.ts !src/main/forge/lenses.ts !src/main/forge/openmr.ts !src/main/avisos.ts !src/renderer/avisos/** !src/main/automations* !src/renderer/automations/** !src/main/bots* !src/preload/bot-faces.ts !src/renderer/bots/** !src/main/skills/** !src/renderer/skills/** !src/main/crash/** !src/renderer/crash/**

## Vocabulary

Shared by every spec of this change, one name per concept.

| Term | Meaning |
|---|---|
| **repo** | a git repository the person registered in Atril; its **repo id** is the folder's basename, lowercased with `-` for anything outside `[a-z0-9-]`, and registering a second repo with the same basename asks for another id (`[a-z0-9-]+`) |
| **mode** | how a repo hosts work: `worktree` (one worktree per piece of work) or `in-place` (the main checkout switches branch; one piece of work at a time) |
| **workspace** | where one piece of work happens: a worktree, or the main checkout on a branch in `in-place` mode |
| **workspace record** | one entry in `~/.atril/workspaces.json`: workspace id, repo id, branch, mode, path, base commit, previous branch (in-place only), agent (`claude`), model (`default`, `opus`, `sonnet` or `haiku`), Jira key (if started from a task), tmux session name, the agent's pane id |
| **agent session** | a tmux session named `atril-<workspace id>`, where the workspace id is `[a-z0-9]{8}`; everything else about it is read from its workspace record, never parsed from the name |
| **pane** | a tmux pane of an agent session, shown as a terminal in the centre column |
| **agent state** | `working`, `needs-you` or `stopped` |
| **task** | a Jira issue assigned to the person and not Done, in any project, sprint or not |
| **Start** | the action that turns a task into a workspace plus an agent session running `/libretto-flow <KEY>` |
| **stage** | the Libretto stage of a workspace, read from its `.agents/changes/` files |
| **usage** | the 5-hour and 7-day quota of Claude |

## Outcomes

The `workspaces` capability, phase 1. Its siblings in this change: `.agents/specs/work-inbox/spec.md`
(Jira tasks and Start), `.agents/specs/flow-status/spec.md` (the Libretto stage of each workspace) and
`.agents/specs/settings/spec.md` (the person's tokens, write-only).

- The person registers a repo by picking its folder; it appears in the sidebar with its
  **mode** and a one-line reason ("worktree: no signal found" or "in-place: `web/config.local`
  is unversioned and the build reads it"). The person can override the mode; the override
  persists across restarts.
- Opening a workspace creates it (a new worktree on a new branch, or — in `in-place` — a
  branch switch in the main checkout) and starts an agent session in tmux. The centre column
  shows the agent's pane live, read-only: everything the person says to the agent goes through
  Atril (cards and the composer). «Abrir en Terminal» opens a writable shell instead.
- Quitting Atril leaves every agent session running. Reopening lists them from tmux and
  attaches to them; nothing is restarted and nothing is lost.
- Each workspace shows its **agent state** with a dot and a text label. Entering `needs-you`
  raises one macOS notification; clicking it opens that workspace.
- The footer shows **usage**: Claude 5 h and 7 d with reset time. A
  source that cannot be read shows "—" and why.
- Removing a workspace never loses work: a worktree or in-place branch with uncommitted
  changes is never removed or switched away from — Atril says to commit or discard first.
  Removing a clean workspace ends its agent session; `in-place` restores the branch that was
  checked out before.
- Besides Start, each repo has "Nuevo trabajo": a branch name; the agent is always Claude.
- A missing or broken dependency (tmux, git, claude, jira) is named in the app with the
  command that installs it, and the rest of the app keeps working.
- The first launch opens a **tutorial** that highlights each element in turn (Jira tasks,
  workspaces, the agent's terminal, panes, the Libretto panel, agent states, usage) and
  explains what it does and how the flow runs through them. It can be skipped, and reopened
  later from the Help menu.
- The sidebar's sections ("Mis Jira", "Trabajo en marcha") fold by clicking their title and
  show their count, so seven tasks and five workspaces still fit (Pau, 9 nov: «en mis giras
  hay como 7 y en trabajo en marcha hay como 5, no cabe»). The rail of screens (Trabajo · MR ·
  Avisos) is drawn in boceto 8; only Trabajo is built in this change.
- The layout is open and visual: generous spacing, large readable type, each column with a
  clear title, empty states that explain what goes there.

### Agent activity (add-agent-activity, 9 nov 2026)

- Next to the terminal, an **Actividad** tab in the right panel shows, newest first and live,
  what the selected agent is doing: «Leyendo Repository.php», «Editando ListOrders.php»,
  «Ejecutando vendor/bin/phpunit --filter Orders», «✗ phpunit falló», «Lanzando un subagente:
  T5 paginación», «Claude dice: …», «Te pregunta: …».
- Each workspace row in the sidebar shows its latest activity line under the branch.
- The macOS needs-you notification carries the agent's real message, not only the branch.

### Next up (add-next-up, 9 nov 2026)

- A **«Qué me toca»** strip at the top of Trabajo lists, in order, the agents waiting for the
  person (oldest first) and then the tasks waiting to start; **⌘↩** opens the next one.
- The needs-you notification has a **reply field**: what the person types goes into that
  agent's terminal, followed by Enter, without opening Atril.

### Own tasks (add-own-tasks, 9 nov 2026)

- `workspaces.open` takes an optional task text; the agent then starts with the Libretto flow
  and that text as its request.

### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

- The Trabajo sidebar starts with «＋ Nuevo trabajo», then «Trabajo en marcha» and the Jira
  summary; the repo list and its per-repo «+ trabajo» form are gone.

### Flow documents (add-flow-documents, 9 nov 2026)

- When Claude asks the person something with its question tool — Libretto's stop before code is
  one — the workspace shows «te necesita», notifies with the question, and the documents become
  editable (F15); once the person answers, it shows «trabajando» again.

### Large branches (add-split-large-branch, 9 nov 2026)

- When a workspace's branch passes 400 changed lines against its base — and again at 800,
  1200… — Claude is told once, through its hook, to ask the person at its next natural stop
  whether to split the work into smaller chained MRs; its question reaches Atril as «te
  necesita» (W44).
- The «Cambios» section shows the total as a warning past 400 lines: «⚠ N líneas: rama grande (más
  de 400). Atril le ha pedido a Claude que te proponga separarla en MRs más pequeñas.»

### Language (add-language, 9 nov 2026)

- `ui.json` keeps the language choice beside the theme; main resolves it and owns the result for
  the menu, notifications, its messages and the window.

### Create repos (add-create-repo, 9 nov 2026)

- A repo created on GitHub or GitLab under the person's account, optionally cloned over SSH and
  registered as an Atril repo.

### MR lists (add-mr-lists, 9 nov 2026)

- Main also opens the MR links of the latest listing.

### MR scores (add-mr-scores, 9 nov 2026)

- A command can be given text on stdin and a time limit after which it is killed.

### Command palette (add-command-palette, 9 nov 2026)

- **⌘K** opens a palette over any screen: a search box and a list; typing filters it; ↑/↓ move,
  Enter runs the highlighted item, Escape closes.
- Items take you somewhere (a screen, a workspace, an MR view, a task's Start) or do something
  (new work, new task, refresh MRs, mark notices read, tutorial).

### Automatic or manual mode (add-auto-mode, 9 nov 2026)

- Empezar (Jira), Nueva tarea and Nuevo trabajo with text offer **Manual** (default: Libretto stops at
  the spec and plan, as today) or **Automático** (no stop: from the spec and plan straight to build).
- An automatic workspace shows «Auto» on its row; its Spec, Plan and Checklist open read-only.
- Before an automatic agent pushes or opens a request, Claude Code asks the person.

### Subagents (add-subagents-view, 10 nov 2026)

- The flow panel shows the workspace's subagents: what each was asked (its description, or its type
  when none is known), its type, and «trabajando · 1 min 20 s» or «terminado · 45 s».
- The workspace row shows «2 subagentes» while any is running.
- SubagentStart and SubagentStop never change the workspace's own state (working / needs-you); the
  Agent call itself and the subagent's tool calls still count as working, as today.

### Subagent detail (add-subagent-detail, 10 nov 2026)

- Clicking a subagent in the panel opens a modal that looks like a terminal and shows what that Claude has done and is
  doing, read from its local file, without spending quota.
- While the subagent works, the modal refreshes itself every second; when it finishes, it stays still.
- Each subagent's description comes from its `meta.json`, so two subagents of the same type
  launched at once can no longer swap labels.
- The hook no longer keeps the `pending` queue nor reads the `Agent` PreToolUse for subagents.

### Install from the doctor (add-doctor-install-terminal, 10 nov 2026)

- In the «N herramienta(s) por instalar» notice, each tool with a command has **Instalar** next to
  Copiar. Pressing it opens Terminal.app with that command already running and the item says
  «Instalando en Terminal…».
- On returning to Atril, the doctor checks again: what was installed disappears from the list and, if nothing
  is missing any more, the whole notice goes.

### Grafito palette (adopt-grafito, 10 nov 2026)

- Ajustes → Apariencia has «Paleta: Original · Grafito» above «Claro · Oscuro · Automático».
- With Grafito, backgrounds, surfaces, lines and text are Grafito's cool grey scale and the only
  action colour is its muted blue (also «te necesita», focus, running and modes); added and removed
  use its muted green and red. With Original, nothing changes.
- The choice is saved and applied on launch, like the theme.
- The `fase1-nucleo.html` sketch offers the same choice.

### 24-step tutorial (expand-tour, 10 nov 2026)

The tutorial walks through 24 steps that explain the whole app, leaving no piece unexplained: the list and the
texts are under «Pasos» below. Those with an on-screen element highlight it; the rest appear centred.

### Quick replies (quick-replies, 10 nov 2026)

- A «te necesita» row shows the question and, below it, its answers as small buttons; pressing one sends it
  to the agent without switching work, and the row says «Enviado».
- When the agent goes back to work, the buttons disappear.

### Focus mode (focus-mode, 10 nov 2026)

- ⌘⇧F leaves in view only the chosen work: its terminal and its panel; ⌘⇧F again, or «Salir del foco», brings
  everything back.
- Meanwhile, if another agent needs you and Atril is in front, a pill tells you without moving you;
  ⌘↩ takes you there and «Volver a …» brings you back, without leaving focus.

### All agents (agents-overview, 10 nov 2026)

- ⌘⇧A (or «Todos») shows all the works as cards, ordered by who needs you; clicking one
  opens it. You answer an agent from its card without opening it.

### Live QA (add-qa-lab, 10 nov 2026)

- In a work whose repo is a web, Android or iOS app, «Probar en vivo» opens a tmux pane with a QA Claude that
  starts the app, walks through it following the change's spec and saves screenshots.
- The «QA» section of the Libretto panel lists those screenshots (newest first) and clicking one shows it large.
- «Detener QA» closes that pane; nothing else is touched.

### Pause an agent (pause-agent, 10 nov 2026)

- A working agent can be paused: it stops working, its session stays alive and the row says «en pausa».
- «Reanudar» asks it to continue; the row goes back to «trabajando» when the agent moves.

### Cost per work (cost-per-work, 10 nov 2026)

- Each work shows how many tokens it has spent (with its subagents) and its estimated cost at API prices.

### History (work-history, 10 nov 2026)

- What you finished stays in view with its stage, how long it took and how much it cost, even if it is no longer running.

### First steps (first-run-setup, 10 nov 2026)

- Someone opening Atril for the first time sees what is missing to get started, each item with its button, and the steps tick
  themselves off as they go.

### Packaging (package-and-sign, 10 nov 2026)

- `pnpm dist` leaves in `dist/` a signed arm64 `.dmg` and `.zip` (own identity or ad-hoc) with everything the app needs
  inside; a page explains how to build, sign and open it.

### Libretto (libretto-view, 10 nov 2026)

- From Atril you queue an idea without opening a terminal, see the queue and what each repo has in progress, and a
  queued idea is started with one click in its own work, following Libretto.

### Question card (ask-card, 10 nov 2026)

- When an agent asks, its row grows into a card with the whole question and numbered answers; it does not
  collide with the row below. The panel no longer has «Otros cambios»: it says «{n} cambios más en este repo» and «Ver en Libretto».

### Manage the queue (queue-manage, 10 nov 2026)

- A queued idea can be corrected, removed or sent to Jira without opening files, and each idea shows what it is about.

### Quiet header (quiet-header, 11 nov 2026)

- A work's header reads at a glance and Atril shows no money or tokens.

### QA screen (qa-screen, 11 nov 2026)

- QA has its own screen: you pick the work and see which criteria of its change were seen working in the app, how the
  agent tested them, and you turn a failure into a Jira task or an assignment to the agent with one click.

### QA: where it is tested (qa-targets, 11 nov 2026)

- A work's QA card shows one tab per platform that can be tested (Chrome, Safari, Android, iOS), with the reason in one line («Hay un `package.json` con el script `dev`»). The chosen tab is remembered per repo.
- «Probar en vivo» launches the chosen tab's QA with its engine and, on mobile, with an emulator or simulator reserved for that work; a second work gets another.
- When something is missing, the card says what happened, what you cannot do because of it, and brings the button that fixes it.
- With nothing detected: «No sé cómo abrir este proyecto» with «Elegir a mano».

### Clear errors (plain-errors, 11 nov 2026)

- The footer never shows an HTTP code or a host as a sentence: it says what is happening in plain Spanish, brings its button and the code goes in «Ver detalle».
- A tool that does not answer its `--version` shows as «no responde» after 5 s, with its install button, instead of «Comprobando…» forever.
- Connecting Jira with an address that does not respond says what failed (address not found, certificate, no response) without «TypeError», and the code goes in «Ver detalle».

### Shell PATH (login-path, 11 nov 2026)

- Opened from the Dock, Atril finds `claude`, `tmux`, `git` and `jira` where your terminal finds them; the doctor stops saying they are missing.

### Copy with changes (dirty-copy, 11 nov 2026)

- When opening a work in a repo that works in your copy, if it has changes or already has a work, the dialog says what is happening with figures and branches, that nothing has been created, and brings «Usar un worktree esta vez»; the files are folded.

### Open and close without raw errors (ws-errors, 11 nov 2026)

- No failure when opening or closing a work shows stderr in the sentence: it says which step failed, what has not been done and brings its button; git or tmux output goes in «Ver detalle».
- Closing a work with a live agent asks for confirmation in the row.
- The notice of a rejected close can be dismissed.

### Model and effort (model-pick, 11 nov 2026)

- When opening a work you also choose the effort; the agent starts with `--effort` and the work remembers it.
- If the task looks like a bounded fix or a big change, the dialog suggests model and effort with its reason; «Usar» applies it.
- Cost per work counts Fable's cache read and Haiku's long tier.

### Reopen (reopen-work, 11 nov 2026)

- A stopped work says why it is stopped and brings «Volver a abrir»; pressing it, the terminal comes back with the agent continuing its conversation.
- «Seguir con más esfuerzo» does the same one level higher and remembers it.
- A stopped work does not show «Escribe en la terminal como siempre».

### Damaged state files (state-files, 11 nov 2026)

- With a damaged state file, the sidebar and Ajustes → Repos say which one and what you cannot do, with «Mostrar en Finder»; the «Aquí verás…» and «Aún no hay ninguno» empty states do not appear.
- Opening, closing, forgetting and reopening a work neither create nor delete anything while one of the two files is damaged.
- Without write permission on Atril's folder, opening a work says so with its button and leaves nothing half-done.
- The poll and the work list do not leak unhandled rejections over these files.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- A single table in main translates every HTTP status and every network cause of Jira, GitHub and GitLab into a sentence with its fix.

### Libretto models (libretto-models, 11 nov 2026)

- The Libretto reviews that Atril's agents launch run on Sonnet: half the price of Opus, as the article recommends for repeated tasks.

### Broken repos (repo-gone, 11 nov 2026)

- Opening a work in a repo whose folder is missing or is not git says so with «Abrir Ajustes», without git text.
- Ajustes → Repos flags broken repos and lets you find their folder or remove them; any repo can be removed.
- With git broken, opening or closing a work says «git no funciona en este Mac» with «Instalar herramientas de Xcode».

### Terminal that does not attach (term-attach, 11 nov 2026)

- If the terminal does not attach, the centre says so, says the agent keeps working and brings «Volver a intentar»; nothing goes uncaught.

### Faster panel (fast-panel, 11 nov 2026)

- Agent state costs one tmux process per cycle and the watchers coalesce bursts.

### Grafito: needs you (grafito-you, 11 nov 2026)

- In Grafito, the row that needs you is the only one in blue.

### Clash radar (radar, 11 nov 2026)

- With three works in the same repo, if two touch `src/cart.ts`, their two rows say so before any MR is opened.

### Lessons for every agent (lessons-first, 11 nov 2026)

- In a repo with lessons, every agent that Atril opens (new, reopened or not QA) starts knowing they exist and reading them.

### Where it gets stuck (stuck, 11 nov 2026)

- In Terminados you see how long each work took in each stage and in which one your time usually goes.

### QA on the MR (qa-to-mr, 11 nov 2026)

- Whoever reviews the MR sees which criteria were tested live and with what result, without leaving GitHub or GitLab.

### Notifications (main) (notify-core, 12 nov 2026)

- Main tells you, by the work's name, when an agent asks, ends its turn, stops, keeps waiting, collides with another work, finishes QA; when CI breaks or comes back; when an MR is merged or closed; when Claude's quota reaches 80 %.
- At most one Mac notification every 2 min when grouping is on; nothing on the Mac in quiet hours or, if you ask for it, in focus mode.
- MR notices keep coming with the window closed.

### Read-only terminal (terminal-read-only, 14 nov 2026)

- Each work's terminal is shown live and can be selected and copied, but no key reaches the agent.
- When the agent waits, Atril says what it waits for, in Spanish, with buttons: a question with its options and its reason; a permission with what it wants to run; an end of turn with what it said; never «Claude needs your permission» nor «Claude is waiting for your input».
- Below the terminal, an «Escribe al agente» box sends any message.
- In Automático no card appears: Atril picks the recommended one and says «Sigue con el plan; no hagas nada que no esté en él.» by itself, and the row keeps «Decidió: {opción}»; it stops only at the push and the MR, at a real failure or at a permission Claude Code does not grant by itself.
- An agent that ends its turn while it continues with subagents or background tasks shows as «trabajando», not «te necesita».

### Correction ladder (harness-ladder, 20 nov 2026)

Four mistakes that were already paid for can no longer repeat without `pnpm lint` or the commit stopping them, with a message that says what to use instead; the lessons that covered them say which rule replaces them.

### Enforced rules (enforce-written-rules, 26 nov 2026)

- A push whose commits carry a work identifier is refused by `.githooks/pre-push` on the contributor's machine that has the list; on any other machine the hook does nothing.
- A Claude Code session in this repo cannot run `pnpm build`: the tool call is denied with one line saying why.
- `CLAUDE.md` is a short brief: what landed last, what comes next, what is untested with real data, and the working rules that no hook enforces; the two enforced rules are one-line pointers.

### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

- An agent whose change still has open boxes and that stops without asking anything keeps going by itself: no card, no notice, the row stays «trabajando». After 5 stops in a row blocked this way, it shows today's «Ha terminado su turno · Sigue» card.
- An agent that ends its turn with a question in prose shows a question card with that question and no buttons (the composer answers), notifies as `ask`, and Automático leaves it to the person.
- An agent that stops with no open boxes and no question reads «terminado»: no card, not in «Siguiente», one `done` notice; Automático presses nothing.
- One turn end gives at most one notice.
- An agent that stops while one of its own background shells still runs reads «trabajando» with the activity «Esperando a una shell en segundo plano»: no card, no notice, no block (issue #5).

### QA pictures in the MR (add-pr-qa-pictures, 26 nov 2026)

- A reviewer opening the work's PR on GitHub or GitLab sees, in its description, one block per criterion: Pasa/Falla/Sin probar, the criterion text, its screenshot, and a «Before» screenshot where one exists.
- Before anything is sent, the person sees in Atril exactly which pictures will go and which are blocked and why; nothing leaves without their press.
- A picture whose text shows a host name, an address, a home path, a token, an e-mail, or this Mac's name or user, never reaches the forge; neither does any PNG metadata or original file name.
- Publishing again replaces Atril's block in the description and leaves the rest of the description byte for byte.
- With no shots, «Publicar en la MR» does exactly what it does today, with no sheet; with every picture blocked, the sheet says why and «Publicar sin imágenes» does what it does today.
- No Claude process starts at any point of this.

### Repo harness (repo-harness, 26 nov 2026)

In Settings → Repos, each healthy repo row has a «Harness» button. Opening it shows, with no Claude call, ten items in three groups (Context, Verification, Guardrails). Each is either found (with a short detail such as `CLAUDE.md · 142 lines`) or missing, with one line on why it matters; a missing item that has a docs page offers one button that opens it. Nothing in the repo is written, and nothing is fixed for the person.

### CDP isolation (fix-cdp-isolation, 26 nov 2026)

- A dev Atril started with `ATRIL_CDP_PORT` either owns that port's debugger, proved by its own token, or exits non-zero with one line on stderr before its `whenReady` startup runs (no loginPath, no handlers, no window, no tools, no forge or agent work). It never starts on a port another process holds.
- A driver cannot read anything from an Atril it did not launch: it proves the page carries the token it handed to the launch before reading, and otherwise disconnects and throws.
- A packaged app ignores all of it.

### Work vs main (#11, #10, #8) (work-vs-main, 26 nov 2026)

- «New work» in a repo whose checkout sits on an old branch creates a branch whose first commit is `origin`'s current default branch, not the checkout's HEAD; the person's checkout is not moved.
- A work that later merges or rebases onto a newer `origin/main` reports a size, a panel total and clashes counted only from where it left `origin/main`.
- A work whose PR has been merged reads «Merged», shows no «needs you» card, drops out of every clash, and can be removed as before.
- Two open works of one repo that define the same new criterion id say so on their rows.

### A merged work is finished (finished-means-finished, 27 nov 2026)

- A work whose record is `merged` reads `done` in main whatever its state file says, so `status.list` and every `onChange` carry `done`.
- «Up next» shows no chip for a merged work.
- A merged work gets no idle reminder, Automático sends it nothing, and the merge itself raises no «finished» notice.
- The «All agents» card and the work header of a merged work say «Merged», as its row does, with no «Go on».

### Card answer lands (card-answer-lands, 27 nov 2026)

- A tall question or permission card above the terminal scrolls inside itself; the terminal below keeps at least 180 px, or 96 px in a window under 800 px high (W1435).
- Whatever size the window asks for, main never attaches or resizes an agent's tmux client below 10 rows.
- A card answer reads «Sent» only once the agent's hook state moved on or its pane changed after the keys; until then the card reads «Sending…» with its buttons disabled.
- If neither happened 4 s after the keys, the card says the answer did not reach the agent and offers «Try again», which sends the same choice again.

### Ignored files never decide the mode (#2) (ignored-files-not-dirty, 27 nov 2026)

- Registering a repo that holds a git-ignored file (`caso-1-stripe.gif` under `caso-*`, `web/config.local`, a `.env`) reads `worktree` with the «no signal» reason, never naming a file.
- A repo whose `node_modules`/`vendor` weigh over 2 GB still reads `in-place` (W3), also when ignored files sit beside them.
- A person who wants in-place for a repo with an ignored `.env` still chooses it (W4).

### Push guard reads commands, not text (push-guard-heredoc, 27 nov 2026)

- An automatic work running `python3 - <<'EOF' … git push … EOF` or `git commit -m "… git push …"` gets no question.
- A real `git push`, `gh pr create` or `glab mr create` still asks, wherever it sits: after a heredoc, after a quote, inside `sh -c "…"`.

### Answered means working (answered-means-working, 27 nov 2026)

- After «Allow» or the last question of a card lands, the row, the chip, the strip and the sidebar read `working` and show no card, for as long as the approved command runs.
- The first hook write after that (PostToolUse, Stop, a new Notification) takes over again, as W15 and W221 already decide notices on the states main reads.
- An answer that did not land, a Deny, an answer to a question that is not the last, and a go-on read as before.

### Add a repo by its path (#1) (add-repo-by-path, 27 nov 2026)

In Ajustes → Repos the person can type or paste a folder's path (a leading `~` meaning their home), press «Add this path» or Enter, and get the repo registered exactly as if the picker had returned that folder. A path that cannot be added says what happened, that nothing was added, and offers one button that fixes it, with the technical detail folded; nothing is written to `repos.json` on a refusal. The picker stays.

### Carry ignored config into worktrees (#9) (carry-ignored-config, 27 nov 2026)

A repo can hold a short list of ignored files (`.env`, `web/config.local`). In Ajustes → Repos the person opens «Carried files» on a repo, sees the ignored files Atril found outside dependency and build folders, ticks the ones each work needs or types one, and the list is saved in `repos.json`. Every new worktree of that repo gets those files copied from the person's checkout before the agent starts. A file is copied only when it is a regular file inside the repo, is ignored by git in the new worktree, and nothing is at its destination. The work's header names what was copied and what was not, and why; no file's contents are ever read into Atril, logged, shown or written anywhere but the copy.

### Tour skips steps with no target (tour-skips-missing, 8 dic 2026)

- A first launch with no works shows the tour without next-up, stages, flow-checklist, flow-subagents, doctor and mr-tools: each remaining step has its element highlighted, except start-mode and palette, which stay centred by design.
- "Step n of N" and the dots count only the steps that are shown, so N is what the person will actually see.
- Next and Back (and the arrow keys) never land on a skipped step.
- With everything present (works, MRs, a missing tool) the tour is the same 25 steps as today.

### Responsive work layout (responsive-work-layout, 8 dic 2026)

- At 900 px the Trabajo screen shows sidebar and terminal; the Libretto panel is folded behind a «Libretto» button in the work header; the terminal pane is at least 480 px wide; the work id and the terminal header are on one line; Uno/Todos, the focus button and the panel button are all inside the window; the six steps show only the current one (`Build 2/4` while building).
- At 1280 px the layout is what it is today: sidebar 300 px, panel ~333 px, no panel button.
- From 1240 px up the terminal pane is at least 480 px wide with the panel in the grid; at 1239 px the panel is folded (the drive reads both sides of the breakpoint).
- At 1920 px the panel is at least 480 px wide, so a box's diff shows ~25 more characters per line.
- ⌘J reaches the panel at every width; the tour never spotlights a corner.
- Driven in the real app at 900, 1239, 1240, 1280 and 1920 px, with the numbers recorded in the PR.

### A finished work from an older hook (finished-means-done, 8 dic 2026)

- A work whose state file is an old-hook `needs-you` turn end, with no question and no open box in its folder, reads `done` in the row, chip and sidebar and shows no Go on card, from the first read after launch.
- The same old file with an open box, stored questions or a prose question keeps reading `needs-you` with its card, as today.
- Every file the current hook wrote (it carries `blocks`) reads exactly as today.

### A merged work moves to Finished (#20) (merged-moves-to-finished, 8 dic 2026)

- A work whose record is `merged` is not in «Trabajo en marcha», does not count there, and is in «Terminados» as a row: selecting it opens it like any other, «Quitar» closes it as before.
- Its row says «Fusionada» and no activity line, so it no longer says «Claude te necesita».
- With three merged works the live ones sit at the top again.

### Idle reminder leaves no activity line (idle-no-activity-line, 8 dic 2026)

- After an agent finishes and Claude Code sends the idle reminder, the work's activity feed and row subtitle still show the last real line.
- A permission or a question still leaves its line.
- A work whose activity file already holds the reminder as its newest line shows the last real line too.

### Idle reminder keeps a shell wait (idle-keeps-working, 8 dic 2026)

- An agent working behind its own background shell (`working`, `waiting: 'shell'`) still reads «Esperando a una shell en segundo plano» after Claude Code's idle reminder; no notice, no card, no «needs you», until the shell ends and the agent's next hook says otherwise.
- Any other `working` state (an agent interrupted with Esc, where no Stop fires, W463) still turns `needs-you` + `idle: true` on the reminder, as today: the reminder is the only signal that it waits.
- `needs-you` and `done` keep W195's behaviour; a reminder with no state file writes `needs-you` as before.

### Free-text answer on question cards (card-free-answer, 8 dic 2026)

- A non-multiSelect question card (the sidebar row's, the «Todos» card's and the strip above the terminal's) ends with an **Other…** entry numbered one past the last option. Pressing it, by mouse or by its number key, opens a text field instead of sending.
- Sending the field presses the selector's last entry, types the text there and confirms it, so the agent receives the text as the answer to that question: no option was chosen first, and nothing is written as a later message.
- The send follows the card's existing path: «Sending…» until the answer lands (W339, W340), then «Sent»; a failure reads as the same problem with «Try again».
- «Try again» never types the text twice into the selector's field: when the text is already visible in the pane it only presses Enter, and when it is not it selects the entry and types it again.
- In a call with several questions, an Other… answer moves on to the next question like an option does; on the call's last question it also submits the call.
- Seen in the real app against a fake `claude` that draws a selector with a «Type something else» row and records the keys it receives: the card shows Other…, the field takes the person's words, and the fake's record shows the entry's number, the text and Enter, with no other input.

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- No screen named in the audit shows git's stderr or Electron's «Error invoking remote method» as its sentence: each says what happened in plain words, what that stops, offers one button that fixes it, and folds the raw words under «Ver detalle».
- A failed git step in Libretto offers «Abrir en Terminal» at the repo.
- A reply that could not reach a gone agent offers «Volver a abrir», which reopens it the way the stopped bar does.
- A token Jira, GitHub or GitLab rejects offers the page where a new one is made; a Keychain that is not available offers to open Keychain Access.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

A work whose agent has stopped reads as stopped everywhere it is shown: its sidebar row and its «Todos» card show its unfinished subagents as cut off in grey and its last action as «Lo último: …»; the right panel shows those subagents with «✕» and «cortado», with no clock running. Each row's close action is a button inside its card called «Cerrar trabajo…» (or «Cerrar trabajo» when nothing is running), with the same confirmation and refusals as before.

### Copy and empty-state polish (copy-polish, 9 dic 2026)

- The top bar shows no chip while there is no token; the sidebar's Jira card says «Jira: sin conectar» (W720 amended by rows-and-welcome).
- Every Spanish mention of the terminal is feminine and the header label of the terminal pane goes through `t()`.
- A QA row with one step says «1 paso».
- «Ver cómo» has one «Cerrar»; the bug form says «Rellenado con lo que vio el agente.» and, without Jira, that Jira could create it, with «Abrir Ajustes».
- Tareas without Jira shows what connecting gives, a «Conecta Jira» button that lands on the Jira row open, and «Nueva tarea» still working; no counter, no «Actualizar».
- Avisos with nothing stored shows what will arrive there and neither «Marcar todo leído» nor the filters.
- The Libretto idea box says «⌘↩ encola» and what queuing commits.

### Palette actions and work states (palette-actions, 9 dic 2026)

- Typing «oscuro», «dark», «idioma», «jira», «github», «paleta», «tareas» or «tasks» finds the matching action or screen whichever language the window speaks; running it changes the theme, palette or language, or opens Settings on that connection's row.
- Each work in the list shows its state as the sidebar writes it, with its colour token; works that need you come first among works; «necesita» finds them.
- Seen in the real app when it starts: ⌘K, «oscuro», Enter turns the app dark; ⌘K, «jira» opens Settings on Jira.

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

- «Qué me toca» is always one line: the agents that need you (oldest first, up to 3, then «+n»), then one chip «1 tarea por empezar ›» / «{n} tareas por empezar ›» that opens Tareas, then «⌘↩ siguiente».
- In Tareas, every task with a work, whether opened through Empezar or on a branch named after its key, offers «Ir al trabajo ▸» and opens it; only tasks with no work offer «Empezar ▸»; such a task is not counted in the strip either.
- A row shows its Jira status only where the section does not already say it.
- The tour's «Qué me toca» step says the tasks are counted and open Tareas (the exact text is in the Decision log).
- With no board picked, Tareas reads «Elige tu tablero para ver sus columnas.» and a button «Abrir Ajustes».
- The «Empezar <KEY>» dialog's «Lanza» shows only `/libretto:libretto-flow <KEY>` (or `…-attacca` in Automático).

### Spec check button (spec-check-button, 9 dic 2026)

- The Libretto screen of a repo that follows Libretto has «Comprobar specs»; pressing it, with no Claude, tells in words which files no spec governs, which criteria have no `Proof:` (by capability, with the spec file) and which cannot fail, each file a button that shows it in Finder; or «Las specs están al día».
- A missing `rg`, a missing script, a hung check or a crash reads as a Problem with a button that tries to fix it.

### Compact needs-you row (compact-needs-you, 9 dic 2026)

- A needs-you row in the sidebar is as tall as a row with an activity line, the line in its place: amber left border, «Te pregunta algo · Responder ›» (or «Te pide permiso» / «Ha terminado su turno»), no question, options, «Otra…» or field.
- Clicking the row, line included, selects the work (from «Todos» it goes to «Uno») and its strip above the terminal shows the full card, which answers by mouse and by digit keys as before.
- «Todos» and the strip are unchanged.

### One screen header (one-screen-header, 9 dic 2026)

- Switching between Tareas, MR, Libretto, QA, Avisos, Skills and Ajustes, the title sits at the same place and size, the description right under it, the actions together at the right end of the title row, and the content starts at the same left edge and stops at the same width.
- Every screen keeps its texts and actions: Tareas «Actualizar» (connected only) and «Nueva tarea», MR «Actualizar», Libretto «Actualizar», Avisos «Marcar todo leído» (when there are notices); counts on Tareas (connected) and Skills.
- The headings' names are the title (and count) only: buttons no longer sit inside the `h1`.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- A work's row reads «shop-web · opus» (or only «shop-web» with no model chosen), never «claude».
- With Jira not connected, «Jira: sin conectar» shows once, in the sidebar; the top bar shows the account only when connected; the tour skips «Tu sesión» when there is no chip.
- The checklist's done boxes fold into one «✓ N casillas hechas» line that opens them; the current box shows near the top without scrolling.
- Under the terminal, one line lists real shortcuts of the work screen.
- The tour's welcome shows the Atril icon and the chain «Jira → Empezar → agente en su terminal → flujo Libretto → te avisa si te necesita».

### Stop approval card (stop-approval-card, 9 dic 2026)

- A work waiting at the flow's stop before code reads «Lista para aprobar» on its card, with a «Revisar y aprobar» button.
- That button opens one modal: the question, then the proposal's Outcomes, criteria, approach and checklist, and three actions — «Seguir», «Cambiar el documento», «Parar».
- «Seguir» and «Parar» answer the stop's own options through the card's answer path («Enviando…», then «Enviado», or the problem with «Volver a intentar»); «Cambiar el documento» opens the document editor.
- «Qué me toca» starts with «N por aprobar ›» when works wait at the stop, oldest first, before the agents that need you for anything else.

### While you were away (while-away, 9 dic 2026)

- Coming back to a work after 10 minutes or more away from it, a card «Mientras no estabas» sits on top of the work: since when, the boxes closed by name, how many commits and their subjects, how many questions it asked and how many got answered, and how the work is now.
- If nothing happened, there is no card. «Entendido» hides it; selecting another work hides it too.
- Atril remembers when you last had each work selected, across restarts, in `seen.json` under its home folder.

### Context meter (context-meter, 9 dic 2026)

- A work whose agent has used 70 % or more of its model's context window shows «Contexto 78 %» in its sidebar row, in a neutral grey.
- From 90 % the same text takes the needs-you accent and the row's footer offers «Compactar».
- «Compactar» types `/compact` into that work's agent pane only when pressed and only while the agent waits at its prompt; otherwise the row shows why it did not.
- Below 70 %, with no transcript, or for a stopped work, the row shows nothing new.

### Agent going round (agent-going-round, 9 dic 2026)

- An agent that runs the same failing command three times in a row shows «Atascado en pnpm test» in the needs-you colour on its row and in Trabajo's header, with «Pausar» beside it.
- The Mac says it once («PF-1 está atascado» / «Atascado en pnpm test»), under the «Te pregunta» notification setting.
- The line goes as soon as the agent runs something else, the command passes, or you write to it.
- Atril never stops the agent by itself.

### Copy diagnostics (copy-diagnostics, 13 dic 2026)

- Ajustes has a «Diagnostics» card with «Copy diagnostics»; pressing it puts a plain-text report on the clipboard and shows «Copied».
- The report holds versions, tool checks, tmux and hooks state, yes/no connections and language/theme, and never a token, address, e-mail or account name.

### Start Libretto in a repo (init-libretto, 13 dic 2026)

- On the Libretto screen, a repo without Libretto shows «Iniciar Libretto» with one line saying what it creates.
- Pressing it runs `libretto init` in that repo and nothing else; on success the screen reads the repo again and shows its (empty) queue.
- A failure shows as a Problem under the button: what happened, that the repo is still without Libretto, «Abrir en Terminal» and the CLI's own words folded.

### Reviewer findings (reviewer-findings, 14 dic 2026)

The bundled review-work skill writes the settled findings of the cold reviewer into the change document, in the one shape the Libretto panel reads (flow-status W1100).

### Lessons in Libretto (lessons-view, 14 dic 2026)

- The Libretto screen shows the selected repo's lessons, grouped by the seam each lesson names, each group folded with its count.
- «Retro» opens a new work whose agent runs `/libretto:libretto-retro` over those lessons, and only when pressed.
- A repo with no lessons, or an empty ledger, says so in one line and offers no Retro.

### QA status and flow (qa-status-flow, 16 dic 2026)

- A new work, or one opened from a repo with queued ideas, shows «Entrada» and no «Cambio:» line until it has a change of its own; the queued ideas still show on the Libretto screen.
- An agent that answers before its change has a checklist reads «te necesita» with its words, never «terminado».
- An agent sitting at its prompt with nothing given reads «en espera», with no spinner and no notice.
- «Copiar informe» says what was done (closed boxes), what is still open (open boxes) and, apart, what was deliberately left out.
- The work header reads like its row: «shop-web» or «shop-web · opus», never «claude».
- A Stop that Atril sends back to work says it keeps going, not that Claude finished.
- «Todos» shows the cards in the sidebar's order, with «Contexto N %» and «Compactar» as the rows have them.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- «Nuevo trabajo» in a worktree repo opens on a local branch that already exists; a branch held by another folder is said as such.
- Libretto's «En curso» and the repo's count include the changes in flight in the repo's works.
- A second «Retro» goes to the retro already open on that repo.
- A repo whose folder is gone reads «carpeta no encontrada» in Libretto and «Nuevo trabajo», points to Ajustes, never offers «Iniciar Libretto», and its works can be removed from the list.
- The spec check ignores `.agents/` and each file has a visible «Mostrar en Finder».
- The MR, QA, Avisos and Skills screens lose the inconsistent words and controls the QA found; the rail screens sit centred in a wide window.
- An uncommitted `.agents/` is pointed out on the Libretto screen.

### Merged works clean up (merged-cleanup, 16 dic 2026)

- A merged work that is safe to close goes away by itself: its agent's tmux session ends, its worktree folder is removed with git, its branch stays, and it becomes a line in «Terminados».
- A merged work that is not safe to close keeps its folder and says why on its row in «Terminados», with the detail folded and a button that helps.
- The test suite cannot reach the person's default tmux server, and a killed run's tmux servers are gone by the next run.

### Final QA blockers (qa-blockers, 16 dic 2026)

- The Libretto panel shows each section once, whatever the refreshes, and a work switch takes them all with it.
- «Volver a abrir» brings the terminal back even when the new tmux numbers its pane as the old one did.
- The permission card teaches Claude Code's own keys: 1 allows, Esc denies.
- The tour counts the same total from start to end, names the eight screens, has a Skills step and does not promise quota bars that are not there; the welcome's chain reads on one line and «Ver detalle» can be read.
- Assumed decisions and review findings show their whole text; names made from text are cut between words.
- The terminal has an edge in dark mode; the question card leaves most of the terminal visible; the shortcuts line shows every shortcut; at 900 px the steps keep their six bars and the «Libretto» tab has its own room; the close confirmation comes into view; the doctor's list goes away once you leave for Terminal.

### Proof video (proof-video, 17 dic 2026)

- A session records a drive of the real app to `<out>.mp4` and `<out>.gif` with `scripts/cdp-record.mjs`: `launch()` starts a dev Atril inside the safe setup (temp `ATRIL_HOME`, its own tmux socket, an unlikely CDP port with a fresh token, a fake `SHELL` whose login PATH starts with a fake `claude`) and attaches with `attachVerified`; `record()` turns the page's screencast frames into the two files with their real timing; `stop()` ends the process group it spawned, then any dev Atril left running from that checkout (`pkill -f <root>/node_modules`, as `CLAUDE.md` asks) and its own tmux socket: one recording per checkout at a time.
- `CLAUDE.md` says how in a short «Functional video» section, the one Libretto's proof rule points agents at.

### Libretto CLI bundled with Atril (bundle-libretto-cli, 17 dic 2026)

- An installed Atril carries its own `libretto` and uses it: Atril's own calls and the agents it starts find it first.
- A Mac without a bundled or installed `libretto` sees it in the doctor with its install command.

### Session guard (session-guard, 17 dic 2026)

- Every Claude session Atril starts runs `libretto guard` before each Bash call; a `gh pr create` without a
  `## Demo` video is refused by Claude Code, and the person's `~/.claude/settings.json` is untouched.
- The work's activity feed shows «Bloqueado: la MR no lleva vídeo de prueba» for that call.
- A Mac with no `libretto`, or an old one, keeps working with no notice on every command.
- The bundled payload carries Libretto `main`'s retro, record-work and build-and-check/write-spec changes.

### Corrections as checks (corrections-as-checks, 17 dic 2026)

A correction no longer lives only as prose: each lesson names the test, hook, lint rule or code path that fails if the mistake comes back, or says why nothing can; the hard rules of `CLAUDE.md` that a machine can check are checked; a new lesson without its check, a renamed test still cited by a spec, a screen missing from the user map, a non-conventional or AI-attributed commit message, a push to another remote, a colour outside the tokens, a bare JSX text, a `secrets` folder, an automatic eval, a raw CDP attach, a test on the default tmux server or a drive from a worktree without Electron each fails on its own.

### Flaky tests (flaky-tests, 17 dic 2026)

A menu action is handled against what is on screen at the moment it arrives; the four tests that failed under load wait for the event they check instead of a clock; the full suite passes ten times in a row.

### Mutation testing (mutation-testing, 17 dic 2026)

A branch can ask whether its tests would notice its own code being wrong: `pnpm mutate` mutates the lines it changed under `src`, runs only the tests that import them, and fails naming each file under the floor and each surviving mutant with the allowlist line that would justify it.

### Fast gates (fast-gates, 17 dic 2026)

The inner loop checks types, lint and the 136 process-free test files in about the time `tsc` takes; the gate still runs all 174 files, typecheck and lint, now side by side; a test file that starts a process cannot hide in the fast project.

### Tests leave no tmux server behind (test-teardown, 17 dic 2026)

A test run ends with no tmux server of its own left alive, even when a test failed or timed out with a tmux start still pending that lands before the run's teardown (a start landing after it is a named risk); when one is found at the end, it is killed and the run goes red naming it. Servers the run did not create, the default server and `atril-rec-*` sockets are never touched. The subagents tests wait for their watcher before writing and always close it.

### Faster slow tests (faster-slow-tests, 18 dic 2026)

No test file of the two is the `slow` project's floor any more, and the numbers say what bounds its wall time (they show it is the worker count); every test that ran before runs after, by the same title, with the same assertions; the before/after numbers per file and for `pnpm check` are written here.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

- `node scripts/bundle-libretto.mjs main` turns Libretto main (5361bc9 on 22 Dec) into `resources/libretto` with nothing left to fix by hand: the new `create-pull-request` skill, the `/libretto-pr` command, and the `find-work/scan` and `record-work/worktree-cleanup` tools, still executable.
- Atril's two own payload files are made by code on top of upstream at every resync: `tracker.md` with `WEB-1234`, and `review-work/SKILL.md` at upstream's version (1.4 today, with review classification) plus the `## Review findings` section.
- A test proves the bundle is exactly Libretto at the commit `plugin.json` records, plus Atril's patches; Libretto landing more does not turn it red.
- The Libretto tab shows an accepted review finding as «aceptado».
- A request the guard refuses for its `## Evidence` floor reads «Bloqueado: la MR no lleva sus evidencias» in the work's activity.

### Atril's worktrees locked (lock-atril-worktrees, 22 dic 2026) (lock-atril-worktrees, 21 dic 2026)

- A folder Atril opens for a work in its own worktree (a new branch, or an MR opened as a worktree) is locked in git, reason `atril`, from the moment it exists. `git worktree remove` without `-f -f` — what Libretto's `worktree-cleanup` runs after a push — refuses it, so another agent's cleanup cannot take a running work's folder.
- Closing a work («Cerrar trabajo», and the merged-work cleanup that goes through it) unlocks the folder, then removes it as today. If git refuses the removal, the folder is locked again.
- Forgetting a broken work (W133) unlocks its entry, whether or not the folder is still there, before `git worktree prune`, so its branch opens again; W133 is amended to allow that one git call.
- When opening fails after the folder was made, the undo still removes it.
- On start, before the first merged-work sweep, every `worktree` work Atril recorded whose folder still exists is locked; works opened before this change are covered.

### Rows readable at a glance (scan-rows, 22 dic 2026)

- With four works in flight at 1440×900, the four rows are whole on screen.
- The selected row is told apart at a glance, also when it needs you.
- Each row says its work's step («Build 1/3») and, while it needs you, since when («12 min ago»).
- The clash line names the file and the branch without being cut, for names of ordinary length.

### Up next on every screen, calmer controls (calmer-window, 22 dic 2026)

- On any screen the person sees which agents need them and opens one with a click.
- Work gains the height of the strip.
- The small secondary buttons (`.refresh`) look pressable; red in QA means something fails.
- The shortcuts fit on one line at 1440×900.
- Skills writes its token count as the window's language does («15.428»).

### Split a task (split-po-task, 22 dic 2026)

One rule says when a split is complete, and the window and main both read it.

### Answers in a short window (short-window-card, 23 dic 2026)

- In a 960×700 window, a question with three options and «Other…» shows its four answers without scrolling, and so does a permission with its two.

### Tidy cards and repo rows (tidy-all-and-repos, 23 dic 2026)

- In «Todos» no card has an empty block under its content, and each branch name takes one line.
- In Ajustes → Repos the button that removes a repo is the last and the least prominent of its row.

### First steps in minutes (quick-first-run, 23 dic 2026)

- With nothing installed, one button in «Primeros pasos» installs what an agent needs, in one Terminal window, Homebrew included.
- A second step says whether Claude Code is signed in, and its button starts the sign-in. Back in Atril, both tick themselves.

### Finished work to review (to-review, 24 dic 2026)

- Selecting a finished work shows «Por revisar»: each part of the change, whether it has proof, and the proof in the document's words.
- It works after landing, when the change folder is only in git, and then it also shows the reviewer's findings and the assumed decisions.
- «Aceptar» puts the card away until the branch has another commit. «Devolver…» sends the agent what is missing.

### Sidebar by project (project-sidebar, 24 dic 2026)

- The sidebar lists every project with its tasks inside; a project with none is listed too and offers to make one.
- With six works over three projects at 1440×900 every row is on screen without scrolling.
- «+» on a project opens the new-task dialog with that project chosen.
- «Open project» adds a folder without going to Settings, and it appears in the sidebar at once.
- A task is called by what was asked, not by its branch.
- The Libretto panel hides and shows with one button at any width, ⌘J brings it back, and it stays as it was left after a restart.

### The conversation in a chat (agent-chat, 24 dic 2026)

- Selecting a work shows its conversation: what the person said, what the agent answered as formatted text, and what it did folded into one line per stretch.
- New messages appear by themselves; reading further up is never interrupted.
- The question, permission and approval cards and the composer stay where they are and work as today.
- The terminal, as it is today, is one press away.

### The new look (new-look, 24 dic 2026)

- The rail is 52 px of icons, each with its name on hover and for a screen reader.
- Every screen opens with the same 48 px line: title, a short description and its actions.
- The conversation and the message box share one 720 px column. The box holds the context, «Compactar» and a round send button.
- The steps of Libretto are on top of the panel, whose button is in the header at any width.
- From 1240 px the projects stay in place on every screen, and choosing a work there opens it.

### A livelier conversation (chat-alive, 25 dic 2026)

- What the agent says while the person watches arrives with life; what was already said is still.
- Nobody waits for an effect: it is short, it can be skipped, and with «reduce motion» there is none.

### The code of a work (see-code, 25 dic 2026)

- The person sees what the agent has changed, line by line, without leaving the conversation, and it follows the agent.
- From a line they ask for something about it; from a name in the chat they reach its code.

### Pictures and videos in the chat (chat-media, 25 dic 2026)

- What the agent sees and what it records is seen in the conversation, without opening Finder.

### Tests that wait for signals (steady-tests, 25 dic 2026)

- A test that waits for something waits for that thing, and says what it last saw when it does not come.
- A test that checks nothing happens first lets everything already under way finish, or says in words why it can only wait.
- No test fails because the Mac is busy: none compares the clock with a limit near the time the work takes.
- A new fixed wait turns `pnpm check` red, naming its line.

### Every QA run in one list (qa-list, 25 dic 2026)

- The person sees at the end of a turn what was tested and what fails, with its steps and captures, and has it fixed from there.
- One screen answers «what fails across all my tasks» without opening them one by one.

### What the tokens went on (see-spend, 25 dic 2026)

- The strip at the bottom says how much is left of the 5 hours and of the week, and today's tokens in the works.
- Pressing today's tokens opens a card: today or 7 days, on what they went, by work, and what they would cost loose.

### Who works for the agent (see-subagents, 25 dic 2026)

- While the agent has subagents, the conversation shows one card: how many work at once, and a row for each with its name,
  what it was asked, what it does now, how long and how many tokens. When one ends, its row says its answer.
- Pressing a row opens the right panel on it: what it was asked, its steps, its answer, its model, time and tokens.

### Model and effort in the bar (effort-bar, 25 dic 2026)

Under the message box the person reads the model and the effort of the work. Pressing it opens a card: the model, and a bar
that grows like a crescendo with six stops. Moving it changes this task, or this and every new one, without touching the
person's Claude Code. In «Permanent» the agent goes on through all its boxes and stops only for the reasons the card names.

### Go back to a message (undo-to-here, 25 dic 2026)

On each of my messages in the chat there is «Volver aquí». Pressing it says which files would change; «Volver» leaves the
folder's files as they were when I sent that message, and «Deshacer» brings back those there were. The agent is told with my next message.

### Open a project from anywhere (open-anywhere, 25 dic 2026)

I press «Abrir proyecto» and choose: a folder, one of my GitHub or GitLab repos, or a URL I paste. The repo I choose
clones while I do something else, and shows in the sidebar when it is ready. If I already have it, it opens that one.

### The question on the message box (question-box, 25 dic 2026)

- An agent's question is right above where the person writes, in the chat and in the terminal view, as one box with it.
- The options say what each one is at a glance, the recommended one stands out, and the one pressed is marked until the agent has it.
- With several questions the card says which one this is.
- What is written in the box while a question waits is its answer, never a text pasted over the agent's selector.

### The left bar, hidden (fold-sidebar, 25 dic 2026)

- A person who wants the room presses one button, or ⌘B, and the projects go; the conversation takes their place. The same
  button, in the same place, brings them back.
- Asking for the sidebar, or for something that is only there, brings it back by itself. Who waits is still said in the top bar.

### Ten themes (themes, 25 dic 2026)

- Settings, Appearance shows twelve cards: Original, Graphite and ten themes, each drawn in its own colours. One press wears it.
- The choice is kept, and the whole window wears it, main buttons included.
- A theme that is only light or only dark says so instead of offering a choice that would do nothing.

### A conversation to see (chat-seen, 26 dic 2026)

- A glance tells who speaks: the person's bubbles are in the accent at the right; everything the agent says and does hangs from one line at the left, under its name and the time.
- A stretch of tools is a row of icons with their count, and says apart what failed.
- After a turn, the files it changed are cards: one press opens the code there.
- When a turn is seen ending, it says how long it took, how many files and how many steps.
- A conversation of several days says where each day starts.

### Pointing at the code (code-asks, 26 dic 2026)

- Pointing at a line and pressing «Hazlo más simple» is two presses, and Claude knows which line and what it says.
- Several things seen in one reading go in one message.
- Nothing written is lost by looking at another file.

### Files in the conversation (chat-files, 26 dic 2026)

- Dropping three files and a screenshot on the conversation, or pasting a screenshot, puts them over the message box, each with its name or its picture and a way to take it out. The message sent names where they are, and the agent opens them.
- What is half written in a work is there on coming back from another.

### Naming with an at sign (chat-at, 26 dic 2026)

- Typing «@ses» in the message box shows the files whose path has it and the works whose name has it; Enter writes the chosen one and the person goes on writing.

### Copy, quote, write again (chat-again, 26 dic 2026)

- Under an answer, «Copiar el mensaje» and «Citar»; beside what the person said, «Copiar el mensaje» and «Escribir otra vez». What is quoted or written again is in the message box, with the caret at its end.

## Scope boundaries

**In:** the three columns and footer of `bocetos/fase1-nucleo.html` (boceto 8), the
first-launch tutorial; repos,
modes, workspaces, agent sessions, panes, agent state, notifications, usage; and the two
sibling specs.

**Out, named so it is not added quietly:**
- the phase 2–4 features not yet built: inline comments sent to the agent (queued as
  add-mr-lens-drafts), previews, dictation, chat UI, SSH hosts, automations, embedded browser,
  mobile app, model per stage. (Built since, in their own capabilities: the diff view — flow-status
  F18–F24 —, MR lists, scores and threads — mr —, GitHub/GitLab connections — settings —, Avisos and
  the ⌘K palette — W54–W57.)
- a team view, a server, accounts, sync
- Windows and Linux builds
- editing files inside Atril (the agent and the person's editor do that)
- Codex, or any agent other than Claude Code — Pau, 9 nov: «no pongas codex»
- installing tmux, git, claude or jira for the person — Atril names the command, the
  person runs it
- auto-update and code signing / notarisation (run from source or an unsigned local build)

**Never scoped out:** branch names and issue keys are validated before they reach a shell;
the OAuth token never leaves the main process; nothing is deleted with uncommitted work in
it; keyboard reachability and text labels for every state.

### Agent activity (add-agent-activity, 9 nov 2026)

**In:** summarising Claude Code hook payloads (PreToolUse, PostToolUse, Notification, Stop,
UserPromptSubmit) into short local lines; the feed, the row line, the notification body.

**Out:** token or cost per workspace; replaying the whole transcript; Codex; sending activity
anywhere off the machine.

**Never scoped out:** the raw payload is never written to disk; file contents never leave the
hook process; lines are capped at 200 characters and 200 lines per session.

### Next up (add-next-up, 9 nov 2026)

**In:** the strip, ⌘↩, the reply notification. **Out:** MRs in the strip (phase 2), replies to
anything but the agent's own pane.

**Never scoped out:** a reply only ever reaches the pane of the workspace the notification
belongs to; the reply text goes to tmux as a literal (`send-keys -l`), never as key names or
shell; an empty reply sends nothing.

### Own tasks (add-own-tasks, 9 nov 2026)

**In:** validating the text and building the agent argument in main. **Out:** storing the text
in the workspace record.

**Never scoped out:** the text is one argv element after `/libretto:libretto-flow `, so it can
never become a `claude` flag or reach a shell; the renderer cannot choose the command.

### Repos in Ajustes (move-repos-to-settings, 9 nov 2026)

**In:** the button and removing the section. **Out:** anything in main.

### Flow documents (add-flow-documents, 9 nov 2026)

**In:** the hook's state for `AskUserQuestion`. **Out:** any other tool.

### Large branches (add-split-large-branch, 9 nov 2026)

**In:** measuring after file-changing tools, the once-per-threshold note to Claude, the warning in
Cambios (`spec-flow-status.md`). **Out:** splitting the branch (Claude does it, with
`chained-pr`), a configurable threshold, counting lines Claude has not written yet.

**Never scoped out:** the hook never blocks a tool, adds at most two git calls (numstat and the
untracked list) per file-changing event, never prints anything when it cannot find its workspace,
and the note never carries file contents.

### Language (add-language, 9 nov 2026)

**In:** storing, resolving, the menu rebuild, `t()` in main. **Out:** anything in the window.

### Create repos (add-create-repo, 9 nov 2026)

**In:** validation, the create request, the clone and the registration. **Out:** the cards and
the dialog (proposal.md).

### MR lists (add-mr-lists, 9 nov 2026)

**In:** the guard. **Out:** everything else.

### MR scores (add-mr-scores, 9 nov 2026)

**In:** `input` and `timeoutMs` on the runner. **Out:** anything else.

### Command palette (add-command-palette, 9 nov 2026)

**In:** the palette, its items, filtering, the keyboard, the menu accelerator. **Out:** recent or
ranked items, custom commands, running shell commands, searching inside files or MR comments, a
tutorial step for the palette. This change removes ⌘K from the workspaces spec's «Out» list.

**Never scoped out:** fully keyboard-operable with a visible highlight; MR titles, task titles and
branch names shown as text; the palette never posts anything, and a task item does exactly what
Tareas' Empezar does (I20/I21).

### Automatic or manual mode (add-auto-mode, 9 nov 2026)

**In:** the choice in the three dialogs, the attacca command, the record field, the row badge,
read-only documents, the push confirmation. **Out:** switching mode on a running workspace, picking
the mode from task size automatically, a setting for the default mode.

**Never scoped out:** the task text stays one argv element (W40); the push needs the person.

### Subagents (add-subagents-view, 10 nov 2026)

**In:** the two hook events, the description from the Agent tool, the list per workspace, the row
count. **Out:** reading a subagent's transcript or output (superseded by add-subagent-detail), stopping a subagent from Atril, subagents of
subagents shown as a tree, history past the next prompt.

**Never scoped out:** the hook payload is read once and only the listed fields leave it (as today).

### Subagent detail (add-subagent-detail, 10 nov 2026)

**In:** the file path in the entry (main only), the description from the meta, the subagent's log
as lines, the terminal modal and its refresh.

**Out:** writing to the subagent or stopping it; seeing the reasoning (`thinking`) inside; subagents of
subagents; logs of subagents from before this change (they have no path: the modal says there is no
log); colours per tool; searching inside the log.

**Never scoped out:** the window never sends a path: it asks by work id and subagent id and main
only reads the path the hook saved; the content is painted as text, never as HTML; the modal
is keyboard-operable (focus on open, Tab inside, Esc closes and returns focus to the row).

### Install from the doctor (add-doctor-install-terminal, 10 nov 2026)

**In:** the button, the handler in main, the status text, re-checking on regaining focus.

**Out:** choosing another terminal; watching the install inside Atril; detecting the end of the install;
installing several at once with one button; updating tools that are already there.

**Never scoped out:** the window only sends the tool's name and main runs only the
command from its list (W21); a failure to open Terminal is said on the item; the button is reached and
pressed by keyboard.

### Grafito palette (adopt-grafito, 10 nov 2026)

**In:** the `palette` field in the interface state, the selector in Apariencia, Grafito's tokens
in light and dark, the sketch.
**Out:** Grafito's typography, spacing, radii and icons; the Salvia, Arcilla and Ciruela variants;
changing the original palette.
**Never scoped out:** text contrast ≥ 4.5:1 in both palettes and both themes; the selector with
keyboard and readable state (`aria-pressed`).

### 24-step tutorial (expand-tour, 10 nov 2026)

**In:** the 24 steps, their texts and shortcuts, the missing `data-tour`s, the welcome.
**Out:** changing how the tutorial works (focus, positions, keyboard); videos or animations; a tutorial
per screen.
**Never scoped out:** English as the key and its Spain-Spanish entry in `i18n-es.ts`; keyboard-operable (W25).

### Quick replies (quick-replies, 10 nov 2026)

**In:** saving the first question's options in the state, the row's buttons, the sending.
**Out:** configurable answers; several questions; buttons in the panel, in «Qué me toca» or in the
notification (it already has its field, N3); focus mode (another change).
**Never scoped out:** the options' text is painted as text; it is sent only on press and to that
work's panel; keyboard; if the work is gone, «No se pudo enviar: ese trabajo ya no está» (N3).

### Focus mode (focus-mode, 10 nov 2026)

**In:** the focus state, the menu and shortcut, hiding the bar and «Qué me toca», the pill, jumping and returning,
suppressing the Mac notice with Atril in front.
**Out:** timed focus (pomodoro), silencing system sounds, focus in Tareas or MR, remembering the focus.
**Never scoped out:** no agent is lost: the pill names all who need you (the first one and
«+N»); with Atril behind, the Mac notice still comes; keyboard for everything.

### All agents (agents-overview, 10 nov 2026)

**In:** the «Todos» mode, the cards, their order, opening one, quick replies on the card.
**Out:** several terminals at once, drag to reorder, batch actions, filters.
**Never scoped out:** states with text (W22); keyboard: the cards are buttons and the arrows move
between them; focus mode (W77) remains single-work.

### Live QA (add-qa-lab, 10 nov 2026)

**In:** detecting the type, the button, the per-session MCP file, the QA panel, the screenshot list.
**Out:** recording video; running the project's own e2e suites; choosing AVD or simulator in Ajustes (the
QA Claude decides); comparing screenshots across versions; installing Xcode or the Android SDK.
**Never scoped out:** nothing launches without a press; Claude's global configuration is not touched; if `node`,
`adb` or `xcrun` is missing for that type, what is missing is said instead of launching; screenshots are painted as a local image.

### Pause an agent (pause-agent, 10 nov 2026)

**In:** pausing and resuming one, the «en pausa» state, the menu, ⌘⇧P, the card.
**Out:** pausing all at once; scheduled pauses; freeing quota (the session stays open).
**Never scoped out:** only on press; only to that work's panel; keyboard; the state is written as text (W22).

### Cost per work (cost-per-work, 10 nov 2026)

**In:** saving the transcript path, summing usage without duplicates with subagents, the price table, showing it.
**Out:** the subscription's real cost; budgets or spend alerts; history (goes with the history); the 5 h quota
per work.
**Never scoped out:** nothing leaves the Mac; transcript content is neither stored nor shown; it is read
at most every 30 s and only the new bytes.

### History (work-history, 10 nov 2026)

**In:** `createdAt` in new records, the line on removal, the «Terminados» section.
**Out:** reopening from history; searching or filtering; the exportable report (another idea); linked MR (Atril does not
store it yet).
**Never scoped out:** atomic write (W80); no content; keyboard in the section.

### First steps (first-run-setup, 10 nov 2026)

**In:** the card, its five steps read from real state, the buttons, «Ya lo tengo» remembered.
**Out:** installing tools from the card without the doctor; creating the token for the person; a modal wizard.
**Never scoped out:** keyboard; texts through `t()`; nothing is done without a press.

### Packaging (package-and-sign, 10 nov 2026)

**In:** the dependency (with `electron-winstaller` without install scripts), the configuration (and its `.cjs` globals in ESLint), the entitlements, the script, the install page.
**Out:** opening it on another Mac as a criterion, notarisation, automatic updates, x64, Windows/Linux, publishing the `.dmg`.
**Never scoped out:** no secret in the repo (the identity arrives through an environment variable); the hook's and
Libretto's resources inside the package.

### Libretto (libretto-view, 10 nov 2026)

**In:** the screen, the repo selector, the two lists, queueing, starting, ⌘K.
**Out:** `converge`, `retro` (next change); editing or deleting ideas (they are files); `libretto init`; reordering the
queue (the queue is FIFO and «Empezar» on any one already reorders).
**Never scoped out:** the commit touches only the new `proposal.md`, never other changes in the repo; nothing is written without a
press; texts through `t()`; keyboard; an empty request is not queued.

### Question card (ask-card, 10 nov 2026)

**In:** the card in Trabajo and in «Todos», the line to Libretto.
**Out:** answering with the number key; multiSelect questions (still without buttons, W76).
**Never scoped out:** keyboard; text contrast over the tint; texts through `t()`; colours as tokens.

### Manage the queue (queue-manage, 10 nov 2026)

**In:** editing, deleting with confirmation, sending to Jira, the ideas' description, the screen's new design.
**Out:** AI proposing ideas (`agent-suggestions`); editing changes in progress; choosing project or type in Jira.
**Never scoped out:** each commit touches only that idea's path; deleting asks for confirmation; the Jira token does not leave
main; if Jira fails nothing is deleted; keyboard; texts through `t()`.

### Quiet header (quiet-header, 11 nov 2026)

**In:** the header in Uno and in Todos, removing cost from the four views.
**Out:** deleting the cost calculation; changing the focus menu or shortcut.
**Never scoped out:** keyboard and accessible name of the icon button; texts through `t()`; colour tokens.

### QA screen (qa-screen, 11 nov 2026)

**In:** the screen and its entry in the bar and ⌘K, the per-criterion report, «Ver cómo», «Probar este», «Reprobar
todo», «Marcar como bug», removing QA from the panel.
**Out:** choosing platform, Apple's MCP, SDK emulator, Safari, improved detection and errors with their fix
(`qa-targets`); video; before/after review.
**Never scoped out:** the report is untrusted text (validated, never HTML); nothing is sent to Jira or the agent without a
press; the Jira token does not leave main; keyboard; texts through `t()`; states with a word, not only colour.

### QA: where it is tested (qa-targets, 11 nov 2026)

Inside: detection by root folder and subfolders 2 levels deep; `.atril/qa.json`; «Elegir a mano»; tabs; engine per platform; device reservation; errors with a fix at QA launch.

Outside: creating emulators on our own (only Terminal is opened with the command, the person launches it); physical devices; downloading Xcode; the rest of Atril's errors (another change); several QAs of the same work at once (still one, W84).

Never outside: validating `.atril/qa.json` (the repo writes it, not Atril); the window never sends a command, only the name of a fix; atomic write of the choices file.

### Clear errors (plain-errors, 11 nov 2026)

**In:** `src/main/usage.ts`, `src/renderer/components/Footer.tsx`, `src/main/doctor.ts`, `src/main/credentials/check.ts` and where Ajustes paints its error (`Connection.tsx`, `Ajustes.tsx`), the types in `src/preload/api.ts`, the IPC `atril:usage:fix`.

**Out:** the errors of «Quitar», the terminal that does not attach and stopped works (findings 7, 8, 10, 11, 31): they go in the next change, with the work's row. New automatic retries (W37 already spaces the quota's). Forge errors (GitHub/GitLab): they already say the cause.

### Shell PATH (login-path, 11 nov 2026)

**In:** `src/main/login-path.ts` (new), its call at startup in `src/main/index.ts`. **Out:** reading other shell variables (W51 limits the commands' environment to PATH, HOME, USER, LANG, SSH_AUTH_SOCK and TMPDIR; here only PATH changes).

### Copy with changes (dirty-copy, 11 nov 2026)

**In:** `openWorktree` (errors of W7 and W8, `worktree` option), IPC `atril:ws:open`, `OwnTaskDialog.tsx`, types. **Out:** the rest of the open and close errors: they go in the error sweep that comes out of the audit and the break-the-app test.

### Open and close without raw errors (ws-errors, 11 nov 2026)

**In:** `openWorktree` and `removeWorkspace` (`src/main/workspaces.ts`), a `forgetWorkspace` function, IPC `atril:ws:terminal` and `atril:ws:forget`, `Problem.tsx` (optional close button), `WorkspaceList.tsx`, `OwnTaskDialog.tsx`, `StartDialog.tsx`, types and i18n.

**Out:** «Volver a abrir» for a stopped work (finding 8, next change); Jira, MR, Libretto and Ajustes (still in the audit); renaming «Quitar».

### Model and effort (model-pick, 11 nov 2026)

**In:** `agent.ts` (`--effort`), `workspaces.ts` (the record's `effort` field), IPC for open and for Empezar (Jira), `OwnTaskDialog.tsx` and `StartDialog.tsx`, a `suggest.ts` in the renderer, `prices.ts` and `cost.ts`. **Out:** retrying with more effort (goes with «Volver a abrir», next change); models of Libretto's subagents (separate change); measuring models with real tasks.

### Reopen (reopen-work, 11 nov 2026)

**In:** `src/main/pty.ts` (W149), `reopenWorkspace` in `src/main/workspaces.ts`, `agentArgv({ resume: true })` in `agent.ts`, IPC `atril:ws:reopen`, the stopped view of `Workspace.tsx`. **Out:** relaunching all stopped ones at once; cut-off subagents (finding 12); restarting a live agent.

### Damaged state files (state-files, 11 nov 2026)

**In:** `src/main/state.ts` (new), `readRecords` and the reading of `repos.json` (`src/main/workspaces.ts`, `src/main/repos.ts`), the poll in `src/main/status.ts`, IPC `atril:state:reveal`, the sidebar (`WorkspaceList`/`Sidebar`), Ajustes → Repos, the new-work dialog. **Out:** `ui.json`, `qa-targets.json` (they already tolerate garbage), repairing the file automatically.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

**In:** `src/main/net-problem.ts`. **Out:** who paints it (inbox, mr, settings).

### Libretto models (libretto-models, 11 nov 2026)

**In:** `scripts/bundle-libretto.mjs`, a `pinModels` function in `scripts/libretto-models.mjs` with its test, and the `resources/libretto/agents/*.md` copy rewritten with that function. **Out:** changing Libretto in its own repo; choosing the model per task at run time; measuring models with real tasks.

### Broken repos (repo-gone, 11 nov 2026)

**In:** `src/main/repos.ts` (repo health, remove, change folder), `src/main/workspaces.ts` (checks on open and close), new IPC, `src/renderer/settings/Repos.tsx`, `Problem.tsx` (`fixLabel`), i18n. **Out:** cloning a lost repo again; detecting that a moved folder is the same one by its remote.

### Terminal that does not attach (term-attach, 11 nov 2026)

**In:** `src/main/pty.ts` (`attach` returns the result), `src/main/index.ts` (`atril:term:attach`), `src/preload/{api,index}.ts`, `src/renderer/components/Terminal.tsx`, i18n. **Out:** opening the session in Terminal.app; repairing node-pty.

### Faster panel (fast-panel, 11 nov 2026)

**In:** src/main/status.ts, src/main/tmux.ts, src/main/activity.ts, src/main/workspaces.ts. **Out:** MR and Jira polls.

### Grafito: needs you (grafito-you, 11 nov 2026)

**In:** a new `--working` token in the four palettes of `src/renderer/styles.css`, used only by the «trabajando» label. **Out:** the Original palette.

### Clash radar (radar, 11 nov 2026)

**In:** `src/main/radar.ts` (new), IPC `atril:radar:get`, `src/main/flow/quiet.ts` (cap at 12), `src/renderer/components/WorkspaceList.tsx`, a `useRadar` in the window, i18n. **Out:** resolving the clash; warning across different repos; merge queue.

### Lessons for every agent (lessons-first, 11 nov 2026)

**In:** `src/main/agent.ts` (`agentArgv({ lessons })`), `src/main/workspaces.ts` (open and reopen), `src/main/jira/start.ts` (`proposeStart`). **Out:** the QA agent; writing lessons; summarising them.

### Where it gets stuck (stuck, 11 nov 2026)

**In:** `src/main/history.ts` (`historyEntry` gains `steps`), a pure function that computes them, the Terminados screen, i18n. **Out:** times of open works; MR times on the forge; charts.

### QA on the MR (qa-to-mr, 11 nov 2026)

**In:** `atril:qa:mrFor(id)` and a function in main that builds the text and publishes it through the forge API Atril already uses (`src/main/forge/threads.ts` or whichever posts general comments), IPC `atril:qa:publish(id)`, the button in `src/renderer/qa/QaScreen.tsx`, i18n. **Out:** uploading screenshots; editing a previous comment; publishing without a press.

### Notifications (main) (notify-core, 12 nov 2026)

**In:** `src/main/status.ts`, `src/main/avisos.ts`'s settings, `src/main/focus.ts`, new `src/main/notify.ts`, new `src/main/mrpoll.ts`, new `src/main/forge/outcome.ts`, `src/main/usage.ts`, `src/main/radar.ts`, `src/main/qa-report.ts`, `src/main/index.ts` wiring and IPC, `src/preload/**`, `resources/claude-hook.mjs`. **Out:** see `proposal.md` (summary on return, Dock badge, reviewer comments, 95 % quota, radar without a window).

### Read-only terminal (terminal-read-only, 14 nov 2026)

**In:** `src/renderer/components/Terminal.tsx`, `src/main/pty.ts` (attach), `resources/claude-hook.mjs` and `resources/summarise.mjs` (the `kind`, permissions, full questions), `src/main/status.ts` (state and answers), the card that replaces `QuickReplies.tsx` in the row, in the agents summary and above the terminal, the composer, IPC and preload, texts.

**Out (named):** the Agent SDK (next change); detecting background shell tasks (subagents only); ⌘D/⌘⇧D (removed); multi-select answered with buttons; «Permitir siempre»; changing Libretto; the QA terminals (stay as today, also read-only) beyond not accepting keyboard.

**Never scoped out:** the card and the composer are keyboard-operable (numbers 1–4 answer with the card focused, ⌘↩ sends the composer); the agent's text is painted as text, never as HTML; a failure to send follows the errors rule; nothing calls Claude on its own.

### Enforced rules (enforce-written-rules, 26 nov 2026)

**In:** `.githooks/pre-push` (new); `.claude/settings.json` and its guard script under `.claude/` (new); `CLAUDE.md` rewritten in English; `src/main/harness.test.ts` (new cases); `.agents/lessons.md` (one entry naming the written rules these hooks replace); the `Governs:` line of `workspaces` gains `.claude/** CLAUDE.md` (edited in the landing commit, since `land.py` does not touch it).

**Out (named):**
- Scanning the diff of every commit in a push: only the tip tree of each pushed ref is scanned. Brought back by an identifier that was added and removed inside one push.
- Other ways to build (`pnpm dist`, `pnpm exec electron-vite build`, `npx …`): the ask names `pnpm build` and `pnpm run build`. Brought back by a session that runs one.
- Preventing `git push --no-verify`: that is the person's own escape hatch.
- A CI copy of the scan (the list must not leave the machine).
- Guard false negatives: `pnpm -C dir build`, `pnpm --filter x build`, `(pnpm build)`, `$(pnpm build)`, `env X=1 pnpm build`, `sh -c "pnpm build"`. Brought back by a session that gets one through; this repo is not a monorepo.
- Guard false denies: `echo "a; pnpm build"` and a multi-line commit message with a line starting `pnpm build`. Costs one rephrased command.
- Evals, changes to Libretto skills, any change to `pre-commit`.

**Never scoped out here:** the list is read, never copied, logged or written anywhere by the hook; a scan error refuses the push; the guard's reason is one line a person can act on.

### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

**In:** `resources/claude-hook.mjs` and a new `resources/keepgoing.mjs` (box count, prose question, block decision); `src/main/status.ts` (`done` state, dedupe); `src/main/index.ts` (V11 expiry skips `done`); `src/preload/api.ts` (`AgentState` gains `done`); renderer pieces keyed by `AgentState` (`StateLabel`, `Icon`, `agents.ts` order, `styles.css`, `AgentCard` for a question without options); `src/renderer/flow/DocModal.tsx` (F51, in `spec-flow-status.md`); V11 amended in `spec-avisos.md`; read and left as they are: `src/main/flow/document.ts` (`done` is not `working`, so saving is allowed) and `AgentsOverview.tsx` (no card or pause button for `done`); `src/preload/i18n-en.ts` («terminado»); tests; `bocetos/` per CLAUDE.md.

**Out:**
- A background shell started before the transcript tail the hook reads (64 KB), or one stopped without a `<task-notification>`: read as not running / still running respectively (Prior decisions).
- Automático's 3-press limit (W206) — unchanged; it now only meets turn ends from W218's fallback.
- A phrase list for «I am done» (decision log).
- Checklists in `tasks.md`/`plan.md`.
- Any Claude call to classify a stop: rules only.
- The hook command line in `src/main/agent.ts`: unchanged.

### QA pictures in the MR (add-pr-qa-pictures, 26 nov 2026)

In:
- `src/main/qa-report.ts`: the optional `view` on a step (W240).
- `src/main/qa.ts`: the QA prompt asks for `view` (W240).
- New `src/main/qa-pictures.ts`: picking, PNG rebuild, OCR, leak check (W241–W245, W252).
- New `src/main/forge/qa-hosting.ts`: GitHub orphan-branch writes, GitLab uploads, description read and write (W246–W248). It lives under `src/main/forge/` but is not in `mr`'s `Governs:` list, so `workspaces` governs it.
- `src/main/qa-publish.ts`: prepare and send, the views ledger, the fallback (W249, W250).
- `src/main/paths.ts`: one exported `userHome()` (the lint rule allows `homedir()` only there).
- `src/main/index.ts`, `src/preload/api.ts`, `src/preload/index.ts`, `src/renderer/mockApi.ts`: the `qa.preparePublish` / `qa.publish(id, token)` channels.
- `src/renderer/qa/QaScreen.tsx` and its CSS: the preview sheet (W251).
- `src/preload/i18n-en.ts`: every new string.
- `src/main/index.ts`: the dev-only `ATRIL_FAKE_QA_FORGE=1` in-memory forge (MR 41 for every work, writes to `$ATRIL_HOME/fake-mr.md`) for the real-app drive; OCR and the checks stay real.
- `bocetos/novedades.html`, `bocetos/fase1-nucleo.html` and a photo (outside git since 26 Nov).

Out (named so nobody adds them):
- Atril opening the PR itself, or editing the PR without the press.
- Any Claude call, including to describe pictures or detect «real data».
- Capturing a base-branch picture on demand (needs a QA run on the base branch).
- Blurring or redacting a blocked picture: it is blocked whole.
- JPEG or other formats: only PNG goes.
- Deleting old pictures from `atril-qa` or GitLab uploads.
- Pictures from more than the last shot of each criterion.

### Repo harness (repo-harness, 26 nov 2026)

**In:**
- `src/main/repoharness.ts` (detector, doc list) and `src/main/repoharness.test.ts`.
- IPC `atril:harness:get` and `atril:harness:doc` in `src/main/index.ts`; `src/preload/{api,index}.ts`; `src/renderer/mockApi.ts`.
- `src/renderer/harness/HarnessCard.tsx` and its test; one mount line and a toggle in `src/renderer/settings/Repos.tsx`.
- Texts through `t()` with Spanish in `src/preload/i18n-es.ts`.
- A dev-only snapshot view for the photo; `bocetos/novedades.html`, `bocetos/fase1-nucleo.html` and the photo (local files).
- The ten items:
  - Context: `memory` (`CLAUDE.md` or `AGENTS.md` at the root), `skills` (`.claude/skills/*/SKILL.md`).
  - Verification: `lint`, `typecheck`, `test` (scripts), `precommit` (hook file), `ci` (workflow files).
  - Guardrails: `hooks` and `permissions` (in `.claude/settings.json`), `prepush` (hook file).

**Out (named):**
- Any write, fix, install or scaffold; any Claude call; any git call made by the detector (the `get` handler reuses `repoHealth`, which the Repos list already runs, to decide missing or not-git).
- `.claude/settings.local.json` and user-level settings.
- Makefile, `pyproject.toml` and other task runners.
- Hook managers whose config is not a hook file (`.pre-commit-config.yaml`, `lefthook.yml`).
- Judging whether a lint script or CLAUDE.md is any good, or a score.
- A repo-wide summary screen, a badge elsewhere, caching, a watcher.
- Repos whose folder is missing or not git (their row already says so).

### CDP isolation (fix-cdp-isolation, 26 nov 2026)

In:
- `src/main/cdp.ts` (new): config, token in URLs, verification of its own target, the guard with retries.
- `src/main/index.ts`: replaces the bare `appendSwitch` line, runs the gate first in `whenReady`, and loads the real window through the token.
- `scripts/cdp-drive.mjs` (new): the one way a session attaches over CDP (`attachVerified`).
- `CLAUDE.md` «Photos» line shows the launch with `ATRIL_CDP_PORT` and `ATRIL_LAUNCH_TOKEN` and the `attachVerified` call, within W235's cap; a lessons entry; the `Governs:` hand edit.

Out, named so it is not added quietly:
- The `ATRIL_SNAPSHOT` photo: taken in-process with `capturePage` of its own window, it cannot attach to another Atril. Unchanged; with `ATRIL_CDP_PORT` also set, the gate applies like to any dev start.
- Launching Electron from the helper, picking a free port, `lsof` checks: the gate makes a wrong port fatal, so choosing one is no longer a safety matter.
- A `window` global, authenticating the DevTools endpoint, anything outside dev builds.

Never scoped out: the gate and the driver check are a trust boundary (what a driver may read); an error line never carries the token.

### Work vs main (#11, #10, #8) (work-vs-main, 26 nov 2026)

**In:** `src/main/workspaces.ts` (base choice, `workBase`, merged marks); `src/main/radar.ts` (base, merged, ids);
`src/main/index.ts` (boxes/boxdiff base, merged notices); `resources/branchsize.mjs` (size base);
`src/preload/api.ts` (`baseRef`, `merged`, `RadarHit.ids`); `src/renderer/agents.ts` (`stateOf`);
`src/renderer/components/WorkspaceList.tsx` (row); `src/renderer/mockApi.ts` if a fixture needs it;
`src/preload/i18n-es.ts` (new texts); tests beside each.

**Out:**
- Showing the base in the «New work» dialog (#11's alternative): the base is now right, so there is nothing to choose.
- Renumbering ids on landing (`scripts/land.py`) and telling the agent about reserved ids: Atril never types into an agent on its own.
- A Mac notice for shared ids (W182 stays files only).
- Asking the forge for a work's PR state: the notice and git already carry it.
- Closed (not merged) PRs: unchanged.
- Re-basing records made before this change: they keep `baseCommit` and no `baseRef`.
- `stageOf`, history, QA prompts: keep `baseCommit`.

### A merged work is finished (finished-means-finished, 27 nov 2026)

**In:** `src/main/status.ts` (`agentState`, the poll's done notice); `src/renderer/components/StateLabel.tsx`
(a `merged` prop), `AgentsOverview.tsx`, `Workspace.tsx`, `WorkspaceList.tsx` (pass it); tests beside each.

**Out:**
- Guessing «finished» from a turn end's words (see the decision log).
- Changing how a merge is detected (W306, W307), or asking the forge on a timer.
- Rewriting stale state files on disk: main reads past them.
- `closed` (not merged) PRs: unchanged.
- A new label text: «Merged» is reused.
- Expiring the work's stored notices on merge (V11, `avisos`).
- The header's reopen panel for a dead merged work.

### Card answer lands (card-answer-lands, 27 nov 2026)

**In:** `src/renderer/styles.css` (`.term-ask`, `.xterm-host`); `src/main/pty.ts` (the row floor); `src/main/tmux.ts`
(read a pane's text); `src/main/status.ts` (`answerLanded`, wrapping `answerAgent`); `src/main/index.ts` (the
`atril:status:answer` handler); `src/renderer/components/AgentCard.tsx` («Sending…»); `src/preload/i18n-es.ts`; `CLAUDE.md` (W339 under «Untested with real data»);
tests beside each.

**Out:**
- Recognising Claude Code's prompt by its text.
- Automático and the numbered Mac reply waiting for the answer to land.
- A column floor.
- The row's card and the «All agents» card layout (they are not above a terminal).
- Resizing an already-squeezed tmux window back up: the next fit after this change sends ≥ 10 rows anyway.

### Ignored files never decide the mode (#2) (ignored-files-not-dirty, 27 nov 2026)

In: `detectMode` in `src/main/repos.ts`; W1 and W2 amended and W400, W401 added (W1 said «none of the three signals»; the ignored-file signal was one of them, so two remain); the now-unused «{path} is not versioned» text and its Spanish entry removed; the W2 test replaced.

Out, named:
- Untracked, not-ignored files as a signal (never read today; not added).
- Copying ignored files (`.env`) into a new worktree: a different feature, not asked.
- W8's refusal on uncommitted changes in an in-place checkout: correct as it is.
- Any heuristic that tells «config» from «media» among ignored files.

### Push guard reads commands, not text (push-guard-heredoc, 27 nov 2026)

**In:** the cleaning of the command text before `UPLOAD` is tested, in `resources/claude-hook.mjs`; W59's text in the spec; new hook cases in `src/main/agent.test.ts`.

**Out:**
- A shell parser or a new dependency.
- Scripts the command runs (already W59's ceiling).
- Telling a command substitution (`$(git push)`) from text inside double quotes or an unquoted heredoc body.
- The wording or language of the question.

### Answered means working (answered-means-working, 27 nov 2026)

**In:** `src/main/status.ts` (the memory of the answered wait, read by `hookState`, `waitOf` and `answerAgent`, written by `answerLanded`); new cases in `src/main/status.test.ts`; the criteria and W75's amendment in `.agents/specs/workspaces/spec.md`; one line (under 250 bytes) in `CLAUDE.md` under «Untested with real data».

**Out:**
- The hook (`resources/claude-hook.mjs`) and the state file format.
- A new hook event, or reading Claude Code's screen to know the command runs.
- Surviving an Atril restart (the memory is not persisted).
- Deny: what an Escape-deny produces in Claude Code is unverified, so it reads as before.
- The renderer: it reads main's state and needs no change unless a proof shows otherwise.

### Add a repo by its path (#1) (add-repo-by-path, 27 nov 2026)

**In:** `addRepoByPath` and the path expansion in `src/main/repos.ts`; the handler `atril:repos:addPath` in `src/main/index.ts`; `repos.addPath` and the `PathProblem` type in `src/preload/{api,index}.ts`; the field, the button and the problem in `src/renderer/settings/Repos.tsx`; `repos.addPath` in `src/renderer/mockApi.ts`; the Spanish entries in `src/preload/i18n-es.ts`; the tests; this change's criteria.
**Out (named):** drag-and-drop; `~name` expansion; changing the picker's own error line (S13); changing «Find the folder…» (relocate); relative paths resolved against some working directory; autocompletion of the path; the `bocetos/` pages and a photo of them; a tour step.

**Never scoped out:** the path crosses the IPC boundary as an untrusted value (a non-string, empty text and a NUL byte are refused in main, before any git or file write); a refusal changes nothing on disk; the field is a native `<input>` with a label and the button a native `<button>`, so both are keyboard-reachable.

### Carry ignored config into worktrees (#9) (carry-ignored-config, 27 nov 2026)

**In:** `Repo.carry`, `setCarry`, `suggestCarry` and the carry-preserving `setOverride` in `src/main/repos.ts`; `carryFiles` and the `carried` record field in `src/main/workspaces.ts`; the handlers `atril:repos:setCarry` and `atril:repos:carrySuggest` in `src/main/index.ts`; types and `repos.setCarry`/`repos.carrySuggest` in `src/preload/{api,index}.ts`; the header lines in `src/renderer/components/Workspace.tsx`; the card panel in `src/renderer/settings/Repos.tsx` (spec-settings.md); `mockApi.ts`; the panel and header styles in `src/renderer/styles.css`; Spanish entries in `src/preload/i18n-es.ts`; the tests; this change's criteria.
**Out (named):** copying folders; carrying into in-place or review works; syncing changes back from a worktree to the checkout, or later edits of the source into open works; templates or per-work lists; a content diff or preview of a carried file; ticking suggestions automatically; re-copying on «Reopen»; the `bocetos/` pages; a tour step.

**Never scoped out:** the list crosses IPC as untrusted input and is validated in main before `repos.json` is written; the copy refuses symlinks, paths escaping the checkout or the worktree and files git would not ignore; no file content is read into JS, logged or shown; tests never touch Pau's repos or `~/.atril/secrets.bin`; the panel's controls are native checkboxes, inputs and buttons with labels.

### Tour skips steps with no target (tour-skips-missing, 8 dic 2026)

In: `src/renderer/tour/Tour.tsx` (an `optional` flag on six steps, the skipping, the count); `src/renderer/tutorial.test.ts`; W23's text and W540–W542 in `workspaces`.

Out, named: folding the skipped steps into a summary card; skipping start-mode or palette; rewriting any step text; making the optional elements appear (no demo data in an empty app); the "3 min" copy in the welcome (it stays one i18n key, and the shorter tour only makes it truer); a "show again when there is something" tour. Never scoped out and honoured: keyboard operation (W25) and the text of every step are untouched.

### Responsive work layout (responsive-work-layout, 8 dic 2026)

**In:** the `.body`, `.body.focus` and `.body.all` track lists, a narrow-window block and the drawer rules, the `.seg6`/`.stp` collapse, the header and terminal-header line rules in `src/renderer/styles.css`; the panel button in `src/renderer/App.tsx` (state, `onBig`, ⌘J) and its icon-less text button, plus the `id` its `aria-controls` names on the aside in `src/renderer/flow/FlowPanel.tsx` (a flow-status file: the delta names it); the zero-box guard in `src/renderer/tour/Tour.tsx`; `minWidth` in `src/main/index.ts`; the button's Spanish entry in `src/preload/i18n-es.ts`; the amended W22, W77 and F29 (delta in `spec-flow-status.md`).

**Out (named):**
- Narrowing or folding the sidebar; drag-resize of columns; persisting the drawer's state.
- Any change to the Libretto panel's contents or tabs; any change to the other screens (MR, Skills, Ajustes, QA) at 900 px.
- A container-query rewrite of the layout; a phone or tablet layout.
- Touching `Steps.tsx`: the collapse is CSS over the markup F29 already renders.

**Never scoped out:** the panel button is a native `button` with `aria-expanded` and `aria-controls`, reachable by keyboard; ⌘J reaches a folded panel (W22); folded steps stay readable to a screen reader; texts go through `useT()`; colours only as tokens.

### A finished work from an older hook (finished-means-done, 8 dic 2026)

**In:** `src/main/status.ts` (the predicate, read by `hookState` and `waitOf`); `resources/keepgoing.d.mts` only if a
type is missing; new cases in `src/main/status.test.ts`; the criteria and the amended ceiling in
`.agents/specs/workspaces/spec.md`.

**Out:**
- The hook (`resources/claude-hook.mjs`) and the state file format; rewriting state files from main.
- A copy of `openBoxes` or `proseQuestion` in TypeScript (`src/main/flow/checklist.ts` counts boxes for the panel and stays as is).
- Files the current hook wrote (with `blocks`): their turn ends are deliberate (W225, W228).
- The renderer: the row, chip, sidebar and card read main's `agentState` and `waitOf`; `notificationBody` and `waitingLine` read the file only for text and for working states and need no rule.
- A notice for the switch: entering `done` notifies as W15 already says.

### A merged work moves to Finished (#20) (merged-moves-to-finished, 8 dic 2026)

In: `src/renderer/components/Sidebar.tsx`, `WorkspaceList.tsx`, `History.tsx`, the one shortcut line in `src/renderer/App.tsx`, their tests, the workspaces spec at landing, `CLAUDE.md` «Last landed».

Out, named:
- No change in main, in `merged` detection (W306/W307) or in the state (W313/W332).
- No auto-removal of a merged work, no auto-unfold of «Terminados».
- The «All agents» cards (`AgentsOverview`), the focus bar and «Up next» keep their own rules (W333, W336); a merged card there is not touched.
- The ⌘K palette keeps listing every work.
- No new texts: every string already exists in `t()` and `i18n-es.ts`.

Never scoped out: «Quitar» stays reachable on a merged row (the issue says so); the row stays a real button reachable by keyboard.

### Idle reminder leaves no activity line (idle-no-activity-line, 8 dic 2026)

**In:** `resources/summarise.mjs` (the Notification branch); `src/main/activity.ts` (`readLines`); new cases in `src/main/activity.test.ts`; `src/main/status.test.ts` W203's proof, which waited for an activity line the idle reminder no longer writes (it now waits for the state file; its English-never-shown assertions are unchanged); the criteria in `.agents/specs/workspaces/spec.md`.

**Out:**
- The state file, W195, W87, the idle notice (W177 `idle`) and Avisos: they read the state, not the feed.
- Rewriting stored activity files.
- The empty-message Notification.
- `activity-i18n.ts` and `status.ts` translations of the old text: they stay for lines shown elsewhere.

### Idle reminder keeps a shell wait (idle-keeps-working, 8 dic 2026)

**In:** `resources/claude-hook.mjs` (the `idle` branch only); `src/main/agent.test.ts` (one new test; a `done` case added to «the idle reminder keeps the question»).

**Out:** a new «quiet for a while» signal for a shell wait; main/renderer (`status.ts` already reads `working` + `waiting` per W290); other Notification kinds (a permission prompt or a prose notification still make a wait); the `STATES` table.

### Free-text answer on question cards (card-free-answer, 8 dic 2026)

**In:** `src/main/tmux.ts` (one word: `CONTROL` exported); `src/main/status.ts` (`isChoice`, the free-text branch of `answerAgent`, a small memory of the line typed for a wait, `answerLanded`'s `final` and its failure path); `src/preload/api.ts` (the `QuickChoice` shape); `src/renderer/components/AgentCard.tsx` (the entry, the field, the key handler); `src/renderer/styles.css` (the field, with tokens only); `src/preload/i18n-es.ts` (the new texts); `src/renderer/mockApi.ts` only if its `status.answer` double needs the shape; new cases in `src/main/status.test.ts`, `src/renderer/components/agentcard.test.tsx` and `src/renderer/overview.test.ts` (a case added to the test W82 already cites); the criteria below in `.agents/specs/workspaces/spec.md` at landing; one line under «Untested with real data» in `CLAUDE.md` (under 250 bytes, with the trim named in the Decision log); a real-app photo in `bocetos/novedades/` and the sections of `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`.

**Out:** free text for a multiSelect question; free text on a permission or a turn end (the composer is for those); Automático and numbered Mac replies picking Other…; a multi-line answer; a «Chat about this» entry; remembering a draft across questions or reloads; reading Claude Code's screen for anything but the retry's «is my text there»; the same stale-index weakness for a plain option's «Try again» (it predates this change); the fake `claude` and fake shell (outside the repo).

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

**In:** `src/main/libretto.ts`, `src/main/workspaces.ts` (`openWorktree`'s `prepare` may answer a refusal), `src/main/status.ts`, `src/main/credentials/check.ts`, `src/main/credentials/forge.ts`, `src/main/credentials/store.ts`, `src/main/credentials/jira.ts`, `src/main/index.ts` (the `openKeychain` IPC), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/Problem.tsx` (the `rejection` helper), `src/renderer/libretto/Libretto.tsx`, `src/renderer/inbox/StartDialog.tsx`, `src/renderer/inbox/OwnTaskDialog.tsx`, `src/renderer/inbox/Inbox.tsx`, `src/renderer/App.tsx`, `src/renderer/components/DoctorChip.tsx`, `src/renderer/components/TopBar.tsx`, `src/renderer/skills/SkillNewDialog.tsx`, `src/renderer/settings/Repos.tsx`, `src/renderer/settings/Ajustes.tsx`, `src/renderer/settings/Connection.tsx`, `src/renderer/settings/Forges.tsx`, `src/renderer/components/Composer.tsx`, `src/renderer/components/AgentCard.tsx`, `src/renderer/mockApi.ts`, and their tests.

**Out:** audit items 1–5 and 8 (other changes); `Skills.tsx`, `SkillDetail.tsx`, `HarnessCard.tsx`, `Refine.tsx`, `Notifications.tsx` (already a `Problem` with the rejection in the detail); the FlowPanel's «Dividir en MRs encadenadas» gone reply (keeps «Volver a intentar»); main's plain refusals that already have no raw words (e.g. «Esa idea no existe»), which keep their current place; telling main's plain sentences apart from raw ones in a rejection; `gitBroken` in Libretto; Mac notification replies (`fromAnswer`, N3), `qa-report` and lenses, which use `replyGone` as a string and stay as they are.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

**In:** `src/renderer/components/WorkspaceList.tsx`, `AgentsOverview.tsx`, `src/renderer/subagents.ts`, `src/renderer/flow/{FlowPanel,Subagents,Branches,SubagentModal}.tsx`, `src/renderer/App.tsx` (the `stopped` prop), `src/renderer/styles.css`, `src/preload/i18n-es.ts`; tests `src/renderer/stopped.test.ts` (new), `closework.test.ts`, `subagents.test.ts`, `activity.test.ts`, `settings/language.test.ts`, `flow/subagents.test.ts`, and the tests that find the close button by its old name or class (`sidebar.test.ts`, `radar.test.ts`, `newwork.test.ts`, `statefiles.test.ts`); `spec-flow-status.md` (F27, F28 amended); `bocetos/novedades.html`, `bocetos/fase1-nucleo.html` and a photo (local only).
**Out (named):** regenerating `.agents/specs/README.md` by hand (the landing's `libretto wiki` does it); rewriting activity verbs into the past tense; a duration for a cut subagent; marking subagents ended in main's records (the window decides from the work's state; a reopened work's old unended entries read as running again, as today); the «⋯» menu; finding #10 (refusal texts and buttons); changing which works close without asking.

### Copy and empty-state polish (copy-polish, 9 dic 2026)

**In:** `src/renderer/components/SessionChip.tsx`, `Workspace.tsx`; `src/renderer/qa/QaScreen.tsx`, `QaHow.tsx`, `QaBug.tsx`; `src/renderer/inbox/Inbox.tsx`; `.agents/specs/flow-status` (F39); `src/renderer/settings/navigation.ts`, `Ajustes.tsx`; `src/renderer/App.tsx` (the context value and the open flag); `src/renderer/avisos/Avisos.tsx`; `src/renderer/libretto/Libretto.tsx`; `src/renderer/styles.css` (one hint class, tokens only); `src/preload/i18n-es.ts`; the tests named in the criteria; the criteria in `workspaces`, `work-inbox` and `avisos` at landing; one «Last landed» entry in `CLAUDE.md`.

**Out:** the other tour findings (6, 22, 24, 26 …); the tutorial text; a plural system in `t()` (one case, one ternary); `ConnectInSettings` (still used by other screens); naming the branch in the Libretto hint; Tareas' counter for a failing Jira; hiding the chip.

### Palette actions and work states (palette-actions, 9 dic 2026)

**In:** `src/renderer/palette/items.ts`, `Palette.tsx`, `palette.test.ts`; `src/renderer/App.tsx` (sources, the reveal nonce, `useAgentStates`); `src/renderer/settings/Ajustes.tsx`, `Forges.tsx`, `Connection.tsx` (the reveal); `src/renderer/styles.css` (the state beside the label, tokens only); `src/preload/i18n-es.ts` (new texts); `.agents/specs`, `CLAUDE.md`.

**Settings spec:** `src/renderer/settings/**` belongs to `settings`; the reveal is a prop on its rows and changes none of its criteria (assumed), noted here and not amended there.

**Out:** palette items for every Settings control (notifications, repos, crash reports); a `>` commands mode; fuzzy ranking; showing the state of MRs or tasks; moving works that need you above screens; a new IPC.

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

**In:** `src/renderer/components/NextUpStrip.tsx`, `src/renderer/App.tsx` (the chip's handler), `src/renderer/styles.css` (`.nextup`, `.nx`), `src/renderer/inbox/Inbox.tsx` (row button, status pill), `src/main/jira/inbox.ts` (the link), `src/main/nextup.ts`, `src/main/jira/board.ts` (notice text), `src/main/jira/start.ts` (`command`), `src/preload/api.ts` (comment of `command`), `src/preload/i18n-es.ts`, `src/renderer/tour/Tour.tsx` (step text); `src/renderer/tour/Tour.tsx`; tests `src/renderer/nextup.test.ts`, `src/main/nextup.test.ts`, `src/main/jira/inbox.test.ts`, `src/renderer/inbox/inbox.test.ts`, `src/main/jira/start.test.ts`, `src/main/agent.test.ts` (its «shown command» line), `src/renderer/a11y.test.ts` (the Tareas tags count), `src/main/jira/board.test.ts` if it holds the notice text; `CLAUDE.md` «Last landed».

**Out:** what N1 lists and its order; ⌘↩; the sidebar's Jira summary (I12, I17); MRs in the strip; the Start dialog's other rows; «Nuevo trabajo»'s «Lanza» line; a new link field in records.

### Spec check button (spec-check-button, 9 dic 2026)

**In:** `src/main/speccheck.ts` (new), `src/main/index.ts` (two IPC handlers), `src/main/doctor.ts` (the `rg` install entry), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/libretto/SpecCheck.tsx` (new), `src/renderer/libretto/Libretto.tsx`, `src/renderer/mockApi.ts`, `src/renderer/styles.css`; tests `src/main/speccheck.test.ts`, `src/main/doctor.test.ts`, `src/renderer/libretto.test.ts`.

**Out:** `--anchors`, `--retired`, `--block`, `--self-test`; dead `Governs:` globs and joined criteria; fixing a finding for the person; any Claude call; installing ripgrep without a press; running it on a schedule or on landing; a spec-drift from PATH; the other screens (a work's panel, Tareas).

### Compact needs-you row (compact-needs-you, 9 dic 2026)

**In:** `src/renderer/components/AgentCard.tsx` (a `compact` mode), `src/renderer/components/WorkspaceList.tsx` (the line inside the row, no card after it), `src/renderer/styles.css` (`.ws-ask`, `.ws-item.asks .ws-card`), `src/preload/i18n-es.ts`, `src/renderer/tour/Tour.tsx` (the step's text); tests `src/renderer/components/agentcard.test.tsx`, `src/renderer/radar.test.ts` (W309: no line, no card) and any test that answered through the row's card; `CLAUDE.md` «Last landed».

**Out:** the «Todos» card (W82), the strip (W76, W337, W340), main's answer path (W75, W339, W640–W651), notifications, «Qué me toca», the balloon of option 8.

### One screen header (one-screen-header, 9 dic 2026)

**In:** `src/renderer/components/ScreenHeader.tsx` (new); `src/renderer/inbox/Inbox.tsx`, `src/renderer/mr/MrScreen.tsx`, `src/renderer/libretto/Libretto.tsx`, `src/renderer/qa/QaScreen.tsx`, `src/renderer/avisos/Avisos.tsx`, `src/renderer/skills/Skills.tsx`, `src/renderer/settings/Ajustes.tsx` (their header markup and container class only); `src/renderer/styles.css` (`.tasks-screen`, `.screen-head`, `.lbw`, `.skills`, `.ajustes`, `.ajustes-head`, `.ajustes .intro`); test `src/renderer/screens.test.ts` (new); any existing test whose query read the old header markup.

**Out:** the Work screen and «Todos» (`.whead`); dialogs and the MR page's own header (M44); what any screen does; texts (no catalog change); the opened MR page's width (M43); Ajustes' columns (S31); a lead cut to one line.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

**In:** `src/renderer/components/WorkspaceList.tsx` (the meta line), `src/renderer/components/SessionChip.tsx`, `src/renderer/tour/Tour.tsx` (session step flag and text, welcome), `src/renderer/components/Shortcuts.tsx` (new), `src/renderer/components/Workspace.tsx` (one line under the composer), `src/renderer/flow/Boxes.tsx` (fold; F38 in `spec-flow-status.md`), `src/renderer/styles.css` (welcome icon and chain, shortcuts line, fold row; tokens only), `src/preload/i18n-es.ts`; tests `src/renderer/sidebar.test.ts`, `src/renderer/settings/settings.test.ts` (W720's case), `src/renderer/doctor.test.ts` (it waited for the chip's text), `src/renderer/tutorial.test.ts`, `src/renderer/flow/boxes.test.ts`, `src/renderer/components/workspace.test.tsx`; `CLAUDE.md` «Last landed».

`src/renderer/inbox/Inbox.tsx` is not changed (W824 proves today's text). At landing, the two outcome lines named in the Decision log.

**Out:** `bocetos/` (main checkout only); the per-screen header (`.whead`, its «repo · agent» line: one-screen-header owns it); row signals («✕ Falla un test», «1 sugerencia»), subagent descriptions, «ahora · file · n subagentes», diff line numbers, the doctor chip; the Setup card («Primeros pasos»); the sidebar's Jira card (I12) and Tareas' «Conecta Jira» (W726).

### Stop approval card (stop-approval-card, 9 dic 2026)

**In:** `src/main/stop.ts` (new), `src/main/nextup.ts`, `src/main/index.ts` (`atril:status:wait`, `pushNext`), `src/preload/api.ts` (`AgentWait.stop`, `NextItem`), `src/renderer/components/AgentCard.tsx`, `src/renderer/components/ApprovalModal.tsx` (new), `src/renderer/components/NextUpStrip.tsx`, `src/renderer/styles.css` (tokens only), `src/preload/i18n-es.ts`; tests `src/main/stop.test.ts` (new), `src/main/nextup.test.ts`, `src/renderer/components/agentcard.test.tsx`, `src/renderer/nextup.test.ts`; `CLAUDE.md` («Last landed», «Untested with real data»).

**Out:** the flow panel and its sections; Mac notifications; the hook; W86's pause; Automático; any other stop of the flow (push, record-work).

### While you were away (while-away, 9 dic 2026)

**In:** `src/main/away.ts` (new), `src/main/index.ts` (IPC and `before-quit`), `src/preload/api.ts`, `src/preload/index.ts`, `src/renderer/mockApi.ts`, `src/renderer/App.tsx` (visit on selection, card state), `src/renderer/components/AwayCard.tsx` (new), `src/renderer/components/Workspace.tsx` (slot for the card), `src/renderer/styles.css` (`.away`), `src/preload/i18n-es.ts`; tests `src/main/away.test.ts`, `src/renderer/away.test.ts`; `CLAUDE.md` «Last landed».

**Out:** the flow panel (another change adds a section there), the sidebar row, notifications, «Todos», a summary of several works at once, any Claude call, a setting for the threshold, cleaning stamps of closed works.

### Context meter (context-meter, 9 dic 2026)

**In:** `src/main/cost.ts` (the reading and its push), `src/main/status.ts` (`compactAgent`), `src/main/index.ts` (IPC and emit), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/context.ts` (new hook and rule), `src/renderer/components/WorkspaceList.tsx`, `src/renderer/styles.css` (`.ws-ctx`, `.ws-compact`), `src/renderer/mockApi.ts`; tests `src/main/context.test.ts`, `src/main/compact.test.ts`, `src/renderer/context.test.ts` (all new); `CLAUDE.md` «Last landed» and «Untested with real data».

**Out:** the work screen's header and the «Todos» cards; Claude Code's own auto-compact; automatic compaction or any automatic message; the cost total (W93) and how it is read; output tokens; subagents' contexts.

### Agent going round (agent-going-round, 9 dic 2026)

**In:** `resources/claude-hook.mjs`, `resources/summarise.mjs` (+ `summarise.d.mts`), `src/main/agent.ts` (`HOOK_EVENTS`), `src/main/pause.test.ts` (W86's case for the new event), `src/main/status.ts` (the line and the notice), `src/main/activity.ts` (the line, the `paused/` watch), `src/main/index.ts` (wiring), `src/main/notify.ts` (`present`), `src/preload/api.ts` (`ActivityKind`, `AvisoKind`), `src/preload/activity-i18n.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/WorkspaceList.tsx`, `src/renderer/components/Workspace.tsx`, a new `src/renderer/components/StuckLine.tsx`, `src/renderer/styles.css`, `src/renderer/mockApi.ts`, `src/renderer/flow/ActivityFeed.tsx` (the icon map must name every `ActivityKind`: `stuck` takes `needs-you`'s icon); tests `src/main/agent.test.ts` (the registered events), `src/main/activity.test.ts`, `src/main/status.test.ts`, `src/main/notify.test.ts`, `src/renderer/stuck.test.ts` (new). `spec-avisos.md`: `src/main/avisos.ts`, `src/renderer/avisos/Avisos.tsx`, tests `src/main/avisos.test.ts`, `src/renderer/avisos/avisos.test.ts`. `CLAUDE.md` «Last landed».

**Out:** stopping or answering the agent automatically; tools other than Bash; a new Ajustes row; the go-on card (W293); the Todos overview; the context-use meter another change adds to the row.

### Copy diagnostics (copy-diagnostics, 13 dic 2026)

**In:** `src/main/diagnostics.ts` (new), `src/main/index.ts` (IPC and clipboard), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/settings/Diagnostico.tsx` (new), `src/renderer/settings/Ajustes.tsx`, `src/renderer/mockApi.ts`; tests `src/main/diagnostics.test.ts`, `src/renderer/settings/diagnostics.test.ts` (new); `CLAUDE.md` «Last landed».

**Out:** an error log and the errors section; gh/glab checks; saving the report to a file; sending it anywhere; anything from the work records beyond the session name.

**Never scoped out:** tokens live only in main; the report has no free text (Reading).

### Start Libretto in a repo (init-libretto, 13 dic 2026)

**In:** `src/main/libretto.ts` (`initLibretto`), `src/main/index.ts` (IPC `atril:libretto:init`), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/libretto/Libretto.tsx`, `src/renderer/mockApi.ts`; tests in `src/main/libretto.test.ts` and `src/renderer/libretto.test.ts`; `CLAUDE.md` «Last landed».

**Out:** `bocetos/` (local-only, Pau's checkout); bundling the `libretto` binary; committing the created files; the workspace panel's and the «Todos» cards' «sin Libretto»; the repo chips' text (W111); any Claude call.

### Reviewer findings (reviewer-findings, 14 dic 2026)

**In:** `resources/libretto/skills/review-work/SKILL.md` (a step in Step 4, the Output, its version).
**Out (named):** a section for old-layout changes with no `proposal.md`; the work-reviewer agent (it still writes nothing); the upstream Libretto repo.

### Lessons in Libretto (lessons-view, 14 dic 2026)

**In:** `src/main/libretto.ts` (`readLessons`, `startRetro`), `src/main/index.ts` (two IPC handlers), `src/preload/api.ts`, `src/preload/index.ts`, `src/renderer/mockApi.ts`, `src/renderer/libretto/Libretto.tsx` (section and button), `src/renderer/styles.css` (`.lbles`), `src/preload/i18n-es.ts`; tests in `src/main/libretto.test.ts` and `src/renderer/libretto.test.ts`; `CLAUDE.md` «Last landed».

**Out:** writing or editing lessons from Atril; marking an entry resolved by hand; summarising lessons with a model; counting lessons on the repo buttons (W111); a lessons view in the work screen or the flow panel; renaming the bundled command; the `reviewer-findings` change.

### QA status and flow (qa-status-flow, 16 dic 2026)

**In:** `src/main/flow/stage.ts` (`changeFolders`, `isQueued`), `src/main/libretto.ts` (asks for queued folders), `src/main/flow/report.ts`, `src/main/status.ts` (early turn, `idle`, compact), `src/main/workspaces.ts` (writes `idle` on start), `resources/claude-hook.mjs` (idle reminder keeps `idle`, blocked-Stop line), `src/preload/api.ts` (`AgentState`), `src/preload/activity-i18n.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/StateLabel.tsx`, `Icon.tsx`, `Workspace.tsx` (header), `AgentsOverview.tsx`, `WorkspaceList.tsx`, a new `src/renderer/components/Compact.tsx` (shared compact hook, button and refusal), `src/renderer/agents.ts` (order), `src/renderer/App.tsx`, `src/renderer/palette/items.ts`, `src/renderer/styles.css`; their tests; `CLAUDE.md` «Last landed».

**Out:** every finding owned by `qa-blockers` (B1, B2, M10, pulido 1–3, 7, 8, 14, 17–19, 21, 24) and by `qa-libretto-repos` (M2, M6–M9, pulido 9–13, 15, 16, 22, 23); a hook-side W220 change; a SessionStart hook; reordering the sidebar; the strip «Qué me toca».

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

**In:** `src/main/workspaces.ts` (`openWorktree`, `removeWorkspace`), `src/main/libretto.ts` (`librettoState`, `librettoStateFor`, `librettoCounts`, `startRetro`, `initLibretto`), `src/main/speccheck.ts`, `src/main/index.ts` (two handlers), `src/preload/api.ts`, `src/renderer/libretto/Libretto.tsx`, `src/renderer/libretto/SpecCheck.tsx`, `src/renderer/qa/QaScreen.tsx`, `src/renderer/styles.css`, `src/renderer/mockApi.ts`, `src/preload/i18n-es.ts`; `src/renderer/mr/MrScreen.tsx` (`spec-mr.md`), `src/renderer/avisos/Avisos.tsx` (`spec-avisos.md`), `src/renderer/inbox/OwnTaskDialog.tsx` (`spec-work-inbox.md`); tests in `src/main/{workspaces,libretto,speccheck}.test.ts`, `src/renderer/{libretto,qa-screen,screens,theme,newwork}.test.ts`, `src/renderer/mr/mrs.test.ts`, `src/renderer/avisos/avisos.test.ts`; `CLAUDE.md` «Last landed».

**Out:** the other builders' findings (B1, B2, M1, M3–M5, M10, pulido 1–8, 14, 17–21, 24); the Jira «Empezar» dialog's repo select (`StartDialog`, a refusal there already names the folder); committing `.agents/` from Atril; naming which work a change in flight comes from; moving a repo's registered path from Libretto (Ajustes does it); the activity line «Te pregunta: ¿Puede usar …?» (shared with the feed).

### Merged works clean up (merged-cleanup, 16 dic 2026)

**In:** `src/main/cleanup.ts` (new: checks and sweep); `src/main/workspaces.ts` (export `defaultRef`); `src/main/repos.ts` (export `BUILD_DIRS`); `src/main/index.ts` (one close path for the IPC and the sweep, the sweep's triggers, `atril:ws:cleanup`); `src/main/run.ts` (the vitest guard); `src/preload/api.ts` (`Kept`, `WorkspaceRecord.kept`, `WorkspacesApi.cleanup`); `src/preload/index.ts`; `src/preload/i18n-es.ts`; `src/renderer/App.tsx` (list again on history change); `src/renderer/components/WorkspaceList.tsx` (the kept problem); `src/renderer/mockApi.ts` (`workspaces.cleanup`); `src/main/test-helpers.ts` (`tmuxSock`); `test/global-setup.ts` (new), `vitest.config.ts`; tests `src/main/cleanup.test.ts` (new), `src/main/tmux.test.ts`, `src/renderer/history.test.ts`; `CLAUDE.md` «Last landed».

**Out:** in-place and review works; merged works whose folder is gone; deleting branches (never); `--force`; squash-merge detection; killing anything but the work's own session; the status poll; old-format orphan test servers already on the machine.

### Final QA blockers (qa-blockers, 16 dic 2026)

**In:** `src/renderer/flow/FlowPanel.tsx`, `AssumedDecisions.tsx`, `ReviewFindings.tsx` (flow-status, `spec-flow-status.md`); `src/main/workspaces.ts` (`openedAt` on reopen), `src/preload/api.ts` (`WorkspaceRecord.openedAt`); `src/renderer/components/Workspace.tsx`, `AgentCard.tsx`, `Shortcuts.tsx`, `WorkspaceList.tsx`, `DoctorChip.tsx`, `Rail.tsx`; `src/renderer/tour/Tour.tsx`; `src/renderer/inbox/branch.ts` (work-inbox, `spec-work-inbox.md`); `src/main/libretto.ts` (`freeName` only); `src/renderer/styles.css`; `src/preload/i18n-es.ts`; tests `src/renderer/flow/assumed.test.ts`, `src/renderer/flow/findings.test.ts`, `src/renderer/flow/subagents.test.ts` (F30), `src/renderer/flow/panel.test.ts` (F29 if its text moves), `src/main/workspaces.test.ts`, `src/renderer/reopen.test.ts`, `src/renderer/components/agentcard.test.tsx`, `src/renderer/tutorial.test.ts`, `src/renderer/footer.test.ts`, `src/renderer/quickreplies.test.ts`, `src/renderer/components/workspace.test.tsx`, `src/renderer/layout.test.ts`, `src/renderer/closework.test.ts`, `src/renderer/doctor.test.ts`, `src/main/libretto.test.ts`, `src/renderer/inbox/owntask.test.ts`; `CLAUDE.md` «Last landed».

**Out:** the other QA changes' findings (M1–M9, pulido 4–6, 9–13, 15, 16, 20, 22, 23); `libretto.ts` outside `freeName` (M6–M8 live there); the sidebar row's and «Qué me toca» chip's ellipses; a Skills screen element for the tour; main's tmux pane numbering; the refusal under a closing row (M9's).

### Proof video (proof-video, 17 dic 2026)

**In:** `scripts/cdp-record.mjs` (new), `scripts/cdp-record.test.ts` (new), `CLAUDE.md` (the «Recording recipe», «Last landed», and condensing other rules to stay under `harness.test.ts`'s 7000 bytes), this spec's `Governs:` line gains `scripts/cdp-record.mjs scripts/cdp-record.test.ts`.

**Out:** a CLI wrapper (each drive is its own Playwright lines); terminal recordings (Libretto's `libretto proof record`); uploading the video (Libretto's `libretto proof host`, or the forge's own upload); audio; recording anything but Atril's own page.

### Tests leave no tmux server behind (test-teardown, 17 dic 2026)

**In:** `test/tmux-leaks.ts` (new: the `globalSetup` and its teardown), `test/tmux-leaks.test.ts` (new), `src/main/test-helpers.ts` (`tmuxSock` registers, `killMine`, `untilWatched`'s `poke`), `test/setup.ts` (the per-file `afterAll`), `vitest.config.ts` (`globalSetup` on `slow`), `src/main/subagents.test.ts`, `test/leak-run/` (new: the inner run's config and fixture), `.agents/lessons.md`. `src/main/subagents.ts` does not change.
`test/setup.ts` is shared by both projects: in `unit` its `afterAll(killMine)` finds an empty list (no test there can call tmux) and does nothing. **Out (named):** deleting the 67,965 stale socket files and killing the 26-hour server (not this run's: reported); `atril-rec-*` sockets (`scripts/cdp-record.mjs` owns their stop); cancelling pending async work inside a timed-out test; the `unit` project.

### Faster slow tests (faster-slow-tests, 18 dic 2026)

**In:** `src/main/status.test.ts` and `src/main/agent.test.ts` (split), the new test files beside them, `test/status-harness.ts`, `test/hook-harness.ts`, `test/split-titles.json`, `vitest.config.ts` (`SLOW` entries, maybe `maxWorkers`), `src/main/rules.test.ts` (W1330, W1332, W1333), `src/main/flow/watch.test.ts` «file change updates the stage» and `untilWatched`'s `every` (W1324), `.agents/lessons.md`, and every lesson `Check:` and spec `Proof:` line (`workspaces`, `avisos`) that names a moved test's file (same title, new file); if 6 workers win, W1321 and `test/no-spawn.test.ts`.
**Out (named):** `workspaces.test.ts` (39–60 s, the largest file now); six workers until `flow/document.test.ts` «an edit inside a stage still notifies» (seen red at six) waits for its watcher; the other `watchFlow` tests that write right after the start (`flow/watch.test.ts` second to sixth); any change to code under `src/` other than tests; removing or merging tests (`prune-tests`); the `unit` project.

### Libretto CLI bundled with Atril (bundle-libretto-cli, 17 dic 2026)

**In:** `scripts/build-libretto-bin.mjs` (new) and `scripts/build-libretto-bin.test.ts` (new); `scripts/bundle-libretto.mjs` (keep `bin/`);
`package.json` (`dist`); `.gitignore`; `src/main/login-path.ts` (`useBundledLibretto`); `src/main/index.ts` (startup);
`src/main/doctor.ts`; `src/main/libretto.ts` (comment); tests
`src/main/login-path.test.ts`, `src/main/tmux.test.ts`, `src/main/doctor.test.ts`, `src/main/packaging.test.ts`;
`.agents/specs/workspaces/spec.md` Governs (the new script, `scripts/bundle-libretto.mjs`, `package.json`, `.gitignore`);
`CLAUDE.md` «Last landed» and the untested line for `pnpm dist`.

**Out:** running `pnpm dist`; signing or notarising the binary beyond what electron-builder does to the app; pinning the
CLI to a Libretto tag; `libretto update` inside the app bundle (read-only); a universal build while the app is arm64 only;
Windows/Linux.

### Session guard (session-guard, 17 dic 2026)

**In:** `scripts/bundle-libretto.mjs` (write `hooks/hooks.json`, export the hooks object); `resources/libretto/**`
(the sync and the new `hooks/hooks.json`); `resources/claude-hook.mjs` and `resources/summarise.mjs` (the block
line); `src/preload/activity-i18n.ts` and `src/preload/i18n-es.ts` (the two English lines); `test/setup.ts`; tests `src/main/libretto-bundle.test.ts`, `src/main/activity.test.ts`,
`src/main/agent.test.ts`; `CLAUDE.md` untested line.

**Out:** changing `libretto guard` itself; a new activity kind or icon; a card or notification for a block; the
guard for OpenCode or Codex sessions; blocking anything in Atril's own hook (the plugin's guard blocks); upstreaming
the two kept payload differences; a real `claude` run; showing a QA agent's block; deduplicating a guard the person
installed in their own settings.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

In: `scripts/bundle-libretto.mjs`, a new `scripts/libretto-own.mjs` with its test, `resources/libretto/**` regenerated, `src/main/libretto-bundle.test.ts`, `resources/summarise.mjs` (`guardLine`), `src/renderer/flow/findings.ts` and `ReviewFindings.tsx` (spec-flow-status.md), the Spanish entries.

The landing adds `scripts/libretto-own.mjs` and `scripts/libretto-own.test.ts` to workspaces' `Governs:`, beside `scripts/bundle-libretto.mjs`. The old tests «the synced skills match libretto» and «the bundle keeps atril's own two payload files» are replaced by W1404's and W1405's in box 1; W1103's test gains the fourth finding in box 1, as the paragraph changes there.

Out: a resync run automatically (by `pnpm dist`, a timer or a hook); changing Libretto itself; Atril reading `## Evidence` or writing it into MRs (the «Demo» upload, W1130, stays); `lock-atril-worktrees`, its own change.

### Atril's worktrees locked (lock-atril-worktrees, 22 dic 2026) (lock-atril-worktrees, 21 dic 2026)

In: the add, close, forget and undo paths in `src/main/workspaces.ts`; one start-up pass.

Out:
- worktrees Atril did not make — they are never locked or unlocked by it;
- in-place and review works: both run in the main checkout, which cannot be locked and Libretto never removes;
- any UI for the lock;
- changing Libretto's `worktree-cleanup`: it already refuses locked folders.

### Rows readable at a glance (scan-rows, 22 dic 2026)

**In:** `WorkspaceList.tsx`, `Sidebar.tsx`, the compact line of `AgentCard.tsx`, their rules in `styles.css`, `since` on `AgentWait`, the Spanish texts, `.agents/user-map.md`.
Also, found while building: `pnpm mutate` skips the Spanish catalog (first half of the queued `mutate-skips-data`) and vitest ignores `bocetos/`, whose nested worktrees ran their own tests in our gate; Testing Library waits 5 s instead of 1, since a busy Mac made whole-App tests fail with nothing wrong.
**Out (named):** sorting rows by urgency (W224 fixes the order on purpose); the cards of «All agents»; the criterion-ids line (W311); the strip «Up next»; a density setting; a limit of works at once.

### Up next on every screen, calmer controls (calmer-window, 22 dic 2026)

**In:** `TopBar.tsx`, `App.tsx`, `NextUpStrip.tsx`, `Shortcuts.tsx`, `qa/QaScreen.tsx`, `skills/Skills.tsx` (the token count), `styles.css`, Spanish texts, the tour's and the user map's words for the strip.
**Out (named):** N1's order; ⌘↩ on other screens; new palettes or tokens; the Settings and MR layouts; a badge on the rail.

### Split a task (split-po-task, 22 dic 2026)

**In:** `src/preload/split.ts`. **Out (named):** everything else of the split, which is work-inbox's.

### Answers in a short window (short-window-card, 23 dic 2026)

**In:** two rules in `src/renderer/styles.css` W337's sentence about the terminal's floor and W822's about when the line of shortcuts shows.
**Out (named):** windows 800 px high or more; the «Todos» cards; a card that needs more than 32vh, which still scrolls; the «Libretto» tab (W522).

### Tidy cards and repo rows (tidy-all-and-repos, 23 dic 2026)

**In:** `src/renderer/components/AgentsOverview.tsx` (the name's `title`), `src/renderer/settings/Repos.tsx` (the order and class of one button), `src/renderer/styles.css`.
**Out (named):** the order of the cards (W224); asking before removing a repo; the repo's path, which is cut on the left so its folder shows; «＋ Añadir repo…» and «＋ Crear repo…».

### First steps in minutes (quick-first-run, 23 dic 2026)

**In:** `src/main/doctor.ts`, `src/preload/api.ts` (`ToolReport`), `src/preload/i18n-es.ts`, `src/renderer/App.tsx` (when the doctor runs again), `src/renderer/components/Setup.tsx`, `src/renderer/styles.css`, `README.md` (Requirements), `CLAUDE.md` (Autonomy, the untested list, and «Next», with the order the person agreed on 2026-12-23), `.agents/user-map.md`.
**Out (named):** publishing or notarizing a `.dmg`; choosing the repo's folder without going to Ajustes; a signed-out warning outside «Primeros pasos» (the footer already says it, W20); Codex.

### Finished work to review (to-review, 24 dic 2026)

**In:** `src/main/flow/review.ts` (new), one line in `src/main/index.ts`, `src/main/flow/report.ts` (carries the new call, so `index.ts` keeps its ceiling), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/main/ui.ts` (`reviewed`), `src/renderer/components/ReviewCard.tsx` (new), `src/renderer/components/Workspace.tsx`, `src/renderer/App.tsx`, `src/renderer/styles.css`, `src/renderer/mockApi.ts`, the user map.
**Out:** the sidebar's label, notices and «Qué me toca»; opening or merging the MR from the card; running the proofs again; a work in review mode (someone else's MR); works without Libretto.

### Sidebar by project (project-sidebar, 24 dic 2026)

**In:** `Sidebar.tsx`, `WorkspaceList.tsx`, a new `projects.ts` (order and groups), `OwnTaskDialog.tsx` (project chosen), an
`OpenProject.tsx` dialog, `Workspace.tsx` header, `PanelButton.tsx`, `App.tsx`, `styles.css`, `ui.ts`, `api.ts`,
`src/main/workspaces.ts` and `src/main/jira/start.ts` (`title`), texts, tour, user map.
**Out:** the chat (`agent-chat`); GitHub, GitLab, a URL and talking without a task (`open-anywhere`); dragging to reorder, badge
colours, project groups, an icon rail; resizing the sidebar; the look of «Todos», «Qué me toca» and «Terminados»; bots in the sidebar (`add-bots`); the project of a Jira task (`jira-projects`); renaming a task.

### The conversation in a chat (agent-chat, 24 dic 2026)

In: the text conversation of a Claude Code work, alive or stopped, and the switch between chat and terminal.

Out: images, video, web pages and attachments (`chat-media`); the QA card (`qa-list`); going back to a message (`undo-to-here`); talking to a project with no task (`open-anywhere`); letter-by-letter text; the inside of subagents (they have their panel); searching; Codex.

### The new look (new-look, 24 dic 2026)

In: frame, headers, message box, steps, buttons and the place of the projects, in the four themes.
Out: new themes, the effort bar, the spend strip, the QA list, the skills room and any new data: each has its own change.

### A livelier conversation (chat-alive, 25 dic 2026)

In: the messages of the chat (W1467) that arrive as news while it is on screen, and the «working» line under them.
Out: sound; the lines of a change; tests turning green; the terminal; the typing pace of the model (the transcript brings whole messages).

### The code of a work (see-code, 25 dic 2026)

In: the tab, its files, changes or whole file, large, the line's «+», the names in the chat that open it, ⌘E.
Out: editing; choosing the editor; comparing two commits; colouring by language; F39's code of one part.

### Pictures and videos in the chat (chat-media, 25 dic 2026)

In: the captures under a message, the large view, video with its own controls.
Out: a live browser; before and after side by side; attaching images to a message; SVG, which is a document and not a picture; files from the web.

### Tests that wait for signals (steady-tests, 25 dic 2026)

**In:** `test/wait.ts` and its test (new); every test file with a fixed wait or a tight clock limit; `src/main/rules.test.ts`; `src/main/test-helpers.ts` (`untilWatched`).
**Out:** the app's own code; the waits of branches not merged yet; the tests' random names (they only keep files and sockets apart); the 4 s ceilings of `markdown.test.ts` and the 5 s one of `run.test.ts`, thousands of times over the work they guard.

### Every QA run in one list (qa-list, 25 dic 2026)

In: the card in the conversation, the list, its filters.
Out: videos of a run (none is recorded today); history of past runs; retesting several works at once; tests in code.

### What the tokens went on (see-spend, 25 dic 2026)

**In:** `Footer.tsx`, a new `src/renderer/Spend.tsx`, `src/main/cost.ts`, `src/main/history.ts`, `src/main/prices.ts`, a new `src/main/spend.ts`, `CostApi`, styles, texts, the tutorial's quota step if its text names the bars.
**Out:** Claude used outside Atril; a budget or a stop at a figure; alerts; a chart per day; the money anywhere but the card (W94 and W96 stand); Codex.

### Who works for the agent (see-subagents, 25 dic 2026)

In: reading each subagent's transcript in main; the card; the tab; removing the modal.

Out (named): stopping subagents; subagents of subagents shown as a tree; subagents of earlier turns; the pictures a
subagent took; the tokens of a subagent in money (the spending card counts them already); marking which message each came from.

### Model and effort in the bar (effort-bar, 25 dic 2026)

In: the line under the box, the card, starting the agent again with the new flags, «Permanent» and its limit, the default of
new works. Out: «this message»; the levels each account or older model lacks (Claude Code falls to the one below); any figure
of what a level costs; review sessions («Permanent» needs a checklist); changing the effort of subagents.

### Go back to a message (undo-to-here, 25 dic 2026)

In: the checkpoint in the hook, its list, the preview, going back and undoing it, in works with a worktree of their own.

Out: undoing commits, databases, installed packages or anything git ignores; going back in the conversation itself (Claude
Code's memory of it stays); works in the person's own folder; checkpoints of messages from before this change; choosing
files one by one (the code panel shows them).

### Open a project from anywhere (open-anywhere, 25 dic 2026)

In: the four ways, the folder where it goes, the chip, the errors with their way out.
Out: searching a forge beyond its 100 latest repos (the URL is for those); cancelling a clone; submodules, LFS and partial
clones; other forges' lists (their URL works); the talk without a task (`project-talk`).

### The question on the message box (question-box, 25 dic 2026)

In: the card in «Uno» (`Workspace.tsx`, `AgentCard.tsx`, `Composer.tsx`, `styles.css`), the hook keeping `preview`
(`resources/claude-hook.mjs`, `status.ts`), and the look of the same card in «Todos».

Out: answering a multiSelect question by pressing (main has no keys for it); asking agents to send previews; the questions
answered earlier in the call.

### The left bar, hidden (fold-sidebar, 25 dic 2026)

In: the sidebar on every screen, its button, its shortcut, its memory.
Out: changing its width by dragging; hiding the rail of screens; a shortcut that hides the right panel (⌘J goes to it).

### Ten themes (themes, 25 dic 2026)

In: ten sets of colour tokens, the cards, the token of the main button, what the light and dark commands do with a one-sided theme.

Out:
- Pictures, textures, fonts or sounds.
- Themes made by the person, and a different theme by day and by night.
- The document editor and Jira's colours, the same in all.
- A command per theme in the command palette: the cards show what a name cannot.

### A conversation to see (chat-seen, 26 dic 2026)

In: the chat's messages (W1467–W1490), light and dark, in the twelve themes, at 720 px and up.

Out: notes on the code (next landing); the subagent's panel (W1527); the message box; a card for a file only read; the lines of a change inside the conversation; how a past turn ended (only a turn seen ending says so, W1490).

### Pointing at the code (code-asks, 26 dic 2026)

In: the panel's Code (W1496), its three widths and the twelve themes; mouse and keyboard.

Out: a removed line (the agent's file no longer has it); the MR's code, which has its own (M75–M77); a request on a whole file; keeping them after Atril closes; showing in the chat which lines a message was about other than by its text.

### Files in the conversation (chat-files, 26 dic 2026)

In: the message box of a work's conversation; files, folders, and PNG, JPEG, GIF and WebP pictures.

Out: `@` to name a file, a task or another work; links that become cards; files in the answer to a question (its road is one line of 2,000 characters); the bots' conversations; keeping drafts across restarts.

### Naming with an at sign (chat-at, 26 dic 2026)

In: the message box of a work, for a message.

Out: Jira tasks, bots, folders, lines of a file (the code has its own requests, W1601); the box while it answers a question; the bots' conversations.

### Copy, quote, write again (chat-again, 26 dic 2026)

In: the messages of a work's conversation.

Out: copying a stretch of tools, a run of tests or the whole conversation; keeping messages; searching; sending to Jira or an MR; the bots' conversations.

## Constraints

- Electron (current stable) + TypeScript in strict mode, pnpm, Node 24 (installed:
  v24.21.0). The renderer runs with `contextIsolation` on and no Node integration; it talks
  to the main process through a typed preload bridge only.
- Terminals: `xterm.js` in the renderer, `node-pty` in the main process attached to
  `tmux attach -t <session>`. `node-pty` is native and must be rebuilt for Electron.
- tmux ≥ 3 (installed: 3.7b). Git worktrees. CLIs used as installed and configured by the
  person: `git`, `tmux`, `claude`, `jira`. Every external command is spawned with an
  argument array, never a shell string.
- macOS on Apple Silicon only.
- Network: `https://api.anthropic.com/api/oauth/usage`, plus the services whose tokens the
  person saved in Ajustes (`.agents/specs/settings/spec.md`). Agents keep using the `jira` CLI.
- Libretto's file layout as `~/gitrepos/libretto-automata/docs/FLOW.md` defines it; the
  checklist rule is the one `find-work` uses.
- Tests with vitest; side-effecting commands behind a small runner interface so tests run
  against a temporary git repo and a fake tmux, never the person's real sessions.
- Visual: the boceto's minimal style — colour only for state (needs-you / working /
  failed), a text label beside every colour.

### Agent activity (add-agent-activity, 9 nov 2026)

- The hook runs as `ELECTRON_RUN_AS_NODE=1 "<Atril's execPath>" "<resources>/claude-hook.mjs"
  <event>` from the hooks.json Atril writes; it keeps writing the agent state exactly as
  today (W14–W16, W26) plus the activity line.
- Activity lives in `$ATRIL_HOME/activity/<session>.jsonl` (`{at, kind, text}` per line);
  main watches it like the state files.
- `Stop` reads the last assistant text from the payload's `transcript_path` (JSONL), only the
  last entry, only its text.

### Next up (add-next-up, 9 nov 2026)

- Electron `Notification` with `hasReply: true` and the `reply` event (macOS).
- `tmux send-keys -t <pane id> -l <text>` then `send-keys -t <pane id> Enter`, through the runner.
- The list is computed in main from the agent states (waiting time from the state file's `at`)
  and the inbox groups; ⌘↩ is a menu accelerator, handled before xterm.

### Own tasks (add-own-tasks, 9 nov 2026)

- tmux `respawn-pane` already receives argv as separate arguments (W39); the text rides that.

### Flow documents (add-flow-documents, 9 nov 2026)

- Same hook, same state file (W14–W16, W26, A1–A8).

### Large branches (add-split-large-branch, 9 nov 2026)

- The hook already runs on PostToolUse (W14–W16, A1–A8); it finds its workspace in
  `$ATRIL_HOME/workspaces.json` by its tmux session name.
- Claude Code reads `hookSpecificOutput.additionalContext` from a PostToolUse hook's stdout and
  gives it to Claude on its next request (verified 9 nov, code.claude.com/docs/en/hooks).

### Language (add-language, 9 nov 2026)

- Same `ui.json` and `atril:ui:*` IPC as the theme (W35).

### Create repos (add-create-repo, 9 nov 2026)

- The tokens come from the secret store in main only; registration is `registerRepo` (W1–W4).

### MR lists (add-mr-lists, 9 nov 2026)

- Same guard module as W52.

### MR scores (add-mr-scores, 9 nov 2026)

- Still an argument array, never a shell.

### Command palette (add-command-palette, 9 nov 2026)

- Uses data the app already holds: workspaces, the app-wide MR listing (M9), the Jira inbox, the
  notices; no new request when it opens.
- ⌘K is a menu accelerator (like N2's ⌘↩); every text through `t()` (S16).

### Automatic or manual mode (add-auto-mode, 9 nov 2026)

- The mode only changes the slash command; W29/W31/W33/W34 apply unchanged.
- The hook stays the only thing Claude Code runs from Atril; it reads a marker, never the record.

### Subagents (add-subagents-view, 10 nov 2026)

- The hook stays one script; the new events install alongside the existing ones in `agent.ts`' `HOOK_EVENTS`.
- Descriptions are text from Claude: shown as text, cut at 120 characters.

### Subagent detail (add-subagent-detail, 10 nov 2026)

- The format of the transcript and the meta is internal to Claude Code, undocumented: every field is
  checked by type and what does not fit is skipped, without breaking.
- No new dependencies; the modal reuses `useModalKeys` and the `modal`/`dlg` classes.
- Texts through `t()`, the key being the English text, with their Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- The hook still reads the payload once and takes from it only the listed fields.

### Install from the doctor (add-doctor-install-terminal, 10 nov 2026)

- No new dependencies; `osascript` ships with macOS.
- The command goes inside an AppleScript string: quotes and backslashes escaped.
- Texts through `t()`, the key being the English text, with their Spanish in `src/preload/i18n-es.ts`.

### Grafito palette (adopt-grafito, 10 nov 2026)

- Tokens overridden under `[data-palette='grafito']` and `[data-palette='grafito'][data-theme='dark']`,
  with the same names; `--ed-*` and `--jira*` are not touched.
- The state lives where `theme` lives (`src/main/ui.ts`, `UiState`), with its validation.

### 24-step tutorial (expand-tour, 10 nov 2026)

Every claim in a text must be true in the code: shortcut, button name, behaviour.
Texts through `t()`.

### QA: where it is tested (qa-targets, 11 nov 2026)

- The platforms are exactly `chrome | safari | android | ios`. W83 still classifies a folder; this calls it for each folder.
- Texts through `t()`, the key being the English text, with their Spanish entry in `i18n-es.ts`; colours only tokens.
- `QaResult` of `retest`/`stop` does not change; that of `launch` adds `problem`.
- Tests with a temporary `ATRIL_HOME` and `Runner` doubles; never a real emulator in the tests.

### Clear errors (plain-errors, 11 nov 2026)

- The OAuth token still does not leave main (W18): the sentence and the detail are fixed texts or a status number.
- The network's `err.message` never reaches the window (it may carry the request); only codes from a list (`ENOTFOUND`…) and the exception's name, in the detail.
- Texts through `t()` with their English entry; colours through tokens.

### Shell PATH (login-path, 11 nov 2026)

- No shell text leaves main or is logged; only the PATH value is kept.
- Startup waits no more than 3 s for the shell.

### Copy with changes (dirty-copy, 11 nov 2026)

- Nothing changes in the person's copy when it is rejected (W8 still holds).
- Texts through `t()` with English; the notice uses `Problem`.

### Opening and closing without raw errors (ws-errors, 11 nov 2026)

- The window never sends a path or a command: only ids that main looks up in its registries.
- The path main passes to Terminal goes inside escaped single quotes.
- Nothing changes on disk when a close is rejected (W9 and W10 still hold).

### Model and effort (model-pick, 11 nov 2026)

- Only values from a list reach the command line (W41: no text as a flag).
- Nothing calls Claude to make suggestions.

### Reopening (reopen-work, 11 nov 2026)

- The window sends the id and, at most, `more: true`; main decides the command.
- Never two sessions for one work: if the session exists, it is not relaunched.

### Damaged state files (state-files, 11 nov 2026)

- A state file that could not be read is never written over.
- The window asks to «show» by name (`workspaces` or `repos`), never a path.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- Neither status numbers nor exception names in the sentence.

### Libretto models (libretto-models, 11 nov 2026)

- The content of the agents is not touched except the `model:` line of the frontmatter.
- The copied Libretto version does not change (it is not re-packaged from another reference).

### Broken repos (repo-gone, 11 nov 2026)

- The window sends ids and, for «Buscar la carpeta…», nothing: main opens the native dialog.
- Nothing deletes or moves the person's folders.
- Every write of `repos.json` goes through the strict reader (W148).

### Terminal that does not attach (term-attach, 11 nov 2026)

- A failure leaves the client map as it was: nothing half-attached.

### Faster panel (fast-panel, 11 nov 2026)

- Nothing is shown more than 1 s stale relative to today.

### Grafito: needs you (grafito-you, 11 nov 2026)

- W72 still holds: the grey is neutral; text contrast ≥ 4.5:1.

### Clash radar (radar, 11 nov 2026)

- At rest, the radar launches no processes (it uses `quietly`).
- The window receives branches and repo-relative paths, nothing else.

### Lessons for every agent (lessons-first, 11 nov 2026)

- The sentence is fixed and comes from main (W41: nothing from the person as a flag).
- A symbolic link does not count (the agent is not asked to read something outside the repo).

### Where it gets stuck (stuck, 11 nov 2026)

- Computed only once, on close; no cost while the work is open.
- A work with no Libretto change has no segments: its row does not change.

### QA on the MR (qa-to-mr, 11 nov 2026)

- The token never leaves main; the window sends only the work's id.
- Comment texts go through `t()` in the app's language.
- Errors follow W150 (one sentence per cause, a button, folded detail).

### Notifications (main) (notify-core, 12 nov 2026)

- No detector runs `claude` or calls Anthropic beyond `usage.ts`'s existing poll.
- Every detector's first observation after Atril starts only sets its baseline (as V2 and the status first pass do).
- Notification texts are built with main's `t()` at the moment of showing (W48).

### Read-only terminal (terminal-read-only, 14 nov 2026)

- No change in `resources/libretto/**`.
- Texts through `t()`/`useT()`, the key being the English text, with their Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- Today's states without `kind` still hold (read as today, by prefix).
- After `notify-core`: this change is built on its branch, because both touch the hook and `status.ts`.

### Correction ladder (harness-ladder, 20 nov 2026)

- `pnpm lint` has to come out clean at the end of every box.
- Each rule carries a `message` saying what to use instead.

### Enforced rules (enforce-written-rules, 26 nov 2026)

- POSIX `sh`, git as the only dependency of the pre-push hook; no dependency added to the repo.
- The list lives at `$HOME/.config/atril/work-identifiers.txt`. Tests point `HOME` at a temp folder and never read the real list.
- `pnpm run prepare` already sets `core.hooksPath` to `.githooks` (W213); the new hook must be executable in git.
- The existing `pre-commit` and its test stay as they are.
- The guard is a `.sh` file with its JavaScript inline (`node -e`), so `eslint .` has nothing new to lint; `node` is already a requirement of the repo.

### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

- No Claude calls from Atril; the hook decides from its payload, the transcript tail it already reads, and files in the repo.
- The hook command stays `ELECTRON_RUN_AS_NODE=1 <execPath> claude-hook.mjs <Event>`; it must never throw at Claude (existing outer `try`).
- Claude Code's Stop hook contract: stdout `{"decision":"block","reason":"…"}` with exit 0 makes Claude continue with `reason` as its instruction; the payload carries `stop_hook_active: true` when the stop follows a continuation caused by a stop hook, and `cwd`.
- The state file is rewritten whole on every event (atomic rename); any field that must survive (`turn`, `blocks`) is carried from `prev` by the hook.
- Text for Claude (the block reason) is English and never shown; `// i18n-ignore` is not needed in `resources/*.mjs` (not scanned), but «terminado» goes through `t()`.

### QA pictures in the MR (add-pr-qa-pictures, 26 nov 2026)

- Tokens stay in main; every forge request uses `forgeApi` with `redirect: 'error'` and a timeout, as `create.ts` does.
- Errors follow W150: what happened, what it stops, one fixing button; codes only in «Ver detalle».
- Every string through `t()` with its English entry; colours only as tokens.
- Lint: no `homedir()` outside `paths.ts`; renderer and main talk only through preload; `window.atril` only in `mockApi()`.
- Tests use a temporary `ATRIL_HOME`, a fake `fetch` and a fake runner; OCR is injected so tests never run `osascript`.
- macOS only (Atril is a Mac app); `osascript` and Vision ship with macOS.
- The description section is in the app's language, like W170's comment.

### Repo harness (repo-harness, 26 nov 2026)

- The detector is deterministic file reading only: no `child_process`, no network. The only process is `repoHealth`'s `git rev-parse` in the `get` handler, the one the Repos list already runs; the only network is the browser open for a doc.
- Repo files are untrusted: lstat every segment, never read through a link that leaves the repo, cap each file read at 1 MB, never throw on bad JSON.
- The window sends a repo id or an item id, never a path or a URL.
- Texts via `t()` (S16, S19 scan them); colours only as tokens; a tick or a gap is never conveyed by colour alone.
- Tests use a temp folder repo and the temp `ATRIL_HOME`; never a real repo of the person.
- The lint rule keeps renderer and main apart: they talk through preload.

### CDP isolation (fix-cdp-isolation, 26 nov 2026)

- Electron cannot report that Chromium failed to bind `remote-debugging-port`: it only logs. Detection has to be by asking the port.
- `src/main` and `src/renderer` cannot import each other (W210); `src/main` takes no `homedir()` (W212). Dev-only stderr lines are English and need no UI text.
- Tests run with no Electron: logic is plain functions over injected `fetch`, `sleep`, `err` and `exit`, or over a real `node:http` server on port 0.
- Module-level code that runs before `whenReady` (secret store, crash hooks) still runs; they do no network or agent work before their gates.
- `pnpm build` is never run (W233).

### Work vs main (#11, #10, #8) (work-vs-main, 26 nov 2026)

- Every git call through the `Runner`; the fetch with a 15 s timeout so a dead network cannot hang «New work».
- W167/F46: a quiet work spawns nothing: the merge-base is computed inside the work's `quietly` cache (its watcher sees `refs/` of the common dir, so a fetch invalidates it).
- W46: the hook's count equals the panel's total for the same tree, so both use the same base.
- `src/main/flow/**` belongs to flow-status and does not change: the base is resolved before calling it.
- Texts through `t()` with the English key; Spanish in `src/preload/i18n-es.ts`.
- Reading `.agents/changes/*/*.md` of a worktree: `lstat`, no links followed, files over 1 MB skipped.

### A merged work is finished (finished-means-finished, 27 nov 2026)

- W313 already holds in the window; main must agree with it, so the two never disagree on one work.
- No new process per poll: `merged` is on the record `listWorkspaces` already reads.
- Texts through `t()`; no new key.

### Card answer lands (card-answer-lands, 27 nov 2026)

- tmux's window follows the attached read-only client's size; nothing else resizes it from Atril.
- `answerAgent` stays as it is: W75's proofs, Automático and N3 rely on its immediate answer.
- No new process per poll; the extra `capture-pane` calls happen only during a card answer (at most 9).
- Texts through `t()` with Spanish entries; colours untouched.
- An IPC handler never throws (W149).

### Ignored files never decide the mode (#2) (ignored-files-not-dirty, 27 nov 2026)

- Same `Runner` seam and `git ls-files` call stay: W3 still needs the ignored folders for its size count.
- Texts through `t()`; a removed text leaves no orphan in `src/preload/i18n-es.ts` (checked by `rg` for the key in `src`).
- No new dependency.

### Push guard reads commands, not text (push-guard-heredoc, 27 nov 2026)

- The hook runs as `ELECTRON_RUN_AS_NODE=1 claude-hook.mjs`: plain Node, no dependency.
- The hook's other outputs, its state file and the ASK text stay byte for byte.
- Failing towards asking: anything the cleaning cannot read (an unbalanced quote, a heredoc opener with no delimiter line) stays in the text.

### Answered means working (answered-means-working, 27 nov 2026)

- The notification rules (W15, W27, W221) are unchanged: they run on the states main reads, so a new wait after `working` is an entry into needs-you and W221 may still suppress an identical one.
- Pause (W86) still outranks everything in `hookState`; W199 and W332 keep their precedence.
- `CLAUDE.md` stays within W235's 7000 bytes (6627 today).
- Failing towards asking: when the file has no numeric `at`, nothing is hidden.

### Add a repo by its path (#1) (add-repo-by-path, 27 nov 2026)

- Main reads the home only through `userHome()` (`paths.ts`); `pnpm lint` forbids `homedir()` elsewhere (W210/W212).
- The window and main talk through preload only; the window sends the typed text and nothing else (W158's rule: it never decides what is a folder).
- Texts go through `t()`/`useT()`, the key is the English text, its Spanish entry lives in `src/preload/i18n-es.ts` (S16/S19 scan for it).
- Errors follow the rule in CLAUDE.md: what happened, what Atril can't do because of it, one button that fixes it, the code only under «Show detail» (`Problem`).
- No new dependency, no Claude call; tests use a temp `ATRIL_HOME` and a temp `HOME`, never the person's repos.
- `repos.json` is written only through `registerRepo` (atomic, W148 refuses to overwrite a damaged file).

### Carry ignored config into worktrees (#9) (carry-ignored-config, 27 nov 2026)

- `repos.json` is written only through `writeRepos` (atomic, refuses over a damaged file, W148); `setOverride` today rebuilds the record with only `id`, `path`, `override` and would drop `carry`.
- Git runs through the injected `Runner`; English messages; paths go to git after `--` or as `-C` arguments only.
- The copy uses `fs.copyFile` with `COPYFILE_EXCL`, so the bytes never enter the JS heap and nothing is overwritten.
- Main stays language-free for the reasons: codes (`missing`, `not-a-file`, `outside`, `not-ignored`, `exists`, `failed`); the window writes the sentences through `t()` with Spanish entries in `i18n-es.ts`.
- Errors in the card follow CLAUDE.md: what happened, what Atril can't do because of it, detail folded (`Problem`).
- Tests: real git in temp dirs, a temp `ATRIL_HOME`, their own tmux socket.

### Tour skips steps with no target (tour-skips-missing, 8 dic 2026)

- Texts go through `t()`/`useT()`; no new string is needed (the count reuses «Step {n} of {total}»).
- Only the Work screen is mounted from launch (`hidden` when another screen is active); Tasks, MR, Libretto, QA, Notices and Settings mount when visited (`App.tsx`), so their elements cannot be checked up front.
- `startAt` (dev snapshots) indexes the full `stepsOf()` list and keeps doing so.
- The real-app proof uses a temp `ATRIL_HOME`, never `~/.atril`, an unlikely CDP port and `attachVerified` (CLAUDE.md).

### Responsive work layout (responsive-work-layout, 8 dic 2026)

- No new dependency; CSS and the existing React state only.
- Texts through `t()`, Spanish in `src/preload/i18n-es.ts` (scans S16/S19); colours as tokens.
- jsdom has no layout, so the criteria below prove the rules and the wiring; what they produce is watched in the real-app drive (the ceiling W337 already names).
- The window's `minWidth` is read from `src/main/index.ts` as text: `createWindow` needs Electron and no test starts it.

### A finished work from an older hook (finished-means-done, 8 dic 2026)

- Precedence in `hookState` stays: pause (W86) first, then W460 answered and W199 subagent, then this rule; W332 (merged) still outranks all in `agentState`.
- Failing towards asking: a missing record or a `path` that no longer exists keeps `needs-you`.
- No notice at launch: the status poll's first pass records states without notifying (W15); four works flipping to done at launch announce nothing.
- `keepgoing.mjs` stays plain ESM the hook runs with `node`; main imports it as the tests already do.

### A merged work moves to Finished (#20) (merged-moves-to-finished, 8 dic 2026)

- Texts through `t()`; colours as tokens (no new ones needed). Tests in jsdom with `mockApi`; criterion ids W560+.
- `Governs:` of workspaces already covers `src/renderer/**` (minus `settings`, `inbox`, `flow`, `mr`, `avisos`, `skills`, `crash`); `Sidebar`, `WorkspaceList`, `History` and `App.tsx` are inside it.

### Idle reminder leaves no activity line (idle-no-activity-line, 8 dic 2026)

- `summarise` already returns `null` for events that leave no line; the hook appends nothing then.
- `readLines` skips a damaged line silently; a skipped idle line is skipped the same way, newest-first order kept.
- Tests use a temp `ATRIL_HOME`; the real `~/.atril` is never read.

### Idle reminder keeps a shell wait (idle-keeps-working, 8 dic 2026)

- The «Not waiting» lines of «the idle reminder keeps the question» (from `{state:'working', at: 1}` the reminder writes `needs-you` + `idle: true`) are now W601 and stay as they are, not weakened.
- The paused mark (W87) stays untouched by the reminder, as today.
- A hook never disturbs Claude: the branch stays inside the existing `try`; a failed write is swallowed as before.
- «Left exactly as it was» is a `toEqual` of the whole parsed state file before and after the reminder, so `at` cannot change because nothing is written. The `activity/` file is out of the claim: the hook builds no activity line for a Notification (it appears only in the `needs-you` text and idle detection).

### Free-text answer on question cards (card-free-answer, 8 dic 2026)

- **Measured on a real selector only in part** (Pau, PR #31, two questions, 2026-12-08): the number `options.length + 1` does open the free-text field; typed text always needs Enter to confirm, on every question, or the selector never moves on; on the last question text + Enter lands on the review screen and a second Enter submits. That is the sequence W640 sends (digit, line, Enter, and one more Enter after the last question). What no run has seen is Atril's own delivery of it into a real selector, and the retry's pane read (W650); both stay under «Untested with real data» in `CLAUDE.md`. No automatic Claude call: no quota spent.
- W339's «pane changed after the keys» counts the typed text itself, so a selector that ignored Enter would still read as landed. The existing ponytail ceiling in `answerLanded` already says so; the retry's pane read (W650, W651) is the only other place Atril reads Claude Code's screen, and only for a line it typed itself.
- The retry's «is it there» is a whitespace-free substring match over the whole pane, so a line wrapped by the pane still matches and Atril cannot tell which field holds it: any visible occurrence of the line it typed counts. A retry with an edited text (the field keeps the old text on an error, and the person may change it) is a new line, so it follows W640 and may type after whatever the field already holds; the terminal shows it. Named ceiling; reported in phase 7.
- `onKey` on `.ask` takes digits 1–5 for the buttons; typing in the field must never reach it (a digit typed into the answer would press an option).
- The text moves through `sendText`, whose literal send does not drop control bytes, so main drops them (`CONTROL`) and collapses line breaks before it; the window's value is never trusted (`isChoice`, W75). The same hole exists for a Mac reply (`replyToAgent`, N3) and is not touched here.
- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens; an error is `Problem` (what happened, what it stops, one fixing button).
- `CLAUDE.md` is 6950 bytes and W235 caps it at 7000: the line under «Untested» and landing's own «Last landed» entry fit only if the builder trims prose first (Decision log).
- `answerAgent` stays one function: no wait inside it (W339 lives in `answerLanded`).

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- Texts through `t()`/`useT()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- The detail never holds a token: rejections and stderr come from git or IPC, never from a request carrying the token (S3).
- `fromAnswer` compares `r.error === replyGone()`: the gone answer keeps that exact `error` and only adds `fix`.
- `openWorktree` already undoes the folder and the branch when `prepare` refuses (W102): that stays; only the shape of what it answers changes.
- Electron serialises an IPC rejection as an `Error` whose `message` starts «Error invoking remote method '<channel>': »; jsdom tests have no Electron, so they reject with that text by hand.

- (2026-12-09, work-reviewer) The doctor's problem had no «what it stops»: it now says «No sé qué herramientas te faltan.»; a reopen refusal says W143's consequence, not the reply's.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

- Texts through `t()` with the English text as key and the Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: the state and the subagent entries the window already has decide.
- The close button keeps W136's confirmation, W135's refusals and W187's «Cerrar su trabajo» path (`askClose`).
- Keyboard: the close button stays a real `<button>` reachable by Tab after its row.

### Copy and empty-state polish (copy-polish, 9 dic 2026)

- Texts through `t()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- The tests run in Spanish (the mock's default); a text must be asserted in Spanish.
- No new IPC, no main-process change.
- `CLAUDE.md` is 6976 bytes under W235's 7000 cap: landing drops the oldest «Last landed» entry to fit.

### Palette actions and work states (palette-actions, 9 dic 2026)

- Texts through `t()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens; no state colour is invented: `StateLabel` is reused.
- Hidden search text never shows; a query still needs every word (W55); at most 50 shown.
- The theme, palette and language items call exactly the functions Settings' controls call (`useUi`).
- Settings' cards load their own status; revealing must not call anything new.
- `CLAUDE.md` stays under W235's 7000 bytes.

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- jsdom has no layout: «one line» is proved by the rules in `styles.css` and seen in the real window.
- The link by branch is a guess about how a person names a branch; it never links across keys whose prefix is a different number (`PF-1` never links `PF-10`).
- W333: a merged work is never an `agent` item; it can still link its task (I9), which then reads «Ir al trabajo ▸».

### Spec check button (spec-check-button, 9 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- No Claude call and no write: the only process main spawns for this is `bash` on the bundled script (and `osascript` through the existing `installTool`, on a press).
- A repo-relative path from the window is never trusted: main checks it (W955).
- Tests use their own temp `ATRIL_HOME`; the real script runs only against temp git repos built in the test.
- jsdom has no layout: the look is seen in the real window.

### Compact needs-you row (compact-needs-you, 9 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens (`--you`, `--you-text`).
- jsdom has no layout: «one line» and the border are proved by the rules in `styles.css` and seen in the real window.
- W309: a merged work shows no line, as it showed no card. W205: Automático answers before a card would show; nothing changes there.

### One screen header (one-screen-header, 9 dic 2026)

- Texts through `t()`/`useT()`; this change adds no text. Colours only as tokens; widths and paddings are plain lengths, as today.
- jsdom has no layout: the shared width and left edge are proved by the rules in `styles.css` (read as text, as `layout.test.ts` does) and seen in the real window's photos.
- S31's test reads `\n.ajustes {` for `flex-direction: column` and the `@media (min-width: 1100px)` `.ajustes` rule for the grid: both rules stay.
- `connections.test.ts` and `crash.test.tsx` select `main.ajustes` and `.ajustes-col`: Ajustes stays a `main.ajustes` with its two `.ajustes-col`.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- jsdom has no layout: «one line» and «visible without scrolling» are proved by the DOM and CSS rules, and seen in the real window.
- Every key the shortcuts line names must be an accelerator of `menuTemplate`'s «Trabajo» menu: the test checks it, so the line cannot promise a key that does not exist.

### Stop approval card (stop-approval-card, 9 dic 2026)

- Texts through `t()`/`useT()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: the stop rides on `atril:status:wait` and `atril:nextup:*`; answers on `atril:status:answer`.
- The detection reads only the hook's stored question and the change folder; it never reads the pane.

### While you were away (while-away, 9 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Zero quota: main reads files and runs `git` only.
- W337: the terminal keeps its 180 px minimum; the card scrolls inside itself.
- W91: review sessions have no flow workspace.

### Context meter (context-meter, 9 dic 2026)

- No Claude call and no message to an agent without the person's click (CLAUDE.md «Quota»).
- Texts through `t()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens (`--sub`, `--you-text`).
- A transcript can be hundreds of MiB: never read whole for this.
- Tests use their own tmux socket and a temp `ATRIL_HOME`.

### Agent going round (agent-going-round, 9 dic 2026)

- A1: the hook never writes a raw payload; the command reaches disk only as a hash and its first 60 characters.
- Texts through `t()`, Spanish in `src/preload/i18n-es.ts`; the colour is the `--you-text` token.
- No automatic Claude call and no key sent to the agent by this feature.
- Tests on their own tmux socket and a temp `ATRIL_HOME`.

### Copy diagnostics (copy-diagnostics, 13 dic 2026)

- No Claude call; no network.
- Never read `~/.atril/secrets.bin`: connections come from `status().saved`.
- Texts in the window through `t()`; colours as tokens; every control native and labelled.
- Tests use a temp `ATRIL_HOME` and a fake runner.

### Start Libretto in a repo (init-libretto, 13 dic 2026)

- No Claude call (CLAUDE.md «Quota»); the CLI runs only on the person's click.
- Texts through `t()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Tests run `libretto init` only in a temp git repo under a temp `ATRIL_HOME`, never in a real one; the failure cases use a fake `libretto` on a test-only PATH.

### Reviewer findings (reviewer-findings, 14 dic 2026)

- The reviewer subagent still writes nothing: the section is review-work's write, as its lessons entry is.

### Lessons in Libretto (lessons-view, 14 dic 2026)

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Errors are a `Problem` (W653's shape: what happened, what it stops, one fix, the detail folded).
- Zero quota: reading the ledger is a file read; the only Claude call is the work «Retro» starts.
- W175: a lessons file behind a link is not read.

### QA status and flow (qa-status-flow, 16 dic 2026)

- No Claude call; tests use a temp `ATRIL_HOME`, their own tmux socket and fake agents.
- Texts through `t()`/`useT()` with the Spanish in `src/preload/i18n-es.ts`; colours only as tokens; an activity line is stored in Spanish and localised when shown (S27).
- `pnpm build` is never run.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- Texts through `t()`/`useT()`, English keys, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Errors are `Problem`s (what, what it stops, one fix, detail folded); main answers language-free fixes.
- Zero quota: no test or drive starts a real `claude`; Retro is pressed only with the fake `claude` verified.
- W31: Atril never writes into the person's checkout; nothing here commits.

### Merged works clean up (merged-cleanup, 16 dic 2026)

- Never `git worktree remove --force`, never `git branch -d/-D`; only `kill-session -t =atril-<id>` on Atril's socket.
- Texts through `t()` with Spanish in `src/preload/i18n-es.ts`; colours only as tokens; the reason is a `Problem`.
- Tests use real temp git repos, a temp `ATRIL_HOME` and their own tmux socket, never the default one.

### Final QA blockers (qa-blockers, 16 dic 2026)

- Texts through `t()` with the English key and the Spanish in `src/preload/i18n-es.ts`; colours only as tokens defined in `:root`, `[data-theme='dark']` and both Grafito blocks.
- No `pnpm build`; no Claude call; the drive uses a fake `claude` checked with `$SHELL -ilc 'command -v claude'` before launch.

### Proof video (proof-video, 17 dic 2026)

- Never Pau's `~/.atril`, default tmux server or real repos; never the real `claude` (W-rules on fakes in `CLAUDE.md`).
- `attachVerified` is the only way to the page (W328, W329); never raw `connectOverCDP`, never `screencapture`.
- ffmpeg is `$FFMPEG`, else `/opt/homebrew/bin/ffmpeg`.

### Libretto CLI bundled with Atril (bundle-libretto-cli, 17 dic 2026)

- No push, no PR. Tests use their own tmux socket and a temp `ATRIL_HOME`; never the default tmux server.
- Texts through `t()` with Spanish in `src/preload/i18n-es.ts` if any are added.

### Session guard (session-guard, 17 dic 2026)

- Never write the person's `~/.claude`, `~/.claude.json`, real `~/.atril` or default tmux server; tests use a temp
  `ATRIL_HOME` and their own socket.
- The hook must never disturb Claude (W-hook rule in `claude-hook.mjs`): any failure in the new check leaves the
  usual line.
- Texts through the localiser with a Spanish source in the hook (S27).
- No network in tests.

### Corrections as checks (corrections-as-checks, 17 dic 2026)

- No new dependency: scans use `node:fs`, the `typescript` already installed and the `eslint` API.
- Tests use a temp `ATRIL_HOME`, their own tmux socket and temp git repos; never Pau's `~/.atril`, default tmux server or real repos.
- No Claude call; no work identifier in any file (example names shop-web, acme).
- `CLAUDE.md` stays ≤ 7000 bytes (`harness.test.ts`).

### Flaky tests (flaky-tests, 17 dic 2026)

- No retries, no larger timeouts, no `testTimeout` change.
- Tests keep their own tmux socket and temp `ATRIL_HOME`; no Claude call.

### Mutation testing (mutation-testing, 17 dic 2026)

- Stryker never runs from `pnpm test`, a hook or CI.
- Reports, incremental file and sandbox live in `.mutation/`, ignored by git.
- The sandbox runs the same tests: own tmux socket, temp `ATRIL_HOME`, no Claude call.

### Fast gates (fast-gates, 17 dic 2026)

- No new dependency. Every test still runs in `pnpm test` and `pnpm check`.
- Tests keep their own tmux socket and temp `ATRIL_HOME`; no Claude call.

### Tests leave no tmux server behind (test-teardown, 17 dic 2026)

- No new dependency. Only `tmux -L <name>` with a name from this run's registry; never `tmux kill-server` without `-L`, never the default server (`rules.test.ts` already refuses an unprefixed test-side tmux call).
- The registry lives under the OS temp dir and is removed by the teardown.

### Faster slow tests (faster-slow-tests, 18 dic 2026)

- No test dropped: the multiset of `(describe, title)` pairs across the split files equals the one before (titles are what lessons and specs cite).
- Each split file still runs in `slow` (listed in `SLOW`), owns its tmux socket and temp `ATRIL_HOME` per test.
- The video and numbers are measured back to back, same machine, load written beside them.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

- Plain Node `.mjs`, no new dependency; the bundle script stays the one way the payload changes (W151's precedent: the copy is regenerated).
- Never a work identifier in the repo (`.githooks/pre-push`); the tracker patch must not name upstream's key.
- Tests that read `~/gitrepos/libretto-automata` skip when it is absent, as W1404 does; such a test spawns `git`, so it goes in `SLOW`.

### Atril's worktrees locked (lock-atril-worktrees, 22 dic 2026) (lock-atril-worktrees, 21 dic 2026)

- git ≥ 2.35 for `worktree add --lock --reason` (Atril's doctor already requires a working git; this Mac has 2.49).
- `git worktree remove` on a locked folder needs `-f -f`, which Atril never passes; `git worktree prune` skips locked entries. Both are why every removal path unlocks first.
- Atril runs git with its default English messages; «already locked» and «not locked» are git's wording.

### Rows readable at a glance (scan-rows, 22 dic 2026)

- The row is one `<button>`; the close action stays outside it, in the same `.ws-card` (W702).
- Colours only as tokens; texts through `t()`.
- jsdom has no layout: rules are read from `styles.css`, and the fit is measured in the real window.

### Up next on every screen, calmer controls (calmer-window, 22 dic 2026)

- The bar drags the window: every control in it needs `-webkit-app-region: no-drag`.
- «Up next» never wraps (W762); at 900 px it shares the bar with the tools and session chips.

### Split a task (split-po-task, 22 dic 2026)

- Pure: no DOM, no Node, no `t()`; the window puts the words.

### Answers in a short window (short-window-card, 23 dic 2026)

- CSS only: the card is told apart by the `.ask` that `.term-ask` holds, so an empty strip changes nothing.

### Tidy cards and repo rows (tidy-all-and-repos, 23 dic 2026)

- Colours only from the tokens; the quiet link keeps the contrast of `--sub`, already used for text.

### First steps in minutes (quick-first-run, 23 dic 2026)

- The window sends a name, never a command (W70). `claude auth status` answers the person's email and organization: main reads only `loggedIn` and nothing else leaves `doctor()`.
- The app is arm64 only (W98), so a new Homebrew is at `/opt/homebrew`.

### Finished work to review (to-review, 24 dic 2026)

- No Claude call but the person's «Enviar». Reading is git and files.
- `src/main/index.ts` holds at most 1106 lines.
- The terminal keeps W337's 180 px.

### Sidebar by project (project-sidebar, 24 dic 2026)

- Every state keeps its words for a screen reader and in the title (W22).
- Closing keeps its confirmation, its refusals and the kept-folder problems (W133–W136, W1158, W1208) under the row.
- `src/main/index.ts` stays at 1106 lines or fewer. Texts through `t()`, colours as tokens.

### The conversation in a chat (agent-chat, 24 dic 2026)

- Transcript lines are an internal, undocumented format: every field is checked by type and what is not known is skipped (as W69).
- The transcript is untrusted text: never HTML, links open only `http` and `https`, in the person's browser, on a press.
- The window never gets a path to read: it asks by work id. No Claude call. Main never holds a whole transcript.
- `src/main/index.ts` stays at or under 1106 lines.

### The new look (new-look, 24 dic 2026)

Colours only as the existing tokens. The terminals stay mounted while another screen shows. No criterion about what a control does changes, only where it sits.

### A livelier conversation (chat-alive, 25 dic 2026)

- Effects only in `styles.css`, on opacity, filter and transform; no library, no timers per word.
- Colours only as tokens. The text keeps its place in the layout from the first frame: nothing moves under the reader.

### The code of a work (see-code, 25 dic 2026)

- Read only. Main reads git and one file; the window sends a work's id and a path, both checked in main.
- 1 MB per file, as F23. No Claude call.

### Pictures and videos in the chat (chat-media, 25 dic 2026)

- A conversation's page stays light: a message carries references, never the picture.
- The transcript and the names in it are untrusted. The window's policy lets in `data:` only.
- 25 MB per file of the work, 16 MB per line of the transcript (the longest seen on a real Mac, 2026-12-24, among 6,784 with a picture: 6.2 MB). No Claude call.

### Tests that wait for signals (steady-tests, 25 dic 2026)

- No test is removed, and none checks less than it did.
- No new dependency.

### Every QA run in one list (qa-list, 25 dic 2026)

- Reading reports calls no Claude. Fixing and testing again do, only on a press.
- report.json is a model's text: main already validates it (W114) and nothing else is read.
- Captures come from W113's answer, 12 per work: they are asked for only for a work with a test unfolded.

### What the tokens went on (see-spend, 25 dic 2026)

- No Claude call. No conversation text leaves `cost.ts`, only counts.
- `src/main/index.ts` stays at or under 1106 lines. Colours only as tokens; texts through `t()`.
- Nothing is told by colour alone; the card works with the keyboard.

### Who works for the agent (see-subagents, 25 dic 2026)

- A transcript is read only from the path the hook stored (W68); the window asks by work and subagent id. Its format is
  internal: each field is checked by type.
- What a subagent wrote is text from a model: it is drawn with the conversation's own `Markdown`, never as HTML.
- Colours are tokens; movement stops with «reduce motion»; `src/main/index.ts` does not grow past its line budget.

### Model and effort in the bar (effort-bar, 25 dic 2026)

The hook runs without Atril and reads only files. Quota readings come every few minutes and may be missing. `index.ts` is at
its ceiling of lines.

### Go back to a message (undo-to-here, 25 dic 2026)

- The hook must never disturb Claude: no output beyond Claude Code's own shape, any failure is silence, and a bounded time.
- Nothing of the repo's own runs: no git hook fires for a checkpoint.
- What the prompt said is not written anywhere (as in the rest of the hook).
- Main never trusts what the window sends: a work by its id, a checkpoint by a number it listed itself.

### Open a project from anywhere (open-anywhere, 25 dic 2026)

- No credential in a command, its environment or a remote (W51). An `https://` address with a user, password or not, is refused: it may be a token.
- What the window sends is checked in main: the URL's shape, the folder's origin (chosen in the picker, or the one main proposed).
- Nothing there already is overwritten.

### The question on the message box (question-box, 25 dic 2026)

- Colours only as tokens; texts through `t()`. A preview is an agent's text: shown as text, never as HTML.
- W339, W340, W648–W651 (an answer lands, or says it did not) stay as they are.
- The terminal keeps its floor (W337, W1435).

### The left bar, hidden (fold-sidebar, 25 dic 2026)

- The sidebar is unmounted, as focus mode does (W77): nothing in it can be reached with Tab while hidden.
- `src/main/index.ts` does not grow.

### Ten themes (themes, 25 dic 2026)

- Colours live only in token blocks (W1305). A theme only overrides tokens that exist.
- Every pair of W72's contrast proof reaches 4.5:1 in every theme.
- `Palette` is stored in `ui.json`: a value an older Atril does not know falls back to Original there, as today.

### A conversation to see (chat-seen, 26 dic 2026)

- One flat list of rows under `.ch-in` stays (W1513, W1523): a run or the subagents that change place move, they do not start again.
- Every animation stays inside the block that «reduce motion» turns off (W1487).
- No new colour token.
- What the person reads stays in place when the cards above it come, change or go with the branch: the browser's own scroll anchoring, seen in the real app.

### Pointing at the code (code-asks, 26 dic 2026)

- The words and the code reach the agent through `status.compose` (W204), which pastes and strips control characters; no new door in main.
- One press sends once: what is on its way cannot be sent again.
- No new colour token.

### Files in the conversation (chat-files, 26 dic 2026)

- What is sent goes through `status.compose`, unchanged.
- The window never writes files: main saves the pictures, and trusts neither the name, the size nor the type it is told.
- `src/main/index.ts` is at its limit of lines.

### Naming with an at sign (chat-at, 26 dic 2026)

- The window asks main for the names; main runs git in the work's folder, reads no file and trusts no name.
- `src/main/index.ts` is at its limit of lines: the handler is registered with the conversation's.

### Copy, quote, write again (chat-again, 26 dic 2026)

- Nothing is sent by these buttons.
- The conversation is long: no message is drawn again because another's button was pressed.

## Prior decisions

- **Built from scratch** — Pau, 9 nov: «mw gustaia hacerlo de 0».
- **Electron + TypeScript** — Pau, 9 nov: «sisi con electron y typescript».
- **Agent sessions live in tmux and outlive the app** — Pau, 9 nov (decision log).
- **Claude usage via the Keychain OAuth token, like the statusline** — Pau, 9 nov
  (decision log). Read per request from `Claude Code-credentials`, sent only to
  `api.anthropic.com`, cached 60 s in memory, never written anywhere.
- **AI through the Claude Code CLI on the subscription, never an API key** — agreed 9 nov.
- **Libretto ships inside Atril** — Pau, 9 nov (decision log). Loaded as a plugin, its flow
  command is `/libretto:libretto-flow` (observed in Claude's autocomplete, box 4); the bundle
  pins libretto-automata `171db90`, plus Atril's `model: sonnet` line on its five reviewers (W151). A pinned copy of
  libretto-automata's payload (MIT, with its vendored MIT items) lives in `resources/libretto/`
  as a Claude Code plugin; every Claude agent is launched with `--plugin-dir` pointing at it,
  for that session only. Nobody installs Libretto, and the person's `~/.claude` is untouched.
- **Claude Code is the only agent** — Pau, 9 nov: «no pongas codex». It is also the only one
  that runs the flow (`libretto --help` v0.44.2: «codex cannot run the flow»).
- **Worktree unless the repo cannot take one** — Pau, 9 nov: «worktree si pero en alguno
  proyecto es imposibole … tiene que saber cuando puee o no». Signals are review-project's
  (decision log, assumed).
- **Open, visual design and a first-launch tutorial pointing at each element** — Pau,
  9 nov (decision log).
- **tmux draws the panes** — Pau, 9 nov (decision log): one terminal per workspace attached
  to its session; ⌘D asks tmux to split. The boceto's separate cards are not built; panes
  look like tmux's.
- **Assumed defaults**, each with what changes if wrong, are in the decision log: worktree
  path, single person, needs-you detection, Jira→repo mapping.
- **Shortcut, with its ceiling:** usage polled every 60 s and Jira every 5 min. Adequate for
  one person; if the endpoint rate-limits or the numbers feel stale, move to the
  statusline's stdin feed or a longer cache.
- **Shortcut, with its ceiling:** the "heavy dependencies" signal is a size threshold of
  2 GB across `node_modules` and `vendor` (assumed). Wrong for a repo whose install is slow
  but small; the per-repo override covers it until a better signal is known.

### Alternatives that lost (from the approach, 9 nov 2026)

| Considered | Why it lost |
|---|---|
| Panes as separate cards via tmux control mode (`-CC`) | Pau chose tmux drawing them: control mode means a protocol parser and per-pane resize and focus — the most code for a visual difference |
| One tmux session per pane | the layout moves into Atril and tmux no longer knows the panes belong to one piece of work; the spec's vocabulary would change |
| `node-pty` without tmux | agents die with the app — Pau chose that they live on |
| Running as a plugin of another app | Pau: «mw gustaia hacerlo de 0» |
| Vanilla DOM renderer, no React | fine for phase 1, but phases 2–4 add a diff view, review and chat; rewriting the renderer then costs more than React now |
| Claude's `rate_limits` from the statusline's stdin | only the statusline receives it; Atril is not a statusline. Becomes the better source if Claude Code ever exposes it to other processes |
| Detecting needs-you by scraping the terminal | brittle against every Claude Code UI change; hooks are the documented signal |
| Installing hooks into the person's `~/.claude/settings.json` | touches their global config and fires for every session; `--settings` scopes them to Atril's agents |

### Complexity deliberately kept

- **tmux**, an extra dependency, because it is what makes agents outlive the app.
- **React**, because phases 2–4 are UI-heavy; the alternatives table says why.
- **The runner interface**, so no test ever spawns into the person's real sessions or repos.
- **Hooks through `--settings`** instead of terminal scraping: one tiny script for a signal
  that does not break when Claude Code redraws its UI.

### Decision log, answers as given (2026-11-09)
- Q: If you close Atril (or it hangs) with agents working, what happens to them? → A: They stay alive (tmux)
- Q: For the Claude quota meter, may Atril read your OAuth token from the Keychain and ask api.anthropic.com how much you have used? → A: Yes, like the statusline
- Q: A new worktree does not bring the files git ignores; what does Atril do when creating one? → A: «No más preguntas», and afterwards: «worktree si pero en alguno proyecto es imposibole por que son muyc complejos de hacer asi que tiene que saber cuando puee o no»
- Q: What does Atril do when a repo cannot go in a worktree? → A: it detects it with review-project's three signals (unversioned files the build needs, dependencies too heavy, «el usuario lo dijo») and works in-place switching branch, with guaranteed restore; it says the mode and why (assumed, from the previous answer). If false: changes W1–W4 and W7–W9.
- Q: Where do the worktrees live? → A: `~/.atril/wt/<repo>/<branch>` (assumed). If false: only the path changes.
- Q: Who is the app for? → A: one person, their Mac, their CLIs already configured; no server or account (assumed). If false: all synchronisation remains to be designed; the team view comes later.
- Q: How does Atril know an agent needs you? → A: in Claude, with hooks Atril passes through `claude --settings` that write the session's state; in Codex, in this phase only «trabajando/parado» (assumed). Codex's `notify` could not be verified: the CLI is broken on this machine (`codex --help` → ENOENT).
- Q: How is a Jira ticket's repo known? → A: it is asked the first time per project and component and remembered (assumed). If false: changes I4.
- Q: How should it look? → A: «el diseño que sea mas abierto y mas visual, aparte añade tutorial al principio señalando cada elemento ye xplicando como funciona todo»
- Q: How do we draw each agent's split panes (⌘D)? → A: tmux draws them. Discarded: «Tarjetas separadas (control mode)» — a parser for the -CC protocol, per-pane resize and focus, much more code; «Una sesión por panel» — tmux stops knowing the panes belong to the same work and the layout moves to Atril, changing the spec's vocabulary.
- Q: The reviewer found gaps that would break the code; how do we proceed? → A: Fix them, then box 1
- Q: (W10) What happens when removing a worktree with uncommitted work? → A: it is never deleted, even when confirmed; Atril says to commit or discard first (assumed, by the rule «nothing is deleted with uncommitted work»). If false: changes W10.
- Q: (build, box 1) tmux and jira do not accept `--version` → A: each tool with its own command: `tmux -V`, `jira version`, `--version` for the rest (spec correction: the contract was wrong, observed when rendering)
- Q: (build, box 2) your two repos came out in-place because of ignored folders (`out/`, `.atl/`, `.claude/`, `bin/`) → A: only ignored files count, never folders (spec correction, observed in the real repos); the repo id is the lowercase basename with hyphens
- Q: Does Libretto come inside the app? → A: «Libreto estará puesto directamente en la aplicación, ¿no? Es decir, la gente no se tendrá que bajar el libreto oficial, sino que ya estará oficialmente metido dentro del sistema.»
- Q: «Para que sea más usable y todo esto, ¿qué mejorarías?» → proposals 1 (without Claude's trust question in every worktree) and 6 (the doctor as a chip) to phase 1, the rest to another change → A: «si»
- Q: Codex? → A: «no pongas codex»
- Q: «Pero Claude tiene que cargar las propias skills que se le vayan metiendo también, aparte del libreto. ¿Eso lo hace?» → A: yes, observed in box 4 (`(user)` and `(libretto)` at once); it becomes criterion W33 and skipping the user's is forbidden
- Q: Own tokens instead of gh/glab/jira? → A: «Pensaba poner los tokens, o sea, los tokens de GitLab, GitHub y de Jira, no utilizar los GH y cosas de estas» → hybrid proposal → A: «Yo lo haría. Yo lo haría, vale, híbrido, pero si no encuentra nada de token ni nada, una sección de ajustes donde pongan el token … pero ocultos, ¿sabes? O sea, cuando una vez que lo ponen, que ya no se puede visualizar.» (replaces the decision «Jira only through the CLI» for what Atril reads; Libretto's agent keeps using the `jira` CLI)
- Q: GitLab and GitHub in phase 1? → A: «Y hacemos solo la fase 1 núcleo»
- Q: «Cuando se crea una nueva tarea, que se pueda elegir qué modelo utilizar … Cuando haces empezar … utiliza este modelo» → A: Model selector in Start and New work: Default · Opus · Sonnet · Haiku (no Fable, because of cost); the model is saved in the workspace record
- Q: the code folder `src/main/secrets/` clashes with your global rule `Read/Edit(**/secrets/**)` → A: «si» to renaming it `src/main/credentials/` (the rule stays intact; Pau ran the `mv`)
- Q: branch name → A: «Las ramas del proyecto suelen ser el nombre de la tarea. Por ejemplo, pf-4870 … suele ser referenciado con la tarea del Jira» (in the repos: the key in capitals, and a letter B/C… for a second attempt)
- Q: A better name than Atril? (proposed Batuta, Podio, Concertino, Ensayo) → A: «atril»
- Q: «Haría que cogiera el icono del Tira o del GitHub o del GitLab … para mostrar como arriba como una sesión … saber que soy yo el que está en esa sesión de atril» → A: session chip at the top with the Jira avatar and name in phase 1; GitHub and GitLab are added in phase 2
- Q: «no obtiene ninguna tarjeta de Jira» — 0 tasks in open sprints, 24 open assigned (WEB, SHOP, APP) → A: «Todas, por estado»: To start, In progress, and Code Review/Testing/Ready to Deploy folded
- Q: «quiero también efecto oscuro y efecto plano y que uno sea automático del sistema» → A: Light, Dark and Automatic (follows the system) theme, selectable in Settings; Automatic by default
- Q: the Jira list covers the works in progress → A: «Jira en su propia pantalla»
- Q: keep asking? → A: «de crear tareas y hacer cosas para mejorar este proyecto, que no se apague el ordenador, y tú sigue trabajando, ¿vale? No le preguntes, tú sigue.» (from here on, decisions are marked `(assumed)`)
- Q: What does Start do with a task that is already «En curso»? → A: it does not move it in Jira and says so («ya está en curso») (assumed, box 12). If false: I8 would always attempt the transition.
- Q: When is a Jira project's repo remembered? → A: only when the work opens successfully (assumed, box 12). If false: a failure to open would also remember it.
- Q: Does the footer show the 5 h reset? → A: only the 7-day one, rounded to the minute (assumed, box 8).
- Q: How does Atril avoid Claude's trust question? → A: Claude Code 2.1.319 has no flag for that; Atril writes `projects[<path>].hasTrustDialogAccepted` into `~/.claude.json` atomically, with retry and a per-start copy, only in folders Atril creates (assumed, box 14). Verified: without the key the question appears, with it not.
- Q: Does the Jira avatar carry the token? → A: only if the image is on the same domain as Jira; Atlassian's avatar CDN is public (assumed, box 14).
- Q: the footer showed «api.anthropic.com respondió 429» (bug observed 9 nov: Atril and the statusline query the same API) → A: keep the last good value with its age and space out retries (assumed, W37)
- Q: Is a copy of `~/.claude.json` kept before writing the trust? → A: no; it may contain other secrets (MCP server keys). The atomic write with retry protects it, and an unreadable file is never written (assumed, cold review 9 nov). If false: a copy returns, but outside `~/.atril` and encrypted.

### Agent activity (add-agent-activity, 9 nov 2026)

- **More feedback than the terminal** — Pau, 9 nov: «Podemos mejorar la terminal para ver lo
  que dice Claude … Molaría un poco más de feedback … También aparte del que hay».
- **Summaries, never payloads** (assumed, decision log).
- **Electron as the hook's Node** (assumed, decision log): a Finder-launched app has no PATH.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Parse JSON in POSIX sh | fragile and unsafe with arbitrary payloads |
| Require node/jq on PATH | a Finder-launched app has no PATH |
| Read the whole transcript | heavy, and it holds file contents; one last entry is enough |
| Store raw payloads and summarise in main | puts prompts and file contents on disk |

#### Decision log, answers as given (2026-11-09)
- Q: «No le preguntes, tú sigue» stands → decisions taken with the recommended option, marked (assumed).
- Q: How does the hook read the JSON without node or jq on the PATH? → A: with Atril's own Electron as Node (`ELECTRON_RUN_AS_NODE=1 <execPath> claude-hook.mjs`), verified 9 nov (assumed).
- Q: Where is the activity shown? → A: «Libretto | Actividad» tabs in the right panel, and the last line in each work's row (assumed).
- Q: What is stored? → A: only one summary line per event (≤ 200 characters), never the payload: for Edit/Write only the path, for the prompt only the first 80 characters; the last 200 lines per session (assumed).
- Q: (spec-reviewer) What does the body of the Mac notification carry and where does it come from? → A: with Notification, the agent's message; with Stop, the «Claude dice: …»; the hook writes that text into the same state file (`{state, at, text}`) that triggers the notification, so there is no ordering between two files (assumed).
- Q: (spec-reviewer) Do tool events change the state? → A: yes: PreToolUse and PostToolUse set `working` (approving a permission makes the agent go back to working) (assumed). Extends W26.
- Q: (spec-reviewer) What line does UserPromptSubmit leave? → A: «Le has escrito: <primeros 80 caracteres>» (assumed, A8).
- Q: (spec-reviewer) What is a «failed» Bash? → A: an exit code other than 0, an error or an interruption in the tool's response, whichever comes (assumed).
- Q: (work-reviewer) this branch's `.gitignore` (`.DS_Store`, `caso-*`, `flujo-mr*`) is not covered by the contract → A: it comes from another request from Pau, making the repo private («Cambian el nombre. Ponlo en privado y que se llame Atril»); the old concept's files carry work data and must never be pushed.
- Q: (work-reviewer) can a subagent's description carry prompt-like text? → A: yes; same 80-character limit as the prompt (assumed).

### Next up (add-next-up, 9 nov 2026)

- **The usability batch** — Pau, 9 nov: «Para que sea más usable y todo esto, ¿qué mejorarías?»
  → «si» to the next-up queue, the reply notification and one-click Start, in their own change.
- **A click right after a reply is ignored** (N3): macOS may follow a reply with a click; one
  within 1 s of a reply does not bring Atril to the front. Unverified on a real notification —
  if it proves unnecessary or too short, this is the knob.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Reply by opening Atril | the point is answering without switching apps |
| `send-keys` without `-l` | text like `C-c` or `Enter` would be interpreted as keys |

#### Decision log, answers as given (2026-11-09)
- Q: What goes into «Qué me toca»? → A: agents in «te necesita» (oldest first), then tasks from the board's first column (or «Por empezar» with no board); MRs arrive with phase 2 (assumed).
- Q: How do you reply from the notification? → A: a macOS notification with reply (`hasReply`); the text is typed into the agent's panel with `tmux send-keys -l` and Enter, only in that panel (assumed).
- Q: (spec-reviewer) Which tasks go into the list? → A: only those that do not already have an open work; if the board cannot be read (I18), those of the «Por empezar» group (assumed).
- Q: (spec-reviewer) Where does ⌘↩ work? → A: only with Work or Tasks in view and with something in the list; otherwise the menu item is disabled (assumed).
- Q: (spec-reviewer) Does replying in the notification count as clicking it (W38)? → A: no: replying does not bring Atril to the front or change screen; only clicking the notification does (assumed).
- Q: (spec-reviewer) And if the work no longer exists when replying? → A: nothing is sent and a notification says «No se pudo enviar: ese trabajo ya no está» (assumed).
- Q: (work-reviewer) ⌘↩ on a task the window had not yet loaded did nothing → A: it opens Tasks, which reloads Jira on mounting (assumed, N2).

### Own tasks (add-own-tasks, 9 nov 2026)

- **The flow command is built in main** (assumed): the renderer sends data, never a command line.

### Flow documents (add-flow-documents, 9 nov 2026)

- **The stop must be visible** — Pau, 9 nov: «si la spec y plan no nos gusta como lo hacemos ya que
  pasa directamente a construir»: it does not — Libretto stops before code with a question — but
  the hook marked every tool as working, so Atril hid that stop (found 9 nov).

### Large branches (add-split-large-branch, 9 nov 2026)

- **Smaller MRs, asked by Claude** — Pau, 9 nov: «si una rama se esta haciendo muy grande que el
  propio claude te pida si quiere separar esta tarea en mas MR pequeñas».
- **400 lines** (assumed): the `chained-pr` skill's own threshold for a reviewable MR.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Atril shows a button that types the suggestion into the terminal | Pau asked for Claude itself to ask; the hook note does that without the person acting |
| Measuring on every tool | Read, Grep and the like change nothing; one git call per edit is enough |
| Libretto deciding the split up front | it already can, at write-tasks; this catches the branch that grew past the plan |

#### Decision log, answers as given (2026-11-09)
- Q: «tu desarrollo todo sin parar … te dejo solo» stands → decisions taken with the recommended option, marked (assumed).
- Q: How much is «large»? → A: more than 400 changed lines (added + deleted) against the work's base, `chained-pr`'s threshold; and again at 800, 1200… (assumed).
- Q: What counts? → A: the same as «Cambios» (F18): committed, uncommitted and new untracked that git does not ignore; a binary counts 0 (assumed).
- Q: When is it checked? → A: after every Edit, Write, MultiEdit or Bash (PostToolUse); other tools do not change files (assumed).
- Q: What is Claude told? → A: an `additionalContext` in Spanish: the size, the threshold, and that at its next natural stop it should ask with AskUserQuestion whether to split into chained MRs (`chained-pr` if present) or carry on; that it must not split without asking (assumed).
- Q: And if Atril cannot find the work? → A: the hook says nothing; it never bothers Claude (assumed).

- Q: (spec-reviewer) A jump from 0 to 900? → A: a single note; the thresholds up to the one reached are marked as notified; only a higher threshold notifies again (assumed).
- Q: (spec-reviewer) Is the number exact? → A: yes, F18's total, without cutting the count short (assumed).
- Q: (spec-reviewer) Two hooks at once? → A: each threshold is claimed by creating a file exclusively (`wx`); at most one note per threshold (assumed).
- Q: (spec-reviewer) Does the notice promise a question that will no longer come? → A: the text says what already happened: «Atril le ha pedido a Claude que te proponga separarla» (assumed).

### Language (add-language, 9 nov 2026)

- **One source for Sistema** (assumed, proposal.md decision log): main.

### Create repos (add-create-repo, 9 nov 2026)

- **SSH, never a token URL** (proposal.md).

### MR lists (add-mr-lists, 9 nov 2026)

- **Listed links count** (assumed, proposal.md decision log).

### MR scores (add-mr-scores, 9 nov 2026)

- **Scores need it** (proposal.md): the diff goes on stdin; a hung `claude` must not block the queue.

### Command palette (add-command-palette, 9 nov 2026)

- **⌘K, phase 3** — agreed in the usability batch (add-next-up).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A fuzzy-matching library | every-word containment is enough for names and branches |
| A keydown listener in the window for ⌘K | xterm would swallow it while the terminal has focus |

#### Decision log, answers as given (2026-11-09)
- Q: «sigue con todo haz mejoras, nuevas features» — Pau → decisions taken with the recommended option, marked (assumed).
- Q: What appears in the palette? → A: screens, works (by branch and repo), MRs from the last load (title and project), Jira tasks (key and title) and actions: New work, New task, Refresh MRs, Mark notifications read, Tutorial (assumed).
- Q: How does it filter? → A: every word typed must appear in the item's text, ignoring case and accents; at most 50 results (assumed).
- Q: How is it opened? → A: ⌘K as a menu accelerator, like ⌘↩, so the terminal does not swallow it (assumed).
- Q: (spec-reviewer) workspaces lists ⌘K under «out of scope» → A: this change takes it out of there when integrated (assumed).
- Q: (spec-reviewer) ⌘K with another dialog open? → A: it does nothing (assumed).
- Q: (spec-reviewer) Does a task from the palette start by itself if the repo is remembered? → A: it does the same as pressing Start in Tasks (I20/I21): it is your action, as there (assumed).

### Automatic or manual mode (add-auto-mode, 9 nov 2026)

- **Auto = attacca** (assumed): Libretto's own unattended mode; if it is wrong, the command is one
  string in `jira/start.ts` and `workspaces.ts`.
- **Push asks in auto** (assumed): what changes if wrong is one hook rule.
- **Automatic still stops where attacca stops**: a failing gate twice, a missing `jira`/`gh`/`glab`, the release question at the end and the push question; the row then shows «te necesita» like any agent.
- **Free text to attacca**: attacca hands `$ARGUMENTS` to find-work, which takes a request made in conversation (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Atril answers Libretto's stop question itself | fragile: reads Claude's terminal |
| attacca untouched (it pushes and opens the MR) | Pau was told the push would ask |
| A "no push" argument to attacca | changes the Libretto payload, not Atril |

#### Decision log, answers as given (2026-11-09)
- Q: Pau, 9 nov: «cuando se crea la tarea te diga si lo quieres automático o manual en que se pare en la spec y plan; si una tarea es pequeña puede ser modo auto y sigue a construir solo con el spec y plan sin revisar, solo lectura».
- Q: What does automatic launch? → A: `/libretto:libretto-attacca`, Libretto's mode without stops: same phases, nothing to maintain in Atril (assumed).
- Q: attacca pushes and opens the MR by itself; do we leave it? → A: no: in automatic Atril asks for confirmation before `git push`, `gh pr create` and `glab mr create`, with Claude Code's permission («ask» from the hook); I told Pau when queuing it (assumed).
- Q: New work without text? → A: no mode: it is plain Claude (assumed).
- Q: Default? → A: Manual, as today (assumed).
- Q: (reviewer) Start's direct click (I20)? → A: always Manual; ⌥-click opens the dialog with the choice (assumed).
- Q: (reviewer) The `mode` field? → A: it already exists (in-place/worktree): new field `auto` (assumed).
- Q: (work reviewer) The regex did not see `bash -c "git push"`, `/usr/bin/git push`, `--no-pager`… → A: any `git … push` in one segment; a «push» in a commit message only adds a question (assumed).
- Q: (reviewer) F15 versus F26? → A: F26 is the exception and its text wins; only the document editor (assumed).

### Subagentes (add-subagents-view, 10 nov 2026)

- **Events only** (assumed): the transcript would cost reading and could leak content. Superseded by add-subagent-detail (10 nov).
- **Pairing by order** (assumed, superseded by add-subagent-detail: the description comes from the meta file): SubagentStart carries no description, so it takes the oldest unpaired
  Agent PreToolUse description of the same `subagent_type`; if none, the type alone is shown.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Read subagent transcripts for live progress | quota, content, size |
| Derive the list from the activity feed | the feed keeps 200 lines: a long run drops the start |
| Pair by `tool_use_id` | SubagentStart does not carry it (not documented) |

#### Decision log, answers as given (2026-11-10)
- Q: Pau, 9 nov: «si claude crea subagentes también estaría bien verlos».
- Q: Where do they come from? → A: from Claude Code's `SubagentStart`/`SubagentStop` hooks (`agent_id`, `agent_type`) and from the `Agent` tool's PreToolUse (`description`, `subagent_type`); documented at code.claude.com/docs/en/hooks (assumed).
- Q: Is the subagent's transcript read? → A: no: neither quota nor content, only the events (assumed).
- Q: How long do finished ones stay? → A: until the person's next message (UserPromptSubmit), at most 20 (assumed).
- Q: Claude Code's internal agents (empty agent_type)? → A: ignored (assumed).
- Q: (reviewer) Does Agent's PreToolUse stop marking «working»? → A: no, it stays the same; only SubagentStart/Stop do not touch the state (assumed).
- Q: (reviewer) No subagent_type? Pending ones that never pair? → A: counts as general-purpose; pending ones expire after 10 min (assumed).
- Q: (reviewer) Units and format? → A: epoch seconds; «45 s», «1 min 20 s»; a finished one shows the duration (assumed).

### Subagent detail (add-subagent-detail, 10 nov 2026)

- (add-subagents-view, 10 nov) «Events only» and «Pairing by order» are superseded: Pau asked on
  9 nov to see what the subagent does as a terminal and to delete the pairing (assumed in the how).
- The path lives in `$ATRIL_HOME/subagents/<session>.json` and does not leave main (assumed).
- 1 s polling refresh only with the modal open (assumed); ceiling: it rereads the whole file,
  switch to reading the tail when a log weighs several MB.
- At most 500 lines in the modal (assumed): a long subagent shows its end.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `fs.watch` per subagent file and pushing lines | One watcher per modal, which has to be closed properly, to gain less than 1 s of latency. |
| Locating the file via `~/.claude/projects/<encoded path>/*/subagents/` | One more internal rule (the path encoding) and a glob over sessions. |
| xterm.js in the modal | Without input it adds nothing and brings another live terminal with its own size. |
| Keeping the pairing by order for the description | It gets swapped with two of the same type at once; the meta gives the real one. |

#### Decision log, answers as given (2026-11-10)
- Q: Where is the subagent's file? → A: the hook derives it at SubagentStart from `transcript_path` (a documented field of every hook): `<transcript_path without .jsonl>/subagents/agent-<agent_id>.jsonl`, checked on disk with today's Claude Code; it is stored in main and never reaches the window (assumed). If the format changes, the modal comes out empty and the list stays the same.
- Q: Is the pairing by order deleted? → A: yes, as the proposal asks: the description comes from `agent-<id>.meta.json`; without a meta, only the type (assumed). If the meta stops existing, the descriptions are lost, not the list.
- Q: A real terminal (xterm) or text that looks like a terminal? → A: read-only monospaced text in Claude Code's style; xterm adds nothing without input (assumed).
- Q: How live? → A: the window asks for the log every second while the modal is open and the subagent is working; main rereads the file (assumed). Ceiling: files of several MB; read only the tail if it weighs.
- Q: What is drawn? → A: the assignment (`> ` and its first 3 lines), assistant text with `⏺`, `⏺ Tool(arg)`, `⎿` with the first 3 lines of the result and «… +N líneas», and «✻ Pensando…» without its content; at most the last 500 lines (assumed).
- Q: (phase 5) How is it built? → A: path saved by the hook + on-demand read in main + polling from the modal (assumed). Lost: one `fs.watch` per subagent file (more state and leaks per modal to gain less than 1 s) and finding the file by the work's path encoded in `~/.claude/projects` (depends on one more internal rule and fails with in-place works).

- Q: (spec reviewer) Several slacks in the contract → A, all (assumed):
  - An old entry without `transcript` keeps the stored `description`.
  - A meta without a text `description` counts as an absent meta.
  - A meta that does not exist yet is reread at the next change of the entries file. At the latest, at SubagentStop.
  - The cap of 500 counts `SubagentLine` items, not drawn rows.
  - N is the number of hidden lines.
  - The assignment is the first `user` with text content (a string or its first `text` block).
  - A tool without a text argument is drawn `Name`.
  - `is_error` is not distinguished.
  - When `endedAt` arrives, the log is requested one last time.
  - If the entry disappears, the modal closes.
  - A freshly launched subagent without a file says the same as one without a log.
  - Continuation lines carry no prefix and are indented.

### Installing from the doctor (add-doctor-install-terminal, 10 nov 2026)

- Terminal.app via `osascript` (assumed, 10 nov). Ceiling: a person with another terminal sees Terminal.app;
  a setting is added when someone asks for it.
- Only names from the list cross the IPC (assumed, 10 nov): W21's list is the only source of
  commands.
- Recheck on regaining focus, without following the installation (assumed, 10 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Terminal inside Atril with xterm and a pty | No pty outside tmux, which may be what is missing; `sudo` and macOS dialogs work better outside. |
| The window sends the command | It would open the execution of any text from the renderer. |
| Polling the doctor every 5 s | More state for what focus already solves when you come back. |

#### Decision log, answers as given (2026-11-10)
- Q: Which terminal? → A: Terminal.app via `osascript` (`activate` + `do script`): it ships with macOS and the person sees and answers whatever the installer asks (password, Xcode licence) (assumed). If Pau uses another (iTerm, Ghostty), a setting is added.
- Q: A terminal inside Atril (xterm + pty)? → A: no: an installer that asks for `sudo` or opens a macOS dialog works better in a real terminal, and Atril has no pty outside tmux, which may be exactly what is missing (assumed).
- Q: How does Atril know it finished? → A: it does not: when Atril's window comes back to the front (focus), the doctor checks again and the notice updates or disappears (assumed). If that is not enough, a 5 s poll while an installation is launched.
- Q: (phase 5) How is it built? → A: an `atril:doctor:install(tool)` handler that only accepts names from the list and a focus listener on the window (assumed). Lost: passing the command from the window (it would open a door to run anything).

- Q: (spec reviewer) Slacks in W70/W71 → A, all (assumed):
  - It is rechecked on every focus while anything is missing, whether Install was pressed or not.
  - After each check, the tool that is still missing shows «Instalar» again and its error is cleared.
  - Only tools with a command carry a button.
  - With the pop open, the list updates in place and the pop leaves with the notice when nothing is missing any more.
  - The escaping is tested with an exported function, because no command in the list carries `"` or `\`.

### Grafito palette (adopt-grafito, 10 nov 2026)

- Grafito chosen by Pau among four minimalist variants, as an additional palette (10 nov).
- Original by default (assumed, 10 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Replacing the original palette | Pau wants it as an additional theme. |
| A single list of five themes (Light, Dark, Auto, Light Grafito, Dark Grafito) | It mixes two axes; Automatic would stop making sense for Grafito. |

#### Decision log, answers as given (2026-11-10)
- Q: Does it replace the original? → A: «ponlo como tema mas el original que ya tenemos».
- Q: How does it combine with Light/Dark/Automatic? → A: they are two independent choices: Palette
  (Original · Grafito) and Theme (Light · Dark · Automatic); Grafito has light and dark (assumed).
- Q: Default? → A: Original, so as not to change anyone's app without being asked (assumed).
- Q: Colour only, or also typography, density and radii? → A: only the palette; the rest, separately if
  Pau asks (assumed).
- Q: «te necesita» in Grafito? → A: in the accent, as in the sketch (assumed).
- Q: The editor (`--ed-*`) and Jira? → A: they stay the same in both palettes (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - W35 is amended: colours live only in the four token blocks (two for Original and two for
    Grafito), and Grafito's override keys that already exist. The test is not weakened.
  - The accent also has a chroma cap, 0.13.
  - An `rgba()` token is classified by its colour.
  - «Al momento» means on the same click, without waiting for main.
  - An unknown value is normalised by main when reading `ui.json`.
  - The sketch and the photo have no criterion: they are drawing and evidence.
  - «Paleta», «Original» and «Grafito» go through `t()`.

### 24-step tutorial (expand-tour, 10 nov 2026)

- Pau, 10 nov: «tiene que ser más extenso… dejas muchas cosas en el aire», in Spain Spanish.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A short tutorial per screen | Pau asked for a longer one; splitting it leaves pieces unseen. |
| Opening real dialogs during the tutorial | It touches the engine and may leave state half-done. |

#### Decision log, answers as given (2026-11-10)
- Q: How many steps? → A: 24, one per piece that is used, in the order it is used: Work, its panel,
  Tasks, MR, Notifications, the top and bottom, Settings (assumed).
- Q: What does each step say? → A: what it is, how it is used and what happens when used, in 2–3 sentences of
  Spain Spanish, with its shortcuts; every sentence has to be true in today's code (assumed).
- Q: Steps for things that are not always there (subagents, tools, the mode dialog, ⌘K)? → A: they are
  explained all the same: if there is no element, the step comes out centred, as the tutorial already does (assumed).
- Q: The welcome? → A: «Enséñamelo · 3 min» (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - Each text has **2 or 3 sentences**; a sentence ends in «.», «?» or «!» followed by a space or the end.
  - start-mode and palette never have an element: the test checks they come out centred, without focus. The
    other six optional ones are given in the mock when practical.
  - Step 11 lights up the Activity tab, which is always visible.
  - Step 18, «the new check», is the one done when focus returns to Atril.
  - The `data-tour` attributes on routes of other capabilities are only attributes serving the tutorial, which belongs to
    workspaces; no spec is written in those capabilities.
  - The welcome says «Enséñamelo · 3 min» and goes into W23.
  - The «Out» of add-command-palette about a tutorial step for ⌘K is superseded by this change.
  - Photos: steps 7 and 13, in `bocetos/novedades/tutorial-7.png` and `tutorial-13.png`.

- Q: (builder) Without an element the step came out in a corner, not centred as W23 asks → A: `.tip.centred` and a line in
  `Tour.tsx` are added; the only change to the engine, in favour of W23 (assumed). The texts
  were corrected where the table was not true: New task opens a work (it does not create in Jira), the number of the
  rail without colour, the subagent log «como una terminal», the quota's weekly reset.

### Quick replies (quick-replies, 10 nov 2026)

- Only the first question (assumed, 10 nov); ceiling: the others, in the terminal.
- The option's number as a key (assumed, 10 nov); ceiling: Claude Code's internal format.
- Fixed replies «Sí, sigue» / «No, espera» (assumed, 10 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Always typing the option's text | In Claude Code's selector it chooses nothing. |
| Buttons in the Mac notification | macOS only allows a reply field; it already exists (N3). |

#### Decision log, answers as given (2026-11-10)
- Q: What for? → A: to run 3 works at once without losing focus: answer an agent from
  its row without opening its terminal (Pau, 10 nov) (assumed).
- Q: Which replies? → A: if the question is from `AskUserQuestion` (with options), its options; if not,
  two fixed ones: «Sí, sigue» and «No, espera» (assumed).
- Q: How is an option sent? → A: by typing its number (1, 2…) and Enter in the agent's panel, which is
  how it is chosen in Claude Code's selector (assumed; internal format: if it changes, the text of
  the option is typed). A fixed reply is typed literally, like N3.
- Q: Where? → A: in the work's row in «Trabajo en marcha», under «Te pregunta: …»; nothing in the
  panel or other screens in this change (assumed).
- Q: Several questions at once (`questions` with more than one)? → A: only the first; the others are answered
  in the terminal (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **What the window sends.** Only `{ option: n }` or `{ fixed: 'yes' | 'no' }`. Main translates `yes` to «Sí,
    sigue» and `no` to «No, espera». It never types text that comes from the window.
  - **What main checks on press.** It rereads the work's state. If it is no longer in needs-you, it answers
    «Ese agente ya no está esperando una respuesta.». If the option is not among the stored ones, «Esa
    opción ya no existe.».
  - **multiSelect questions.** They carry no option buttons or fixed replies; they are answered in the
    terminal. «Other» is not offered.
  - **How long the options last.** They are stored while the state stays needs-you, also if a
    Notification or a Stop arrives, and are deleted as soon as the state changes to another.
  - **After sending.** The row says «Enviado» and the buttons stay disabled until the state
    changes.
  - **Where the buttons go.** Only in the row. The Reading line that speaks of the panel and the notification is
    superseded.
  - **Tutorial.** Step 4 («Trabajo en marcha») names the quick replies without exceeding 3 sentences.

### Focus mode (focus-mode, 10 nov 2026)

- Focus is not remembered across restarts (assumed, 10 nov).
- With Atril in the background, the Mac notification still appears (assumed, 10 nov).
- ⌘⇧F and ⌘⌥← as shortcuts (assumed, 10 nov; free in the menu).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A separate window per work | It breaks the single window and duplicates the terminal. |
| Silencing all notifications in focus | With Atril in the background you would lose the agent that needs you. |

#### Decision log, answers as given (2026-11-10)
- Q: What is focus mode? → A: you are in a work and Atril removes everything else from view: the sidebar and
  «Qué me toca» are hidden; that work's terminal and Libretto panel stay (assumed).
- Q: How do you enter and leave? → A: menu Work → Focus mode, ⌘⇧F, and a «Salir del foco» button at the top; it is not
  remembered across restarts (assumed: focus is for a moment).
- Q: And if another agent needs you? → A: with Atril in front, instead of the Mac notification a discreet
  pill appears at the top, «{rama} te necesita», which does not switch your work; with Atril in the background, the Mac notification
  appears as always (allows replying, N3) (assumed).
- Q: How do you jump and come back? → A: ⌘↩ (or clicking the pill) goes to the one that needs you, without leaving focus; there
  «Volver a {rama}» and ⌘⌥← take you back to the work where you were (assumed).
- Q: (phase 5) How? → A: a `focus` state in the window and a notice to main about whether to suppress notifications
  (assumed). Lost: a separate window per work (it breaks the single-window model).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **⌘↩ in focus:** jumps only to the agent that is waiting, the oldest by N1, not counting the one you have
    open. In focus it never opens a task; if nobody is waiting, the menu option is disabled. N2 is
    amended to cover it.
  - **«Volver a»:**
    - It remembers the work you were in at the first jump, and later jumps do not
      change it.
    - It is forgotten on returning, on leaving focus or if that work is closed.
    - Switching work by hand (⌘1…9, ⌘K) is still allowed and does not change where you return to.
  - **The pill:**
    - It names everyone who is waiting now, except the open one, even if they were already waiting before entering
      focus.
    - It disappears when none is left.
    - It is part of W79, in the window.
  - **The Mac notification:**
    - A notification that is silenced because of focus no longer appears afterwards: the pill replaces it. W15 is
      amended with that exception.
    - Main looks at the window's `isFocused()` at the moment of notifying. Minimised, hidden or on another
      Desktop counts as «not in front».
    - The window tells main every time focus changes and on load. If it reloads, focus goes back to
      off.
  - **When it can be activated:** «Modo foco» is only active in Work with a work chosen. On switching
    work, focus stays on, now over the new one.
  - **Tutorial:** it is named in step 4.
  - **Texts:** «Modo foco» and «Volver» go through `t()`.

- Q: (work reviewer) On going to Tasks or Settings with focus on, is «Volver a» forgotten? → A: no: focus
  stays latent and on returning to Work it continues with its destination; it only applies in Work (assumed).

### All agents (agents-overview, 10 nov 2026)

- Cards, not multiple terminals (assumed, 10 nov).
- The «Todos» mode is not remembered across restarts (assumed, 10 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Several xterm terminals at once | Weight, size and keyboard focus; a card is enough to decide. |
| A new screen in the rail | Cards are works: they live in Work. |

#### Decision log, answers as given (2026-11-10)
- Q: What for? → A: to see the 3 (or more) agents at once without entering each one: what each does, what
  stage it is at and who needs you (Pau, 10 nov: «3 tareas a la vez sin perder el foco») (assumed).
- Q: Where? → A: a second mode of Work, «Todos», with ⌘⇧A and a «Uno · Todos» switch in the
  header; in «Todos» the terminal's slot shows one card per work (assumed). Lost: several
  terminals at once (heavy and fragile with tmux; a card is enough to decide which to enter).
- Q: What does each card carry? → A: branch and repo, written state, Libretto stage with its checklist «3/7»,
  the last action with «hace N min», the subagents working and, if it needs you, its quick replies
  (W76) (assumed).
- Q: Order? → A: first those that need you (oldest first, like N1), then working, then
  stopped (assumed).
- Q: Clicking a card? → A: it opens it in «Uno» mode (assumed).

- Q: ⌘⇧A? → A: free in the menu; «Uno · Todos» in Work's header; with focus mode on, «Todos»
  leaves focus (assumed: focus belongs to one work).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **Card order:**
    - first those that need you, from the one that has waited longest to the one that has waited least (N1);
    - then those working, with the most recent activity first;
    - lastly the stopped ones, by branch name;
    - on a tie, by id.
  - **Age of the activity:**
    - «ahora» if it is less than a minute old;
    - «hace {n} min» up to the hour;
    - «hace {n} h» up to the day;
    - «hace {n} d» from there on.
    It refreshes every 30 s, like the Activity tab.
  - **When a datum is missing:**
    - without activity, the card says «sin actividad»;
    - without Libretto, «sin Libretto»;
    - while the flow loads, nothing appears;
    - without subagents, nothing appears either.
  - **«Todos» and focus mode.** Entering «Todos» removes focus (W77 is amended). On clicking a card
    you return to «Uno» without focus.
  - **The rest of Work.** In «Todos» the sidebar and «Qué me toca» stay in view, and ⌘↩ works
    like N2: if it opens a work, it switches to «Uno».
  - **⌘⇧A** is only active in Work and with at least one open work.
  - **The quick replies** go outside the card's button, so there are no buttons nested inside
    other buttons, and answering does not open the card. With a multiSelect question there are no buttons (as W76).
  - **Keyboard.** The arrows move focus between cards.
  - **On restart** «Todos» is not remembered.
  - **Tutorial.** Step 4's text changes; there are still 24 steps.

### Live QA (add-qa-lab, 10 nov 2026)

- Playwright MCP for web and mobile-mcp for mobile, versions pinned (assumed, 10 nov).
- MCP only per session with `--strict-mcp-config` (assumed, 10 nov).
- Screenshots outside the repo, in ATRIL_HOME (assumed, 10 nov).
- One QA per work and only on demand (assumed, 10 nov; CLAUDE.md: quota on demand).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `claude mcp add` in the person's configuration | It touches their global configuration and affects all their agents. |
| Restarting the work's agent with the MCPs | It loses its context; QA is a second pair of eyes. |
| Chrome DevTools MCP for web | Good for debugging; Playwright leaves the screenshots in a fixed folder without depending on the agent. |

#### Decision log, answers as given (2026-11-10)
- Q: What is it? → A: a «Probar en vivo» button per work that opens, next to its terminal, a QA Claude with
  the tools to drive the real app (browser or emulator), which starts it on that branch, goes through
  what the spec promises and leaves screenshots; Atril shows them in a «QA» section of the panel (assumed).
- Q: Which tools? → A: web: Playwright MCP (`@playwright/mcp`, screenshots to `--output-dir`); Android and iOS:
  `mobile-mcp` (`@mobilenext/mobile-mcp`), with the emulator or simulator already running; versions pinned
  (assumed; research 10 nov, not verified against the official docs).
- Q: How without touching the person's configuration? → A: `--mcp-config <Atril file>` and
  `--strict-mcp-config` in that session; never `claude mcp add` or `~/.claude.json` (assumed).
- Q: What kind of project? → A: by files, in this order: Expo, React Native, Flutter, native Android, native iOS,
  web (`package.json` with `dev`, `start` or `preview`); with no match, there is no button (assumed).
- Q: Where do the screenshots go? → A: `$ATRIL_HOME/qa/<workspace>/`, outside the repo, so as not to dirty git (assumed).
- Q: Quota and resources? → A: nothing starts by itself; only one QA per work at a time; «Detener QA» closes that panel;
  starting the emulator or simulator is left to the QA Claude according to its prompt (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **Whose the «QA» section is.** The Libretto panel's: it goes in `spec-flow-status.md` as F33. W85 is
    withdrawn.
  - **Start command by type:**
    - web: the `dev` script, otherwise `start`, otherwise `preview`, with the repo's manager (pnpm if there is
      `pnpm-lock.yaml`, yarn if there is `yarn.lock`, otherwise npm);
    - expo: `npx expo start`;
    - react-native: `npx react-native run-ios` / `run-android`;
    - flutter: `flutter run`;
    - android: `./gradlew installDebug`;
    - ios: `xcodebuild` for the simulator, and the scheme is chosen by the QA Claude.
  - **Tools that are needed:**
    - always `node`;
    - android: `adb` and `emulator`;
    - ios: `xcrun`;
    - expo, react-native and flutter: at least one of the two mobile ones.
    If something is missing, the response names them all.
  - **The QA panel.** It is opened with a command, splitting the work's panel. Its tmux id is saved in
    `$ATRIL_HOME/qa/<id>.pane`. It «lives» as long as tmux has that panel; if you close it by hand, it is noticed on the
    next query.
  - **adb and emulator** also count if they are in the Android SDK folder (ANDROID_HOME, ANDROID_SDK_ROOT or ~/Library/Android/sdk), not only on the PATH (added when building).
  - **The emulator or the simulator.** If none is running, the QA Claude starts it according to its prompt.
    Decision 2 is corrected.
  - **Screenshots on mobile.** The prompt asks to save them in the folder (with mobile-mcp's tool,
    `adb exec-out screencap` or `xcrun simctl io booted screenshot`). Ceiling: it depends on the agent
    doing it.
  - **No open change.** The prompt names the branch and asks to test what changes with respect to its base.
  - **«Detener QA».** It closes only that panel; the MCP file and the screenshots stay.
  - **How screenshots reach the window.**
    - The window asks `qa.status(id)` (type, whether it lives and screenshots) every 3 s while the section is visible,
      like F22.
    - Screenshots arrive as a data URL, the 12 newest and at most 2 MB each, so no
      `file://` is opened in the window.
  - **Tutorial.** It is mentioned without a criterion, by changing the text of the panel step.

### Pausing an agent (pause-agent, 10 nov 2026)

- Esc to pause, literal text to resume (assumed, 10 nov).
- Only what is working can be paused (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: How is it paused? → A: Esc in the agent's panel, which is how Claude Code interrupts its turn without closing the
  session; Atril marks the work as «en pausa» (assumed). Lost: freezing the process (SIGSTOP), which may
  cut its connection to the API halfway and leave tools hanging.
- Q: How is it resumed? → A: «Reanudar» types «Sigue donde lo dejaste.» and Enter, literally, like N3 (assumed).
- Q: Where? → A: in the work's menu (right click and menu Work → Pause / Resume, ⌘⇧P) and in its
  «Todos» card; the row says «en pausa» (assumed).
- Q: And if the agent needed you? → A: pausing does not change a pending question: it is only offered while it is
  working (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **What «en pausa» is.** A separate mark, not a fourth state. It lives in `$ATRIL_HOME/paused/<session>`
    and survives a restart, because the real Claude stays stopped.
    - With the mark set, that work's effective state is «en pausa». Everything that reads the state
      treats it as stopped: W81's order, F15's editor and the focus pill.
    - The hook does not change it: Claude Code does not fire Stop when interrupted.
  - **What removes it:** only a UserPromptSubmit (what you type or «Reanudar») or moving to needs-you. A
    PreToolUse or PostToolUse that arrives late does not remove it.
  - **Which panel Esc goes to:** the agent's panel whose id the record stores, never a panel split
    with ⌘D.
  - **If Esc does not work.** Named ceiling: if Claude does not stop (a tool that ignores it), the
    mark is removed as soon as another state that is not `working` arrives.
  - **Errors on resuming:** if it is not paused, «Ese agente no está en pausa.»; if the work is no longer
    there, N3's message.
  - **The menu** toggles between «Pausar» and «Reanudar» with ⌘⇧P, which is free.
  - **Test in the window:** row, card and menu go in a separate criterion, W88.
  - **Texts:** «en pausa», «Pausar» and «Reanudar» go through `t()`.

### Cost per work (cost-per-work, 10 nov 2026)

- Local transcripts as the source, no calls (assumed, 10 nov).
- Price table dated in a file (assumed, 10 nov).
- «Estimado a precio de API» (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: Where do the numbers come from? → A: from Claude Code's local transcripts, without calling anything: each
  `assistant` line carries `message.usage` (input, output, cache creation, cache read) and `message.model`. The work's
  main transcript and those of its subagents (`<transcript without .jsonl>/subagents/*.jsonl`) are added up
  (assumed).
- Q: How does Atril know which transcript belongs to each work? → A: the hook stores in each event the path of
  `transcript_path` (documented field) in `$ATRIL_HOME/transcripts/<session>`; only the path, never content
  (assumed).
- Q: Duplicates? → A: Claude Code may write several lines of the same message with the same `usage`: it is
  counted once per `message.id` (assumed).
- Q: Price? → A: official API table cached on 2026-11-03 (claude-api): Fable 5.2 8/40, Opus 5.5 4/20 (cache
  read 0.20), Opus 5 5/25, Sonnet 5.5 2/10 (cache read 0.10), Sonnet 5 2/10, Haiku 5.5 0.10/0.50 $ per million;
  cache write 1.25× the input, cache read the published one or 0.1× the input; an unknown model
  counts tokens and not cost (assumed). Ceiling: prices change; the table lives in a file with its date.
- Q: What is said? → A: «≈ {coste} $ · {tokens} tokens» and the label «estimado a precio de API» (with a
  subscription you do not pay per token) (assumed).
- Q: Where? → A: in the «Todos» card, in the Libretto panel (a line under «Cambio») and in the row's
  title on hover (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **Several transcripts per work.** `transcripts/<session>` stores one path per line; it is added if
    new. The total adds all the paths and their subagents, so what belongs to an earlier transcript is not lost
    on resuming.
  - **What the hook touches.** W92 writes only that file, on any event. W63's «changes nothing» refers
    to the subagents file. add-agent-activity's sentence «the raw payload never goes to disk» is still
    true: only a path is stored.
  - **`<session>`** is the same name as in W62.
  - **Lines without `message.id`.** Each counts once, because there is nothing to deduplicate them with.
  - **The model.** It matches if it is the exact id or the id followed by a date (`-AAAAMMDD`).
  - **Incomplete price.** Cost only adds the models with a price. If any is left without one, «(sin
    precio para {modelo})» is added.
  - **Format.**
    - Cost: «0,42 $», or «< 0,01 $» if it falls short.
    - Tokens: «850», «12,3 k» or «1,2 M».
    - If the total is 0 tokens, nothing is shown.
  - **Reading.** Main stores per file how far it has read and the `message.id`s already seen, and rereads every
    30 s only what was added. It pushes `atril:cost:changed` when the total changes; the window asks
    `atril:cost:get`.
  - **The Libretto panel's line** belongs to flow-status: it goes in F34.
  - **Superseded decisions.** add-agent-activity's «Out: token or cost per workspace» and «Read the whole transcript»
    are superseded by this change.

### History (work-history, 10 nov 2026)

- On removal, not on landing (assumed, 10 nov).
- 200 on disk, 20 in view (assumed, 10 nov).
- Folded section in Work (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: When does a work enter the history? → A: on removing it successfully (W10/W90): it is when it stops being «en
  marcha» (assumed). Landed and abandoned ones enter alike; the stage it reached tells them apart.
- Q: What is stored? → A: one line in `$ATRIL_HOME/history.jsonl`: branch, repo, Jira key if it had one, mode,
  Libretto change and stage reached, opened (new `createdAt` field in the record; old ones do not
  have it) and closed, and the cost (W93) at that moment; never content from transcripts or the repo (assumed).
- Q: Where is it seen? → A: a foldable section «Terminados» under «Trabajo en marcha», folded by default, with the last 20:
  branch, repo, stage («Aterrizado», «Construir»…), «duró {d}» when there is `createdAt`, the cost and «hace
  {n} d» (assumed).
- Q: Size? → A: the file stores the last 200; the view shows 20 (assumed).

- Q: (spec reviewer) Slacks → A, all (assumed):
  - **Stage and change.** Main calls `stageOf` (flow-status code, read-only) **before** removing the
    work. The stages are the usual ones: Entrada, Spec, Plan, Construir, Terminado, Aterrizado and «sin
    Libretto».
  - **Order of things.** Stage and cost are captured, the work is removed and, only if removing it goes well, the line is
    added. If the history cannot be written, the work is removed anyway.
  - **Review sessions.** They do not enter.
  - **How many are stored.** The last 200 by write order, trimming after adding. Writes are
    queued, one by one, with a temp file and rename like W80.
  - **Formats:**
    - «duró»: «< 1 min», «{m} min», «{h} h {m} min» or «{d} d {h} h».
    - Age: «hoy» if it is the same calendar day, otherwise «hace {n} d».
    - Cost: W94's short form, «≈ 0,42 $ · 850 tokens», without the label and nothing if it is 0 tokens.
  - **The section.** The header counts all the lines of the file. If there are none, the section does not appear. The
    window asks for it on load (`atril:history:list`) and main notifies on adding (`atril:history:changed`).
  - **The MR and the report** are out; the sentence of the reading that named them is superseded.

### First steps (first-run-setup, 10 nov 2026)

- A card in the empty Work view, not a modal wizard (assumed, 10 nov).
- Jira and forge are optional (assumed, 10 nov).
- Tutorial first, card afterwards (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: What does a newcomer see? → A: in Work, while there are no workspaces, a «Primeros pasos» card in place of the
  current empty state, with five steps that tick themselves by reading the real state (assumed):
  1. «Herramientas listas» — the doctor reports no problems (W21); otherwise «Instalar» opens its notice (W70/W71).
  2. «Añade un repo» — at least one repo registered; button to Ajustes → Repos.
  3. «Conecta Jira» (optional) — token saved (S5); button to Ajustes → Conexiones.
  4. «Conecta GitHub o GitLab» (optional) — a forge saved; same button.
  5. «Abre tu primer trabajo» — button «Nuevo trabajo».
- Q: When does it go away? → A: when there is at least one workspace, or when «Ya lo tengo» is pressed; remembered in
  the UI state (`setupDismissed`) (assumed).
- Q: And the tutorial? → A: unchanged (W23): the tutorial explains; the card leaves the app ready. The tutorial goes
  first; the card appears when it is closed (assumed).
- Q: Optional steps? → A: Jira and forge are marked «opcional» and do not prevent finishing (assumed).

- Q: (spec reviewer) Gaps → A, all (assumed):
  - **When it shows.** While there is no workspace in the list (stopped ones count too; corrected at build time), the history (W96) is empty and
    `setupDismissed` does not exist. Someone who has already worked never sees it again.
  - **Step 5** is just its «Nuevo trabajo» button. It is never shown ticked, because the card goes away as soon as there is
    a workspace.
  - **Step 1** is done when git, tmux and claude have no problem; jira belongs to step 3, which is optional.
    While the doctor's report is on its way, the step says «Comprobando…». Its button opens the list of the tools
    notice (W32), where «Instalar» is.
  - **Step 4** is done with any saved forge, GitHub or GitLab.
  - **The tutorial.** While it is open, on first launch or from Help, the card is not shown; it appears when the
    tutorial is closed. W23 and W24 do not change.
  - **«Ya lo tengo»** saves `setupDismissed` in `ui.json`, validated like `tutorialSeen`, and is remembered across
    restarts.
  - **The real state** comes from calls that already exist and expose no tokens: `doctor()`, `repos.list()`,
    `settings.jira.status()` and `settings.forge.status(forge)`, all with their `saved`.
  - **The Ajustes buttons** use the navigation M35 already uses («Ajustes → Repos»).
  - **The photo** is taken with `ATRIL_SNAPSHOT_VIEW=work`, an empty `ATRIL_HOME` and `tutorialSeen: true`.

### Packaging (package-and-sign, 10 nov 2026)

- arm64 only (assumed, 11 nov).
- Identity from `ATRIL_SIGN_IDENTITY`, otherwise ad-hoc (assumed, 11 nov).
- No notarisation and no auto-update (assumed, 11 nov; research of 10 nov).
- The session does not build; Pau does (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `electron-builder.yml` + `CSC_NAME` | cannot express «otherwise ad-hoc» without macros; a test cannot see the fallback |
| electron-forge | more pieces (makers, plugins) for the same `.dmg` |
| building here to test it | CLAUDE.md forbids it |

#### Decision log, answers as given (2026-11-10)
- Q: With what? → A: `electron-builder` as a development dependency (pinned version), configuration in
  `electron-builder.config.cjs` (JS, so that the identity falls back to ad-hoc without YAML macros); a new dependency is needed because there is no packager (assumed).
- Q: What comes out? → A: a `.dmg` and a `.zip` for Apple Silicon (arm64); not x64 (assumed).
- Q: Signing? → A: the research of 10 nov: the person's own Keychain certificate if `ATRIL_SIGN_IDENTITY` is
  set (e.g. «Atril Local»), otherwise an ad-hoc signature (`"-"`); `hardenedRuntime: true` with `allow-jit`,
  `allow-unsigned-executable-memory` and `disable-library-validation` in `build/entitlements.mac.plist`; no
  notarisation (no Apple account) (assumed).
- Q: Who builds it? → A: the person, with `pnpm dist`; this session does not build (CLAUDE.md: never `pnpm build`),
  so the proof is the configuration, and the manual check is written down (assumed).
- Q: Resources? → A: `resources/` (Libretto, hook, summary) goes inside the package as `extraResources`; `paths.ts`
  already tells packaged from unpackaged (assumed; the builder checks it).
- Q: Instructions? → A: `bocetos/instalar.html`: build, sign with your own certificate, open it the first time
  («Abrir igualmente» in Privacidad y seguridad since Sequoia), and the 99 $/year route if it is ever shared (assumed).


- Q: Where does the ad-hoc fallback live? → A: in `electron-builder.config.cjs` itself:
  `identity: process.env.ATRIL_SIGN_IDENTITY || '-'`; the test loads it with and without the variable (assumed).
- Q: `resources/` flat or in a folder? → A: flat, `{ from: 'resources', to: '.' }`, as `paths.ts` expects
  (`<resourcesPath>/claude-hook.mjs`, `<resourcesPath>/libretto/`) (assumed).
- Q: node-pty? → A: `asarUnpack` of `node_modules/node-pty/**`, `npmRebuild: true`, and `files` limited to `out/**` and
  `package.json`; `dist` = `electron-vite build && electron-builder --mac` (assumed).
- Q: What does the test prove? → A: the text of the configuration, nothing more; that the `.dmg` starts, opens terminals and
  finds the hook is checked by Pau by hand (a «sin probar» entry) (assumed).
- Q: Pinned? → A: exact version, no `^` (`26.18.0`, from 20 Oct) (assumed).
- Q: Owner of the new files? → A: workspaces; its `Governs:` adds `electron-builder.config.cjs` and `build/**`
  (assumed).
- Q: Photo and sketch? → A: there is no new screen: novedades gets its section without a photo and the sketch does not change (assumed).
- Q: Another Mac? → A: out of scope; the page explains «Abrir igualmente» and the own certificate, without promising it (assumed).

### Libretto (libretto-view, 10 nov 2026)

- Read from disk, do not ask Claude (assumed, 11 nov).
- Queue without a model, with the `/libretto-queue` template (assumed, 11 nov).
- Start = Atril does step 3 of `/libretto-next` and enters `write-spec` (assumed, 11 nov).
- Its own «Libretto» screen (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| launching `/libretto-queue` in a Claude | spends quota to write a file with a fixed template |
| the queue inside Work | Work is what is running; the queue is per repo and is not work yet |

#### Decision log, answers as given (2026-11-10)
- Q: Where? → A: a new «Libretto» screen in the sidebar (and in ⌘K), with a selector of registered repos,
  remembered as the last one used (assumed).
- Q: Do `/libretto-status` and the queue call Claude? → A: no: Atril reads the repo's `.agents/changes/*/proposal.md` with what
  already exists (`changeFolders`, `readChecklist`); zero quota (assumed).
- Q: What is «queued»? → A: a folder whose `proposal.md` carries a line `Queued: <ISO date>`; oldest
  first, with its name, date and the first non-empty line of `## Reading` (assumed).
- Q: And «in progress»? → A: any other change folder: its name and «{closed}/{total}» boxes with the first
  open one, or «sin checklist» (assumed).
- Q: Does queueing call Claude? → A: no: it does what `/libretto-queue` does in its steps 2–3, without a model: name from the text
  (lower case, no accents, hyphens, max 40), `proposal.md` with the command's template and the literal request as a
  quote, and a `git commit` of only that file with `docs(queue): capture <name>` on the repo's current branch (assumed).
- Q: Repeated name? → A: suffix `-2`, `-3`… (assumed).
- Q: Repo without `.agents/changes/`? → A: the screen says «Este repo no usa Libretto» and does not offer to queue, just as
  `/libretto-queue` refuses (assumed). «Iniciar Libretto» is another ★ idea.
- Q: «Empezar»? → A: opens a new workspace (`openWorktree`) on branch `feat/<name>` with the first message
  `/libretto:libretto-next <name>`; the command removes `Queued:` and follows the flow (assumed). If Libretto tries another
  branch inside the worktree, it goes to «sin probar».
- Q: Does it refresh itself? (see below) → A: on entering, on changing repo and after queueing or starting; «Actualizar» button (assumed).

- Q: `libretto-next` does not accept a name, asks which one and does `checkout -b`: how is a start made? → A: Atril does step 3
  of the command itself: it opens the workspace on `feat/<name>` (that is the branch), removes the `Queued:` line from the `proposal.md` of
  that worktree and commits it there (`docs(queue): start <name>`); and the first message is step 4,
  `/libretto:write-spec <name>`. Just like `/libretto-next`, without its question: the click already chose (assumed).
- Q: Which tree is read? → A: the repo's checkout; a queued idea whose branch `feat/<name>` already exists is shown
  «Empezada · feat/<name>» without «Empezar» (assumed).
- Q: Repos without a worktree (in-place)? → A: they work; if `openWorktree` returns an error, it is shown under the idea and nothing is
  committed (assumed).
- Q: Name? → A: from the first line of the text: lower case, no accents, anything non-alphanumeric to a hyphen, no hyphens
  at the edges, cut to 40 counting the `-N` suffix; if it ends up empty, `idea` (assumed).
- Q: If the commit fails? → A: the written folder is deleted and the error is shown (assumed).
- Q: Date? → A: local (assumed).
- Q: What is the `Queued:` line? → A: `Queued: YYYY-MM-DD` alone on its line, before the first `## `; ties broken by
  name (assumed).
- Q: What shows as in progress? → A: every folder that is not queued, with or without `proposal.md`; those with all boxes
  closed say «Lista para aterrizar» (assumed).

### Question card (ask-card, 10 nov 2026)

- Question and answers inside the row's card (assumed, 11 nov).
- «Otros cambios» is replaced by a link to Libretto (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| leave the chips and separate them with a margin | still does not say which row they belong to |
| question in a modal | breaks the «without leaving what you are doing» of quick replies |
| explain «Otros cambios» with a subtitle | still has no action; Libretto already shows those changes meaningfully |

#### Decision log, answers as given (2026-11-10)
- Q: What does it look like? → A: the row and the question form a single card: the row loses its bottom corners and
  its border takes the «needs you» colour; below it, attached, the whole question (uncut) and one answer per row
  with its number (1, 2, 3…), like Claude Code's selector; very softly tinted background with `--you`. Sketch 10
  already shows it (assumed).
- Q: The row's truncated activity line? → A: while the card is there it is not repeated: the question goes whole
  inside (assumed).
- Q: In «Todos»? → A: the same, inside its card (assumed).
- Q: Keyboard? → A: the numbers are drawing only; the answers remain buttons with Tab/Enter (assumed).
- Q: «Otros cambios»? → A: it is the rest of the folders in `.agents/changes/`, without context and without action. The
  section is removed; in its place a line «{n} cambios más en este repo → Libretto» that opens the Libretto screen with that
  repo chosen (assumed).

- Q: «Whole» from where? → A: the activity line as the hook stores it (already cut to 200 in
  `summarise.mjs`); in the card only the CSS ellipsis is removed. Nothing changes in main (assumed).
- Q: Where is it tested that the row does not repeat the line? → A: in `quickreplies.test.ts`, mounting `WorkspaceList`, as
  that test already does today (the builder checks it); when it stops being needs-you the line returns in the same render
  (assumed).
- Q: Todos? → A: W82 is amended here: in «Todos» the card sits right under the card's button, outside it, and
  the button does not repeat the truncated line; its proof stays in `overview.test.ts` (assumed).
- Q: Contrast of what? → A: the question text and active labels over `--ask-bg`; the numbers (`aria-hidden`),
  the border and what is disabled are left out. The tint is a `--ask-bg` token per theme and palette (all four: original
  light and dark, Grafito light and dark), without `color-mix`, so that the test reads the same thing that is painted (assumed).
- Q: Libretto with which repo? → A: «Ver en Libretto» saves that repo as the chosen one (W104) and switches screen; the
  count is `flow.others.length` (assumed).
- Q: Line or button? → A: text «{n} cambios más en este repo» and a button «Ver en Libretto» (assumed). The saved
  `flow-others` fold is ignored (assumed).

### Managing the queue (queue-manage, 10 nov 2026)

- Only queued ideas, not started ones (assumed, 11 nov).
- Moving to Jira = create and delete the idea; Jira rules (assumed, 11 nov).
- Commits with pathspec, like W101 (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| store the Jira key in the proposal and keep the idea | `/libretto-queue`: with a key, the tracker is the source; two copies drift apart |
| delete without confirming | losing an idea with one click |
| open `proposal.md` in the editor | the idea is only its request; editing the whole file invites breaking the template |

#### Decision log, answers as given (2026-11-10)
- Q: What is edited? → A: the literal request of a queued idea: «Editar» swaps the row for a box with that text;
  «Guardar» rewrites `## The ask, verbatim` (quote line by line) and commits only that file as
  `docs(queue): edit <name>`; the name does not change (assumed).
- Q: Delete? → A: «Borrar» asks for confirmation in the row itself («¿Borrar <name>?» Sí / No) and does `git rm -r` of the
  folder and a commit of only that path, `docs(queue): drop <name>` (assumed).
- Q: Only queued? → A: yes; a «Empezada» idea or a change in progress cannot be edited or deleted from here (assumed).
- Q: Move to Jira? → A: «Pasar a Jira» creates an issue of type «Task» (or the project's first non-subtask type) in the
  project of the board chosen in Ajustes (S-board), with summary = first line of the request
  (max 255) and description = the whole request; then it deletes the idea like «Borrar», with
  `docs(queue): <KEY> en Jira, <name>`, because `/libretto-queue` says a key makes the tracker the source of
  truth. The row says «Creada <KEY>» and the task shows up in Tareas (assumed).
- Q: Without Jira connected or without a board? → A: the button does not show; if Jira fails, the error shows in the row and the idea
  stays (assumed).
- Q: The empty text under the idea? → A: `queueIdea` writes the first line of the request in `## Reading`, and the
  reading uses the first line of the request when `## Reading` is empty (ideas already written) (assumed).

- Q: «Queued» for edit/delete/Jira? → A: a `Queued:` line and no `feat/<name>` branch; a started idea is rejected
  (assumed).
- Q: «First line»? → A: the text without the quote's `> ` (assumed). W101 and W100 are amended here, there is no W109.
- Q: A name arriving over IPC? → A: the same `SAFE_NAME` without `..` as `startQueued`; if it is not valid, error and nothing is touched
  (assumed).
- Q: Untracked files in the folder? → A: `git rm -r` and then `rm -rf` of the folder; the commit still carries only
  that path (assumed).
- Q: Credentials and board? → A: main passes `savedJira()` and the saved board (what `JiraSettingsStatus.board` gives)
  to `ideaToJira`; the renderer shows «Pasar a Jira» if `atril:settings:jira` (or the IPC that already gives that state) returns
  `saved` and `board` (assumed).
- Q: Jira creates and the delete fails? → A: `{ key, error }` is returned; the row says «Creada {KEY}» and the error, and stops
  offering «Pasar a Jira» while the screen stays open (assumed). Ceiling: on returning to the screen, the button
  comes back; if it is annoying, write `Tracker: <KEY>` in the idea.
- Q: While waiting? → A: that row's buttons are disabled until the answer (assumed).
- Q: Keyboard? → A: everything is buttons; when asking for confirmation focus goes to «No» (assumed).
- Q: Screen design (Pau: «more organic, seeing the repos»)? → A: that of sketch 10: repo cards with
  their accounts instead of the dropdown, an «Apunta una idea…» line that grows at the top, «En cola N» and «En curso N», the
  date inside the idea's line and the actions in grey always visible; column of 760 px at most
  (assumed).

### Quiet header (quiet-header, 11 nov 2026)

- Cost hidden, calculation kept (assumed, 11 nov).
- Focus also as an icon button in the header (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a «show cost» setting | Pau said he is not interested; a setting for nobody is code for nobody |
| also delete the calculation | more diff and W95 keeps it; it gets deleted if nobody misses it |

#### Decision log, answers as given (2026-11-11)
- Q: What does the header look like? → A: that of sketch 10: at the top a small «{repo} · {agente}»; below it the branch and, beside it,
  the state as text with its icon (the same as the row's, no pill); on the right, together and centred, «Uno |
  Todos» and a round icon-only button «Modo foco» (title «Modo foco (⌘⇧F)») that does the same as the menu (assumed).
- Q: Cost? → A: out of sight everywhere: row (title), «Todos» card, Libretto panel and
  «Terminados». main's calculation (W93) and the total in the history (W95) stay: they are not seen and do not cost
  a call (assumed). Ceiling: if nobody asks for it within a month, delete W93 and `cost.ts`.

- Q: What state and from where? → A: the same text and icon as the list row (`LABEL[state]` of
  `WorkspaceList`), only in «Uno». In «Todos» the header says «Todos los agentes» and there is no single state (assumed).
- Q: The button in «Todos»? → A: it does not show; in «Uno» it always shows, and with no workspace chosen it is disabled like the menu
  (assumed).
- Q: Name while in focus? → A: always «Modo foco», with `aria-pressed` true while it is active (assumed).
- Q: Cost tests? → A: the cases are renamed to what they test now and the `Proof:` names them; each view is
  tested separately, checking that there is no «$», «≈» or «tokens» (assumed). The renderer's `cost.ts` is deleted if nothing outside
  its tests uses it (assumed).
- Q: Does the history say «Coste: la forma corta de W94»? → A: superseded by amended W96; the total stays in the
  file (W95) without being shown (assumed).

### QA screen (qa-screen, 11 nov 2026)

- QA as its own screen (Pau, 11 nov).
- Report per criterion, option A of `bocetos/qa-propuestas.html` (Pau, 11 nov).
- The QA agent writes `report.json`; main validates it (assumed, 11 nov).
- Bug to Jira or to the agent, always on press (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| parse what the agent says in its terminal | fragile; a file with a shape is checkable |
| our own test runner (generated Playwright tests) | another engine; the QA agent already drives the browser |

#### Decision log, answers as given (2026-11-11)
- Q: Where? → A: a «QA» screen in the bar, between Libretto and Avisos (and in ⌘K); at the top, cards of the live workspaces
  with what W83 detected («App web», «Android», «sin detectar»); Libretto's panel no longer has the QA
  section (assumed).
- Q: Where do the criteria come from? → A: from the `## Verification criteria` of the workspace's change in progress (its ids and
  text, the way F36 finds the change) (assumed).
- Q: Where do the results come from? → A: the QA agent's prompt (W84) also asks it to write
  `$ATRIL_HOME/qa/<id>/report.json` when it finishes each criterion: `{ "criteria": [{ "id", "status":
  "pass"|"fail"|"untested", "note", "steps": [{ "text", "ms"?, "shot"? }] }] }`, `shot` being the name of a screenshot in
  its folder. main reads it every 3 s while the screen is open, like F33 (assumed).
- Q: Trust the file? → A: it is text from a model: main validates it (ids that exist in the change, statuses from the
  list, texts cut to 400, 30 steps at most, `shot` only names from its folder with no `/` or `..`); anything that is not
  valid is ignored, never executed or painted as HTML (assumed).
- Q: «Ver cómo»? → A: a modal with the criterion's steps (text and duration), its screenshots in a strip and the selected one
  large; the step that failed marked (assumed).
- Q: «Probar este» and «Reprobar todo»? → A: if the QA panel is alive, Atril writes into it «Prueba solo el criterio
  {id}: {texto}. Actualiza report.json.» (or «Prueba otra vez todos los criterios…»); if not, it launches QA (W84) with that
  request at the end of the prompt. The criterion goes to «Probando…» until the report changes it (assumed).
- Q: «Marcar como bug»? → A: a pre-filled form (title «QA {rama}: {nota}», the steps, the environment: target,
  branch and commit, and the criterion) with «Crear en Jira» (like W108, into the Ajustes board's project; shows if Jira is
  saved with a board) and «Pasar al agente del trabajo» (writes the bug into the workspace agent's panel, W75-like);
  you edit it before sending (assumed).

- Q: What is a criterion? → A: each line under `## Verification criteria` that starts with a bold id
  (`- **W12**`); id and text up to its `Proof:`. No change, no such section or no ids: «Este trabajo no tiene criterios
  que probar» (assumed).
- Q: Repeated or missing ids in the report? → A: the last entry wins; a criterion that is not there is «Sin probar»
  (assumed).
- Q: Screenshots without a criterion? → A: still visible: «Todas las capturas», the 12 newest, each at most 2 MB,
  as data URLs (today's F33 limits) (assumed).
- Q: When does «Probando…» end? → A: the renderer keeps it; it ends when the report carries an entry for that id
  written after the request (even if it repeats the status), when the QA panel dies, or after 5 min (it returns to the
  previous state) (assumed).
- Q: Writing into a panel that is working? → A: Claude Code queues what is typed while it works; it is written
  anyway (assumed).
- Q: If W84 refuses on launch? → A: the error shows under the button and nobody goes to «Probando…» (assumed).
- Q: Several lines to the agent? → A: they are pasted with `tmux load-buffer` + `paste-buffer -p` (bracketed paste: line
  breaks do not submit) and then Enter (assumed).
- Q: Jira? → A: a function `createIssue(creds, board, summary, description)` is extracted from `ideaToJira`; `ideaToJira`
  uses it and then removes the idea (W108 unchanged); QA only creates (assumed).
- Q: The prompt? → A: `qaPrompt` adds the path of `report.json`, its shape, the list of criteria (id and text) and that it
  rewrites it whole after each criterion (assumed).

### QA: where it is tested (qa-targets, 11 nov 2026)

- (11 nov, Pau) Engines: iOS `xcrun mcpbridge` + mobile-mcp for tapping; Android mobile-mcp with the person's emulator; Chrome with Playwright; Safari with Playwright WebKit (assumed).
- (11 nov, Pau) One device per workspace, reserved while its QA is alive; the reservation expires by itself when its pane is gone.
- (11 nov, Pau) Errors: what happened, what you cannot do, a button with the fix; detail folded.
- (11 nov) Fixes are fixed names that main translates into an action; the window never sends a command or a URL (like W21).
- (11 nov) `.atril/qa.json` rules over what was detected; «Elegir a mano» is added as one more tab.

#### Decision log, answers as given (2026-11-11)
- Q: Engine per platform? → A: iOS with Apple's official MCP `xcrun mcpbridge` (Xcode 26.3+), simctl or mobile-mcp if tapping is needed; Android with the person's SDK emulator through `emulator`/`adb`, via mobile-mcp; web Chrome with Playwright and Safari with WebKit.
- Q: Detection? → A: it says why; several platforms as tabs remembered per repo; monorepos at 2 levels; «Elegir a mano» saved per repo and optional `.atril/qa.json`; «No sé cómo abrir este proyecto» if there is nothing.
- Q: Errors? → A: none loose: what happened, what you cannot do and a button that fixes it; technical detail in «Ver detalle» (`bocetos/errores.html`).
- Q: Several QAs at once? → A: one simulator or emulator per workspace, reserved until it is released, like Simlock.
- Q: Safari with which MCP? → A: Playwright MCP with `--browser webkit`, Safari's engine; there is no official Safari MCP that can be installed without signing anything (assumed: if an official one appears, only `mcpConfig` changes).
- Q: How many tabs does an RN/Expo/Flutter project give? → A: Android and iOS, one per platform that has a folder (`android/`, `ios/`) or, in Expo, both (assumed).
- Q: Which emulator does it reserve? → A: the first one in the person's list that has no other workspace with its QA alive; it never creates one without being asked (assumed).

### Clear errors (plain-errors, 11 nov 2026)

- A read error that the user cannot read as a sentence is a loose error (Pau's rule, 11 nov, `bocetos/errores.html`): what happened, what you cannot do, a button, and the code folded in «Ver detalle». Here it applies to the footer, the doctor and Ajustes.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The `Problem` box in the footer | takes four lines in a one-line bar; covers the terminal |
| Map the error in the window from the sentence | the sentence is already translated; main knows the cause |

#### Decision log, answers as given (2026-11-11)
- Q: (work review) `boxes.test.ts` changed outside the contract → A: yes, on purpose: it looked for the list of boxes without waiting for it and failed 1 time in 2 in the suite; now it waits with `findByRole`, same check (assumed).
- Q: (cold review) And a 401 after a good read? → A: W37 rules: the last values stay with their age (assumed).
- Q: (cold review) Which Jira errors are «does not respond»? → A: only those thrown by `fetch`; HTTP statuses and a mistyped address keep their sentence; the timeout says «Jira no ha respondido en 10 s.» (assumed).
- Q: What does an error look like in the footer, which is a single line? → A: the sentence and a button on the same line, and «Ver detalle» folded beside it; no big `Problem` box (assumed: if Pau wants the box, it fits above the footer).
- Q: What fixes a keychain or token failure? → A: «Abrir Claude Code», which opens Terminal with `claude` (the person logs in there); everything else, «Volver a comprobar» (assumed).
- Q: How long does the doctor wait? → A: 5 s per tool, as finding 2 proposed (assumed).

### Shell PATH (login-path, 11 nov 2026)

- A Mac app opened from the Finder does not have the shell's PATH (already decided for the hook, which uses Atril's Electron as Node): Atril asks the login shell for it at startup, once, before checking tools.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Fixed folders only | anyone who installs with asdf, nvm or in another folder is left out |
| The `fix-path`/`shell-env` package | a dependency for ten lines |

#### Decision log, answers as given (2026-11-11)
- Q: Why is `claude` missing if it is installed? → A: (checked) it is in `~/.local/bin`; an app opened from the Dock or the Finder inherits `/usr/bin:/bin:/usr/sbin:/sbin` and Atril never extends it.
- Q: Where does the good PATH come from? → A: from the person's interactive login shell (`$SHELL -ilc`), which reads `.zprofile` and `.zshrc`, with a 3 s cap; behind it, `~/.local/bin`, `/opt/homebrew/bin` and `/usr/local/bin` in case the shell does not answer (assumed).

### Copy with changes (dirty-copy, 11 nov 2026)

- A refusal when opening a workspace brings its fix when there is one that does not touch the person's work: here, a worktree for this time.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Stash on the person's behalf | touches their changes without asking |
| Change the repo's mode to worktree | decides for them forever; the repo works in its own copy for a reason (e.g. an unversioned .env) |

#### Decision log, answers as given (2026-11-11)
- Q: What fix does a dirty copy in an in-place repo offer? → A: «Usar un worktree esta vez»: opens the workspace in a separate folder and your copy, with its changes, is not touched; the repo's mode does not change (assumed).
- Q: And the second workspace in an in-place repo (W7)? → A: the same button (assumed).
- Q: What goes in «Ver detalle»? → A: the lines of `git status --porcelain` (up to 20) and why the repo works in your copy (assumed).

### Opening and closing without raw errors (ws-errors, 11 nov 2026)

- A git or tmux failure never shows raw in the sentence: a sentence per step, folded output and «Abrir en Terminal» in that folder.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Send the path from the window | the window cannot be trusted; main already knows the path by id |
| Native `confirm()` | a system dialog for one row; the question in the row covers nothing |

#### Decision log, answers as given (2026-11-11)
- Q: (builder) How does «Usar un worktree esta vez» arrive from Jira's «Empezar»? → A: `StartRequest.worktree`, which `jira/start.ts` passes only if it is `true`; no test of its own for the Jira dialog (assumed).
- Q: (builder) `Problem` without a fix → A: `fix`/`onFix` optional and «Ver detalle» only with detail; «No hay ningún repo» carries no button (assumed).
- Q: (cold review) And if git fails after stopping the agent? → A: the record stays and the sentence says the agent is already stopped; it is not reordered (assumed: `git worktree remove` on a folder with the agent alive would be worse).
- Q: (cold review) Does a failing `git status` offer to forget? → A: only if the folder does not exist; if it exists, «Abrir en Terminal» (assumed).
- Q: (breaking the app, finding 1) Does forgetting leave the branch locked by the worktree? → A: `git worktree prune` in the repo, which only deletes entries whose folder is already gone (assumed).
- Q: Which button fixes a git failure on open or close? → A: «Abrir en Terminal», which opens Terminal in the folder with `git status`; the window sends the repo's or workspace's id, never a path (assumed).
- Q: And if the workspace's folder is no longer a repo or does not exist? → A: «Quitar de la lista igualmente»: closes its tmux session, deletes the record and its files, runs no git and writes no history (assumed).
- Q: When is «Quitar» confirmed? → A: only with the session alive, in the row itself; a stopped workspace is removed on the first click (assumed).

### Model and effort (model-pick, 11 nov 2026)

- Atril suggests model and effort with fixed rules and their reason; it never changes them on the person's behalf.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Ask Claude which model to use | spends quota on every workspace, and the rule is no automatic calls |
| Apply the suggestion by itself | decides for the person; the article says measure before changing |

#### Decision log, answers as given (2026-11-11)
- Q: (builder) `suggest.ts`, `SuggestLine.tsx` and the dialogs live under work-inbox's `Governs:` → A: the criteria stay in workspaces, which already governs the model and the command (W34); the shared line is a window piece (assumed).
- Q: (builder) What does the suggestion look like? → A: «Sugerido: Sonnet · Medio. {porqué} [Usar]», in a grey line (assumed).
- Q: (cold review) What text does the suggestion look at in «Empezar»? → A: the summary and the Jira type (assumed).
- Q: (cold review) An odd effort over IPC? → A: rejected in main like an odd model (assumed).
- Q: Is the suggestion applied by itself? → A: no: it shows under the model with its reason and a «Usar» button; the person decides (assumed, like the MR score of 540: the person decides).
- Q: What does the suggestion come from? → A: fixed rules over the text and the Jira type, without calling Claude (CLAUDE.md: no automatic calls) (assumed).
- Q: Which effort levels? → A: Por defecto, bajo, medio, alto and muy alto (`xhigh`); `max` stays out of the selector (assumed: it is expensive and the article does not recommend it to start with).

### Reopening (reopen-work, 11 nov 2026)

- A stopped workspace is resumed with `claude --continue` in its folder; more effort is one level up, never another model.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `claude --resume <id>` with the stored session id | Atril does not store the conversation id; `--continue` takes the latest one in that folder, which is the workspace's |
| Open a new workspace on the same branch | loses the conversation and clashes with the branch that already exists |

#### Decision log, answers as given (2026-11-11)
- Q: (test in the real app) when tmux is killed, `term:resize` reaches a dead client, node-pty throws EBADF and Electron blocks the app with «A JavaScript error occurred in the main process» → A: fixed here (W149): the dead client is forgotten and nothing in the terminal throws.
- Q: (cold review) And auto mode? → A: its `auto/<session>` mark survives the dead session (only `dropFiles` deletes it): reopening does not touch it.
- Q: (cold review) And workspaces opened with a custom `argv`? → A: `input.argv` is used only by tests; every real workspace comes from `agentArgv`, and reopening uses `agentArgv`.
- Q: (cold review) `--continue` without a conversation? → A: only added if Atril has a transcript of the workspace noted (`transcripts/<session>`); otherwise it starts from scratch (assumed).
- Q: (cold review) A live session with a dead agent (W16)? → A: it is reopened too: that session is closed first (assumed).
- Q: (cold review) order with `model-pick` → A: this branch comes from landed `model-pick`; `--continue` goes after `--plugin-dir`, before `--model` and `--effort`.
- Q: How is it relaunched? → A: a new tmux session with the same id, in the same folder, with `claude --continue` (the latest conversation in that folder), the same model, effort and auto mode (assumed).
- Q: What is «more effort»? → A: one level above the stored one: default or medium → high, low → medium, high → very high; with very high it is not offered (assumed, from the article).
- Q: Is it offered with the agent alive? → A: no: restarting an agent that is working cuts what it is doing; only with the session dead (assumed).

### Damaged state files (state-files, 11 nov 2026)

- A damaged state file blocks state changes, not the app: what is happening and how to reach the file is shown, and nothing is overwritten.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Automatic `.bak` copy and «Restaurar copia» | Atril has no copies today; inventing them is another feature with its own failures |
| Treat the damaged file as empty | it is exactly what happens today: the next write erases all the workspaces |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) Who reads the files? → A: a new module `src/main/state.ts` with a strict reader for both; `workspaces.ts` and `repos.ts` drop their own readers. Every write to either file reads first with it, so none writes over a damaged one (assumed).
- Q: (cold review) A file that exists but cannot be read (permissions, a folder)? → A: counts as damaged, with its code in the detail (assumed).
- Q: (cold review) order with `reopen-work` → A: this branch comes from landed `reopen-work`; `reopenWorkspace` goes through the same reader.
- Q: What fix is offered for a damaged file? → A: «Mostrar en Finder» (the file selected); Atril does not rewrite or delete it on its own, and does not invent a copy it does not have (assumed).
- Q: What counts as «wrong shape»? → A: `workspaces` or `repos` that is not a list, or an entry without a text `id`, `path` (and `branch`, `session` for workspaces) (assumed).
- Q: And a damaged `ui.json` (finding 14)? → A: out of scope: it only repeats the tutorial, nothing is lost (assumed).

### Libretto models (libretto-models, 11 nov 2026)

- Atril pins the model of the Libretto subagents that only read and give opinions; a model that Libretto brings rules. The copy in `resources/libretto/` is Libretto `171db90` plus those `model:` lines; nothing else differs.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Edit `resources/libretto` by hand | the next packaging erases it |
| `CLAUDE_CODE_SUBAGENT_MODEL=sonnet` when launching the agent | would also move subagents that edit code |
| Haiku for all reviewers | the article reserves Haiku for what is checked cheaply (searching, reading logs); reviewing is judgement |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) What is «already has a model»? → A: a frontmatter line that starts with `model:`; an agent in the list with no frontmatter (`---` at the start) is left as is (assumed).
- Q: (cold review) How is the current copy rewritten? → A: by applying `pinModels` to `resources/libretto/agents/*.md` as they are, without re-packaging from the Libretto repo: the copied version remains `171db90`.
- Q: (cold review) And the spec that says the copy is `171db90`? → A: it now says «`171db90` plus Atril's `model:` lines».
- Q: Where is the Libretto subagents' model pinned? → A: when packaging Libretto into Atril (`scripts/bundle-libretto.mjs`), not in the hand copy: the copy is regenerated and would lose the change (assumed).
- Q: Which ones? → A: those that read and give opinions without editing code — `converge-reader`, `review-lens-reliability`, `review-lens-security`, `spec-reviewer`, `work-reviewer` — go to `sonnet`; those that already carry a Libretto model keep it (`review-lens-design: sonnet`, `review-lens-intent` and `review-lens-tests: haiku`); `spec-writer` writes the contract and stays on the session's model (assumed).

### Broken repos (repo-gone, 11 nov 2026)

- A broken repo looks broken and is fixed from Ajustes; broken git is called that, never a bad branch name.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Delete the broken repo automatically | decides for the person; it may be a disconnected disk |
| Blame the name unless git is missing (127) | Xcode's note exits with code 1 and would keep blaming the name |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) What goes first, the branch name or the repo's health? → A: the name (W6), unless git is broken (W156); then the health, before any git that writes (assumed).
- Q: (cold review) What health does a repo with broken git have? → A: `ok`: only «not a git repository» in stderr gives `not-git`; broken git is reported on use (W156) (assumed).
- Q: (cold review) Where do «Abrir Ajustes» and «Instalar herramientas de Xcode» work? → A: in the workspace row, the new-workspace and Empezar dialogs, the reopen bar and the sidebar; `WorkFix` gains `'settings'` and `'git'` (assumed).
- Q: How do we know git is broken and not that the name is bad? → A: (checked) an invalid name exits with code 128 and «is not a valid branch name» in stderr; missing git gives 127 and Xcode's note, code 1 with «xcode-select». Only the first blames the name (assumed).
- Q: What buttons does a broken repo have in Ajustes? → A: «Buscar la carpeta…» (picks another folder and saves it with the same id if it is a git repo) and «Quitar el repo» (removes it from `repos.json`, never touches the folder; it refuses if a workspace of that repo is open) (assumed).
- Q: «Quitar el repo» for healthy repos too? → A: yes, on every row: today there is no way to remove a repo from the app (assumed).
- Q: (at build time) And if `check-ref-format` fails without «is not a valid branch name» or broken git? → A: «git no ha podido comprobar el nombre {branch}.» with its output folded and «Abrir en Terminal»; it never blames the name (assumed).
- Q: (at build time) `lstat` or `existsSync` for `missing`? → A: `existsSync`, which follows links: a link to a folder that is gone counts as missing (assumed).

### Terminal that will not attach (term-attach, 11 nov 2026)

- None new.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Open `tmux attach` in Terminal.app | another window for something that is usually fixed by retrying; stays as an idea |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) What does `attach` answer when there is no error? → A: `{ ok: true }` on attaching and `{ ok: false }` for an unknown workspace or one without a session (the stopped view already explains it); never `undefined` (assumed).
- Q: (cold review) And if an error arrives after switching workspace? → A: it is discarded: the effect keeps the id it called with and only paints if it is still mounted with that id (assumed).
- Q: (cold review) Is there an xterm double? → A: no: the test mocks `@xterm/xterm` and `@xterm/addon-fit` with `vi.mock` (assumed).
- Q: What fix does it offer? → A: «Volver a intentar», which attaches again; the agent stays in tmux and the sentence says so (assumed).
- Q: Does node-pty's message go to the detail? → A: yes: it is a node-pty text about the process (`posix_spawnp failed`), with no data about the person (assumed).

### Grafito: needs you (grafito-you, 11 nov 2026)

- In Grafito the accent is for what asks something of the person; what merely works is grey.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| An amber for «needs you» in Grafito | second accent; W72 forbids it and Pau wants one |

#### Decision log, answers as given (2026-11-11)
- Q: (work review) `--run` also paints the unread notice dot, the search selection, the current step and «connected» → A: `--run` stays blue; a new token `--working` only for the «trabajando» label (grey in Grafito, as before in Original).
- Q: What colour changes? → A: «trabajando» goes to the grey of secondary texts (`--sub`) and the only blue accent is left for «needs you»: grey plus one accent, as Pau asked (assumed).

### Clash radar (radar, 11 nov 2026)

- Atril warns about clashes between workspaces of the same repo by file; it decides nothing and touches no branches.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Compare diffs line by line | more expensive; the file already warns in time |
| Warn only when the MR is opened | arrives late: the clash is already made |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) What base? → A: the `baseCommit` of each workspace's record, also in those that work in your copy (assumed).
- Q: (cold review) Which workspaces take part? → A: every record that is not a review one, live or stopped, both as affected and as «with whom» (assumed).
- Q: (cold review) And past the cap on watchers? → A: the cap rises to 12 (F48 amended); beyond that, the oldest is closed and that workspace recalculates: accepted risk. Radar and panel share each folder's watcher (assumed).
- Q: What counts as a clash? → A: two open workspaces of the same repo (neither a review one) that change the same file relative to their base, with commits or without (assumed).
- Q: Where is it seen? → A: in the row of each affected workspace, a grey line «Choca con {rama} en {archivo}» (and «y N más»), with the whole list on hover; no new colour: grey plus one accent (assumed).
- Q: How much does it cost? → A: each workspace's file list goes through the `quiet-panel` watcher: no changes, zero processes; the cap on watchers rises from 4 to 12 so that radar and panel do not evict each other (assumed).

- Q: (at build time) How are the «{rama}: {archivo}» entries separated in the title? → A: one per line (`\n`) (assumed).
- Q: (at build time) Who polls every 10 s? → A: the sidebar's workspace list, while it is mounted (assumed).
- Q: (at build time) The cap test with 13 watchers takes ~50 s on this Mac (each process is expensive) → A: its limit goes from 60 s to 120 s; the radar ones, to 90 s (assumed).

### Lessons for every agent (lessons-first, 11 nov 2026)

- Atril reminds every agent of the repo's lessons with a fixed sentence; the agent reads the content.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Paste the content in the prompt | goes stale and bloats the context; the agent can read it |
| Put it in the repo's `CLAUDE.md` | writes into the person's repo |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) And the command that «Empezar» shows? → A: it looks at the file in the chosen repo's folder (the worktree comes from it); with no repo chosen, it does not carry it. The one that is launched looks at the workspace's folder (assumed).
- Q: (cold review) QA and the custom `argv`? → A: the QA agent does not carry it; the custom `argv` is for tests only (assumed).
- Q: (cold review) Links? → A: neither `.agents` nor `lessons.md` may be links (`lstat` of both) (assumed).
- Q: How do the lessons reach the agent? → A: on startup Atril adds `--append-system-prompt` with a fixed sentence asking it to read `.agents/lessons.md` before starting; it does not copy the content (the agent reads it from the repo, always up to date) (assumed).
- Q: Always? → A: only if `.agents/lessons.md` is a regular file inside the workspace's folder (not a link); otherwise nothing changes (assumed).

### Where it gets stuck (stuck, 11 nov 2026)

- The per-stage times come from git when the workspace is closed; Atril does not watch times while you work.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Watch the step live | the watcher only looks at the chosen workspace; the others would be lost |
| Forge (MR) times | another network call and another source; left for later |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) When is «closing»? → A: the moment `historyEntry` runs, right before the workspace is removed (assumed).
- Q: (cold review) What is «ticking a box»? → A: a commit in which the number of closed boxes given by `parseBoxes` (`src/main/flow/checklist.ts`) goes up compared with the document's previous commit (assumed).
- Q: (cold review) Which commits? → A: the branch's, `git log <baseCommit>..HEAD -- <proposal.md>`, from oldest to newest; a commit where the file no longer exists (landed) is skipped (assumed).
- Q: (cold review) Median and ties? → A: of the 20 most recent, those that have that stage; with an even number, the mean of the two middle ones; tie: the first in the order Spec, Plan, Construir, Cierre; under a minute is written «<1 min». The headline goes inside Terminados, visible when it is expanded (assumed).
- Q: Where do the times come from? → A: from git, once, when the workspace is closed: the commits of the change document (`.agents/changes/<cambio>/proposal.md`) mark when the spec was written, when the checklist appeared and when the last box was ticked; the start is the workspace's creation and the end, its closing (assumed).
- Q: Which stages? → A: Spec (from opening to the spec written), Plan (up to the checklist), Construir (up to the last box), Cierre (up to closing the workspace: review, MR, landing) (assumed).
- Q: (at build time) What does the branch's first commit count against if it raises boxes? → A: against 0; the document at `baseCommit` does not count (assumed).
- Q: (at build time) And if no stage comes out? → A: the line carries no `steps` (assumed).
- Q: (at build time) How is {d} rounded? → A: down, in a single unit (105 min → «1 h»); «Cierre» in English is «Wrap-up» (assumed).
- Q: Where is it seen? → A: in Terminados: each workspace's stages in its row and, at the top, the stage with the highest median of the last 20 (assumed).

### QA in the MR (qa-to-mr, 11 nov 2026)

- QA reaches the MR as a comment the person publishes; never on its own.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Put it in the MR description | the agent writes it when creating the MR; rewriting it tramples its work |
| Upload screenshots | GitHub has no API for images in comments; GitLab does: left for later |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) Which MR, exactly? → A: one of «Mías» (the person is the author, so it can be commented on) whose branch is the workspace's and whose project resolves to the workspace's repo with the same lookup as `openmr`; with several, the most recently updated; with none, there is no button (assumed).
- Q: (cold review) And if the MR screen was never opened? → A: main requests the MR list itself, reusing the last one if it is under 60 s old (assumed).
- Q: (cold review) Language and criteria without steps? → A: the comment is in the app's language; a failing criterion carries its note, or else its last step, as a quote (`> `); with no target, the first line does not name it (assumed).
- Q: (construction) How does the failure of the W150 comment get fully carried? → A: `threads.reply` also returns `detail` and `fix` when the forge fails (`MrReply` admits them); `threads.test.ts` now requires all three; and `openmr.ts` exports `remoteNaming` so that QA resolves the repo the same way as «Seguir en Atril» (assumed).
- Q: (construction) Comment format? → A: each line is its own paragraph (lines separated by a blank one) so that the `> ` quote does not swallow the next one; the criterion text without its id; the target as its tab («Chrome», «Android · app») (assumed).
- Q: When does it reach the MR? → A: only when the person presses «Publicar en la MR» on the QA screen; Atril does not create the MR (the agent opens it) and does not publish by itself (assumed).
- Q: What is published? → A: a general comment with the target tested and one line per criterion — Pasa, Falla or Sin probar — and, on those that fail, their last step; not the screenshots (GitHub has no API to upload images to a comment): the comment says they are in Atril (assumed).
- Q: How does Atril know which MR it is? → A: the open MR in the MR list whose branch and repo match the workspace's (assumed).

### Notifications (main) (notify-core, 12 nov 2026)

- See `proposal.md` → Prior decisions; all of them apply here.

### Read-only terminal (terminal-read-only, 14 nov 2026)

- **Read-only terminal** (Pau, 12 nov): no input from the person goes through the xterm.
- **Libretto does not change** (assumed): Atril adapts to how Libretto asks, never the other way round.
- **`kind` in the state** (assumed): extends, does not replace, the text prefix of `notify-core`.
- **Keys through tmux as the transport** (assumed). Ceiling: depends on how Claude Code's TUI draws; the Agent SDK replaces it.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Agent SDK now | rewrites tmux, pause, reopen and replies; Pau chose step by step |
| Leave the terminal writable with a warning | Pau: «they should be read-only» |
| `PermissionRequest` hook that decides | blocks the hook waiting for Atril; the keys already work and the SDK will solve it with data |

#### Decision log, answers as given (2026-11-14)
- Q: How is the terminal made read-only? → A: «Paso a paso (Recommended)»: now, with the hooks that exist; the Agent SDK as a separate change afterwards.
- Q: Is Libretto touched? → A: no; Libretto keeps asking with `AskUserQuestion` and ending turns with text; Atril only changes who answers (assumed, «I leave it to you»).
- Q: How do we know what the agent is waiting for? → A: a new `kind` field in the state (`question`, `permission`, `turn-end`, `idle`), besides the text; it replaces «question versus turn end by prefix» from `notify-core` without breaking it: the text keeps its prefix (assumed). If incorrect: it is deduced from the prefix and `notification_type` in main.
- Q: How does Atril answer? → A: as today, with keys to the pane through tmux (`sendKey`, `pressKey`, `pasteText`); the person never types in the terminal (assumed). The Agent SDK will change this to data.
- Q: How is a permission allowed? → A: «Permitir» sends `1` (Yes, once), «Denegar» sends Escape; «Permitir siempre» stays out (assumed: it changes project settings without the person seeing it).
- Q: Several questions in one `AskUserQuestion`? → A: the card shows them one at a time, in Claude Code's order; answering one moves to the next (assumed; checked in the real app with a real Claude).
- Q: Multiple selection? → A: out of this change: the card shows the question and the options and says «Contesta por escrito abajo» (assumed). Ceiling: with the SDK it arrives as data.
- Q: And in Automatic mode? → A: «when it is automatic mode… nothing should show up, that is, people have to keep moving forward, with their decisions and everything» (Pau, 12 nov). Atril answers itself: the recommended option on a question, «Sigue con el plan; no hagas nada que no esté en él.» on a turn end; it only stops at what we already agreed asks (push and MR, W59) and at a real failure (a gate that fails twice, a missing tool) (assumed for the two exceptions; if Pau wants push without asking too, change W59).
- Q: Is a permission granted by itself in Automatic? → A: no; Claude Code's automatic permission mode already decides almost everything, and what it still asks shows as a card: blindly granting what Claude Code itself does not dare is a security risk (assumed).
- Q: What does «Sigue» send? → A: never a bare «yes»: in dogfooding, «Sí, sigue» was taken as approval of the last thing Claude had offered (publishing a comment on PR #11). It sends «Sigue con el plan; no hagas nada que no esté en él.» (assumed).
- Q: Is there still any way to type in the terminal? → A: not inside Atril; «Abrir en Terminal» (already exists) remains for anyone who wants the raw TUI (assumed).

- Q: Are W74–W76 extended or replaced? → A: replaced, marked `(amended)`: W74 stores all the questions uncut, W75 changes its answer shapes (no «Sí, sigue»), W76 becomes the per-kind card (assumed).
- Q: In Automatic is the notice in Avisos also suppressed? → A: yes, for what Atril answers by itself there is no notice of any kind; V3 and W15 are amended (assumed).
- Q: And the ⌘D shell panes? → A: also read-only; ⌘D/⌘⇧D stop doing anything and «Abrir en Terminal» gives the writable shell (assumed).
- Q: ⌘↩? → A: sends the composer only when it has focus; elsewhere N2/W79 rules (assumed).
- Q: Does the idle reminder change the `kind`? → A: no; it sets `idle: true` and keeps the rest (W195 amended) (assumed).
- Q: When does Automatic's cap of 3 reset? → A: after 30 s straight working, not with the instant that follows our own «Sigue» (we saw it in the test) (assumed).
- Q: Does the push stop in Automatic come from the text or from W59's permission? → A: from W59's permission (W207); the text is not read (assumed).
- Q: Multiple selection in Automatic? → A: it stops as in Manual (assumed).
- Q: Who tracks which question is next? → A: main, per session, from 0 on each entry into needs-you; after the last one, Enter to submit (assumed; checked with a real Claude).
- Q: Background shell tasks? → A: out of scope; only subagents, which the hook already records. Ceiling: with the Agent SDK it arrives as data (assumed).
- Q: Where does a permission's tool come from? → A: from that session's last PreToolUse, which the hook remembers (assumed).
- Q: Does W45 still warn Claude? → A: no; the hook claims the threshold without telling it anything and F25 carries the buttons; «Dejarla así» is stored in `ui.json` `bigDismissed[workspaceId] = k` and survives a restart (assumed).

- Box 1 touches outside «In»: `src/main/menu.ts` (out go «Dividir a la derecha/abajo», ⌘D/⌘⇧D, W196) and the tests that mounted the menu with `split` (`src/main/i18n.test.ts` changes the example label to «Pausar»; `src/renderer/flow/boxes.test.ts` checks that ⌘D/⌘⇧D no longer exist; `tutorial`, `pause`, `focus` and `overview` only lose `split`); `src/renderer/tour/Tour.tsx` (the terminal step said «escribe en él» and ⌘D); `src/main/pty.test.ts` loses the calls to `input`, which no longer exists. `splitPane` stays in `tmux.ts`: its tests prove other criteria (W163, the exact destination) (assumed).
- Box 2: «an asked question keeps its options» (W74's old proof) is replaced by the one that names amended W74. The hook no longer writes `options`/`multiSelect`; main still reads them from old states (Constraints). W198 «remember per session» lives in an option of the tmux session (`@atril-tool`), read and written in the same `display` call the hook already made: storing it on disk broke A1's proof («hook appends a short summary, never the payload»: no file under `ATRIL_HOME` with the command). That way a command reaches disk only when a permission is waiting on it, as W198 asks (assumed).
- Box 3: «a quick answer reaches its own pane» (src/main/reply.test.ts, W75's old proof) is removed: amended W75 cites the two in `status.test.ts`, which cover its clauses (own pane, option out of range, a state that no longer waits, odd shapes, a workspace that is gone). N3 («a number answers the option with its key») now expects W75's final Enter after the last question. `QuickReplies.tsx` and its test move to `{ option, question }` and «Sigue» until box 4 replaces them. Outside «In»: `src/main/activity.ts` (W199: the «Esperando a un subagente» line on top and the watcher also looks at `state/`), `src/preload/activity-i18n.ts` (W203 for old lines), `src/renderer/mockApi.ts` and `src/renderer/overview.test.ts` (the new shape) (assumed).
- W75 says «a gone workspace or pane answers W53's sentence», but W53 belongs to the runner: N3's sentence is used («No se pudo enviar: ese trabajo ya no está»), as until now (assumed).
- W203 is fixed at the source: `summarise.mjs` writes «Te pregunta: ¿Puede usar {tool}?», «Te pregunta: ¿Puede seguir?» and «Claude te necesita» in place of Claude Code's English messages; old lines are translated when shown (assumed).
- Box 4: `QuickReplies.tsx` is deleted and with it the IPC `status.quickReplies` (main still uses it for N3); its old W76 proof («a waiting row answers with one press») is removed from `src/renderer/quickreplies.test.ts`, which keeps «the question card reads in every theme»; the row/strip-above-the-terminal one now lives in «a card answers by mouse and by number keys». W82 still says that in «Todos» a multiSelect question carries no card: `AgentCard` has `skipMultiSelect` only for there; `src/renderer/overview.test.ts` changes the group's name and uses `waits`. Outside «In»: `src/renderer/styles.css` (header, «Recomendada», description and the strip) (assumed).
- The proof of W76–W202 was written before `AgentCard.tsx`, but it was not seen red: it was run for the first time with the component already written.
- Box 5: the composer replaces the hint «Escribe en la terminal como siempre» (W143 said the hint does not show with the agent stopped: now the hint does not exist and the composer shows disabled; `src/renderer/reopen.test.ts` checks that instead of the hint). ⌘↩ is the accelerator of the «Siguiente» menu, which Electron handles before the page: `src/renderer/App.tsx` sends the composer when it has focus and otherwise continues with N2/W79 (outside «In»). Main: `composeAgent` in `status.ts` and the IPC `status.compose` (assumed). Its CSS travelled in box 4's commit.
- Box 6: what Automatic answers itself is read as `working` in `createStatus` (that is why there is no card or notice, V3); the answered wait is remembered by its `at` so as not to answer it twice. «Decidió: …» is an activity line that main sets (like W199's) until the agent writes another; with several questions, the labels are joined by « · ». An option without `options` or a call with a question without options stops as Manual. If sending fails, it stops as Manual. The proofs of boxes 3, 5 and 6 were written before the code but run with the code already in place; to see that they bite, the code was broken on purpose (`automatic` disabled: two of three red; the third is a «never» that only falls if Atril grants) and put back (assumed).
- Box 7: `sizeNotice` becomes `claimSize` (returns the claimed `k`) and the hook no longer prints anything; W45's old proof («a large branch asks claude to offer a split», src/main/activity.test.ts) is removed: the new one in `agent.test.ts` runs the real hook and repeats its cases. F25's («a large branch warns at the top of the panel») is replaced by «a large branch offers to split it from the warning». Outside «In»: `src/renderer/flow/FlowPanel.tsx`, `src/main/ui.ts` and `src/preload/api.ts` (`bigDismissed`, which is merged key by key like `folded`; new proof «remembers each branch-size threshold left as it is, per work» in `src/main/ui.test.ts`), `resources/branchsize.mjs`/`.d.mts`, `src/renderer/tour/Tour.tsx` (the checkbox step said Atril had already asked Claude for it) and `src/renderer/styles.css` (assumed).
- Box 8 (real app): with the terminal attached with `attach -r`, tmux 3.7 rejects every `send-keys` to that session («client is read-only»): no answer, pause or Enter got through. The tests did not see it because none attaches a read-only client. Fix in `src/main/tmux.ts` (outside «In»): if `send-keys` fails for that reason, the same bytes go as an unbracketed paste (`paste-buffer -r`), which arrives as typed; `Enter` is `\r` and `Escape` is `\x1b`. New proof with a real `-r` client: «keys reach a pane that a read-only client watches» (src/main/tmux.test.ts). Existing tests still see `send-keys` because they attach no clients (assumed). To be checked with a real Claude that a digit typed this way is taken by the selector.
- Box 8 (real app), two more fixes: the row's card and the one above the terminal did not learn of an answer given in the other (with several questions, the row kept offering the first, which main already rejects): now an answer notifies both and, once all are answered, the card says just «Enviado» (new case in «a question card answers with its options»). And «Decidió: …» did not show until the hook's next write: the activity feed rereads when Automatic decides (assumed).
- Box 8, real app (dev, fake `claude` behind a fake `SHELL`, panes with `cat` to see each key): four rows with a card (question with two questions and reasons, Bash permission, turn end, turn end with `idle`); typing in the terminal did not reach the pane; «1» with the card focused sent `1`+Enter and both cards moved to the second question; the last one sent its number, Enter and the final Enter; ⌘↩ in the composer sent the text and emptied the box; «Permitir» sent `1`; the turn end focused the composer and «Sigue» pasted «Sigue con el plan…»; Automatic answered the recommended one («Decidió: Contarlos como festivos» in the row, no card), pasted «Sigue con el plan…» three times and on the fourth showed the card; a permission in Automatic showed its card. No console errors. Photo: `bocetos/novedades/tarjetas.png`. Not checked (needs a real Claude, no quota was spent): that Claude Code's selector takes the digit + Enter and the final Enter with several questions, and that «Permitir» = `1` on its permission.

### Correction ladder (harness-ladder, 20 nov 2026)

- (2026-11-19, harness-ladder) A lesson that repeats goes up to the highest rung that stops it (design > type or lint > test > text); a new entry in `lessons.md` names the lessons it replaces so that the retro does not count them again.
- (2026-11-19, harness-ladder) The commit hook runs typecheck and lint, not the suite: the suite stays at the gate.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| husky / lefthook | a dependency for a three-line file |
| Move `WARN_AT` and the models to `src/shared` to apply the boundary to tests too | the test that crosses only compares a constant; moving prevents no failure |
| Prove the rules by running `pnpm lint` over fixture files | writes files into the tree; `lintText` does not |

#### Decision log, answers as given (2026-11-20)
- Q: Which lessons go up first? → A: those that repeat and fit in a rule that passes today or passes with few fixes: main↔renderer boundary, hand-written `window.atril` mocks, `homedir()` out of its place and red commits (assumed; report in the queue's `report.md`).
- Q: Do the rules apply in tests too? → A: the boundary does not (seven tests cross it to compare constants; moving them prevents no real failure); the mocks one only in tests (assumed).
- Q: Does the commit hook run the whole suite? → A: no, typecheck and lint: the suite takes more than 10 min under load; the suite stays at the gate (assumed). If incorrect: the hook calls `gate.sh`.
- Q: (spec-reviewer) What counts as importing? → A: `import`/`export … from` declarations, type ones included; dynamic `import()` and `vi.mock` do not (assumed: `no-restricted-imports` does not see them and nobody uses them that way today). A test is a `*.test.ts(x)` file; `test-helpers.ts` is not. `src/preload/**` is outside the rule.
- Q: (spec-reviewer) What counts as assigning `window.atril`? → A: any assignment to a property called `atril` (`window.atril =`, `(window as X).atril =`, `globalThis.atril =`); `vi.stubGlobal`, `Object.assign` and `defineProperty` are out (assumed: nobody uses them for `atril` today).
- Q: (spec-reviewer) What counts as reading HOME? → A: `process.env.HOME` and `process.env['HOME']`; `env['HOME']` on a parameter (`login-path.ts`) and the allowed-variables list in `forge/create.ts` do not, because they do not look for the user's home (assumed).
- Q: (spec-reviewer) How do tests migrate without changing what they test? → A: `mockApi` accepts a third argument `over`, a deep partial of `AtrilApi` that is merged over the full mock; each test passes its stubs from today as they are, never-resolving promises included, and its `expect`s are not touched (assumed).
- Q: (spec-reviewer) `lessons.md` only grows: how are the covered ones marked? → A: one new entry per box, `## 2026-11-19 · harness-ladder · arnés`, that names the lessons the rule replaces (assumed).
- Q: Atomic writes and wrapped `ipcMain`? → A: out of this change: 15 files with `writeFile` and 109 `ipcMain` in `index.ts` call for their own change (assumed).

- Q: (builder) How long does `.githooks/pre-commit` take? → A: 5.3 s and 4.8 s (typecheck + lint, two measurements with `time`), far below the risk's 60 s: it stays as it is.
- Q: (builder) What type does `over` have? → A: a loose deep partial: a function leaf accepts any function and each level admits extra members, because the tests keep their stubs as they are (partial answers and `term.input`, which the API no longer has and `components/terminal.test.tsx` stubs to prove nobody calls it) (assumed).
- Q: (builder) What date do the lessons entries carry? → A: `## 2026-11-20 · harness-ladder · arnés`, the day they are built, not the 19th that the entry above says (assumed).

### Enforced rules (enforce-written-rules, 26 nov 2026)

- (2026-11-26, enforce-written-rules) A rule moves from prose to the highest rung that holds it (harness-ladder, 2026-11-19): the work-identifier scan becomes a pre-push hook, the `pnpm build` ban a PreToolUse guard; CLAUDE.md keeps a one-line pointer to each and never the command.
- (2026-11-26, enforce-written-rules) The tip tree of each pushed ref is what is scanned, not the history: ceiling named in Scope, upgrade is `git log -p`.
- (2026-11-26, enforce-written-rules) Fail closed on a failed scan, fail open on an unreadable guard payload.
- (2026-11-26, enforce-written-rules) The per-branch history in CLAUDE.md goes: git log and `.agents/specs` already hold it. The lesson «a pnpm-lock `integrity` hash can match by chance» is kept as the filter in the hook, not as prose.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Guard as a `.mjs` file | one more JS file under `eslint .`; the globals block `.cjs` needed in package-and-sign would repeat |
| `permissions.deny` rules | generic reason, cannot be run without a live Claude Code, and the ask names a hook |
| Scan every commit's diff (`git log -p remote..local`) | the rule today is a tree scan; the diff scan needs the remote sha to exist locally and handles new branches badly. Comes back if an identifier added and removed inside one push is ever seen |
| Exclude `pnpm-lock.yaml` from the scan altogether | would let a real name in a lock line through; only the `integrity:` lines are noise |
| husky / lefthook for the hook | `harness-ladder` already decided: a dependency for a few lines of shell |
| Parse the Bash command with a full shell parser | the guard's cost would exceed the rule's; the regex names its ceiling |

#### Decision log, answers as given (2026-11-26)
- Q: What does the pre-push scan read: the tree of each pushed commit, or the diff of every commit in the push? → A: the tree of each pushed commit, as CLAUDE.md's `git grep … HEAD` does today (assumed). If wrong: an identifier added and removed again inside one push goes through; scan `git log -p remote..local` as well.
- Q: What does "ignoring the integrity line" cover? → A: only `pnpm-lock.yaml` lines that contain `integrity:`; any other line of the lock file is scanned (assumed). If wrong: a work package name in the lock file would slip through if the whole file were excluded.
- Q: A blank line in the list file: `git grep -f` treats it as an empty pattern that matches every line. → A: blank lines are dropped before scanning; a list with no pattern left behaves like a missing list (assumed).
- Q: The scan itself fails (an invalid pattern in the list). → A: the hook fails closed: refuse the push and say the scan failed (assumed). A guard that says nothing on error is a guard that is off.
- Q: How does the Claude Code guard deny? → A: exit 2 with one line on stderr (assumed): it needs no JSON output and a test asserts it directly.
- Q: Which commands does the guard deny? → A: `pnpm` running the script `build`: `pnpm build`, `pnpm run build`, option flags in between (`pnpm -s build`), at the start of the command or after `;`, `&&`, `||`, `|` or a newline (assumed). Not denied: a command that only mentions it (`git commit -m "never pnpm build"`), `pnpm builder`, other build entry points. If wrong in the first direction a rephrased command costs one retry; the second is named in Scope.
- Q: A payload the guard cannot parse, or a tool that is not Bash. → A: the guard lets it through (assumed): Claude Code always sends JSON, and a guard that breaks the session on a surprise teaches people to remove it.
- Q: How big may CLAUDE.md be after the trim? → A: at most 7000 bytes, tested (assumed; it is 14474 today). Without a number the history grows back one landing at a time.
- Q: Language of CLAUDE.md? → A: English, all of it (the ask says all in English; the repo is public).
- Q: How is the guard written? (fork, phase 5) → A: a `.sh` file that reads the payload with `node -e` (assumed). Rejected: a `.mjs` file (one more JS file inside `eslint .`'s scope, which needs its globals declared as `package-and-sign` found for `.cjs`); `permissions.deny` rules in settings.json (native and zero code, but the reason shown is generic, the ask names a hook, and a deny rule cannot be run without a live Claude Code). If wrong: the guard moves into a `.mjs` with an eslint block, nothing else changes.
- Q: (spec-reviewer) Which `pnpm … build` shapes does the guard deny, exactly? → A: `pnpm` at a command position, then flags that take no argument, optionally `run` and more such flags, then `build` (assumed). `pnpm -C dir build`, `pnpm --filter x build`, `(pnpm build)`, `$(pnpm build)`, `env X=1 pnpm build` and `sh -c "pnpm build"` pass: named in Scope Out. `echo "a; pnpm build"` and a multi-line commit message with a line that starts `pnpm build` are denied: a false deny, also named. If wrong: widen the regex; nothing else changes.
- Q: (spec-reviewer) Is the registration proved? → A: yes, the test asserts the entry under `hooks.PreToolUse` has `matcher: "Bash"` and a hook of `type: "command"`, not only the command text (assumed).
- Q: (spec-reviewer) Does the hook print `path:line` or git's own output? → A: git's own output, `<sha>:path:line:text` (assumed), so the person sees what matched.
- Q: (spec-reviewer) One test or several per criterion? → A: one `it` per criterion holding every clause (assumed).
- Q: (spec-reviewer) A tag object, a sha the clone cannot resolve, a list that exists but cannot be read. → A: each is a failed scan and refuses the push (assumed): W232.
- Q: (spec-reviewer) What makes CLAUDE.md's size test strong enough? → A: it also asserts the three state sections (`## Last landed`, `## Next`, `## Untested with real data`), and that neither `Where we left off` nor the old Spanish title `Dónde lo dejamos` is left (assumed).
- Q: (spec-reviewer) Where do the lessons entry and the `Governs:` line belong? → A: in box 3 and its commit; they close no criterion (assumed). The reason the guard prints says this repo is never built in a session.
- Q: (user, 2026-11-26) The parallel change `fewer-go-on-cards` already takes W217–W224 in `workspaces`. → A: renumber mine to W230 and up.

### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

- 2026-11-26 (assumed, decision log): `done` is a fourth agent state, not a `needs-you` kind.
- 2026-11-26 (assumed): no «I'm done» phrase list; open boxes decide.
- 2026-11-26 (assumed): dedupe key is (turn, kind, text) per workspace.
- 2026-11-26 (assumed): keep-going in every mode.
- Ponytail: the prose-question rule looks only at the end of the last assistant text; a rhetorical question at the end reads as a question (it costs one card, never a wrong push). Ceiling: if it misfires often, require the question in the last paragraph outside code fences.
- Ponytail (issue #5): the shell signal reads only the 64 KB tail. Ceiling: a shell started earlier in a long turn is missed and the stop is classified as before (a card, never a lost one); a shell that ends with no `<task-notification>` (Claude Code killed) leaves the row «trabajando» until the next hook event. Upgrade: track starts in the hook's own state.
- Ponytail: the cap is a count of blocks in a row (5), not a progress check; an agent that loops without closing boxes costs 5 extra turns before the card. Upgrade: compare the open-box count between blocks.

### Repo harness (repo-harness, 26 nov 2026)

- (2026-11-26, repo-harness) Read-only and never auto-fixing: Pau's ask. A gap offers at most one button that opens a doc.
- (2026-11-26, repo-harness) The card lives under the Repos row and reads on open (assumed).
- (2026-11-26, repo-harness) Owned by workspaces with W280+ ids; the card sits outside settings' `Governs:` (assumed).
- (2026-11-26, repo-harness) Scripts are read from `package.json` and `composer.json` only. Ceiling: a repo driven by a Makefile reads as gaps; adding Makefile targets is the next step if that proves common (assumed).
- (2026-11-26, repo-harness) Hook files are looked up in `.githooks/`, `.husky/` and `.git/hooks/` (only when `.git` is a folder; a worktree's `.git` is a file and its hooks are shared) — ponytail: three fixed places, no `core.hooksPath` read (assumed).
- (2026-11-26, repo-harness) Doc URLs are a fixed list in main, verified with `curl -I` when built (assumed).
- (2026-11-26, repo-harness) The one edit in `src/renderer/settings/Repos.tsx` (a toggle and a mount line, W286/W287) belongs to workspaces; settings' own Repos criteria are unchanged because nothing existing in the row moves (assumed; found by the cold review).
- (2026-11-26, repo-harness) Detection is one pure function over a root path, run on demand when the card opens, never during `repos:list` (assumed).
- (2026-11-26, repo-harness) Detection returns data only (`id`, `group`, `ok`, `detail`); the why-lines and labels are written in the window through `t()` (assumed).
- (2026-11-26, repo-harness) Detection spawns no process and calls no Claude; the first thing that needs one (effective hooks path, merged settings) is a new change (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Main classifies `done` from the workspace's folder | Two readers of the boxes; the block must live in the hook (synchronous), so main would duplicate the parser in TS. |
| `done` as a `needs-you` kind | Phase 2 decision: the row would still ask for attention (issue #7). |
| Count blocks in a separate file or tmux option | The state file is already rewritten per event; carrying two fields costs less than a new store. |
| Honour only `stop_hook_active` (never block when true) | Caps at one block per stop chain, so the agent stops again after one extra turn; the ask wants up to 5. |

#### Decision log, answers as given (2026-11-26)
- Q: A finished change (no open boxes, no question): a new agent state «terminado», or still `needs-you` with a card without «Sigue»? → A: «No más preguntas» — taken: a new state `done` (assumed: the row stops asking for attention, which is the issue; if wrong, `done` becomes a `needs-you` kind and the renderer pieces go).
- Q: «or the agent says it is done» with boxes still open? → A: (assumed) no phrase list: open boxes keep the agent going (W217) and the cap (W218) brings back the card; a deterministic phrase list would misread «done with phase 2». If wrong: add a phrase rule before W217.
- Q: What is «the same turn end» for item 4? → A: (assumed) the same prompt turn (no `UserPromptSubmit` in between), same kind and same text. The dev log that showed it was not kept, so the cause is unknown; the rule guards the symptom whatever its source. If wrong: narrow to the same hook `at`.
- Q: Does keep-going apply in Manual too? → A: (assumed) yes, in every mode: the ask names no mode and the cards it removes are Manual's.
- Q: (phase 5) Where is a stop classified? → A: (assumed, «No más preguntas») all in the hook, in a new pure `resources/keepgoing.mjs`; main only reads `state`/`kind`. Lost: main classifying `done` from the workspace path (two readers of the same boxes, and the block must be in the hook anyway); the block in `branchsize.mjs`'s style of side claims (a claim file main acts on cannot block a Stop, which is synchronous).
- Q: Which changes count? → A: (assumed) every `.agents/changes/*/proposal.md` of the agent's repo whose `## Checklist` has an open box; the old `tasks.md`/`plan.md` layouts do not (none in flight here).
- Q: (issue #5, Pau) What signal says a background shell still runs? → A: (assumed, read off this session's own transcript) in the transcript tail, a `tool_result` block whose content starts «Command running in background with ID: <id>» with no later user entry whose content starts «<task-notification>» and holds `<task-id><id></task-id>`. Parsed entries only, never raw text: a transcript quoting those strings (this one does) must not count. Lost: the hook tracking `run_in_background` from PreToolUse/PostToolUse into its own file (a second store, and the end of a shell fires no hook event).
- Q: (why-card) Which box is «the box it is on»? → A: (assumed) the first open box of the first change W217 lists, the next one the agent would take; its text after `[ ]`, clipped to 120.
- Q: (why-card) Does a «Sigue» pressed between two stops break a loop? → A: (assumed) no: the count carries across prompts, because pressing «Sigue» on the same answer again is exactly the loop to show.
- Q: (why-card) «Pausar» on a turn end: Escape too? → A: (assumed) no: the agent is already stopped; only the mark is written, so it reads «en pausa» and Automático leaves it.
- Q: (spec-reviewer) V11, W27, W199, W217's bounds, joined proofs, W223's head, W222's rank, other `AgentState` readers? → A: Pau: «Arreglar y construir». V11 amended in `spec-avisos.md` (entering `done` marks nothing read; leaving `done` for any other state does); W27 bounded by W221 and a missing `turn` never matches; W199 covers `done`; the search stops at the repo root (`.git`), every change of the worktree counts (an Atril workspace is one branch), and the reason drops «mark it»; one proof per clause (W225–W227 split out); W223 asserts q exactly; W224 ranks `done` with `working`; F51 for `DocModal`. Accepted: the double notice is not reproduced, so W221 guards the symptom only.

### QA pictures in the MR (add-pr-qa-pictures, 26 nov 2026)

- W170/W174 stay: the MR is the work's own MR in Mías by repo and branch; the comment text is W170's (2026-11-11).
- Trigger is the press with a preview sheet, not automatic (2026-11-26, assumed; see Decision log).
- Hosting: GitHub orphan branch `atril-qa` via Git Data API; GitLab uploads API (2026-11-26, assumed; reasons in Decision log).
- Privacy is five layers, fail closed, person last (2026-11-26, assumed).
- Before/after comes from Atril's own ledger of published views whose commit is in the target branch (2026-11-26, assumed).
- Ceiling, OCR: Vision reads ordinary UI text; text it cannot read (tiny, rotated, stylised) is not checked by machine — the sheet is the gate for it.
- Ceiling, leak rules: the crash scrubber's rules are best effort (R1); a hit blocks the whole picture, so a false positive costs a picture, never a leak.
- Ceiling, description race: main reads the description again just before writing and refuses if it changed since the sheet was built; an edit landing in the second between that read and the write is lost. No forge offers a conditional write on the PR body.
- «Antes» comes from a recorded PR the forge reports merged into the same target branch, not from git ancestry: GitHub merges here squash (mr spec), and a squashed head is never an ancestor (2026-11-26, stop before code).
- Ceiling, «Antes» lookup: one forge read per candidate PR, newest first, stopping at the first merged one; at most 5 candidates are read per view.
- A prepare token survives a failed send until its 10 min expiry, so «Volver a intentar» resends the same bytes (2026-11-26, stop before code).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Swift OCR helper binary | a build step and code signing for the same Vision call JXA already makes |
| `nativeImage` re-encode | Electron needed in tests; lossy re-compression; the chunk filter is exact |
| One call that prepares and sends | no preview, so the person never sees what leaves |
| GitHub: commit pictures to the work's branch | the ask forbids it; binaries in every clone and in the diff |
| GitHub: user-attachments upload | undocumented, needs a browser session, not a token |
| Pictures as a comment (W170 grown) | the ask names the PR body |
| Redacting the leaking area | needs text boxes and image editing; blocking is simpler and fails safe |

#### Decision log, answers as given (2026-11-26)
- Q: Atril never opens the PR itself (the agent runs `gh pr create`); when do the pictures reach the PR body? → A: «No more questions» — taken: «Publicar en la MR» (W170) grows a preview sheet showing exactly the pictures that will go and the blocked ones with why; on «Send», main writes an Atril section into the PR description, replaced on each re-publish (assumed). If wrong (pictures should land with no press): drop W251's sheet and call publish when the work's MR first appears; privacy then rests on W243 alone.
- Q: where are the pictures hosted? → A: GitHub: an orphan branch `atril-qa` in the same repo, written through the Git Data API, each picture linked by its commit (`/blob/<commit>/qa/<name>.png?raw=true`); GitLab: the project uploads API (assumed). Why: GitHub has no public API to upload a PR attachment (the web's user-attachments endpoint is undocumented and session-bound), and an orphan branch shares no history with the work's branch, so the work's commits and diff never carry a binary; GitLab's uploads API is the native, documented attachment store and puts nothing in any git history. Committing to the work's branch was rejected because the ask forbids it and it would grow every clone. If wrong (no extra branch on GitHub wanted): GitHub falls back to the text comment.
- Q: how is privacy enforced, not hoped? → A: in main, before any byte leaves, five layers (assumed): (1) only validated QA step shots that are real PNGs, size-capped; (2) every PNG rebuilt with critical chunks only and named by its hash, so no metadata or file name leaves; (3) on-device OCR (macOS Vision through `osascript -l JavaScript`, no new dependency, measured 1.6 s per picture on this Mac) whose text is matched against the crash scrubber's rules plus this Mac's host name and user name, failing closed when OCR fails; (4) the section's text goes through the same scrubber; (5) the person sees every picture in the sheet before anything is sent, which is the only gate for real data that has no shape (a person's name). If wrong (a picture with text that OCR cannot read, e.g. tiny or stylised): layer 5 is what catches it.
- Q: what is «the same view on the base branch»? → A: a QA step may name its `view` (a short slug the QA agent writes); after a publish, main records each view's picture URL with the work's head commit; a later work's picture of the same view in the same repo shows as «After» next to the latest recorded «Before» whose commit is already in the PR's target branch (assumed; replaced at the stop: the recorded PR must be merged into the same target branch, see the last entry). If wrong (a baseline captured on demand from the base branch): that needs a QA run on the base branch, i.e. a Claude call, which the ask forbids.
- Q: (phase 5 fork) how is it built? → A: «No more questions» — taken: main owns the whole pipeline in two calls (`qa.preparePublish` → sheet → `qa.publish(id, token)`), OCR by a JXA script run through the existing `Runner`, PNG cleaned by a pure chunk filter (assumed). Rejected: a compiled Swift helper for OCR (a build step and a binary to sign, for the same Vision call); `nativeImage` re-encoding (needs Electron in the tests and re-compresses every picture, while the chunk filter is exact and pure); one IPC call that prepares and sends at once (no preview, so layer 5 would not exist). If wrong: the Swift helper replaces only `ocr()`.
- Q: does the W170 comment stay when pictures go in the description? → A: no: with at least one sendable picture the description section replaces the comment; with none, publish posts the W170 comment exactly as today (assumed).
- Q: (stop before code) the cold reader's ten findings? → A: «Apply fixes, build (Rec.)» (Pau, 26 Nov). Settled with it: prepare writes nothing to a forge but reads it; the sheet shows the cleaned bytes prepare kept, not W113's thumbnails; no shots → the comment posts with no sheet, all blocked → the sheet with «Publicar sin imágenes»; a token survives a failed send until it expires; «Antes» comes from a recorded PR the forge reports merged into the same target branch (squash merges break ancestry, mr spec); the block keeps W170's quoted failing note and drops «Las capturas están en Atril.»; the button is disabled while preparing and pictures are read one at a time; the first leak reason in a fixed order is shown; W114's step answer carries `view`.

| Detect eagerly in `repos:list` and put the result on `RepoView` | Ten file reads per repo on every list load, for something read only when the card opens; also widens a type used everywhere. |
| Ask git for `core.hooksPath` and read merged Claude settings through `claude` | The ask says file reading, no Claude; a spawned process is what W284 forbids and makes tests slower and flaky. Ceiling: a repo with a custom `core.hooksPath` outside the three folders reads as a gap. |
| Main returns the sentences (labels and why-lines) | Main would need `t()` for ten more strings per item and the window could not test them without IPC; data in, words out keeps S16/S19 scanning one place. |
| A settings-capability card with S ids | The ask fixed W280+; putting the card under `src/renderer/harness/` keeps it in workspaces without touching settings' `Governs:`. |

#### Decision log, answers as given (2026-11-26)
Zero questions asked: the repo's autonomy rule says take the recommended option and mark it `(assumed)`. Each answer below names what changes if it is wrong.
- Q: Where does the card live? → A: a «Harness» disclosure under each row of Settings → Repos; it reads the repo when opened, not when the list loads (assumed; if wrong, the card component moves, the detector stays).
- Q: Which capability owns it, given W ids? → A: workspaces. The detector is `src/main/repoharness.ts`, the card `src/renderer/harness/HarnessCard.tsx` (outside `src/renderer/settings/**`, so settings' `Governs:` is untouched), and `Repos.tsx` gets one mount line (assumed; if wrong, the same criteria move to settings with S ids).
- Q: Which items, and what counts as present? → A: ten items, listed in Scope; a script is present when the repo's `package.json` or `composer.json` has it (assumed; Makefile targets and `pyproject` are out, named below).
- Q: What does a gap's one button open? → A: a docs page in the browser from a fixed list in main, only for items that have an obvious page (assumed; items without one show no button).
- Q: What does a ticked item show? → A: its detail only (file name, script name, line count, count); no button (assumed).
- Q: (build, box 1) Main speaks Spanish by default (`lang.ts`), so can a detail like «142 lines» come from main? → A: no; items carry `detail` (a name), `n` (a count) and `big`, and the window composes the sentence through `t()`, with singular and plural as their own keys (assumed; found while writing the first test; W280, W285 and the approach reworded, no criterion dropped).
- Q: (phase 5 fork) How is it built? → A: one pure `detectHarness(root)` in main that reads with `node:fs/promises`, runs only when the card opens, and returns plain data; the window owns every sentence (assumed; the recommended option). Rejected: (B) detect eagerly inside `repos:list` and put the result on `RepoView` — it taxes every list load for ten file reads per repo and nobody asked to see it until they open the card; (C) ask git for `core.hooksPath` and read effective settings through `claude` — the ask says no Claude calls and cheap file reading, and a spawned process is exactly what W284 forbids.

### CDP isolation (fix-cdp-isolation, 26 nov 2026)

- 2026-11-26 (assumed) The answers in the Decision log above, the placement of the guard (before the rest of `whenReady`) being the user's.
- Lessons `add-pr-qa-pictures` · 6, `skills-dense` · real app and `repo-harness` · real app each ended in «check the port with lsof». This change replaces that prose with code; the lessons stay as history.
- 2026-11-26 (assumed) A dev debugger port is trusted only after the instance proves, by a token the launcher chose, that the page behind it is its own; a busy port is fatal, never shared. Any future dev-only endpoint follows the same rule.
- Ceiling: the token proves «this page was loaded by the launch I made», not that nobody else on localhost can attach to the same debugger. Dev-only, loopback; Chromium's own endpoint stays unauthenticated.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Pre-probe the port with `net.createServer().listen` before `appendSwitch` | The switch must be set before `ready`, the probe is asynchronous, and the port can be taken between probe and Chromium's bind. It says nothing about who answers. |
| A `window.__atrilLaunch` global read by the driver | The driver would run JS in a page it has not yet proved is its own: the read the issue forbids. |
| Guard after the real window loads (first plan) | The app would run its startup, about a second of work, on a port it does not own. The user chose to move it before `whenReady`'s setup. |
| Create the real window first and verify it | The renderer would call IPC handlers that do not exist yet; the hidden probe avoids reordering the handlers. |
| `lsof` check in the helper | The careful path that already failed three times. |
| Random port chosen by Atril and reported back | Changes how every drive finds the app; the fatal check gives the same safety with no new protocol. |

#### Decision log, answers as given (2026-11-26)
- Q: where does the per-launch token live, on `window` or elsewhere? → A: in the URL the page loads (`?launch=<token>`), readable from `/json/list` before any page is read; no `window` global (assumed). If wrong: the driver would have to evaluate JS in a page it has not yet proved is its own, which is the bug.
- Q: who makes the token? → A: whoever runs `pnpm dev` (the drive session): it generates 16 to 128 characters of `A-Z a-z 0-9 _ -`, puts them in `ATRIL_LAUNCH_TOKEN` for Electron and gives the same value to `attachVerified`. Atril refuses to open CDP without it (assumed, from the cold review). If wrong: an app that invents its own token cannot be checked by a driver that was not told it. A drive that sets only `ATRIL_CDP_PORT` now dies at start, on purpose.
- Q: both ends compare the token how? → A: both parse the page URL with `URL` and compare the `launch` parameter for exact equality, never a text match (assumed, from the cold review: a token that is a prefix of another would pass a text match).
- Q: (approach fork) token proved from the URL by main and the driver, pre-probe of the port with `net`, or a `window` global read over CDP? → A: token in the URL, self-check by asking the port for a page that carries it (assumed). Lost: pre-probe (races Chromium's bind, and says nothing about which process answers); `window` global (the driver must run JS in a page before knowing it is its own).
- Q: (stop before code, asked by the cold review's finding 6) where does main's guard run: after the window loads (about 1 s after startup) or before the app's startup? → A: «Reordenar el guard antes de whenReady» (user, 2026-11-26): the guard runs before the rest of the startup. Mechanism chosen by the session (assumed): at the very start of the `whenReady` callback a hidden probe window loads `about:blank?launch=<token>`, main asks its own port for it, and only then continues. If wrong: the probe URL form may not survive Chromium; the real-app drive tells, and a `file:` URL replaces it.
- Q: do the criteria need a new capability? → A: no, `workspaces` already governs `src/main/**`; `Governs:` gains `scripts/cdp-drive.mjs` by a hand edit of `.agents/specs/workspaces/spec.md` in the landing commit, because `land.py` does not apply `Governs:` lines (assumed).

### Work vs main (#11, #10, #8) (work-vs-main, 26 nov 2026)

- (2026-11-26, work-vs-main) Base = `origin`'s default branch after a fetch, `--no-track`; fallback to the last fetched ref, then to the local HEAD with no `baseRef` (assumed; if wrong, a dialog line naming the base).
- (2026-11-26, work-vs-main) Size, panel total, boxes and radar measure from `merge-base HEAD <baseRef>`; `stageOf`, history and QA keep `baseCommit` (assumed).
- (2026-11-26, work-vs-main) `merged: true` is sticky in the record, set by a matched `merged` notice or by ancestry after a new work's fetch. Ceiling: a squash-merged PR with forges disconnected is never seen as merged; the person removes it by hand.
- (2026-11-26, work-vs-main) Shared criterion ids are a radar warning, not a renumbering (assumed). A work's ids are those its change documents define and its base does not.
- (2026-11-26, work-vs-main) Ceilings of the merged mark: with `merged` notices muted the forge is not asked about vanished MRs (`avisos.ts`), so only ancestry marks; a fetch that fails marks nothing; a reopened merged work keeps reading «Merged» until removed. The hook falls back to `baseCommit` after its own 5 s timeout while the panel may already have the merge-base: the two can differ for one read.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Thread a `ref` argument through `boxRanges`/`boxDiff` in `src/main/flow/**` | Touches flow-status for a value its functions never need to know: they already take a base. |
| Rewrite `baseCommit` in the record when main moves | A stored base goes stale again at the next merge; the merge-base is always current and cached by the watcher. |
| Poll the forge for each work's PR state | A new request per work per poll and a second path beside the notices that already arrive. |
| Renumber criterion ids in `scripts/land.py` | Fixes only this repo, not Atril's users; and silently rewrites ids other documents cite. |
| Show the base in the «New work» dialog (#11's alternative) | Asks the person to choose what has one right answer. Comes back if a repo needs another base. |

#### Decision log, answers as given (2026-11-26)
- Q: Which base does a new work take? → A: `origin`'s default branch after `git fetch origin`: the target of `refs/remotes/origin/HEAD`, else `origin/main`, else `origin/master` (assumed; a remote not called `origin` falls back to the local HEAD).
- Q: And when the fetch fails (offline)? → A: the default ref as last fetched, with no message; no `origin` or no ref at all → the local HEAD as before (assumed; if Pau wants to see the base, the dialog line in #11 comes back as its own change).
- Q: Does the new branch track `origin/main`? → A: no, `--no-track`: a branch tracking `main` under another name makes `git push` refuse or, worse, aim at `main` (assumed).
- Q: In-place repos too? → A: yes, `git switch --no-track -c <branch> <ref>` (assumed; the copy is already required clean).
- Q: What is the size measured against? → A: `git merge-base HEAD <baseRef>` while the record has `baseRef`, else `baseCommit`; the same base for the hook's size, the panel's total and boxes, and the radar. `stageOf`, history and QA keep `baseCommit` (assumed; they count or show commits, not a size).
- Q: How does Atril learn a PR is merged? → A: two signals, either one: a `merged` notice matched to a work by W187's rule, and, after a new work's fetch, a sibling branch with commits of its own that are all in the default ref. The mark is sticky (`merged: true` in the record) (assumed; squash merges are seen only through the notice).
- Q: What does a merged work look like? → A: «Merged» in place of its state, no agent card, counted as done; «Remove» stays as it is (assumed).
- Q: #8, warn or renumber? → A: warn, in the radar, like files: «Criterion ids W217 and 7 more also in {branch}» (wording from the real-app drive: the id comes first so the sidebar's cut never hides it). `scripts/land.py` renumbering is out: it is this repo's script, not Atril (assumed).

- Q: (phase 5) How is it built? → A: resolve the base in workspaces (one `defaultRef` + `workBase` in `workspaces.ts`) and pass the resolved base into the unchanged flow functions; merged is a record field; ids ride the radar (assumed; rejected: a `base` argument threaded through `src/main/flow/**`, and a separate «merged» poll of the forge).

- Q: (spec-reviewer) Which ids are a work's own? → A: ids defined in its `.agents/changes/*/*.md` that no `- **<id>**` line under `.agents/` defines at the work's base (W303); ids already on main are nobody's to clash on (assumed).
- Q: (spec-reviewer) W166/W168 contradicted? → A: both amended in this change; the hook-equals-panel equality gets W312 through one helper `panelBoxes`/`panelBoxDiff` that index.ts calls; `stateOf` gets W313 (assumed).
- Q: (spec-reviewer) Muted merged notices, reopening a merged work, a failed fetch? → A: ceilings, named in Prior decisions; no extra code (assumed).

### A merged work is finished (finished-means-finished, 27 nov 2026)

- (2026-11-27, finished-means-finished) A `merged` record outranks the hook's state file and the pause mark in main's `agentState`: it reads `done`, alive or not (assumed; if wrong, a dead merged work would read «stopped»).
- (2026-11-27, finished-means-finished) Becoming `done` because of a merge sends no notice (assumed).
- (2026-11-27, finished-means-finished) Ceilings: a dead merged work still offers reopen in its header (read from `alive`); its `ask`/`idle` notices stored before the merge stay unread (V11) (assumed).
- (2026-11-27, finished-means-finished) No «final report» heuristic: W220 already writes `done` for new Stops. Ceiling: a `needs-you` written by a hook older than W220, on a work that is finished but not merged, keeps reading «needs you» until its next Stop or its merge (assumed). Lifted 2026-12-08 by W580 (finished-means-done, issue #21): main applies W220 to such a file itself.
- (2026-11-27, finished-means-finished) A merged work's card and header say «Merged» (W309's text) (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Filter `merged` in `nextUp`, the idle timer and Automático separately | Three checks that can drift; `agentState` is the one reader they share |
| Rewrite stale state files to `done` when a merge is seen | Two writers of the hook's file (main and the hook); the record already says it |
| Guess «finished» from a turn end's last words | A second W220 from prose; W220 already covers new Stops (see Decision log) |

#### Decision log, answers as given (2026-11-27)
- Q: Where is «merged outranks the hook» decided? → A: in main's `agentState`, the one reader every main consumer (N1, idle reminder, Automático, notices, `status.list`) goes through; `stateOf` in the window already does it (W313) (assumed; if wrong, each consumer would filter `merged` itself).
- Q: A merged work whose tmux session died: `done` or `stopped`? → A: `done`, the same as W313 «whatever its agent's state», and no «stopped» notice for it; the header's reopen panel (`Workspace.tsx`, read from `alive`) stays as it is (assumed; if wrong, a dead merged work would read «stopped»).
- Q: Does the switch from `needs-you` to `done` caused by the merge send a «finished its turn» notice? → A: no: the forge already sent «merged», and the agent did nothing (assumed; if wrong, one extra notice per merged work).
- Q: What does the card say? → A: «Merged», the label the row already shows (W309), on the «All agents» card and the work header too; no new text «finished · PR merged» (assumed; if wrong, a new key and its Spanish entry).
- Q: A turn end whose last text is a final report reads as finished? → A: not built here: the current hook already writes `done` for a Stop with no question and no open box (W220); only state files from older hooks keep `needs-you`, and a merged PR now outranks them. Reading the report's words in main would be a second W220 that guesses from prose (assumed; if wrong, a stale `needs-you` on an unmerged, finished work stays until its next Stop or its merge).
- Q: (phase 5) How is it built? → A: one check at the top of main's `agentState` (`ws.merged` → `done`), the poll skips the done notice for a merged work, and `StateLabel` takes `merged` (assumed; rejected: filtering `merged` in `nextUp`, the idle timer and Automático one by one; rewriting stale state files to `done`).
- Q: (spec-reviewer) W334 joins two promises on one proof? → A: kept joined; the one test asserts both, the reminder on a manual work and the silence on an Automático one (assumed).
- Q: (spec-reviewer) W336's «no Go on» cannot fail (W313 already hides the card)? → A: dropped from W336; W336 is the label only (assumed).
- Q: (spec-reviewer) W335, only the merge switch or every later turn end? → A: the same code: under W332 a merged work's state never changes again, so W335 reads «while merged, no done notice» (assumed).
- Q: (spec-reviewer) The work's unread `ask`/`idle` notices stored before the merge? → A: out: they are V11's (`avisos`), and entering `done` marks nothing read; they stay until read or removed (assumed; if wrong, an `avisos` delta that expires them on merge).
- Q: (spec-reviewer) How does the real-app drive get a merged work? → A: a temp `ATRIL_HOME` seeded with a record `merged: true` and a state file `needs-you` turn-end; no forge (assumed).
- Q: Does merge detection change? → A: no: W306 (notice) and W307 (ancestry after a new work's fetch) as they are (assumed; the ceilings in work-vs-main's prior decisions still hold).

### Card answer lands (card-answer-lands, 27 nov 2026)

- (2026-11-27, card-answer-lands) Main floors the read-only tmux client at 10 rows on attach and resize; columns pass as asked (assumed; if wrong, one constant, or the same clamp on columns).
- (2026-11-27, card-answer-lands) The terminal keeps 180 px and the strip above it scrolls (assumed).
- (2026-11-27, card-answer-lands) «Landed» = the hook's state file moved on, or the pane text changed, within 4 s (every 500 ms) after the keys. Ceiling: a key that changes the pane without leaving the prompt (text left typed in Claude Code's input, a cursor that moved), or a pane that changes on its own (a timer), reads as landed; the upgrade is reading Claude Code's prompt from the pane, which ties Atril to its wording (assumed).
- (2026-11-27, card-answer-lands) While a card answer to a work is landing, main refuses another one to it; the strip keeps 64 px in a window too short for both (assumed).
- (2026-11-27, card-answer-lands) Only the card's answer waits; Automático and N3 keep `answerAgent`'s immediate answer (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The window polls `status.wait` after an immediate ok and decides | Two round trips per check, and the pane text is only readable in main |
| Recognise Claude Code's prompt («Do you want to proceed?», the `❯ 1.` selector) in the pane | Ties Atril to Claude Code's wording, which changes between releases |
| Wait inside `answerAgent` itself | Automático's poll and N3 would block 4 s per answer, and W75's proofs would change |
| Only the CSS fix | A window simply shorter than 10 rows (a small screen, a dragged divider) would still squeeze tmux |

#### Decision log, answers as given (2026-11-27)
- Q: What is the row floor? → A: 10 rows, the issue's own example, applied in main to both `attach` and `resize` of the read-only tmux client (assumed; if wrong, one constant).
- Q: A column floor too? → A: no: the issue saw rows go to 1, columns stayed 90 (assumed; if wrong, the same clamp on `cols`).
- Q: How tall does the terminal stay in the window? → A: `.xterm-host` keeps `min-height: 180px` (about ten 12.5 px rows plus padding) and the strip above it scrolls (`min-height: 0; overflow-y: auto`) (assumed; if wrong, one CSS value).
- Q: What does «the agent left the prompt» mean, read by main? → A: after the keys go, the hook's state file moved on (state no longer `needs-you`, or a new `at`), or the pane's visible text (`capture-pane -p`) differs from what it was just before the keys (assumed; if wrong, main would have to recognise Claude Code's prompt text, which changes between releases).
- Q: How many seconds is «a few»? → A: checked every 500 ms for up to 4 s (assumed; if wrong, two constants).
- Q: Which senders wait for that? → A: only the card's answer (`atril:status:answer`); Automático (W205–W207) and the numbered Mac reply (N3) still call `answerAgent` and do not wait (assumed; if wrong, Automático's poll would block 4 s per answer).
- Q: What does the card show while it waits? → A: «Sending…» with its buttons disabled, so a second click cannot send twice (assumed).
- Q: (phase 5) How is «landed» checked? → A: a wrapper `answerLanded` in main around `answerAgent`, used only by the card's IPC handler: snapshot hook `at` and pane text, send, poll both (assumed; rejected: the window polling `status.wait` after an immediate ok; matching Claude Code's prompt text in the pane).
- Q: (spec-reviewer) W340 contradicts W76's «show «Enviado»» on press? → A: W76 is amended here: «Enviado» once main confirms (W339), «Sending…» until then (assumed).
- Q: (spec-reviewer) A pane that changes on its own (a timer, a spinner) reads as landed? → A: yes, reading A kept and named as a ceiling; Claude Code draws nothing moving while it waits at a prompt (assumed; if wrong, the check must compare only the prompt's lines).
- Q: (spec-reviewer) The row's card and the strip's card show one wait; the one not pressed could send again during the 4 s? → A: main refuses a second card answer to a work while one is still landing, with «An answer to that agent is already on its way.»; the `ANSWERED` event (next question in the other card) fires after main's answer, as today (assumed).
- Q: (spec-reviewer) In a window too short for both, which side wins? → A: the terminal keeps 180 px and the strip keeps 64 px (one option, scrolling); what does not fit is cut by `.pane`'s `overflow: hidden`, and main's floor (W338) still holds (assumed).
- Q: (spec-reviewer) Does «Pausar» (W294) go through the wait? → A: no: it is `pauseAgent`, not a card answer; it keeps its immediate answer (assumed).
- Q: (real-app drive) A 3 KB command pushed «Permitir» and the «did not arrive» problem below the strip's fold: is that in scope? → A: yes: the question text scrolls in its own box of 8 lines (`.term-ask .ask-q`), W337 grows that clause; the row's card in the sidebar is still out (assumed).
- Q: (real-app drive) At 800 px the «did not arrive» problem landed under the strip's fold → A: the card scrolls the problem into view when it appears (W340) (assumed).
- Q: «offers to send it again»? → A: the existing error shape (`Problem` with «Try again», W76), which presses the same choice again; the sentence is «The answer did not reach the agent: its prompt is still on screen.» (assumed).

### Ignored files never decide the mode (#2) (ignored-files-not-dirty, 27 nov 2026)

- 2026-11-27 · W2 was a deliberate choice (ignored config files make a worktree lose them). It is reversed here on the issue's authority, **assumed** as the owner's intent from the invocation; what it costs is the `.env` case above, answered by W4's override. Ceiling: a repo whose work needs an ignored file in the checkout and is never overridden gets a worktree that lacks it; the upgrade path is copying a listed set of ignored files into the worktree, a separate change.
- 2026-11-27 · The criterion ids are W400+ because `card-answer-lands` runs in parallel and takes the next free ids (invocation).
- 2026-11-27 · Acted on the fresh reader's findings: W1 amended (signals count), W2's internals clause dropped, W400's reason tied to W1, `NOISE` settled, landing named as phase 8. Left as they are: W400/W401 overlap with W2 (each fails alone in its own test), W401's faked `du` (the real size path is W3's own test).
- 2026-11-27 · Bug order: the proofs are written and seen red before `detectMode` changes.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Filter ignored files by extension (media out, config in) | A guess about names; fails on the next file, and the issue says an ignored file should never decide. |
| `git check-ignore` to tell pattern-ignored from listed-ignored | Both kinds are equally ignored; the distinction is not what separates `.env` from a gif. |
| Ask the person at registration | A new stop in Settings for what the issue calls a bug; W4 already is the person's lever. |

#### Decision log, answers as given (2026-11-27)
- Q: the invocation says "dirty tree", the code has no such check on this path: which rule changes? → A: W2, the ignored-file signal of `detectMode`; W8's porcelain check is correct and stays (assumed). If wrong: nothing else reads ignored files, so only W2 moves.
- Q: drop the ignored-file signal entirely, or narrow it (e.g. skip media extensions)? → A: drop it entirely, as the issue's Expected says; a name-based narrowing is a guess that fails on the next filename (assumed). If wrong: a repo with an ignored `.env` now gets a worktree without it, and the person sets in-place by hand (W4).
- Q: should untracked, not-ignored files count, as the issue's Expected allows? → A: no; `detectMode` never looked at them and the issue's repro does not need it (assumed). If wrong: a new criterion, not a change to these.
- Q: approach fork: delete the ignored-file branch, vs keep it behind a filter (extension or `git check-ignore` on pattern kind), vs ask the person at registration? → A: delete the branch (assumed). The filter loses on the next filename; the prompt adds a stop to a registration flow the issue calls a bug. If wrong: the `.env` case returns as a regression the person feels in a worktree without it.
- Q: the invocation ran through the Libretto flow with no stop before code → A: the document was carried into phase 6; the fresh reader's findings acted on are named below once `review-spec` has run (assumed).

### Push guard reads commands, not text (push-guard-heredoc, 27 nov 2026)

- (2026-11-27, push-guard-heredoc) Quoted strings are emptied except the argument of `sh|bash|zsh` with a `-…c` flag cluster; heredoc bodies are removed only when a delimiter line closes them (assumed). Ceiling: `"$(git push)"` and an unquoted heredoc body's `$(git push)` are expanded by the shell and are no longer seen; `sh -c "git commit -m 'git push'"` still asks; an unterminated heredoc body mentioning push asks; `\EOF` openers are not recognised; the upgrade is a real tokenizer.
- (2026-11-27, push-guard-heredoc) W59's earlier ceiling about a `push` word in a commit message (the spec's Q line near «Does the push stop in Automatic…» keeps the history) is superseded for quoted messages: at landing W59's text is replaced, not appended.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A tokenizer / shell parser | The ask forbids a parser dependency; a hand-rolled one is far more code than the bug |
| Test `UPLOAD` per line | Fixes the issue's heredoc, but not a one-line `git commit -m "… git push …"` |
| Blank every quote, `-c` included | `sh -c "git push"` and `bash -c 'git push origin x'` are W59's own cases and must keep asking |

#### Decision log, answers as given (2026-11-27)
- Q: A quoted string is not a command, but `sh -c "git push"` and `bash -c 'git push origin x'` are (W59's own cases)? → A: the quoted argument that follows a `sh`, `bash` or `zsh` command and its flags, the last flag cluster ending in `c` (`-c`, `-lc`, `-ec`), is kept; every other quoted string is emptied (assumed; if wrong, `sh -c "git push"` stops asking, or a commit message mentioning push asks again).
- Q: Which `<<` opens a heredoc? → A: `<<` or `<<-` (never `<<<`), optional spaces, an optional quote and a delimiter starting with a letter or `_`; it only counts when a delimiter line follows (exactly the delimiter, leading tabs allowed for `<<-` only): then the lines between the opener's line and the delimiter line, delimiter included, are dropped. With no delimiter line nothing is dropped, so an unterminated or fake opener (`echo "a <<EOF"; git push`, `$((a << b))`) can never hide a push (assumed; if wrong, an unterminated heredoc body mentioning push asks, which fails towards asking). `\EOF` is not recognised.
- Q: Does `gh pr create` / `glab mr create` get the same treatment? → A: yes, one cleaned text for the one regex (assumed).
- Q: (phase 5) Which approach? → A: two `String.replace` passes over the command (heredoc bodies, then quotes), then the unchanged `UPLOAD` (assumed; rejected: a tokenizer, which the ask forbids as a parser dependency and is more code; testing the regex per line only, which fixes heredocs but not `git commit -m "… git push …"`). If wrong, the helper is replaced behind the same function.
- Q: (invocation) What did `/libretto-attacca` answer? → A: it carried this document past the stop into phase 6 and the push of the branch plus a PR against main, never a merge; the fresh reader's findings the run acted on are listed under «Reviewer findings acted on» at the end of this document (assumed).
- Q: Where does the helper live? → A: in `claude-hook.mjs` beside `UPLOAD`, covered through the hook cases in `agent.test.ts`; no new file (assumed; if wrong, move it next to `keepgoing.mjs`).

### Answered means working (answered-means-working, 27 nov 2026)

- (2026-11-27, answered-means-working) The answered wait is kept in main, keyed by session, `at` and kind; the hook's state file is untouched (assumed). Ceiling: not persisted, so a restart of Atril reads the stale `needs-you` again; a second wait in the same second with the same kind is not told apart; the upgrade is a hook that writes `working` on its own, which has no event to hang on today.
- (2026-11-27, answered-means-working) Only Allow and the last question mark the wait as answered; Deny, an earlier question and a go-on do not (assumed). Deny is the one to revisit once a real Claude Code shows what follows an Escape-deny.
- (2026-11-27, answered-means-working) W75's «while it is needs-you» now reads the state as main reads it, so an answered wait is not needs-you (W75 amended); W76's «disabling the card until the state changes» is unchanged: the state now changes at once.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The hook writes `working` itself on the answer | No hook event fires at the grant (issue #11); Atril would have to tell the hook, and the hook is out of scope |
| Mark answered in `answerAgent` (on keys sent) | W339 exists because keys sent is not landed (issue #6); a deaf pane would read `working` |
| Mark by session only, clear on any file change | Needs a watcher or a poll compare; the `at`+kind key is stateless to read and mirrors `progress` |
| Write `working` into the state file from main | Two writers of one file; races the hook's own write and loses the Notification text the card shows |
| Mark Deny too | An Escape-deny interrupts the turn and no Stop follows, so `working` would stick on an idle agent |

#### Decision log, answers as given (2026-11-27)
- Q: Where does «answered» live: in the hook's state file or in main's memory? → A: in main's memory, keyed by session and by the wait's `at` and kind; the hook and its state file stay byte for byte (assumed; if wrong, an Atril restart during the command reads needs-you again until the next hook write, and the state file would need a hook change instead).
- Q: Which answers turn the work to working? → A: Allow and the last question of a question call. Not Deny (Escape interrupts the turn and no Stop follows, so `working` would stick on an agent that sits idle), not a non-final question (the next one is still due), not a go-on (its own message fires UserPromptSubmit) (assumed; if wrong, a deny would read needs-you until the agent speaks, or a multi-question call would hide its remaining questions).
- Q: When does it read needs-you again? → A: when the hook writes a wait with another `at` or another kind, or any other state; a same-second, same-kind wait is not told apart (assumed ceiling; human latency plus the 500 ms landing poll makes it improbable).
- Q: (phase 5) Which approach? → A: a Map in main keyed by `at` and kind, read by `hookState`, `waitOf` and `answerAgent` (assumed; rejected: the hook writing `working`, marking on keys sent, writing `working` into the state file from main). If wrong, the memory is replaced behind the same three reads.
- Q: (invocation) What did `/libretto-attacca` answer? → A: it carried this document past the stop into phase 6 and the push of the branch plus a PR against main, never a merge; the fresh reader's findings the run acted on are listed under «Reviewer findings acted on» at the end (assumed).

### Add a repo by its path (#1) (add-repo-by-path, 27 nov 2026)

- (2026-11-27, add-repo-by-path) The typed path ends in `registerRepo`: same git top level, same id derivation, same `id-taken` and `invalid-id` answers as the picker. Nothing about registering is duplicated.
- (2026-11-27, add-repo-by-path) Path field, not drag-and-drop (assumed). If wrong: a drop handler sends the dropped path to the same `atril:repos:addPath`; nothing in main changes.
- (2026-11-27, add-repo-by-path) Only `~` and `~/…` expand (assumed). If wrong: `~name` is added in `expandPath` only.
- (2026-11-27, add-repo-by-path) A subfolder registers its git top level; an already registered folder returns the existing repo (assumed). If wrong: refuse in `addRepoByPath` before `registerRepo`.
- (2026-11-27, add-repo-by-path) The picker's S13 line stays as it is (assumed). If wrong: amend S13 and give `settle`'s picker branch the same `Problem`.
- (2026-11-27, add-repo-by-path) `bocetos/` and the tour are untouched (assumed, see the decision log).
- (2026-11-27, add-repo-by-path) The window shows nothing for a failed git install started from the card's fix, as `sharedFix` does elsewhere (assumed). If wrong: show a second `Problem` from `installTool`'s `{ error }`.
- (2026-11-27, add-repo-by-path) Starting an add by one route clears the other route's message; field and button stay visible while the id prompt shows (assumed). If wrong: only `Repos.tsx` changes.
- (2026-11-27, add-repo-by-path) ponytail: one extra `git rev-parse` per typed path (about 125 ms on Pau's Mac) so the refusal can carry git's own stderr, instead of widening `registerRepo`'s answer; ceiling: if a second caller wants git's stderr, move it into `registerRepo`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Overload `atril:repos:add` with an optional path | The handler's contract is «main opens the picker» (W158); one channel meaning two things hides the trust boundary. |
| Validate and expand in the window, send a «checked» path to `addWithId` | The window must never decide what is a folder, and only main knows the home (`userHome()`); `addWithId` would also skip the id-taken answer for the typed path. |
| Drag-and-drop onto the card | Needs `webUtils.getPathForFile` in preload, a second way across the boundary; the invocation asked for typing or pasting. Kept as a later add on the same IPC. |
| Widen `registerRepo` to return git's stderr and drop the pre-check | Touches the picker's path and `create.ts`, which also call it; one extra `rev-parse` is cheaper than that blast radius (ponytail, ceiling in Prior decisions). |

#### Decision log, answers as given (2026-11-27)
- Q: path field or drag-and-drop onto the card? → A: the path field, as the invocation says «type or paste a path»; drag-and-drop is out (assumed: the issue says «or», and a drop needs `webUtils.getPathForFile` in preload, a second path through the trust boundary; if wrong, a drop handler calls the same `atril:repos:addPath`).
- Q: which `~` forms expand? → A: `~` alone and `~/…`, to the person's own home; `~name/…` is not expanded and is refused as not absolute (assumed: resolving another user's home needs the user database and nobody asked; if wrong, expand it in main only).
- Q: a path inside a repo, not at its root? → A: registers the git top level, exactly as the picker does through `registerRepo` (assumed: one rule for both ways in).
- Q: an already registered folder? → A: no error, the existing repo comes back, as the picker does today (assumed).
- Q: does the picker's own bare «not a git repository» line (S13) become a `Problem` too? → A: no, out of this change; S13 stays as it is (assumed: the invocation scopes the error rules to the new path; if wrong, amend S13 and the picker branch of `settle`).
- Q: whose is the home when a test runs? → A: main reads it through `userHome()` (the one place allowed to, W210/W212); main tests give it their own `HOME` (assumed: lesson «a check that reads the user's home needs the test to own that home»).
- Q: which approach (the fork)? → A: a new `atril:repos:addPath` and `addRepoByPath` in main, ending in `registerRepo` (assumed, the recommended one: it keeps «the window sends text, main decides» and reuses every registering rule; if wrong, nothing user-visible changes, only where the check sits). Rejected: overloading `atril:repos:add` with an optional path (the handler is «main opens the picker», W158, and one channel would then mean two things); validating in the window and sending a «checked» path to `addWithId` (the window must never decide what is a folder, and `~` needs main's home).
- Q: (cold review, run as the author) W440 against W441 for blank text? → A: W441's check runs first and W440 is scoped to what it lets through (acted on).
- Q: (cold review) `detail` when there is no text, or a NUL byte? → A: empty for that first sentence, in both cases (acted on; if wrong, show the text for NUL).
- Q: (cold review) is «There is no folder» also for an unreadable folder? → A: yes, any `stat` failure: the message names the path and Atril cannot add what it cannot examine (acted on, assumed).
- Q: (cold review) what do `StateProblem` and `not-a-git-repo` from `registerRepo` do in W443? → A: come back unchanged with `path`; the card shows the S33 problem for the first (W447) (acted on).
- Q: (cold review) what is `path` for a subfolder? → A: the typed text resolved, never the top level (acted on).
- Q: (cold review) does the field empty after the id prompt? → A: yes, whenever a repo is registered by either route (acted on).
- Q: (cold review) do field and button stay while the id prompt or the picker error shows, and do the two messages coexist? → A: they stay; starting an add by either route clears the other's message (acted on, assumed; if wrong, only the card changes).
- Q: (cold review) the «Choose a folder…» label and a failing git install? → A: the label lives in the card, `fixLabel` is left alone; the install's answer is ignored as `sharedFix` does everywhere (acted on, assumed; if wrong, the card shows a second `Problem`).
- Q: (cold review) which box owns the mock default and the Spanish entries, and what closes box 3? → A: box 1 owns the default and main's keys, box 2 the override and the card's keys; box 3 closes no criterion and passes only on its listed observations (acted on).
- Q: (the stop before code) → A: answered by the invocation (`/libretto-attacca`): the document is written, cold-reviewed, committed and carried into phase 6; the run acted on every finding above and rejected none. The reviewer also noted the box-1 tests already existed, written red while it read; they were written against the contract before its report and adjusted where it asked.
- Q: (while building box 2) the existing test «adding a repo asks for a free id» looked for the only `textbox` in the card, and the new field makes two. → A: its selector now names the id prompt by its label («Ya hay otro repo con ese nombre. Elige otro id.»); the assertions are untouched (S12 stays proved as it was).
- Q: (while building box 2) `settings.test.ts` «saved token cannot be seen again» counts every `input` in Ajustes except `#jira-board`; the Repos card now has one. → A: the path field gets `id="repo-path"` and the test's selector excludes it too (`input:not(#jira-board):not(#repo-path)`); its intent — no credential field is left once the token is saved — and its other assertions are unchanged.
- Q: criterion ids? → A: W440 onward in both specs, the card's too, as the invocation says; no `S` ids (Pau).
- Q: `bocetos/novedades.html`, `bocetos/fase1-nucleo.html` and a photo? → A: not in this change: `bocetos/` is local-only and absent from this worktree (assumed: CLAUDE.md says it lives on Pau's disk; the real-app drive is still done and reported; if wrong, Pau adds the section from the drive's screenshot).
- Q: a tour step (W23) for the new field? → A: none: the field lives inside the Repos card that the `repos` step already points at, and no rail screen or primary control is added (assumed; if wrong, W23's proof lists the target).

### Carry ignored config into worktrees (#9) (carry-ignored-config, 27 nov 2026)

- (2026-11-27, carry-ignored-config) Only new worktrees are carried into (assumed). If wrong: nothing to add; in-place already works in the checkout.
- (2026-11-27, carry-ignored-config) Suggestions are never ticked for the person (assumed). If wrong: save the suggestions on first open.
- (2026-11-27, carry-ignored-config) The dependency/build folder set is fixed in code (assumed); ceiling: a project with another build folder name sees it suggested and simply does not tick it.
- (2026-11-27, carry-ignored-config) «Never committed» is enforced by `git check-ignore` in the new worktree; a file not ignored there is refused (assumed).
- (2026-11-27, carry-ignored-config) A failed carry never blocks the open; the header says so (assumed). If wrong: return the failure from `prepare`.
- (2026-11-27, carry-ignored-config) At most 20 entries, 300 characters each (assumed); ceiling: a repo needing more is setting up an environment, not carrying config.
- (2026-11-27, carry-ignored-config) ponytail: the realpath checks and the copy are two steps, not one atomic open; a file swapped for a symlink between them in the person's own checkout is a race against the person, not an attacker. Upgrade path: open with `O_NOFOLLOW` and copy from the handle.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A git `post-checkout` hook installed in the repo | Writes into the person's repo config and fires on their own checkouts and other tools' worktrees. |
| The copy as `openWorktree`'s `prepare` callback | `prepare` belongs to the caller (W102) and its error undoes the open; W484 says a failed carry never blocks the work. |
| Read the file and write it with `writeFile` | Pulls the secret into the JS heap, one log line away from leaking (W485); `copyFile` never does. |
| Save the list from `git status --ignored` instead of `ls-files` | Same data, a second parser; the issue names `ls-files`, and `detectMode` already runs it. |

#### Decision log, answers as given (2026-11-27)
- Q: which works get the files? → A: only a new worktree (`openWorktree` in worktree mode, `existing` MR branches included); in-place and review works already run in the checkout that holds them (assumed; if wrong, nothing to add: in-place has the files by construction).
- Q: are suggestions ticked by default? → A: no; suggestions are shown unticked and only what the person ticks is copied (assumed: a media file or a 2 GB dump is ignored too, and copying it unasked is worse than one click; if wrong, `suggestCarry` results are saved on first open).
- Q: what is «outside dependency/build folders»? → A: a fixed set of folder names, any segment of the path: `node_modules`, `vendor`, `dist`, `build`, `out`, `target`, `coverage`, `.next`, `.nuxt`, `.svelte-kit`, `.venv`, `venv`, `__pycache__`, `.cache`, `.turbo`, `.gradle`, `Pods`, `DerivedData`; plus `.DS_Store` files (assumed; if wrong, only the set changes).
- Q: a wholly ignored folder (`config/` holding only ignored files)? → A: `--directory` lists it as `config/`, a folder, which is never suggested and never copied; the person can type a file inside it (assumed; if wrong, expand folders with a second `ls-files` per folder, bounded).
- Q: how many entries, how long? → A: at most 20 entries of at most 300 characters; suggestions also cap at 20 (assumed: «a short list», and every entry costs a `check-ignore` on each open).
- Q: «never commit them»: how is it guaranteed? → A: a file is copied only when git in the new worktree reports it ignored (`git check-ignore -q`), so it never shows as a change and `git add -A` skips it (assumed; a file not ignored there is refused as `not-ignored`).
- Q: what if something is already at the destination (tracked on that branch, or a leftover)? → A: never overwritten; the file is reported `exists`, which is checked before `not-ignored`, so a file tracked on the branch reads `exists` (assumed).
- Q: does a failed copy stop the work? → A: no; the work opens and its header says what failed (assumed: the issue's own workaround is a work without the file; if wrong, the failure becomes a `prepare` error that undoes the open).
- Q: where does the work say it? → A: in the work's header, one line «Copied: …» and one «Not copied: … (reason)», from a `carried` field of the workspace record; names and reason codes only (assumed; a notice or activity line would be a second place to keep in sync).
- Q: the edit UI? → A: a «Carried files» button per healthy repo row, like «Harness», opening a panel with one checkbox per path (saved list ticked, suggestions unticked) and a field to type a path; each change saves at once (assumed; if wrong, only `Repos.tsx` changes).
- Q: a tour step (W23)? → A: none: the button lives in the Repos card the `repos` step already points at (assumed).
- Q: `bocetos/` pages and photo? → A: `bocetos/` is local-only and absent from this worktree; the real-app drive is still done and its screenshot attached to the PR (assumed, same as add-repo-by-path).
- Q: criterion ids? → A: W480 onward, both specs (Pau).
- Q: (cold review, run as the author) `exists` against `not-ignored` for a file tracked on the branch? → A: the first failing check in W484's order wins; `exists` comes before `not-ignored` (acted on).
- Q: (cold review) `mkdir` of the destination folder before its check could create folders outside the worktree through a tracked symlinked folder? → A: the nearest existing ancestor of the destination is resolved and checked before any write; a proof plants a symlinked folder in the branch only (acted on).
- Q: (cold review) throws other than the copy's (`lstat` EACCES, `realpath` ELOOP, `mkdir`)? → A: every step of one file sits in one catch: ENOENT on the source is `missing`, any other throw is `failed`; `carryFiles` never rejects (acted on).
- Q: (cold review) `config/`, a non-array, and a 21-entry list holding a bad entry? → A: a trailing `/` is an empty segment and refused; a non-array is refused naming the value as text; the count is checked first (acted on).
- Q: (cold review) W485's window half and «never read into the process» had no failing run? → A: W485 promises the record and main's console only; the window shows names by W487; `copyFile` stays an approach rule (acted on).
- Q: (cold review) the separator of «Copied: {files}»? → A: `, ` (acted on).
- Q: (cold review, settings) an unticked typed entry, the field after a refusal, the damaged file and the `Problem`'s button? → A: an unticked entry that is not a suggestion leaves the panel; the field keeps its text on a refusal; a damaged `repos.json` shows the card's S33 problem, as the mode select does; a refusal is a `Problem` with only «Close», because the fix is the panel itself (acted on, assumed).
- Q: (work review) the check order in W480 read «count first» while the code checks «non-array» first; and `styles.css` was missing from «In»? → A: the text now follows the code (the two cases cannot overlap) and `styles.css` is listed (acted on).
- Q: (the stop before code) → A: answered by the invocation (`/libretto-attacca`): the document is written, cold-reviewed, committed and carried into phase 6; the run acted on every finding above and rejected none. Box 1 and 2's tests were written red while the reviewer read, then adjusted to the amended criteria.
- Q: which approach (the fork)? → A: a `carryFiles(repoPath, worktree, list, run)` in `workspaces.ts` called inline by `openWorktree` right after `git worktree add`, its result stored on the record (assumed, the recommended one: one place, before `prepare` and the agent, inside the same undo). Rejected: a git `post-checkout` hook in the repo (writes into the person's repo config and runs on their own checkouts too); passing it as the `prepare` callback (that callback belongs to the caller, W102, and its error undoes the open, which W484 forbids).

### Tour skips steps with no target (tour-skips-missing, 8 dic 2026)

- 2026-11-09 (tour-new-screens): a change that adds a rail screen or a primary control owes W23 a step; W23's proof lists the targets. This change removes none of them.
- 2026-11-10 (expand-tour): tutorial copy is a claim about the code; no copy changes here.
- W23 (existing): start-mode and palette never have an element and show centred. Kept.
- The decisions logged above, 2026-12-08, all assumed (project autonomy rule): skip not fold; six optional steps; start-mode and palette stay; missing decided on Work at start and on arrival elsewhere.
- Stale in W23 and left for the amendment to fix: it says «24 steps» and lists a `flow-changes` target that no longer exists in `Tour.tsx` (25 steps).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Fold the missing steps into one summary card | One more card about parts that are not there; the issue allows it but skipping is smaller (decision log) |
| Skip only on arrival, no up-front scan | The total would drop mid-tour, so «Step 3 of 25» would become «of 19» later |
| Pass app state (works, MRs, tools) into `Tour` and decide there | Copies every render condition of six elements into the tour; drifts the day one changes |
| Mount every screen hidden to scan them all | Loads every screen's data at launch to answer a question about a card |

#### Decision log, answers as given (2026-12-08)
- Q: skip the steps with no target, or fold them into one summary step (the issue allows both)? → A: skip them (assumed: smaller, and a summary step is one more card about things that are not there; if wrong, add one centred step after the skipped ones)
- Q: which steps are skippable? → A: only the ones whose target can be absent: next-up, stages, flow-checklist, flow-subagents, mr-tools, doctor. Each gets `optional: true` in `Tour.tsx` (assumed: the issue names the first four plus start-mode and mr-tools; doctor is absent whenever no tool is missing, the same defect)
- Q: start-mode and palette never have an element by design (a dialog and an overlay). Skip them too? → A: no, they stay centred (assumed: skipping a step that can never have a target deletes it from the tour for everyone, and the issue's remedy is "steps whose target is missing"; the issue also lists start-mode, so if Pau wants it gone too, mark it `optional` and drop it from W23's centred clause)
- Q: where is "missing" decided? → A: on the Work screen at the moment "Show me" is pressed (it is always mounted, so the total is right from step 1), and on arrival at a step of another screen (those mount only when visited; today that is mr-tools alone) (assumed)
- Q: approach — the DOM decides (a `querySelector` on the step's `data-tour`), or the app passes state (works, MRs, tools) down to the tour? → A: the DOM decides (assumed: it is the same truth the spotlight already uses, so it cannot drift from what renders; passing state copies every render condition into the tour; if wrong, add a `present` predicate prop per optional step)
- Q: rejected → A: skipping only at arrival with no up-front scan (the total would change mid-tour); the tour reading app state (drift); mounting every screen hidden to scan them (invasive, loads all screens' data on launch); folding into a summary card (decided above)

### Responsive work layout (responsive-work-layout, 8 dic 2026)

- (2026-12-08, responsive-work-layout) The Libretto panel folds, not the sidebar (assumed). If wrong: swap the side.
- (2026-12-08, responsive-work-layout) A button in the work header opens the panel as a drawer over the centre; nothing is stored; Escape does not close it; opening a box's code closes it (assumed). If wrong: persist it, or add Escape.
- (2026-12-08, responsive-work-layout) The panel's track is `clamp(330px, 26vw, 560px)`; the diff does not wrap (assumed). If wrong: wrap the diff, fixed track.
- (2026-12-08, responsive-work-layout) One breakpoint, 1240 px (chosen by Pau at the stop, 8 dec 2026; the issue said ~1100), in CSS, for the fold and the steps. If wrong: 1100 px, with a terminal of ~352–480 px between 1100 and 1240, or a container query.
- (2026-12-08, responsive-work-layout) Below 1240 px the Spec and Plan buttons of a hidden step are out of tab and pointer reach (assumed: the issue asks for the current step only). If wrong: keep them visible beside the current step.
- (2026-12-08, responsive-work-layout) W525 composes with W540 (tour-skips-missing, landed on main during this build): W540 skips an optional step whose element is not in the document; W525 shows without a spotlight a step whose element is there but measures 0×0, as the folded panel's do. A folded panel's steps are therefore shown, centred, not skipped (assumed). If wrong: treat a 0×0 target as missing in W540's scan too, one condition.
- (2026-12-08, responsive-work-layout) `minWidth` 1080 → 900 (assumed). If wrong: restore it and drop W526.
- (2026-12-08, responsive-work-layout) The sidebar keeps 300 px at every width (assumed). If wrong: one `clamp`.
- Ceiling: the rules are proved from `styles.css` text, as W337 does; the box sizes at 900, 1280 and 1920 px are proved only by the drive.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A `useMediaQuery` hook choosing layout classes in React | The breakpoint would live twice (hook and CSS), jsdom needs a `matchMedia` mock that already has one fixed answer (`dark`), and the first paint flashes the wrong layout. |
| Fold the sidebar instead of the panel | The sidebar is how a person switches work; focus mode already hides it for whoever wants the room. |
| Stack the panel under the terminal | Takes back the vertical room `fit-flow-panel` spent a change winning; at 900 px tall the terminal is already short. |
| A container query on the centre column | The repo has none; the issue speaks in window widths; and the same breakpoint then serves the fold, the steps and the button. Worth reconsidering if the centre gets narrow for another reason (a bigger font, a wider sidebar). |
| Wrap the diff on wide windows | A diff's columns are what the panel is for; growing the panel shows more of them. |
| Store the drawer's state in `ui.json` | A new persisted field for something the person re-opens in one click; named as the first extension if it annoys. |

#### Decision log, answers as given (2026-12-08)
- Q: Interview? → A: zero questions. The issue and the code settle the shape; the repo's autonomy rule says take the recommended option and mark it `(assumed)`. The assumptions are below, each with what changes if it is wrong.
- Q: Which side folds below 1240 px, the sidebar or the Libretto panel? → A: the Libretto panel (assumed). The sidebar is how a person switches work; the panel is detail they open when they want it. Focus mode (W77) already hides the sidebar for whoever wants every pixel. If wrong: fold the sidebar instead; W521 and W522 swap sides and the button moves to the sidebar's head.
- Q: How does a folded panel come back? → A: a button in the work header (`.wtools`, beside Uno/Todos and focus), `aria-expanded`, opening the panel over the right edge of the centre column as a drawer; no stored state, closed on every load (assumed). The panel stays mounted (hidden by CSS), so its polling and tab survive. If wrong: persist the choice in `ui.json`, one field.
- Q: Does the drawer close on Escape or when the person clicks outside? → A: no; only its button closes it, and opening a box's code (`onBig`) closes it so the code is not covered (assumed). Escape is already taken by the document modals and the code view. If wrong: add a keydown on the aside that ignores events from inside a modal.
- Q: Wide windows: grow the panel or wrap the diff? → A: grow, `clamp(330px, 26vw, 560px)` (assumed). 330 px stays the floor, so 1280 px looks as it does today (26vw = 333 px); 1920 px gives ~499 px. Wrapping would break a diff's columns, which is what the panel exists to show. If wrong: keep the track fixed and add `white-space: pre-wrap` to the diff text.
- Q: Collapse the steps with JS or CSS? → A: CSS only, one breakpoint (`max-width: 1239px`, chosen at the stop of 8 dec 2026 in place of the issue's ~1100: with the panel in the grid the terminal is ~352 px at 1100 and at least 480 px from 1240; the MR screen folds at 1100, a different number on purpose) (assumed). Non-current steps become visually hidden, not `display: none`, so a screen reader still hears done/pending; when no step is current nothing is hidden. If wrong: a container query on the centre column instead of the viewport.
- Q: Lower the window's minimum width? → A: yes, from 1080 to 900 (assumed): the target size named in the run request, and the MR and Libretto-panel CSS already say "Pau's window is ~900 px". If wrong: restore 1080; the fold then shows only between 1080 and 1239 px and in a resized viewport, and W526 goes.
- Q: Narrow the sidebar too? → A: no (assumed). At 900 px with the panel folded the terminal pane is 900 − 74 (rail) − 300 − 44 (padding) = 482 px, about 60 columns, against ~300 px today. Whoever wants more uses focus mode. If wrong: a `clamp` on the sidebar track, one line.
- Q: (phase 5, the fork) How is the layout built? → A: CSS decides everything, one `@media (max-width: 1239px)` block plus a `clamp` track; React holds one boolean, `panelOpen`, that puts `panel-open` on `.body` (assumed, the recommended one: the rules and their proofs are the same text, no matchMedia mock, no flash on load). Rejected: a `useMediaQuery` hook choosing layout classes in React (a second source of truth for the breakpoint, and jsdom needs a mock); the panel stacked under the terminal (takes back the height fit-flow-panel fought for); a container query on the centre column (the repo has none yet, and the issue speaks in window widths). If wrong: the hook replaces the media block, the tests read the hook instead of the CSS.
- Q: (stop before code, 8 dec 2026) The cold review computed the terminal at ~352 px with the panel in the grid at 1100 px. Breakpoint 1100 or 1240 px? → A: «Subir el breakpoint a 1240 px (Recommended)». 1239 px folds, 1240 px does not; at 1240 the terminal is 1240 − 74 − 300 − 330 − 44 ≈ 492 px.
- Q: (phase 6, the drive at 900 and 1239 px) The header tools floated over the open drawer's tab row (the photo, not the numbers, showed it): how does the button stay clickable without overlap? → A: the button becomes a 22 px tab hanging from the top edge of `.body`, above the drawer, which starts 22 px below (assumed; replaces `.wtools` z-index 6). If wrong: a close button inside the drawer instead, in `FlowPanel`.
- Q: (phase 6) `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`, which CLAUDE.md says each landed function updates: → A: not updated (assumed): `bocetos/` is local-only on Pau's disk and absent from this worktree, so nothing there could be edited or checked; reported in phase 7. If wrong: Pau adds the section and the photos by hand from the PR's numbers.
- Q: (stop before code) What of the cold review's other findings? → A: applied with that answer: descendant selectors (`.uno` is `display: contents`), the drawer measured against `.body`, the false MR-breakpoint claim removed, W77's folded clause proved by W521, ⌘J opens whatever the width, «one test holds every clause» on W521, W523 and W524, the `id` carried by the flow-status delta, and the Spec and Plan buttons of a hidden step out of tab and pointer reach (assumed: the issue asks for the current step only; if wrong, keep those two buttons visible and show more than one step).

### A finished work from an older hook (finished-means-done, 8 dic 2026)

- (2026-11-27, finished-means-finished) No «final report» heuristic from prose — **amended here**: the ceiling «a `needs-you` written by a hook older than W220 keeps reading needs you until its next Stop or its merge» is lifted by W580; still no guessing from the report's words beyond W219's question test.
- (2026-12-08, finished-means-done) A file without an integer `blocks` predates W220 and is re-read under W220 in main; files with `blocks` are trusted as written (assumed).
- (2026-12-08, finished-means-done) Main never rewrites the state file; the hook stays its only writer (assumed). Ceiling: every read of such a file runs `openBoxes` on the work folder (one readdir plus a few small reads per poll); fine for a handful of works, cache by mtime if it ever shows.
- (2026-12-08, finished-means-done) The rules are imported from `resources/keepgoing.mjs`, never copied (the ask).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Rewrite old state files to `done` once at launch | A second writer of the hook's file, racing a live hook; and a migration for something a read can answer |
| Port `openBoxes` to TypeScript, or reuse `flow/checklist.ts` | Two definitions of «open box» drift; the ask says share; checklist.ts counts per change for the panel, not the repo-wide W217 scan |
| Apply the rule to every turn end, `blocks` or not | Would turn W225's cap and W228's stop-after-permission into `done`, both deliberate waits |
| Pass `ws.path` into `hookState`/`waitOf` | Changes four call sites (index.ts, quickReplies, pause, resume) for a lookup needed only on the rare candidate file |

#### Decision log, answers as given (2026-12-08)
- Q: How does main tell a file written before W220 from a turn end the current hook wrote on purpose (W225 cap or pause with open boxes, W228 a stop after a question or permission)? → A: the current hook writes an integer `blocks` on every write (W218, introduced with W217–W220); a file without it predates W220. Only those files are re-read under W220 (assumed; if wrong, a file from a hook between W218 and W220 would keep its needs-you, which no hook in the history wrote).
- Q: Which old turn ends stay a wait? → A: one with stored questions (a stop after a question, W228's shape), one whose text after «Claude dice: » ends with a question under W219's `proseQuestion`, and one whose work has an open box under W217's `openBoxes`; a permission or question kind is not a turn end and is untouched (assumed; if wrong, a finished old work that ended on a rhetorical question keeps its card, the safe direction).
- Q: Where is the work's folder read from? → A: the work's record (`path`), looked up by session only when the file is a candidate, so `hookState(session)` and `waitOf(session)` keep their signatures (assumed; if wrong, the callers pass the path instead).
- Q: Is the state file rewritten as `done`? → A: no; main reads it as `done` and leaves the file alone, the hook stays its only writer (assumed; if wrong, a migration writes `done` once).
- Q: (spec-reviewer F1) The stored text is flattened and clipped to 200 characters with «…»: is a clipped long message that ended in «?» a question? → A: no; W219's test runs on the stored text as it is, and a clipped one reads as not a question. The question in an old file is lost information, and the old files are a closed population (assumed; if wrong, such a work reads done and its question shows only in its text and terminal; the upgrade is reading the transcript, which the old file does not name).
- Q: (spec-reviewer F2) A record whose `path` no longer exists? → A: keeps needing you: `openBoxes` cannot tell «nothing open» from «nothing to look at», so main checks the folder exists first (assumed).
- Q: (spec-reviewer F5) Do the works that flip to done at launch notify? → A: no; the status poll's first pass only records (W15, «reopening Atril must not announce»); a flip after the first pass notifies as W15 says (assumed, read from status.ts).
- Q: (stop before code) Carry on to phase 6? → A: yes, with the findings above folded in; CLAUDE.md's autonomy rule answers the stop (assumed).
- Q: (phase 5) Which approach? → A: one predicate `finishedBefore220(session, file)` in status.ts, read by `hookState` and `waitOf` (assumed; alternatives in Approach).

### A merged work moves to Finished (#20) (merged-moves-to-finished, 8 dic 2026)

- W309, W313, W332, W336 stand; W309 is amended only to add the activity line.
- W96 stands, amended to hold merged works.
- All `(assumed)` answers in the decision log above, each with what changes if it is wrong.
- Root cause (8 dec 2026): the subtitle is the latest-activity line, not the state label; the list is `Sidebar` handing all records to one list. W309's proof seeded no activity, so it could never fail on the subtitle.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One `WorkspaceList` rendering both groups and owning the «Finished» fold | Moves `History`'s fold, its empty rule and its tests into the list; no behaviour gained, larger diff. |
| Main closes a merged work into a history line by itself | Stops an agent nobody asked to stop; the issue says the agent stays openable from Finished. |
| Keep merged rows in place and only sort them last | The issue asks for «Finished»; the count and the fold would still say they are in progress. |

#### Decision log, answers as given (2026-12-08)
- Q: Interview? → A: zero questions; the issue and the code settle the shape, the rest is assumed below (the repo's autonomy rule: don't ask, take the recommended option and mark it).
- Q: What is «Finished» for a merged work: the existing «Terminados» section, or a new group? → A: the existing section (W96): the issue names it, and one «Finished» is what the person already knows (assumed). If wrong: a second group beside it, same rows.
- Q: Does moving to Finished mean closing the work (agent stopped, history line)? → A: no: it stays a live record whose row only changes section, because the issue says its agent «can still be opened from there»; «Remove» still closes it into a history line (W95, W136) (assumed). If wrong: main would remove merged works by itself, which stops agents nobody asked to stop.
- Q: Is the section unfolded when it holds a merged work? → A: no: it keeps W96's «folded by default», and a person's own fold choice is kept; the count tells how many are in it (assumed). If wrong: one condition on `defaultFolded`.
- Q: What does a merged row drop, exactly? → A: the activity line (`.ws-act`) and nothing else: branch, repo line, «Merged», radar lines and subagent count stay as W309 left them (assumed). If wrong: hide more in the same `merged` condition.
- Q: ⌘1–⌘9 pick `workspaces[index]`, which would no longer match the visible order once merged works leave the list. → A: they pick the n-th work that is not merged, so the shortcut matches «Work in progress» (assumed). If wrong: a merged work reachable by shortcut again means indexing all records and sorting merged last.
- Q: (phase 5 fork) How do the merged rows get into «Terminados»? → A: `Sidebar` splits the records by `merged`; the live ones go to the existing «Work in progress» `WorkspaceList`, the merged ones to a second `WorkspaceList` passed as `children` of `History`, which learns to show itself and count for them (assumed, recommended: the rows, their hooks, W136's confirmation and «Remove» are reused as they are, about 25 lines). Rejected: (B) one `WorkspaceList` rendering both groups and owning the fold: moves `History`'s fold and its tests into the list for no behaviour gained; (C) main closing merged works into history lines: stops agents the issue says stay openable. If wrong: B, same criteria.
- Q: (review-spec) Where do the merged rows sit against W173's «Where most time goes» line? → A: first in the fold, then that line, then the history lines; W173 is amended to say the line leads the history lines, not the whole fold (assumed). If wrong: the line first, one reorder in `History.tsx`.
- Q: (review-spec) W136's sentence «…the work moves to Finished» on a merged row, which is already in Finished? → A: left as it is (assumed): the work does become a history line; a merged-specific sentence would be a new text key for no behaviour. If wrong: one `t()` key and its Spanish entry, chosen by `w.merged`.
- Q: (review-spec) A work that merges while its «Close» confirmation is open in «Work in progress»? → A: the row moves to the other list and the confirmation goes with it; the person presses «Remove» again (assumed, accepted: it stops nothing and loses nothing).
- Q: (review-spec) ⌘K? → A: the palette keeps listing every work, merged included; only ⌘1–⌘9 change (assumed). If wrong: the palette filter joins W562.
- Q: (review-spec) Stop before code: carry on? → A: the findings are acted on below and the stop is answered by the repo's autonomy rule («don't ask, take the recommended option»), not by a person (assumed). Acted on: W560's «count» named as the title's count; W561 split into W561 (what the row shows) and W563 (select and remove); empty-list clause added as W564; «ahead of the history lines» owned by W96 only; the 20-line cap named as history lines only; W309 now «whatever its text» and «in either section»; W173 amended; W562 says which order to seed. Noted, no change: Box 4 does not name W562 or W96 on purpose; Governs: untouched.
- Q: Does the «Work in progress» empty text show when every work is merged? → A: yes, it is the list's own empty state (W97's «Primeros pasos» keeps reading all records, so it does not appear) (assumed).

### Idle reminder leaves no activity line (idle-no-activity-line, 8 dic 2026)

- (2026-12-08, idle-no-activity-line) The idle test is W195's: `idle_prompt` or «waiting for your input» (assumed).
- (2026-12-08, idle-no-activity-line) Old stored idle lines are skipped when read, never rewritten (assumed).
- (2026-12-08, idle-no-activity-line) The empty-message Notification keeps its line (assumed).

### Idle reminder keeps a shell wait (idle-keeps-working, 8 dic 2026)

- 2026-12-08, Pau's brief and issue #23: the fix lives in the hook's `idle` branch, not in main.
- 2026-12-08, Pau's correction: only `working` with `waiting: 'shell'` is spared; every other `working` still waits on the reminder, because after an Esc no hook fires and the reminder is the only signal.
- 2026-12-08: the reminder from a shell wait leaves the file untouched, `idle` not set (assumed: `idle` only feeds a wait card's note). If wrong: a shell row needing a «quiet a while» note is a new criterion.
- 2026-12-08: dealt with in the hook, where the previous state is still known (assumed).
- W195 and W197 are amended to say `needs-you` or `done`, as the code already does, so neither reads as covering `working`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Stop writing only, leave old lines | Works already idle since before the fix keep the wrong subtitle forever: their agents send no new event. |
| Rewrite the stored `activity/*.jsonl` once at launch | Main would write a file the hook owns, for a closed population a read filter already handles. |
| Filter in the renderer's subtitle | Avisos, `newestLine` and the activity panel would still see the line; main is the one reader. |
| Leave any `working` state untouched | Pau's correction: after Esc no hook fires, so the reminder is the only signal that an interrupted agent waits; it would read `working` forever. |
| Write `{...prev, idle: true}` for a shell wait | `idle` only feeds a wait card's note; on a working state it is a flag nobody reads. |
| Main discards a `needs-you` + `idle` that follows a shell wait | By then the previous state is gone: the hook overwrote it. |
| Add `Notification` to `STATES` as `working` | Breaks permission prompts and real notifications (W197). |

#### Decision log, answers as given (2026-12-08)
- Q: Is this the trivial lane? → A: no; it changes what the hook writes and what main shows, and the old stored lines are a fork someone could disagree about, so it gets a contract of three criteria (assumed; if wrong, the contract is overhead on a small fix).
- Q: What counts as the idle reminder? → A: the same test as W195 and W87: `notification_type` `idle_prompt` or a message containing «waiting for your input» (assumed; if wrong, a differently worded reminder still leaves a line).
- Q: A Notification with an empty message and no type, which also wrote «Claude te necesita»? → A: unchanged; it is not the idle reminder and the issue does not name it (assumed; if wrong, it is one more clause in W620).
- Q: Old stored lines? → A: skipped in `readLines` when exactly «Claude te necesita» of kind `asks`, or «Te pregunta: Claude is waiting for your input» (the pre-W203 wording); the files are never rewritten (assumed; fixing only new writes would leave today's wrong subtitles, per «fix, don't sidestep»). Ceiling: a legacy empty-message Notification line has the same text and is skipped too.
- Q: Does the state file change? → A: no; W195 already keeps a waiting state as it was, and for another state the text falls back to «Claude te necesita» where it is shown (assumed).
- Q: (phase 5) Which approach? → A: `summarise` returns null for the idle reminder and `readLines` skips the two stored texts; rewriting stored files and filtering in the renderer lost (assumed per CLAUDE.md autonomy; if wrong, a one-off migration of `activity/*.jsonl` is added).
- Q: (spec-reviewer F1) W203's proof waits for an activity line from the idle message → A: it now waits for the state file; W203 itself is unchanged (assumed).
- Q: (spec-reviewer F2) Does W620's proof run the hook? → A: yes, `the hook appends nothing for an idle reminder` fires the real hook with both spellings; the `summarise` cases sit beside it (assumed).
- Q: (spec-reviewer F3) Exact or prefix match for the legacy text? → A: exact; the pre-W203 hook wrote the message verbatim, nothing was ever appended to it (assumed; if wrong, a suffixed line keeps showing).
- Q: (spec-reviewer F4) Text of a state file written by an idle reminder over a non-waiting state? → A: no `text`; wherever a wait shows it falls back to «Claude te necesita» (W177), and W205's `decidedLine` compares against the newest remaining line (assumed).

#### Decision log, answers as given (2026-12-08)
- Q: lane? → A: contract lane, not trivial: a bug in behaviour W195/W290 left unowned, so a criterion with a red proof comes first (write-spec step 0). No questions asked: the issue and the hook settle every fork (assumed).
- Q: does the reminder from `working` still write `idle: true`? → A: no, the file is left untouched; `idle` only drives «It has been waiting for you a while» on a wait card (AgentCard.tsx), and a working agent has none. If wrong: a working row would need a different «quiet for a while» signal, a new criterion (assumed).
- Q: the reminder with no state file at all? → A: unchanged, it writes `needs-you` + `idle: true` as before; nothing is known to be working (assumed).
- Q: approach? (superseded by the correction below: only a shell wait is spared) (A) in the hook's idle branch, a `working` prev leaves the file untouched; (B) same branch but write `{...prev, idle: true}` like W195; (C) main ignores a `needs-you` + `idle` that follows a `working` → A, recommended: the hook is the only place that still knows the previous state, and a no-write cannot be wrong about anything else (assumed). If wrong: B if a working row ever needs a «quiet a while» note; C lost, see the table.
- Q: after the cold review, how to go on? → A: "Corregir el documento y construir (Recommended)"
- Q: correction from Pau before building → A: "do NOT accept the Esc-interrupt risk. After Esc no Stop fires, so the idle reminder is the only signal that the agent waits; if idle never writes from working, an interrupted agent reads working forever. Narrow the fix: the idle reminder keeps the previous state only when it is working with waiting: "shell" (and keeps W195 for needs-you/done); from any other working state it still writes needs-you as today. Put that in the criteria and test both cases."

### Free-text answer on question cards (card-free-answer, 8 dic 2026)

- 2026-12-08, Pau's brief and issue #25: free text goes through the existing answer path, not a new IPC and not the composer (`compose`, W204).
- 2026-12-08: the selector's free-text entry is selected by the number `options.length + 1` pressed alone, its text typed as one literal line then Enter (assumed). If wrong: arrow keys or a bracketed paste, inside `answerAgent` only.
- 2026-12-08: the new choice is `{ question: i, other: text }`; the same `question` index rule as an option (stale index refused, W75).
- 2026-12-08: Other… is on non-multiSelect question cards only, in the row, the «Todos» card and the strip (assumed). Automático and N3 never pick it (assumed).
- 2026-12-08, Pau: a retry of a free-text answer reads the pane (`paneText`); text visibly there → Enter alone, not there → select the entry and type again; never type the text twice into the field (W648, W650, W651).
- 2026-12-08: a failed free-text answer leaves its question as next, so the same choice is accepted again and the field keeps its text (W648) (assumed).
- W75, W76 and W200 are amended below to name the new shape, key 5 and the last entry; none of their other words change.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| (B) Down arrows × n then type | Assumes the cursor starts on the first option; n extra keystrokes; no more verifiable than the digit W75 already uses. |
| (C) A new IPC with its own landing | Duplicates W339/W340 and the refusals; Automático and N3 would then touch two answer paths. |
| (D) Send through `compose` without choosing | It is the bug: a later message, not the selector's answer. |
| (E) The field in a modal | The card is a strip and a row; a modal hides the question being answered. |
| `pasteText` instead of `sendText` | A bracketed paste into the selector's input is one more thing Claude Code must support; literal typing is what a person does. Revisit if the real selector drops typed text. |
| A retry that always types again | Doubles the text in the field when the first attempt had already typed it; Pau's rule (W650, W651) replaced it. |
| A retry that always presses Enter alone | Submits an empty or wrong field when the first attempt died before typing; the pane read decides. |

#### Decision log, answers as given (2026-12-08)
- Q: lane? → A: contract lane: a bug in behaviour W75/W76/W200 left unpromised, so the criterion with a red proof comes first (write-spec step 0). No questions asked: the issue, the code and Pau's brief settle every fork (assumed).
- Q: how does Atril select the selector's free-text entry? → A: press the key of the number after the last option (`options.length + 1`), like W75 does for an option, then type the text, then Enter (assumed). If wrong: Claude Code numbers or focuses that entry otherwise (for instance only by arrow keys) and the keys land elsewhere; the change is one function in `answerAgent`, and the drive with a fake cannot tell, see Constraints.
- Q: how is the text delivered? → A: typed as literal characters (`sendText`: `-l` then Enter), one line: line breaks become spaces, controls dropped, as `planReply` (N3) does, because a newline typed into the pane would submit it before the Enter we send (assumed). If wrong: a bracketed paste (`pasteText`) when the selector's input handles it better.
- Q: key for Other… = 1–5 and not only 1–4? → A: yes: Claude Code allows at most 4 options, so Other… is at most the 5th entry (assumed).
- Q: does Other… also appear on `multiSelect`, permission and turn-end cards? → A: no. A multiSelect question stays «Answer in writing below» (W76, W200); permissions and turn ends have no selector entry to type into (assumed). If wrong: a multiSelect free text is its own criterion.
- Q: does Automático (W205) or a numbered Mac reply (N3) ever pick Other…? → A: no. Automático picks by «(Recommended)» as before; a reply past the option count stays literal text (assumed).
- Q: a length cap? → A: 2000 characters, refused beyond it with a sentence, and the field's `maxLength` stops it in the window; main never trusts the window's value (assumed).
- Q: (phase 5 fork) which approach? → A: (A) a new `{ question, other }` shape through the existing `answerAgent`/`answerLanded`, pressing the number `options.length + 1`, typing the line, Enter; the field inline in the card (assumed, recommended: it reuses W339's landing, the refusals and the card's «Sending…»/«Try again» untouched). If wrong: B or C below, inside `answerAgent` only.
  - Rejected (B) reach the entry with Down arrows × n and type: it assumes the cursor starts on the first option and costs n keystrokes with no gain over the digit W75 already relies on.
  - Rejected (C) a new IPC (`status.answerOther`) with its own landing: duplicates W339/W340 and the refusals, and Automático and N3 would then reach two answer paths.
  - Rejected (D) send the text through `compose` (W204) after choosing nothing: it is the bug, a later message and not the selector's answer.
  - Rejected (E) the field in a modal: the card is a strip above the terminal and a row in the sidebar; a modal hides the question being answered.

- Q: (cold review: the retry after a failed answer) what does «Try again» do for a free-text answer? → A: Pau, verbatim: "On the retry: Enter alone is only safe if the typed text is visibly in the selector free-text field (read the pane with paneText). If it is there, press Enter; if not, select the free-text option and type it again; never type it twice into the field. Put that in the criterion and test both paths." Written as W648, W650 and W651. The earlier idea (always retype on retry) is dropped.
- Q: (cold review) W644 closes the field when the card moves on, W645 keeps it on an error: which wins? → A: a failed answer leaves the question as next (W648), so `wait.next` does not move and the field stays with its text; only a real move to another question or the end of the wait closes it (assumed).
- Q: (cold review) why does W640 press the digit without Enter? → A: `sendKey` adds an Enter that would confirm the free-text entry while its input is still empty, so the digit goes alone through `pressKey` and `sendText` supplies the Enter after the text (assumed). If wrong: if Claude Code needs Enter to open the input, the text lands before the entry is open; the fix is inside the one branch of `answerAgent`, and only a real Claude Code can tell (see Constraints).
- Q: (cold review) is the 2000 cap measured on the raw, trimmed or one-line text? → A: on the trimmed one-line text, the one that would be typed (assumed).
- Q: (cold review) are «Cancelar» and Escape live while «Sending…»? → A: no, they are disabled too, so nothing closes mid-landing (assumed).
- Q: (cold review) the joined criteria? → A: each says «One test holds a case per clause.» (the repo's own ceiling, W82) and W644's digit guard moves out to its own criterion (W649) (assumed).
- Q: (cold review) does the «Todos» card (`skipMultiSelect`) show Other…? → A: yes: `skipMultiSelect` hides only a multiSelect question, so a plain question shows Other… there too, as in the sidebar row and the strip. All three mounts (`WorkspaceList`, `Workspace`, `AgentsOverview`) pass `latest[id]?.at` as `activityAt`, so the field is keyed the same everywhere (assumed; read from the code).
- Q: (cold review) where does the fake `claude` live and how is it launched? → A: outside the repo, in the session scratchpad, not committed; Atril puts the login shell's PATH first, so the drive launches with `SHELL` pointing at a fake shell that, under `-ilc`, prepends the doubles folder (CLAUDE.md). The drive's result is recorded in the PR description, as `answered-means-working` did (assumed).
- Q: (box 1, found while building) `sendText` is said to drop control bytes: does it? → A: only in its read-only fallback; the normal `-l` send passes a raw `\x03`. Main drops them itself with `CONTROL`, now exported from `tmux.ts` (one word, named in Scope) and not copied; the same hole in `replyToAgent` (N3) predates this and is reported, not fixed (assumed).
- Q: (box 1, found while building) is «whitespace collapsed to one space» enough for the retry's pane read? → A: no: `capture-pane -p` breaks a long line at the pane's width, even mid-word, so both sides have all whitespace removed (assumed). If wrong: a false «not on screen» only retypes, which W651 allows.
- Q: (box 2, found while building) a question in prose has `options: []`: does it get Other…? → A: no. There is no selector entry to type into, and the key would be `1`, which main would press as a real option; Other… needs at least one option (W644, W646) (assumed).
- Q: (box 2, found while building) W647 had no red phase: why? → A: the card already sits outside the buttons that open a workspace, in the row and in «Todos», so the clause was true before the field existed; the test is proved able to fail by sabotaging the clickable container (assumed).
- Q: (box 2) Escape in the field does not stop propagation and focus is not restored after an error → A: accepted: the global Escape handlers belong to modals and panels that are not open together with a card's field in practice, and «Try again» is its own button; reported in phase 7 (assumed).
- Q: (cold review) the `CLAUDE.md` bytes? → A: it is 6950 against W235's 7000. Landing adds a «Last landed» entry and drops the oldest (about even) and this change adds a line under «Untested» (under 250 bytes): the builder trims prose in «Untested with real data» until `wc -c` is under 7000, removing no claim (assumed).

### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- 2026-12-09, Pau's brief: every error is a `Problem`; reopen through the existing reopen path (W141–W143); ids are the next free W range.
- 2026-12-09: IPC rejections read as the place's own sentence plus the rejection's text in the detail, prefix removed, with «Volver a intentar» (assumed).
- 2026-12-09: git failures in Libretto carry `fix: 'terminal'` (assumed).
- 2026-12-09: a gone reply carries `fix: 'reopen'`; the card and composer reopen with `workspaces.reopen(id, false)` then `openWorkspace(id)` (assumed).
- 2026-12-09: 401/403 on Jira, GitHub or GitLab carry `fix: 'token'`; Keychain not available carries `fix: 'keychain'` and opens Keychain Access (assumed). S34 is amended.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Strip the prefix and show main's thrown message as the sentence | Main also throws raw Node errors (EACCES …); the screen could not tell them apart. |
| A `fix: 'retry'` from main for rejections | A rejection never reaches main's answer; only the window sees it. |
| Reopen inside main when a reply finds the agent gone | Starts an agent the person did not ask for; W141 is a button. |
| Open the Keychain's own settings pane (`x-apple.systempreferences:`) | There is no pane for the login keychain; Keychain Access is where it is unlocked. |

#### Decision log, answers as given (2026-12-09)

- Q: Where do the new criteria live? → A: W652–W664 keep W ids (Pau's brief), each in the capability that governs its code: W652, W653, W659, W660, W661 in `workspaces` (this file); W654, W655 in `spec-work-inbox.md`; W656 in `spec-skills.md`; W657, W658, W662, W663, W664 plus amended S20 and S34 in `spec-settings.md` (assumed, after the cold review).
- Q: What does an IPC rejection say? → A: a sentence of the place's own («No he podido …»), what it stops, «Volver a intentar» repeating the same call, and the rejection's text, with Electron's «Error invoking remote method '<channel>': » and a leading «Error: » removed, folded under «Ver detalle». That is K8/K17's and M51's shape (assumed).
- Q: The «Nueva skill» dialog: main throws plain sentences («Ya hay una skill con ese nombre.») and raw ones (a filesystem error) alike; which shows? → A: the dialog's own sentence, «No he podido crear la skill.», and main's words in the detail; telling the two apart needs main to mark its sentences, which is out (assumed). Ceiling: a name clash now needs one click on «Ver detalle» to read why.
- Q: A git failure in Libretto: which button? → A: «Abrir en Terminal» at the repo (`workspaces.terminal({ repoId })`), as W131/W132 do for git in a workspace (assumed). `gitBroken` (git missing) is not split out here: the Terminal shows it.
- Q: How does «Volver a abrir» reach a gone reply? → A: main marks the gone answer `fix: 'reopen'` (`answerAgent`, `composeAgent`, `pauseAgent`, `resumeAgent`); the card and the composer show «Volver a abrir», which calls `workspaces.reopen(id, false)` (W141) and then `NavigationContext.openWorkspace(id)` (re-lists and selects it, so the terminal attaches as after W143's button); a W142 refusal replaces the problem with its own sentence and detail (assumed). The text in the composer stays.
- Q: The rejected token's button? → A: the button the row's step 1 already has («Crear token en Atlassian / GitHub / GitLab»), repeated under the error, for a 401 or a 403 (the token is wrong or lacks scopes) on Jira, GitHub and GitLab (assumed). Other statuses keep no button: «Guardar y comprobar» is the retry (S34).
- Q: Jira's non-2xx sentence? → A: W150's sentence for Jira plus «No se ha guardado.», `HTTP <n>` in the detail, the same as S34 does for forges; the number leaves the sentence (assumed).
- Q: Keychain not available: which button? → A: «Abrir Acceso a Llaveros», which opens macOS's Keychain Access (`open -b com.apple.keychainaccess`) through a new `settings.openKeychain` IPC; after unlocking it the person presses «Guardar y comprobar» again (assumed).
- Q: The doctor that could not check: which button? → A: «Volver a comprobar», which runs the doctor again; the row's sentence is «No he podido comprobar tus herramientas.» and the rejection goes to the detail (assumed).
- Q: The quick start from Tareas (one click, no dialog) rejected: where does it show? → A: in Tareas where `startError` shows today, now as a `Problem` with «Volver a intentar» that starts the same task again; main's own refusals there keep their current plain notice (assumed).

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

- (2026-12-09, stopped-looks-stopped) A work is stopped when `stateOf` answers `stopped` — the state label's own test — or when it is merged with no session (assumed). The close label instead follows W136's `alive`.
- (2026-12-09, stopped-looks-stopped) A cut subagent shows no duration: «cortado» and «✕», grey (assumed). Ceiling: when main learns when a session died, a frozen duration can replace it.
- (2026-12-09, stopped-looks-stopped) The last action of a stopped work keeps the hook's text behind «Lo último: » (assumed); past-tense verbs would need their own table.
- (2026-12-09, stopped-looks-stopped) The close action is a button inside the row's card, «Cerrar trabajo…» when alive and «Cerrar trabajo» when stopped; accessible name «Cerrar trabajo {branch}» (assumed).
- (2026-12-09, stopped-looks-stopped) F27/F28 are amended in flow-status; new ids are W (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `!w.alive` as the test | disagrees with the state label for up to one poll; existing tests seed `alive: false` with a working state |
| Main ends the subagent entries when the session dies | writes records for a display question; a reopened work would lose the truth that they never ended |
| A «⋯» menu for the close | a popup and its keyboard handling for one item |
| Close button absolutely positioned on the row | overlaps the full-width activity and radar lines |

#### Decision log, answers as given (2026-12-09)
- Q: What is «a stopped work» in the window? → A: one whose state reads «parado»: `stateOf(states, w) === 'stopped'` (the status poll says so as soon as tmux has no session, status.ts; with no state file, `!alive`). The same test the state label uses, so the row never says «parado» and «working» at once (assumed). If wrong: `!w.alive` alone, which would also cut a work whose state file still says working for up to one poll.
- Q: How does a cut subagent look? → A: in the row and the card, «{n} subagentes cortados» («1 subagente cortado») in the secondary grey instead of the blue count; in the panel, «✕» instead of the dot or «✓», «cortado» instead of the time, no clock ticking (assumed: we do not know when it died, so no duration is shown rather than a made-up one). If wrong: a frozen duration to the last activity line.
- Q: Last action in the past? → A: the latest activity line is prefixed «Lo último: {text}» in the row and the card; the text itself is the hook's and is not rewritten (assumed: turning «Editando» into «Editó» would need a second table of every activity verb). If wrong: a past-tense table in `activity-i18n.ts`.
- Q: Where does the close action go? → A: a small bordered button at the bottom right inside the row's card: the row button and a footer share one bordered `.ws-card` (a button cannot hold a button) (assumed). Rejected: a «⋯» menu (one more click and a popup to build, for one item). If wrong: the menu.
- Q: Its name? → A: «Cerrar trabajo…» while the agent is alive (a confirmation follows, W136) and «Cerrar trabajo» while it is stopped (it closes on the first click, so no ellipsis); accessible name «Cerrar trabajo {branch}» in both (assumed). The confirmation and the refusals (W135, W136) stay as they are.
- Q: Tests whose fixtures used a stopped work to prove live behaviour (`subagents.test.ts` W66 seeded `alive: false` and no state file, which reads «parado»)? → A: the fixture gains `states: working` (jsdom cannot mount xterm for `alive: true`); the assertion is unchanged, and the stopped case is a new test beside it (assumed: W66 now promises the blue count only for a work that is not stopped). The same `states: working` seed went into `activity.test.ts` «the feed shows the latest activity and the row does not» and `settings/language.test.ts` «claude and jira text stay as written», whose rows are live works; no assertion changed.
- Q: The panel's subagent criteria F27/F28 live in flow-status with F ids; the change was given W700+? → A: F27 and F28 are amended in `spec-flow-status.md` (an amendment keeps its id); every new criterion is a W id (assumed).
- Q: (spec-reviewer) The close label follows `alive` and W700 follows `stateOf`: which wins? → A: each keeps its own test on purpose (assumed): the label says «…» exactly when W136 will ask, which is decided by `alive` (whether there is a session to kill); W700 is about what the row reads. A row whose tmux session survives a dead pane can show cut subagents and «Cerrar trabajo…»: accepted, the confirmation is still true there.
- Q: (spec-reviewer) A merged work whose session died: `stateOf` answers `done`, so it would keep the blue count? → A: it counts as stopped too: W700's test is `stateOf === 'stopped'` or (`merged` and not `alive`), one helper `isStopped` in `agents.ts` used by the row, the card and the panel (assumed).
- Q: (spec-reviewer) An entry that gets an `endedAt` after the stop? → A: ended wins: «✓» and its duration, as F27 says for any ended entry (assumed).
- Q: (spec-reviewer) Where does the close sit against a hanging question card? → A: inside `.ws-card`, before the `AgentCard`, so Tab goes row → close → card, and the asking corners move to `.ws-card`; the class is renamed `.ws-remove` → `.ws-close` (assumed).
- Q: (spec-reviewer) `.agents/specs/README.md` still says «Quitar»? → A: it is generated by `libretto wiki`, which the landing runs; the prose at spec.md lines ~453 and ~1045 is history of earlier changes and is left as written (assumed).

### Copy and empty-state polish (copy-polish, 9 dic 2026)

- 2026-12-09, brief: reuse existing texts and components; one button for Jira in Tareas, the same «Abrir Ajustes» wording MR already uses for the bug form's link.
- 2026-12-09: I3 (Tareas without Jira shows «Conecta Jira en Ajustes» with a link) is amended by W726–W728.

#### Alternatives that lost

- (B) a plural-aware `t()`: more machinery than the one case needs.
- (C) `openSettings(section)` taking an argument: `openSettings` is passed directly as an `onClick`, so it would receive the click event.
- (D) dropping the chip for #5: it is the click target the tutorial points at.

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane (several visible promises change, I3 among them); no question asked, the brief settles every fork (assumed).
- Q: #5 «Jira: not connected» or drop the chip? → A: reuse the existing text «Jira: not connected» / «Jira: sin conectar» (the sidebar summary's key); the chip stays, because it is the click target to Ajustes and the tutorial points at it (assumed). If wrong: the chip hides while not connected.
- Q: the tutorial's step text still says «Not connected»? → A: left as is; it names the idea, and the chip still starts with «Jira: not connected». Changing the key would change a tutorial promise outside this brief (assumed).
- Q: #16 which texts? → A: the only masculine use is the Spanish of `Back to the terminal ⌘⇧E`; the header label becomes `t('terminal')` with the Spanish «terminal» (same word, so it now only travels through the i18n scan) (assumed).
- Q: #21 which «Close» survives in `QaHow`? → A: the bottom, primary one, beside «Mark as bug»; Escape and the focus trap (`useModalKeys`) still close it (assumed). `QaBug`'s header «Close» and its «Cancel» are different buttons and stay.
- Q: #21 «Prellenado» → A: «Rellenado con lo que vio el agente.» (key `Filled in with what the agent saw.`); it replaces the old key (assumed).
- Q: #21 when does `QaBug` mention Jira? → A: only when no Jira token is saved. Saved without a board hides «Create in Jira» as today and says nothing new (assumed). The link is `openSettings` from the navigation context and closes the form first.
- Q: #23 «opens Settings' Jira connection directly» → A: the navigation context gets an optional `openJiraSettings`; the app switches to Ajustes and Ajustes opens the Jira row expanded (the form), reset when the person leaves Ajustes (assumed). Rejected: scrolling to it, because the row is already first in Conexiones.
- Q: #23 which states hide the counter and «Refresh»? → A: only `unconfigured` (no token). A connected Jira that fails keeps both: the problem is shown with its own retry (I29) (assumed).
- Q: #25 what counts as empty? → A: no stored notices at all. A filter cannot produce an empty list while the filter chips exist, so the list-with-filter case is unchanged (assumed).
- Q: #39 name the branch in the hint? → A: no; the state read does not carry it. The hint says «the repo's current branch» (assumed). Claim checked in `queueIdea`: it commits `docs(queue): capture <name>` with the file as pathspec.
- Q: ids and files? → A: W720–W731 here (workspaces) and in `spec-work-inbox.md`/`spec-avisos.md`; I3 is amended (assumed).

### Palette actions and work states (palette-actions, 9 dic 2026)

- 2026-12-09, Pau's brief: reuse setters and navigation, no new IPC.
- 2026-12-09: order, hidden search text, reveal nonce as in the Decision log (assumed).
- W55 and W57 are amended below; none of their other words change.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One item per language | Doubles the list, shows the wrong language |
| A `>` commands mode | A second grammar for 11 items |
| A new IPC to open a card | The window owns navigation |
| DOM-poking the Connect button after navigating | Races the mount; a prop is testable |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: behaviour W55–W57 promise only partly; new criteria, red proofs first (assumed).
- Q: «searchable in both languages' visible text» means? → A: every static item (screens, actions) carries hidden search text, its label in English and in Spanish, matched with the same every-word, accent- and case-blind rule; the visible label stays the window's language (assumed). If wrong: match only the visible label.
- Q: which items? → A: the existing five screens' eight entries and five actions stay; new actions: Light theme, Dark theme, Auto theme, Original palette, Graphite palette, Language: Español, Language: English, Language: System, Connect Jira, Connect GitHub, Connect GitLab (assumed). Palettes are exactly those `Appearance` offers (`original`, `grafito`).
- Q: what do the theme, palette and language items run? → A: `useUi()`'s `setTheme`, `setPalette`, `setLanguage`, the same functions Settings' buttons call: no new IPC (assumed).
- Q: «Connect …» opens which card, and how? → A: Settings with that connection's row expanded and scrolled into view (the row's own Connect/Manage press), by a `reveal` nonce held in App and passed down `Ajustes` → card → `ConnectionRow`; it works when Settings is already open (assumed). Label is «Connect Jira» even when already connected: the row then shows its Manage body.
- Q: state wording and colours? → A: the item renders the same `StateLabel` the sidebar uses (icon, wording, `.state.<state>` token colours, «Merged» for a merged work), computed with the same `stateOf` over the same `status` feed (assumed).
- Q: order? → A: inside the workspaces group, needs-you first, every other state keeps the list's order (stable); the group stays after screens and actions, so an empty box still shows screens first (assumed). If wrong: put the needing works before the screens.
- Q: is the state searchable? → A: yes: the state's words in both languages are hidden search text of the work, so «necesita» or «needs you» finds the works that need you (assumed).
- Q: `status.list` once more in App? → A: yes, `useAgentStates()` in App, a second subscriber like the sidebar's; no new IPC (assumed).
- Q: (phase 5 fork) approach? → A: extend `PaletteItem` with `search?: string` (hidden text) and `state?`/`merged?`; the filter tests label plus search; (assumed, recommended).
  - Rejected: one item per language: doubles the list and shows the wrong language.
  - Rejected: a separate «commands» mode (`>`): a second input grammar for 11 items.
  - Rejected: new IPC to open a Settings card: the window already owns navigation.

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

- 2026-12-09: agents first, at most 3 chips, the tasks as one counted chip that opens Tareas (assumed).
- 2026-12-09: I9 links by `jiraKey`, else by the branch's last segment (key, key + one letter, key + `-…`), case ignored; N1 uses the same link (assumed).
- 2026-12-09: the status pill is hidden in «Por empezar», «En curso» and wherever it equals its section's title (assumed).
- 2026-12-09: «Lanza» shows `flowPrompt(key, auto)` alone, built in main (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep task chips and only stop wrapping | Hides the overflow instead of summarising it; the agent is still one chip among many. |
| A horizontal scroll in the strip | One line, but the agent that needs you can still be off screen. |
| Build the Libretto command in the window | Two definitions of the prompt; main's `flowPrompt` already is the one the start runs. |
| Drop `command` from the proposal | More churn (API, fixtures, IPC) for the same screen. |
| Hide every status pill | Loses which step a task is in under «En revisión y despliegue» and «Fuera del tablero». |
| Link only by `jiraKey` (today) | Rows with a work opened from «Nuevo trabajo» keep offering «Empezar», the finding. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: five visible behaviours, each with a criterion and a red proof (assumed).
- Q: how many agent chips fit one line? → A: at most 3, then «+{n}» for the rest; each chip is cut with «…» past its room and keeps its full text as `title` (assumed). If wrong: a different cap, one constant.
- Q: what does the tasks chip count? → A: N1's task items as main sends them, not the issues the window happens to have loaded (assumed): the count must not change with Tareas' refresh.
- Q: does ⌘↩ (N2) change? → A: no. It still opens the first item; agents come first, so with an agent waiting it opens that agent, and with only tasks it opens the first task's Start (assumed).
- Q: why did rows with a work still show «Empezar»? → A: the row already switches on `workspaceId`; the link misses works with no `jiraKey` (opened from «Nuevo trabajo» or «Nueva tarea» on a branch named after the key). I9 now also links by branch: its part after the last `/`, ignoring case, being the key, the key plus one letter (I10's suffix) or the key plus `-…` (assumed). If wrong: only `jiraKey` again, one function.
- Q: and the strip? → A: N1 leaves out a task by the same link (N1 amended), so a task with a work is in neither the strip nor offers «Empezar» (assumed).
- Q: label? → A: «Ir al trabajo ▸» (the Spanish the dialog's «Go to the work» already uses), aria «Ir al trabajo de {key}» (assumed).
- Q: which status pills go? → A: none in «Por empezar» or «En curso» (I11 defines them by the status, so the pill only repeats it in another word), and none whose text equals its section's title ignoring case and accents (a board column named after its status); in «En revisión y despliegue», «Fuera del tablero» and any other column the status says which step, so it stays (assumed).
- Q: the board notice? → A: «Elige tu tablero para ver sus columnas.» then a button «Abrir Ajustes» (the catalog's existing «Open Settings») (assumed).
- Q: what does «Lanza» show? → A: exactly the Libretto command, `/libretto:libretto-flow <KEY>` or `/libretto:libretto-attacca <KEY>` in Automático, built in main by the same `flowPrompt` the start runs; no `claude`, flag or path, as «Nuevo trabajo» (assumed). W175's clause about the shown command and its lessons flag goes: nothing shown carries flags any more.
- Q: the tour's step for the strip? → A: its text becomes «This strip gathers what is waiting for you: first the agents that need you, then how many tasks are waiting to start. Click an agent to go to its workspace or the tasks to see them in Tasks, or press ⌘↩ to go to the first. When nothing is waiting, it does not show.» / «Esta franja reúne lo que te espera: primero los agentes que te necesitan y luego cuántas tareas hay por empezar. Pulsa un agente para ir a su trabajo o las tareas para verlas en Tareas, o pulsa ⌘↩ para ir al primero. Cuando no hay nada esperando, no aparece.» (assumed).

- Q: (spec-reviewer) W766 contradicts W137's «and the command «Empezar» shows»? → A: yes; W137 is amended to drop that clause, its proof stays the run command's (assumed).
- Q: (spec-reviewer) the strip's count and the sidebar's «{todo} por empezar» (I12, I17) can differ? → A: yes, on purpose: the sidebar counts Jira's first column; the strip counts what is still to start, without the tasks that already have a work (assumed). W760 says so.
- Q: (spec-reviewer) N1 restated N1's «no open workspace» in other words? → A: N1 is amended to use I9's link and N1 is dropped; its test cites N1 (assumed).
- Q: (spec-reviewer) an `agent` item the window cannot match to a workspace? → A: not drawn and not counted in «+{n}»; when nothing is drawable the strip does not render, as today (assumed).
- Q: (build) `a11y.test.ts` required two tags per Tareas row (type and status)? → A: W765 removes the status tag where the section says it, so that check now requires the type tag and keeps «every tag has text» (assumed). Not a criterion's proof.
- Q: (spec-reviewer) which record wins when two branches match? → A: the first in `workspaces.json`'s order, as `listWorkspaces` returns it (assumed).

### Spec check button (spec-check-button, 9 dic 2026)

- 2026-12-09: the bundled `spec-drift` via `bash`, from main, cwd the repo's path, 60 s each, in parallel (assumed).
- 2026-12-09: show orphans, criteria without `Proof:` by capability and `NOT EARS` by change; dead globs and joined criteria are not shown and do not break «al día» (assumed).
- 2026-12-09: a file is revealed in Finder after main checks it is an existing file inside the repo (assumed).
- 2026-12-09: four failure kinds, each a Problem with one button; ripgrep's button runs `brew install ripgrep` in Terminal (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `spec-drift` from PATH | Not installed here; another version may differ from the contract Atril ships. |
| Run it in the window | The window never spawns; main is the one runner and the one that can time it out. |
| Have Claude summarise the output | The idea says no Claude, and the text is already structured enough to parse. |
| `shell.openPath` for the file | Could run a script from the repo; showing in Finder cannot. |
| Add `rg` to the doctor's tools | A new row on every Mac's tools list for a need only this button has. |
| Show every `--trace` section | Dead globs and joined criteria are noise for «what is thin»; the idea names two kinds. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: new IPC, new parsing, new window states, each with a criterion and a red proof (assumed).
- Q: which `spec-drift`? → A: the bundled one, `<librettoDir()>/skills/record-work/spec-drift`, run as `bash <path> --trace` / `--ears` so the exec bit never matters; not a `spec-drift` from PATH, which may be another version (assumed). If wrong: PATH lookup first, one line.
- Q: «in main»? → A: the Electron main process runs it (the window never spawns), with `cwd` the repo's registered path (its own checkout), not a worktree and not another branch (assumed). The script reads the working tree and `git ls-files`; it writes nothing.
- Q: timeout? → A: 60 s for each command, the runner's `timeoutMs` (SIGKILL, code 124); the two run in parallel (assumed). A repo with thousands of tracked files makes `--trace` loop in bash; 60 s is the line between slow and hung.
- Q: what does «Comprobar specs» show? → A: three kinds: orphans (files no spec governs), criteria with no `Proof:` grouped by capability with the spec file, and criteria that cannot fail (`NOT EARS`, from `--ears`) grouped by change file. Dead `Governs:` globs and joined criteria (`--trace`'s other two sections) are left out: the idea names orphans and missing proofs, and joined is a warning the script itself says never fails (assumed). If wrong: two more groups from the same parser.
- Q: what is «all clear»? → A: no orphan, no unproven criterion and no `NOT EARS` line. Dead globs and joined criteria do not break it (assumed).
- Q: «each with the file to open»? → A: every file path in the result is a button that reveals it in Finder (`shell.showItemInFolder`, as the skills screen does), never `openPath`, which could run a script from the repo; main refuses anything that is not an existing file inside the repo after resolving links (assumed).
- Q: a repo with `.agents/changes/` but no specs? → A: `--trace` prints «no specs found»; Atril says «Este repo todavía no tiene specs que comprobar.» (not «al día», which would be false) (assumed).
- Q: where does the button live? → A: under the repo selector, above the idea box, only when `libretto.state` answers a lists state (`queued` and `inFlight` keys, even with both empty: it follows Libretto); `none` and error states show no button (assumed).
- Q: failures? → A: four, each a Problem with what / what it stops / one button (CLAUDE.md «Errors»): ripgrep missing (exit 2 with «ripgrep» in stderr) → «Instalar ripgrep», which opens Terminal with `brew install ripgrep` through the doctor's `installTool` (a new `rg` entry that is not a doctor row), plus «Volver a comprobar»; the script missing from the bundle, a timeout (124), and any other failure or output without the script's own summary line → «Volver a intentar», stderr folded as the detail; a rejected IPC call → «Volver a intentar» (assumed).
- Q: does a result stay? → A: until pressed again or the repo changes; leaving the screen unmounts it; never stored (assumed). A check still running when the repo changes is dropped when it answers (W962). No watcher: «al día» is true at the time shown, and the line says when («hace un momento» is not built; the button itself is the refresh).
- Q: texts about counts? → A: written so no plural form is needed («Archivos que ninguna spec gobierna: {n}») (assumed).
- Q: (spec-reviewer) W950's states vs the log? → A: any lists state (`queued`/`inFlight` keys) shows the button; W950 says so and names its ceiling (assumed).
- Q: (spec-reviewer) `none` with `NOT EARS` lines? → A: «no specs found» wins: `--ears`'s lines are dropped and the answer is `none` (W961, split from W953) (assumed).
- Q: (spec-reviewer) `capability` of a change file? → A: the change folder's name (`.agents/changes/foo/proposal.md` → `foo`; `spec-<cap>.md` in it too) (assumed).
- Q: (spec-reviewer) the 160 cut on `NOT EARS`? → A: it applies to `unproven` texts only; `NOT EARS` keeps the script's own 70 characters and «…» as printed (assumed).
- Q: (spec-reviewer) what does `{n}` count? → A: orphans: all orphan files, not the 8 shown; criteria: all criteria, not groups (assumed).
- Q: (spec-reviewer) the reveal call's argument? → A: `(repoId, file)`; main finds the repo's path in the registry and refuses an unknown id (assumed).
- Q: (spec-reviewer) two failures at once? → A: timeout beats ripgrep beats any other, in W957's order (assumed).
- Q: (spec-reviewer) joined W950/W953/W959/W960? → A: split W953 (W961), W959 (W962), W960 (W963); W950 names its ceiling (assumed).
- Q: does `rg` need Atril's PATH? → A: main already sets `process.env.PATH` to the login shell's at start (W128), so `rg` from Homebrew is found; the child inherits it (no `env` passed).

### Compact needs-you row (compact-needs-you, 9 dic 2026)

- 2026-12-09: the sidebar row shows one compact line per kind of wait inside its button; the full card lives only in the strip and in «Todos» (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The balloon of `preguntas.html` option 8 | More UI (hover, pin, close) than the brief asks; the strip already is the answering place. |
| The question itself, truncated | Two words of a long question say less than «Te pregunta algo»; the title still holds it. |
| A separate «Responder ›» button under the row | A second focus stop and a nested-looking control for the same action as the row. |
| A new hook shared by the card and a new line component | Moves the wait reading out of `AgentCard` for one caller; the prop is smaller. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: a visible behaviour that replaces what W76 and W644 promise for the row (assumed).
- Q: what does the line say for a permission or an end of turn, which are not questions? → A: one line per kind: a question (multiSelect included) «Te pregunta algo», a permission «Te pide permiso», anything else (end of turn, an unnamed wait) «Ha terminado su turno»; all followed by « · Responder ›» (assumed). If wrong: three keys in one place.
- Q: the question itself, truncated, instead of «Te pregunta algo»? → A: no: the fixed words, with the whole question as the line's `title` (hover); the state label already reads «te necesita» and the strip is where the question is read (assumed).
- Q: a button of its own or part of the row's button? → A: part of the row's button (a `<span>` inside `.ws-row`), so the whole row, line included, selects the work with one click and one focus stop; no nested button (assumed).
- Q: what does the line show once every question of the call is answered (the full card read «Enviado»)? → A: «Enviado», on the same line, until the state changes (assumed).
- Q: the balloon of `preguntas.html` option 8? → A: out: the brief asks for the line and a click that selects (assumed).
- Q: the tour's step says you answer «with the quick replies shown in its row» → A: amended to say the row tells you in one line and you answer above its terminal or from the notification (assumed).
- Q: (spec-reviewer) the Outcomes of quick-replies, ask-card and card-free-answer still describe the row's card → A: left as history: Outcomes are each change's dated record and land.py never rewrites them; the criteria (W76, W644, W647, W309, W800) are the contract (assumed).
- Q: (spec-reviewer) W309 says «no agent card», always true now → A: W309 amended to «no agent card and no W800 line»; its test asserts both (assumed).
- Q: (spec-reviewer) W205 Automático: can a row show the line while Automático answers? → A: no: main's `automatic()` answers inside the poll and returns `working`, so the window never reads `needs-you` for a wait it answers; no criterion needed (assumed).
- Q: (spec-reviewer) the other sides of the border? → A: they keep today's amber tint (`border-color` mixed with `--line`); only the left side is solid `--you` (assumed).
- Q: (spec-reviewer) the row's height? → A: the line takes the activity line's place, so a needs-you row is as tall as a row with an activity line (measured 103 px both in the real window) (assumed).
- Q: (spec-reviewer) the tour's exact text → A: «When an agent needs you, your Mac tells you and its row says so in one line («Reply ›»): answer it from the notification, or open it and answer above its terminal.» in place of the quick-replies sentence; Spanish «…tu Mac te avisa y su fila lo dice en una línea («Responder ›»): contéstale desde la notificación, o ábrelo y contesta encima de su terminal.» The step stays within W23's length (assumed).
- Q: (spec-reviewer) new Spanish keys → A: only `Asks for permission` («Te pide permiso»); «Responder» is the existing `Reply`, «›» a glyph outside `t()`; `Asks you something`, `Finished its turn` and `Sent` exist (assumed).
- Q: W647 says «the sidebar row (W82)», but W82 and its test are the «Todos» card → A: amended to name the «Todos» card; the field no longer exists in the row (assumed).

### One screen header (one-screen-header, 9 dic 2026)

- 2026-12-09: the seven non-Work rail screens share `ScreenHeader` and `.tasks-screen`'s box (28/36 padding, `max-width: 1100px`); Trabajo and «Todos» keep `.whead` (assumed).
- 2026-12-09: the opened MR page keeps `max-width: none` (M43) (assumed).
- 2026-12-09: the lead wraps; it is never cut (assumed).
- 2026-12-09: the criteria live in workspaces, which governs the component, the stylesheet and the cross-screen test (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Only fix the CSS per screen (no component) | Seven copies of the same markup drift again; the finding is exactly that drift. |
| Put `ScreenHeader` around the whole screen (a `Screen` layout component with the container) | Bigger change: Ajustes is `main`, MR toggles classes, Libretto/QA wrap in `.lbw`; the header alone fixes the jump. |
| Keep buttons inside the `h1` | The heading's accessible name keeps reading «Tareas 3 Actualizar Nueva tarea». |
| 980 px (Tareas' width) for all | Ajustes' two columns at ~454 px each are tight for its forms; Skills loses room it has today. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: what «the same header» means can be argued, and the proof must fail when one screen goes its own way (assumed).
- Q: which screens? → A: the rail's seven non-Work screens: Tareas, MR, Libretto, QA, Avisos, Skills, Ajustes. Trabajo and «Todos» keep `.whead`: their header carries a workspace and the Uno/Todos switch, not a title and a description (assumed). If wrong: they get the same component in a change of their own.
- Q: one width — which one? → A: 1100 px of `max-width`, padding 28 px top and 36 px sides, for all seven: the widest a list screen already uses (Skills), and wide enough for Ajustes' two columns (S31) at ~514 px each (assumed). If wrong: one number in one rule.
- Q: the opened MR page (M43, «across the screen»)? → A: keeps `max-width: none` while an MR is open: it is a page, not the list screen, and M43 promises the width; its left edge and padding are the shared ones above 1100 px of window (assumed).
- Q: «one-line description»: cut with «…»? → A: no: one `p.lead` under the title, wrapping when long. Ajustes' lead says the tokens cannot be seen again, which must never be cut (assumed).
- Q: a screen with no actions (QA, Skills)? → A: no actions group is drawn; the title row is the same height (assumed).
- Q: MR's «Fusionada: …» note and Problems used to sit between the title and the lead? → A: the lead moves up under the title, the notes follow the header; the lead still hides while an MR is open, as today (assumed).
- Q: which capability owns the criteria? → A: workspaces: the shared component (`src/renderer/components/ScreenHeader.tsx`), `styles.css`, Libretto, QA and the cross-screen test live there; the other screens only change how they call it, and no criterion of work-inbox, mr, avisos, skills or settings promises a header layout (K5's heading and lead, S31's columns and M43's width hold as written) (assumed). If wrong: each capability gets a one-line «uses W780» criterion.
- Q: (spec-reviewer) the `@media (min-width: 1100px)` `.ajustes` rule sets `max-width: 1240px`, against W782? → A: it goes; that media rule keeps only the grid (`display`, `grid-template-columns`, `align-items`, `align-content`), which is all S31's test reads (assumed).
- Q: (spec-reviewer) the lesson «a criterion goes in the capability whose `Governs:` holds the file it changes» (plain-errors-rest)? → A: seen and kept in workspaces: what changes is the shared component and stylesheet (workspaces), and the screens' own files change only their call site, with every criterion of theirs holding as written (K5, K8, W726, W727, W729, M43, M44, S31 checked by the reviewer). The lesson's case was behaviour coded inside another capability's files; here no behaviour moves (assumed). If wrong: a one-line criterion per capability citing W781.
- Q: (spec-reviewer) what may `.mr-screen.open` set? → A: anything: its rules are M43's opened page (`max-width: none`, and its narrow-window padding), exempt from W782 as a whole (assumed).
- Q: (spec-reviewer) `lead`'s type? → A: a `ReactNode`, so Ajustes keeps its `<b>` (assumed).
- Q: (spec-reviewer) what closes the photo box? → A: the window at 1440×882 driven over CDP, Tareas, Libretto and Ajustes photographed to the session scratchpad (`header-tareas.png`, `header-libretto.png`, `header-ajustes.png`; `bocetos/` is the main checkout's, off limits), and the `h1`'s `getBoundingClientRect()` left and top plus the screen's content width read on all seven screens and equal (assumed). The photos are three; the numbers cover all seven.
- Q: (spec-reviewer) code existed before the review came back? → A: yes: under the autonomy rule there is no person to stop for, and the red test was written while the reviewer ran. The findings changed the document and the CSS only where it already agreed; nothing built had to be undone (assumed). Logged as a lesson.
- Q: the count's look? → A: the global `.n` chip, as Tareas has it today; Skills' own larger `.n` rule goes (assumed).

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- 2026-12-09: the row names the model only when one was chosen; never the agent (assumed).
- 2026-12-09: the top-bar session chip shows only with a saved Jira token; the sidebar card is the one «sin conectar» (assumed).
- 2026-12-09: «Tu sesión» is an optional tour step (assumed).
- 2026-12-09: done boxes fold behind one «✓ N casillas hechas» button, folded by default (assumed).
- 2026-12-09: the shortcuts line lists six «Trabajo» menu accelerators (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep the chip, drop the sidebar card | The card is what leads to connecting (Tareas' «Conecta Jira»); the chip only opened Ajustes, and the finding asked for the account at the top. |
| Point the tour's session step at the sidebar card when unconnected | The text says «arriba a la derecha»; two targets for one step is a special case for a step whose subject is absent. |
| Show «claude · opus» | «claude» is always the same; it says nothing. |
| A static shortcuts text in i18n | Could drift from the menu; the test against `menuTemplate` keeps it honest. |
| Store the fold state | Nothing asked for it; per mount is enough. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: five visible behaviours, each with a criterion and a red proof (assumed).
- Q: what does the row's second line say when the record has no model or `default`? → A: only the repo (plus « · Revisión» and « · Auto» as today); the model is not guessed from the CLI's default (assumed).
- Q: which «Jira: sin conectar» stays? → A: the sidebar card (I12), because it leads to connecting through Tareas' «Conecta Jira»; the top-right chip shows only with a saved token, as the account (assumed). While the status is still being read or reading it fails, no chip either (as today for «reading»; a failed read was shown as «sin conectar», now nothing) (assumed).
- Q: the tour step «Tu sesión» points at the chip, which may now be missing? → A: it becomes optional (W540's list gains `session`), so with no token it is skipped like the other missing targets; its text drops «, or “Jira: not connected”» and «connect»: «Top right is the Jira account you are signed in with. Click it to go to Settings and replace or delete your token.» / «Arriba a la derecha está la cuenta de Jira con la que entras. Púlsala para ir a Ajustes y reemplazar o borrar tu token.» (assumed). The «Conexiones» step in Ajustes already explains connecting.
- Q: how do the done boxes fold? → A: one row at the top of the timeline, a button «✓ {n} casillas hechas» («✓ 1 casilla hecha»), folded by default, `aria-expanded`; pressed, the closed boxes show under it exactly as F38 draws them today (each its own button with its code); pressed again they hide. No row when there are no closed boxes. The fold is per panel mount, not stored (assumed).
- Q: which shortcuts go under the terminal? → A: only accelerators of the «Trabajo» menu, the six that help on this screen: «⌘1…9 ir a un trabajo · ⌘⇧E ampliar el código · ⌘J panel de Libretto · ⌘L barra lateral · ⌘K buscar · ⌘⇧F modo foco» (assumed). ⌘↩ is already in the composer's placeholder; ⌘⇧A, ⌘⇧P and ⌘⌥← are left out for length (the tour's «Trabajo en marcha» step names them). No ⌘D/⌘⇧D: they do not exist.
- Q: where does the line sit? → A: under the composer, inside the centre column, only while a workspace is selected and the code is not enlarged (the same condition as the composer); one line, cut with «…» if the column is narrow, the full text as `title` (assumed).
- Q: the welcome's paragraph? → A: kept (it is already translated and says what the app is), with the app icon above the title and the chain as a list under the paragraph, as the sketch draws it (assumed). The icon is `build/icon.svg`, imported as a URL; decorative (`alt=""`).
- Q: chain words? → A: «Jira», «Empezar» (the existing `Start` key), «agente en su terminal», «flujo Libretto», «te avisa si te necesita»; English keys «Jira», «Start», «agent in its terminal», «Libretto flow», «tells you if it needs you» (assumed).
- Q: (spec-reviewer) I12 does not promise the sidebar's «Jira: sin conectar» text? → A: W824 (in `spec-work-inbox.md`) promises it, with its own proof (assumed).
- Q: (spec-reviewer) «once» on every screen? → A: once on Trabajo, where the sidebar card lives (I12); on the other screens nothing says Jira is not connected, and Tareas itself says it (W726) (assumed).
- Q: (spec-reviewer) a saved token Jira rejects (I29)? → A: the chip shows the account (a token is saved) and the sidebar card keeps its «sin conectar» for any error, as today; changing what the card says for a rejected token is out of scope (assumed).
- Q: (spec-reviewer) the outcome lines that still promise the chip's «Sin conectar» (`settings/spec.md` Outcomes, `workspaces/spec.md` «The top bar's chip reads…»)? → A: edited by hand at landing to say the chip shows only with a token (assumed).
- Q: (spec-reviewer) with a token, «Show me» pressed before the chip loads skips «Tu sesión»? → A: accepted: the status answers in milliseconds from the Keychain; W542's proof waits for the chip before «Show me» (assumed).
- Q: (spec-reviewer) a stored model other than the three? → A: shown as stored; only a missing model or `default` shows none (assumed).
- Q: (spec-reviewer) the tour's «Casillas» step says «pulsa una casilla cerrada»? → A: amended: «From Build on, the checklist is a timeline: the boxes done fold into one line that opens them, and pressing one shows the code that closed it; on the box due now you see the code Claude is writing, refreshed every 3 seconds. If the branch goes past 400 lines, a warning shows at the top: you can ask it to split it into chained MRs or leave it as it is.» / «Desde Construir, el checklist es una línea de tiempo: las casillas hechas se pliegan en una línea que las abre, y al pulsar una ves el código que la cerró; en la que toca ahora ves el que Claude está escribiendo, al día cada 3 segundos. Si la rama pasa de 400 líneas, sale un aviso arriba: puedes pedirle que la separe en MRs encadenadas o dejarla así.» (assumed).
- Q: (spec-reviewer) `fx-fold` already marks «+{n} más»? → A: the new row gets its own class, `fx-done` (assumed).
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: left out: `bocetos/` lives only in the main checkout, which this builder must not touch; photos go to the session scratchpad (assumed).

- Q: does the per-screen header change? → A: no; another change (one-screen-header) owns `.whead`; this one touches `Workspace.tsx` only below the composer.

### Stop approval card (stop-approval-card, 9 dic 2026)

- 2026-12-09: the stop is a question at stage `construir` with no box closed and a «stop…» option; approve is the recommended option, else the first (assumed).
- 2026-12-09: «Parar» answers the stop option; «Cambiar el documento» opens the editor without answering (assumed).
- 2026-12-09: N1 puts approvals first; the strip shows them as one counted chip (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Detect from the question text only | Claude words it differently each time; any «stop?» question would match. |
| Detect from the stage only | Any question asked while building the first box would read as the stop. |
| Compute the stop in the window from `flow.get` | Two places decide; the strip (main's N1) needs it anyway. |
| «Parar» as Escape (W86) | W86 refuses a question wait; the skill offers «stop here» itself. |
| A new approval screen | One modal reuses F13's editor and the card's answer path. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: a detection in main, a card, a modal and the strip, each with a criterion and a red proof (assumed).
- Q: how is the stop detected? → A: in main, from two things Atril already holds, both required: (a) the work's flow stage is `construir` with a checklist of at least one box and none closed; (b) the wait is a `question` whose question due now (`next`) is single-select and has an option whose label, with the «(Recommended)» mark removed and trimmed, starts with a stop word — `stop`, `halt`, `parar`, `para`, `detener`, `detente` (case ignored, followed by a non-letter or the end). The skill prescribes that «stop here» option; the stage rules out every question before the checklist and after the first box. (assumed) If wrong: one regex and one stage test in `src/main/stop.ts`.
- Q: which option approves? → A: the one carrying the «(Recommended)/(Recomendado)» mark (W205's), else the first option; if that option is the stop option there is no stop (assumed).
- Q: «Cambiar el documento» answers the «change the document first» option? → A: no; it only closes the approval modal and opens the existing editor (F13's `DocModal` on Spec). The agent keeps waiting, so the person edits, saves, and answers from the card or the modal again (assumed). Answering «change» first would make the agent edit the same file the person is about to type in.
- Q: «Parar» presses Escape (W86)? → A: no: W86 refuses a question wait, and the skill offers «stop here»; «Parar» answers that option through W75 (assumed).
- Q: does the card still show the plain options? → A: yes, below the new line and button; the stop's options stay answerable by keys 1–n as W76 says (assumed).
- Q: what does the modal show? → A: the question's text, then `proposal.md`'s level-2 sections whose titles start with `Outcomes`, `Verification criteria`, `Approach` or `Checklist` (outside code fences, as F13's `headings`), in file order, each from its heading to the next level-2 heading, read-only in F13's `DocEditor`; the cold reviewer's findings are in the terminal, not in a file, so the modal does not carry them (assumed). With none of those sections, the whole `proposal.md`; with no documents, «This work has no Libretto documents yet.».
- Q: how does «Qué me toca» show them? → A: N1 puts the agents at the stop first (oldest first), marked `stop: true`, then the other needs-you agents, then tasks. The strip draws them as one chip «1 por aprobar ›» / «{n} por aprobar ›» before the agent chips; clicking it opens the first (oldest) one; they are not drawn again as «te necesita» chips nor counted in «+n» (assumed). ⌘↩ (N2) opens N1's first item, now the oldest approval.
- Q: Automático? → A: unchanged: it answers the stop by itself (W205), so its card is never drawn there (assumed).
- Q: where does the modal live? → A: `src/renderer/components/ApprovalModal.tsx`, mounted by the card, so the row, «Todos» and the strip above the terminal all get it; the flow panel (another change's ground) is not touched (assumed).

- Q: (spec-reviewer) W760 still promises a chip for every `agent` item, against W874? → A: W760 is amended: its chips and «+{n}» count only the `agent` items without `stop`; W874 governs the `stop` ones (assumed).
- Q: (spec-reviewer) what does the approvals chip «open»? → A: the oldest approval's workspace, as N2 opens an agent item; the card there carries «Revisar y aprobar». It does not open the modal by itself (assumed): the person sees the work before approving it.
- Q: (spec-reviewer) W872 and W873 rest several clauses on one proof? → A: each names its ceiling: one test holds a case per clause (assumed).
- Q: (spec-reviewer) `pushNext` runs on more than state changes? → A: yes (inbox reads, reopen…); each run reads the change folder of the needs-you agents only, a few small files; the Risks row says so (assumed).
- Q: (spec-reviewer) how is a work at the stop staged for the photo? → A: a temporary `ATRIL_HOME` with a record whose worktree holds a change folder with an open checklist, a hook state file `needs-you` with the skill's three options, and the fake shell/`claude` of CLAUDE.md; driven over CDP with `attachVerified`. If the seeded row reads «parado» (lesson nextup-one-line · 6), the photo is of jsdom-proven parts only and that is said (assumed).
- Q: (work-reviewer) a change in the old layout has documents but no `proposal.md`? → A: the modal shows them whole, one after another, instead of saying there are none (assumed).

### While you were away (while-away, 9 dic 2026)

- 2026-12-09: last seen is stored per work in main, `<ATRIL_HOME>/seen.json`, stamped on leaving, arriving and quitting (assumed).
- 2026-12-09: «away» means ≥ 10 min since the stamp; commits are `workBase..HEAD` since the stamp; boxes are those whose closing commit is among them (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `localStorage` in the window | Shared between a temp-`ATRIL_HOME` run and the person's real app; nothing in Atril uses it; lost on a quit without unload. |
| Snapshot the closed boxes on leaving and diff on return | A second record of what git already knows; the closing commit plus its date says it. |
| Compute in the window from `boxes` and `activity.get` | Needs commit dates the window has no API for, and the panel's boxes load after selection. |
| Stamp only on leaving | A crash while selected would repeat everything since you left it before, not only since you arrived. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: a new card, a new stored file and a new IPC; each behaviour gets a criterion with a red proof (assumed).
- Q: where does «last seen» live? → A: in main, `<ATRIL_HOME>/seen.json` as `{ "<workspace id>": <epoch ms> }` (assumed). Main is where state files live; the window has no storage today, and a temp `ATRIL_HOME` keeps tests and photo runs apart from the person's.
- Q: what counts as «having it selected»? → A: the window tells main each change of the selected work (`away.visit(id | null)`). Main stamps the time on the work it leaves and on the work it arrives at; on quit (`before-quit`) it stamps the selected one (assumed). Stamping on arrival too bounds what a crash costs: the next summary starts at the arrival, so it may repeat what you saw while it was selected, never miss anything. Switching screens (Tareas, MR…) with the same work selected is not a switch (assumed).
- Q: threshold? → A: 10 minutes since the stamp, one constant `AWAY_MS` (assumed).
- Q: a work never stamped? → A: no card: there is no «since» to compare with (assumed). Visiting the same work again (a window reload) returns no card either.
- Q: which commits? → A: the work's own, `git log <workBase>..HEAD` with committer date at or after the stamp, newest first (assumed). Merged-in base commits are left out by the range.
- Q: which boxes? → A: boxes of the current change (the panel's, F36) that are closed and whose closing commit is one of those commits, in checklist order (assumed). A box ticked only in the working tree, or closed before the stamp, is not listed.
- Q: asked and answered? → A: asked = `asks` lines with `at` at or after the stamp (seconds); answered = those followed by a later line of any other kind (the agent moved on after it). The idle reminder is already dropped by `readLines` (W622) (assumed).
- Q: current state? → A: the window's own `StateLabel` for the work, as the header shows it; it is not «something happened» on its own (assumed).
- Q: «nothing happened»? → A: no box, no commit and no question: main returns `null` and no card shows (assumed).
- Q: how many subjects? → A: the first 5, then «y {n} más»; each subject one line cut with «…» and the full text as `title` (assumed).
- Q: where on screen? → A: between the work's header and its terminal, under the steps; `max-height` with its own scroll so W337's terminal minimum holds (assumed).
- Q: a damaged `seen.json`? → A: read as empty and rewritten on the next stamp; no error shown: it only decides whether a summary shows (assumed). Writes go through a temp file and a rename.
- Q: review sessions? → A: no card: `flowWorkspace` excludes them (W91), and their activity is someone else's MR (assumed).
- Q: (spec-reviewer) unit of `since`? → A: epoch milliseconds, as stored; the card passes `since / 1000` to `ago`, which takes seconds (assumed).
- Q: (spec-reviewer) «answered» is the next line or any later line? → A: any later line of another kind (`asks, asks, tool` → 2 answered); `asked` and `answered` are counts (assumed).
- Q: (spec-reviewer) the quit stamp had no proof? → A: `stampNow()` is in W890's first proof, and the proof checks no temp file is left; the `before-quit` wiring in `index.ts` is one line, seen in the real-app run (ceiling).
- Q: (spec-reviewer) W894 joined three promises? → A: split: W894 (Entendido, another work), W896 (a late reply) (assumed).
- Q: (spec-reviewer) W895's `max-height` could be anything? → A: `max-height: 30vh`, `overflow-y: auto`, `flex-shrink: 0` (assumed): the card never takes more than a third of the window, the terminal keeps W337's 180 px from the rest.
- Q: (spec-reviewer) where exactly? → A: a direct child of `main.center`, right after `.whead` and before the enlarged code (`big`) and `.panes`; it also shows while the code is enlarged (assumed).
- Q: (spec-reviewer) plurals? → A: «1 pregunta» / «{n} preguntas», then «ninguna respondida» / «1 respondida» / «{m} respondidas», joined by «, » (assumed).
- Q: (spec-reviewer) `find`? → A: `flowWorkspace(id, run)` in the app; tests pass their own (assumed).
- Q: (spec-reviewer) photos in `bocetos/novedades`? → A: `bocetos/` lives only in the main checkout, which this builder must not touch; the photo goes to the session scratchpad and the novedades entry is left for the main checkout (assumed, as stopped-looks-stopped did).
- Q: (spec-reviewer) how is the real app seeded? → A: a temp `ATRIL_HOME` with a repo, a `workspaces.json` record of it, commits and a closed box dated after a `seen.json` stamp an hour old, and `asks` lines in its activity file (assumed).

- Q: (work-reviewer) overlapping switches race on `seen.json` (a lost stamp, a failed rename)? → A: yes, seen red with three switches at once (ENOENT on the shared temp file); writes now go one at a time through a promise chain in `createAway`, and W890 says each switch keeps the others' stamps (assumed).
- Q: (work-reviewer) the card's place and the «…» cut had no assertion? → A: added to W893's and W895's tests (parent `main.center`, siblings `.whead` and `.panes`; `nowrap`, `hidden`, `ellipsis`).

- Q: a forgotten or closed work? → A: its stamp stays in `seen.json` (a few bytes per work); never read again unless the id returns (assumed). Ceiling, not cleaned.

### Context meter (context-meter, 9 dic 2026)

- 2026-12-09: context in use = input + cache write + cache read of the newest main-transcript answer, from its last 1 MiB (assumed).
- 2026-12-09: window 1M when the model ends in `[1m]` or a reading above 200k was seen this run; else 200k (assumed).
- 2026-12-09: the meter lives in the sidebar row only; «Compactar» types `/compact` with `sendText`, only at the prompt (assumed).

### Agent going round (agent-going-round, 9 dic 2026)

- 2026-12-09: a failed Bash is `PostToolUseFailure` for Bash, or A3's failed `PostToolUse`; Atril registers `PostToolUseFailure` (assumed).
- 2026-12-09: the streak is the hook's, in the state file as `stuck: { key, cmd, n, since, at }`, hashed key, 60-character `cmd`; Bash results and `UserPromptSubmit` move it, nothing else (assumed).
- 2026-12-09: «Atascado en {cmd}» is a feed line on top while working at n ≥ 3; one `stuck` notice per streak on the `ask` settings row (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Window polls `context.get` every 30 s itself | A second timer per window for what the cost poll already walks. |
| Read the whole transcript incrementally like cost | Keeps every session's offsets; the brief asks for the tail, and the last answer is all that matters. |
| Paste `/compact` with the composer's `pasteText` | Not measured with Claude Code's command menu; typed keys are what a person does. |
| Compact on its own at 90 % | Spends quota without a click (CLAUDE.md «Quota»), and Claude Code already auto-compacts near the limit. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: a reading rule, a window rule, a row, an action and its refusal (assumed).
- Q: where does it show? → A: in the sidebar row only (`WorkspaceList`), not in the work screen's header nor the «Todos» cards: the work screen is being changed by another change right now, and the row is what the idea names (assumed). If wrong: the same hook drawn in one more place.
- Q: what is «context in use»? → A: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens` of the last assistant line of the newest listed transcript whose sum is above 0; output tokens do not count (assumed): they become input on the next turn, and that line will count them.
- Q: which transcript? → A: the last `.jsonl` path in the session's transcripts file: the hook appends a new one when Claude Code starts one (assumed). Subagents' transcripts never count: they have their own context.
- Q: how much is read? → A: the last 1 MiB of that file, never the whole file (assumed). A tail with no usage line gives no reading, so no meter: a tool result larger than 1 MiB after the last answer hides it until the next answer.
- Q: after `/compact`? → A: a `{"type":"system","subtype":"compact_boundary"}` line after the last usage line means the number is stale: no reading until the next answer (assumed; the line's shape was not seen on a real transcript, see Untested).
- Q: window size? → A: 1 000 000 when the usage line's `message.model` ends in `[1m]`, or when any usage line read in this session's tails so far in this run of Atril was above 200 000; else 200 000 (assumed). The memory is per session and lives in main's memory, so a 1M session that compacted below 200k keeps 1M until Atril restarts; after a restart, a compacted 1M session under 140k reads as 200k (shows a meter too early, never too late).
- Q: rounding? → A: `floor(100 × tokens / window)`, so 69,9 % is 69 and shows nothing; capped at 100 (assumed).
- Q: thresholds? → A: below 70 nothing; 70–89 «Contexto {n} %» in `--sub`; 90 and up the same text in `--you-text` plus «Compactar» (assumed).
- Q: a stopped work? → A: no meter and no button: nothing can compact it and its number is the past (assumed).
- Q: how does the window learn it? → A: on the cost poll (W93): every 30 s `refresh` also computes each work's reading and pushes it only when the percent or window changed, on `atril:context:changed`; the window asks once per listed work on mount (`cost.context`) and then follows the push, as subagents do (assumed). No Claude call: it is a file read.
- Q: which send path? → A: `sendText` (literal keys then Enter), the one «Reanudar» uses: a slash command typed key by key is what a person does; a bracketed paste of `/compact` was not measured against Claude Code's command menu (assumed). See Untested.
- Q: «idle at its prompt»? → A: the agent's state (`hookState`) is `done`, or `needs-you` with a turn-end wait (`kindOfWait`). A `paused` agent, a question, a permission, a working agent, an answered wait and a wait behind a running subagent are refused (assumed).
- Q: the refusal's three parts? → A: what: «Ese agente no está esperando en su prompt: compacta cuando acabe su turno.»; cant: «Su contexto sigue como estaba.»; no fix button, because the fix is waiting for the turn to end, which no button can do; «Cerrar aviso» (the catalog's «Dismiss») closes it (assumed). A gone agent answers with W660's existing «reopen» refusal, shown as the composer shows it (`ReplyProblem`, «Volver a abrir»).
- Q: while it is sent? → A: the button reads «Compactando…» and is disabled until main answers; then it is back (assumed). The meter changes only with the next reading.

- Q: (spec-reviewer) a session that resumes an earlier transcript inside the pane? → A: accepted: the meter reads the last listed path, which may then be the wrong file until Claude Code starts a new one (assumed). W92 lists a path once, so the order is first use.
- Q: (spec-reviewer) the first poll with no reading? → A: «nothing pushed yet» counts as null, as cost does (`known.get(id) ?? 'null'`): a work with no reading is never pushed (assumed). W912 says so.
- Q: (spec-reviewer) names? → A: main's `createCost({ emit, emitContext })` returns `contextFor(session)` (the reading with tokens) and `context(id)` (`{ percent, window }` or null, by workspace id); IPC `atril:cost:context` → `window.atril.cost.context(id)` and `cost.onContext(cb)` on `atril:context:changed`; compact is `atril:status:compact` → `window.atril.status.compact(id)`; the window's hook is `useContextReadings(ids)` (assumed).
- Q: (spec-reviewer) the answered-wait clause (W460) has no case? → A: compact reads the same `hookState` the row reads; an answered wait is `working` there, proved by W460's own tests. W913 says it in those words and names the ceiling (assumed).
- Q: (spec-reviewer) a damaged `workspaces.json`, keys refused? → A: as `pauseAgent`: the state Problem's sentence first, no `fix`, nothing typed; keys refused (`sendText` false) is W660's `reopen` refusal. W660 is amended to list compacting (assumed).
- Q: (spec-reviewer) text the person left in Claude Code's input, and Automático? → A: both accepted, not handled: Atril never types into the pane except through its own controls, so unsent input is unlikely (the pane is read-only, «Abrir en Terminal» aside), and Automático answers a turn end only while the work is in auto; pressing «Compactar» there races its «Sigue» like any composer message does (assumed).
- Q: (spec-reviewer) the `reopen` refusal on the row? → A: the composer's `ReplyProblem`: cant «Su contexto sigue como estaba.», «Volver a abrir» does W661's reopen-then-select. W661 is amended to list compacting (assumed). The compact refusal has its own slot per row, independent of the close refusal (W135): both can show.
- Q: (spec-reviewer) «Descartar»? → A: the catalog's «Dismiss», «Cerrar aviso» (fixed above).
- Q: (spec-reviewer) the real-app photo with a live row? → A: seeded rows read «parado» before (lessons, nextup-one-line · 6), which hides the meter. If that happens again the box closes with jsdom as the only proof of the row, said in the box (assumed).

| Count failures from the transcript's `tool_result.is_error` in main | Reads the transcript on every poll for every work; the hook already sees each result once and owns the per-session memory. |
| Count from activity lines («✗ … falló») | They keep only 60 characters, so two commands sharing a prefix would count as one. |
| Keep the whole command in the state file | Breaks A1's «only short summaries leave the hook». |
| A new Ajustes row for the notice | More settings for one signal that is, in effect, «the agent needs you». |
| Send Escape at 3 automatically | The brief says never interrupt by itself. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: a hook memory, a feed line, two surfaces, a notice kind (assumed).
- Q: which event says a command failed? → A: `PostToolUseFailure` with `tool_name: 'Bash'` (any `error`, interrupts included), and a `PostToolUse` for Bash that A3 reads as failed; Atril registers `PostToolUseFailure` and treats it as a tool event (state `working`, A8), and its activity line is A3's «✗ <first 60> falló» (assumed). A3 and A8 amended.
- Q: what is «the same command»? → A: the `tool_input.command` with every whitespace run collapsed to one space and trimmed; compared through its SHA-1 (first 16 hex), so the whole command never reaches disk (A1); the file keeps only its first 60 characters for display, like A2/A3 (assumed).
- Q: what breaks «in a row»? → A: only Bash results and the person: a successful Bash removes the streak, a failed different Bash starts a new one at 1, a `UserPromptSubmit` removes it (the person stepped in); Read, Edit and every other tool leave it as it is, so «edit, run the same failing test» still counts (assumed). If wrong: one condition in the hook.
- Q: subagents? → A: a payload with `agent_id` (a subagent's tool) neither counts nor clears: the streak is the main agent's (assumed).
- Q: when does the line show? → A: while the streak is at 3 or more and the work's effective state is `working`; never while paused, needs-you, done or stopped (the card, W293's loop, speaks then), and below W199/W290's waiting line (assumed).
- Q: «short command»? → A: the stored first 60 characters, as the row already cuts with «…» by CSS (assumed).
- Q: which notice? → A: a new work notice kind `stuck`, sent once per streak (identified by its key and the time of its first failure) when main first sees it at 3 while working, never on main's first pass (as W15). It rides the «Te pregunta» (`ask`) settings row (`typeOf`), so mute, list, focus, quiet hours and «Agrupar» apply unchanged; V18 groups it with the agent notices and V11 marks it read when the state changes (pausing included) (assumed). Mac: «{work} está atascado» / «Atascado en {cmd}», a click opens the work, no reply field (assumed).
- Q: «Pausar»? → A: the existing `status.pause` (W86: Escape plus the mark), only on the person's press; an error stays beside the button, as on the Todos card (assumed).
- Q: (spec-reviewer) new `fail` lines from `PostToolUseFailure` now feed W292's `fail`, so W292's `repeat` and W293's «Se repite» card start working on real failures? → A: yes, intended: W292 already promises «the newest failed-Bash line»; it never saw one from a current Claude Code. W292/W293's text stays (assumed).
- Q: (spec-reviewer) which «working» for the line and the notice? → A: one condition, **stuck-visible**: no pause mark, the hook file's `state` is `working` with no `waiting`, and `stuck.n` ≥ 3. That excludes W199 (only on turn-end/done files), W290 (`waiting: 'shell'`) and Automático's answered waits (their file says `needs-you`) (assumed). W932 and W934 both use it.
- Q: (spec-reviewer) a streak already at 3 when Atril starts? → A: the first pass records it in `notifiedStuck` and announces nothing, as W15 (assumed).
- Q: (spec-reviewer) the pause mark writes no hook event, so the feed would keep «Atascado»? → A: the activity feed watches `paused/` beside `state/` (assumed).
- Q: (spec-reviewer) opening the work and the badge? → A: `stuck` is an agent notice: V20 counts it per workspace, V21 marks it read on opening, V13 shows its detail (amended in spec-avisos.md) (assumed).
- Q: (spec-reviewer) `.agents/specs/README.md` mirrors A3/A8? → A: it is generated by `libretto wiki` at landing, not hand-edited (assumed).
- Q: (work-reviewer) one failed call reported through both `PostToolUse` and `PostToolUseFailure`? → A: counted once: the streak keeps the last counted `tool_use_id` (`id`) (assumed).
- Q: (build) the full suite once saw the feed emit «Atascado» after the pause? → A: two feed passes ran at once and the older one finished last; `createActivity` now runs one pass at a time (assumed).
- Q: the Todos cards? → A: unchanged: they already show the feed's first line and their own «Pausar» (assumed).

### Copy diagnostics (copy-diagnostics, 13 dic 2026)

- 2026-12-13: the report is built from booleans, counts, fixed words and pattern-checked names only; fixed English (assumed).
- 2026-12-13: no error log exists, so no errors section (assumed).
- 2026-12-13: main writes the clipboard; the window never sees the report (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Build a fuller report and scrub tokens and e-mails with a regex | A scrub misses something (the crash report says as much); a report with no free text has nothing to miss. |
| The window assembles the report from its own IPC calls and `navigator.clipboard` | Puts account names and site URLs in the window's memory for no reason and splits the privacy rule over two places. |
| A ring buffer of errors for the «last 20 errors» line | The brief says skip when there is no log; a buffer is a new feature with its own privacy question. |

#### Decision log, answers as given (2026-12-13)
- Q: lane? → A: contract lane: a new IPC, a new main module, a card and a privacy promise (assumed).
- Q: which tools? → A: exactly the doctor's list (git, tmux, claude, jira); gh and glab are not in it and this change does not widen it (assumed). If wrong: add them to `TOOLS`, the report follows.
- Q: «no responde» for a tool? → A: when `ok` is false the line reads `not responding`; the doctor's `problem` text (the tool's own stderr, which may hold a path or an address) is never copied (assumed). The report is plain English, fixed, not through `t()`: the person pastes it to a helper whose language is unknown, and a fixed layout is easier to read by tools (assumed).
- Q: a version? → A: the first `\d+(\.\d+)*` of the doctor's version line; a version line with no digits reads `ok` (assumed).
- Q: the error log? → A: Atril keeps none (see Reading), so the report has no errors section (assumed). Adding a ring buffer only for this was judged out of the ask («if there is an error log; otherwise skip»). If wrong: a follow-up change adds the log and a section.
- Q: «names only» for works? → A: the session Atril creates for the record, `sessionName(record.id)` (`atril-<id>`), kept only when it matches `^atril-[A-Za-z0-9]{1,16}$`, else the line reads `(unnamed)`; never a branch, jira key, path, repo or the record's own `session` field (assumed). The same name decides `alive` (it is among the panes' sessions) or `stopped`, so the name and the check are one thing. Ids are Atril's own random ids, not secrets; a file that holds anything else in `id` prints `(unnamed)` unless it is up to 16 letters and digits, which no token seen here is.
- Q: versions of Atril and macOS? → A: cleaned like the tools': the first `\d+(\.\d+)*`, else `unknown` (assumed).
- Q: which sources can fail? → A: the doctor, the tmux listing (only when the runner itself rejects: a tmux that exits non-zero, e.g. no server, reads as no sessions, so every work `stopped`, by design), `workspaces.json` damaged and each `status()`; the hooks file unreadable reads `not registered` and `readUi()` already falls back to defaults, so those two never read `unavailable` (assumed).
- Q: ownership and ids? → A: `Targets: workspaces` carries W1020–W1023 (main, preload); the card's file is settings-governed, so its criterion lives in `spec-settings.md` with the next free W id, W1024, as the flow numbers one sequence; the In list names the settings files only to say what this change touches (assumed).
- Q: where does the card sit? (amended) → A: last in Ajustes' second column, after «Cuándo», not under «Failures»: the first column's order is asserted by S47 and `Fallos` belongs to the crash capability; S31 is amended to list it (assumed).
- Q: tmux sessions count? → A: the number of distinct session names beginning `atril-` among all panes (the default sessions of the person are not counted nor named) (assumed).
- Q: hooks «registered»? → A: `$ATRIL_HOME/hooks.json` exists, parses, and holds every event of `hooksSettings()`; anything else reads `not registered`. The path is never printed (it holds the person's user name) (assumed).
- Q: connections? → A: `yes`/`no` from `status().saved` only; the account, site and token are never read into the report (assumed).
- Q: language/theme? → A: `Language: <resolved> (<choice>)` e.g. `es (system)` and `Theme: <choice>`, each cut to the known values, else `unknown` (assumed).
- Q: a part fails? → A: that line reads `unavailable` and the rest stays; the copy still happens (assumed).
- Q: who writes the clipboard? → A: main, with Electron's `clipboard.writeText`: the window never receives the report, only `{ copied: true }` or `{ error }` (assumed). The window's `navigator.clipboard` would put the text through the renderer for nothing.
- Q: «Copiado» how long? → A: it stays until the button is pressed again; pressing hides it while main works (assumed).
- Q: a refusal? → A: a `Problem` («I could not copy the diagnostics.», «Try again»), detail folded (assumed).

### Start Libretto in a repo (init-libretto, 13 dic 2026)

- 2026-12-13: «Iniciar Libretto» runs the person's own `libretto init` (login PATH), not a bundled binary; Atril bundles none (assumed).
- 2026-12-13: what init creates stays uncommitted (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Write the three files from Atril itself | Duplicates init's rules (foreign layouts, symlinks, the lessons header) and drifts from the CLI; the brief asks for `libretto init`. |
| Bundle the `libretto` binary in `resources/` | Arch-specific binary in the app for one command; the person who uses Libretto has it on PATH. Logged as the alternative if PATH proves unreliable. |
| Commit the created files | `libretto init` never commits on purpose; a commit on the person's current branch is a surprise. |

#### Decision log, answers as given (2026-12-13)
- Q: lane? → A: contract lane: a new main action with three outcomes, a screen change and its Problem (assumed).
- Q: which CLI? → A: `libretto` from the login PATH, as above; Atril bundles no binary and the brief's «the bundled CLI the app already uses» does not exist, so nothing is added to the bundle (assumed). If wrong: a binary copied by `bundle-libretto.mjs` and run by path instead.
- Q: where does the button show? → A: on the Libretto screen, in the picked repo's body, exactly where `{ none: true }` shows today: «Este repo no usa Libretto», then one line «Crea .agents/ con specs/, changes/ y lessons.md en la raíz del repo, sin hacer commit.» and «Iniciar Libretto» (assumed). The chip keeps «sin Libretto» (W111). The workspace panel's «sin Libretto: este trabajo no tiene carpeta .agents» (flow-status) and the «Todos» cards are out: a workspace is a branch of a repo, and its layout comes from the repo.
- Q: `{ none: true }` means no `.agents/changes/`, not no `.agents/`: what if `.agents/` exists without `changes/`? → A: the button shows too; `libretto init` fills what is missing and never overwrites (assumed).
- Q: does Atril commit what init creates? → A: no: `libretto init` never commits and neither does Atril; the files stay untracked for the person to commit (assumed). The explanation line says «sin hacer commit».
- Q: how is it run? → A: `initLibretto(repoId, run)` in `libretto.ts` looks the id up in `readRepos()` (as `startQueued` does), then `run('libretto', ['init'], { cwd: <repo path>, timeoutMs: 15000 })`; the window sends only the id, never a path (assumed).
- Q: what does a failure say? → A: exit 127 (no binary): «No encuentro el comando libretto en este Mac.»; any other non-zero exit, a timeout (124) included: «Libretto no ha podido empezar en este repo.»; both with `detail` = stderr trimmed, else stdout trimmed, else «exit <code>», and `fix: 'terminal'` (Terminal at the repo, where the person can install the CLI or run init and read it) (assumed).
- Q: what does the Problem show? → A: as W653's other refusals: main's sentence, cant «El repo sigue sin Libretto.», «Abrir en Terminal», the detail folded under «Ver detalle»; a rejected IPC call: «No he podido iniciar Libretto.» / «El repo sigue sin Libretto.», «Volver a intentar», which repeats the call, and the rejection folded as W654 (assumed). It shows below the button.
- Q: while it runs? → A: the button reads «Iniciando…» and is disabled until main answers (assumed).
- Q: after success? → A: the screen reads the repo again (state and chips, the same `read()` as «Actualizar»): the text box and the empty «En cola» / «En curso» show and the chip reads «nada en marcha» (assumed).
- Q: a repo with a foreign layout (`specs/`, `openspec/`, `changes/`…), which init always refuses? → A: the button still shows; pressing it gives W1061's «Libretto no ha podido empezar en este repo.» with the CLI's own sentence, which names the folder, under «Ver detalle» (assumed). Atril does not copy init's list of foreign roots: that list belongs to the CLI and would drift.
- Q: a tutorial step (W23)? → A: no: the button only exists for a repo without Libretto, which the tour cannot count on; it is not a rail screen nor a primary control of every visit (assumed).

- Q: (spec-reviewer) the unknown-id clause cannot be reached from `libretto.test.ts`? → A: the id is resolved inside `initLibretto` (above), so the test calls it with an unknown id.
- Q: (spec-reviewer) the real-CLI case is skipped where the CLI is absent? → A: the success clause is proved by a fake `libretto` that writes the layout and always runs; the real CLI case is an extra check that runs only where `libretto` is on PATH, and is not the proof of any clause (assumed).
- Q: (spec-reviewer) the person picks another repo while init runs? → A: the busy flag and the init Problem belong to the repo they were pressed for: changing repo clears both, and an answer that arrives after the repo changed is dropped (no Problem, no read); the chips are read again on the next read anyway (assumed). W1062 says so.
- Q: (spec-reviewer) the mock after init? → A: `mockApi`'s `libretto.init` answers `o.librettoInit ?? { ok: true }`, and on `{ ok: true }` sets that repo's state to `{ queued: [], inFlight: [] }`, so the next `state` and `repos` read it as having Libretto.
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: out: `bocetos/` lives only in Pau's main checkout, which this builder does not touch (as stopped-looks-stopped did); the photo stays in the session scratchpad and is named in the PR (assumed). The real-app box photographs the button and, when the drive works, the screen after pressing it.

- Q: (work-reviewer) a Problem already shown, then another repo: no assertion? → A: added to «an Iniciar Libretto answer after a repo change is dropped» (it passed at once: the reset effect already cleared it).
- Q: (work-reviewer) api → ops → api while init runs: the id guard let the late answer through? → A: yes, seen red; the guard is now a press counter bumped on every repo change, so any repo change drops the answer (assumed).

### Reviewer findings (reviewer-findings, 14 dic 2026)

- (2026-12-14, reviewer-findings) review-work writes `## Review findings` at the end of `proposal.md` once its fix pass ends: one `- fixed:|stopped:|not ours: <finding> — <what was done>` line per finding in the order they came back, or `Nothing found.` (assumed).

### Lessons in Libretto (lessons-view, 14 dic 2026)

- 2026-12-14: the Libretto screen reads `.agents/lessons.md` of the registered checkout and groups it by the heading's seam, as written (assumed).
- 2026-12-14: «Retro» opens a work on `retro/<date>` whose first message is `/libretto:libretto-retro`; Atril never starts it by itself (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Copy `/libretto:libretto-retro` to the clipboard | Leaves the person to open a terminal in the right folder; Atril already starts commands in a work. |
| Type the command into an existing work's agent | Which work? It would interrupt one that is busy; a retro is its own piece of work. |
| Group in the window | Main already owns parsing repo files; the pure sort is easier to prove on the node side. |
| Show every group open | 156 entries under one seam bury the queue above. |

#### Decision log, answers as given (2026-12-14)
- Q: lane? → A: contract lane: a new IPC pair, a new section and a new button that starts an agent; each behaviour gets a criterion with a red proof (assumed).
- Q: launch a work or copy the command? → A: launch a work, as Start does: `openWorktree` with the prompt `/libretto:libretto-retro`, then go to that work (assumed). It is the existing mechanism, it fits cleanly (the retro edits files and those edits land like any work), and copying would leave the person to open a terminal by hand.
- Q: which branch does the retro work get? → A: `retro/<YYYY-MM-DD>` from the repo's default ref, as a new work does; when that branch exists, `retro/<YYYY-MM-DD>-2`, `-3`… (assumed). A repo working in place switches the person's copy as every new work there does.
- Q: grouped how? → A: by the third ` · ` part of each heading, exactly as written (`6→7`, `real app`, `arnés`…); no renaming or merging of seams (assumed). A heading with fewer than three parts goes to a group «Sin fase» (`''`).
- Q: group order? → A: seams that start with a digit first, by that leading number, ties by the seam text (`6` before `6→7`); then the others by their text; «Sin fase» last (assumed).
- Q: entry order inside a group? → A: newest first, which is the reverse of file order: the ledger is append-only (assumed).
- Q: what does an entry show? → A: «dd/mm · <change>» and its body as plain text with its line breaks; an entry with a line starting `Resolved:` carries the tag «resuelta» (assumed).
- Q: groups open or folded? → A: folded (`<details>`), the summary shows the seam and its count, so 256 entries do not bury the queue (assumed).
- Q: where on the screen? → A: a section «Lecciones» at the end of the screen, after «En curso», shown for the selected repo whether or not it has `.agents/changes/` — this very repo has lessons and no changes folder between changes (assumed).
- Q: what is «empty»? → A: no lessons file (W175's rule: a link counts as none), or a file with no `## ` heading. Then «Este repo aún no tiene lecciones.» and no Retro button: a retro over nothing spends quota to say so (assumed).
- Q: a lessons file that cannot be read? → A: main answers `{ error: «No he podido leer las lecciones de este repo.», detail: <errno code> }`; the window shows it as a `Problem` with «No puedo enseñarte sus lecciones.» and «Volver a intentar»; a rejected IPC call the same with W654's folded rejection (assumed).
- Q: when is the file read? → A: with the queue: on entering the screen, on changing repo and on «Actualizar» (assumed). Nothing polls it.
- Q: Claude calls? → A: none but the one the person starts with «Retro» (assumed).
- Q: (spec-reviewer) which ledger does the retro work on, and what of a dirty in-place copy? → A: the retro always opens its own worktree (`openWorktree({ …, worktree: true })`, W7's way out), from the default ref, so it reads the ledger as committed there — where the flow's lessons land — and never refuses over, or touches, the person's dirty copy. The screen shows the checkout's file; the two differ only by uncommitted entries (assumed). This also removes the `fix: 'worktree'` refusal that W653 draws no button for.
- Q: (spec-reviewer) which clock names the branch? → A: the local date (`today()`, as `Queued:` uses); the test computes the same local date. A run across midnight is a ceiling, not pinned (assumed).
- Q: (spec-reviewer) where does the section go while the queue is loading or failed? → A: at the end of the screen whatever the queue shows: under its Problem, or alone while it loads (assumed).
- Q: (spec-reviewer) are the three read triggers all of them? → A: no: the lessons are read every time the queue is (`read()`), which also runs after queueing, starting, editing and dropping an idea; the three named are the ones proven (assumed).
- Q: (spec-reviewer) a date that is not `YYYY-MM-DD`? → A: shown as written; «dd/mm» only for an ISO date (assumed).
- Q: (spec-reviewer) the group's shape? → A: `LessonsState = { groups: LessonGroup[] } | { error; detail? }`, `LessonGroup = { seam; lessons: Lesson[] }`, `Lesson = { date; change; seam; text; resolved }` (assumed).
- Q: (spec-reviewer) a rejected `retro` call? → A: «No he podido empezar la retro.» with «No he creado el trabajo.» and «Volver a intentar», as W653 does for a rejected start (assumed).
- Q: (spec-reviewer) what does the photo show, and is Retro pressed? → A: the groups with one opened and the Retro button; Retro is not pressed in the real app — it would start a real `claude` and spend quota (assumed).

- Q: (work-reviewer) W1083's three positions, W1085's «go to it» and W1087's named colours were proven only in part? → A: `compareDocumentPosition` against «Este repo no usa Libretto» and the queue's Problem; the selected work's `h1` is the retro's branch (seen red opening another id); every colour value in `.lbles…` must be a `var(--…)`.
- Q: (work-reviewer) a mid-line or indented `Resolved:`, a one-part heading, CRLF? → A: fixture cases for each; CRLF was red (bodies kept `\r`) and main now reads it as LF (assumed).
- Q: (work-reviewer) Retro stays disabled, and a late answer jumps, after switching repo? → A: yes; a counter bumped on each repo change drops the late answer and the busy flag resets (seen red without it) (assumed).
- Q: (work-reviewer) a Retro refusal never clears? → A: it clears whenever the queue is read again (assumed).

### QA status and flow (qa-status-flow, 16 dic 2026)

- 2026-12-16: a change folder whose `proposal.md` carries `Queued:` above its first heading is a queued idea, not a change, for everything but the queue (assumed).
- 2026-12-16: `done` before a change has a checklist is read by main as a turn end (assumed).
- 2026-12-16: `idle` («en espera») is the state of an agent at its prompt that was given nothing since it started; main writes it (assumed).
- 2026-12-16: «Todos» keeps the sidebar's order (assumed).

#### Alternatives that lost

- Fixing M3 in the hook: the hook would need the base commit to tell «nothing yet» from «landed»; a `.agents/`-exists test reads every landed work as not finished.
- M4 as `needs-you`: notices, a turn-end card and Automático's «Sigue» on an agent with nothing to do.
- Sorting the sidebar like «Todos»: rows would jump under the pointer as states change.

#### Decision log, answers as given (2026-12-16)
- Q: lane? → A: contract lane: seven bugs, several criteria amended (assumed).
- Q: M1, where is a queued folder left out? → A: in `changeFolders` itself, so every reader of «the current change» skips it; `librettoState` asks for them with `{ queued: true }`. The queue marker is read as `librettoState` reads it: a `Queued: YYYY-MM-DD` line above the first `## ` heading of `proposal.md` (one definition, exported from `stage.ts`) (assumed).
- Q: M1, a work started from a queued idea («Empezar» on the queue, `startQueued`)? → A: `startQueued` removes the `Queued:` line in the work's first commit, so that folder is the work's change as before (assumed, read in `src/main/libretto.ts:176-190`).
- Q: M3, in the hook or in main? → A: in main (assumed). The hook knows only `cwd`; telling «just started» from «landed» needs the work's base commit (F6 vs F10), which main has. Main already rewrites the hook's state (W580, W460, W199).
- Q: M3, which state? → A: `needs-you` with a turn-end wait («te necesita» with the turn's words), as the QA report expected; it notifies as a turn end does today (V3 reads «Claude dice: …» as `done` kind) (assumed).
- Q: M3, which stages? → A: Entrada, Spec and Plan: no checklist yet, so nothing can be finished. Construir already blocks (W217); Terminado, Aterrizado and «sin Libretto» keep `done` (assumed). A review session (no flow, W91) keeps `done`.
- Q: M4, a new state or `needs-you`? → A: a new state `idle`, written «en espera» («waiting») (assumed). `needs-you` would ring a Mac notice the moment a work is opened, put a «Ha terminado su turno» card with «Sigue» on an agent that was never given anything, and let Automático press «Sigue» on it.
- Q: M4, how does main know the agent sits at its prompt? → A: main writes the state file `{ state: 'idle', at }` itself just before it starts an agent with no first message (a new work with no text, every reopen); the first hook event overwrites it. A missing file still reads `working` (the agent given a first message, before its `UserPromptSubmit` lands) (assumed).
- Q: M4, Claude Code's idle reminder after a minute at the prompt? → A: it keeps `idle` as it keeps a wait (W195): no «Claude te necesita», no notice (assumed).
- Q: M4, can «Compactar» run on an idle agent? → A: yes, it waits at its prompt: W913 amended (assumed).
- Q: M5, what is «done»? → A: the closed boxes; the open ones go to a new «Qué falta» section; the Outcomes and criteria move under «Qué se proponía»; Evidence keeps the count and the commits (assumed). «Qué no se hizo» keeps the Out scope (deliberately not built), so «still open» and «left out» are told apart.
- Q: Pulido 4, what does the header say? → A: what the row says: the repo, then «· Revisión» for a review, «· <model>» for a chosen model; never the agent's name (assumed). The «Auto» badge stays in the row only.
- Q: Pulido 5, what line does a blocked Stop leave? → A: the turn's words as today («Claude dice: …») when there are any; with none, «Sigue: le quedan casillas abiertas» («Keeps going: boxes still open») in place of «Claude ha terminado» (assumed).
- Q: Pulido 6, which order wins? → A: the sidebar's: the cards follow the records' order, unmerged works first, then merged ones, as the sidebar's two sections do (assumed). A grid that reorders on every state change also moves the card under the pointer; the strip «Qué me toca» already ranks who waits.
- Q: Pulido 6, the context on the card? → A: the same `contextLevel` as the row (W914): «Contexto {n} %» from 70 %, `full` and a «Compactar» button from 90 %, the same refusals (W915) under the card (assumed). The compacting logic moves into one hook both use.

- Q: (spec-reviewer) W1165 contradicted W112's «{repo} · {agent}»? → A: W112 amended instead; no W1165.
- Q: (spec-reviewer) W1161's wait text, its notice and Automático? → A: the stored text as is; one notice whose kind V3 reads; Automático's «Sigue» as for any turn end (W1161).
- Q: (spec-reviewer) a work that never gets a checklist? → A: «te necesita» until its first commit, then `done` (Aterrizado) (assumed, W1161).
- Q: (spec-reviewer) where W1161 sits against W580, W460, W199? → A: after them, on the final `done` only.
- Q: (spec-reviewer) the other readers of `idle`, the reminder's flag, the icon, «task», a reopen over a live wait? → A: settled in W1162–W1164: not stopped, not in N1, no Pausar, no card; the file stays byte for byte; icon `idle` without `spin`; any first message counts; a reopen replaces a pending wait.
- Q: (spec-reviewer) «the records' order», a stopped work's place, per-card refusals? → A: `workspaces.json` order as main sends it; stopped keeps its place; refusals per card (W224, W1167).
- Q: (spec-reviewer) W1040's Evidence with no boxes, «not closed»? → A: `0 of 0`, no listed boxes; not closed = `current` or `pending`.
- Q: (spec-reviewer) only the stage proves the queued rule? → A: W1160 names every reader and a report proof is added; the queued rule is one exported `isQueued`.
- Q: (work-reviewer) the shared compact file's path differs from the Scope? → A: the Scope and Approach now name `src/renderer/components/Compact.tsx`, beside the components that use it.
- Q: (work-reviewer) a double blank line in the hook? → A: removed.
- Q: (work-reviewer) CLAUDE.md «Last landed» and the photos box? → A: done in the landing commit.
- Q: (builder) answering an early turn? → A: `answerAgent` refused any file not `needs-you`, so «Sigue» on the card (and Automático) failed on a `done` read as a turn end; it now accepts W1161's early turn (seen red in «automatic says go on to a turn before the checklist»).

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- 2026-12-16: all answers in the Decision log above are assumed under the autonomy rule; each names what changes if wrong there.
- 2026-12-16: a reused local branch keeps `baseRef`; W303's merge-base measures it (assumed).
- 2026-12-16: a work's copy of a change wins over the checkout's for «En curso» (assumed).

### Merged works clean up (merged-cleanup, 16 dic 2026)

- 2026-12-16: supersedes merged-moves-to-finished's «No auto-removal of a merged work»: a merged worktree work that passes five checks is closed by main as «Cerrar trabajo» would (assumed).
- 2026-12-16: «HEAD is in the base branch» is git ancestry against W300's default ref; squash-merged works stay with their reason (assumed).
- 2026-12-16: under vitest the real runner refuses a tmux call without its own socket (assumed).

### Final QA blockers (qa-blockers, 16 dic 2026)

- 2026-12-16: sibling sections of the Libretto panel carry distinct key prefixes (assumed).
- 2026-12-16: a reopen stamps `openedAt` on the record and the terminal's key carries it (assumed).
- 2026-12-16: the permission card's deny is `Esc`, never a number (assumed).
- 2026-12-16: the tour has no optional step off the Work screen, so its total is fixed at «Show me» (assumed).
- 2026-12-16: names made from text keep whole words up to 40 characters (assumed).

### Proof video (proof-video, 17 dic 2026)

- 2026-12-17: the recorder exports `launch` and `record`, not a CLI (assumed).
- 2026-12-17: its tests inject `spawn`, `exec` and `attach` and never run ffmpeg or Electron; the real encode is proven by the change's real-app video and `ffprobe` (assumed).
- 2026-12-17: `launch` takes a `seed(home, socket)` callback that writes the temp `ATRIL_HOME` (repos, works, tmux panes on its socket running the fake) before Atril starts (assumed).
- 2026-12-17: `stop()` kills the spawned process group and then runs `pkill -f <root>/node_modules`, Pau's rule; a second dev Atril in the same checkout dies with it, so one recording per checkout (assumed). Spec-reviewer flagged «only what it started» against the pkill; the outcome now says what it ends.
- 2026-12-17: frames are CDP `Page.startScreencast` JPEGs, each lasting until the next frame's timestamp, the last held 1 s, encoded through ffmpeg's concat demuxer (assumed). Screencast sends a frame only on change, so a fixed frame rate would compress the still parts.

### Libretto CLI bundled with Atril (bundle-libretto-cli, 17 dic 2026)

- 2026-12-17: the Libretto CLI ships inside Atril at `resources/libretto/bin/` (a wrapper `libretto` and the Go binary
  `libretto-automata`), built at package time, never committed (assumed).
- 2026-12-17: Atril sessions get Atril's PATH from the tmux client process Atril spawns, whatever server they land on; no `-e` (reproduced on tmux 3.7b).
- 2026-12-17: supersedes init-libretto's «Atril bundles no binary» and «the person's own `libretto init` from the login
  PATH»: `initLibretto` runs whichever `libretto` comes first on Atril's PATH, the bundled one when it exists (assumed).

### Corrections as checks (corrections-as-checks, 17 dic 2026)

- (2026-12-17, corrections-as-checks) Every lesson carries one `Check:` line that resolves to a real file and a verbatim test name, or `none — <why>`; the suite refuses anything else.
- (2026-12-17, corrections-as-checks) Every `Proof:` in a spec or change document cites a file that exists and a test name verbatim in it.
- (2026-12-17, corrections-as-checks) `.agents/user-map.md` is the map a drive reads; a test fails when a rail screen, snapshot view or menu shortcut is missing from it.
- (2026-12-17, corrections-as-checks) Ratchets, not refactors: `src/main/index.ts` may not grow past 1106 lines, nor `src/preload/api.ts` past 23 bare `{ error: string }` shapes.
- (2026-12-17, corrections-as-checks) The full suite stays out of the pre-commit hook — ponytail: it takes minutes under git load; the `if` around the commit is the gate.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Let the window resolve the missing folder from `RepoView.health` alone | `initLibretto` would still read the missing cwd as 127; main has to know. |
| M2: delete and recreate the branch | Loses the person's commits. |
| M7: refuse the second press with a message | The ask says go to it. |
| 16: remove the 1100 px cap | Lines of text past 1100 px are hard to read and Ajustes' two columns stretch. |

#### Decision log, answers as given (2026-12-16)
- Q: lane? → A: contract lane: fourteen behaviour fixes, each a criterion with a red proof (assumed).
- Q: M2, base of a reused branch? → A: the record keeps `baseRef` = the default ref when one is found, so W303's merge-base measures Cambios from where the branch left main; `baseCommit` the default ref's sha (assumed). If wrong: Cambios would show only new commits.
- Q: M2, undo after a refused `prepare` or a tmux failure? → A: the reused branch is never deleted, only the folder (assumed).
- Q: M6, which works count? → A: every record of that repo that is not a review, whose folder is not the repo's own path and exists; their non-queued change folders join «En curso»; a name present in both the checkout and a work shows once, read from the work (assumed). If wrong: a change in two works would show the first record's copy only.
- Q: M6, does the row say which work? → A: no; the count and «Siguiente:» as today (assumed).
- Q: M7, which retro counts as open? → A: any record of that repo whose branch is `retro/<YYYY-MM-DD>` or `retro/<YYYY-MM-DD>-<n>`, of any date, alive or stopped; the first in the records' order is answered (assumed). A stopped one opens in Trabajo, where «Volver a abrir» lives.
- Q: M8, which words? → A: the sentence «Nuevo trabajo» already uses (W155): «La carpeta de {repo} ya no existe ({path}).», `fix: 'settings'` → «Abrir Ajustes»; the repo button reads «carpeta no encontrada» from `RepoView.health` (assumed).
- Q: M9, which way out? → A: W133's forget («Quitar de la lista igualmente»), with the M8 sentence (assumed).
- Q: 9, drop which orphans? → A: every orphan path starting `.agents/`: Libretto's own files are not product code (assumed).
- Q: 9, the Finder button? → A: the file name stays as text and a visible «Mostrar en Finder» button follows it (`aria-label` «Mostrar {file} en Finder») (assumed).
- Q: 10, MR unconnected? → A: like Tareas: no «Actualizar», the empty state's button a `btn p` «Abrir Ajustes» (assumed).
- Q: 11, when is the lessons section absent? → A: when the answer is `{ groups: [] }` and the repo has no Libretto (state `none`) or its folder is missing; a Libretto repo with no ledger keeps «Este repo aún no tiene lecciones.» (assumed).
- Q: 12, QA wording? → A: the bar's bold line is the target's label, or the work's name (Jira key, else branch) with no target; an untested row shows the tag only; the all-button is absent with no criteria and reads «Probar todo» until some criterion has an entry, «Reprobar todo» after (assumed).
- Q: 13, filter label? → A: only the row's tag changes («Te pide permiso»); the `ask` filter keeps «Te pregunta algo» (assumed).
- Q: 16, centre or full width? → A: centre: `.tasks-screen` keeps its 1100 px and gets `margin-inline: auto` (assumed). Lines wider than 1100 px are hard to read; MR's open page stays exempt.
- Q: 22, mark or block? → A: both: the option reads «{id} · carpeta no encontrada» (or «· no es un repo git») and is disabled; a single registered repo is only preselected when healthy (assumed).
- Q: 23, how is «uncommitted» read? → A: `git ls-files -- .agents` prints nothing while `.agents/changes` exists; then the screen says so with «Abrir en Terminal» at the repo (assumed). Atril never commits it.
- Q: (spec-reviewer) W1180 against W300's «create the branch»? → A: W300 amended: the same fetch runs first, then a local branch of that name is reused instead of created; `baseRef`/`baseCommit` as W300 (assumed).
- Q: (spec-reviewer) W1084 hides the section on `none` whatever the lessons are, the log only when empty? → A: the log's reading: absent only when `{ groups: [] }` and the state is `none` or a missing folder; a repo with a ledger and no `changes/` still shows it (W1083 amended to say so) (assumed).
- Q: (spec-reviewer) W1185 against W132's `git status` case, and review records? → A: W132 amended to name W1185 as checked first; a review record closes as W90 before any repo lookup, untouched (assumed).
- Q: (spec-reviewer) which files get «Mostrar en Finder»? → A: every path shown: orphans and the file of every group, spec or change (assumed).
- Q: (spec-reviewer) an ignored `.agents`? → A: not flagged: `git check-ignore -q .agents` exiting 0 means the repo chose not to track it (assumed).
- Q: (spec-reviewer) first or last work wins a duplicate name, and merged works? → A: the first in the records' order; a `merged` record does not count (its change landed) (assumed).
- Q: (spec-reviewer) what do the counts answer for a missing folder? → A: `{ none: true, queued: 0, inFlight: 0 }`; the button's words come from `health` (W1184) (assumed).
- Q: (spec-reviewer) Empezar with no healthy repo? → A: no repo is picked (`''`), so Empezar stays disabled, as I25 does with none registered (assumed).
- Q: (spec-reviewer) a merged retro still listed? → A: it does not count as open; a new retro opens (assumed).
- Q: (work-reviewer) an idea started from the queue counted twice (queued in the checkout, in flight in its work)? → A: it leaves «En cola» while a work holds it in flight; the started label still shows when no work does (assumed).
- Q: (work-reviewer) the empty lessons section flashed before the state arrived, and a missing folder's Problem outlived a repo change? → A: an empty ledger waits for the state; a repo change clears `loadError` too (assumed).
- Q: (spec-reviewer) V14, W131, W953 left stale? → A: V14 amended for the permission tag; W1180 cites W131 instead of restating it; W953 amended to read the list after W1186's filter (assumed).

| Close merged works from the 1-s status poll | Five git calls per merged work per second; the timer and the triggers are enough. |
| Keep the record and only remove the folder | A row whose folder is gone; W133's «forget» would be the next thing the person sees. |
| Show every failing reason at once | One sentence reads plainly; the next appears after «Volver a comprobar». |
| Fix the leak by never deleting `ATRIL_TMUX_SOCKET` in `afterEach` | A late call would then reach the next test's server, or none; the throw is what W42 chose for `ATRIL_HOME`. |

#### Decision log, answers as given (2026-12-16)
- Q: lane? → A: contract lane: a sweep in main with five checks, a record field, an IPC, a row's problem and a test harness guard (assumed).
- Q: which works does the sweep touch? → A: records with `merged: true` and `mode: 'worktree'` whose folder exists (assumed). In-place works live in the person's own checkout and review sessions have no worktree; a merged work whose folder is gone keeps W133's «Quitar de la lista igualmente».
- Q: what does a passing work become? → A: exactly what «Cerrar trabajo» makes of it: `removeWorkspace` (session killed, `git worktree remove` without `--force`, branch kept, record dropped, history line appended), through the same main path as the IPC so W178 does not read it as a stop (assumed). Rejected: removing the folder but keeping the record, which would leave a row whose folder is gone.
- Q: which base does «HEAD is in the base branch» use? → A: W300's `defaultRef` of the repo, fetched once per repo per sweep; a failed fetch checks against the ref as last fetched; no default ref at all keeps the work with `ahead` (assumed). Ceiling: a squash-merged PR (GitHub squash, mr spec) is never an ancestor, so it is kept with «commits not in the main branch»; the person closes it by hand. Pau asked for this check by name.
- Q: what is «stopped»? → A: no live pane, or a live pane whose hook state (W332 dropped) is `done` or `stopped`; `working`, `needs-you` and `paused` keep the work (assumed). `needs-you` is a question, a permission or a turn end that W220/W580 did not call done; `paused` is the person's own mark (W86).
- Q: which ignored files count? → A: what `git ls-files -z --others --ignored --exclude-standard --directory` lists in the worktree, each folder walked, skipping any path with a `BUILD_DIRS` segment (node_modules, vendor, dist, build, out, target, coverage, …) and `.DS_Store`; a file counts when the main checkout has no regular file at the same path or `cmp -s` says the two differ; a link counts when the checkout has no link with the same target (assumed). Bytes are compared by `cmp`, never read into Atril (as W483's carry).
- Q: in which order, and how many reasons? → A: Pau's order: `ahead`, `dirty`, `ignored`, `detached`, `session`; the first that fails is the one kept and shown (assumed). Once fixed, «Volver a comprobar» shows the next.
- Q: if `removeWorkspace` refuses after every check passed? → A: the work is kept with `failed`, `detail` its error and its detail joined by a newline (assumed). Whether its session is already stopped depends on the step that refused, exactly as for «Cerrar trabajo»: a refusal before `killSession` (state file blocked, repo gone, the dirty re-check) leaves it running, `git worktree remove` refusing leaves it stopped. A record that vanished meanwhile (a concurrent «Cerrar trabajo») gets no mark: marks are written only onto records still there.
- Q: when does the sweep run? → A: once at launch, after a `merged` notice marks a work (W306), every 5 minutes, and for one work on «Volver a comprobar»; sweeps queue, never two at once (assumed). The 5-minute timer is what picks up a session that stops later; no status-poll hook.
- Q: where is the reason kept? → A: on the record, `kept: { why, detail }`, written by the sweep and replaced by each later sweep; the window translates `why` (assumed). Rejected: a translated sentence in the record, which would freeze the language (W48).
- Q: what does the row show? → A: under the merged row, a `Problem`: «Su carpeta sigue aquí: …» with the reason, git's words or the file list under «Ver detalle», «Abrir en Terminal» (W134, at the work's folder) for the git reasons and «Volver a comprobar» for every reason (the only button for `session`) (assumed).
- Q: how does the window learn? → A: after each sweep main sends `atril:history:changed` (W96) and the window lists its works again on that event (assumed).
- Q: (spec-reviewer) was the leak reproduced? → A: no, it is read from the code (assumed). The route holds: once `git worktree add` returns, `openWorktree` reads no `ATRIL_HOME` before `newSession` (`prepare`, `trustFolder` with `ATRIL_CLAUDE_JSON` set file-wide by `test/setup.ts`, `agentArgv`), so a test that timed out during `worktree add` and whose `afterEach` then ran creates its session on the default server before W42 can throw at `writeRecords`. Which test Pau's session came from is not known: `status`, `reply`, `activity` and `history` tests all open `feat/b` in `wt/demo`.
- Q: (spec-reviewer) a kept work whose folder later goes? → A: the sweep drops its `kept` (W1207), so the row shows W133's way out, not «Su carpeta sigue aquí» (assumed).
- Q: (spec-reviewer) which `close` do the proofs use? → A: the real `removeWorkspace` in W1200–W1205; a stub only in W1206 (the refusal). `closeWork` in `index.ts` is the IPC body lifted as is; its wiring is W1211's ceiling (assumed).
- Q: (spec-reviewer) a concurrent «Cerrar trabajo» on the same work? → A: not serialised with the sweep: whichever runs second finds the record gone («That work no longer exists») and the sweep marks nothing (assumed).
- Q: (spec-reviewer) W1207 promised eight things with two proofs? → A: split: W1207 is `sweepMerged`'s scope; W1211 is the queue (`createSweeper`, tested) and the triggers in `index.ts`, whose launch, notice and timer calls are a named ceiling seen in the real app (assumed).
- Q: (spec-reviewer) `test/**` and `vitest.config.ts` belong to no capability? → A: added to workspaces' `Governs:` (assumed).
- Q: (spec-reviewer) English keys? → A: named in W1208 beside the Spanish.
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: not updated here: the photo goes to the scratchpad by the request's own instruction, and `bocetos/` is local-only (assumed).
- Q: (work-reviewer) `removeWorkspace` wrote back the records it read before a seconds-long `git worktree remove`, so a work opened or marked meanwhile lost its record, now that a sweep reaches it unasked? → A: it re-reads before writing (W1200); seen red with a record written during the removal.
- Q: (work-reviewer) a listed ignored folder that cannot be read threw out of the sweep, so no work got its mark and later works were never checked? → A: that work is kept with `ignored` and the error, the sweep goes on (W1203); a throwing close reads as `failed` (W1206); seen red with a `chmod 000` folder.
- Q: (work-reviewer) a merged live pane with no hook state file reads `working` and is kept forever? → A: kept, on purpose (assumed): `hookState` reads no file as working, and every Atril agent runs Claude Code with Atril's hook; the person closes it with «Cerrar trabajo». Ceiling.
- Q: (work-reviewer) `pty.ts` spawns `tmux attach` through node-pty, outside the guard? → A: left (assumed): attach starts no server, and the pty tests fake node-pty; «the only place main spawns» is corrected to «main's runner».
- Q: (work-reviewer) `paused` and no session had no case? → A: added to W1205's test.
- Q: the tmux leak, here or apart? → A: here: two small pieces (assumed). (1) Under vitest main's runner (`run` in `src/main/run.ts`; node-pty's `tmux attach` in `pty.ts` is not guarded and starts no server) refuses a `tmux` call whose first argument is not `-L` (`tmux -V` aside), as `envPath` does for `ATRIL_HOME` (W42): a late call fails its test or the run instead of reaching the default server. First built in `tmuxArgs()`, it broke 14 tests that drive tmux functions through fake runners and start no process; the guard belongs where a process would start (build, 2026-12-16). (2) Test sockets carry the vitest run's pid (`atril-test-<pid>-<rand>`); a global setup kills, at the start, the servers of runs whose pid is gone, and at the end its own run's servers. Old-format sockets (`atril-test-<rand>`) are never touched.

| B2: a window-side reopen counter | Misses reopens from the card and composer (W653) and a reload. |
| M10: «Denegar» as 3 | Still a number on a button that sends Escape; Claude Code's 3 is «No, and tell Claude…», which is a different answer. |
| Pulido 1: predict `mr-tools` at «Show me» | The MR screen is not mounted then; nothing to look at. |
| Pulido 3: two forced rows | Reads as two flows; one line is the drawing in the sketch. |
| Pulido 19: drop W523 and show six names | At 900 px the centre is ~520 px: six names do not fit. |

#### Decision log, answers as given (2026-12-16)
- Q: lane? → A: contract lane: fourteen findings across three capabilities, two of them amend promises (W523, W541) (assumed).
- Q: B1's fix? → A: each panel section gets its own key prefix (`warn:`, `assumed:`, `findings:`, `tests:`) (assumed). The proof renders a work in Construir with assumed decisions, findings and new tests, lets the 3-s tick refresh many times, and counts each section; then switches to a second work.
- Q: B2's fix? → A: main stamps `openedAt` (epoch ms) on the record at every reopen, and the terminal's key adds it (assumed). A window-side counter would miss the reopen paths that are not the stopped bar (the card's and the composer's «Volver a abrir», W653); the stamp covers them all and survives a reload.
- Q: B2, and a record that never had `openedAt`? → A: the key reads `''` for it; the first reopen sets a value, so the key still changes (assumed).
- Q: M10's fix? → A: «Denegar» shows `Esc` instead of `2`, and Escape on the focused card denies; «2» on a permission card sends nothing (assumed). The card then teaches the same keys as Claude Code's menu (1 = Yes, Esc = No); numbering «Denegar» 3 would still put a number on a button that sends Escape.
- Q: pulido 1, the falling total? → A: `mr-tools` stops being optional: like `start-mode` and `palette`, it shows centred when its element is not there (assumed). The total is then fixed when «Show me» is pressed, since every optional step left is on the Work screen.
- Q: pulido 1, Skills? → A: step 1 names the eight screens, and a new step «Skills» after «QA» spotlights the rail's Skills button (`data-tour="skills"` on it) on the Skills screen (assumed). The rail button is the one element of that screen that always exists, and it lives in `Rail.tsx` (workspaces), so no skills file changes.
- Q: pulido 1, the quota step with no session? → A: while the footer shows its error (`.foot-err`), the step reads another text that says the quota cannot be read now and that the line says why (assumed).
- Q: pulido 2? → A: `.foot-err summary` takes `var(--sub)`, the footer's own text colour, and an underline like the footer's link (assumed).
- Q: pulido 3? → A: the welcome card grows to 560 px and the chain does not wrap (`flex-wrap: nowrap`, each item `white-space: nowrap`) at 11.5 px with 5 px gaps; the window's minimum (900 px) still holds it (assumed). The real-app photo shows it fits in Spanish.
- Q: pulido 7? → A: an assumed decision's row shows the whole question, then the whole answer on its own line, both wrapping; «Vale» and «Corregir» sit under them; the row is no longer a button that unwraps (assumed). A review finding's text wraps instead of ending in «…» (assumed).
- Q: pulido 8? → A: a branch proposed from text (I24) and a queued idea's name (W101) keep as many whole words as fit in 40 characters; only a first word longer than 40 is cut (assumed). I24 drops its five-word limit: «mostrar los festivos de cada provincia» now fits whole.
- Q: pulido 14? → A: a new token `--term-edge`, `transparent` in both light palettes and a visible line in both dark ones, as `.pane`'s 1 px border (assumed).
- Q: pulido 17? → A: `.term-ask` gets `max-height: 32vh` and, inside it, an option's description sits on the label's line (`flex-basis: auto`) (assumed). The card scrolls inside itself past the ceiling, as W337 already makes it do past its floor.
- Q: pulido 18? → A: the line wraps between shortcuts, never inside one (each `kbd` + label a `nowrap` span), and no longer ends in an ellipsis (assumed).
- Q: pulido 19? → A: below 1240 px all six bars stay in six columns; only the current step shows its name, on one line, running over the next columns when it is wider than its own; the others' names are clipped like `.sr-only`, so a screen reader still reads them, and their Spec/Plan buttons stay `visibility: hidden` as before (assumed). The centre column's top padding grows to 34 px so the 22 px tab has its own strip above the steps (assumed).
- Q: pulido 21? → A: when the confirmation opens, it is scrolled into view (`scrollIntoView({ block: 'nearest' })`) (assumed).
- Q: pulido 24? → A: the popover also closes when the window loses focus (`blur`) (assumed). «Instalar» leaves for Terminal; on return the doctor checks again (W71) and the chip says what is left. W71 promised «an open list» after the recheck: amended, the list is open on return only if the person opens it again.
- Q: (spec-reviewer) W646 still let 2 deny, W23 still said 25 steps? → A: both amended here.
- Q: (spec-reviewer) W523's hidden names: screen readers or not? → A: clipped like `.sr-only`, read; the current name overflows into the next columns (W523).
- Q: (spec-reviewer) the word cut returned 41 characters for a long first word, and the suffix path? → A: fixed in the Approach; the `libretto.test.ts` case has a 45-character word and a taken name.
- Q: (spec-reviewer) `Date.now()` can repeat? → A: `openedAt` is at least the previous one plus 1.
- Q: (spec-reviewer) W71's «if it was opened again» could not fail? → A: reworded: the list is closed on return until pressed; the test fires `blur` then `focus`.
- Q: (spec-reviewer) W851/W1101's wrapping lives in `styles.css`, which workspaces governs? → A: kept in flow-status, as W854 did: the rows are flow-status's, the stylesheet is shared (assumed).
- Q: the photos? → A: a temp `ATRIL_HOME` seeded by hand, a tmux socket of this builder, a fake `claude` behind a fake `SHELL`, driven only with `attachVerified`; photos in the session scratchpad, not in the repo (assumed).

| Commit the binary in `resources/libretto/bin` | 10 MB per version in a public repo's history forever, and drift from the source. |
| Absolute bundled path at each `run('libretto')` | Every future call must remember it; PATH order already expresses «bundled first, else PATH». |
| Rely only on Claude Code's plugin `bin/` | Plugin bins come after the person's PATH, and a pane's own shell would not see it. |
| Universal binary now | The app is arm64 only; the script follows the config when it changes. |

#### Decision log, answers as given (2026-12-17)
- Q: lane? → A: contract lane: packaging script, startup PATH, a session PATH guard, a doctor row (assumed).
- Q: commit the binary or build it at package time? → A: built at package time and gitignored (assumed). A Go binary is
  ~10 MB per arch and changes every release: committed, each bump adds it to the history forever (Atril is a public
  repo cloned whole), and a committed binary can drift from the source silently; built at `pnpm dist`, it always
  matches the Libretto checkout on the building machine and `--version` says which. Cost: `pnpm dist` needs Go and
  the Libretto checkout (it already needs the checkout for `bundle-libretto.mjs`).
- Q: which arches? → A: the arches of `electron-builder.config.cjs`'s `mac.target` (today only `arm64`), read from the
  config, one `make build` per arch with `GOOS=darwin GOARCH=<arch> CGO_ENABLED=0`; two or more are joined with
  `lipo -create` into one universal file (assumed). An Intel Mac cannot run the arm64 Atril, so a universal CLI today
  would be 10 MB nobody runs; the day the config adds `x64` the script makes it universal with no change.
- Q: which Libretto source? → A: the working tree of `~/gitrepos/libretto-automata` as it is, through its own `make build`
  so the version stamp is Libretto's (`-dirty` when the tree has uncommitted tracked changes) (assumed). Rejected:
  building at the payload's `plugin.json` sha: the payload today is a hand-synced mix newer than its sha (the
  proof-video skills are in it, the sha's CLI has no `proof`).
- Q: how do Atril's own calls prefer the bundled one? → A: at startup, after `loginPath`, the bundled bin folder goes
  first on `process.env.PATH` when `<resources>/libretto/bin/libretto` exists; every `run('libretto', …)` then finds
  it first and, without it, the login PATH's (assumed). No call site changes. Rejected: an absolute path at each call
  site: every future call would need to remember it.
- Q: `LIBRETTO_ROOT`? → A: the bundled `bin/libretto` is a 3-line `sh` wrapper written by the build script that runs
  the Go binary beside it (`bin/libretto-automata`) with `LIBRETTO_ROOT` defaulting to the wrapper's parent folder
  (`resources/libretto`, a full payload), so `libretto wiki` finds a payload on a Mac without Libretto's checkout
  (assumed). The root travels only with the bundled binary: Atril's `process.env` and its tmux sessions never carry
  `LIBRETTO_ROOT`, so a person's own CLI in a split pane keeps its own root, and a `LIBRETTO_ROOT` the person set
  wins over the default. (spec-reviewer: an env-wide root reached the person's own CLI in split panes.)
- Q: how do agent sessions get it? → A: through Atril's own `process.env.PATH`, with no change to `tmux.ts` (build,
  2026-12-17, reproduced). Planned was `new-session -e PATH=…` against a default tmux server started before Atril;
  tried by hand on tmux 3.7b, a pane made by `new-session`, `respawn-pane` or `split-window` from outside tmux takes the
  PATH of the client process that ran the command, not the server's global one (`show-environment -g` kept the old
  value; the pane printed the client's). Atril spawns every tmux call with its `process.env`, so W1141's PATH reaches
  the agent pane and its splits. W1144 pins that with a test, which passed before any code: it is a guard, not a red
  proof. The plugin `bin/` route (Reading) is a second way in, not relied on.
- Q: the shells of split panes are login shells (`$SHELL -l`)? → A: their rc files may reorder PATH; the bundled folder
  stays on it, maybe after a person's own `libretto`. Accepted (assumed): only someone who installed Libretto
  themselves has another one, and theirs then wins in a hand-opened shell.
- Q: the doctor row? → A: a fifth tool after `jira`, `libretto`, checked with `libretto --version` through the same
  `check` as the others (missing, a failing version command and the 5-s timeout give the same rows W21 gives), install
  `go install github.com/pausf/libretto-automata/cmd/libretto@latest && mkdir -p ~/.local/bin && ln -sf "$(go env GOPATH)/bin/libretto" ~/.local/bin/libretto`
  (assumed): Libretto's README command, then a link in `~/.local/bin`, which W128 always puts on PATH, so the
  recheck finds it (`~/go/bin` is not on W128's list). It needs Go; without it Terminal says `go: command not found`,
  as `brew` missing does for the tmux row. W21, W98, W960 and W963 are amended; W70 follows W21's list unchanged; W1020's diagnostics report gets a `libretto` line by its own rule (one line per doctor tool), its test fixture updated. With the bundled
  binary on PATH the row answers ok with the bundled version. Not a Setup step (`CORE` unchanged): a packaged Atril
  always carries it, so its absence is a dev or broken-bundle case.
- Q: `bundle-libretto.mjs` wipes `resources/libretto`? → A: it keeps `bin/`: the wipe becomes an exported
  `clearPayload(out)` that removes every entry but `bin`, and the script runs its work only when executed directly, so
  the test imports it (assumed).
- Q: `pnpm dist` without Go or without the Libretto checkout? → A: it fails, naming what is missing, before
  `electron-vite build` (assumed): an app without its CLI is the case this change removes. The source defaults to
  `~/gitrepos/libretto-automata` and `LIBRETTO_SRC` overrides it.
- Q: dev mode? → A: a dev Atril uses `resources/libretto/bin/libretto` too when someone built it there (the default
  `--out`), even over the person's own `libretto` (assumed): dev runs what the app will ship; `rm -r
  resources/libretto/bin` goes back to the PATH one. Nothing builds it by itself.
- Q: W128 and the init-libretto decisions («Atril bundles none», «the person's own `libretto init` from the login
  PATH»)? → A: W128 is amended to add the bundled folder in front; those two decisions are superseded (Prior decisions).
- Q: an older tmux that gives panes the server's environment? → A: not handled (assumed): only tmux 3.7b was tried;
  `-e` would be the fix if one shows up (Risks).
- Q: prove the script without packaging? → A: the arch plan, the final placement (one file copied or `lipo`), the
  0755 modes and the wrapper are tested with a fake `exec`; the real Go build is run by hand into a temp folder and the
  binary asked `--version`, on video (assumed). `pnpm dist` is not run (the `.dmg` is already on the untested list).

### Session guard (session-guard, 17 dic 2026)

- 2026-12-17: the guard is registered by the bundled plugin's `hooks/hooks.json`, generated by
  `bundle-libretto.mjs`, never in `$ATRIL_HOME/hooks.json` or `~/.claude` (assumed).
- 2026-12-17: the hook prefers `${CLAUDE_PLUGIN_ROOT}/bin/libretto`, then PATH, and blocks only on exit 2 (assumed).
- 2026-12-17: Atril reads a block by asking the same `libretto` in its own PreToolUse hook; ceiling: a guard rule that
  reads state changing between the two parallel runs (a push whose request is edited in that instant) could disagree
  for that one line (assumed).
- 2026-12-17: the bundled payload keeps Atril's own `find-work/tracker.md` and `review-work/SKILL.md` (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Guard in `$ATRIL_HOME/hooks.json` (Atril's `--settings`) | Misses the QA agent and every non-Atril user of the plugin; Atril-only. |
| Both plugin and settings | Two identical blocks per call. |
| Read the block from the transcript's hook-error tool_result on the next event | Undocumented shape; the line arrives one event late or never if the agent stops. |
| Plugin command calls back into Atril on exit 2 | Couples the generic plugin to Atril's env and file layout. |
| New activity kind `blocked` with its own icon | A new kind touches the type, the icon map and the renderer for one line `fail` already draws. |

#### Decision log, answers as given (2026-12-17)
- Q: lane? → A: contract lane: a generated plugin hooks file, a hook change, a renderer string, a payload sync (assumed).
- Q: where does the guard get registered for a session? → A: in the bundled plugin, `resources/libretto/hooks/hooks.json`,
  written by `bundle-libretto.mjs` like `plugin.json` (assumed). Every Claude Code that loads the plugin gets it — Atril's
  works, the QA agent (which has no `--settings`), and anyone running `claude --plugin-dir` on the payload — and
  nothing is written to the person's `~/.claude`. Rejected: adding it to `$ATRIL_HOME/hooks.json`: the QA agent would
  miss it, the plugin's other users too, and a second copy would double every block.
- Q: which `libretto`? → A: `${CLAUDE_PLUGIN_ROOT}/bin/libretto` when executable (the bundled CLI), else the first
  `libretto` on PATH, else nothing (assumed). The plugin's own folder first, because Atril ships it with the app.
- Q: fail open how? → A: the command maps every exit but 2 to 0, and no `libretto` at all to 0 (assumed): an older
  CLI without `guard` (exit 1) would otherwise print «hook failed» on every Bash call.
- Q: how does Atril learn of a block, when no Post event fires for a blocked call? → A: Atril's own PreToolUse hook,
  which runs in parallel with the guard on the same payload, asks the same `libretto` (resolved the same way, with
  `<resources>/libretto` as the root) with that payload when the command mentions `gh`, `glab`, `git` or `rm`, and
  writes «Bloqueado: …» in place of «Ejecutando …» when it answers 2 (assumed). Same binary, same input, same
  verdict. Cost: one extra local process for those commands, and a second forge read for `git push` (the push rule
  asks the forge for the open request). Rejected: reading the next transcript tail for the hook-error tool_result
  (shape undocumented, the line would come late); making the plugin's command call back into Atril (couples the
  plugin to Atril).
- Q: the line's words? → A: a request or push block (stderr mentions `## Demo`): «Bloqueado: la MR no lleva vídeo de
  prueba»; any other block: «Bloqueado: borraría un cambio sin commit» (assumed); kind `fail`. English:
  «Blocked: the MR has no proof video» / «Blocked: it would delete an uncommitted change».
- Q: how long may Atril's check take? → A: 5 s, then no line about it and the usual «Ejecutando …» (assumed): the hook
  must never hold Claude; the guard itself has Claude Code's own hook timeout.
- Q: payload sync? → A: `bundle-libretto.mjs main`, then put back `find-work/tracker.md` and `review-work/SKILL.md` as
  Atril has them (assumed): the five named skill files become byte-identical to `main` a6151ef, and the two kept files
  are Atril's deliberate differences (Reading). If wrong: those two need an upstream change first.
- Q: (fork) one approach? → A: plugin hooks file for the guard + Atril's own PreToolUse asking the same guard for the
  line (assumed); the losers are under the Approach's table. If wrong: register in `$ATRIL_HOME/hooks.json` instead.
- Q: (spec-reviewer) W1402 replaces A2's line? → A: A2 is amended: «Ejecutando …» unless W1402 says blocked (assumed).
- Q: (spec-reviewer) in an automatic work Atril's hook asks before `gh pr create`/`git push` (W59) while the guard blocks
  the same call? → A: a call the guard refuses gets no `ask` from Atril (W1406): asking the person about a call that is
  refused anyway is a question for nothing (assumed).
- Q: (spec-reviewer) the 5 s wait? → A: kept: both hooks run in parallel and Claude Code waits for both, so Atril's
  check costs about what the guard costs (the same binary, same input); 5 s caps a hung CLI far below Claude Code's
  own hook timeout (assumed). Risk row added.
- Q: (spec-reviewer) a `fail` block line feeds W292's `fail` memory? → A: yes, intended: a refused call repeated
  across stops is the same «it keeps failing» signal W292 exists for (assumed).
- Q: (spec-reviewer) «containing the word»? → A: anywhere in the command text, as a whole word
  (`\b(?:gh|glab|git|rm)\b`): `docker run --rm` and `git status` ask the guard; a cheap superset, the guard decides (assumed).
- Q: (spec-reviewer) W1404 against which copy? → A: the working tree of `~/gitrepos/libretto-automata`, which was on
  `main` a6151ef, clean, at sync time; the kept two files get W1405 (assumed).
- Q: (spec-reviewer) W1400 restated W29 and «writes on every bundle» had no failing run? → A: the `agentArgv` part is
  dropped (W29 owns it); the write is named as a ceiling: seen in the sync (rerunning the script left no diff) (assumed).
- Q: (spec-reviewer) nothing proves a real Claude Code loads `hooks/hooks.json`? → A: ceiling named in W1400 and an
  untested line in CLAUDE.md; the video's fake claude runs both registered commands as the docs say Claude Code does (assumed).
- Q: (spec-reviewer) a person who ran `libretto guard install` too? → A: two identical refusals; accepted, out (assumed).
- Q: (spec-reviewer) the QA agent's blocks? → A: refused by the plugin, not shown on the work (it has no Atril hook,
  W29 `hooks: false`); out (assumed).
- Q: tests touch the real `libretto`? → A: no: a fake `libretto` script on a temp PATH or in a temp plugin root
  (assumed). The real binary is driven only in the proof video, against a fake `gh` that is never reached for
  `gh pr create`. Every test file gets a silent fake first on PATH (`test/setup.ts`), so Atril's hook never reaches the
  person's own CLI; a tree where `pnpm dist` built `resources/libretto/bin` would run that bundled one instead
  (accepted: its push rule reads no forge in a test repo without `origin`).

| A custom ESLint plugin for every rule | the repo scans read Markdown, CSS and hooks, not only TS; `no-restricted-syntax` already covers what fits |
| stylelint for colours | a new dependency for one rule a 30-line scan holds |
| Tests in pre-commit | minutes per commit under git load |
| Copying W1209's `run.ts` refusal here | a sure conflict with `merged-cleanup` |
| Only a shape check of `Check:` lines | links rot silently when a test is renamed, the very lesson behind W1301 |

#### Decision log, answers as given (2026-12-17)
- Q: What does a lesson's link look like? → A: one line right under the paragraph, `Check: <path> «<test name>»` (several joined by ` · `), `Check: <path>` for a hook, lint rule or code refusal, or `Check: none — <why>`; the suite fails on a lesson with no line, two lines, a path that is not a file or a name that is not verbatim in it (assumed: a link that is only checked for shape rots as tests get renamed).
- Q: The 282 old lessons? → A: every one gets its line now; most are one-off bug fixes whose regression test already exists, the rest are `none` with the reason (a reviewer's judgment, a one-off decision, something only a real service shows) (assumed).
- Q: Tests in the pre-commit hook? → A: no: the suite takes minutes under git load; the hook keeps typecheck and lint and the gate rule stays as the `if` around the commit (assumed; coordinator: «just note it»).
- Q: The structural fixes in the audit (split `index.ts`, one `Problem` type, `http.ts`, `git.ts`)? → A: out; only ratchets that stop `index.ts` and the bare `{ error: string }` shapes from growing (coordinator).
- Q: The tmux refusal in `run.ts` under vitest? → A: it lives on the unlanded `merged-cleanup` branch (W1209); editing the same function here would conflict, so this change only scans the tests' direct tmux spawns (assumed).
- Q: Colour leaks `index.ts` (window background) and `Terminal.tsx` (xterm theme)? → A: listed by file and value as the only allowed hex in TS: main paints the window before any CSS exists, and xterm takes plain strings; anything new fails (assumed).
- Q: Push only to pausf/atril? → A: the pre-push hook refuses a network remote that is not `github.com/pausf/atril`, only where the private work-identifier list exists (Pau's machine); local path remotes pass (assumed: a contributor pushes to their own fork).

- Q: Do the scans read their own file? → A: no: `src/main/rules.test.ts` names the strings it hunts, so every scan skips it (assumed).
- Q: What is a tmux spawn? → A: a call whose first argument is the literal `'tmux'` followed by an array literal (`('tmux', [`); fakes comparing `cmd === 'tmux'` and tool names are not spawns (assumed).
- Q: Lines of `index.ts`? → A: newline count, as `wc -l` (1106 today) (assumed).
- Q: One change folder only? → A: per branch: parallel changes live on their own branches and worktrees, so a second folder on one branch is a side request riding along (lessons of add-next-up and add-own-tasks) (assumed).
- Q: Case-only twins? → A: two paths whose names without extension differ only by case (the `Assumed.tsx` / `assumed.ts` lesson: one import path, two files on a case-insensitive Mac) (assumed).
- Q: Colours inside `@media` or `@keyframes`? → A: the scan descends into at-rules and judges the innermost rule's selector; today's file has no colour literal outside the token blocks (assumed).
- Q: Does today's JSX pass W1306? → A: yes with the listed exceptions, which are exactly today's 13 hits; "a letter" is a Unicode letter (`\p{L}`) (assumed).
- Q: Commit-msg details? → A: `Generated with … Claude` on one line; lines starting with `#` are ignored; the proof runs a real `git commit` in a temp repo (assumed).
- Q: An ssh host alias for GitHub? → A: refused: Pau's remote uses `github.com`; the remote check sits after the missing-list exit and before the identifier scan (assumed).
- Q: The templated `CmdOrCtrl+${i + 1}`? → A: not a literal; the map writes it `CmdOrCtrl+<n>` and the test reads literal accelerators only; views are every `v === '…'` in renderer files that call `snapshotView()` (assumed).
- Q: A `Proof:` with no file? → A: refused as not «path name»; all 869 existing items parse today (assumed).
- Q: `none - why` with a hyphen? → A: refused: only `none — ` (em dash) (assumed).
- Q: Orphan `scripts/cdp-drive.test.ts`? → A: joins `workspaces`' `Governs:` with the two Markdown files, in the landing commit (assumed).
- Q: (11 nov lesson) a test that forgets its fake `claude`? → A: `test/setup.ts` puts a refusing `claude` first on the suite's `PATH` (W1313) (assumed).

### Flaky tests (flaky-tests, 17 dic 2026)

- (2026-12-17, flaky-tests) An IPC listener that reads render state subscribes once and reads it through `useEffectEvent`, never by re-subscribing per render.
- (2026-12-17, flaky-tests) A test that waits for a side effect waits for that effect's own file or call, not for a sibling written before it, nor a timer started before the action.
- (2026-12-17, flaky-tests) A flake is reproduced (full runs or synthetic load) and its cause named before any fix; a timeout bump needs a measurement that shows slowness, not a race.

#### Decision log, answers as given (2026-12-17)
- Q: What is failing, measured? → A: five full runs on `b1e7141` (machine load 7–18): 4 of 5 red, never the same test twice in a row: `focus.test.ts` (3 tests, «Unable to find heading WEB-1»), `boxes.test.ts` «the large code opens and closes from the menu and the keyboard», `status.test.ts` «a card answer counts only once the agent leaves the prompt» (twice), `activity.test.ts` «stop quotes the last thing claude said». `findings.test.ts` did not fail in those 5 runs nor in 15 runs alone under 14 busy loops (assumed: the `corrections-as-checks` wait fixed it; its timing range 0.27–3.5 s is load, and nothing in it reads state through a stale path).
- Q: Root cause of `focus` and `boxes`? → A: `App.tsx` subscribes to `menu.onAction` inside a `useEffect` whose closure holds `workspaces`, `boxes`, `big`, … and re-subscribes after every render. React commits the rows to the DOM and only later (a scheduler task, not a microtask) runs the passive effect that swaps in the new closure. `findByRole` resolves on the DOM change, the test fires the menu action, and the action lands on the previous render's closure: `workspaces` was `[]` (seen with a probe: «select missed: workspaces in closure 0» in each red run, none in the green ones). Under load the gap is wide enough to hit. It is a real app bug too: a ⌘1 pressed in that gap does nothing. Fix: one subscription for the App's life calling a `useEffectEvent`, which React updates during the commit, before anything can observe the DOM (assumed: React 19.3 ships it stable).
- Q: Root cause of `status`? → A: the test started a 120 ms timer to write «the hook moved on» when it called `answerLanded`; under load `answerLanded`'s own tmux calls take longer than 120 ms, so the hook file had already moved before the call read the question, and the call refused as not waiting. The move is now written when the spied runner sees the `Enter` key go out: what really makes a hook move.
- Q: Root cause of `activity`? → A: the hook writes the activity line, then the state file (`resources/claude-hook.mjs`); the test waited for the line and read the state at once. It now waits for the state file as its neighbours do.
- Q: (spec-reviewer) Only `select`, or every menu action? → A: every kind: `boxes`' `bigCode` flake is the same stale closure, so W1314 covers all of them through one subscription for the App's life, proven twice: the `select` race replayed, and the App calling `menu.onAction` once across renders (which no action kind can bypass).
- Q: (spec-reviewer) Is `useEffectEvent` really stable in 19.3? → A: yes: `require('react').useEffectEvent` is a function in the installed 19.3.1 and `@types/react` declares it outside the experimental types.
- Q: (spec-reviewer) The ten runs, under what load, and what if an unrelated test fails? → A: on this Mac with its everyday background load (load average logged before each run); any red, `openmr` or `pause` included, is investigated in this change and the streak restarts from zero. The runs are evidence, not a criterion: the log and the video live in the session's scratchpad (`mutation-proof/`), named in the landing commit's lesson.
- Q: The streak's run 2 went red on `status.test.ts` «a pause drops the stuck line from the feed without a hook event»: cause? → A: reproduced 1/10 alone under 10 busy loops, then probed: in the red run the `paused` folder's `fs.watch` reported nothing at all for the write, in the green ones it reported it within 12 ms. macOS (FSEvents) arms a watcher some time after `watch()` returns; the test wrote the pause mark right after `start()`. The app writes pause marks long after start, so only the test races. Fix: the test probes the folder until the watcher answers (a spy on `refresh`), then writes the mark; 0/15 red after. Other tests that start a watcher (`activity`, `status.start`, `subagents`, `usage`) did not fail in these runs; left as they are (assumed).
- Q: Bigger timeouts or retries? → A: no; none of the four is slowness: three read before the thing they read was written, one acted on a closure the DOM had already left behind.

### Mutation testing (mutation-testing, 17 dic 2026)

- (2026-12-17, mutation-testing) `pnpm mutate` mutates the lines a branch changed under `src` since its merge-base with `origin/main`; named files go whole.
- (2026-12-17, mutation-testing) The floor is 80% per file, measured from a baseline of four well-tested modules (75–94%); justified survivors still count against it.
- (2026-12-17, mutation-testing) A survivor is killed by a test or justified by one allowlist line matched on file, mutator and replacement; the command fails on any other.
- (2026-12-17, mutation-testing) `userHome()` honours `HOME` before `os.homedir()`, which a worker thread's `HOME` never reaches.

#### Decision log, answers as given (2026-12-17)
- Q: Which Stryker? → A: `@stryker-mutator/core` and `@stryker-mutator/vitest-runner` 10.1.1 (peer `vitest >=2`), checked against the current docs: `testRunner: vitest`, `vitest.related` (default true: only the tests that import the mutated file), `--mutate` with globs or `file:start-end` ranges, `--incremental` with `incrementalFile`, `jsonReporter.fileName`. Under pnpm the runner is not found unless listed in `plugins` (measured: «no TestRunner plugins were loaded»).
- Q: Whole files or changed lines by default? → A: changed lines (assumed). Measured: `findings.ts` (40 lines) is imported by `App.tsx`, so `related` pulls 478 tests and the dry run alone takes 3 min; whole `App.tsx` (~1000 lines, ~1500 mutants) would take hours. A zero-context `git diff` against the merge-base gives each changed hunk as a Stryker range; untracked files go whole; `--whole` widens changed files to whole files; named files are always whole.
- Q: The base? → A: `git merge-base HEAD origin/main`, else `main`; a stacked branch (this one sits on two unmerged ones) passes `--base <ref>` (assumed) (lesson of 2026-12: a local `main` can be far behind); `git diff <base>` without a second ref covers committed and uncommitted work.
- Q: The floor? → A: **80%** per file. Baseline measured with Stryker on four representative modules: `findings.ts` 94.0%, `assumed.ts` 92.2%, `avisos.ts` 89.5% (82.0% once static mutants are ignored, as configured), `burst.ts` 75.0% (no test of its own; its three survivors were real gaps). 80 is Stryker's own «high», under every module the suite tests on purpose and over the one it only reached by accident; the score counts justified survivors as survivors, so the allowlist cannot whitewash a file below the floor.
- Q: Score formula? → A: Stryker's: (killed + timeout) / (killed + timeout + survived + no coverage); compile and runtime errors and ignored mutants don't count; a file with no valid mutants scores 100.
- Q: Allowlist format? → A: `.agents/mutation-allowlist.md`, one line per survivor `- <file> | <mutator> | <replacement> — <reason>`, matched on all three (not on line numbers, which move); a line without a reason fails the command. The failing run prints the exact line to add (assumed).
- Q: Static mutants? → A: `ignoreStatic: true`. Measured: 77 static mutants (module-level constants) were 10% of the mutants and ~95% of the time, each rerunning all 478 related tests. They are reported as ignored, not counted (assumed: the constants are copy and maps, covered by the i18n and render tests).
- Q: The suite under Stryker? → A: its vitest runner uses worker threads, and two tests stub `HOME` (`qa.test.ts`, `repos.test.ts`): `os.homedir()` reads the process-wide env, so in a thread the stub never reached it and the dry run failed («Falta: node» vs «Falta: node, adb, emulator»: this Mac's real Android SDK counted). Fixed at the source: `userHome()` reads `HOME` first, and `qa.ts` uses it.
- Q: `concurrency`, timeouts? → A: 4 runners (the suite's own `maxWorkers`), `dryRunTimeoutMinutes: 20` (the default 5 timed out on an `App.tsx`-wide dry run under load), `timeoutMS: 20000` like `testTimeout`.
- Q: (spec-reviewer) W1315's edges? → A: `main` only when `origin/main` does not exist or shares no merge-base; a rename counts under its new path (`--diff-filter=AMR`); untracked files pass the same exclusions; a run with nothing to mutate says so and exits 0 (not a criterion: no proof runs `main`).
- Q: (spec-reviewer) W1316's statuses? → A: Killed and Timeout are detected; Survived and NoCoverage are undetected and both can be allowlisted; CompileError, RuntimeError and Ignored don't count; the same verdict for changed lines, `--whole` and named files.
- Q: (spec-reviewer) The `findings.ts` edit? → A: behaviour-preserving: `seen` was only true when `inside` had been, and then `found`/`nothing` decide alone; W1100's own test (unchanged cases plus two new ones) proves it. No `flow-status` criterion changes.
- Q: (spec-reviewer) `atrilHome()` and `claudeDir()` still call `homedir()`? → A: out: every test sets `ATRIL_HOME`/`ATRIL_CLAUDE_DIR` (W42), so threads never reach those fallbacks.
- Q: (spec-reviewer) `main()` and the Stryker call are untested? → A: yes, by design: the pure functions carry the logic; `main` is shown running in the change's video (`mutation-proof/mutation-testing.mp4`), with its exit code.
- Q: What did the first `pnpm mutate --base corrections-as-checks` find? → A: red, as it should: `qa.ts` 0% (6/6 survived: no test ever found adb in an SDK folder), `App.tsx` 87.5% with 12 survivors on lines `flaky-tests` re-indented (⌘↩ in a textarea outside the composer, ⌘⇧E with no current box, ⌘⇧A away from Trabajo, ⌘L on a folded panel: none was tested), `paths.ts` 80% (one static mutant). Each got a test, checked by applying the mutant by hand (red) and reverting; two are allowlisted with their reason.
- Q: The first proof video's gate read «2 failed | 940 passed» (its filter hid the names)? → A: not reproduced: five full runs after it were green (four alone, one right after a `pnpm mutate`); the video was re-recorded with the names shown (`mutation-testing-gates.mp4`). Open: watched by `fast-gates`, which times every file.
- Q: Pre-push or pre-commit hook? → A: no: minutes per run; a written gate for changes that touch logic, like the evals are by hand (assumed).

### Fast gates (fast-gates, 17 dic 2026)

- (2026-12-17, fast-gates) Tests that start a process live in the `slow` project, named in `SLOW`; the `unit` project refuses any process start.
- (2026-12-17, fast-gates) The inner loop is `pnpm check:fast`; the gate before a commit is `pnpm check` (or the three commands), which runs every test.
- (2026-12-17, fast-gates) `isolate` stays on: sharing module state across files broke 7 tests.
- (2026-12-17, fast-gates) A test that starts an `fs.watch` and then writes waits for the watcher to answer (`untilWatched`).

#### Decision log, answers as given (2026-12-17)
- Q: How to split? → A: two vitest projects in `vitest.config.ts`: `unit` (every test file not in `SLOW`) and `slow` (the 38 files that start a process, listed by name in `SLOW`); `unit` runs first with 8 workers, `slow` after with 4 (vitest needs a distinct `sequence.groupOrder` for projects with different worker counts). `pnpm test` runs both: nothing leaves the gate.
- Q: How does the list stay true? → A: the `unit` project loads `test/no-spawn.ts`, which makes every `child_process` call throw «this test file starts a process: add it to SLOW in vitest.config.ts»; a new or changed test that spawns fails at once in the inner loop instead of slowing it (assumed: a refusal, not a reviewer's eye). A `SLOW` entry that is not a test file fails too.
- Q: `isolate: false`? → A: no: measured 7 failures from module state shared across files; 2 s is not worth hunting them.
- Q: Run the steps in parallel? → A: `scripts/check.mjs` starts the two `tsc` projects, eslint and vitest at once, prints each one's time and outcome, and exits non-zero naming every step that failed; `pnpm check` (everything, the gate) and `pnpm check:fast` (typecheck, lint and the `unit` project only: the inner loop); `pnpm test:fast` is the `unit` project alone. `pnpm typecheck`, `lint` and `test` stay as they are (the hooks and `CLAUDE.md`'s `if` use them).
- Q: The watcher flakes? → A: the probe run went red on `activity.test.ts` «a burst of activity writes refreshes once» (0 refreshes): the same macOS `fs.watch` arming race `flaky-tests` found in the pause test. The two burst tests (`activity`, `status`) start a watcher and write at once; they now go through one helper, `untilWatched(dir, calls)`, which probes the folder until the watcher's refresh count moves, then waits for it to settle. The pause test uses it too. Seen red first: with `watch()` delayed 400 ms in `status.ts`, the old status burst test failed and the new one passed. `subagents.test.ts` writes after `start()` too, but its refresh is not observable without changing the module; left as is (named in Out). A faster gate runs more at once, so it must not lean on luck.
- Q: The first video showed the gate no faster (131 s vs 132 s): `vitest` ran `unit` then `slow`, one after the other, so the gate was the sum. → A: `check.mjs` runs `vitest --project unit` and `vitest --project slow` as two steps at once; the gate is now as long as `slow` (≈ 100 s). `pnpm test` still runs both in one process, in turn.
- Q: Spec review (cold, 17 Dec) → settled:
  - Counts: `scripts/check.test.ts` starts `node -e`, so it joined `SLOW`: 39 slow files; with the two new test files, 137 unit, 176 in all (work review, `vitest list --filesOnly` against `git ls-files`).
  - W1321 is read from the config object and `package.json` (the test imports `vitest.config.ts`); worker counts are config values, not observed concurrency.
  - W1322 is per worker: `setupFiles` run before the test file's imports, and the guard replaces the functions on the one shared `node:child_process` module (plus `syncBuiltinESMExports` for named ESM imports), so a library that spawns is refused too. `test/setup.ts` runs first and starts nothing. Promisified `exec` goes through `exec`, refused.
  - W1323: only a failed step's output is shown; `--fast` keeps typecheck and lint and narrows the tests to `unit`.
  - W1324: after 5 s with no answer `untilWatched` throws «no watcher answered in <dir>»; «settle» is «the refresh count did not move for 400 ms» (twice the burst's quiet wait). Its proof is the late-armed red above plus the gate runs (the old activity test still passed with its `watch()` delayed, by a path not traced; the status one is the one seen red).
  - `pnpm mutate` under projects: the Stryker vitest runner loads the same config; checked by a `pnpm mutate --whole` run on `burst.ts` and `paths.ts` (run: Stryker loaded both projects and finished in 11 min at load ~30; `burst.ts` 100%, so its tests ran under `unit`; whole-file `paths.ts` 69.2%, from lines this branch never touched: `--whole` is not the gate, the changed-lines run is, at 80% in `mutation-testing`).
  - `CLAUDE.md` cap: the gates paragraph is rewritten, not added to (stays ≤ 7000 bytes, W1312).
  - The video and the «seconds» target are evidence, not criteria: timings are load-bound on this shared Mac (below).
- Q: Test tmux servers? → A: seen today: seven `tmux -L atril-test-*` servers of this session's interrupted Stryker runs outlived their tests (killed by hand), one from another session has spun at ~90% CPU for a day. Out of scope here (a test-helper teardown change); noted in the report.

### Tests leave no tmux server behind (test-teardown, 17 dic 2026)

- (2026-12-17, test-teardown) A test run tracks the tmux sockets it creates (`tmuxSock()` → `ATRIL_TEST_RUN` registry); each test file kills its own in `afterAll`, and the `slow` project's teardown kills any still alive and fails the run naming them (assumed).
- (2026-12-17, test-teardown) Teardown code only ever acts on a socket name this run registered (assumed).
- (2026-12-17, test-teardown) A watcher whose change is only visible through a domain effect probes with `untilWatched(dir, calls, poke)` (assumed).

#### Decision log, answers as given (2026-12-17)
- Q: Where does the run remember which sockets it made? → A: `tmuxSock()` appends each name to a registry file in a folder a vitest `globalSetup` creates and names in `ATRIL_TEST_RUN`; the teardown reads that list and nothing else (assumed: a file, because test workers are separate processes; if wrong, a `provide`/`inject` channel does the same).
- Q: Teardown on the slow project only, or both? → A: the `slow` project only: `unit` refuses every process start, so it can never make a server, and two projects' setups would both write the same env name (assumed).
- Q: When the final check finds a live socket of this run, kill it or only fail? → A: both: kill it with `tmux -L <name> kill-server`, then fail the run naming it — a check that only shouts leaves the 90% CPU server behind (assumed).
- Q: A per-file sweep too? → A: yes: `test/setup.ts` kills, in `afterAll`, every socket that file's `tmuxSock()` made, so a late start inside one file is caught when that file ends, not only when the whole run does (assumed).
- Q: subagents' watcher probe? → A: `untilWatched` gains an optional `poke(n)` that replaces its default probe file: the subagents watcher only emits on a registered workspace's content change, so its probe writes a fourth, probe-only workspace's entries file and counts that workspace's emits (assumed).
- Q: The 67,965 stale socket files and the 26-hour server? → A: out of scope: neither was created by this run; reported, not touched.
- Q: (spec-reviewer) W1324 says the probe is a file in the folder, removed after; subagents' poke is neither. → A: W1324 amended: the probe is a file in the folder by default, or a caller's `poke` when the watcher reacts only to a domain change; the default probe is removed, a poke's file stays (a workspace no assertion reads).
- Q: (spec-reviewer) Nothing proves the run itself goes red, that workers see `ATRIL_TEST_RUN`, or that `setup.ts` registers the sweep. → A: W1329: a real inner vitest run (`test/leak-run/`) with the slow project's setup and teardown, once with a socket its test forgot (green, server dead) and once with a registered server no file knows (red, named, dead). Seen red by deleting `afterAll(killMine)` and by disabling the throw.
- Q: (spec-reviewer) «closed even when the test fails» cannot be failed by a passing test. → A: it is structural (`sub?.stop()` in `afterEach`), ceiling named in W1328; the wait half was seen red by arming the watcher 1.5 s late in `subagents.ts` for one run (old test: 2 red after 5 s; new: green), then restored: the module does not change.

### Faster slow tests (faster-slow-tests, 18 dic 2026)

- (2026-12-17, faster-slow-tests) A slow test file is split by describe block when it is the `slow` project's floor; its shared setup lives in a `test/*-harness.ts` module with a `use…()` that registers the hooks (assumed).
- (2026-12-17, faster-slow-tests) A wait that stands for a condition is a gate file or a poll, not a fixed sleep; a wait that is the behaviour under test stays (assumed).
- (2026-12-17, faster-slow-tests) The worker count of `slow` changes only on a measured, timeout-free win (assumed).

#### Decision log, answers as given (2026-12-18)
- Q: Where do the shared helpers of a split file live? → A: one harness module per split file in `test/` (`test/status-harness.ts`, `test/hook-harness.ts`): `pnpm mutate` only mutates `src/`, so a helper there would be mutated for nothing; the helpers keep their names and bodies, the per-file `beforeEach`/`afterEach` become a `use…()` each split file calls once (assumed).
- Q: `rules.test.ts`' «tests use their own tmux» scan reads `src/**` and `scripts/**` only; a harness in `test/` would hide its tmux calls. → A: the scan also reads `test/**` (assumed).
- Q: Splitting alone cannot beat 371 s / 4 workers. More workers? → A: measure 4 against 6 after the split, back to back at the same load, and keep the faster only if no test times out in three runs; otherwise 4 stays and the numbers say so (assumed).
- Q: Which waits go? → A: only waits that stand in for a condition: fixed `sleep 1` in a pane that should exit, or fire later, on the test's cue becomes a gate file the test writes; poll intervals of 100 ms in the test-side `until`/`fireIn` loops become 25 ms. Waits that are the behaviour under test (the burst's 900 ms quiet window, the one-a-second refresh) stay (assumed).
- Q: (spec-reviewer) The frozen list cannot fail the concern clause, the gate-file proof passes with the sleep, `SLOW` membership is not what W1331's proof checks, a harness in `test/` is neither test side nor main side for the tmux scan, and 6 workers contradicts W1321. → A: the frozen list is `(file, describe, title)` triples taken after the split, and its test also checks each split file is in `SLOW` (W1330 closes W1331's gap); W1332's proof is a scan that fails on a fixed `sleep 1`–`9` in the status files; `test/**` counts as test side; if 6 wins, W1321 is amended in this change with `test/no-spawn.test.ts`, else nothing moves. The 64 `Proof:` lines (workspaces, avisos) and 17 lesson `Check:` lines that cite a moved title are rewritten to its new file by a script, title unchanged.
- Q: Which hook test goes where? → A: by title: `agent-hook-subagents` («a subagent start records its transcript», «the hook keeps where the transcript is», «subagent events never change the agent state», «the subagent list stays bounded»); `agent-hook-waits` (the wait kinds, questions, permissions, branch size and idle reminder tests: seven); `agent-hook-stop` (the other eleven: keep-going on Stop); «lessons are pointed out only when the repo keeps them» reads only `agentArgv` and stays in `agent.test.ts`, in a `subagents hook` block with its own temp home (it read the hook block's). `test/split-titles.json` is the list.
- Q: (measured) Four workers or six? → A: four: six was faster in two of three rounds but red twice in four, on `fs.watch` races in flow tests; W1321 does not change. The watch test seen red is fixed with `untilWatched`, which gains an `every` (its probe period) because `watchFlow` debounces 500 ms and a probe every 100 ms restarted the debounce forever.
- Q: Split by what? → A: by concern, describe blocks whole: `status.test.ts` → `status.test.ts` («status», «status notices»), `status-answers.test.ts` («answers»), `status-free-text.test.ts` («free-text answers»), `status-lifecycle.test.ts` («automatic», «a merged work», «a finished work from an older hook», «an agent going round»); `agent.test.ts` keeps «agentArgv», «model», «trust prompt», «automatic mode»; «subagents hook» moves out, cut by concern into `agent-hook-subagents.test.ts` (subagent records and the list), `agent-hook-stop.test.ts` (keep-going on Stop) and `agent-hook-waits.test.ts` (wait kinds, questions, permissions, idle reminder, branch size, lessons) (assumed).

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

- W151: Atril pins the reviewers' models when bundling, never in the copy.
- W1404 and W1405 are amended: the five-file byte check grows to the whole payload, compared with the recorded commit rather than the checkout's working tree (assumed, 21 Dec: the queued ask was that the old check went red each time Libretto landed). W1405 swaps only the prefix, so upstream's two distinct example keys stay distinct (assumed, after the cold read).
- Everything in the Decision log marked (assumed), with what changes if wrong.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep the two files as frozen copies, checked by a test | That is today: review-work sat at 1.3 while upstream moved to 1.4, and the check could not see it |
| `.patch` files applied with `git apply` | Context-based: breaks on any nearby upstream edit; its context lines would also put upstream's real project key in the public repo |
| Compare the bundle with the checkout's working tree (W1404 today) | Red on every branch each time Libretto lands, which is the queued complaint |
| Resync inside `pnpm dist` | Out of scope (assumed); the recorded-commit check makes it safe to add later |

#### Decision log, answers as given (2026-12-21)
- Q: pick Libretto's changes up automatically, or keep one resync command? → A: one command run by hand (`node scripts/bundle-libretto.mjs <ref>`); the bundle is checked against the commit it records, so Libretto moving never turns a branch red. If wrong: a resync inside `pnpm dist` (assumed)
- Q: how does the tracker patch avoid naming upstream's real project key? → A: it reads the key from the file itself (the first `ABC-123` shape) and swaps it; the key never appears in Atril (assumed)
- Q: where does Atril's findings section go in upstream's review-work? → A: right before its one `## Output` heading; no such heading fails the bundle (assumed)
- Q: label for an accepted finding? → A: «aceptado», class `ff-accepted` (assumed)
- Q: the exec bit in the packaged app? → A: proved in the repo (git mode 100755) only; the `.dmg` joins «Untested with real data», as `pnpm dist` is not run here (assumed)
- Q: the guard's new refusal, in the activity feed? → A: «Bloqueado: la MR no lleva sus evidencias» (assumed)
- Q: how are the own patches made? → A: two pure functions in `scripts/libretto-own.mjs` applied to the staged upstream copy, like `pinModels`; rejected: frozen copies (drift silently, as review-work 1.3 did) and `.patch` files for `git apply` (break on any nearby upstream edit, and their context lines would carry upstream's real key into the repo) (assumed)
- Q: the stop before code → A: carried by /libretto-attacca; the review-spec findings acted on are listed in the request (assumed)

### Atril's worktrees locked (lock-atril-worktrees, 22 dic 2026) (lock-atril-worktrees, 21 dic 2026)

- 2026-12-22 · Atril locks every worktree it creates, reason `atril`, and only Atril's own close, forget and undo unlock it. Another tool's cleanup cannot remove a running work. (assumed — if wrong: drop `--lock` from the add and the start-up pass; nothing else depends on it)
- 2026-12-22 · Works recorded before the lock are locked at start, once per launch, never by asking the person to close and reopen them. (assumed — if wrong: remove `lockWorks` from start-up; old works stay unprotected)

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a separate `git worktree lock` after the add | a window where the folder exists unlocked, and one more failure path to undo |
| teaching Libretto's cleanup to skip Atril's folders | Atril would depend on a convention in another project; git's lock is the native mechanism the cleanup already honours |
| locking old works when they are next listed | a side effect inside a read, run on every refresh |

#### Decision log, answers as given (2026-12-21)
- Q: lock at `git worktree add` (`--lock`), or with a second `git worktree lock` after it? → A: `--lock --reason atril` on the add itself: no window where the folder exists unlocked (assumed)
- Q: lock works opened before this change? → A: yes, once at start, for every recorded worktree or review work whose folder exists; old data is fixed, never left to «close and reopen» (assumed; Pau's «fix, don't sidestep»)
- Q: a close git refuses after the unlock — leave it unlocked? → A: lock it again, so a failed close never leaves the folder unprotected (assumed)
- Q: show the lock anywhere in the UI? → A: no; it is git's business, and `git worktree list` already says «locked» (assumed)
- Q: does «review» mean `mode: 'review'` records? → A: no; those run in the repo's root with no add (W90), so only `worktree` records are locked; an MR opened as its own worktree is one of those (assumed, cold review finding 1)
- Q: forgetting a work whose folder still exists — unlock it? → A: yes, always: a forgotten folder is the person's again, as before this change, never locked forever with no record (assumed, cold review finding 4)
- Q: the start-up lock pass and the start-up merged sweep — order? → A: the pass first, then the first sweep, chained in `createClosing` (assumed, cold review)
- Q: the stop before code → A: carried into phase 6 by /libretto-attacca; the fresh reader's findings acted on are listed under its review below (assumed)

### Rows readable at a glance (scan-rows, 22 dic 2026)

- (2026-12-22, scan-rows) «Close work…» shows only on the selected row and on stopped or merged ones; the button is in every row's markup, hidden by CSS on the rest, so the keyboard reaches it by selecting the row first (assumed).
- (2026-12-22, scan-rows) The waiting time is the hook's `at`, which the idle reminder keeps (W195), so it counts from the question and not from the reminder.
- (2026-12-22, scan-rows) The clash line shows only the file's name and the branch without its prefix; two files called `index.ts` read the same, and the title tells them apart. If that confuses, add the parent folder.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A dense mode with a switch | Two layouts and a setting to maintain; the default would still fail |
| «Close work…» on hover | It covers «Reply ›» or shifts the rows under the pointer |
| Raising the selected border's specificity | It would drop the amber left border W802 asks for |

#### Decision log, answers as given (2026-12-22)
- Q: which improvement first? → A: the sidebar rows: they are the goal (3 works at once) and every work passes through them (assumed; if wrong, the next change is another one, nothing is lost)
- Q: where does the waiting time go? → A: on the step's line, at the right, only while the work needs you; inside the «Asks you something · Reply ›» line it would push «Reply ›» out (assumed)
- Q: when does «Close work…» show? → A: on the selected row, and always on a stopped or merged one, where closing is the usual next action. On hover it would cover «Reply ›» or move the rows under the pointer (assumed; if wrong, one CSS rule)
- Q: what does the clash line drop to fit? → A: the folder of the file and the prefix of the branch: «Clashes in date.ts +2 · holiday-calendar»; the whole names stay in the title (assumed; the first try kept the branch whole and the real window still cut it)
- Q: approach? → A: change the row in place, with the hooks «All agents» already uses (assumed). Rejected: a second, dense list mode with a switch: two layouts to keep, and a setting nobody asked for

### Up next on every screen, calmer controls (calmer-window, 22 dic 2026)

- (2026-12-22, calmer-window) «Up next» belongs to the window and not to Work: what waits for the person matters most when they are elsewhere (assumed).
- (2026-12-22, calmer-window) A zero in QA's summary has no colour (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A badge on the rail | Says that, not who; one more click |
| The strip as its own row on every screen | Costs 52 px on eight screens; the bar above is empty |

#### Decision log, answers as given (2026-12-22)
- Q: where does «Up next» live? → A: in the window's top bar, on every screen; its own strip in Work goes (assumed; if wrong, move one element back)
- Q: does ⌘↩ open the first one on every screen too? → A: no: on MR and Libretto ⌘↩ sends what the person writes. N2 stays, and the hint shows only where the key works (assumed)
- Q: which buttons? → A: the shared `.refresh` rule and nothing else: Tasks, MR, Libretto and Notices use it, and the `.btn` of QA, Settings and Skills already reads as a button (assumed)
- Q: approach? → A: `TopBar` takes the strip or the focus bar as children (assumed). Rejected: a badge on the rail's Work icon: it says that someone waits, not who, and it is one more click

### Split a task (split-po-task, 22 dic 2026)

- (2026-12-22, split-po-task) The rule lives in `src/preload/`, the one folder both sides may import.

### Answers in a short window (short-window-card, 23 dic 2026)

- (2026-12-23, short-window-card) While a card waits in a short window, the terminal gives way to the answer, not the other way round: its agent is stopped. Amends W337's 180 px floor for that case only.

#### Decision log, answers as given (2026-12-23)
- Q: who gives way in a short window? → A: the terminal, only while a card shows: its agent is stopped and it is read-only (assumed). Rejected: a higher ceiling for the card, which changes nothing, because what squeezes it is the terminal's floor
- Q: what else can go? → A: the line of shortcuts under the composer, only then (assumed); they stay in ⌘K and the menu
- Q: and the «Libretto» tab at the top edge? → A: it stays: W522 put it there so nothing sits over the drawer

### Tidy cards and repo rows (tidy-all-and-repos, 23 dic 2026)

- (2026-12-23, tidy-all-and-repos) A «Todos» card is as tall as its content; packing them in columns was rejected because it breaks the sidebar's order (W224).

#### Decision log, answers as given (2026-12-23)
- Q: how tall is a card? → A: as tall as what it holds; cards of one line share their top edge (assumed). Rejected: packing cards in columns, which breaks W224's order when read by lines
- Q: a branch that does not fit? → A: one line cut with «…», the whole name as its tooltip (assumed)
- Q: «Quitar el repo»? → A: last in the row and drawn as a quiet link; its words and what it does stay (assumed)

### First steps in minutes (quick-first-run, 23 dic 2026)

- (2026-12-23, quick-first-run) Claude Code's sign-in is asked to `claude auth status`, not to the keychain, and an answer Atril does not understand is «unknown», never «signed out».
- (2026-12-23, quick-first-run) A tool installed with Homebrew installs Homebrew first where it is missing; tmux is not bundled.

#### Decision log, answers as given (2026-12-23)
- Q: how does Atril know Claude Code is signed in? → A: `claude auth status --json`, exit 1 and `"loggedIn": false` when signed out; it spends no quota (assumed). Rejected: reading the keychain, which a person signed in with an API key does not use
- Q: a `claude` too old to know that command? → A: unknown, never «signed out»: the step says it cannot check and does not block (assumed)
- Q: is being signed out a missing tool? → A: no: it is its own step; the chip and W963's five rows stay (assumed)
- Q: no Homebrew? → A: the same command first runs Homebrew's official installer, which also brings Apple's command line tools (assumed). Rejected: bundling tmux
- Q: which button stands out? → A: the next required step's, not always «Nuevo trabajo», which cannot work before the others (assumed; seen in the photos)
- Q: `CLAUDE.md`? → A: its Autonomy line says that pushing to pausf/atril is already answered, so `record-work` does not ask it again; no criterion, it is a working rule (accepted by the person on 2026-12-23 with the prompt audit)
- Q: one button for all? → A: yes, in one Terminal; the chip's list keeps one button per tool (assumed)

### Finished work to review (to-review, 24 dic 2026)

- A landed change is read from the commit that deleted its folder: `git show <commit>^:<path>`. Nothing is copied to `~/.atril`.
- A box with no `Evidence:` line says «sin prueba» even when it is closed: a ticked box is a claim.
- `reviewed` keeps one commit per work, not a list: only the last accepted one matters.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep a copy of the document in `~/.atril` before landing | A second truth that goes stale; git already has the text. |
| A row per criterion | EARS sentences read badly at a glance and one proof repeats under each. |
| A screen of its own in the rail | One more place to go; the person is already on the work when it finishes. |

#### Decision log, answers as given (2026-12-24)
- Q: a new screen, or a card? → A: a card on the work, above its terminal, as «Mientras no estabas» (assumed; if wrong, the card becomes a screen with the same data)
- Q: what is a row? → A: a box: it is written in plain words and carries its proof; the criteria it closes are inside, one press away (assumed)
- Q: which states show it? → A: a finished agent, open; an agent waiting, folded to one line, since the usual question then is «push?» (assumed)
- Q: what does accepting mean? → A: the person saw this commit: the card goes until the branch has a new one. Nothing is pushed or merged (assumed)
- Q: and sending it back? → A: words to the agent through the composer's path; the box starts with the parts that have no proof (assumed)
- Q: the sidebar's label and «Qué me toca»? → A: the next change (assumed): this one is what the person looks at, that one how they find out
- Q: the reviewer's findings and the assumed decisions, already in the panel while the folder exists? → A: the card shows them only once the change has landed, when the panel no longer can (assumed): each thing shows once
- Q: (spec-reviewer) the card could leave the terminal nothing in a low window? → A: the terminal keeps 216 px, the card shrinks to 64 px, the away card to 15vh and away below 760 px, where both pushed the composer out by 60 px (W1449) (assumed)
- Q: (spec-reviewer) what does «no change folder left» mean, and do merged-in changes count? → A: the panel's own rule, queued ideas never count; only the branch's own line (assumed)
- Q: (spec-reviewer) does «Enviado al agente» outlive the state change? → A: no: the work reading «trabajando» is the confirmation from then on (assumed)
- Q: (spec-reviewer) which spec owns the reader? → A: flow-status, in `spec-flow-status.md` (assumed)

- Q: (drive) a work asking a permission halfway through the build showed «Por revisar» and squeezed the answer? → A: while waiting, only with every part closed, and not in a low window (assumed)

### Sidebar by project (project-sidebar, 24 dic 2026)

- A project is a repo of `repos.json`; the window groups, main stores nothing new (2026-12-24, assumed).
- One function gives the order of the works to the sidebar, ⌘1–9 and «Todos» (2026-12-24, assumed).
- A row is a name and one fact (Pau, 2026-12-24: «demasiada información», and then «un poco corta»).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One line per row | the sketch looked too short to Pau: step and progress were missed |
| All of today's lines | Pau found it too much; six facts per row and none stands out |
| A `projects.json` of its own | the same list as `repos.json`, to keep in step for nothing |
| Asking Claude for each task's title | spends quota; the person's own first line is enough |
| The branch as the name | it is git's word, not the person's |

#### Decision log, answers as given (2026-12-24)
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

### The conversation in a chat (agent-chat, 24 dic 2026)

- Transcript over the Agent SDK (above). Ceiling: whole messages, and a format that may change; an unreadable one falls back to the terminal, which does not depend on it.
- The terminal stays read-only (W196) and every answer goes through Atril's own cards and composer (W204).
- Thinking is not shown: its text is empty in the file.
- A turn that is not the person's (hook feedback, task notices, commands' output, compaction summaries) is never shown as theirs.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Agent SDK | rewrites tmux, hooks, states and reopening; can come later behind the same `chat.*` calls |
| Reading the tmux pane | wrapped, coloured and cut text; no structure |
| Reading the whole file | 209 MB on opening |
| A markdown library and a sanitiser | two dependencies and an HTML path to guard, for what 150 lines draw |

#### Decision log, answers as given (2026-12-24)
- Q: One change or several? → A: three, each its own PR: this one is the conversation in text; `chat-media` brings images, video, the page and attachments; `qa-list` the QA card and list (assumed). If wrong: one PR nobody can review.
- Q: Where does the text come from? → A: the transcript Claude Code writes, named by its hook (W92), read by main (assumed). If wrong: the Agent SDK, which replaces tmux and every state.
- Q: What does the centre open on? → A: the chat; the terminal is one press away and the choice is remembered for every work (assumed).
- Q: How much is read? → A: the end of the file, more on asking. Measured on three real conversations: 42, 110 and 209 MB, the longest line 2.1 MB, and about 9 lines in 10 are not conversation (assumed).
- Q: A markdown library? → A: no: a small reader for what agents write, drawn as React elements, so no text ever becomes HTML (assumed). If wrong: a library plus a sanitiser.

### The new look (new-look, 24 dic 2026)

- The projects beside another screen are the same mounted sidebar, not a second one: its folds, filter and scroll survive a change of screen.
- What is worth saying about a work (stuck, clashes, files carried) has its own row under the header, drawn only when there is something.
- Buttons and fields have an 8 px corner; the pill is kept for counts, states and switches.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A second sidebar for the other screens | Two folds, filters and scrolls to keep equal |
| No title bar at all | The window buttons would sit on the rail and «Up next» would lose its place on every screen |

#### Decision log, answers as given (2026-12-24)
- Q: the sketch has no title bar; keep one? → A: a slim one of 38 px, because the Mac's window buttons and «Up next» need a place (assumed)
- Q: where do the six steps go? → A: on top of the Libretto panel, with only the current one named (assumed; back to the centre if they are missed)
- Q: the line of shortcuts under the message box? → A: gone; every key is still in the «Trabajo» menu and in the tooltips (assumed)
- Q: the projects on the other screens? → A: beside them from 1240 px; below, the screen takes all the width (assumed)

### A livelier conversation (chat-alive, 25 dic 2026)

- The transcript brings whole messages, so word by word is how they are drawn, never how they are written.
- Only news moves: a page (W1463, W1465) is drawn still, whatever its age.
- «Reduce motion» is the setting; Atril adds none.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a timer that adds words to the state | one render of the whole message per word; long answers stutter |
| a mask sweeping over the block | cheap, but it reads as a curtain, not as somebody speaking |
| an animation library | a dependency for five keyframes |

#### Decision log, answers as given (2026-12-25)
- Q: which of the effects drawn in the sketch? → A: the ring of light, the text word by word, the steps coming in one by one, and the check at the end; the lines of a change and the tests turning green need data the conversation does not carry, and come with `see-code` and `qa-list` (assumed; if wrong, those two grow sooner)
- Q: how long may an effect hold the text back? → A: 2 seconds for a whole message, however long (assumed)
- Q: a switch in Settings? → A: no, the Mac's «reduce motion» is that switch (assumed)

### The code of a work (see-code, 25 dic 2026)

- One reading gives both views: the diff with its whole context; «Changes» is that with the unchanged stretches folded.
- A path from the window or the conversation is untrusted: main opens it only if git lists it in that work's folder.
- `src/renderer/code/**` is this capability's, not flow-status's: it is the work's code, not a step's.
- The file followed is the changed one written last; choosing another stops the following until the tab is opened again.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a screen of its own in the rail | it takes the person away from the conversation the code belongs to |
| two git calls, a diff and the file | they can disagree while the agent writes |
| an editor component | a dependency of megabytes to show text nobody edits |

#### Decision log, answers as given (2026-12-25)
- Q: where? → A: a «Code» tab in the right panel, which widens and leaves the chat beside it, as in the sketch he saw (assumed)
- Q: does it replace the enlarged code of a part (F39)? → A: no: that one shows one part's own range, this one the whole work (assumed; if wrong, «Enlarge» opens this tab and F39–F40 go)
- Q: which files can be opened? → A: those git tracks or would track in the work's folder; one git ignores, like a `.env`, is never read (assumed)
- Q: which editor? → A: the Mac's default for text, `open -t`, which never runs what it opens (assumed)

### Pictures and videos in the chat (chat-media, 25 dic 2026)

- A picture of the transcript is asked for by its place in the file; main reads that one line again, so nothing is kept in memory.
- What a file is, its first bytes say, not its name.
- A file named in a message is read only when its real path is inside the work's real folder.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| sending the picture with the message | sixty messages of captures are tens of megabytes on each change of work |
| a protocol of its own for the files | one more door to guard; at 25 MB `data:` is enough |
| any path the agent names | a message could show a private picture from anywhere on the Mac |

#### Decision log, answers as given (2026-12-25)
- Q: which images? → A: those pasted by the person, those a tool gave the agent (a browser's captures, an image it read), and the image and video files its messages name inside the work's folder (assumed)
- Q: where? → A: under the message or the stretch of tools they belong to, as small captures that open large, as in the sketch he saw (assumed)
- Q: a live browser inside the chat? → A: not here: `point-and-ask` brings the page of the work; here its captures (assumed; if wrong, that change goes first)
- Q: a file outside the work's folder? → A: never read, whatever the message says (assumed)

### Tests that wait for signals (steady-tests, 25 dic 2026)

- What only hangs on promises needs one turn of the event loop, not milliseconds: `turn()`.
- A debounce is proved with the clock held still: the events are real, and the time moves only when the test says.
- `still(ms, why)` is the one fixed wait left. Ceiling: an event later than `ms` is missed; what replaces it is a watcher that says it is up to date.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Retrying a red test | It hides a real race, like the one found in `project-sidebar` |
| Only longer waits | Slower, and an absence would still be checked by luck |
| An ESLint rule of our own | The repo already reads its files in `rules.test.ts`; a plugin for two lines is more to keep |

#### Decision log, answers as given (2026-12-25)
- Q: one change over every branch in flight, or from main? → A: from main; each branch above meets the rule when main reaches it, and fixes its own waits then (assumed)
- Q: an absence with a real folder watcher has no signal: macOS never says «no more events». Forbid it or name it? → A: name it: `still(ms, why)`, and a list in the rule's test of the files that may use it (assumed)
- Q: put a longer limit on every wait? → A: on `until`, 15 s: a limit is only reached when something is broken, so a long one costs nothing when green. Testing Library's 5 s and `untilWatched`'s (W1324, W1328) stay (assumed)
- Q: (spec-reviewer) An absence that hangs neither on a promise nor on a folder watcher has no form? → A: it has a signal: a follower that reads every so often has done a whole round when its clock waits again, and a stopped one leaves no clock; a saved answer is quiet once asking costs no process. `still` is for `flow/watch.test.ts`, `subagents.test.ts` and `untilWatched` alone (assumed)
- Q: (spec-reviewer) F8 and F11 promise one second and a held clock measures none? → A: it measures the watcher's own second better: once the event is in, 1000 ms of its clock must leave nothing waiting. The delay of macOS itself is not ours to promise; their words do not change (assumed)
- Q: (spec-reviewer) How does a held clock know that every event came? → A: it need not: a late one only starts a wait that never ends, as nobody moves the clock again (assumed)
- Q: (spec-reviewer) Does the rule catch a resolver wrapped in a function, or `timers/promises`? → A: the second, yes; the first is a double that answers late, whose test moves the clock (assumed)
- Q: (spec-reviewer) The rules cannot be seen failing? → A: a planted case is read by both (assumed)
- Q: (spec-reviewer) What if `read` throws? → A: it goes up at once: a wait never hides an error (assumed)

### Every QA run in one list (qa-list, 25 dic 2026)

- One component draws a run in both places.
- «Sin probar» is never a pass: it is counted apart and says why.
- A report does not say where it was tested, and the chosen target may have changed since: the run does not say it either.
- A run is a report with at least one entry; its time is the report's.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a new screen beside QA | two doors to the same thing |
| the card always at the end | after ten more messages it would read as today's result |
| asking for every capture of every work at once | up to 24 MB per work every 3 s |

#### Decision log, answers as given (2026-12-25)
- Q: a screen of its own for the list, or the QA one? → A: the QA screen opens on the list; each work's own view stays one press away (assumed)
- Q: where in the conversation? → A: after the last message said before the tests ended, so it reads in the order it happened (assumed)
- Q: test all the failing works again with one button? → A: no: each run is an agent and spends quota, so it is per work (assumed; the sketch had it)
- Q: works never tested? → A: named together under the rest, never counted (assumed)

### What the tokens went on (see-spend, 25 dic 2026)

- W93: one message counts once by id, priced message by message. This change adds its day, from the line's `timestamp`.
- Money is an equivalent at API prices, never a bill, and always said so.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Reading all of `~/.claude/projects` | It would count private work outside Atril, and thousands of files. |
| A ledger file written every minute | A second truth beside the transcripts; the history line already exists at the only moment they are lost. |
| Pushing the spending from main | A minute's delay is fine; a poll is one line. |

#### Decision log, answers as given (2026-12-25)
- Q: «today or this week»: the calendar week, the plan's week, or the last 7 days? → A: the last 7 local calendar days, today included, labelled «7 días»: it never empties on a Monday (assumed). If wrong: another first day in one line.
- Q: Which conversations count? → A: only the works Atril opened, said in the card; Claude used outside Atril is not read, though it does count in the plan's percentage (assumed). If wrong: a sweep of `~/.claude/projects`.
- Q: A work closed today? → A: its days are written to its history line, so today's figure stays (assumed). A review and a forgotten work leave no history line (W95) and their tokens go with them; the ceiling, named: a line of their own if it is ever missed (assumed).
- Q: Used or left? → A: left, as in the sketch: it is the question a person asks of it (assumed).
- Q: The table has no Claude Opus 5.6 nor Sonnet 5.6, the models in use? → A: added at their published price, with the table's date: Opus 5.6 at 4 / 20 $ per million and cache read 0.20, Sonnet 5.6 at 2 / 10 and 0.10 (assumed).
- Q: (spec-reviewer) The tutorial speaks of the bars → A: W1153 is amended with the new text.
- Q: (spec-reviewer) Two boxes by layer? → A: one box; main's days alone show nothing to anybody.
- Q: (spec-reviewer) `index.ts` has one line left → A: the two `atril:cost:*` handlers move to `serveSpend` with the new one.

### Who works for the agent (see-subagents, 25 dic 2026)

- The entries, their order and their end come from the hooks (W62–W64), as F27 and W66 read them.
- F41's peek and `subagents.log` stay as they are.
- `Chat` places the test run by time (W1513); the card follows the same rule.
- One reader of a subagent (this change): the tab. A second view would drift from it.
- ponytail: every reading reads the whole transcript of each subagent listed (at most 20) while the card or the tab is on
  screen and any runs, every 2 s; reading only what was added is the way out once one weighs several MB. The same ceiling is
  already named in `subagents.log`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep the modal and enrich it | It covers the conversation the person is following |
| Take the answer from SubagentStop's `last_assistant_message` | The hook promises never to keep the prompt or the last message; the transcript already has it |
| Push the team from main as it changes | A watcher per transcript for something seen a few seconds; polling while looked at is enough |

#### Decision log, answers as given (2026-12-25)
- Q: where does the card go? → A: in the conversation, after the last message said before the first of them started (assumed: the end of the conversation would push it away from what it belongs to)
- Q: which subagents? → A: the ones Atril already lists: those running and those finished since the person last wrote (W64). Older turns keep the line of steps they have (assumed)
- Q: what opens on press? → A: a tab of the right panel, «Subagentes», as in the sketch; the modal of F28 goes away and the branches of the Libretto tab open the same tab (assumed: one place to read a subagent, not two)
- Q: a percentage? → A: none, nobody knows how much is left; a moving line says it is alive (assumed)
- Q: stopping one, or all? → A: not here. Claude Code only does it from its own keyboard screen, and pressing those keys blind can hit something else; «Pausar» already stops the turn (assumed: a button comes the day it is tried on a real Claude Code)

### Model and effort in the bar (effort-bar, 25 dic 2026)

- **A work's model and effort are flags of its own process**, never typed in it: typed, they are saved for every session of
  the person's Claude Code. The price is a new
  process in the same pane with `--resume`, only while the agent waits at its prompt. The session is never killed: the QA pane lives in it.
- **«Permanent» is a mark in `$ATRIL_HOME/permanent/<session>`**, which the hook reads and main removes. Without Atril open
  the limit is not watched. Ceiling: the hook also stops at 100 goes in a row, and at 6 without a tool call, before Claude Code's own 8.
- **«Permanent» never answers for the person**: a question, a permission, a merge or a push go as the work's mode says.

#### Decision log, answers as given (2026-12-25)
- Q: which design? → A: "Quédate con la primera, con la del crescendo."
- Q: what is «Permanent»? → A: "El permanent es que tú sigas hacia adelante, ¿vale? Y no pares, o sea, hasta que termines todo."
- Q: type `/effort` and `/model` in the live session, or start it again in its own conversation? → A: start it again with
  `--resume`: typed, both become the person's default in every other session of their Claude Code (assumed; if wrong, the
  change is felt sooner and the person's default moves)
- Q: «This message», as the sketch had? → A: not built: it would start the agent twice for one message (assumed; if wrong, a third choice)
- Q: (cold review) «max» was left out of the selector by model-pick, as an assumption → A: it comes in: the design chosen has «Máximo»
- Q: (cold review) Automático and «Permanent» → A: independent: the mode decides who answers, the level how far it goes (assumed)
- Q: what if the agent is working? → A: it waits for the end of the turn; nothing is interrupted (assumed)
- Q: which share of the week stops «Permanent»? → A: 20 %, and 10, 40 or 100 can be chosen (assumed)

### Go back to a message (undo-to-here, 25 dic 2026)

- Checkpoints are trees, not commits, under `refs/worktree/atril/`, at most 100 of messages and 100 of moves per work; closing the work deletes them with its folder. Git may keep their contents in the repo's store until its next clean-up, new files not ignored included. (assumed)
- Going back moves files and nothing else: never commits, never the branch, never what git ignores. (assumed)
- A checkpoint belongs to the person's message closest in time, at most 10 s away: the transcript has no id in common with the hook's payload that is documented. Ceiling: a message whose checkpoint failed, sent within 10 s of another, can be given the other's. (assumed)
- What a move leaves to undo is git's, not the window's: it outlives a change of screen and a restart, and holds the work's folder until the person undoes it or settles. (assumed)
- Going back compares files, not history: after a pull or a change of branch it brings the old files over the new commits, as changes not committed, and the preview says which. (assumed)
- Ceilings: what was staged and then edited over is not kept, only the file; a file marked `assume-unchanged` or `skip-worktree` counts as git has it; a repository inside the folder is not entered; a submodule stays where it is and is not listed; a merged work reads `done` whatever its agent does, so its buttons can wait until the chat is opened again; a message no person sent would retire «Undo» if Claude Code fired the hook for it; the repo's filters (LFS, line endings) run as in any `git add`. (assumed)

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `git stash create` | leaves out new files; `stash push -u` changes the folder |
| Main taking the checkpoint when it sees `working` | the agent is already writing |
| `git checkout <tree> -- .` | does not remove new files, writes the real index, overwrites what changed meanwhile |
| `git reset --hard` to a commit | rewrites the branch: what was pushed no longer matches |
| Typing a message to the agent after going back | spends tokens on its own |

#### Decision log, answers as given (2026-12-25)

- Q: when is the state of the files kept? → A: in the `UserPromptSubmit` hook, which Claude Code waits for before the agent starts; main would learn of the message with the agent already writing (assumed)
- Q: where? → A: as a git tree under `refs/worktree/atril/<ms>`: git keeps those references apart for each worktree, never lists them as branches and drops them with the worktree (tried on git 2.49) (assumed)
- Q: does going back undo commits? → A: no: only files. The branch and its commits stay, so what was pushed is never rewritten, and the difference shows as changes not committed (assumed; if wrong, a second button for the commits)
- Q: how does the agent learn that its files changed under it? → A: the same hook adds one sentence of context to the person's next message; nothing is typed or sent by itself, no tokens spent until then (assumed)
- Q: works in the person's own folder, and reviews? → A: no checkpoints there: what is not the agent's would be moved too (assumed)
- Q: which approach (the fork)? → A: git trees made with a throwaway index. Lost: `git stash create`, which leaves out new files; a copy of the folder, slow and big; Claude Code's own rewind, which only knows the files its editing tools wrote and has no command to ask for from outside (assumed)
- Q: (cold review) fifteen points → A: settled in the criteria: undoing lives in git and holds the folder; the preview's tree is checked on going; what was removed goes first; the index keeps its time; a cut move says so. Not taken: keeping the staged version apart (assumed)

### Open a project from anywhere (open-anywhere, 25 dic 2026)

- **A pasted URL is cut to its repo** (2026-12-24): after two names on github.com, and before `/-/` on any other host, as every GitLab writes its pages; any other path is whole.
- **The same repo is not cloned twice** (2026-12-24): a registered repo whose `origin` is the same host and path is opened instead, whatever its protocol.
- **A forge's list is its 100 latest** (2026-12-24, assumed): one request. Ceiling: with more, the URL; a search per keystroke if it is missed.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `gh repo clone` / `glab repo clone` | another tool and another sign-in |
| Cloning with the API token in the address | the token stays in `.git/config` |
| A clone's state kept in main and pushed | the promise already says it; the window only reloads in development |

#### Decision log, answers as given (2026-12-25)

- Q: one change or two? → A: two: opening is useful by itself; talking without a task needs another kind of work (assumed)
- Q: what does the folder tab offer? → A: the git folders beside the projects there already are, the last used first; there is no list of recent ones to read (assumed)
- Q: where does a clone go? → A: beside most of the projects, or `~/Projects` when there is none, said before it starts and changeable (assumed)
- Q: SSH or HTTPS? → A: both, one after the other: from a forge's list SSH first; a pasted URL, as it was pasted first. The person's own git is what signs in; Atril's token never reaches a command (assumed)
- Q: and while it clones? → A: the dialog closes; a chip in the top bar, which is on every screen, says so, and says if it failed (assumed)
- Q: a refused address, where does it show? → A: in the dialog, which stays open: nothing has started (assumed)
- Q: a clone cut halfway? → A: git clones into a hidden folder of Atril's beside the destination, moved to its name only when it is whole (assumed)
- Q: cloned but not added? → A: the folder stays, it is the person's repo now, and trying again adds it (assumed)
- Q: opened from a task with no project? → A: the task goes to it when the clone ends; if it fails, trying again keeps that (assumed)
- Q: several clones at once? → A: one chip each; a failure stays until it is tried again or closed (assumed)
- Q: which approach (the fork)? → A: `git clone` with the person's own git. Lost: `gh`/`glab`, one more tool to install and sign in; downloading with the API's token, which would leave a credential in the repo's remote (assumed)

### The question on the message box (question-box, 25 dic 2026)

- The question's own place is the message box (Pau, 2026-12-25).
- The comparator shows what the agent sent in `preview`, and only then.
- Free text is not typed into a prompt that has previews until a real one has been seen to take it.
- Rejected: cards side by side, answers as the person's messages, and all the questions in one form (Pau chose the other two).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Moving the options into `Composer` itself | «Todos» shows the same card with no box; two cards to keep alike |
| Rendering the preview as Markdown | a drawing in plain characters loses its shape |
| A list, and one drawing at its side | built first; the person found it very ugly: one option in sight at a time and two presses to answer |
| The comparator always, with the description alone | hides two of three descriptions that fit on screen |

#### Decision log, answers as given (2026-12-25)

- Q: which of the five? → A: «me gusta el comparador y En tu caja de escribir»
- Q: when does the comparator show? → A: when an option brings a `preview`, a field Claude Code already has («mockups, code snippets, or visual comparisons»); Atril invents nothing to fill it. Without one every description is on screen at once, which compares better than one at a time (assumed; if wrong, it shows always, with the description alone)
- Q: does pressing an option send it? → A: without previews yes, as today; in the comparator it shows it, and «Elegir esta» sends. The number keys send in both, as today (assumed)
- Q: «Otra…»? → A: gone where the message box is right below; it stays in «Todos», which has no box (assumed)
- Q: on seeing it: «Uhhh el diseño del comparador de preguntas es feísimo» → A: every option in sight as a card with its drawing, and one press chooses. It replaces the list with one drawing at its side and «Elegir esta» (assumed)
- Q: on seeing that: «lo de comprador está como escrito en ASCII es super raro que tenga siempre diseño el comparador» → A: a drawing is drawn, not written; and only drawings are compared: code or words go in the plain list, and a question that brings nothing shows nothing (assumed)
- Q: free text on a question with previews? → A: refused. Claude Code draws that prompt in another way and nobody has seen whether its number for free text exists there: typed blind, a digit in the text could choose an option (assumed; if a real one takes it, the refusal goes)
- Q: what is written while it asks for a permission, or a question of several answers? → A: it takes the prompt's place: Escape first, then the text. Until now its Enter could say yes (assumed; from the work reviewer)

### The left bar, hidden (fold-sidebar, 25 dic 2026)

- The projects are always beside other screens in a wide window (W1483). This change makes that the default, not a rule.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Hide it with CSS, still mounted | Its rows would keep their timers and need `inert`; focus mode already unmounts it |
| A thin strip that opens on hover | Opens by accident, and the rail is already a strip |

#### Decision log, answers as given (2026-12-25)
- Q: which are «TAB izquierda y derecha»? → A: the two side bars, not the tabs of the panel (assumed; if wrong, W1573 stays useful and the tabs are another change)
- Q: where is its button? → A: in the window's top bar, before «Atril», where it never moves (assumed)
- Q: does it stay hidden? → A: yes, across screens and restarts, like the panel (assumed)
- Q: with the left bar hidden the question goes from side to side and the conversation does not → A: one column for all, and it widens with each bar hidden, up to a line one can still read (assumed), from the person's «si se esconde la barra izquierda las preguntas salen full wih pero el chat no»

### Ten themes (themes, 25 dic 2026)

- A theme is a palette with one side. It is the `data-palette` that exists already, not a second mechanism beside it.
- A card wears its theme by carrying `data-palette` and `data-theme` itself, so a preview can never differ from the theme.
- `--main` and `--on-main` are the main button's colours. In Original and Graphite they are `--text` and `--on-text`, as before.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A day theme and a night theme | twice the choices, and he asked for these ten |
| Values worked out in the window with `color-mix` | contrast could not be proved by reading the file |
| A drawn thumbnail per theme | it would age apart from the theme |

#### Decision log, answers as given (2026-12-25)

- Q: replace the two palettes, or join them? → A: join them: «Original» and «Grafito» stay (assumed)
- Q: does each theme have a light and a dark side? → A: no, each sheet is one ground; its theme is always light or always dark (assumed)
- Q: names → A: names of Atril's own; no game's name, logo or picture in the repository, which is public (assumed)
- Q: do the state colours change? → A: yes, and the four stay apart from each other in every theme, as on the page he liked

- Q: the sheets are not in the repository; where do the values live? → A: in this table, and then in the stylesheet (from the spec reviewer)

| Theme | Spanish | Side | Four colours of its sheet | Main button |
|---|---|---|---|---|
| Vaudeville | Vodevil | light | #C82834 #2E5B9A #F4DFB0 #1D1B1A | red |
| Nocturne | Nocturno | dark | #E4EAF0 #5B7F9E #1F344D #DF7E2E | blue |
| Meadow | Pradera | light | #7DA65D #3778B5 #C69D48 #DDE8D0 | blue |
| Voxel | Vóxel | dark | #5D9B3A #8B5A2B #7444C4 #E57A28 | green |
| Harvest | Cosecha | light | #E8AD32 #4D8E34 #9E3E22 #2A4E85 | green |
| Sumi | Sumi | light | #2E9BE6 #C43628 #E5DCC7 #1C1915 | vermilion |
| Lagoon | Laguna | dark | #CBF5EE #2FA9B3 #1B5D55 #F0B85A | teal |
| Dune | Duna | light | #D8A267 #BF6736 #9E2B25 #F3E4CE | crimson |
| Fog | Niebla | dark | #E4E4E4 #969696 #4A4A4A #090909 | white |
| Heist | Golpe | dark | #E21836 #EE96A4 #FAF7F2 #0C0708 | red |

### A conversation to see (chat-seen, 26 dic 2026)

- The person's bubble is `--run-text` with `--card` as its text: a pair measured in every theme. (2026-12-26, assumed)
- A file card belongs to the turn, not to the stretch of tools, and its numbers are the branch's. (2026-12-26, assumed)
- A step names its file by an absolute path; a card needs that path to end in `/` and the path of a changed file, the longest one when several fit; inside the work's folder only that very path. Ceiling: a file of another project whose end is the same gets the card. A path of more than 200 characters is cut by main and gets none.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A box per turn that holds its rows | a run that changes turn would start again, with its focus (W1513) |
| Main counting the lines of each edit | the transcript is internal; the branch's numbers are already there |
| Cards after each stretch of tools | the same file five times, and cards that move while it works |

#### Decision log, answers as given (2026-12-26)
- Q: a colour of its own for the person's bubble? → A: none; `--run-text` behind `--card`, a pair the themes' test already measures in the twelve (assumed)
- Q: a card for the files after each stretch of tools, or once per turn? → A: once, at the end of the turn: the same file edited five times is one card (assumed)
- Q: which numbers does a card show? → A: what the branch has changed in that file, as the panel's Code says, and its title says so; the transcript does not count lines (assumed)
- Q: the ring of light while it works? → A: three dots, as the sketch; the ring goes (assumed)
- Q: do the icons of the steps replace the words? → A: on screen; the words stay as each icon's title and for a screen reader (assumed)

### Pointing at the code (code-asks, 26 dic 2026)

- A request about code is a message like any other: it shows in the conversation as sent (W1474) and goes through the message box's own door. (2026-12-26, assumed)
- Kept requests live in the window's memory, by work, outside the panel. Ceiling: they go when Atril closes; on disk with the message box's text the day either is lost by somebody. (2026-12-26, assumed)

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep putting `path:line` in the message box | One line at a time, no code quoted, and the words end far from the line |
| The MR's `LineBox` and `pickOf` for both | They live on hunks and on a forge; what is shared is one fence, which is taken from there |
| Sending each kept request as its own message | The agent would start on the first and take the rest as interruptions |

#### Decision log, answers as given (2026-12-26)
- Q: what becomes of W1503, where «+» put `path:line` in the message box? → A: the box under the line takes its place; it does the same with fewer steps, and can be kept (assumed)
- Q: does «Ask Claude» in the box send the kept ones too? → A: no, only the one being written; the bar at the foot sends the kept ones, all in one message (assumed)
- Q: do kept requests outlive closing Atril? → A: no, as the text in the message box; they do outlive another file, tab or work (assumed)
- Q: a kept request whose lines have changed since? → A: it keeps the code it was written on, which is what the agent gets, and shows under the line with that number; with none, only in the bar's list (assumed)
- Q: the quoted code, how long? → A: whole, in a fence: the message is pasted, not typed, and the agent reads it as written. Past 2,000 characters it is cut and says so (assumed)
- Q: asking while the agent waits for an answer? → A: nothing is sent from the code until it has it: main would step over a permission to write (assumed)
- Q: (spec-reviewer) a ready-made request with words already written? → A: the three show only while the box is empty (assumed)
- Q: (spec-reviewer) «+» on another line or file with words in the box? → A: there is one box per work: it moves there with its words, as in the MR (M75) (assumed)
- Q: (spec-reviewer) when is the code quoted taken? → A: when the lines are pointed at, and kept with the words: the agent gets what the person saw (assumed)
- Q: (spec-reviewer) «Cambiar» with the box in use? → A: it takes the request back into the box, so it waits until the box is empty; from there it is a request being written like any other (assumed)
- Q: (spec-reviewer) a kept one whose file or line is not on screen? → A: the bar lists them all, so none is sent unseen (assumed)

### Files in the conversation (chat-files, 26 dic 2026)

- The copy and its folder, as in the log.
- The list of files is written under the words, one path a line, each after «- »: a path may have spaces. The conversation reads it back by its shape, so «./» goes before a path inside the work.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The picture through the Mac's clipboard and ⌃V in the pane | It takes the person's clipboard, and nothing tells whether Claude Code took it |
| Claude Code's own `@path` | Typing «@» opens its picker, and Enter could choose there instead of sending |
| A copy inside the work's folder | It would show among the changes and could end in a commit |
| `--add-dir` for each work | More to thread through every way of starting an agent, to separate pictures of the same person |

#### Decision log, answers as given (2026-12-26)
- Q: the picture's bytes into Claude Code, or its path? → A: its path, in the message: Atril only talks to the agent by pasting text in its pane, and Claude Code reads a picture from its path (assumed)
- Q: a picture is copied, or its own path given? → A: copied into Atril's folder: a pasted one has no path, one dragged from a Mac's screenshot preview has one that goes away, and one outside the work's folder would make the agent ask for permission each time. Any other file goes by its own path (assumed)
- Q: how does the agent read Atril's copy without asking? → A: `permissions.additionalDirectories` in the settings file Atril already passes. Every work's agent can read the pictures given to another; they are all the same person's (assumed). An agent already open asks once (assumed)
- Q: where do the pictures end? → A: with the work: they go when it is removed or forgotten (assumed)
- Q: is what is half written kept when Atril closes? → A: no, only between works; as today for the requests about the code (assumed)
- Q: does the sent message show its files? → A: yes: driven in the app, the bubble was six lines of folders. W1610 shows the picture or the name; until then it was out of scope (assumed)

### Naming with an at sign (chat-at, 26 dic 2026)

- The path between backquotes, as in the log.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `@path`, for Claude Code to attach the file | its own list could take the Enter that sends |
| filtering in main at each key | a round trip a key, for a list that fits in memory |
| the command palette's list | it is a dialog, and takes the focus from the words |

#### Decision log, answers as given (2026-12-26)
- Q: what is written in the message, `@path` or the path? → A: the path between backquotes. Claude Code opens its own list at a typed «@», and the Enter Atril sends after the text could choose from it instead of sending; plain text cannot (assumed)
- Q: what can be named? → A: the files of the work and the other works. Jira tasks and bots wait: the agent cannot open either by its name (assumed)
- Q: which files? → A: what git follows and what is new and not ignored, as they are when the list opens (assumed)
- Q: where does it open? → A: over the message box, as wide as it (assumed)
- Q: does the box stay at two lines? → A: no: driven in the app, naming a work filled them and hid the words before. It grows (assumed)

### Copy, quote, write again (chat-again, 26 dic 2026)

- Buttons under the message, as in the log.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a bar over the selection | no keyboard way to it, and it covers what is read |
| a context menu | nobody would find it |

#### Decision log, answers as given (2026-12-26)
- Q: a menu over the message, a bar that floats over a selection, or buttons under it? → A: small buttons under it, shown on hover and on focus, as «Volver aquí» is today; a floating bar cannot be reached with the keyboard (assumed)
- Q: words or drawings on the buttons? → A: drawings, with their name on hover and for a screen reader, in the free space: under an answer in the gap there is, and beside the person's bubble at its left, where «Volver aquí» is not (assumed)
- Q: quote what? → A: what is selected in that message, or the whole of it (assumed)
- Q: does writing again undo what came after? → A: no: that is «Volver aquí» (W1542). It only brings the words and the files back to the box (assumed)
- Q: is what the box holds lost? → A: never: what comes goes after it (assumed)

## Task breakdown

- App shell: Electron main, preload bridge, renderer with sidebar / centre / right panel /
  footer, the boceto's minimal style.
- Dependency doctor: detect git, tmux, claude, jira; name the install command.
- Repo registry and mode detection, with the person's override persisted.
- Workspace lifecycle: create and remove, in both modes, with the safety rules.
- tmux session manager: create, list, attach, split, kill, named `atril-<repo>-<branch>`.
- Terminal bridge: `node-pty` attached to tmux, streamed to `xterm.js`, resize and input.
- Agent state: Claude hooks via `--settings` writing state; process exit → stopped.
- macOS notifications on entering `needs-you`.
- Usage reader: the Claude OAuth endpoint.
- First-launch tutorial: a step per element, highlight plus explanation, skip and reopen.
- Siblings: `.agents/specs/work-inbox/spec.md`, `.agents/specs/flow-status/spec.md`.

## Verification criteria

- **W1** When a repo is registered and no signal (W3) is found, Atril shall set its mode to `worktree`.
  Proof: src/main/repos.test.ts chooses worktree when no signal
- **W2** If the checkout holds git-ignored files, then Atril shall not take any of them as a reason for `in-place`, whatever their names (a config file, a `.env`, a media file); the mode is decided by W3 and W4 alone, and with no other signal it is `worktree`.
  Proof: src/main/repos.test.ts an ignored file never chooses in-place
- **W3** If every `node_modules` and `vendor` directory, at any depth, together exceed 2 GB, then Atril shall set the mode to
  `in-place` and say so.
  Proof: src/main/repos.test.ts chooses in-place when dependencies are heavy
- **W4** Where the person has set a repo's mode, Atril shall use it instead of detection,
  across restarts.
  Proof: src/main/repos.test.ts person override wins over detection
- **W5** When a workspace opens in `worktree` mode, Atril shall run `git worktree add` at `~/.atril/wt/<repo>/<branch>` on a new branch, or on the local branch of that name when one exists (W1180).
  Proof: src/main/workspaces.test.ts creates the worktree on a new branch
- **W6** If a branch name fails `git check-ref-format --branch` with «is not a valid branch name» in its stderr, then Atril shall refuse with ««{branch}» no es un nombre de rama válido» before running any other command.
  Proof: src/main/workspaces.test.ts refuses an invalid branch name
- **W7** While an `in-place` repo has an open workspace, Atril shall refuse to open a second one in that repo with «{repo} trabaja en tu copia y ya tiene un trabajo abierto ({branch}).» and `fix: 'worktree'`.
  Proof: src/main/workspaces.test.ts refuses a second in-place workspace
- **W8** If the main checkout has uncommitted changes, then opening an `in-place` workspace shall refuse and change nothing, answering «Tu copia de {repo} tiene {n} cambios sin commitear en {branch}: no puedo pasarla a {new} sin mezclarlos.», with the first 20 lines of `git status --porcelain` and «Trabaja en tu copia: {reason}» as `detail`, and `fix: 'worktree'`.
  Proof: src/main/workspaces.test.ts in-place refuses a dirty checkout
- **W9** When an `in-place` workspace is closed, Atril shall check out the previous branch
  from its workspace record; if the branch has uncommitted changes, it shall refuse instead.
  Proof: src/main/workspaces.test.ts in-place close restores the previous branch
- **W10** If a worktree has uncommitted changes, then Atril shall refuse to remove it and change nothing, answering «{branch} tiene {changes} sin commitear: no lo cierro para no perderlos.» — `{changes}` being «1 cambio» or «{n} cambios» — with up to 20 `git status --porcelain` lines as `detail` and `fix: 'terminal'`; a clean worktree is removed with `git worktree remove` (never a recursive delete) and its agent session ended.
  Proof: src/main/workspaces.test.ts refuses to remove a dirty worktree
- **W11** When a workspace opens, Atril shall write its workspace record and start its agent
  in a tmux session named `atril-<workspace id>` with `remain-on-exit on`, recording the
  agent's pane id.
  Proof: src/main/tmux.test.ts starts the agent in a named tmux session
- **W12** When Atril starts, it shall show every workspace record, attach to its tmux session
  when one exists, and start no new agent; a record whose session is gone shows `stopped`.
  Proof: src/main/tmux.test.ts reattaches to sessions that outlived the app
- **W13** When the person splits a pane, Atril shall add a tmux pane to that session.
  Proof: src/main/tmux.test.ts split adds a pane to the session
- **W14** When a Claude hook reports a `Notification` event for a session, Atril shall set
  its agent state to `needs-you`.
  Proof: src/main/status.test.ts claude notification marks needs-you
- **W15** When a session enters `needs-you` or `done`, Atril shall add one `ask` or `done` notice (V3) — `done` always for `done` — and show it on the Mac only when `route()` (V10) answers `mac`; no other `ask` or `done` notice for that session until it leaves the state, except W176 and W221; W180's `idle` is a different kind and is allowed.
  Proof: src/main/status.test.ts notifies once per needs-you transition
  Proof: src/main/status-answers.test.ts entering done adds one done notice
- **W16** If the agent's pane (by its recorded pane id) is dead or missing, Atril shall set
  the agent state to `stopped`; other panes of the session do not count.
  Proof: src/main/status.test.ts exited agent marks stopped
- **W17** When the usage endpoint answers, Atril shall show the Claude 5 h and 7 d
  percentages and reset times it returns.
  Proof: src/main/usage.test.ts parses claude five hour and seven day
- **W18** The OAuth token shall never appear in Atril's log, in any IPC message to the
  renderer, or in any file under `~/.atril/`; the runner shall not log the stdout of a command
  marked secret.
  Proof: src/main/usage.test.ts token never leaves the main process
- **W20** If the usage cannot be read and there is no earlier good read, then the footer shall show one sentence per cause — no Claude Code session in the keychain or credentials unreadable, token rejected (401), too many requests (429), no network or no answer, any other status or an unreadable body — that names neither `api.anthropic.com` nor a status code; a button «Abrir Claude Code» for the keychain and token causes, which opens Terminal running `claude`, and «Volver a comprobar» for the rest, which reads the usage again; and the technical reason (the status code, or the failing step) only inside a folded «Ver detalle»; if opening Terminal fails, the footer shall show that reason in place of the sentence. After a good read, W37 holds for every cause: the last values stay with their age. The footer test asserts the text outside the `<details>` element, one case per cause in the main test.
  Proof: src/main/usage.test.ts each failure says what happened with its fix and detail apart
  Proof: src/renderer/footer.test.ts usage error shows its fix and folds the detail
- **W21** If git, tmux, claude, jira or libretto is missing or fails its version command — `-V`
  for tmux, `version` for jira, `--version` for the rest — then Atril shall
  name it with its install command — git `xcode-select --install`, tmux `brew install tmux`,
  claude `curl -fsSL https://claude.ai/install.sh | bash`,
  jira `brew install ankitpokhrel/jira-cli/jira-cli`,
  libretto `go install github.com/pausf/libretto-automata/cmd/libretto@latest && mkdir -p ~/.local/bin && ln -sf "$(go env GOPATH)/bin/libretto" ~/.local/bin/libretto` (where there is no Homebrew, the `brew` ones as W1437 says) — and keep the rest of the app working. The doctor lists the five in that order.
  Proof: src/main/doctor.test.ts names each missing tool with its install command
- **W22** The sidebar, panes and every button shall be reachable by keyboard — `⌘L` moves focus from the terminal to the sidebar and `⌘J` to the right panel, as menu accelerators the terminal never receives; `⌘J` shall first show the panel when it is not on screen, by setting `panel-open` below 1240 px and unfolding it from there up, and then focus its first control; it shall never hide it — and every state colour shall carry a text label.
  Proof: src/renderer/a11y.test.ts the J shortcut opens a folded Libretto panel before it takes focus
- **W23** When Atril launches for the first time, it shall run the tutorial over the 26 steps of «Pasos» in that order, after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; the `workspaces` step shall highlight the list of projects and tell the project, its tasks, the mark and the fact, and the `terminal` step the centre, naming the chat and the terminal; a step that is not optional and has no element (start-mode and palette always, mr-tools while no MR is listed) shows centred, and the optional steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
  Proof: src/renderer/tutorial.test.ts the centre step names the chat and the terminal
- **W24** When the person skips or finishes the tutorial, Atril shall not run it again on
  launch, and shall reopen it from Help → Tutorial.
  Proof: src/renderer/tutorial.test.ts tutorial runs once and reopens from help
- **W25** While the tutorial runs, it shall be operable by keyboard alone (next, back, skip).
  Proof: src/renderer/tutorial.test.ts tutorial works with the keyboard alone
- **W28** When the person clicks a sidebar section's title, Atril shall fold or unfold that
  section, keep its count visible, and remember the state across restarts.
  Proof: src/renderer/sidebar.test.ts section title folds the section and keeps its count
- **W29** When Atril starts a Claude agent, it shall pass `--plugin-dir` with the Libretto
  copy bundled in the app, so the flow works on a machine where Libretto was never installed.
  Proof: src/main/agent.test.ts claude starts with the bundled libretto plugin
- **W30** The bundled Libretto shall carry its `LICENSE`, `THIRD-PARTY.md` and every licence
  file under `licenses/`, and the version it was copied from.
  Proof: src/main/libretto-bundle.test.ts bundle carries every licence and its version
- **W31** When Atril starts a Claude agent in a workspace it created, the agent shall not stop
  at Claude Code's folder-trust prompt.
  Proof: src/main/agent.test.ts claude in an atril workspace skips the trust prompt
- **W32** While one or more tools have problems, the top bar shall show a single chip with
  their count, and the full list with install commands only when the chip is opened.
  Proof: src/renderer/doctor.test.ts problems show as one chip that opens the list
- **W33** When Atril starts a Claude agent, the agent shall load the person's own user and
  project skills, commands, agents and plugins as well as the bundled Libretto: Atril adds
  `--plugin-dir` and never passes `--setting-sources`, `--bare` or anything else that drops
  them.
  Proof: src/main/agent.test.ts claude keeps the person's own skills
- **W34** Where the person picks a model in Start or in "Nuevo trabajo", Atril shall launch Claude with `--model <alias>` (`opus`, `sonnet`, `haiku`; no flag for "Por defecto"), store it in the workspace record, and show it on the workspace row; the effort picker beside it offers Por defecto, Bajo, Medio, Alto and Muy alto (`low`, `medium`, `high`, `xhigh`). Fable is not offered.
  Proof: src/main/agent.test.ts chosen model reaches claude and the record
- **W35** The colour blocks are `:root` (answering also to `[data-theme='light']`), `[data-theme='dark']`, Grafito's two and one per theme of W1589; Light, Dark and Auto are offered while the theme worn has both sides (W1592).
  Proof: src/renderer/theme.test.ts theme follows the choice and the system
- **W36** If the main checkout of an in-place workspace is no longer on that workspace's
  branch when it is closed, then Atril shall refuse, say which branch it is on, and move
  nothing.
  Proof: src/main/workspaces.test.ts in-place close refuses when the branch was changed by hand
- **W37** If reading usage fails (429, network) after a successful read, then Atril shall keep
  showing the last good values marked with their age, and double the wait before the next try
  (up to 10 min); the first success returns to every 60 s.
  Proof: src/main/usage.test.ts rate limit keeps the last value and backs off
- **W38** When the person clicks a needs-you notification, Atril shall show the Trabajo screen
  with that workspace selected, whatever screen was open.
  Proof: src/renderer/a11y.test.ts notification click opens the workspace from any screen
- **W26** When a Claude hook reports `Stop` for a session, Atril shall set its agent state as W217–W220 and W228 decide (`working`, `needs-you` or `done`; with no checklist and no question, `done`); when it reports `UserPromptSubmit`, to `working`.
  Proof: src/main/status.test.ts stop marks done and prompt submit marks working
- **W27** When a session leaves `needs-you` or `done` and enters either again, Atril shall notify again, except under W221.
  Proof: src/main/status.test.ts re-entering needs-you notifies again
### Agent activity (add-agent-activity, 9 nov 2026)

- **A1** When a Claude hook fires, Atril shall append one line `{at, kind, text}` of at most
  200 characters to the session's activity file, and never write the hook's raw payload.
  Proof: src/main/activity.test.ts hook appends a short summary, never the payload
- **A2** When PreToolUse reports Read, Edit, Write, Bash, Grep/Glob or Task, the line shall
  read «Leyendo <file>», «Editando <file>», «Escribiendo <file>», «Ejecutando <first 60 chars of
  the command>», «Buscando <pattern>» or «Lanzando un subagente: <first 80 characters of the
  description>», except a Bash call W1402 reads as blocked; any other tool shall show its name.
  Proof: src/main/activity.test.ts summarises each tool
- **A3** If `PostToolUseFailure` reports a Bash command, or `PostToolUse` reports a Bash command that failed — a non-zero exit code, an error or
  an interruption in the tool response — then the line shall read «✗ <first 60 chars> falló».
  Proof: src/main/activity.test.ts failed command is marked
- **A4** When a Notification hook fires, the line and the macOS notification body shall carry
  the agent's message («Te pregunta: …»); when a Stop hook fires, the body shall carry A5's
  «Claude dice: …». The hook writes that text into the state file it writes, so the body always
  belongs to the event that changed the state.
  Proof: src/main/activity.test.ts notification carries the agent's message
- **A5** When a Stop hook fires, the line shall quote, within A1's 200-character cap, the start of the last
  assistant text in the transcript as «Claude dice: …».
  Proof: src/main/activity.test.ts stop quotes the last thing claude said
- **A6** The activity file shall keep at most its last 200 lines.
  Proof: src/main/activity.test.ts activity file stays bounded
- **A8** When UserPromptSubmit fires, the line shall read «Le has escrito: <first 80
  characters of the prompt>», and PreToolUse / PostToolUse / PostToolUseFailure shall set the agent state to `working`.
  Proof: src/main/activity.test.ts prompt line is short and tool events mean working
- **W39** When an agent exits as soon as it starts, its session shall remain with the dead pane
  (state `stopped`): Atril sets the session's options on an idle pane and only then starts the
  agent in it (found 9 nov as a race that failed a test under load).
  Proof: src/main/tmux.test.ts an agent that exits at once still leaves its session
- **A7** While a workspace is selected, the Actividad tab shall list its lines newest first and update live; the sidebar row shall show none of them (W1455). One proof holds both clauses.
  Proof: src/renderer/activity.test.ts the feed shows the latest activity and the row does not
### Next up (add-next-up, 9 nov 2026)

- **N1** The «Qué me toca» list shall hold first the agents in `needs-you` whose wait has `stop` (W870), as `{ kind: 'agent', id, stop: true }`, then the other agents in `needs-you`, each group ordered by how long they have been waiting (oldest first), then the tasks from the first board column — or from «Por empezar» when there is no board or it cannot be read (I18) — in Jira's order, leaving out every task that I9 links to a workspace record (by key or by branch, the link Tareas shows).
  Proof: src/main/nextup.test.ts orders waiting agents before tasks
  Proof: src/main/nextup.test.ts a task with a work by branch is not next
  Proof: src/main/nextup.test.ts works at the stop come first, oldest first
- **N2** While Trabajo or Tareas is shown and the list is not empty, ⌘↩ shall open its first
  item — the workspace for an agent, the Start for a task, or Tareas when that task is not loaded yet;
  otherwise the menu item is disabled; while focus mode is on, W79 governs ⌘↩ instead.
  Proof: src/renderer/nextup.test.ts command enter opens the next item
- **N3** When the person replies to an `ask`, `done` or `idle` Mac notification, Atril shall type the reply into that workspace's agent pane as literal text followed by Enter, without bringing Atril to the front — except that, while the session's state file holds `options` (W74) and the trimmed reply is an integer from 1 to the number of options, Atril shall answer it as W75's `{ option: n - 1 }`; with `options` the reply placeholder shall read «Responde con 1–{n}». It shall send nothing for an empty reply, and if the workspace or its pane no longer exists it shall send nothing and show «{work}: no se pudo enviar, ese trabajo ya no está». (Bug 5.)
  Proof: src/main/reply.test.ts reply reaches only its own pane as literal text
  Proof: src/main/reply.test.ts a number answers the option with its key
### Own tasks (add-own-tasks, 9 nov 2026)

- **W40** When a workspace is opened with a task text, the agent's last argument shall be the
  single string `/libretto:libretto-flow <trimmed text>`, or `/libretto:libretto-attacca <trimmed text>`
  when it is automatic (W58); a text holding `$(…)`, `;`, both kinds of quote, a newline, or starting
  with `--` shall arrive byte for byte, as that one argument, and run nothing.
  Proof: src/main/tmux.test.ts task text reaches the agent as one literal argument
- **W41** If the task is not a string, or its text is empty after trimming, longer than 2000 characters, or contains a NUL
  character, then `workspaces.open` shall refuse with «El texto de la tarea no es válido (máx. 2000
  caracteres).» and create nothing.
  Proof: src/main/workspaces.test.ts invalid task text creates nothing

### Test isolation (fix-test-home-leak, 9 nov 2026)

- **W42** While the tests run, any Atril path (`ATRIL_HOME`, `ATRIL_CLAUDE_JSON`) without its
  env override shall throw instead of resolving to the person's home (found 9 nov: a timed-out
  tmux test kept writing after its `afterEach` deleted `ATRIL_HOME`, and left a workspace record
  in the real `~/.atril/workspaces.json`).
  Proof: src/main/paths.test.ts a test without its own home never reaches the real one

### Repos in Settings (move-repos-to-settings, 9 nov 2026)

- **W43** While Trabajo is shown, the sidebar shall show «New task», which opens the new-task dialog with no repo chosen beyond W1457's.
  Proof: src/renderer/sidebar.test.ts sidebar offers a new task
### Flow documents (add-flow-documents, 9 nov 2026)

- **W44** When Claude calls `AskUserQuestion`, the hook shall set the workspace to `needs-you`
  with «Te pregunta: <its first question>» as the text, and when that call returns (PostToolUse)
  it shall set `working`.
  Proof: src/main/activity.test.ts a question from claude means it needs you

### Large branches (add-split-large-branch, 9 nov 2026)

- **W45** When a PostToolUse for Edit, Write, MultiEdit or Bash ends and the workspace's branch has more than 400 × k changed lines against its base, with k higher than any k already claimed in that session, the hook shall claim k and print nothing to Claude; F25 offers the split to the person.
  Proof: src/main/agent-hook-waits.test.ts a big branch is claimed without asking claude
- **W46** The hook's count shall equal F18's total for the same tree, and the renderer's warning
  threshold shall be the hook's.
  Proof: src/main/activity.test.ts the hook counts like the change list

### Language (add-language, 9 nov 2026)

- **W47** The `language` in `ui.json` shall survive a restart when it is `system`, `es` or `en`,
  and shall read as `system` when missing or anything else.
  Proof: src/main/i18n.test.ts the language choice survives a restart
- **W48** When the language resolves to English — chosen, or Sistema on a Mac whose first
  preferred language does not start with `es` — main shall build the menu, the notification texts
  and its own messages in English, keeping any `{detail}` as it came.
  Proof: src/main/i18n.test.ts main speaks the chosen language

### Create repos (add-create-repo, 9 nov 2026)

- **W49** If the repo name is empty, longer than 100 characters, has a character other than
  letters, digits, `.`, `-` or `_`, or is `.` or `..`, then Atril shall answer «Nombre de repo no
  válido» and send no request; a name the forge refuses anyway shall come back as its `{detail}`.
  Proof: src/main/forge/create.test.ts an invalid name sends nothing
- **W50** When a repo is created, Atril shall send the forge's create request for the person's
  account with the name, description, visibility (private unless public was confirmed) and a
  README, and answer with the web link and the forge's own path for the repo; a refusal shall
  answer «{forge} no ha creado el repo: {detail}». A public request without `confirmPublic`
  shall be refused in main with «Un repo público necesita tu confirmación.» and send nothing, and
  no request to a forge shall follow a redirect.
  Proof: src/main/forge/create.test.ts creates a private repo with a readme
- **W51** When cloning is asked, Atril shall refuse before cloning if `<folder>/<path>` exists;
  otherwise clone the SSH URL there and register it (with the suggested id when the derived one is
  taken); if the clone fails it shall register nothing and answer with the `git clone` command to
  run by hand; no command Atril runs, nor its environment, shall contain the token or any
  variable from the person's shell beyond PATH, HOME, USER, LANG, SSH_AUTH_SOCK and TMPDIR.
  (One proof per path: success, failed clone, existing folder; the token check runs on all.)
  Proof: src/main/forge/create.test.ts clones over ssh and registers the repo
  Proof: src/main/forge/create.test.ts a failed clone registers nothing
  Proof: src/main/forge/create.test.ts an existing folder is not overwritten
- **W52** Main shall open in the browser only a link it returned from a create or that is
  in its latest MR listing — a link from an earlier listing no longer counts — and clone only into
  the folder its own picker returned last; anything else from the window shall be ignored. It shall also open, only on the press of a link of the conversation (W1472), an address whose parsed protocol is `http:` or `https:`.
  Proof: src/main/forge/guards.test.ts only links and folders main handed out are accepted
  Proof: src/main/chat.test.ts a link of the conversation opens only over http
### MR scores (add-mr-scores, 9 nov 2026)

- **W53** When the runner is given `input`, it shall write it to the child's stdin and close it; when
  given `timeoutMs`, it shall kill the child after that time and resolve with code 124.
  Proof: src/main/run.test.ts input reaches stdin and a timeout kills

### Command palette (add-command-palette, 9 nov 2026)

- **W54** When the person presses ⌘K (the menu item «Buscar…») and no other dialog is open, Atril shall
  open the palette with the search box focused, over whatever screen is shown; with a dialog open it
  shall do nothing.
  Proof: src/main/i18n.test.ts main speaks the chosen language
  Proof: src/renderer/palette/palette.test.ts command k opens the palette and runs an item
- **W55** The palette shall list the five screens, the actions Nuevo trabajo, Nueva tarea, Actualizar MR, Marcar avisos leídos and Tutorial (W740's settings actions follow them, then W1043's when it applies; that clause is proved by W1043's proof), every workspace («{branch} · {repo}», W744, W745), every MR of the latest listing («{title} · {project}») and every Jira task already loaded («{key} {title}»); typing shall keep only the items whose text, or hidden search text in either language (W741, W746), contains every typed word, ignoring case and accents; the list shall show at most 50 after filtering (the first 50 with an empty box). (The proof asserts the screens, the actions, one item of each other kind with an empty box, a two-word query matching across accents and case, and 60 tasks cut to 50.)
  Proof: src/renderer/palette/palette.test.ts the palette filters by every word
- **W56** ↓ and ↑ shall move the highlight, wrapping at both ends; Enter shall run the highlighted item
  and close the palette; Escape shall close it and give focus back to where it was.
  Proof: src/renderer/palette/palette.test.ts the palette moves with the keyboard
- **W57** Running an item shall do what its own control does: a screen opens it, a workspace selects it on Trabajo, an MR opens its MR view (switching to MR), a task does what Empezar does in Tareas, each action runs its button's handler, and a theme, palette or language item sets it as Settings' button does (W742, W743).
  Proof: src/renderer/palette/palette.test.ts each kind of item goes where it says
### Automatic or manual mode (add-auto-mode, 9 nov 2026)

- **W58** Where the start request carries `auto: true` (Empezar's dialog, Nueva tarea, or Nuevo trabajo
  with text), Atril shall start the agent with the single argument
  `/libretto:libretto-attacca <key or trimmed text>` instead of `/libretto:libretto-flow …`, store
  `auto: true` in the workspace record (a new field; `mode` stays `in-place | worktree`) and carry it
  in `WorkspaceView`; without it, or with any value but `true`, nothing changes.
  Proof: src/main/agent.test.ts automatic mode starts attacca and is recorded
- **W59** While the marker `$ATRIL_HOME/auto/<session>` exists, the hook shall answer a PreToolUse for Bash whose command, once W420's heredoc bodies and W421's quoted strings are left out, matches `/\bgit\b[^;&|\n]*?\spush\b|\bgh\b[^;&|\n]*?\spr\s+create\b|\bglab\b[^;&|\n]*?\smr\s+create\b/` by printing exactly `{"hookSpecificOutput":{"hookEventName":"PreToolUse","permissionDecision":"ask","permissionDecisionReason":"Modo automático: confirma antes de subir"}}`; for any other command or tool, or without the marker, it shall print nothing. Ceiling: a push inside a script the command calls is not seen; a `push` word after `git` in the same unquoted segment, a push word inside a `sh -c` argument, or in a heredoc with no delimiter line, only adds a question; `$(…)` inside double quotes or an unquoted heredoc body is not seen; whether a person's own bypass mode or allow rule overrides «ask» is the host's (unverified).
  Proof: src/main/agent.test.ts the hook asks before an automatic push
- **W60** An automatic workspace's marker shall be written with its record, before its tmux session
  starts, and deleted when the workspace is removed or its session fails to start.
  Proof: src/main/agent.test.ts the automatic marker lives as long as the workspace
- **W61** Empezar's dialog, Nueva tarea and Nuevo trabajo once it has text shall offer Manual (default)
  and Automático as two selectable cards in one radio group, each radio named by its title and described
  by its own line — Manual «Se para con la spec y el plan escritos y te pregunta», Automático «Sin parar
  en spec y plan; antes de subir te pregunta»; Nuevo trabajo without text offers none; Empezar's one
  click (I20) is always Manual; an automatic work shows «Auto» in its header (W112), and in its row once merged (W820).
  Proof: src/renderer/inbox/mode.test.ts the start dialogs offer manual or automatic
### Subagents (add-subagents-view, 10 nov 2026)

- **W62** On SubagentStart with a non-empty `agent_type` and `agent_id`, the hook shall add
  `{ id: agent_id, type, startedAt, transcript? }` (epoch seconds) to `entries` in
  `$ATRIL_HOME/subagents/<session>.json`, where `transcript` is the payload's `transcript_path` without
  its `.jsonl` ending plus `/subagents/agent-<agent_id>.jsonl`, present only when `transcript_path` is a
  string ending in `.jsonl`; a PreToolUse shall never write that file.
  Proof: src/main/agent-hook-subagents.test.ts a subagent start records its transcript
- **W63** On SubagentStop with that `agent_id` the hook shall set `endedAt`; SubagentStart and
  SubagentStop with an empty `agent_type`, or an unknown `agent_id` on stop, shall change nothing; neither
  event shall write the state file or an activity line.
  Proof: src/main/agent-hook-subagents.test.ts subagent events never change the agent state
- **W64** On UserPromptSubmit the hook shall drop every finished entry; the file shall keep at
  most 20 entries, dropping the oldest finished entry and never a running one (more than 20 running is
  kept as is).
  Proof: src/main/agent-hook-subagents.test.ts the subagent list stays bounded
- **W65** Atril shall install SubagentStart and SubagentStop hooks with the same command as the other
  hook events; main shall answer `atril:subagents:get(workspaceId)` and send
  `atril:subagents:changed(workspaceId, entries)`, both with entries shaped by W67 (`[]` without a
  file), the push whenever the file's content changes, an `endedAt` flip included; removing a workspace
  deletes its file.
  Proof: src/main/subagents.test.ts the subagent list reaches the window
- **W66** A «Todos» card shall show «{n} subagentes» («1 subagente») while n > 0 of its entries have no `endedAt` and the work is not stopped (W701 while it is), and nothing otherwise; the sidebar row shall show no count.
  Proof: src/renderer/subagents.test.ts the card counts running subagents and the row does not
### Subagent detail (add-subagent-detail, 10 nov 2026)

- **W67** Main shall send each entry to the window without `transcript`, with `description` taken from
  the meta file beside its transcript (`agent-<id>.meta.json`, field `description`,
  whitespace collapsed, cut to 120 characters); an entry with no `transcript` shall keep a stored string
  `description`; an entry with a `transcript` whose meta file is missing, not JSON or has no string
  `description` shall carry none, and that meta shall be read again on the next change of the entries
  file.
  Proof: src/main/subagents.test.ts the description comes from the meta file
- **W68** When the window asks `atril:subagents:log(workspaceId, agentId)`, main shall read only the
  `transcript` stored for that agent in that workspace's file and answer its lines; if the workspace,
  the agent or its `transcript` is unknown, or the file cannot be read, it shall answer `[]`.
  Proof: src/main/subagents.test.ts the log reads only the stored transcript
- **W69** The log parser shall turn each JSONL line into, in order: a `prompt` line for the first user
  text (its first 3 lines), a `text` line per assistant text block, a `tool` line `Name(arg)` per
  `tool_use` (arg = the first string among `file_path`, `command`, `pattern`, `url`, `description`,
  `skill`, `prompt`, one line, cut to 80 characters), a `result` line per `tool_result` (its first 3
  lines plus «… +N líneas» when longer, text blocks joined when the content is a list), and a
  `thinking` line with no text per thinking block; the prompt is the first `user` line whose content is a
  string or holds a `text` block; a `tool_use` with no string among those keys gives `Name` alone; «N» is
  the number of hidden lines; it shall skip any other line type and any line that is not JSON, and
  keep only the last 500 parsed lines. One fixture carries a case per clause (ceiling: a clause with no
  case is unproven).
  Proof: src/main/subagents.test.ts the log reads like Claude Code

### Install from the doctor (add-doctor-install-terminal, 10 nov 2026)

- **W70** When the window asks `atril:doctor:install(tool)` with a tool in W21's list, `rg` (W960), `missing` or `claude-login` (W1439), main shall run
  `osascript` with two `-e` scripts — `tell application "Terminal" to activate` and
  `tell application "Terminal" to do script "<that name's command>"`, with `"` and `\` escaped —
  and answer `{ ok: true }`; if the name is not one of these it shall run nothing and answer `{ error }`;
  if `osascript` exits non-zero it shall answer `{ error }` with its first stderr line. One test holds a
  case per clause: a listed tool, a forged name (`tmux; rm -rf /`), a non-zero exit, and the escaping
  through the exported quoting function.
  Proof: src/main/doctor.test.ts opens the terminal with the listed command only
- **W71** When the person presses «Instalar» on a tool with an install command, Atril shall ask main to install that tool by name and show «Instalando en Terminal…» on it, or the error main answered; while any tool is missing or claude's row says `signedIn: false`, each time the Atril window regains focus it shall run the doctor again, show the chip only for what is still missing, with the list closed until the person presses the chip again (it closed when the window lost focus, W1159), and put back «Instalar» without state on each tool still missing. One test holds a case for the running text, the error, and the recheck counted before and after a `focus` event.
  Proof: src/renderer/doctor.test.ts install runs in the terminal and rechecks on focus
  Proof: src/renderer/setup.test.ts signing in ticks its step on the way back
### Grafito palette (adopt-grafito, 10 nov 2026)

- **W72** Where the palette is Grafito, every colour token in both themes other than `--ed-*`,
  `--jira`, `--jira-2` and `--on-jira` shall be a neutral (OKLCH chroma below 0.03), the accent hue
  (255 ± 15), or the muted added/removed green (150 ± 20) and red (25 ± 20), each of those three with
  chroma at most 0.13 (an `rgba()` token judged by its colour); and every text pair `theme.test.ts`
  checks shall keep at least 4.5:1 in the Grafito palette in both themes. One test holds both.
  Proof: src/renderer/theme.test.ts the grafito palette has one accent and keeps contrast
- **W73** Ajustes → Apariencia shall offer «Original» and «Grafito» among the themes of W1591 as pressed-state buttons, above the light and dark choice; the choice sets `data-palette` in the click itself and is kept in `ui.json`, and main reads an unknown stored value as Original.
  Proof: src/renderer/theme.test.ts the palette is chosen in appearance and remembered
### Quick replies (quick-replies, 10 nov 2026)

- **W74** When the hook gets a PreToolUse for `AskUserQuestion`, it shall add to the needs-you state every question of the call in order as `{ question, header, options: [{ label, description, preview? }], multiSelect }`, labels and descriptions whole with whitespace collapsed, and `preview` only when it is a non-blank string, as it came and cut at 8000 characters; the stored questions shall stay while the state stays needs-you (a later Notification or Stop included) and go when it leaves needs-you. Ceiling: one test holds a case per clause.
  Proof: src/main/agent-hook-waits.test.ts the hook keeps every question and what a permission is for
  Proof: src/main/agent-hook-waits.test.ts the hook keeps what an option shows
- **W75** When the window asks `atril:status:answer(workspaceId, choice)`, main shall re-read that workspace's state and, while it is needs-you and its wait is not one whose answer landed (W460), act by the choice: `{ option: n, question: i }` for a stored question i with option n — type n plus one then Enter, and after the last question of the call also Enter to submit; `{ question: i, other: text }` under W640–W642, W648, W650 and W651; `{ allow: true }` while `kind` is `permission` — type `1` then Enter; `{ deny: true }` while `kind` is `permission` — press Escape; `{ continue: true }` — paste «Sigue con el plan; no hagas nada que no esté en él.» as a bracketed paste then Enter. Any other shape, a stale question index or option, or a state that is not needs-you, shall type nothing and answer «Ese agente ya no está esperando una respuesta.» or «Esa opción ya no existe.»; a gone workspace or pane answers W53's sentence. Main shall remember per session which question is next, starting at 0 on each entry into needs-you. Ceiling: one test holds a case per clause.
  Proof: src/main/status-answers.test.ts each answer shape sends its own keys
- **W76** While a workspace is needs-you, the place over its message box shall show one card by `kind` (W200–W202) instead of today's quick replies, and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644); on a `permission` card, key 1 allows, Escape denies and 2 sends nothing (W201). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W76** While a workspace is needs-you, the strip above its terminal shall show one card by `kind` (W200–W202) instead of today's quick replies, and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
### Atomic writes (atomic-records, 10 nov 2026)

- **W80** Atril shall replace `workspaces.json` and `repos.json` by writing a temporary file and renaming it,
  so a reader during a write sees either the old file or the new one, never a partial one.
  Proof: src/main/workspaces.test.ts a reader never sees a half-written workspaces file

### Focus mode (focus-mode, 10 nov 2026)

- **W77** When the person chooses Trabajo → Modo foco (⌘⇧F) with a workspace selected, the Trabajo screen shall hide the sidebar and «Qué me toca» and keep that workspace's chat or terminal, as chosen (W1470), and Libretto panel (folded behind its button below 1240 px, W521), showing «Salir del foco»; choosing it again, pressing «Salir del foco» or entering «Todos» (W81) shall restore them, the sidebar unless the person has it hidden (W1573); the menu item shall be disabled unless Trabajo is shown with a workspace selected; switching workspace keeps focus on the new one; focus shall not be stored across restarts. One test holds a case per clause. The clause about the folded panel is proved by W521's `.body.focus` case; this test is unchanged.
  Proof: src/renderer/focus.test.ts focus keeps only the chosen workspace
- **W78** While the setting «Respetar el modo foco» is on, focus mode is on and the Atril window is focused (`isFocused()` at that moment; minimised, hidden or on another Space is not focused), main shall show no Mac notification of any type, keeping the notice in Avisos, and that notice shall not reach the Mac later; while the setting is off, focus mode shall not quiet anything. One test holds the eight combinations of setting on/off, focus on/off and window focused/not, through `route()`, for an `ask`, a `stopped` and a `ci`.
  Proof: src/main/focus.test.ts focus quiets every type only in front
- **W79** While focus is on, the window shall show «{name} te necesita», named as W1451 says, (plus «+{n}») for every needs-you
  workspace other than the selected one, without changing the selection, and hide it when there is none;
  ⌘↩ or pressing it shall select the oldest waiting one (N1 order) and keep focus on, with ⌘↩ disabled
  when none waits; «Volver a {name}» or ⌘⌥← shall then select the workspace selected at the first jump,
  which later jumps or manual switches do not change and which is forgotten on return, on leaving focus or
  when that workspace is removed. One test holds a case per clause.
  Proof: src/renderer/focus.test.ts jump to the waiting agent and back
### All agents (agents-overview, 10 nov 2026)

- **W81** When the person picks «Todos» (or ⌘⇧A) on Trabajo, the workspace area shall show one card per
  workspace with its branch, repo, written state, Libretto stage and checklist «{closed}/{total}» when it
  has one (else «sin Libretto»), last activity aged «ahora» / «hace {n} min» / «hace {n} h» / «hace {n} d»
  refreshed every 30 s (else «sin actividad»), and the count of running subagents when any (W701 while the work is stopped), in W224's order;
  arrow keys shall move between cards; «Uno» (or ⌘⇧A again) shall return to the terminal;
  ⌘⇧A shall be enabled only on Trabajo with a workspace; entering «Todos» shall turn focus mode off; the
  mode shall not be stored across restarts. Ceiling: one test holds a case per clause.
  Proof: src/renderer/overview.test.ts all agents show as ordered cards
- **W82** Pressing a card shall open that workspace in «Uno» without focus mode; while a card's workspace
  is needs-you and its question is not multiSelect, W76's question card shall sit joined under the card's button,
  outside it, the button shall not repeat the cut activity line, and answering there shall not open it. One test
  holds a case per clause.
  Proof: src/renderer/overview.test.ts a card opens its workspace or answers in place
### Live QA (add-qa-lab, 10 nov 2026)

- **W83** Atril shall classify a workspace's folder as expo (an `app.json` or `app.config.*` and an `expo`
  dependency), react-native (a `react-native` dependency with `ios/` or `android/`), flutter (`pubspec.yaml`
  with `flutter:`), android (`settings.gradle*` and `app/src/main/AndroidManifest.xml`), ios (an `*.xcodeproj`,
  `*.xcworkspace` or a `Package.swift` declaring `.iOS(`), web (`package.json` with a `dev`, `start` or
  `preview` script), first match in that order, or none, each with its run command (the Decision log's
  table).
  Proof: src/main/qa.test.ts projects are classified by their files
- **W84** When the person presses «Probar en vivo» on a workspace's target, main shall write `$ATRIL_HOME/qa/<id>.mcp.json` with, for chrome, Playwright MCP `--browser chrome`; for safari, Playwright MCP `--browser webkit` (both `--isolated --output-dir $ATRIL_HOME/qa/<id>/`); for android, mobile-mcp; for ios, `xcrun mcpbridge` and mobile-mcp; split the workspace's pane and start `claude` there in the target's folder with `--mcp-config` that file, `--strict-mcp-config` and a prompt naming the platform, the command, the reserved device (W124) on mobile, the change's proposal path and the screenshot folder; the QA pane's tmux id is kept in `$ATRIL_HOME/qa/<id>.pane`; a second press while that pane lives shall be refused; «Detener QA» shall kill only that pane, free its device and keep the MCP file and the screenshots. One test holds a case per clause.
  Proof: src/main/qa.test.ts live qa starts one scoped agent with its tools
### Pause an agent (pause-agent, 10 nov 2026)

- **W86** When the person pauses a working workspace (Trabajo → Pausar, ⌘⇧P, its card, or W933's line), main shall send
  Escape to that workspace's recorded agent pane and write `$ATRIL_HOME/paused/<session>`; while that mark
  exists the workspace's effective state shall be paused, read as stopped by every consumer of the state; a
  PreToolUse, PostToolUse or PostToolUseFailure shall not clear it; pausing shall be refused unless the state is working. One
  test holds a case per clause.
  Proof: src/main/pause.test.ts pausing interrupts only that agent
- **W87** When the person resumes a paused workspace, main shall type «Sigue donde lo dejaste.» then Enter into its agent pane and remove the mark; a UserPromptSubmit or a needs-you or done state shall also remove it, except Claude Code's idle reminder (a Notification with `notification_type` idle_prompt or «waiting for your input»), which keeps it; resuming a workspace that is not paused shall answer «Ese agente no está en pausa.» and a gone one N3's message. One test holds a case per clause.
  Proof: src/main/pause.test.ts resuming asks the agent to go on
- **W88** While a workspace is paused, its row and its card shall read «en pausa», the Trabajo menu item shall
  read «Reanudar» (⌘⇧P) instead of «Pausar», and «Pausar» shall be disabled unless the selected workspace is
  working.
  Proof: src/renderer/pause.test.ts a paused agent reads en pausa and offers resume

### Open an MR in Atril (open-work-from-mr, 10 nov 2026)

- **W89** When a workspace is opened with `existing: true` and a remote on a branch that exists there, Atril
  shall run `git fetch <remote> <branch>` and add the worktree on the local branch if it exists, or on a new local
  branch tracking `<remote>/<branch>` if not, recording as `baseCommit` the merge-base of the fetched commit with the first of `<remote>/HEAD`, `<remote>/main`,
  `<remote>/master`, `main`, `master` that exists (else the fetched commit), so Cambios shows the whole MR; it shall refuse in-place repos
  and branches missing on that remote. One test holds a case per clause.
  Proof: src/main/workspaces.test.ts a workspace opens on an existing remote branch
- **W90** A review session shall be a workspace record with `mode: 'review'`, `branch` the MR's branch and path the
  repo's root: opening it runs no git command that changes a ref, the index or the working tree; it does not count
  for W7; removing it deletes its record and ends its tmux session without any git command.
  Proof: src/main/workspaces.test.ts a review session never touches git
- **W91** The Libretto panel's stage, documents, Cambios, diff, saves and QA shall treat a review session as having
  no workspace of their own (its folder is the person's copy), answering as for an unknown workspace.
  Proof: src/main/workspaces.test.ts a review session has no libretto panel of its own

### Cost per work (cost-per-work, 10 nov 2026)

- **W92** On every hook event whose payload's `transcript_path` is a string ending in `.jsonl`, the hook shall
  add that path as a line to `$ATRIL_HOME/transcripts/<session>` (W62's session name) when it is not there yet,
  and write nothing else from the payload; other events leave the file as it is.
  Proof: src/main/agent-hook-subagents.test.ts the hook keeps where the transcript is
- **W93** Main shall total a workspace's usage over its transcript and every `subagents/*.jsonl` beside it, counting each `message.id` once, as input, output, cache-write and cache-read tokens per model, and price each message with the dated table (cache write 1.25× that message's input price; cache read the published price or 0.1× input — Fable 5.2's published 0,20 included), where `claude-haiku-5-5` (or it plus `-YYYYMMDD`) uses 0,50 / 2,50 $ per million and cache read 0,05 for a message whose input, cache write and cache read add up to more than 100 000 tokens, and 0,10 / 0,50 with cache read 0,01 otherwise (exactly 100 000 is the short price); leaving the cost out for a model the table does not name (matching an exact id or the id plus `-YYYYMMDD`); lines that are not JSON or lack usage are skipped, and a line without `message.id` counts once; a later read covers only the bytes appended since the previous one; the table's date is 2026-11-11. One test holds a case per clause.
  Proof: src/main/cost.test.ts usage is totalled once per message and priced by model
  Proof: src/main/cost.test.ts haiku long prompts and fable cache use their prices
- **W94** A workspace's row title and its «Todos» card shall show no text with «$», «≈» or «tokens».
  Proof: src/renderer/cost.test.ts no workspace shows a cost
### History (work-history, 10 nov 2026)

- **W95** Atril shall record `createdAt` (epoch seconds) on every new workspace record, and when a workspace is
  removed successfully it shall append to `$ATRIL_HOME/history.jsonl` its branch, repo, Jira key, mode, Libretto
  change and stage at that moment, `createdAt` when present, `closedAt`, and its W93 total, keeping only the
  200 newest lines, written atomically and one write at a time; stage and change shall be read before the
  removal, the line appended only after it succeeds, a failed removal appending nothing and a failed append not
  failing the removal; review sessions shall append nothing. One test holds a case per clause.
  Proof: src/main/history.test.ts a removed workspace leaves one history line
- **W96** While history has lines or a work is `merged`, Trabajo shall show a «Terminados» section, folded by default (W28), its count the number of history lines plus the number of merged works, with the rows of all the merged works first (the 20-line cap is the history's only) and then the 20 newest history lines, each line with its branch, repo, stage, «duró» as «< 1 min» / «{m} min» / «{h} h {m} min» / «{d} d {h} h» when `createdAt` is known, no text with «$», «≈» or «tokens», and «hoy» or «hace {n} d» by calendar day; it shall update when main pushes a new line. One test holds a case per clause.
  Proof: src/renderer/history.test.ts merged works lead the Finished section and count with it
### First steps (first-run-setup, 10 nov 2026)

- **W97** While Trabajo has no workspace record (stopped ones included), the history (W96) is empty, `setupDismissed` is not set and the
  tutorial is not open, it shall show «Primeros pasos» with six steps — 1 «Herramientas listas»: git, tmux and claude without a doctor
  problem («Comprobando…» until the report arrives; while undone it names the missing ones and its button «Instalar lo que falta» asks for `missing`, then shows «Instalando en Terminal…» until the next report, or main's error; when the doctor itself failed its button is «Ver qué falta», which opens W32's list), 2 «Inicia sesión en Claude Code»: claude's `signedIn` (while claude is missing, «primero, las herramientas» and no button; unknown, «no puedo comprobarlo» and no button; no mark, text or button while the report has not arrived or the doctor failed; signed out, «Iniciar sesión» asks for `claude-login`, then shows «Sigue en Terminal…» until the next report, or main's error), 3 at least one repo, 4 a saved
  Jira token («opcional»), 5 a saved GitHub or GitLab token («opcional»), 6 «Nuevo trabajo» (a button, never
  marked) — each of 1–5 marked done from the live state, with a button where it is done while undone; the first undone step that is not optional has the only primary button; «Ya lo
  tengo» shall set `setupDismissed`, kept across restarts. Ceiling: two tests hold a case per clause.
  Proof: src/renderer/setup.test.ts a new person sees what is left to start
  Proof: src/renderer/setup.test.ts signing in ticks its step on the way back
### Packaging (package-and-sign, 10 nov 2026)

- **W98** The repository shall hold an `electron-builder.config.cjs` asking for `dmg` and `zip` for `arm64` with
  `appId`, `productName: Atril`, the icon `build/icon.icns`, `extraResources` copying `resources` flat into the
  resources dir, `asarUnpack` covering `node-pty`, `hardenedRuntime: true`, `entitlements` and
  `entitlementsInherit` at `build/entitlements.mac.plist` (holding `allow-jit`, `allow-unsigned-executable-memory`
  and `disable-library-validation`), `notarize: false`, and `identity` equal to `ATRIL_SIGN_IDENTITY` when set and
  `"-"` when not; `package.json` shall pin `electron-builder` to an exact version and its `dist` script shall run
  `node scripts/build-libretto-bin.mjs`, then `electron-vite build`, then `electron-builder` (W1140). One test holds a
  case per clause; it proves the config text, never a built app.
  Proof: src/main/packaging.test.ts the packaging config asks for a signed arm64 app
- **W99** When packaged, `resourcesDir()` shall return `process.resourcesPath`, and in dev the repo's `resources/`;
  and every file the main process joins onto `resourcesDir()` (`claude-hook.mjs`, `libretto/`), and every
  local module the hook imports (`summarise.mjs`, `branchsize.mjs`), shall exist in `resources/`, so the flat copy of W98 places it where it is looked for.
  Proof: src/main/paths.test.ts resources resolve packaged and in dev

### Libretto (libretto-view, 10 nov 2026)

- **W100** When Atril reads a repo's Libretto state, it shall return as the queue the folders under
  `.agents/changes/` whose `proposal.md` holds a line `Queued: YYYY-MM-DD` before its first `## ` heading, oldest
  first then by name, each with name, date, the first non-blank line under `## Reading` — or, when that section is
  empty, the first line of `## The ask, verbatim` without its `> ` — its whole request without the `> ` as `ask`, and `started: true` when a local branch
  `feat/<name>` exists; and every other folder as in flight with name and `readChecklist`'s closed, total and first
  open box (or none); and if the repo has no `.agents/changes/`, then it shall return `{ none: true }`.
  Proof: src/main/libretto.test.ts a repo's queue and work in flight are read from disk
- **W101** When the person queues an idea, Atril shall write `.agents/changes/<name>/proposal.md` with `# <name>`, `Tracker: none`, `Queued: <local date>`, `## The ask, verbatim` with every line of the text quoted, and `## Reading` holding the text's first line, the name taken from that line (lowercase, accents stripped, non-alphanumerics to one dash, no edge dashes, as many whole words as fit in 40 characters including a `-2`… suffix when taken — a first word longer than that is cut —, `idea` when empty), and commit only that file as `docs(queue): capture <name>`, leaving every other change in the repo uncommitted; if the text is blank or the repo has no `.agents/changes/`, then it shall write nothing; if the commit fails, then it shall remove the folder and return the error. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts queueing an idea writes and commits only its proposal
  Proof: src/main/libretto.test.ts a long idea name is cut between words
- **W102** When the person starts a queued idea, Atril shall open a workspace in that repo on branch `feat/<name>`,
  remove the `Queued:` line from that workspace's `proposal.md` and commit it there as `docs(queue): start <name>`,
  and send `/libretto:write-spec <name>` as the first message; if opening fails, then it shall return the error and
  commit nothing.
  Proof: src/main/libretto.test.ts starting a queued idea opens its work at write-spec
- **W103** The «Libretto» screen shall show, for the picked repo, the queue with «Empezar» per idea (or «Empezada · feat/<name>» when started), the work in flight with «{closed}/{total}» and its first open box or «Lista para aterrizar», a text box whose «Encolar» is disabled while blank, an error from queueing or starting under what caused it, and for `{ none: true }` «Este repo no usa Libretto» without the text box, followed by the line «Crea .agents/ con specs/, changes/ y lessons.md en la raíz del repo, sin hacer commit.» and an «Iniciar Libretto» button.
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the queue and queues an idea
  Proof: src/renderer/libretto.test.ts a repo without Libretto offers to start it
- **W104** The «Libretto» screen shall be reachable from the rail and from ⌘K, remember the last picked repo across
  restarts in the interface state, and read the state again on entering, on changing repo, after queueing or starting,
  and on «Actualizar».
  Proof: src/renderer/libretto.test.ts the Libretto screen is reachable and keeps its repo

### Question card (ask-card, 10 nov 2026)

- **W105** The question text and the enabled answer labels shall keep a contrast of at least 4.5:1 over `--ask-bg`
  in each of the original light, original dark, Grafito light and Grafito dark token sets.
  Proof: src/renderer/quickreplies.test.ts the question card reads in every theme

### Manage the queue (queue-manage, 10 nov 2026)

- **W106** When the person saves an edited idea, Atril shall rewrite only its `## The ask, verbatim` section with
  every line of the new text quoted, keep its name and `Queued:` line, and commit only that file as
  `docs(queue): edit <name>`, leaving every other change uncommitted; if the text is blank, the name is unsafe, or the
  idea has no `Queued:` line or already has its `feat/<name>` branch, then it shall write nothing and return an error.
  Proof: src/main/libretto.test.ts editing a queued idea commits only its proposal
- **W107** When the person confirms deleting a queued idea, Atril shall remove its folder (tracked and untracked
  files) and commit only that path as `docs(queue): drop <name>`, leaving every other change uncommitted; if the name
  is unsafe, or the idea has no `Queued:` line or already has its branch, then it shall remove nothing and return an
  error.
  Proof: src/main/libretto.test.ts deleting a queued idea commits only its removal
- **W108** When the person sends a queued idea to Jira with saved credentials and a board, Atril shall create one
  issue in that board's project with type «Task», or the first type whose `subtask` is false when the project has no
  «Task», summary the request's first line cut to 255 characters and description the whole request, then remove the
  idea as W107 with the message `docs(queue): <KEY> en Jira, <name>` and return the key; if Jira answers an error,
  then it shall remove nothing and return the error; if the removal fails after the issue exists, then it shall
  return both the key and the error. One test holds a case per clause.
  Proof: src/main/libretto.test.ts sending an idea to Jira creates one issue and drops the idea
- **W110** Each queued, not started idea in the Libretto screen shall offer «Editar» (a text box with its request,
  «Guardar» and «Cancelar»), «Borrar» (asking «¿Borrar {name}?» with «Sí» and «No» in the row, focus on «No») and,
  while Jira is saved with a board, «Pasar a Jira» (then «Creada {KEY}», and no second «Pasar a Jira» for it); that
  row's buttons shall be disabled while its request is pending; an error shall show in the row and keep the idea.
  Proof: src/renderer/libretto.test.ts a queued idea can be edited, deleted or sent to Jira
- **W111** The Libretto screen shall show the registered repos as buttons with their counts («{q} en cola · {f} en curso», «sin Libretto», or W1184's folder words), the picked one pressed, instead of a select; a one-line «Apunta una idea…» box with «Encolar» above the queue; and «En cola» and «En curso» with their counts.
  Proof: src/renderer/libretto.test.ts the Libretto screen shows each repo with its counts
### Quiet header (quiet-header, 11 nov 2026)

- **W112** While «Uno» shows a workspace, the work header shall show, after the name (under it below 1240 px), the work's repo id, then « · Revisión» («Review») for a review session, « · {model}» for a model other than `default` and « · Auto» for an automatic work, in that order, never the agent's name; beside the name the state's words and icon (no pill), and to the right one group with the Uno/Todos switch and an icon button named «Modo foco», titled «Modo foco (⌘⇧F)», `aria-pressed` while focus is on.
  Proof: src/renderer/projects.test.ts the header holds what left the row
### QA screen (qa-screen, 11 nov 2026)

- **W113** Atril shall show a «QA» screen in the rail between Libretto and Avisos and in ⌘K, opening on every test (W1511) or, on arriving from a notice, on its work; a work's view shall have a first card «Todas las pruebas», which goes back, and one per live workspace naming its chosen target («Chrome», «Safari», «Android», «iOS») or «sin detectar», the picked one pressed; for the picked workspace, its current change's criteria (each `- **ID**` line under `## Verification criteria`, id and text), each with «Pasa», «Falla» or «Sin probar» from the report (last entry per id; absent → «Sin probar») and a summary «{p} pasan · {f} fallan · {u} sin probar»; «Este trabajo no tiene criterios que probar» when there are none; «Todas las capturas», the 12 newest of its QA folder, each at most 2 MB, as data URLs; W123's tabs and W126's lines; and «Probar en vivo» or «Detener QA» as W84. One test holds a case per clause.
  Proof: src/renderer/qa-screen.test.ts the QA screen reports each criterion
- **W114** Main shall read `$ATRIL_HOME/qa/<id>/report.json` and answer only entries whose id is a criterion of the
  workspace's change, whose status is pass, fail or untested, with `note` and step texts cut to 400 characters, at
  most 30 steps, and `shot` kept only when it is a bare file name present in the workspace's QA folder, with the
  file's modification time; a missing, unreadable or malformed file shall answer no entries. One test holds a case per
  clause.
  Proof: src/main/qa-report.test.ts the qa report is read as untrusted data
- **W119** The QA prompt (W84) shall name the report's path and shape, list the change's criteria (id and text), and
  ask the agent to rewrite the whole file after each criterion.
  Proof: src/main/qa-report.test.ts the qa prompt asks for a report per criterion
- **W115** When the person presses «Ver cómo» on a criterion with steps, Atril shall open a modal with its steps (text
  and duration when known), the failing step marked when the status is fail, and its screenshots as data URLs (W113's
  limits) in a strip, the chosen one large; Escape or «Cerrar» closes it and returns focus.
  Proof: src/renderer/qa-screen.test.ts a criterion shows how it was tested
- **W116** When the person presses «Probar este» or «Reprobar todo», main shall type into the live QA pane «Prueba
  solo el criterio {id}: {texto}. Actualiza report.json.» or «Prueba otra vez todos los criterios y actualiza
  report.json.» then Enter, or, with no QA pane, launch QA (W84) with that request appended to its prompt; if W84
  refuses, its error shall show under the button and nothing shall read «Probando…»; otherwise the criterion (or all)
  shall read «Probando…» until the report brings an entry for it written after the request, the QA pane dies, or 5
  minutes pass (then its previous status). One test holds a case per clause.
  Proof: src/main/qa-report.test.ts testing one criterion asks the qa agent for just that
- **W117** When the person presses «Marcar como bug» on a failed criterion, Atril shall open a form prefilled with a
  title «QA {branch}: {note}», the steps, the environment (target platform and folder, branch, head commit) and the criterion, all editable.
  Proof: src/renderer/qa-screen.test.ts a failed criterion becomes a bug
- **W118** In that form, «Crear en Jira» (only while Jira is saved with a board) shall create one issue with the
  title and the rest as description through the same creation W108 uses, and show «Creada {KEY}»; «Pasar al agente
  del trabajo» shall paste the form into the workspace's agent pane as one bracketed paste, then Enter; either error
  shall show in the form and keep it open. One test holds a case per clause.
  Proof: src/main/qa-report.test.ts a bug goes to jira or to the agent once

### QA: where to test (qa-targets, 11 nov 2026)

- **W120** Main shall list a workspace's QA targets by running W83 on its folder and on every subfolder up to two levels deep (skipping `node_modules`, `Pods`, `build`, `dist`, `vendor` and names starting with `.`, at most 200 folders read), never descending into a folder that classified (its `android/` and `ios/` belong to it), turning each classified folder into targets: web → `chrome` and `safari`; android → `android`; ios → `ios`; expo → `android` and `ios`; react-native and flutter → `android` if it has `android/`, `ios` if it has `ios/`; each with its folder relative to the repo (`''` for the root), W83's command, and a one-line reason naming the file that decided it (e.g. «Hay un package.json con el script dev»); root first, then by folder path; two targets with the same platform and folder count once.
  Proof: src/main/qa-targets.test.ts targets come from the root and two levels down with their reason
- **W121** Where the repo holds `.atril/qa.json` with `{"targets":[{"platform","dir","command"}]}`, main shall use its valid entries instead of the detected ones (platform one of the four, `dir` relative with no `..` segment and an existing folder, `command` a string of at most 200 characters), each with the reason «Lo dice .atril/qa.json»; if the file exists and no entry is valid, then main shall use the detected targets and add the line «.atril/qa.json no se entiende: uso lo que detecto».
  Proof: src/main/qa-targets.test.ts qa.json replaces detection only with valid entries
- **W122** When the person saves «Elegir a mano» (platform, folder, command), main shall add that target to the repo's entry in `$ATRIL_HOME/qa-targets.json` (temporary file and rename) with the reason «Lo elegiste a mano», listed after the detected ones or the `.atril/qa.json` ones, and «Quitar» on it shall remove it; a target with an unknown platform, a `dir` with `..` or a missing folder, or an empty command shall be refused with a sentence saying which.
  Proof: src/main/qa-targets.test.ts manual targets are kept per repo and validated
- **W123** While a workspace has a target, its QA card shall show the chosen target's reason under the target, W121's line when there is one, and «Quitar» beside the reason of a manual target; while it has more than one, it shall show one tab per target («Chrome», «Safari», «Android», «iOS», with the folder after a «·» when it is not the root); pressing a tab shall save it as the repo's chosen target in `qa-targets.json`, a later card of that repo shall open on it, and «Probar en vivo» shall launch that target.
  Proof: src/renderer/qa-screen.test.ts targets show as tabs remembered per repo
- **W124** When QA launches on android or ios, main shall reserve the first of the person's devices (android: `emulator -list-avds`; ios: available iPhone simulators from `xcrun simctl list devices available -j`) not held in `$ATRIL_HOME/qa/devices.json` by another workspace whose QA pane lives, write `{device: workspaceId}` there, and name that device in the prompt (`emulator -avd <name>` or `xcrun simctl boot <udid>`); a hold whose pane no longer lives counts as free; when two workspaces launch at once with one free device, one shall get it and the other shall answer W125's «every device held».
  Proof: src/main/qa.test.ts each live qa gets its own device
- **W125** If QA cannot launch, then main shall answer the first problem in this order, with what happened, what the person cannot do, one fix and the technical detail (every missing tool named there), and start nothing: no target → «Elegir a mano» (handled by the window alone); no `node` → «Instalar Node» (Terminal with `brew install node`); android with no `adb` or `emulator` → «Instalar Android Studio» (`https://developer.android.com/studio`); android with no AVD → «Crear un Pixel 8» (Terminal with `sdkmanager "system-images;android-35;google_apis;arm64-v8a" && avdmanager create avd -n Pixel_8 -k "system-images;android-35;google_apis;arm64-v8a" -d pixel_8`); ios with no `xcrun` or no `mcpbridge` (`xcrun --find mcpbridge` fails) → «Actualizar Xcode» (`macappstore://apps.apple.com/app/id497799835`); ios with no available iPhone simulator → «Abrir Xcode» (`open -a Xcode`); every device held → «Ver el otro QA» (opens the workspace holding the first device of the list). A missing Chrome or Playwright WebKit is not a launch problem: the agent meets it. The window shall send only the fix's name and the workspace id, and main shall refuse a name it does not know (`pick-manual` included). One test holds a case per problem.
  Proof: src/main/qa.test.ts every launch problem comes with its fix
- **W126** When launch answers a problem, the QA card shall show its what and cannot in words, a button with the fix and «Ver detalle» folded with the technical detail, with no raw error elsewhere; a workspace with no target shall read «No sé cómo abrir este proyecto», the line «Busqué package.json con dev, start o preview, app.json de Expo, pubspec.yaml, settings.gradle, .xcodeproj o Package.swift, en la raíz y dos niveles», and «Elegir a mano».
  Proof: src/renderer/qa-screen.test.ts a launch problem shows its fix and detail folded

### Clear errors (plain-errors, 11 nov 2026)

- **W127** If a tool's version command has not finished after 5 s, then the doctor shall kill it and report that tool with the problem «no responde en 5 s» and its install command, and the other tools as they answered; the kill is the runner's `timeoutMs` (SIGKILL, code 124).
  Proof: src/main/doctor.test.ts a hung tool is reported after 5 s

### Shell PATH (login-path, 11 nov 2026)

- **W128** When Atril starts, main shall set its PATH, before the doctor or any agent runs, to the PATH printed by the person's `$SHELL -ilc` between two markers, then `~/.local/bin`, `/opt/homebrew/bin`, `/usr/local/bin` and the PATH it was launched with, each folder once, in that order; if the shell fails, prints no markers or has not answered in 3 s, then the same list without the shell's part. Then W1141 puts the bundled Libretto folder in front when it exists.
  Proof: src/main/login-path.test.ts the shell's path comes first and nothing repeats
  Proof: src/main/login-path.test.ts a silent or slow shell still adds the usual folders
### Copy with changes (dirty-copy, 11 nov 2026)

- **W129** When opening is asked with `worktree: true`, Atril shall open that workspace as a worktree even for an `in-place` repo, leave the main checkout's branch and files as they were, and keep the repo's mode.
  Proof: src/main/workspaces.test.ts worktree this time leaves the dirty copy alone
- **W130** When the new-work or the start dialog gets an error with a `fix`, it shall show it as a problem titled with main's sentence, «No he creado el trabajo.» under it, the detail folded and a button by its `fix`: «Usar un worktree esta vez» asks to open the same repo, branch, model, effort, text and mode with `worktree: true`; «Abrir en Terminal» asks main to open Terminal for that repo.
  Proof: src/renderer/newwork.test.ts a dirty copy offers a worktree this time
  Proof: src/renderer/newwork.test.ts a blank dirty retry opens plain claude in a worktree
  Proof: src/renderer/newwork.test.ts a git failure offers terminal for the repo
### Open and close without raw errors (ws-errors, 11 nov 2026)

- **W131** If a git step or tmux fails while opening a workspace, then Atril shall create no record and answer one sentence per step — reading the repo's state: «No puedo leer el estado de git de {repo}.»; switching the copy: «git no me deja pasar tu copia a {branch}.»; fetching: «No he podido traer {branch} de {remote}.»; adding the worktree when its stderr matches `/already (checked out|used by worktree)/` (git's own wording; Atril runs git with its default English messages): «La rama {branch} ya está abierta en otra carpeta.», otherwise «git no ha podido crear la carpeta del trabajo.»; starting tmux: «tmux no ha podido arrancar el agente.» — with the command's stderr (or the thrown message) as `detail`, never inside the sentence, and `fix: 'terminal'` with the repo id.
  Proof: src/main/workspaces.test.ts a failing step when opening says which and folds its output
- **W132** If closing a workspace is refused before anything runs, then Atril shall change nothing and answer — the repo gone: W1185, checked first; the in-place copy on another branch: «Tu copia está en {current}, no en {branch}: vuelve a {branch} antes de cerrar.» with `fix: 'terminal'`; the workspace folder missing: «La carpeta de {branch} ya no existe.» with `fix: 'forget'`; `git status` failing on a folder that exists: «No puedo leer el estado de git de {branch}.» with its stderr as `detail` and `fix: 'terminal'`. If a git step fails after the agent's session was ended (`git switch` back, `git worktree remove`), then it shall keep the record and answer «git no ha podido cerrar {branch}; su agente ya está parado.» with its stderr as `detail` and `fix: 'terminal'`. Stderr never appears in a sentence. Ceiling: one test holds a case per clause.
  Proof: src/main/workspaces.test.ts close refusals say what and how to get past
- **W133** When forgetting a workspace is asked by id, Atril shall end its tmux session, drop its record and Atril's own files for it by session name (as W60, W65 and W92) — never the work's folder —, run no git command other than `git worktree unlock <folder>` then `git worktree prune` in the repo for a worktree record, and write no history line; an unknown id answers «Ese trabajo ya no existe».
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git
- **W134** When the window asks to open Terminal for a repo id or a workspace id, main shall look the folder up in its own records and open Terminal there running `git status`, with the folder single-quoted (a `'` inside becomes `'\''`), so a path with `'`, `"` or `\` reaches `cd` whole; an id it does not know answers an error and opens nothing.
  Proof: src/main/workspaces.test.ts terminal opens only a known folder, quoted
- **W135** When a close is refused, the workspace row shall show it as a problem whose title is main's sentence, with «{branch} sigue en la lista.» under it, the button «Abrir en Terminal» or «Quitar de la lista igualmente» by its `fix`, the detail folded, and a «Cerrar aviso» button that hides it.
  Proof: src/renderer/closework.test.ts a refused close shows its fix and can be dismissed
- **W136** While a workspace's session is alive (its `alive` field from the workspace list), «Cerrar trabajo…» shall first ask in its row «¿Cerrar {branch}? Su agente se para y el trabajo pasa a Terminados.» with «Cerrar» and «Cancelar», and close only on «Cerrar»; a stopped workspace's «Cerrar trabajo» closes on the first click. When that question is answered or cancelled, the window shall go on as it was: only the question leaves (PR #96, landed without its sentence).
  Proof: src/renderer/closework.test.ts closing a live agent asks first
### Model and effort (model-pick, 11 nov 2026)

- **W137** When a workspace opens from «Nuevo trabajo» or «Empezar» with an effort of `low`, `medium`, `high`, `xhigh` or `max`, the agent command shall carry `--effort <level>` before the prompt and the record shall keep `effort`; with `default` or no effort the command has no `--effort` and the record has no `effort` field; any other value is refused in main with ««{effort}» no es un esfuerzo disponible» before anything runs. (What «Empezar» shows is W766's.)
  Proof: src/main/agent.test.ts effort reaches the command only from the list
  Proof: src/main/jira/start.test.ts an unknown effort is refused before anything runs
- **W138** The suggestion shall come from the task text in «Nuevo trabajo», or the Jira summary and type in «Empezar», matched case-insensitively: a Jira type Bug, or a word starting with `arregl`, `fallo`, `error`, `bug`, `fix`, `typo`, `corrige` or `errata`, gives `sonnet` with `medium` and «Un arreglo acotado: Sonnet lo hace bien a mitad de precio que Opus.»; else a word starting with `refactor`, `migra`, `arquitectura`, `reescrib` or `rediseñ` gives `opus` with `high` and «Un cambio grande: mejor Opus con más esfuerzo.»; else none. A missing Jira type counts as not Bug. («fixture» counts as a fix: the rule is a hint, not a classifier.)
  Proof: src/renderer/inbox/suggest.test.ts the rules pick model and effort with their reason
- **W139** While a dialog has a suggestion and the chosen model or the chosen effort differs from it, the dialog shall show «Sugerido: {model} · {effort}» with its reason and a «Usar» button that sets both; with no suggestion, or both already equal, nothing shows; the dialog never changes the model or effort by itself.
  Proof: src/renderer/newwork.test.ts a suggestion is shown and used only on click
  Proof: src/renderer/inbox/start.test.ts the start dialog suggests from the jira type

### Reopen (reopen-work, 11 nov 2026)

- **W141** When reopening a workspace is asked by id while its agent is stopped — no session, or a session whose recorded pane is dead (W16), which is ended first — and its folder exists, Atril shall start a tmux session with the same name in that folder running `agentArgv` with the record's model and effort, plus `--continue` only when a transcript is recorded for it (`transcripts/<session>`), leaving its auto marker as it is, store the new pane id and `openedAt` (the time of this start in epoch milliseconds, different from the record's previous one), and answer the workspace as alive; with `more: true` the effort goes one level up (none or `medium` → `high`, `low` → `medium`, `high` → `xhigh`) and is stored.
  Proof: src/main/workspaces.test.ts a stopped work reopens where it was
- **W142** If reopening is asked for an unknown id, a workspace whose agent is not stopped, a folder that no longer exists, or `more: true` at `xhigh` or `max`, then Atril shall start nothing and answer — «Ese trabajo ya no existe», «Este trabajo ya está abierto.», «La carpeta de {branch} ya no existe.» with `fix: 'forget'`, «Ya está en el esfuerzo más alto.»; if tmux fails to start, it shall end any half-made session and answer «tmux no ha podido arrancar el agente.» with the message as `detail` and `fix: 'terminal'`.
  Proof: src/main/workspaces.test.ts reopening refuses what it cannot do
- **W143** While the selected workspace's agent is stopped (dead session, or dead pane: the bar then sits above the terminal), the centre shall show «{branch} está parado: su sesión de tmux ya no existe (un reinicio o tmux cerrado).», «Su agente no sigue hasta que lo vuelvas a abrir.», a «Volver a abrir» button and, below `xhigh` and `max`, «Seguir con más esfuerzo»; the terminal tip shall not show; both buttons are disabled while a reopen runs, so a second click sends nothing; a refusal shows with `Problem`, its button as in W135.
  Proof: src/renderer/reopen.test.ts a stopped work offers to reopen
- **W149** If the terminal's tmux client has exited or its descriptor is closed, then typing, resizing or detaching that terminal shall do nothing and never throw, and an exited client shall be forgotten so nothing more is sent to it.
  Proof: src/main/pty.test.ts a dead terminal client never throws

### Damaged state files (state-files, 11 nov 2026)

- **W144** If `workspaces.json` exists but cannot be read, is not JSON, its `workspaces` is not an array, or an entry lacks a string `id`, `path`, `branch` or `session`, then every path that writes it — opening, closing, forgetting, reopening, pausing and any other — shall create, delete or write nothing and answer «No puedo leer workspaces.json: está dañado. No abro ni cierro trabajos hasta que se arregle.» with the error (code or parse message) as `detail` and `fix: 'reveal'`; a missing file still reads as empty.
  Proof: src/main/state.test.ts a damaged workspaces list blocks every change and writes nothing
- **W148** If `repos.json` exists but cannot be read, is not JSON, its `repos` is not an array, or an entry lacks a string `id` or `path`, then opening a workspace, adding a repo, changing a repo's mode and every other path that writes it shall create, delete or write nothing and answer «No puedo leer repos.json: está dañado. No puedo usar ni cambiar tus repos hasta que se arregle.» with the error as `detail` and `fix: 'reveal'`; a missing file still reads as empty.
  Proof: src/main/state.test.ts a damaged repos list blocks every change and writes nothing
- **W145** While `workspaces.json` is damaged, the status poll and the workspace list shall not raise unhandled rejections, and the sidebar shall show W144's sentence, «Tus agentes siguen en tmux, pero no puedo enseñártelos.» and «Mostrar en Finder» above the projects, whose groups shall then show no «No tasks yet». A damaged `repos.json` alone leaves the works listed, each under its repo id.
  Proof: src/main/status.test.ts a damaged list does not break the poll
  Proof: src/renderer/statefiles.test.ts a damaged list shows its problem instead of the empty state
- **W146** If the `mkdir` of the worktree's parent folder (before `git worktree add`) fails with `EACCES`, `EPERM` or `EROFS`, then opening shall answer «No puedo escribir en la carpeta de Atril ({home}).» with the code as `detail` and `fix: 'reveal'`, with nothing to undo; if writing the record fails after the session started, it shall end the session, remove the worktree it made and delete the branch it made, and answer the same sentence for those codes, or «No he podido guardar el trabajo.» for any other, with the code as `detail`.
  Proof: src/main/workspaces.test.ts a read-only atril home undoes the open and says so
- **W147** When the window asks to reveal `workspaces` or `repos`, main shall show that file (or Atril's folder if it is missing) in Finder; any other name reveals nothing. A problem with `fix: 'reveal'` shows «Mostrar en Finder» in the workspace row (as W135), the new-work and start dialogs (as W130) and the sidebar.
  Proof: src/main/state.test.ts reveal shows only the state files
  Proof: src/renderer/statefiles.test.ts a damaged list shows its problem instead of the empty state

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- **W150** When a request to Jira, GitHub or GitLab gets an HTTP error or throws, `net-problem` shall answer one sentence naming the service — 401: «{service} ha rechazado tu token.»; 403: «{service} no te deja ver esto con ese token.»; 404: «{service} no encuentra esa dirección.»; 429: «{service} pide esperar: demasiadas consultas.»; 500–599: «{service} está fallando ahora mismo.»; any other status: «{service} ha contestado algo que no esperaba.»; a thrown `ENOTFOUND` or `EAI_AGAIN`: «No encuentro {service}.»; a certificate code (as S32): «El certificado de {service} no es válido.»; a timeout: «{service} no ha respondido a tiempo.»; a `SyntaxError` (a body that is not JSON): «{service} ha contestado algo que no entiendo.»; anything else: «No llego a {service}: ¿hay conexión?» — with `detail` `HTTP <n>` or the code (from `err.cause.code` when it matches `^[A-Z0-9_]+$`, else the exception's name), and `fix: 'settings'` for 401, 403, 404, a host not found and a certificate code (the person fixes the token or the address), `fix: 'retry'` otherwise. No sentence contains a status number or an exception name.
  Proof: src/main/net-problem.test.ts each status and network cause has its sentence and fix

### Libretto models (libretto-models, 11 nov 2026)

- **W151** When Libretto is bundled, every agent whose file name (without `.md`) is in Atril's list (`converge-reader`, `review-lens-reliability`, `review-lens-security`, `spec-reviewer`, `work-reviewer`) and whose leading `---` frontmatter has no line starting with `model:` shall get `model: sonnet` as the frontmatter's last line; an agent that has one keeps it.
  Proof: scripts/libretto-models.test.ts reviewers get sonnet unless libretto chose
- **W153** Any agent outside the list, or without a leading frontmatter, shall be left byte-for-byte as it was, and running the function a second time shall change nothing.
  Proof: scripts/libretto-models.test.ts other agents and a second run change nothing
- **W152** The committed copy in `resources/libretto/agents/` shall be that function's output over the `171db90` copy: the five listed agents carry `model: sonnet`, `review-lens-design` keeps `sonnet`, `review-lens-intent` and `review-lens-tests` keep `haiku`, and `spec-writer` has no `model:` line — read from the files themselves.
  Proof: src/main/packaging.test.ts bundled reviewers run on sonnet

### Broken repos (repo-gone, 11 nov 2026)

- **W154** The repo list shall give each repo `health`: `missing` when its folder does not exist, `not-git` when `git -C <path> rev-parse --git-dir` fails with «not a git repository» in its stderr, `ok` otherwise (git itself failing leaves `ok`: W156 says it when git is used).
  Proof: src/main/repos.test.ts each repo says whether its folder is there and is git
- **W155** If opening a workspace is asked on a repo whose health is `missing` or `not-git`, then Atril shall answer «La carpeta de {repo} ya no existe ({path}).» or «La carpeta de {repo} no es un repo de git ({path}).» with `fix: 'settings'` before any git command that writes or any tmux command.
  Proof: src/main/workspaces.test.ts a missing or non-git repo is refused with its fix
- **W156** If any git command run while opening or closing a workspace exits 127 or has «xcode-select» in its stderr, then Atril shall answer «git no funciona en este Mac.» with that stderr as `detail` and `fix: 'git'` instead of that step's W6, W131 or W132 sentence, having changed nothing that step had not already changed.
  Proof: src/main/workspaces.test.ts a broken git is never blamed on the branch name
- **W159** Wherever a workspace problem shows its fix — the workspace row, the new-work and start dialogs, the reopen bar and the sidebar — `fix: 'settings'` shall show «Abrir Ajustes» and open Ajustes, and `fix: 'git'` shall show «Instalar herramientas de Xcode» and run W70's install for git.
  Proof: src/renderer/newwork.test.ts settings and git fixes do what they say
- **W157** When the person asks to remove a repo by id, Atril shall drop it from `repos.json` and leave its folder, its branches and its remembered Jira mapping untouched (a mapping to a removed id reads as no repo remembered); while a workspace of that repo is in the list it shall refuse with «{repo} tiene trabajos abiertos: ciérralos antes.», and while `workspaces.json` is damaged with W144's sentence; either refusal changes nothing.
  Proof: src/main/repos.test.ts removing a repo forgets it and never touches the folder
- **W158** When the person picks a new folder for a repo by id, Atril shall store the folder's git top level as that repo's path keeping its id and mode; it shall refuse with S13's sentence if the folder is not a git repository, and with «Esa carpeta ya es el repo {id}.» if another repo already has that path; either refusal, or a cancelled picker, changes nothing.
  Proof: src/main/repos.test.ts a repo can be pointed at its new folder

### Terminal that will not attach (term-attach, 11 nov 2026)

- **W160** When `atril:term:attach` is asked, main shall answer `{ ok: true }` once the tmux client started, `{ ok: false }` for an unknown or not-alive workspace, and, if starting the client throws, `{ error: «No he podido abrir la terminal de {branch}.», detail }` with the thrown message as `detail`, keeping no client for that workspace; it never rejects.
  Proof: src/main/pty.test.ts a client that cannot start answers an error and keeps nothing
- **W161** When the terminal gets that error for the workspace it is showing, it shall show over the empty terminal a problem titled with the `error` field, «Tu agente sigue en tmux: solo falla esta vista.» under it and the detail folded; an answer for a workspace no longer shown is dropped.
  Proof: src/renderer/terminal.test.ts a terminal that cannot attach says so
- **W162** «Volver a intentar» shall ask to attach again with the terminal's current size; on `{ ok: true }` the problem goes, and on another error it is replaced by the new one.
  Proof: src/renderer/terminal.test.ts retrying hides the problem or shows the new one

### Faster panel (fast-panel, 11 nov 2026)

- **W163** The status poll and `listWorkspaces` shall read tmux through one shared snapshot (`tmux list-panes -a` with session name, pane id and dead flag), taken at most once per second, so a status tick costs one tmux command whatever the number of works; creating, killing or respawning a session drops the snapshot, and decisions that act — sending a reply or keys, pausing, reopening — ask tmux directly instead.
  Proof: src/main/status.test.ts one tmux call per tick whatever the number of works
  Proof: src/main/tmux.test.ts the snapshot is shared for a second and dropped by any session change
- **W164** State-folder events (status) and activity-file events (activity) shall refresh 200 ms after the last event of a burst, and at least once per second while events keep coming.
  Proof: src/main/status.test.ts a burst of hook writes refreshes once
  Proof: src/main/activity.test.ts a burst of activity writes refreshes once

### Grafito: needs you (grafito-you, 11 nov 2026)

- **W165** Where the palette is Grafito, in both themes, the «trabajando» label's `--working` shall be a neutral (OKLCH chroma below 0.03) while `--run` (unread dots, selection, current step) and `--you`/`--you-text` keep the accent, so a working row and a needs-you row never share a colour.
  Proof: src/renderer/theme.test.ts grafito tells needs-you from working

### Collision radar (radar, 11 nov 2026)

- **W166** Main shall answer, for every workspace record that is neither a review nor `merged` (W308), the other such records of the same repo that change at least one of the same files against W303's base (committed or not) or own at least one of the same criterion ids (W310), as `{ id, branch, files, ids }` with repo-relative files sorted; records of different repos never collide, and a record sharing no file and no id gets an empty list.
  Proof: src/main/radar.test.ts two works on one file collide and nothing else does
- **W167** While nothing counted (F46) changed in any workspace, asking the radar again within 30 s of the last computation shall run no process; after that, each workspace computes again at most once per 30 s.
  Proof: src/main/radar.test.ts the radar costs nothing while nothing changes
- **W168** The header of a work whose collisions share files shall show, in the secondary grey, «Clashes in {file} · {branch}» for the first collision with files, with the last «/» segment of its first file and of its branch, or «Clashes in {file} +{n} · {branch}» where n is the total of files across all its collisions minus one, with every «{branch}: {file}», both whole, as the line's title; without shared files it shows no such line. The window asks the radar every 10 s.
  Proof: src/renderer/radar.test.ts a colliding work says with whom and where
  Proof: src/renderer/radar.test.ts a work without collisions shows nothing new
### Lessons for every agent (lessons-first, 11 nov 2026)

- **W169** `agentArgv({ lessons: true })` shall add `--append-system-prompt` with «Este repo guarda en .agents/lessons.md los errores que ya se pagaron aquí. Léelo antes de empezar y no los repitas.» before the prompt, and nothing without it.
  Proof: src/main/agent.test.ts lessons are pointed out only when the repo keeps them
- **W175** When a workspace's agent starts or is reopened, it shall get `lessons: true` exactly when, in the workspace's folder, `.agents` is a real directory and `.agents/lessons.md` a regular file (`lstat`, no links); the QA agent never gets it.
  Proof: src/main/workspaces.test.ts a new or reopened work is told about lessons only with a real file
### Where it gets stuck (stuck, 11 nov 2026)

- **W172** When a workspace with a Libretto change is closed, its history line shall carry `steps` in seconds from the branch's commits to that change's `proposal.md` (`<baseCommit>..HEAD`, oldest first): `spec` from the record's `createdAt` to the first commit whose file has a `## Verification criteria` section; `plan` from there to the first commit whose file has a box under `## Checklist`; `construir` from there to the last commit that raises the count of closed boxes; `cierre` from the last of those marks that exists to the moment of closing. A step is left out when either of its ends is missing (no `createdAt`, no such commit); a step of 0 is kept; none is ever negative.
  Proof: src/main/history.test.ts a closed work records the time of each step
  Proof: src/main/history.test.ts missing marks leave their steps out
- **W173** Terminados shall show, under each history line with steps, its steps in order as «Spec {d} · Plan {d} · Construir {d} · Cierre {d}» (only those it has), with {d} as «<1 min», «{n} min», «{n} h» or «{n} d»; and, above the history lines (after any merged works' rows), when at least three of the 20 newest history lines have steps, «Donde más tiempo se va: {step} (mediana {d})» for the step with the highest median over the lines that have it (an even count takes the mean of the two middle values; a tie goes to the earlier step).
  Proof: src/renderer/history.test.ts merged works lead the Finished section and count with it
### QA on the MR (qa-to-mr, 11 nov 2026)

- **W170** When «Publicar en la MR» is pressed for a workspace that has its MR (Decision log), main shall post one general comment on that MR: «Pruebas en vivo con Atril · {target}» (or without « · {target}» when there is none), one line per criterion «{Pasa|Falla|Sin probar} · {criterion text}», each failing one followed by a quoted line (`> `) with its note or else its last step, and «Las capturas están en Atril.» — all in the app's language; the screen then shows «Publicado en la MR» with a link to the MR and the button becomes «Publicar de nuevo».
  Proof: src/main/qa-publish.test.ts the qa summary reaches the mr as one comment
- **W174** The QA screen shall ask main (`atril:qa:mrFor(id)`) which MR the workspace has, by the Decision log's rule, listing MRs itself when its last list is older than 60 s.
  Proof: src/main/qa-publish.test.ts the work's own mr is found by repo and branch
- **W171** While the workspace has no MR, the QA screen shall show «Abre la MR para poder publicar aquí la QA.» instead of the button; while a post runs the button is disabled, so a second press sends nothing; if posting fails, it shall show the W150 problem with its button and post nothing more.
  Proof: src/renderer/qa-publish.test.ts without an mr the button is not offered and a failure says why

### Notifications (main) (notify-core, 12 nov 2026)

- **W176** While a session stays in `needs-you`, when its state file's text changes from one starting «Claude dice: » to one starting «Te pregunta: », Atril shall add one new `ask` notice with the new text, once per such change. (Bug 3.)
  Proof: src/main/status.test.ts a question after an end of turn notifies again
- **W177** Main shall build each Mac notification as: for `ask` «{work} te pregunta» with the question after «Te pregunta: » as body (else «Claude te necesita»); `done` «{work} ha terminado su turno» with the hook text; `stuck` «{work} está atascado» with its text localised as an activity line and no reply field; `stopped` «{work} se ha parado» / «Su terminal se ha cerrado.»; `idle` «{work} te espera» / «Desde hace {m} min. Solo te lo recuerdo una vez.»; `qa` «QA terminada en {work}» / W181's count; `radar` «Dos trabajos tocan lo mismo» / W182's sentence; `review` «Te piden revisión», `comment` «Comentario nuevo en tu MR», `ci` «La CI falla en tu MR», `cipass` «La CI vuelve a pasar», `merged` «MR fusionada», `closed` «MR cerrada», `gone` «Ya no está abierta», `following` «MR nueva en lo que sigues», `opened` «Has abierto una MR», each with the MR title as body; `quota` W183's text. `{work}` is the record's `jiraKey`, else its branch; a work's notification carries its repo's name as subtitle; none is titled «Atril». (Bug 7.)
  Proof: src/main/notify.test.ts every type is titled by what it is about
- **W178** When a workspace's agent state goes from `working`, `needs-you` or `paused` to `stopped` after the first pass, Atril shall add one `stopped` notice for it; a workspace Atril is closing (between «Cerrar» and its record's removal) shall not count.
  Proof: src/main/status.test.ts an agent that stops is a notice
  Proof: src/main/status.test.ts closing a work from Atril is not a stop
- **W179** If two or more workspaces stop in the same refresh pass, then the Mac shall get one notification «{n} trabajos se han parado» with their names as body («A, B y C»), while Avisos keeps one `stopped` notice per workspace.
  Proof: src/main/status.test.ts several stops in one pass are one Mac notice
- **W180** When a workspace has been in `needs-you` for `idleMinutes` (V7) by main's clock since main saw it enter, Atril shall add one `idle` notice for it, once per entry; changing `idleMinutes` applies to waits in progress; a workspace that left `needs-you` before then gets none. The clock is main's memory: a workspace already in `needs-you` when Atril starts counts from that start.
  Proof: src/main/status.test.ts a long wait reminds you once
- **W181** When, after `launchQa` for a workspace, its `report.json`, modified after that launch, first holds every criterion of its change with status `pass` or `fail`, Atril shall add one `qa` notice with body «{p} pasan, {f} fallan.» (singular «1 pasa», «1 falla»); a later report change in the same run adds none; the next `launchQa` arms it again; a change with no criteria adds none; restarting Atril disarms it.
  Proof: src/main/qa-report.test.ts a finished QA run is one notice
- **W182** When a radar answer (W166) shows two workspaces sharing a file that the previous answer did not show them sharing, Atril shall add one `radar` notice per pair with body «{a} y {b} tocan {file}» for the first new file in sort order, plus « y {n} más» when there are more new ones; the first answer after start only sets the baseline; a file already shared never notifies again while it stays shared.
  Proof: src/main/radar.test.ts a new shared file is one notice per pair
- **W183** When a usage reading shows the five-hour or the seven-day window at 80 % or more and the previous reading of that window (same `resetsAt`) was below 80 %, Atril shall add one `quota` notice titled «Cuota de Claude al 80 %» with body «5 h al {pct} % · se reinicia a las {HH:MM}» or «7 días al {pct} % · se reinicia el {día}»; at most one per window per `resetsAt`; the first reading after start only sets the baseline; a reading with an error adds nothing.
  Proof: src/main/usage.test.ts the quota crossing 80 percent is one notice
- **W184** When an URL leaves Mías (V1), main shall ask its forge once — GitHub `GET /repos/{owner}/{repo}/pulls/{n}`, GitLab `GET /projects/{id}/merge_requests/{iid}` with `{id}` the URL's project path, encoded — and answer `merged` (GitHub `merged: true`, GitLab `state: merged`), `closed` (otherwise closed) or nothing (open, error, timeout of 10 s, no token); at most 10 such requests per listing, the rest answering nothing.
  Proof: src/main/forge/outcome.test.ts a vanished MR is merged, closed or unknown
- **W185** Main shall list MRs every 5 min when the latest listing (`lastMrs`, written by the window's listings and by main's) is older than 5 min or there is none, whether or not a window exists, feeding Avisos as the window's listings do; with no forge connected it shall not list. (Bug 10.)
  Proof: src/main/mrpoll.test.ts main lists when nobody has for five minutes
- **W186** A `ci` Mac notification shall carry the action «Arreglar con Claude»; choosing it shall bring Atril to the front on that MR's view and start M30's fix there, whose result and errors show as M30 says; clicking the notification opens the MR view.
  Proof: src/main/notify.test.ts ci offers to fix it with Claude
- **W187** A `merged` or `closed` Mac notification whose MR branch matches a non-review workspace of the same repo shall carry the action «Cerrar su trabajo»; choosing it shall bring Atril to the front with that workspace's close confirmation (W136) open; without a match it carries no action; clicking opens the MR in its forge.
  Proof: src/main/notify.test.ts a merged MR offers to close its work
- **W188** A `stopped` Mac notification for one workspace shall carry the action «Reabrir», which reopens it as W141 says (`reopenWorkspace`), a refusal (W142) showing as a Mac notification with its sentence; clicking opens its workspace.
  Proof: src/main/notify.test.ts a stopped agent offers to reopen
- **W189** While «Agrupar» is on, when a Mac notification is due less than 120 s after the last one shown, main shall hold it; 120 s after that last one, a single held notice shall show as itself and two or more as one notification «{n} agentes te necesitan» (all from workspaces) or «{n} avisos nuevos» (otherwise), body the first three names or titles; W179's notification counts as one slot and, if held, its notices join the group one by one; at release each held notice is routed again (V10) and only those still `mac` show; with none left, nothing shows. The joined «A, B y C» list ends with « y {k} más»; clicking it opens Avisos. While «Agrupar» is off, each shows at once.
  Proof: src/main/notify.test.ts grouping lets one notice through every two minutes
- **W190** While quiet hours are on, `inQuiet(now, quiet)` shall be true when `now`'s weekday is in `days`, or when its local time is in `[from, to)` — wrapping past midnight when `from` > `to`, empty when `from` = `to`. Cases: Tue 20:00 and Wed 08:59 with 19:00–09:00 are quiet, Wed 09:00 is not, Sat 12:00 with `sat` is quiet.
  Proof: src/main/avisos.test.ts quiet hours wrap midnight and cover whole days
- **W191** Main shall keep a reference to each shown Mac notification until it is clicked, replied to, acted on or closed, never more than the 50 newest; the «no se pudo enviar» notification shall be held the same way. (Bug 6.)
  Proof: src/main/notify.test.ts shown notifications stay referenced and bounded
- **W192** Main shall answer notification permission as `blocked` when `defaults export com.apple.ncprefs -` holds an `apps` entry whose `bundle-id` is Atril's and whose `flags` lacks bit 25 (`0x2000000`), `allowed` when it has it, and `unknown` when there is no entry or the command or its XML fails; «Abrir Ajustes del Sistema» shall open `x-apple.systempreferences:com.apple.Notifications-Settings.extension`. (Bug 9.)
  Proof: src/main/notify.test.ts permission reads macOS notification flags
- **W193** When the person asks for a test notification of a type, main shall show that type's example (S42's texts) on the Mac regardless of its setting, focus, quiet hours and grouping, add nothing to Avisos, and answer `blocked` when W192 says so.
  Proof: src/main/notify.test.ts a test notice skips every rule and the feed
- **W194** When the person clicks a Mac notification, main shall bring the window to the front and open what V6 says for its type (for `ask`, `done`, `idle` the Trabajo screen with that workspace, as W38), and mark its notice read (V12); a click within 1 s of a reply is ignored (N3).
  Proof: src/main/notify.test.ts a click opens what the notice is about
- **W195** When Claude Code's idle reminder fires (a `Notification` with `notification_type` `idle_prompt` or «waiting for your input») while the session's state file says `needs-you` or `done`, the hook shall keep that file's `text`, `kind`, `questions`, `permission` and `at` as they were and set `idle: true`.
  Proof: src/main/agent-hook-waits.test.ts the idle reminder keeps the question
### Read-only terminal (terminal-read-only, 14 nov 2026)

- **W196** The Trabajo terminal shall attach to the agent's tmux session as a read-only client (`tmux attach -r`) and send no keystroke, paste or mouse input to it, including the shell panes an earlier ⌘D left in the session; selecting text and ⌘C still copy. Main shall ignore `atril:term:input`, and ⌘D / ⌘⇧D shall do nothing.
  Proof: src/main/pty.test.ts the terminal client is read only
  Proof: src/renderer/components/terminal.test.tsx typing in the terminal sends nothing
- **W197** When the hook writes `needs-you`, it shall also write `kind`: `question` for a `PreToolUse` of `AskUserQuestion` or a `Stop` under W219, `permission` for a `Notification` with `notification_type` `permission_prompt` or a message starting «Claude needs your permission», and `turn-end` for a `Stop` under W218's fallback; a `Stop` otherwise follows W217 or W220; an idle reminder (`idle_prompt` or «waiting for your input») while the file says `needs-you` or `done` shall leave `kind` as it was and set `idle: true` (W195). Ceiling: one test walks every event kind, as before this change; the new `Stop` branches have their own proofs below.
  Proof: src/main/agent-hook-waits.test.ts the hook says what kind of wait it is
- **W198** On every PreToolUse the hook shall remember, per session, the tool name and a one-line summary of its input (the command for `Bash`, the path for `Edit`/`Write`/`MultiEdit`, else nothing); when it writes a `permission` wait it shall store that pair as `{ tool, summary }`.
  Proof: src/main/agent-hook-waits.test.ts a permission names the tool it waits for
- **W199** While a session is in `needs-you` with `kind` `turn-end`, or in `done`, and its subagents file holds an entry without `endedAt`, Atril shall show it as `working` with the activity «Esperando a un subagente» and add no notice; on the first poll after the last entry ends, the state counts as entering `needs-you` or `done` (W15). Background shells: W229, W290.
  Proof: src/main/status-answers.test.ts a turn end with a subagent still running is working
  Proof: src/main/status-answers.test.ts a done agent waits for its subagents too
- **W200** For a `question`, the card shall show the next unanswered question, its header and each option as a button with its number, label and description, the option whose label ends «(Recommended)» or «(Recomendado)» marked «Recomendada» without that suffix, and, in «Todos», a last entry «Otra…» as W644 says; for `multiSelect` it shows the options without buttons and «Contesta por escrito abajo». Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card answers with its options
- **W201** For a `permission`, the card shall read «Quiere ejecutar {summary}» (or «Quiere usar {tool}», or «Quiere permiso para seguir» with no tool) with «Permitir», its key shown as `1`, and «Denegar», its key shown as `Esc`.
  Proof: src/renderer/components/agentcard.test.tsx a permission card allows or denies
- **W202** For a `turn-end` without a W293 reason, the card shall show «Ha terminado: {last text}» with «Sigue» (`{ continue: true }`) and focus the composer; while `idle` is true it adds «Lleva un rato esperándote».
  Proof: src/renderer/components/agentcard.test.tsx a turn end offers to continue
- **W203** No row, card, notification or Avisos text shall contain the hook's English messages «Claude needs your permission» or «Claude is waiting for your input».
  Proof: src/main/status-answers.test.ts claude's english wait messages never reach the person
- **W204** Under the terminal, the composer «Escribe al agente» shall send its trimmed text, with the files of W1608, to the pane as a bracketed paste followed by Enter with «Enviar», or ⌘↩ while the composer has focus (elsewhere N2 and W79 keep ⌘↩), clear itself on success, keep the text and show the error (Problem) on failure, and send nothing when it has neither text nor files or when the workspace is stopped.
  Proof: src/renderer/given.test.tsx the message says where its files are
- **W205** While a workspace is in Automático, when it enters `needs-you` with `kind` `question` and no question of the call is `multiSelect`, Atril shall answer every question with the option marked recommended (else the first), by itself, adding no notice and showing no card, and show «Decidió: {label}» in the row's activity; a call with a `multiSelect` question stops as Manual does.
  Proof: src/main/status-lifecycle.test.ts automatic answers its own questions with the recommended option
- **W206** While a workspace is in Automático, when it enters `needs-you` with `kind` `turn-end` and W199 does not hold, Atril shall send `{ continue: true }` by itself, adding no notice, at most 3 times in a row; the count restarts only after the agent has been `working` for 30 s without a break; the fourth time it shows the card and notifies as Manual does.
  Proof: src/main/status-lifecycle.test.ts automatic keeps going on its own and stops where it must
- **W207** While a workspace is in Automático, a `permission` wait — including W59's push question — shall show its card and notify as Manual does.
  Proof: src/main/status-lifecycle.test.ts automatic never grants a permission by itself

### Refine the request (refine-request, 20 nov 2026)

- **W208** When `atril:refine:ask(text)` is called with a string that, trimmed, has 1–2000 characters and no NUL, main shall run `claude -p --model haiku --output-format json --tools "" --no-session-persistence --json-schema <{questions: 1–5 strings}> <instruction>` once — the instruction in English, ending «Write the questions in {lang}.» with the app's language, as `scores.ts` does — with the trimmed request on stdin (never in argv) and a 60 s timeout, outside the scores queue, and answer `{ questions }`: `structured_output.questions`, each trimmed with newlines turned into spaces, empty and repeated ones dropped, each cut to 200 characters, at most 5. Any other argument shall answer `{ error: «No hay petición que afinar.», detail: 'argument', fix: 'retry' }` with no run.
  Proof: src/main/refine.test.ts asks haiku once with the request on stdin and keeps well-formed questions
- **W209** If the run does not give questions, then main shall answer `{ error, detail, fix: 'retry' }`, never rejecting the IPC call and never carrying Claude's output: exit 124 → «Claude no ha contestado a tiempo.», detail `timeout`; exit 127 → «No encuentro Claude Code en este Mac.», detail `claude`; any other non-zero exit → «Claude ha fallado.», detail `exit {code}`; exit 0 with stdout that is not JSON, `is_error: true`, no `structured_output.questions` array, or no question left after W208's cleaning → «Claude no ha devuelto preguntas.», detail `json`, `is_error`, `schema` or `empty`. A call while one runs shall answer «Ya está preguntando.», detail `busy`, with no new run.
  Proof: src/main/refine.test.ts a failed ask says why and runs one at a time

### Correction ladder (harness-ladder, 20 nov 2026)

- **W210** If a file under `src/renderer/**` that is not `*.test.ts(x)` has an `import` or `export … from` declaration (type-only included) whose path resolves under `src/main/`, or one under `src/main/**` whose path resolves under `src/renderer/`, then `pnpm lint` shall fail with «renderer y main solo hablan por preload».
  Proof: src/main/harness.test.ts lint refuses an import across main and renderer
- **W211** If any file other than `src/renderer/mockApi.ts` assigns to a member named `atril` (`window.atril`, `(window as X).atril`, `globalThis.atril`), then `pnpm lint` shall fail with «usa mockApi() de src/renderer/mockApi.ts».
  Proof: src/main/harness.test.ts lint refuses a hand-made window.atril
- **W212** If a file under `src/main/**` that is not `*.test.ts` and not `paths.ts`, `trust.ts` or `qa.ts` calls `homedir()`, or reads `process.env.HOME` or `process.env['HOME']`, then `pnpm lint` shall fail with «las rutas de casa salen de paths.ts (ATRIL_HOME en tests)».
  Proof: src/main/harness.test.ts lint refuses homedir outside paths
- **W213** When the `prepare` script of `package.json` runs in a git repository, that repository's `core.hooksPath` shall be `.githooks`.
  Proof: src/main/harness.test.ts prepare points git at the hooks
- **W214** If `pnpm -s typecheck` fails, or if `pnpm -s lint` fails, then `.githooks/pre-commit` shall exit non-zero.
  Proof: src/main/harness.test.ts the pre-commit hook stops a red commit

### Skills: turning on and off (skills-toggle, 23 nov 2026)

- **W215** `skillsWriteOk` in `ui.json` shall survive a restart when it is `true`; any other value shall be dropped.
  Proof: src/main/ui.test.ts remembers skills write consent and drops anything but true

### Crash reports (crash-reports, 26 nov 2026)

- **W216** `crashReports` in `ui.json` shall survive a restart when it is `'on'` (anything else reads as off), and `crashLast` when it is `{ at: number, url: string }` or `{ at: number, error: string }`; any other value of either shall be dropped.
  Proof: src/main/ui.test.ts "remembers crash report consent and the last send"

### QA pictures in the MR (add-pr-qa-pictures, 26 nov 2026)

- **W240** When report.json gives a step a `view` matching `^[a-z0-9][a-z0-9-]{0,39}$`, main shall keep it on that step and answer it to the window with the step (amending W114's step shape); any other `view` shall be dropped and the step kept. The QA prompt shall ask the agent to name each screenshot's view with such a slug.
  Proof: src/main/qa-report.test.ts a step keeps only a slug view
- **W241** When the person presses «Publicar en la MR» and at least one criterion has a step with a shot, main shall answer a preview — one row per such criterion with its id, status, view, `send` or `blocked`, the block reason, and for a `send` row the cleaned bytes as a `data:image/png` URL — and a token, reading the pictures one at a time, without any write to a forge (reading the MR and its description is allowed) and without starting any `claude` process; if no criterion has a step with a shot, then it shall answer no rows and no token.
  Proof: src/main/qa-pictures.test.ts prepare previews without touching the forge or claude
  Proof: src/main/qa-publish.test.ts prepare reads the mr and writes nothing
- **W242** The picture of a criterion shall be the last step shot of that criterion; if it is not a PNG (signature), is over 5 MB, or comes after the first 20 pictures, then it shall be `blocked` with the reason «not-png», «too-big» or «too-many».
  Proof: src/main/qa-pictures.test.ts only the last png of each criterion goes, within caps
- **W243** For each remaining picture main shall read its text on-device (Vision through `osascript -l JavaScript`); if any line, the lines joined with nothing, or the lines joined with a space holds what the crash scrubber's rules replace (quotes excepted), the person's home path, this Mac's host name or the user name, then the picture shall be `blocked` with the first reason that applies in the order «token», «email», «host», «path», «machine»; if reading fails or takes over 15 s, then it shall be `blocked` with «unreadable».
  Proof: src/main/qa-pictures.test.ts a picture showing a host, path, token, email or the mac is blocked
- **W244** The bytes sent for a picture shall be its PNG rebuilt with only the IHDR, PLTE, tRNS, IDAT and IEND chunks, named by the first 16 hex characters of their SHA-256 and `.png`.
  Proof: src/main/qa-pictures.test.ts the sent png keeps critical chunks only and a hash name
- **W245** When the person presses «Send» in the sheet, main shall send exactly the pictures the token's preview marked `send`; if any of them changed on disk since, or the token is unknown, then it shall send nothing and answer «Las capturas han cambiado: revísalas otra vez» with the fix «Revisar otra vez» (prepare again). A token shall stay valid after a failed send and shall expire 10 minutes after prepare or on a successful send.
  Proof: src/main/qa-pictures.test.ts send refuses pictures that changed after the preview
- **W246** Where the MR is on GitHub, main shall write the pictures as one commit on the branch `atril-qa` of the MR's repo — with no parent when the branch does not exist, else on its tip — through the Git Data API, and link each as `https://github.com/{owner}/{repo}/blob/{commit}/qa/{name}?raw=true`; it shall never push to or write the work's branch.
  Proof: src/main/forge/qa-hosting.test.ts github pictures land on an orphan atril-qa branch
- **W247** Where the MR is on GitLab, main shall upload each picture with `POST /projects/:id/uploads` and link it by the answered `full_path` on the GitLab site.
  Proof: src/main/forge/qa-hosting.test.ts gitlab pictures go to project uploads
- **W248** After the pictures are hosted, main shall read the MR description again and, if it differs from the one read when preparing, then it shall write nothing and answer «La descripción de la MR ha cambiado: publica otra vez» with the fix «Revisar otra vez»; otherwise it shall write the description with the text between `<!-- atril-qa -->` and `<!-- /atril-qa -->` replaced by the new block (or the block appended after a blank line when there is none, or alone when the description is empty or null), every other byte unchanged; an opening marker with no closing one, or several blocks, shall be replaced from the first opening marker to the last closing marker (or to the end) by one block. The block holds W170's title line, then per criterion its status word, text, a failing criterion's quoted note as W170 has it, and its «Después» picture, plus «Antes» per W249; a criterion without a sendable picture appears as text only; there is no «Las capturas están en Atril.» line.
  Proof: src/main/forge/qa-hosting.test.ts the atril block is replaced and the rest kept
  Proof: src/main/forge/qa-hosting.test.ts a description changed since prepare is not written
- **W249** After a successful send, main shall record in `$ATRIL_HOME/qa-views/<repoId>.json` each sent picture's view, link, the MR URL and the time; a picture with a view shall get as «Antes» the link of the most recently recorded row of that view from another MR that the forge answers as merged into the same target branch as this MR (reading at most 5 candidates, newest first), and none when there is none.
  Proof: src/main/qa-publish.test.ts a view already in the target branch shows as before
- **W250** If no criterion has a step shot, then «Publicar en la MR» shall post the W170 comment unchanged with no sheet; if every picture is `blocked`, then «Publicar sin imágenes» shall post the W170 comment unchanged; in both cases nothing is written to the description, `atril-qa` or uploads.
  Proof: src/main/qa-publish.test.ts without sendable pictures the comment goes as today
- **W251** While main prepares, «Publicar en la MR» shall be disabled and read «Revisando las capturas…». The QA screen shall then show the preview as a sheet: each row with its criterion, the cleaned picture from W241 for a `send` row, «Se envía» or «No se envía: {reason in words}», and the button «Enviar {n} imágenes» («Enviar 1 imagen» for one, «Publicar sin imágenes» when n is 0), reachable by keyboard and closed by Escape without sending; a failed send shall show the W150 problem in the sheet with its own fix button, whose retry sends the same token again, or «Revisar otra vez» (prepare again) for W245/W248's answers.
  Proof: src/renderer/qa-publish.test.ts the sheet shows what goes and what is blocked before sending
- **W252** The criterion texts and failing criteria's quoted notes in the block shall go through the crash scrubber with the person's home before they are written.
  Proof: src/main/forge/qa-hosting.test.ts block text is scrubbed

### Enforced rules (enforce-written-rules, 26 nov 2026)

- **W230** If a commit being pushed has, in its tree, a line that matches (case-insensitively) a pattern of `$HOME/.config/atril/work-identifiers.txt`, then `.githooks/pre-push` shall exit non-zero and print git's own matching lines (`<sha>:path:line:text`), and a real `git push` with `core.hooksPath` set to `.githooks` shall fail. This covers any pushed ref, not only the checked-out one, and a line of `pnpm-lock.yaml` that does not contain `integrity:`.
  Proof: src/main/harness.test.ts the pre-push hook refuses a work identifier
- **W231** While `$HOME/.config/atril/work-identifiers.txt` is missing or has no non-blank line, or when no pushed tree matches it, or when the push only deletes a ref, or when the only matches are `pnpm-lock.yaml` lines that contain `integrity:`, `.githooks/pre-push` shall exit 0.
  Proof: src/main/harness.test.ts the pre-push hook lets clean pushes through
- **W232** If the scan fails (a pattern in the list that is not a valid regular expression, a list that exists but cannot be read, or a pushed sha git cannot scan), then `.githooks/pre-push` shall exit non-zero and say, on one line, that the work-identifier scan failed.
  Proof: src/main/harness.test.ts the pre-push hook refuses when the scan itself fails
- **W233** When Claude Code is about to run a Bash command that runs the pnpm script `build` (`pnpm build`, `pnpm run build`, flags that take no argument between the words such as `pnpm -s build`, at the start of the command or after `;`, `&&`, `||`, `|` or a newline), the PreToolUse hook that `.claude/settings.json` registers (under `hooks.PreToolUse`, matcher `Bash`, type `command`), run as that file names it, shall exit 2 with a one-line reason on stderr that says this repo is never built in a session.
  Proof: src/main/harness.test.ts the build guard denies pnpm build
- **W234** While the Bash command has no `pnpm` at a command position followed by `build` as W233 reads it (`pnpm -s typecheck`, `pnpm test`, `pnpm builder`, `git commit -m "never pnpm build"`), or the tool is not Bash, or the payload is not JSON, the guard shall exit 0 and print nothing.
  Proof: src/main/harness.test.ts the build guard lets everything else through
- **W235** `CLAUDE.md` shall be at most 7000 bytes, shall name `.githooks/pre-push` and `.claude/settings.json`, shall have the sections `## Last landed`, `## Next` and `## Untested with real data`, and shall not contain the scan command (`git grep -niE`), `Where we left off` nor `Dónde lo dejamos`.
  Proof: src/main/harness.test.ts CLAUDE.md stays a short brief that points at the hooks
### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

- **W217** When the hook gets `Stop`, W228, W229 and W219 do not hold, the session has no pause mark (W86), fewer than 5 blocks are in a row (W218), or W1532 allows more, and at least one `.agents/changes/*/proposal.md` under the repo root has an open box, then the hook shall print `{"decision":"block","reason":…}` whose reason names every change with open boxes and its count, and write `state: working` with no `kind`. The repo root is the nearest folder at or above the payload's `cwd` that holds `.git` (a file or a folder); without one, nothing is open. An open box is a line matching `^\s*[-*]\s+\[ \]`, outside a ``` fence, between the `## Checklist` heading and the next `## ` heading.
  Proof: src/main/agent-hook-stop.test.ts a stop with open boxes keeps the agent going
  Proof: src/main/agent-hook-stop.test.ts only open boxes under the checklist of the repo count
- **W218** The hook shall keep `blocks` in the state file, carried across events: `UserPromptSubmit` sets it to 0, a `Stop` whose payload has `stop_hook_active: false` counts from 0 (an absent field carries the count), and each block under W217 adds 1.
  Proof: src/main/agent-hook-stop.test.ts a fresh stop or a prompt restarts the count
- **W225** If a `Stop` would block under W217 but 5 blocks are already in a row without W1532's mark, or the session has a pause mark, then the hook shall print nothing and write `needs-you` with `kind: turn-end`, as before this change.
  Proof: src/main/agent-hook-stop.test.ts keeping going stops after five blocks in a row
  Proof: src/main/agent-hook-stop.test.ts a paused agent is never kept going
- **W219** When the hook gets `Stop`, W228 and W229 do not hold, and the newest assistant text in the transcript tail, after removing trailing whitespace and the characters `` *_`"'»”) ``, ends with `?`, the hook shall write `needs-you` with `kind: question`, `text` «Te pregunta: <q>» and `questions: [{ question: q, header: '', options: [], multiSelect: false }]`, where q is that text's last non-empty line with whitespace collapsed, the same characters and a leading `*_` trimmed from both ends, and clipped to 200 characters; it shall not block, whatever boxes are open.
  Proof: src/main/agent-hook-stop.test.ts a question in prose is a question wait
- **W223** While a question wait's due question has no options, the card shall show q exactly as its head, no header and no buttons.
  Proof: src/renderer/components/agentcard.test.tsx a question in prose shows without buttons
- **W226** While a workspace is in Automático, a question wait whose due question has no options shall not be answered by Atril, and Atril shall add one `ask` notice for it (W15).
  Proof: src/main/status-lifecycle.test.ts automatic leaves a question in prose to the person
- **W228** If the hook gets `Stop` while its state file says `needs-you` with `kind` `question` or `permission`, then it shall write `needs-you` with `kind: turn-end`, keeping the stored questions, as before this change: no block, no W219, no `done`.
  Proof: src/main/agent-hook-waits.test.ts the hook keeps every question and what a permission is for
- **W229** When the hook gets `Stop`, W228 does not hold, and the transcript tail holds a `tool_result` whose content starts «Command running in background with ID: <id>» with no later user entry whose content starts «<task-notification>» and contains `<task-id><id></task-id>`, then the hook shall print nothing and write `state: working` with `waiting: 'shell'`, before W219, W217, W225 and W220 are considered; text that merely quotes those strings (an assistant text, a tool's output) shall not count.
  Proof: src/main/agent-hook-stop.test.ts a stop while a background shell runs is working
- **W290** While a session's state file says `working` with `waiting: 'shell'`, Atril shall show the activity «Esperando a una shell en segundo plano» on top, as W199 does for a subagent, and add no notice.
  Proof: src/main/status-answers.test.ts a stop behind a background shell shows what it waits for
- **W291** When the hook writes W225's fallback because 5 blocks are already in a row without W1532's mark (not because of the pause mark), it shall also write `why: 'cap'` and `box`: the text after `[ ]` of the first open box of the first change W217 lists, whitespace collapsed and clipped to 120 characters.
  Proof: src/main/agent-hook-stop.test.ts the keep-going cap names the box it is on
- **W292** On every `Stop` the hook shall write `said`, the last sentence of the newest assistant text (its last non-empty line, whitespace collapsed, split after `.`, `!`, `?` or `…`, the last non-empty piece, clipped to 200), and keep, carried across every event, `fail` (the text of the newest failed-`Bash` line since the previous `Stop`, A-fail), `lastStop: { said, fail }` and `repeat`: the previous `repeat` plus 1 when this stop's `said` is non-empty and equals `lastStop.said`, or its `fail` is non-empty and equals `lastStop.fail`, else 0; each `Stop` then sets `lastStop` to its own pair and clears `fail`.
  Proof: src/main/agent-hook-stop.test.ts stops that repeat themselves are counted
- **W293** For a `turn-end` wait, main shall pass `why` (`stuck` when the file says so, else `loop` when `repeat` ≥ 1, else `cap` when the file says so, with its `box`) and `said` to the card, and the card shall head, first match: `stuck` → «Da vueltas sin avanzar: puede estar atascado» with its box as `cap`; `loop` → «Se repite: parece un bucle» with «Pausar» after «Sigue»; `cap` → «Ha parado 5 veces con casillas abiertas: puede estar atascado» and, with a box, «Va por: {box}»; `said` → «Para porque: “{said}”»; otherwise W202's.
  Proof: src/main/status-answers.test.ts the wait carries why the agent stopped
  Proof: src/renderer/components/agentcard.test.tsx a go-on card says why the agent stopped
- **W294** When the person presses «Pausar» on a `turn-end` card, main shall write the pause mark (W86) without sending Escape, so the state reads `paused`; pausing shall still be refused in any other state but `working`.
  Proof: src/main/pause.test.ts a looping turn end pauses without a key
- **W220** When the hook gets `Stop` and none of W228, W229, W217, W225 or W219 applies, it shall write `state: done` with the turn's text as today and no `kind`, and remove the pause mark as for `needs-you`.
  Proof: src/main/agent-hook-stop.test.ts a stop with nothing left is done
- **W227** Atril shall report a session whose state file says `done` as `done`, with no wait (`waitOf` null) and outside «Siguiente» (N1), and Automático shall send nothing to it.
  Proof: src/main/status-lifecycle.test.ts a done agent is done, not a wait
- **W221** The hook shall keep `turn` in the state file, set to the event's time on `UserPromptSubmit` and carried across every other event. If a session enters `needs-you` or `done` with a `turn` present and equal to, and the same wait kind (or `done`) and text as, the last entry Atril notified for that workspace, then Atril shall add no notice for it; a state without `turn` never matches.
  Proof: src/main/agent-hook-stop.test.ts a prompt starts a turn that every event carries
  Proof: src/main/status-answers.test.ts the same turn end notifies once
- **W222** Wherever an agent's state is shown with `StateLabel`, `done` shall read «terminado» with the `done` icon.
  Proof: src/renderer/components/statelabel.test.tsx a done agent reads terminado
- **W224** «Todos» shall order its cards as the sidebar shows the works: the works that are not merged, in W1452's order, then the merged ones in the order of the `workspaces` list; a stopped or paused work keeps its place among the unmerged; a state change, a new activity line, a folded group, the filter or the strip's order (N1) moves no card. Ceiling: one test holds a case per clause.
  Proof: src/renderer/agents.test.ts todos keeps the sidebar order
### Repo harness (repo-harness, 26 nov 2026)

- **W280** When the detector reads a repo, it shall report `memory` as found, with `detail` the file name and `n` its line count, when `CLAUDE.md` or `AGENTS.md` is a file at the repo root (`CLAUDE.md` wins when both are), and `skills` as found with its count when `.claude/skills/<name>/SKILL.md` exists for one or more names; otherwise each is a gap. A `CLAUDE.md` over 1 MB shall be found without being read, with `big: true` and no `n`. `skills` shall carry `n` the number of skills, counting at most 300. A `CLAUDE.md` that is a file but cannot be read shall still be the memory file, found with its name and no `n`. A `.claude/skills/<name>` entry that is a link to a folder inside the repo counts like a folder (W284). One test holds every clause.
  Proof: src/main/repoharness.test.ts context items read CLAUDE.md or AGENTS.md and the skills folder
- **W281** When the detector reads a repo, it shall report `lint` found when the `scripts` of its `package.json` or `composer.json` has `lint`, `typecheck` when it has `typecheck`, `type-check` or `tsc`, and `test` when it has `test` whose command is not npm's default placeholder (`echo "Error: no test specified" && exit 1`), each with the script name as detail; a missing file, damaged JSON or a `scripts` that is not an object, or a file over 1 MB, shall read as gaps, never as an error. One test holds every clause.
  Proof: src/main/repoharness.test.ts verification scripts come from package.json and composer.json
- **W282** When the detector reads a repo, it shall report `precommit` or `prepush` found when a regular file named `pre-commit` or `pre-push` (not `*.sample`) is in `.githooks/`, `.husky/` or, only when `.git` is a folder, `.git/hooks/`; and `ci` found, with as detail the first of `.github/workflows`, `.gitlab-ci.yml` and `.circleci/config.yml` that matches, when `.github/workflows/` holds a `.yml` or `.yaml` file, or `.gitlab-ci.yml` or `.circleci/config.yml` is a file. The executable bit is not read: a hook file counts whatever its mode. One test holds every clause.
  Proof: src/main/repoharness.test.ts hook files and CI workflows are found in their fixed places
- **W283** When the detector reads a repo, it shall report `hooks` found when `.claude/settings.json` parses and its `hooks` is an object with at least one event holding a non-empty array, and `permissions` found when its `permissions` has a non-empty `allow`, `deny` or `ask` array; if the file is damaged, missing or over 1 MB, then both shall be gaps (damaged and over-size with the detail `unreadable`), never an error. One test holds every clause.
  Proof: src/main/repoharness.test.ts guardrails read hooks and permissions from claude settings
- **W284** The detector shall write nothing in the repo (the tree is identical before and after, mtimes included), spawn no process, and, for every segment of a path it checks (folders and the last one), treat a symlink whose real target is outside the repo as absent and one that resolves inside the repo as the thing it points to. One test holds every clause.
  Proof: src/main/repoharness.test.ts never writes, never spawns and never follows a link out of the repo
- **W285** When the window asks `atril:harness:get` with a repo id, main shall answer `{ items }` (ten items, each `{ id, group, ok, detail?, n?, big?, doc? }`, language-free data, where `doc: true` is present exactly on the items whose id is in main's docs list) for that registered repo; for an id no repo has it shall answer `{ error: 'unknown' }`, and for a repo whose `repoHealth` is `missing` or not `ok` it shall answer `{ error: 'missing' }`, in both cases reading nothing. When the window asks `atril:harness:doc` with an item id that has a docs page, main shall open that page from its fixed list with `shell.openExternal` and answer true; any other value shall open nothing and answer false. One test holds every clause, calling the exported `harnessGet` and `openDoc` with injected `readRepos`, `health` and `open`.
  Proof: src/main/repoharness.test.ts the get handler answers by repo id and the doc handler opens only listed pages
- **W286** When the person presses «Harness» on a repo row, the card shall read that repo and show «Harness · N of 10», the three groups, and for each item a tick or a gap written as text («Found» / «Missing», not colour alone), its name, its detail when found and one line on why it matters; each gap whose item has `doc: true` shall show one button «How to set it up» that asks main to open it; no found item shall show a button; each row owns its own card, so several can be open, and closing then opening a card reads again. One test holds every clause.
  Proof: src/renderer/harness/harness.test.tsx the Harness card lists found and missing items and offers a doc for each gap
- **W287** While a repo row's `health` is `missing` or `not-git`, the row shall show no «Harness» button.
  Proof: src/renderer/harness/harness.test.tsx a broken repo row has no Harness button
- **W288** When an item carries a count or a size, the card shall write its detail in words: «{file} · {n} lines» (singular «1 line»), «{file} · over 1 MB» when `big`, «{n} skills» (singular «1 skill»), and «Could not read the file» when the detail is `unreadable`.
  Proof: src/renderer/harness/harness.test.tsx the Harness card writes counts, singular, size and unreadable files in words
- **W289** While a read of the card is outstanding and a newer read of the same card begins (another repo id), the card shall drop the older read's reply when it arrives.
  Proof: src/renderer/harness/harness.test.tsx the Harness card ignores the reply of an older read of the same card
- **W295** If the read rejects or answers `{ error }`, then the card shall show a `Problem` saying what happened, that nothing was changed and a «Check again» button that reads again, with the technical text only under «Show detail».
  Proof: src/renderer/harness/harness.test.tsx the Harness card shows a Problem when the read fails or answers an error

### CDP isolation (fix-cdp-isolation, 26 nov 2026)

- **W320** While the app is not packaged, `ATRIL_CDP_PORT` is a whole number from 1024 to 65535 and `ATRIL_LAUNCH_TOKEN` is 16 to 128 characters of `A-Z a-z 0-9 _ -`, `cdpConfig` shall answer `{ port, token }`.
  Proof: src/main/cdp.test.ts enables only in dev with a port and a token
- **W321** While the app is packaged, or `ATRIL_CDP_PORT` is unset or empty, `cdpConfig` shall answer nothing, whatever `ATRIL_LAUNCH_TOKEN` holds.
  Proof: src/main/cdp.test.ts answers nothing when packaged or without a port
- **W322** If `ATRIL_CDP_PORT` is set and not empty in a dev start and is not a whole number from 1024 to 65535, or `ATRIL_LAUNCH_TOKEN` is missing or not as W320 says, then `cdpConfig` shall answer an error that names the variable at fault and never contains the token.
  Proof: src/main/cdp.test.ts refuses a bad port or token without echoing the token
- **W323** When given a URL and a token, `withLaunch` shall answer that URL with the query parameter `launch` set to the token, keeping any other parameter, and shall answer the same value for a `file:` URL.
  Proof: src/main/cdp.test.ts sets the launch parameter and keeps the rest
- **W324** When `/json/list` on `127.0.0.1:<port>` returns a page target whose `url`, parsed with `URL`, has the parameter `launch` equal to the token, `verifyOwnTarget(port, token)` shall answer true, whatever other targets it lists.
  Proof: src/main/cdp.test.ts finds its own page on a real server
- **W325** If that list has no page with that exact parameter (another Atril's pages, a page whose token only starts with ours, a non-JSON body, an error status, or nothing answering), then `verifyOwnTarget` shall answer false.
  Proof: src/main/cdp.test.ts refuses a port another Atril holds
- **W326** When `guardCdp` is given a `verify`, an attempt count, a delay and a `sleep`, it shall ask until `verify` answers true or the attempts are spent, printing nothing and not exiting on a true; if every attempt answers false, then it shall print one line on stderr naming the port and never the token, and call `exit(1)`.
  Proof: src/main/cdp.test.ts retries then exits on a port another Atril holds
- **W327** When CDP is enabled, the first statement in `src/main/index.ts`'s `app.whenReady().then(async () => {` callback shall be `await cdpGate(`, so that the guard passes before `loginPath`, any handler or any window.
  Proof: src/main/cdp.test.ts index runs the cdp gate before any other startup
- **W328** If no page of any context of the browser has the parameter `launch` equal to the token, then `attachVerified(connect, port, token)` shall close the connection and throw an error that names the port, without calling `content`, `evaluate`, `title`, `screenshot` or any read other than `url()` on any page.
  Proof: scripts/cdp-drive.test.ts refuses a browser that is not ours without reading it
- **W329** While the browser also holds pages of another Atril, `attachVerified` shall never return or read them and shall return the one page carrying the token; if two pages carry it, then it shall close the connection and throw.
  Proof: scripts/cdp-drive.test.ts ignores the pages of another Atril
- **W330** The query name `scripts/cdp-drive.mjs` looks for shall equal `LAUNCH_QUERY` of `src/main/cdp.ts` (the script repeats it, because a `.mjs` cannot import the `.ts`), so that a rename in one breaks a test, not a drive.
  Proof: scripts/cdp-drive.test.ts uses the query name main writes
- **W331** While the app has not yet created its first real window, closing the hidden probe of W327's gate shall not quit the app: `window-all-closed` quits only once `createWindow` has run. (Found by the real-app drive of box 1: destroying the probe, the only window, quit the app before the real window existed.)
  Proof: src/main/cdp.test.ts index keeps running when the probe closes before the first real window

### Work vs main (#11, #10, #8) (work-vs-main, 26 nov 2026)

- **W300** When a new work (not `existing`, not a review) opens in a worktree of a repo that has a remote named `origin`, main shall run `git fetch origin` with a 15 s timeout and create the branch with `--no-track` from `origin`'s default ref — the target of `refs/remotes/origin/HEAD`, else `refs/remotes/origin/main`, else `refs/remotes/origin/master` — recording that commit as `baseCommit` and the ref's short name (`origin/main`) as `baseRef`; when a local branch of that name already exists it is reused instead of created (W1180), with the same fetch, `baseCommit` and `baseRef`; the person's checkout keeps its branch and HEAD.
  Proof: src/main/workspaces.test.ts a new work branches from origin's default branch, not the local checkout
- **W301** When a new work opens in place (W7), main shall do W300's fetch and switch the person's copy with `git switch --no-track -c <branch> <ref>` from the same default ref, recording the same `baseCommit` and `baseRef`; a branch that already exists locally is switched to as it is, with its HEAD as `baseCommit` and no `baseRef`.
  Proof: src/main/workspaces.test.ts an in-place new work starts from origin's default branch
- **W302** If W300's or W301's fetch fails or times out, then main shall branch from the default ref as last fetched; if the repo has no `origin` remote or none of the three refs resolves, then it shall branch from the local HEAD as before this change and record no `baseRef`.
  Proof: src/main/workspaces.test.ts without a reachable origin a new work uses the last fetched default branch or the local HEAD
- **W303** `workBase(record)` shall answer `git merge-base HEAD <baseRef>` run in the work's folder while the record has `baseRef` and that command answers a commit, and `baseCommit` otherwise; while nothing counted (F46) changes in the work, asking again shall run no process.
  Proof: src/main/workspaces.test.ts workBase answers where the work left its base ref and spawns nothing while quiet
- **W304** While a record has `baseRef`, the branch size the hook claims (W45) shall be counted against the same base as W303.
  Proof: src/main/agent-hook-waits.test.ts the branch size counts from where the work left origin's default branch
- **W305** The radar (W166) shall list each work's files against W303's base, so a work that merged a newer `origin/main` clashes only on files it changed itself.
  Proof: src/main/radar.test.ts a work that merged origin's default branch clashes only on its own files
- **W312** The panel's boxes and total (`atril:flow:boxes`) and a box's diff (`atril:flow:boxdiff`) shall be computed against W303's base, through `panelBoxes` and `panelBoxDiff`, so the panel's total equals the hook's count (W46) for a work with `baseRef`.
  Proof: src/main/workspaces.test.ts the panel's total counts from the same base as the hook
- **W306** When a `merged` notice is added and W187's rule matches it to a work, main shall set `merged: true` on that work's record; a `closed` notice or a notice with no match changes no record.
  Proof: src/main/workspaces.test.ts a merged notice marks its work merged and nothing else
- **W307** When W300's or W301's fetch succeeds, main shall set `merged: true` on every other non-review record of that repo whose branch (`refs/heads/<branch>` in the repo) has at least one commit after its `baseCommit` and is an ancestor of the default ref; a branch with no commits of its own, with a commit not in the default ref, or missing, stays as it is; a failed fetch marks nothing.
  Proof: src/main/workspaces.test.ts a new work's fetch marks siblings whose branch already landed
- **W308** The radar shall leave every `merged` record out on both sides: it gets an empty list and appears in nobody's.
  Proof: src/main/radar.test.ts a merged work is out of the clash check
- **W309** While a work's record is `merged`, its row shall show «Merged» in place of its agent state, no agent card and no W800 line even while its agent waits for the person, and no latest-activity line, whatever the hook's last text, in whichever section the row sits; «Cerrar trabajo» behaves as before (W136).
  Proof: src/renderer/radar.test.ts a merged work reads Merged with no agent card
- **W313** `stateOf` shall answer `done` for a `merged` work whatever its agent's state.
  Proof: src/renderer/agents.test.ts a merged work counts as done
- **W310** Each radar hit shall carry `ids`: the ids both works own, where a work owns an id defined by a line starting `- **<capital letters><digits>**` that does not carry the amended marker, in one of its `.agents/changes/*/*.md`, and that no such line anywhere under `.agents/` defines in the work's base commit (W303); sorted by `localeCompare` with `numeric: true`; files are read with `lstat`, links are not followed and files over 1 MB are skipped.
  Proof: src/main/radar.test.ts two works defining the same new criterion ids clash on those ids
- **W311** When a work's hits share ids, its header shall show, after the file line, «Criterion id {id} also in {branch}» for the first hit with ids and its first id, or «Criterion ids {id} and {n} more also in {branch}» where n is that hit's ids minus one, the id before the branch so a cut line keeps it, with every «{branch}: {id}» of every hit as the line's title.
  Proof: src/renderer/radar.test.ts a work with shared criterion ids says which and with whom
### A merged work is finished (finished-means-finished, 27 nov 2026)

- **W332** `agentState` shall answer `done` for a work whose record is `merged`, whatever its state file, its pause mark or its tmux session say.
  Proof: src/main/status-lifecycle.test.ts a merged work is done in main whatever its state file says
- **W333** While a work's record is `merged`, «Up next» (N1) shall hold no `agent` item for it, even when its state file says `needs-you`.
  Proof: src/main/status-lifecycle.test.ts a merged work adds no up-next chip
- **W334** While a work's record is `merged`, the status poll shall send it no idle reminder (W180) and Automático (W205–W207) shall send nothing to its pane, even when its state file says `needs-you`. Ceiling: one test asserts both clauses, the reminder on a manual work and the silence on an Automático one.
  Proof: src/main/status-lifecycle.test.ts a merged work gets no reminder and no automatic answer
- **W335** While a work's record is `merged`, the status poll shall send no «done» notice for it, including on the poll where its record became `merged`.
  Proof: src/main/status-lifecycle.test.ts a merge sends no finished notice
- **W336** While a work's record is `merged`, the «All agents» card and the work header shall show «Merged» in place of its agent state.
  Proof: src/renderer/overview.test.ts a merged work's card and header read Merged

### Card answer lands (card-answer-lands, 27 nov 2026)

- **W337** The card's place (`.term-ask`) shall shrink down to `min-height: 64px`, grow at most to `max-height: 44vh`, and scroll with `overflow-y: auto`, and the terminal (`.xterm-host`) shall keep `min-height: 180px` except as W1435 says, its place (`.panes`) never under it and its header while a card shows (222 px); inside it, the card's question text (`.term-ask .ask-q`) shall scroll on its own past `max-height: 8lh`, and an option's description shall sit under its label. Ceiling: the proof reads the rules from `styles.css`; the layout they produce is watched in the real-app drive.
  Proof: src/renderer/quickreplies.test.ts a tall card scrolls inside itself and the terminal keeps its height
- **W338** Main shall attach and resize an agent's read-only tmux client with at least 10 rows, whatever rows the window asks for; columns pass unchanged.
  Proof: src/main/pty.test.ts the tmux client never goes under ten rows
- **W339** When the window answers a card (`atril:status:answer`) and `answerAgent` (W75) sent the keys, main shall answer `{ ok: true }` only once, within 4 s, the work's hook state file is no longer `needs-you` or carries a new `at`, or its pane's visible text differs from the text read just before the keys; if neither happens, main shall answer «The answer did not reach the agent: its prompt is still on screen.». A refusal from `answerAgent` passes through unchanged. If a card answer to the same work is still landing, main shall send nothing and answer «An answer to that agent is already on its way.».
  Proof: src/main/status-answers.test.ts a card answer counts only once the agent leaves the prompt
- **W340** While a card answer is on its way, the card shall show «Sending…» and disable its buttons and number keys; when main says the answer did not arrive, the card shall show that sentence with «Try again», scrolled into view within its strip, and «Try again» shall send the same choice again.
  Proof: src/renderer/components/agentcard.test.tsx the card says sending until the answer lands and offers to send again

### Ignored files never decide the mode (#2) (ignored-files-not-dirty, 27 nov 2026)

- **W400** When a repo whose root holds a file matched by a `.gitignore` pattern (`caso-1-stripe.gif` under `caso-*`) is registered, Atril shall set its mode to `worktree` with W1's «no signal» reason (in the Spanish locale the tests run in, «ninguna señal: cada trabajo en su propio worktree»), naming no file.
  Proof: src/main/repos.test.ts a media file ignored by pattern leaves the repo in worktree
- **W401** While an ignored file sits beside `node_modules` or `vendor` directories that together exceed 2 GB, Atril shall set `in-place` and name the dependencies (W3), not the file.
  Proof: src/main/repos.test.ts heavy dependencies still win beside an ignored file

### Push guard reads commands, not text (push-guard-heredoc, 27 nov 2026)

- **W420** While the marker exists, the hook shall not read a heredoc body as part of the command W59 tests: for a `<<DELIM`, `<<-DELIM`, `<< DELIM`, `<<'DELIM'` or `<<"DELIM"` opener (DELIM starting with a letter or `_`, never `<<<`) followed by a line that is exactly DELIM (leading tabs allowed for `<<-` only), the lines between the opener's line and that delimiter line, and the delimiter line, are left out; an opener with no such line leaves the text as it is.
  Proof: src/main/agent.test.ts the hook ignores a push inside a heredoc body
- **W421** While the marker exists, the hook shall not read the inside of a quoted string (`'…'` or `"…"`) as part of the command W59 tests, except a quoted string that directly follows `sh`, `bash` or `zsh` (optionally by path) with any flags whose last cluster ends in `c`, such as `-c`, `-lc` or `-ec`.
  Proof: src/main/agent.test.ts the hook ignores a push inside a quoted string
- **W422** If a real `git push`, `gh pr create` or `glab mr create` stands outside every heredoc body and quoted string, including after a heredoc has ended, after a quoted string has closed, after a fake opener with no delimiter line, after an escaped quote (`\'`) outside any quote, or inside the `-c` argument of `sh`, `bash` or `zsh`, then the hook shall still print W59's question.
  Proof: src/main/agent.test.ts the hook still asks for a real push around heredocs and quotes

### Answered means working (answered-means-working, 27 nov 2026)

- **W460** When `answerLanded` (W339) answers `{ ok: true }` to an Allow, or to the last question of a question call (the one whose index is the count of questions less one), then main shall read that work's state as `working` and `waitOf` shall return null, until the hook's state file carries another `at` or another kind of wait, or a state other than needs-you.
  Proof: src/main/status-answers.test.ts an answered card reads working until the hook writes again
- **W461** While W460 holds, `answerAgent` (W75) shall type nothing and answer «Ese agente ya no está esperando una respuesta.».
  Proof: src/main/status-answers.test.ts an answered card takes no second answer
- **W462** If the answer did not land (W339's «did not reach the agent»), then main shall keep reading the wait as the file says: `agentState` needs-you and `waitOf` with its card.
  Proof: src/main/status-answers.test.ts an answer that did not land keeps the wait
- **W463** When a Deny, an answer to a question that is not the last of its call, or a go-on lands, then main shall keep reading the wait as the file says.
  Proof: src/main/status-answers.test.ts a deny, an early question and a go-on keep the wait
- **W464** When the hook writes a wait with another `at`, or another kind, or a state other than needs-you after W460 took effect, then main shall read the hook's state as written.
  Proof: src/main/status-answers.test.ts a newer wait after an answer reads needs-you again

### Add a repo by its path (#1) (add-repo-by-path, 27 nov 2026)

- **W440** When main is asked to add a repo by text that W441's first check lets through (a string, not blank, no NUL byte), it shall trim the text, expand a leading `~` alone or `~/` to the person's home, and refuse any text that is still not an absolute path (a relative path and `~name/…` included) with «{text} is not a full path: start it with / or ~/.», `fix: 'pick'` and the text as `detail`, before running git or writing anything. One test holds every clause.
  Proof: src/main/repos.test.ts a typed path is trimmed, ~ expanded and anything not absolute refused
- **W441** This check runs first, before W440's. If the text is not a string, is empty after trimming or holds a NUL byte, then main shall refuse with «Type the path of a folder first.» and `detail: ''`; if the resolved path does not exist or cannot be examined (any `stat` failure, a path through a file and an unreadable parent included), with «There is no folder at {path}.»; if it is a file, with «{path} is a file, not a folder.»; each answer shall be `{ error: 'bad-path', what, detail, fix: 'pick' }` with the resolved path as `detail` (except the first, whose `detail` is empty), shall run no git command and shall leave `repos.json` as it was. One test holds every clause.
  Proof: src/main/repos.test.ts a typed path that is not a folder is refused before git and writes nothing
- **W442** If `git -C <path> rev-parse --show-toplevel` fails with «not a git repository» in its stderr, then main shall refuse with «{path} is not a git repository.» and `fix: 'pick'`; if it exits 127 or has «xcode-select» in its stderr, with «git does not work on this Mac.» and `fix: 'git'`; for any other failure, with «git could not read {path}.» and `fix: 'pick'`; each with git's stderr as `detail`, and none shall write `repos.json`. One test holds every clause.
  Proof: src/main/repos.test.ts a typed folder git cannot read is refused with its own fix and writes nothing
- **W443** When the typed path is a folder inside a git repository, main shall register that repository's top level through `registerRepo` and answer its result unchanged with `path` added, `path` being the typed text resolved (`path.resolve` of the expanded text — for a subfolder the subfolder, never the top level); an already registered top level shall come back as that repo with nothing written, a taken or invalid id as `registerRepo`'s own `id-taken` or `invalid-id`, and any other answer of `registerRepo` (`not-a-git-repo`, a `StateProblem` for a damaged `repos.json`) as it is. One test holds every clause except the damaged file, which W447 proves from the window.
  Proof: src/main/repos.test.ts a typed path registers the git top level like the picker does

### Carry ignored config into worktrees (#9) (carry-ignored-config, 27 nov 2026)

- **W480** When main is asked to set a repo's carry list, it shall accept only an array of at most 20 strings, each 1–300 characters, holding no NUL byte, not starting with `/` or `~`, and with no empty, `.` or `..` segment when split on `/` (so a leading, doubled or trailing `/` is refused); it shall save the list with duplicates removed in first-seen order, remove `carry` for an empty list, and answer the repos as listed. If the value is not such an array, then main shall refuse the whole list, checking in this order: a non-array → «{entry} is not a file path inside the repo.» with the value as text; more than 20 entries → «Up to 20 files.»; the first bad entry → the same sentence naming it, and leave `repos.json` unchanged; an unknown repo id is refused with «There is no repo “{id}”». One test holds every clause.
  Proof: src/main/repos.test.ts a carry list is saved only when every entry is a plain path inside the repo
- **W481** When the mode override of a repo is set or cleared, main shall keep its carry list; when its carry list is set, main shall keep its override.
  Proof: src/main/repos.test.ts the mode override and the carry list never erase each other
- **W482** When the window asks for a repo's suggestions, main shall run `git -C <repo> ls-files -z --others --ignored --exclude-standard --directory` and answer, sorted and at most 20, the entries that do not end in `/`, are not named `.DS_Store` and have no path segment in the dependency/build set (`node_modules`, `vendor`, `dist`, `build`, `out`, `target`, `coverage`, `.next`, `.nuxt`, `.svelte-kit`, `.venv`, `venv`, `__pycache__`, `.cache`, `.turbo`, `.gradle`, `Pods`, `DerivedData`), opening no file. If git fails, then main shall answer «git could not list the ignored files of {repo}.» with git's stderr as detail.
  Proof: src/main/repos.test.ts suggested carry files are ignored files outside dependency and build folders
- **W483** When a work opens in a new worktree of a repo with a carry list, main shall copy each listed file from the repo's checkout to the same relative path in the worktree after `git worktree add` and before the agent starts, and the workspace record shall hold `carried: { copied, failed }` in list order; when the work is in-place or a review, or the repo has no list, main shall copy nothing and the record shall have no `carried`.
  Proof: src/main/workspaces.test.ts a new worktree gets the repo's listed ignored files
- **W484** If a listed file is missing in the checkout (`missing`), is not a regular file, a symlink or a folder (`not-a-file`), resolves through a symlinked folder to a path outside the checkout, or its destination's nearest existing folder resolves outside the worktree (`outside`), already exists at its destination, tracked on the branch included (`exists`), is not ignored by git in the new worktree (`not-ignored`), or any step for it throws otherwise (`failed`), then main shall not copy it, shall record it in `failed` with the first of these codes in this order, shall write nothing for it (no folder created outside the worktree, nothing at the destination changed), and shall still open the work. One test holds every clause.
  Proof: src/main/workspaces.test.ts a listed file is carried only when it is a regular ignored file inside the repo
- **W485** The workspace record and main's console output shall never contain a carried file's contents, for a copied or a failed file: only its relative path and a reason code.
  Proof: src/main/workspaces.test.ts a carried file's contents never reach the record or the log
- **W486** When a clean work whose worktree holds carried files is closed, main shall close it as any clean work (the carried files are ignored, so they are neither changes nor a reason to refuse).
  Proof: src/main/workspaces.test.ts a work with carried files closes like a clean one
- **W487** Where a work's record has `carried`, its header shall show «Copied: {files}» when any file was copied and «Not copied: {file} ({reason}), …» when any failed, entries joined by `, `, the reasons reading «not found», «not a regular file», «outside the repo», «not ignored by git», «already there» and «could not copy»; it shall show neither line for a work without `carried`, and never any file's contents.
  Proof: src/renderer/components/workspace.test.tsx a work says which ignored files it carried and which failed

### Tour skips steps with no target (tour-skips-missing, 8 dic 2026)

- **W540** If a step marked optional (next-up, stages, flow-checklist, flow-subagents, doctor, session; all on the Work screen) has no element in the document when «Show me» is pressed, then the tutorial shall skip it, going on to the next shown step on Next and to the previous shown one on Back. An element that appears or disappears later is not re-checked; a step that is not optional and has no element shows centred (W525's look).
  Proof: src/renderer/tutorial.test.ts first launch with no works skips the steps with no target
  Proof: src/renderer/tutorial.test.ts without Jira the session step is skipped
- **W541** While the tutorial runs, the step counter and the dots shall count only the steps not known to be missing when «Show me» was pressed, so the total never changes during a run and the last step reads «Paso N de N».
  Proof: src/renderer/tutorial.test.ts first launch with no works counts only the steps it shows
- **W542** If every optional target is in the document (`document.querySelector` finds it, also inside the hidden Work screen), then the tutorial shall show all 26 steps, each reading «Paso n de 26».
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
### Responsive work layout (responsive-work-layout, 8 dic 2026)

- **W520** While the Libretto panel is shown at 1240 px or more, the Trabajo screen's right track (`.body` and `.body.focus`) shall be `clamp(330px, 26vw, 560px)`, so that the panel is never narrower than 330 px, grows with the window and stops at 560 px, except while its «Code» tab is chosen (W1498).
  Proof: src/renderer/layout.test.ts the right panel grows with the window from a floor of 330 px
- **W521** While the window is narrower than 1240 px, the Trabajo grid shall have no right track and the Libretto panel (`.col.right`, a descendant of `.body` through `.uno`, which is `display: contents`) shall be out of the layout and out of the tab order, except while `.body` carries `panel-open`, when it shall sit over the right edge of `.body`, starting 48 px below `.body`'s top edge (under the header, whose button closes it, W522), 330 px wide at most, or the window's width less 48 px while its «Code» tab is chosen, and never wider than `.body`, above the centre column; the panel shall stay mounted either way; «Todos» (`.body.all`) and focus mode (`.body.focus`) shall follow the same rule. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the right panel leaves the grid and opens over the centre
- **W522** The work header shall render a button named «Panel de Libretto» at any width, with `aria-expanded` telling whether the panel is on screen and `aria-controls` naming an id that the panel's aside carries; it shall be an icon among the header's tools; pressing it shall toggle `panel-open` on the body below 1240 px and fold the panel as W1460 says from there up; opening a box's code (`onBig`) shall close the drawer. One test holds every clause.
  Proof: src/renderer/layout.test.ts the panel button folds and opens the Libretto panel
- **W523** The steps (`.seg6`) shall be six equal bars at any width, over one line with the current step's name, its place «paso {n} de {total}» and the Spec and Plan buttons reached so far; the other names shall stay in the accessibility tree. One test holds every clause.
  Proof: src/renderer/layout.test.ts the steps are six bars with only the current name
- **W524** The work id (`.whead h1`) shall stay on one line and end in an ellipsis when it does not fit, keeping at least 120 px, the repo's text giving way before it and going under it below 1240 px, never away, the tools beside it (`.wtools`) shall never shrink or wrap, and the terminal header (`.ph`) shall stay on one line. One test holds every clause.
  Proof: src/renderer/layout.test.ts the work header keeps its tools on one line
- **W525** If a tour step's target has no box (zero width or height), then the tour shall show the step's text without a spotlight, the same as for a target that is not there.
  Proof: src/renderer/tutorial.test.ts a tour step whose target has no box shows no spotlight
- **W526** `createWindow` shall set `minWidth` to 900.
  Proof: src/main/window.test.ts the window can shrink to 900 px

### A finished work from an older hook (finished-means-done, 8 dic 2026)

- **W580** When main reads a work's state file that holds `state: needs-you`, a turn end (W197's `kind: turn-end`, or its legacy text «Claude dice: …» / «Claude ha terminado»), no integer `blocks`, and no stored questions, and the stored `text` with «Claude dice: » removed is not a question under W219's `proseQuestion` (a text clipped with «…» is not one), and the work's record has a `path` that exists where `openBoxes` finds no open box, then `agentState` shall answer `done` and `waitOf` shall return null.
  Proof: src/main/status-lifecycle.test.ts an old turn end with nothing open reads done
- **W581** If such an old-style turn end has an open box at the work's `path`, stored questions, or a stored text that is a question under W219, or the work has no record, or its `path` no longer exists, then `agentState` shall keep `needs-you` and `waitOf` shall keep its turn-end wait. Ceiling: one test, each of the five cases asserted on its own file.
  Proof: src/main/status-lifecycle.test.ts an old turn end with a box or a question keeps needing you
- **W582** While a state file carries an integer `blocks`, main shall read its state and wait as written, a `needs-you` turn end with no open box included.
  Proof: src/main/status-lifecycle.test.ts a current hook turn end is read as written

### A merged work moves to Finished (#20) (merged-moves-to-finished, 8 dic 2026)

- **W560** While a work's record is `merged`, no project shall hold a row for it, and the number in its project's heading shall leave it out, folded or not.
  Proof: src/renderer/sidebar.test.ts a merged work leaves its project and its count
- **W561** While a work's record is `merged`, the «Terminados» section (W96) shall show it as a row with its branch, its repo line, its state label and its «Cerrar trabajo» button (W702).
  Proof: src/renderer/sidebar.test.ts a merged work is a row in Finished
- **W563** When the person clicks a merged work's row in «Terminados», the window shall select that work; when they press its «Cerrar trabajo», the work shall be closed as W136 says and its row shall leave the section (its history line is W95's).
  Proof: src/renderer/sidebar.test.ts a merged work in Finished opens and is removed
- **W564** While every work's record is `merged`, every project shall show «No tasks yet» and the window shall not show «Primeros pasos» (W97).
  Proof: src/renderer/sidebar.test.ts with every work merged the projects are empty and no first steps show
- **W562** When the person presses ⌘1 to ⌘9, the window shall select the n-th work that is not merged, in W1452's order, whatever is folded or filtered.
  Proof: src/renderer/focus.test.ts a digit shortcut skips merged works
### Idle reminder keeps a shell wait (idle-keeps-working, 8 dic 2026)

- **W600** While a session's state file says `working` with `waiting: 'shell'`, when Claude Code's idle reminder fires (a `Notification` with `notification_type` `idle_prompt` or «waiting for your input»), the hook shall leave the state file exactly as it was, so it stays `working` with its `waiting`, `at` and `blocks`.
  Proof: src/main/agent-hook-waits.test.ts the idle reminder keeps only a shell wait working
- **W601** While a session's state file says `working` without `waiting: 'shell'`, or no state file exists, when the idle reminder fires, the hook shall write `needs-you` with `idle: true` as before.
  Proof: src/main/agent-hook-waits.test.ts the idle reminder keeps only a shell wait working
### Idle reminder leaves no activity line (idle-no-activity-line, 8 dic 2026)

- **W620** When Claude Code's idle reminder arrives (a `Notification` with `notification_type` `idle_prompt` or a message containing «waiting for your input»), the hook shall add no line to the work's activity file.
  Proof: src/main/activity.test.ts the hook appends nothing for an idle reminder
- **W621** When a `Notification` is a permission request or any message that is not the idle reminder, the hook shall add its line as before (W203's Spanish wording).
  Proof: src/main/activity.test.ts a permission or a plain notification keeps its line
- **W622** When main reads an activity file, it shall skip a stored line of kind `asks` whose text is «Claude te necesita» or «Te pregunta: Claude is waiting for your input», so the newest remaining line is the row's subtitle.
  Proof: src/main/activity.test.ts a stored idle reminder is not the newest line

### Free-text answer on question cards (card-free-answer, 8 dic 2026)

- **W640** When the window answers `{ question: i, other: text }` for the question that is next, not multiSelect, with a non-empty `text` and nothing remembered for it from an earlier attempt, main shall press the key of the number `options.length + 1` in that workspace's pane without Enter, type the text there as literal characters, then press Enter, and after the call's last question press Enter once more to submit; it shall remember that question i is answered, as for an option. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a free-text answer goes to the last entry of the selector
- **W641** When main types a free-text answer, it shall type the trimmed text on one line, with each run of line breaks turned into one space and every control character except tab dropped, so nothing in the text can act before the Enter that confirms it.
  Proof: src/main/status-free-text.test.ts a free-text answer goes to the last entry of the selector
- **W642** If a free-text answer's `other` is not a string, or its trimmed one-line text is empty or longer than 2000 characters, or its question index is stale, or the question is multiSelect or has an option with a `preview`, or the state is not `needs-you` (or its wait already answered, W460), then main shall type nothing and answer «Esa opción ya no existe.» for a bad shape, a stale index or a multiSelect question, «Esa pregunta solo se contesta con una de sus opciones.» for one with a `preview`, «Ese agente ya no está esperando una respuesta.» for a state that is not waiting, «No hay nada que enviar.» for an empty text, and «Esa respuesta es demasiado larga.» for one past the cap; a text of 2000 characters is accepted and one of 2001 is refused. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a free-text answer is refused unless it can land
  Proof: src/main/status-free-text.test.ts a message never lands on a question's options
- **W643** When the window answers with a free-text choice, `atril:status:answer` shall answer `{ ok: true }` only once the agent left the prompt (W339), shall read the work `working` until the hook writes again (W460) when it was the call's last question and not when it was an earlier one, and shall still refuse a second answer while one lands. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a free-text answer lands like an option
- **W648** If a free-text answer fails after main pressed any key (a key send fails, or the landing times out), then main shall leave that question as next, so the same choice is accepted again and not refused as stale, and shall remember the one-line text it typed for that wait and question until the answer lands or the wait changes. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a failed free-text answer keeps its question next
- **W650** When the window sends `{ question: i, other: text }` whose one-line text equals the one W648 remembers for this wait and question, and that text is visible in the pane (read with `paneText`, all whitespace removed on both sides, because `capture-pane` breaks a long line at the pane's width), main shall press Enter alone, and after the call's last question Enter once more, and shall type nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a retried free-text answer presses Enter when its text is on screen
- **W651** When the window sends `{ question: i, other: text }` and nothing is remembered for it, or what is remembered differs from its one-line text, or the remembered text is not visible in the pane, main shall follow W640 whatever else is on the screen, so a text that happens to appear in the question or the options on a first attempt is never taken for a typed one, and a line is never typed twice into the field.
  Proof: src/main/status-free-text.test.ts a retried free-text answer types again when its text is not on screen
- **W644** While a workspace's card in «Todos» shows a question that takes free text (W1568), it shall end its buttons with «Otra…» numbered one past the last option; pressing it, by mouse or by that number key while the card has focus, shall open a text field with the focus, send nothing, and show «Enviar» (disabled while the text is blank) and «Cancelar»; Escape or «Cancelar» shall close the field without sending; and the field shall close and empty when the card moves to another question or the wait ends, and not when an answer failed (W648). In «Uno» there shall be no «Otra…», and that number key shall put the focus in the message box. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card ends with Other and opens a field
  Proof: src/renderer/components/questionbox.test.tsx the question sits on the message box
- **W649** While the field is open, digits typed in it shall never press an option, Enter shall send a non-blank text and nothing otherwise, and while «Sending…» is shown the entries, the field, «Enviar», «Cancelar» and Escape shall all be disabled. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx typing in the field never presses an option
- **W645** When the person sends the field (Enter or «Enviar») with a non-blank text, the card shall answer `{ question: wait.next, other: text }` through the card's answer path, show «Sending…» until main answers, then «Sent»; if main answers an error, the card shall show it as the card's problem with «Try again», keep the field's text, and «Try again» shall send the same text again. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx an Other answer sends the words and keeps them on failure
- **W646** While a card shows a multiSelect question, a question in prose with no options, a permission or a turn end, the card shall show no «Otra…» entry, and its number keys shall press the buttons it has as before, except that on a permission card 2 sends nothing and Escape denies (W76). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx only a question that can take it shows Other
- **W647** While a workspace's question card sits in its «Todos» card (W82), opening the field, typing in it, sending it and cancelling shall not open the workspace; the case is added to the test W82 already cites.
  Proof: src/renderer/overview.test.ts a card opens its workspace or answers in place
### Plain errors, the rest (plain-errors-rest, 9 dic 2026)

- **W652** If a `git` step fails while queueing, starting, editing or dropping a Libretto idea (or dropping it after sending it to Jira), then `libretto.ts` shall undo what it does today and answer, instead of git's words, «git no ha podido poner la idea en la cola.» (queue), «git no ha podido marcar la idea como empezada.» (start), «git no ha podido guardar el cambio de la idea.» (edit) or «git no ha podido quitar la idea de la cola.» (drop, and to Jira next to the issue's `key`), with git's stderr trimmed as `detail` and `fix: 'terminal'`; starting answers that through `openWorktree`, which still undoes its folder and branch (W102). Ceiling: one test holds a case per action.
  Proof: src/main/libretto.test.ts a failed git step in Libretto says what it could not do and folds git's words
- **W653** When the Libretto screen gets a refusal with `fix` (W652, or a W131-style refusal from starting), it shall show it as a `Problem` — below the box for a queue, under the idea's row for its actions — with «La idea no está en la cola.» (queue), «No he creado el trabajo.» (start) or «La idea sigue como estaba.» (edit, drop, to Jira), the fix's button (`terminal` opens Terminal at the repo, `settings` and `git` as W159; any other fix shows no button) and the detail folded; if its IPC call rejects, it shall show «No he podido leer el Libretto de este repo.» / «No puedo enseñarte su cola.», «No he podido poner la idea en la cola.» / «Tu texto sigue en el cuadro.», or «No he podido hacer eso con la idea.» / «La idea sigue como estaba.», with «Volver a intentar» that repeats the same call and the rejection as W654 folds it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts libretto errors are problems with their fix
- **W659** If the doctor's call rejects, then the tools list shall show the `doctor` row as a `Problem` «No he podido comprobar tus herramientas.» / «No sé qué herramientas te faltan.» with «Volver a comprobar», which runs the doctor again, and the rejection folded as W654.
  Proof: src/renderer/doctor.test.ts a doctor that could not check offers to check again
- **W660** When answering a card, composing, pausing, resuming or compacting finds the workspace's agent gone, or its pane refuses the keys, then main shall answer «No se pudo enviar: ese trabajo ya no está» (unchanged, so N3 still reads it as gone) with `fix: 'reopen'`; its other refusals carry no `fix`. Ceiling: one test holds a case per call.
  Proof: src/main/status-answers.test.ts a reply to a gone agent offers to reopen it
  Proof: src/main/compact.test.ts compact types /compact only at the prompt
- **W661** When a card answer, the composer or «Compactar» gets `fix: 'reopen'`, its `Problem` shall offer «Volver a abrir» instead of «Volver a intentar» (W915 says what «Compactar»'s Problem offers otherwise); pressing it shall reopen the workspace as W141 (`workspaces.reopen(id, false)`), then re-list and select it, and on a W142 refusal show that refusal's sentence, W143's «Su agente no sigue hasta que lo vuelvas a abrir.», its detail and its own fix button (`forget`, `terminal`, as W143 does after W135) in its place; the composer keeps its text. Ceiling: one test per place holds both paths; for «Compactar», the offer is proved and the reopen path is the shared `ReplyProblem`'s.
  Proof: src/renderer/components/composer.test.tsx a gone reply offers to reopen
  Proof: src/renderer/components/agentcard.test.tsx a gone answer offers to reopen
  Proof: src/renderer/context.test.ts compact sends once and shows a refusal
### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

- **W700** While a work is stopped (`isStopped`: `stateOf` answers `stopped`, or the record is `merged` and its session is not `alive`), its sidebar row's fact shall be its state's words, whatever its last question, stuck line or context was.
  Proof: src/renderer/stopped.test.ts a stopped row reads as stopped
- **W701** While a work is stopped, its «Todos» card (W81) shall show the same «… cortados» text with the class `cut` in place of the running count, and its last activity as «Lo último: {text}» followed by its age; a live card in the same test keeps «{n} subagentes» and the bare text. One test holds a case per clause.
  Proof: src/renderer/stopped.test.ts a stopped card reads as stopped
- **W702** Each workspace row shall hold in its markup its close action as a `<button>` inside the same bordered `.ws-card` element as the row's button, after it, an icon for a work that is not merged and, for a merged one, the text «Cerrar trabajo…» while the workspace's `alive` is true and «Cerrar trabajo» while it is false, with the accessible name «Cerrar trabajo {branch}» in all (when it is visible is W1461's); no button named «Quitar» or «Quitar {branch}» shall remain in a workspace row. One test holds a case per clause.
  Proof: src/renderer/closework.test.ts the close action sits inside the card
### Copy and empty-state polish (copy-polish, 9 dic 2026)

- **W720** While no Jira token is saved, while the status is being read, or if reading it fails, the top bar shall show no session chip; with a token it shall show the account, with its avatar or initials and its «Jira» tag, and open Ajustes on click. (The one «Jira: sin conectar» is the sidebar's, I12.) Ceiling: one test holds both states.
  Proof: src/renderer/settings/settings.test.ts top bar falls back to initials, and shows no chip when nothing is connected
- **W721** Every Spanish text that names the terminal shall use the feminine; F39's button reads «Volver a la terminal ⌘⇧E» (F39 amended in `spec-flow-status.md`). The pane's header label going through `t('terminal')` is a code rule (S16), checked by the i18n scan, not by this criterion.
  Proof: src/renderer/flow/boxes.test.ts the code can be seen large in the centre
- **W722** A QA criterion row whose entry has one step shall say «1 paso» in its summary, and one with several «{n} pasos».
  Proof: src/renderer/qa-screen.test.ts a criterion row says 1 paso
- **W723** The «Ver cómo» dialog shall hold exactly one button named «Cerrar», which closes it.
  Proof: src/renderer/qa-screen.test.ts a criterion shows how it was tested
- **W724** The bug form's subtitle shall read «Rellenado con lo que vio el agente.»
  Proof: src/renderer/qa-screen.test.ts a failed criterion becomes a bug
- **W725** While no Jira token is saved, the bug form shall say «Con Jira conectado podrías crearlo allí.» with a button «Abrir Ajustes» that closes the form and opens Ajustes; with a token saved, while the status is still being read, or if reading it fails, the line and the button shall be absent. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-screen.test.ts a bug form without Jira says Jira could create it
- **W730** The idea box of the Libretto screen shall show, under it, «⌘↩ encola la idea. Hace un commit solo de su archivo, en la rama actual del repo.», directly under the box's row and above any queue error
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the queue and queues an idea

W726–W728, I3 and I29 (work-inbox), W729 (avisos) and F39 (flow-status) live in `spec-work-inbox.md`, `spec-avisos.md` and `spec-flow-status.md`. The chip's text has no criterion in settings (S8 names no text).

### Palette actions and work states (palette-actions, 9 dic 2026)

- **W740** With an empty box, after W55's items the palette shall list the actions Light theme, Dark theme, Auto theme, Original palette, Graphite palette, «Language: Español», «Language: English», «Language: System», Connect Jira, Connect GitHub and Connect GitLab, in that order, after Tutorial and before the works, written in the window's language (Spanish: Tema claro, Tema oscuro, Tema automático, Paleta original, Paleta grafito, «Idioma: Español», «Idioma: English», «Idioma: Sistema», Conectar Jira, Conectar GitHub, Conectar GitLab; the language names are each language's own, in both windows). The five screens are the eight entries Trabajo to Ajustes.
  Proof: src/renderer/palette/palette.test.ts the palette lists settings actions
- **W741** When the box holds words of an item's label in either language, whichever language the window speaks, the palette shall keep the item: «oscuro» and «dark» keep the dark-theme action, «idioma» and «language» the three language actions, «tasks» and «tareas» the Tareas screen and «jira» the Connect Jira action; every typed word must still match: «dark claro» keeps no item, because no item's text holds both. Ceiling: one test holds a case per clause.
  Proof: src/renderer/palette/palette.test.ts the palette finds actions in both languages
- **W742** The light, dark and auto items call `ui.set({ theme })`; while a one-sided theme is worn they add `palette: 'original'` (W1593), which is what Settings offers there by its cards (W57).
  Proof: src/renderer/palette/palette.test.ts theme palette and language items set their value
- **W743** Running Connect Jira, Connect GitHub or Connect GitLab shall show Settings with that connection's row expanded (its `aria-expanded` true once its status has loaded) and leave every other row as it was, both from another screen and when Settings is already open with the row folded.
  Proof: src/renderer/palette/palette.test.ts connect items open their settings row
- **W744** Each workspace item shall show its state beside its label as the sidebar writes it (`StateLabel`: working, needs you, done, paused, stopped, or Merged for a merged work, with the `.state.<state>` class), while its label stays «{branch} · {repo}».
  Proof: src/renderer/palette/palette.test.ts a work shows its state
- **W745** Among the workspace items, those whose state is needs-you shall come first, every other keeping the workspaces' own order, with an empty box and after filtering alike; screens and actions stay before the works. The order is computed when the palette renders; a state change while it is open reorders on the next render and keeps the highlight index (assumed).
  Proof: src/renderer/palette/palette.test.ts works that need you come first
- **W746** The words of a work's state, in both languages («needs you»/«necesita», «working»/«trabajando», «stopped»/«parado», «done»/«terminado», «paused»/«en pausa», «Merged»/«Fusionado»), shall be search text of that work only (a merged work answers to «Merged»/«Fusionada» and not to its agent's state), so «necesita» keeps the works that need you and no screen, action, MR or task.
  Proof: src/renderer/palette/palette.test.ts a work is found by its state

### Qué me toca en una línea (nextup-one-line, 9 dic 2026)

- **W760** «Qué me toca» shall show, in this order: W874's approvals chip when it applies; one chip «{name} te necesita», named as W1451 says, per `agent` item of N1 without `stop` whose workspace the window knows, in N1's order, at most 3, then «+{n}» with n the rest of those known agents; then, when N1 holds `task` items, exactly one chip «1 tarea por empezar ›» or «{n} tareas por empezar ›», n being the number of `task` items (this count leaves out tasks with a work, so it may differ from the sidebar's I12/I17 count); then, only on Trabajo and Tareas, where N2 answers it, «⌘↩ siguiente». It shall show no chip naming a task. An `agent` item with no known workspace is neither drawn nor counted; when nothing is drawable the strip shall not render. Ceiling: one test holds a case per clause.
  Proof: src/renderer/nextup.test.ts the strip shows agents first and one chip for the tasks
  Proof: src/renderer/nextup.test.ts up next is in the top bar on every screen
- **W761** When the person clicks the tasks chip, Atril shall show Tareas and open no dialog.
  Proof: src/renderer/nextup.test.ts the tasks chip opens tareas
- **W762** «Qué me toca» shall never wrap: `.nextup` shall have `flex-wrap: nowrap`; an agent chip shall be cut with «…» (`text-overflow: ellipsis`, `min-width: 0`, a `max-width`) and carry its full text as `title`; the title, the tasks chip, «+{n}» and the hint shall not shrink (`flex-shrink: 0`). Ceiling: jsdom has no layout; the test reads these rules from `styles.css` and the chip's `title`, and the real window's single line is seen in the drive.
  Proof: src/renderer/nextup.test.ts the strip never wraps

### Spec check button (spec-check-button, 9 dic 2026)

- **W950** While a repo's Libretto state holds the `queued` and `inFlight` lists, its screen shall show a «Comprobar specs» button; a repo that does not follow Libretto (state `none`) shall show none. Ceiling: one test holds both.
  Proof: src/renderer/libretto.test.ts the check specs button is only for a repo that follows Libretto
- **W951** When main checks a repo's specs, it shall spawn exactly two processes, `bash <bundle>/skills/record-work/spec-drift --trace` and `bash <bundle>/skills/record-work/spec-drift --ears`, each with `cwd` the repo's path and `timeoutMs` 60000, and no other command.
  Proof: src/main/speccheck.test.ts runs only the bundled spec-drift in the repo with a timeout
- **W952** When `--trace` lists `orphan` lines, `unproven` entries or `--ears` prints `NOT EARS` lines, main shall answer `{ orphans, unproven, notEars }` where `orphans` is the files in order, and `unproven` and `notEars` are groups `{ capability, file, criteria }` — `capability` being the name of the folder holding the file (`.agents/specs/mr/spec.md` → `mr`, `.agents/changes/foo/proposal.md` → `foo`), one group per file, criteria in the order printed, each text without its `**` marks, an `unproven` one cut to 160 characters with «…» and a `NOT EARS` one as the script cut it (70 characters and «…») — leaving out dead `Governs:` and joined lines.
  Proof: src/main/speccheck.test.ts reads orphans and criteria by capability from a real repo
- **W953** If `--trace` finds no orphan (after W1186's filter) and no unproven criterion and `--ears` finds no `NOT EARS` line, then main shall answer `{ clear: true }`.
  Proof: src/main/speccheck.test.ts a repo without findings is clear
- **W961** If `--trace` prints «no specs found», then main shall answer `{ none: true }`, never `clear`, dropping any `NOT EARS` line `--ears` printed.
  Proof: src/main/speccheck.test.ts a repo without specs is none
- **W954** When the answer is findings, the window shall show under «Comprobar specs», each only when it has entries, «Archivos que ninguna spec gobierna: {n}» ({n} all the files) with the first 8 and «y {n} más» for the rest; «Criterios sin Proof», a colon and {n} ({n} the criteria, not the groups) with each capability's name, its spec file and its criteria; and «Criterios que no se pueden fallar: {n}» likewise by change file. When the answer is `clear` it shall show «Las specs están al día» and when `none` «Este repo todavía no tiene specs que comprobar.». Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts the spec check says its findings in words
- **W955** When the person presses «Mostrar en Finder» beside a file in the result (W1187), the window shall ask main to reveal `(repoId, file)`, main taking the path from the repo registry and answering `false` for an unknown id; main shall reveal only a path that is relative, has no `..` segment and, with links resolved, is an existing file inside the repo, and answer `false` for anything else without revealing.
  Proof: src/main/speccheck.test.ts only a real file inside the repo is revealed
  Proof: src/renderer/libretto.test.ts a file in the spec check is revealed from main
- **W956** If `--trace` or `--ears` exits 2 with «ripgrep» in its stderr, then the window shall show a Problem «No puedo comprobar las specs: falta ripgrep.» that says «spec-drift lo necesita para leer el repo.» and offers «Instalar ripgrep», which asks main to open Terminal with `brew install ripgrep` (W1437 applies), and «Volver a comprobar», which checks again.
  Proof: src/main/speccheck.test.ts a missing ripgrep is its own problem
  Proof: src/renderer/libretto.test.ts a missing ripgrep offers to install it
- **W957** If the bundled script is missing, a check hits its timeout (code 124; this wins over W956's ripgrep, which wins over the rest), a check exits with any other failure, or `--trace` prints neither its summary line nor «no specs found», then main shall answer an error naming what happened («No encuentro spec-drift, el comprobador de specs de Libretto.», «spec-drift no ha contestado en 60 s.» or «spec-drift ha fallado.»), «Las specs siguen sin comprobar.», stderr (or stdout) trimmed as `detail` and `fix: 'retry'`; the window shall show it as a Problem with «Volver a intentar» and the detail folded. Ceiling: one test holds a case per cause.
  Proof: src/main/speccheck.test.ts a missing script, a timeout and a crash are problems with a retry
  Proof: src/renderer/libretto.test.ts a failed spec check is a problem with a retry
- **W958** If the check's call is rejected, then the window shall show a Problem «No he podido comprobar las specs.» with «Las specs siguen sin comprobar.», the rejection folded as W654 and «Volver a intentar», which asks again.
  Proof: src/renderer/libretto.test.ts a rejected spec check retries
- **W959** While a check runs, the button shall read «Comprobando specs…» and be disabled.
  Proof: src/renderer/libretto.test.ts the spec check waits while it runs
- **W962** When the person picks another repo, the window shall drop the previous result and show no answer of a check still running for the old repo. Ceiling: one test holds both cases.
  Proof: src/renderer/libretto.test.ts the spec check forgets on another repo
- **W960** When the window asks to install `rg`, `installTool` shall open Terminal with `brew install ripgrep` (W1437 applies), any name outside W70's list still being refused.
  Proof: src/main/doctor.test.ts rg installs from Terminal
- **W963** The doctor's tool list shall stay git, tmux, claude, jira and libretto.
  Proof: src/main/doctor.test.ts rg is not a doctor row
### Compact needs-you row (compact-needs-you, 9 dic 2026)

- **W800** While a workspace in the sidebar is needs-you and not merged and its wait is known, its row shall show inside the row's button, as its fact, the next question's text for a `question`, «Asks for permission» for a `permission`, «Finished its turn» for any other kind, or «Sent» once every question of the call is answered, whole in its `title`; the row shall show no option, «Otra…», text field or answer button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W801** When the person clicks a needs-you row (its line included), the window shall select that work, from «Todos» too (into «Uno»), send no answer, and show the full card (W76) over its message box, where a digit key with the card focused answers it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W802** `styles.css` shall give `.ws-ask` `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis` and `color: var(--you-text)`. Ceiling: jsdom has no layout; the rules are read from the file and the single line is seen in the real window.
  Proof: src/renderer/components/agentcard.test.tsx the needs-you row stays one line
### One screen header (one-screen-header, 9 dic 2026)

- **W780** The shared header (`ScreenHeader`) shall render one `header.screen-head` holding, in this order: an `h1` with the screen's title and, when a count is given, the count in a `span.n`; when actions are given, one `div.screen-actions` with all of them; when a description is given, one `p.lead` with it. The `h1` shall hold no button, and with no actions there shall be no `.screen-actions`. Ceiling: one test holds a case per clause.
  Proof: src/renderer/screens.test.ts the shared header puts title, count, actions and description in that order
- **W781** As it is, except that Ajustes has no description: its `header.screen-head` shall hold no `p.lead`, since
  the sentence about the tokens belongs to its connections (S51).
  Proof: src/renderer/screens.test.ts every screen uses the shared header
- **W782** The seven screens shall share one box: a header from side to side, at least 48 px high, whose `h1` is 14 px and whose actions sit at the end of its line, and under it one centred column of 960 px at most with 24 px at each side; Ajustes and an opened MR (M43) use the whole width. A description that does not fit shall take a second line before it is cut. No other rule shall set their padding or width. Ceiling: read from `styles.css`; the layout is seen in the photos.
  Proof: src/renderer/screens.test.ts every screen shares one width and left edge
### Rows and welcome (rows-and-welcome, 9 dic 2026)

- **W820** A merged work's row in «Finished» shall read on its second line its repo, then « · Revisión» for a review session, then « · {model}» when the record holds a model other than `default` (`opus`, `sonnet`, `haiku`), then « · Auto» when the work is automatic; it shall never show the agent's name. A record with no model or `default` shows no model. Ceiling: one test holds a case per clause.
  Proof: src/renderer/sidebar.test.ts a finished row names its model, never the agent
- **W821** The tutorial's «Tu sesión» step shall read «Arriba a la derecha está la cuenta de Jira con la que entras. Púlsala para ir a Ajustes y reemplazar o borrar tu token.» (English key «Top right is the Jira account you are signed in with. Click it to go to Settings and replace or delete your token.»); when Jira is not connected the tutorial shall not show it (W540) and shall count one step less than with Jira (W541). Ceiling: one test holds a case per clause (the text with a token, the step absent and the total one lower without).
  Proof: src/renderer/tutorial.test.ts without Jira the session step is skipped
- **W822** Trabajo shall show no line of shortcuts under the composer; the keys stay in the «Trabajo» menu.
  Proof: src/renderer/look.test.ts no line of shortcuts sits under the message box
- **W823** The tutorial's welcome shall show, in this order, the Atril icon (an image of `build/icon.svg` with empty `alt`), the title «Bienvenido a Atril», the paragraph «Tus tareas de Jira, tus agentes de Claude y el flujo de Libretto, en una sola ventana. Te enseño cada pieza en tres minutos.», and the chain «Jira → Empezar → agente en su terminal → flujo Libretto → te avisa si te necesita» as an ordered list of five items «Jira», «Empezar», «agente en su terminal», «flujo Libretto», «te avisa si te necesita», items 2–5 starting with a «→» hidden from screen readers (their accessible text is the words alone), then «Saltar» and «Enséñamelo · 3 min». Ceiling: one test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts the welcome shows the icon and the chain

### Stop approval card (stop-approval-card, 9 dic 2026)

- **W870** When main answers `atril:status:wait` for a work whose wait is a `question`, it shall add `stop: { question, approve, halt }` exactly when the question due now (`next`) exists, is not multiSelect, has an option whose label — without W205's «(Recommended)/(Recomendado)» mark, trimmed — starts with `stop`, `halt`, `parar`, `para`, `detener` or `detente` (case ignored, then a non-letter or the end) — `halt` is the first such option's index —, `approve` is the index of the first option with the mark, else 0, and differs from `halt`, and that work's flow stage (`stageOf`) is `construir` with a checklist of at least one box and none closed. Otherwise the wait has no `stop`. `question` is `next`. Ceiling: one test holds a case per clause.
  Proof: src/main/stop.test.ts a stop is a stop-worded question before the first box
- **W871** While a work's wait has `stop`, its card (W76) shall show «Lista para aprobar» and a «Revisar y aprobar» button above the question's own options, which stay as W76 says.
  Proof: src/renderer/components/agentcard.test.tsx a stop card offers to review and approve
- **W872** When the person presses «Revisar y aprobar», Atril shall open one modal with the question's text, then `proposal.md`'s level-2 sections whose titles start with `Outcomes`, `Verification criteria`, `Approach` or `Checklist` (outside code fences), in file order, each from its heading up to the next level-2 heading, read-only; with none of them, the whole `proposal.md`; with no `proposal.md` (a change in the old layout), every document of the change whole, in `flow.docs` order; with no documents, «Este trabajo aún no tiene documentos de Libretto.». It shall offer «Seguir», «Cambiar el documento», «Parar» and «Cerrar»; Escape or «Cerrar» closes it without answering. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx the approval modal shows the proposal sections
- **W873** In that modal, «Seguir» shall send `{ option: approve, question }` and «Parar» `{ option: halt, question }` through the card's answer (W75, W339), close the modal, and the card shall show «Enviando…» then «Enviado», or the problem with «Volver a intentar» (W340); «Cambiar el documento» shall send nothing, close the modal and open F13's editor on Spec for that work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx the approval modal answers the stop or opens the editor
- **W874** When N1 holds `stop` agents whose workspace the window knows, «Qué me toca» shall show first one chip «1 por aprobar ›» or «{n} por aprobar ›» (n those agents), and clicking it shall open the first of them; those agents shall be neither drawn as «{branch} te necesita» chips nor counted in W760's «+{n}», and the rest of W760 holds for the others. «Open» means what N2 does for an agent item: show that workspace.
  Proof: src/renderer/nextup.test.ts approvals come first as one chip
### While you were away (while-away, 9 dic 2026)

- **W890** When the window reports a new selected work (`away.visit(id | null)`), main shall write the current time (epoch ms) to `<ATRIL_HOME>/seen.json` for the work it leaves and for the work it arrives at, keeping every other entry, also when switches overlap (one write at a time); on `before-quit` (`stampNow()`) it shall write it for the work selected then, and nothing when none is. Each write goes through a temp file and a rename, and leaves no temp file. A missing, unreadable or non-object `seen.json`, or a non-number entry, reads as empty and is replaced whole on the next write. Ceiling: one test holds a case per clause; the `before-quit` line in `index.ts` is seen in the real app.
  Proof: src/main/away.test.ts stamps the work left, the work arrived at and the one selected at quit
  Proof: src/main/away.test.ts switches that overlap keep every stamp
  Proof: src/main/away.test.ts a damaged seen file reads as empty
- **W891** When `visit(id)` arrives at a work whose stamp is at least 10 minutes old, main shall return, from the stamp on: `commits`, the work's commits over `workBase..HEAD` with committer time at or after the stamp, newest first, each with its short id and subject; `boxes`, the texts of the current change's closed boxes (F36) whose closing commit is one of `commits`, in checklist order; `asked`, the number of the work's `asks` activity lines with `at` (seconds) at or after the stamp; `answered`, how many of those have any later activity line of another kind (not only the next one); and `since`, the stamp in epoch ms. It shall run no command but `git`. Ceiling: one test holds a case per field.
  Proof: src/main/away.test.ts a work left for a while is summarised since then
- **W892** `visit` shall return `null` when the work has no stamp, when its stamp is less than 10 minutes old, when it is the work already selected, when it is not a flow workspace (W91), when `id` is `null`, or when the summary has no commit, no box and `asked` is 0.
  Proof: src/main/away.test.ts no summary without a stamp, too soon, the same work or nothing new
- **W893** When a summary arrives for the selected work, the work screen shall show, as a child of `main.center` right after the notes row (W1492), which is always in the page, and before the enlarged code and `.panes` (also while the code is enlarged), a card titled «Mientras no estabas» with «desde {ago}» (the activity feed's `ago` of `since / 1000`); «{n} casillas cerradas» / «1 casilla cerrada» followed by the box texts; «{n} commits» / «1 commit» followed by up to 5 subjects, then «y {n} más»; «1 pregunta» / «{n} preguntas», then «, » and «ninguna respondida» / «1 respondida» / «{m} respondidas»; each of those rows only when its count is above 0; and «Ahora:» with the work's `StateLabel`. A subject or box text shall be one line cut with «…» and carry its full text as `title`. Ceiling: one test holds a case per row.
  Proof: src/renderer/away.test.ts the card says what happened while you were away
- **W894** The card shall hide when the person presses «Entendido», and when another work is selected. Ceiling: one test holds a case per way.
  Proof: src/renderer/away.test.ts understood or another work hides the card
- **W896** A summary that arrives after its work stopped being the selected one shall not show.
  Proof: src/renderer/away.test.ts a late summary for a work left meanwhile never shows
- **W895** The card (`.away`) shall have `max-height: 30vh` (`15vh` while the «Por revisar» card shows, and hidden then in a window of 760 px or less or beside a waiting work's card, W1449), `overflow-y: auto` and `flex-shrink: 0`, and its rules (`.away…`) shall use only colour tokens, so W337's terminal minimum holds. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, the real window is seen in the photo.
  Proof: src/renderer/away.test.ts the card scrolls inside itself
### Context meter (context-meter, 9 dic 2026)

- **W910** When main reads a session's context, it shall take the last path ending `.jsonl` in `$ATRIL_HOME/transcripts/<session>`, read at most its last 1 MiB (1 048 576 bytes), and answer the tokens of the last line, in file order, whose `message.usage` sums `input_tokens + cache_creation_input_tokens + cache_read_input_tokens` above 0 (a missing or non-numeric field counts 0; `output_tokens` never counts); it shall answer nothing when the transcripts file or that transcript is missing, when no such line lies in the tail, or when a line with `type` `system` and `subtype` `compact_boundary` comes after it. Lines of other transcripts and of `subagents/` never count. Ceiling: one test holds a case per clause.
  Proof: src/main/context.test.ts the context is the newest answer's input in the tail
- **W911** The reading's window shall be 1 000 000 when that line's `message.model` ends in `[1m]`, or when any usage line read from that session's tails since Atril started summed above 200 000; else 200 000. Its percent shall be `floor(100 × tokens / window)`, at most 100. Ceiling: one test holds a case per clause.
  Proof: src/main/context.test.ts the window is 1M only when the model or the usage says so
- **W912** Every 30 s, with the cost poll (W93), main shall compute each workspace record's reading and push `atril:context:changed` with the workspace id and `{ percent, window }` (or null) only when it differs from the last one pushed for that id, an id never pushed counting as null; `cost.context(workspaceId)` (`atril:cost:context`) answers the same `{ percent, window }` or null on demand, null for an unknown id.
  Proof: src/main/context.test.ts the reading is pushed only when it changes
- **W913** When the person presses «Compactar» (`status.compact(id)`), main shall type `/compact` and Enter into that workspace's own pane (`sendText`) only if the agent state the row reads (`hookState`, where an answered wait (W460) and a turn end behind a running subagent (W199) read `working`) is `done`, `idle` (W1162), or `needs-you` with a turn-end wait; otherwise it shall type nothing and answer «Ese agente no está esperando en su prompt: compacta cuando acabe su turno.» with no `fix`. A damaged or unreadable `workspaces.json` answers its state Problem's sentence with no `fix`, typing nothing, as pausing does; a session or pane that is gone, or keys the pane refuses, answer W660's refusal. Ceiling: one test holds a case per state (working, question, permission, paused, behind a subagent, turn end, done, idle, gone); the answered wait is W460's state and is proved by W460's tests.
  Proof: src/main/compact.test.ts compact types /compact only at the prompt
- **W914** While a work is not stopped (W700) and its reading is 90 % or more, its row shall have beside the row's button, whatever its fact, a «Compactar» button named «Compactar el contexto de {branch}» with «Contexto {n} %» as its `title`, and that text, in `--you-text`, shall be its fact when nothing before it in W1455 applies; below 90 % or with no reading, neither. Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts the row shows the context only when it is nearly full
  Proof: src/renderer/context.test.ts a full context keeps its button while the row says something else
- **W915** While «Compactar» waits for main's answer it shall read «Compactando…» and be disabled; a refusal shall show under the row as a Problem with main's text, «Su contexto sigue como estaba.», no fix button (the fix is waiting for the turn to end, which no button does), and «Cerrar aviso», which closes it; W660's `reopen` refusal shows main's text, «Su contexto sigue como estaba.» and «Volver a abrir» (W661, the composer's `ReplyProblem`); pressing «Compactar» again clears the last refusal before asking main. The compact refusal has its own place under the row, independent of the close refusal (W135). Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts compact sends once and shows a refusal


### Agent going round (agent-going-round, 9 dic 2026)

- **W930** When a Bash call of the main agent (no `agent_id` in the payload) ends, the hook shall keep in the session's state file, carried unchanged across every other event, `stuck: { key, cmd, n, since, at, id }`: a failure whose `tool_use_id` equals the stored `id` changes nothing; on a failure (`PostToolUseFailure` for Bash, or a `PostToolUse` for Bash that A3 reads as failed) whose key — the SHA-1, first 16 hex characters, of `tool_input.command` with whitespace runs collapsed to one space and trimmed — equals the stored key, `n` grows by 1 and `at` becomes now; on a failure with another key, or with none stored, it becomes `{ key, cmd: the first 60 characters of the collapsed command, n: 1, since: now, at: now }`, each with `id` the call's `tool_use_id` when it has one; on a `PostToolUse` for Bash that A3 does not read as failed, and on `UserPromptSubmit`, it is removed. The whole command is never written. Ceiling: one test holds a case per clause.
  Proof: src/main/activity.test.ts the same failing command is counted in a row
- **W931** Atril's hook settings shall register Claude Code's `PostToolUseFailure` event with the same hook command as the other events.
  Proof: src/main/activity.test.ts the failure event is registered
- **W932** While a work is stuck-visible — no pause mark (W86), its hook file's `state` is `working` with no `waiting` (so neither W199 nor W290 holds), and `stuck.n` ≥ 3 — the first line of its activity shall be «Atascado en {cmd}» (kind `stuck`, the stored `cmd`); otherwise no such line; after a pause through Atril the feed drops it without waiting for a hook event.
  Proof: src/main/status-lifecycle.test.ts a command failing three times in a row tops the feed while working
  Proof: src/main/status-lifecycle.test.ts a pause drops the stuck line from the feed without a hook event
- **W933** While a work reads `working` in the window and its first activity line is of kind `stuck`, its sidebar row and Trabajo's header shall show it, localised («Stuck on {cmd}» in English), in the `--you-text` colour, with a «Pausar» button that calls `status.pause` for that work (W86) and shows a refusal's text beside it; the row then shows no other activity subtitle. Without such a line, or in any other state (a dead pane can leave a `working` file behind), neither shows it.
  Proof: src/renderer/stuck.test.ts a stuck agent says so on its row and header with pause
  Proof: src/renderer/stuck.test.ts a stopped or paused work shows no stuck line
- **W934** When main's poll sees a stuck-visible work (W932) whose streak (`key` and `since`) it has not seen before, it shall record the streak and, unless this is its first pass, call its `stuck` callback with «Atascado en {cmd}», which main adds as a `stuck` notice through `avisos.onAgent`; the poll sends no key and no text to the agent.
  Proof: src/main/status-lifecycle.test.ts a stuck agent is announced once per streak and never interrupted

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

- **W1001** When `scripts/land.py` lands a change, it shall treat a criterion as an amendment only when its first line has `(amended` directly after the bold id (`- **ID** (amended…)`), replacing the existing criterion in place; a criterion that mentions «(amended» anywhere else is a new criterion and shall be appended, with exit code 0, and one that reuses an existing id is refused with a non-zero exit and «{id} already in {cap}». Ceiling: one test holds a case per clause.
  Proof: scripts/land.test.ts a criterion that mentions the word is new, a marked one replaces

### Copy diagnostics (copy-diagnostics, 13 dic 2026)

- **W1020** When main builds the report (`diagnose`), it shall answer plain text of these lines in this order: `Atril diagnostics`, `Atril: <version>`, `macOS: <version>` (each the first `\d+(\.\d+)*` of the app's string, else `unknown`), `Language: <resolved> (<choice>)`, `Theme: <choice>`, a `Tools:` block with one `  <tool>: <version>` line per doctor tool (`  <tool>: not responding` when it is not `ok`, `ok` when its line has no digit), `Hooks: registered` only when `$ATRIL_HOME/hooks.json` parses and holds every event of `hooksSettings()` (else `Hooks: not registered`), `tmux sessions: <n>` counting distinct session names beginning `atril-` among all panes, a `Works:` block with one `  atril-<id>: alive|stopped` line per work record (`  (unnamed): alive|stopped` when the name fails the pattern; `  (none)` for no records), the name and the check both from `sessionName(record.id)`, and a `Connections:` block with `  Jira: yes|no`, `  GitHub: yes|no`, `  GitLab: yes|no` from each `status().saved`; the report shall have no errors section. Ceiling: one test holds the whole text with a case per clause (a missing tool, a hooks file lacking an event, a stopped work, an `atril-` session of no work, a non-`atril-` session not counted).
  Proof: src/main/diagnostics.test.ts the report lists versions, tools, hooks, sessions, works and connections
- **W1021** The report shall hold nothing but those fixed words, numbers and names: given a Jira status with a token, an e-mail, an account name and a site URL with credentials, a GitHub and a GitLab status the same, a tool whose version line and stderr hold an e-mail and a token, a work record whose branch, jira key and path hold an e-mail and a token, a session named `atril-` followed by a token, and a home folder holding the user's name, then none of those strings, no `@`, no `://` and no copy of `ATRIL_HOME` shall appear in the text. Ceiling: the seeded strings are asserted absent one by one, and the text is checked against an allow-list pattern per line.
  Proof: src/main/diagnostics.test.ts no token, e-mail, address or path can reach the report
- **W1022** When the window calls `diagnostics.copy()` (`atril:diagnostics:copy`), main shall write the W1020 report to the clipboard once and answer `{ copied: true }`; when the clipboard write throws it shall answer `{ error }` with a sentence in the person's language and the error's message as `detail`. Neither answer carries the report text. Ceiling: one test holds the success and the throwing write (building the report cannot throw, W1023).
  Proof: src/main/diagnostics.test.ts copy writes the clipboard once and answers copied
- **W1023** When one source of the report fails (the doctor rejecting, the tmux runner rejecting, `workspaces.json` damaged, a `status()` rejecting), its lines shall read `unavailable` (`Tools: unavailable`, `tmux sessions: unavailable` and `Works: unavailable`, `Works: unavailable`, `  Jira: unavailable`) and every other line shall still be written. Ceiling: one test holds a case per source; a tmux that exits non-zero is not a failure and reads `tmux sessions: 0`.
  Proof: src/main/diagnostics.test.ts a failing source reads unavailable and the rest stays

### Start Libretto in a repo (init-libretto, 13 dic 2026)

- **W1060** When the window asks main to start Libretto in a registered repo whose folder exists (`libretto.init(repoId)`, IPC `atril:libretto:init`, `initLibretto(repoId)` in `libretto.ts`), main shall run `libretto init` (argv exactly `['init']`, no shell) with the repo's registered path as `cwd` and a 15 s limit, and answer `{ ok: true }` when it exits 0; an unknown repo id answers «No hay ningún repo «{id}»» and runs nothing; a missing folder answers as W1183. Ceiling: one test holds a case per clause, with a fake `libretto` on a test-only PATH that records its argv and cwd and writes `.agents/changes/.gitkeep`, after which `librettoState` no longer answers `{ none: true }`; where the real CLI is on PATH, «the real libretto init bootstraps a temp repo» (`src/main/libretto.test.ts`) also runs it in a temp git repo (never a real one) and sees its three files, uncommitted — an extra check, skipped elsewhere, not the clause's proof.
  Proof: src/main/libretto.test.ts libretto init runs in the repo and its layout reads as Libretto
- **W1061** If `libretto` is not found (exit 127), then main shall answer «No encuentro el comando libretto en este Mac.»; if it exits with any other non-zero code (a timeout's 124 included), then «Libretto no ha podido empezar en este repo.»; both with `detail` the trimmed stderr, else the trimmed stdout, else «exit {code}», and `fix: 'terminal'`. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts a failed libretto init says why and offers Terminal
- **W1062** When the person presses «Iniciar Libretto», the screen shall call `libretto.init` once with the picked repo's id, show the button as «Iniciando…» and disabled until main answers, and on `{ ok: true }` read the repo's state and the chips' counts again, so the text box and «En cola» show and «Iniciar Libretto» is gone. If the person picks another repo before the answer (even coming back to the same one), the busy state and any init Problem are cleared and the late answer is dropped; a repo change also clears an init Problem already shown. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a repo without Libretto offers to start it
  Proof: src/renderer/libretto.test.ts an Iniciar Libretto answer after a repo change is dropped
- **W1063** If starting Libretto fails, then the screen shall show under the button a `Problem` with main's sentence, «El repo sigue sin Libretto.», «Abrir en Terminal», which opens Terminal at the repo, and main's `detail` folded under «Ver detalle»; if the IPC call rejects, «No he podido iniciar Libretto.», «El repo sigue sin Libretto.», «Volver a intentar», which calls `libretto.init` again, and the rejection folded as W654; the button stays. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a failed Iniciar Libretto is a problem with its fix

### Work report (work-report, 13 dic 2026)

- **W1043** While a work is selected and its flow names a change, the palette shall list the action «Copiar informe» («Copy report»; either language's words find it, W741) after W740's actions and before the works; with no work selected, or a selected work whose flow names no change, it is not listed. Running it shall show that work on Trabajo in «Uno», as opening its palette item does, open the panel drawer on a narrow window (W521), switch the panel to its Libretto tab and copy exactly as W1042's button does, whose «Copiado» or problem then shows on the «Cambio:» line; while a copy waits, running it still shows the work, the drawer and the tab but asks nothing more. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/report.test.ts the palette copies the selected work's report on its panel

### Reviewer findings (reviewer-findings, 14 dic 2026)

- **W1103** The bundled `resources/libretto/skills/review-work/SKILL.md` shall contain, verbatim, the sentence «Once the fix pass ends, write the section `## Review findings` at the end of the change's `proposal.md`, replacing any earlier one: one line per finding, in the order they came back, starting `- fixed:`, `- stopped:`, `- not ours:` or `- accepted:`, or the single line `Nothing found.` when the reviewer returned nothing found; a reviewer that did not return twice is one `- stopped:` line; a change with no `proposal.md` gets no section.»; and it shall carry a fenced block whose first line is `## Review findings` and whose body, without its fence lines, W1100's parser reads as four findings, `fixed`, `stopped`, `not ours` and `accepted` in that order.
  Proof: src/renderer/flow/findings.test.ts the bundled review-work skill writes the section the panel reads
### Lessons in Libretto (lessons-view, 14 dic 2026)

- **W1080** `readLessons(repoPath)` shall answer `{ groups: [] }` when the repo has no lessons file under W175's rule (a missing file, or `.agents` or `lessons.md` a link) or a file with no line starting `## `; otherwise it shall read CRLF as LF, split the file at each line starting `## `, ignore the text before the first, and give each entry `date`, `change` and `seam` from its heading's ` · ` parts (first, middle ones joined by ` · `, last; a heading with fewer than three parts: `date` and `change` from what is there, `seam` `''`), `text` its body with surrounding blank lines trimmed, and `resolved` true exactly when a body line starts with `Resolved:`. Entries are grouped by `seam` as written; groups ordered with digit-led seams first by their leading number then by text, then other seams by text, `''` last; entries in a group newest first (reverse file order). Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts the lessons ledger is read and grouped by seam
- **W1081** If the lessons file exists under W175's rule but cannot be read, `readLessons` shall answer `{ error: «No he podido leer las lecciones de este repo.», detail: <the errno code> }`.
  Proof: src/main/libretto.test.ts an unreadable lessons file says so with its code
- **W1082** While the repo has no open retro work (W1182), `startRetro(repoId)` shall open a work through `openWorktree` with `worktree: true` on branch `retro/<today, local YYYY-MM-DD>`, or the first of `retro/<date>-2`, `-3`… whose local branch does not exist, with agent `claude` and the first message exactly `/libretto:libretto-retro`; a repo that works in place with uncommitted changes still gets its own folder, and its copy stays on its branch with its changes; an unknown repo answers «No hay ningún repo «{id}»» and opens nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts a retro opens a work whose first message is the retro command
- **W1083** For the selected repo, the Libretto screen shall show, at its end — after «En curso», after «Este repo no usa Libretto» when it has no changes folder and has lessons, or after the queue's Problem when it failed to load — a heading «Lecciones» with the number of lessons, and one folded group per seam (`details`, closed) whose summary is the seam («Sin fase» for `''`) and its count; opened, each lesson shows «dd/mm · <change>» (the date as written when it is not `YYYY-MM-DD`), its text with its line breaks, and «resuelta» when `resolved`. It shall read them whenever it reads the queue, at least on entering the screen, on changing repo and on «Actualizar». Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the repo's lessons grouped by seam
- **W1084** When the selected repo answers `{ groups: [] }`, the section shall show «Este repo aún no tiene lecciones.» and no «Retro» button, also when the queue failed to load; but while that empty answer comes with the state `{ none: true }`, W1183's missing folder, or no state answer yet for the selected repo, the section (heading included) shall not show at all; a repo change clears the previous repo's state and its Problem at once. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a repo without lessons says so and offers no retro
  Proof: src/renderer/libretto.test.ts a repo without Libretto shows no lessons section
- **W1085** With at least one lesson, the section shall offer «Retro» and the hint «Retro abre un trabajo nuevo que lanza /libretto:libretto-retro sobre estas lecciones.»; pressing it shall call `libretto.retro(repoId)` once (the button disabled until the answer) and, on a work, go to it in Trabajo; on a refusal it shall show W653's `Problem` under the heading with «No he creado el trabajo.» and the refusal's fix; on a rejected call «No he podido empezar la retro.», «No he creado el trabajo.» and «Volver a intentar»; nothing shall call `libretto.retro` without that press. A refusal shall go away when the queue is read again («Actualizar»); an answer that arrives after another repo was picked shall neither show nor open its work, and the new repo's «Retro» is enabled at once. Ceiling: one test holds a case per clause, the late answer its own.
  Proof: src/renderer/libretto.test.ts Retro opens a retro work only when pressed
  Proof: src/renderer/libretto.test.ts a retro answer for a repo left meanwhile is dropped
- **W1086** When `libretto.lessons` answers an error or rejects, the section shall show a `Problem` with that error (or «No he podido leer las lecciones de este repo.» and the rejection folded as W654), «No puedo enseñarte sus lecciones.» and «Volver a intentar», which reads them again.
  Proof: src/renderer/libretto.test.ts unreadable lessons read as a problem with try again
- **W1087** The section's rules (`.lbles…`) in `styles.css` shall use only colour tokens.
  Proof: src/renderer/libretto.test.ts the lessons styles use only colour tokens

### QA status and flow (qa-status-flow, 16 dic 2026)

- **W1161** While a work's hook state reads `done` (W220, or W580's reading; applied after W460 and W199, so it only ever turns a final `done`) and the work is not a review and its flow stage (F1–F12 over its record's path and base commit) is Entrada, Spec or Plan, main shall read the work as `needs-you`, and `waitOf` shall answer `{ kind: 'turn-end', text }` with the state file's `text` exactly as stored («Claude dice: <words>», or «Claude ha terminado» for a Stop with no words). It then behaves as any turn end does today: one notice per entry whose kind V3 reads from that text (`done` for both texts), shown on the Mac as W15 routes it, and Automático answers it with «Sigue» (W205's turn-end rule). With the stage Construir, Terminado, Aterrizado or «sin Libretto», or a review, `done` stays. A work with no change folder and no commit past its base is Entrada (F10), so a work that never uses a checklist reads «te necesita» until its first commit and `done` after it (Aterrizado, F6). Ceiling: one test holds a case per clause.
  Proof: src/main/status-lifecycle.test.ts a turn that ends before the change has a checklist needs you
- **W1162** When main starts an agent whose command carries no first message — a new work with no request text and no task, and every reopen (W141, which never sends one) — it shall write the session's state file as `{ state: 'idle', at }` before the agent starts, replacing any older one, a pending question or permission included (the reopened agent starts at its prompt and no longer holds it); a work started with a first message (a request, a task, «Empezar» on a queued idea) gets no such file and, until its first hook event, reads `working` as today. `hookState` shall answer `idle` for that file; Atril shall send no notice for it (W15 counts only `needs-you` and `done`); Automático shall leave it alone (W205); the first hook event replaces it. Every other reader that compares the state with a named one treats `idle` as none of them: it is not stopped (W700), not listed in the strip «Qué me toca» (N1 lists `needs-you`), shows no «Pausar» (W86, `working` only) and no agent card (`needs-you` only). Ceiling: one test holds a case per clause.
  Proof: src/main/status-lifecycle.test.ts an agent started with nothing to do waits at its prompt
- **W1163** If the hook gets Claude Code's idle reminder (W195) while the state file says `idle`, then it shall leave the file byte for byte as it was (no `needs-you`, no text, no `idle: true` flag) and write no activity line.
  Proof: src/main/status-lifecycle.test.ts the idle reminder keeps an agent waiting at its prompt
- **W1164** `StateLabel` shall write `idle` as «en espera» («waiting») in a `span.state.idle`, whose colour is `.state`'s own `--sub`, with the icon `idle` (a circle with three dots) carrying no `spin` class; the palette's state words (`STATE_KEYS`) include it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/statelabel.test.tsx an agent at its prompt reads en espera
- **W1166** When the hook gets `Stop` and answers it with a block (W217), the activity line it appends shall be «Claude dice: <words>» when the transcript tail has words (as today) and otherwise «Sigue: le quedan casillas abiertas», never «Claude ha terminado»; an unblocked Stop keeps today's line. While the language is English the window shows that line as «Keeps going: boxes still open». Ceiling: one test holds a case per clause.
  Proof: src/main/agent-hook-stop.test.ts a blocked stop with no words says it keeps going
  Proof: src/preload/activity-i18n.test.ts the keeps-going line is said in english
- **W1167** A «Todos» card of a work that is not stopped shall show «Contexto {n} %» from 70 %, and from 90 % with class `full` and a «Compactar» button named «Compactar el contexto de {branch}», the button outside the card's main button so pressing it never opens the work (W82), and W915's busy text, refusals and their «Cerrar aviso» / «Volver a abrir» under that card; each card's refusal is its own (another card's press neither shows nor clears it), and a refusal on a card and on the same work's row are independent. Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts a todos card shows the context and compacts
### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- **W1180** When a workspace opens in `worktree` mode without `existing` and `refs/heads/<branch>` exists in the repo, Atril shall run `git worktree add <path> <branch>` (no `-b`) after W300's fetch, record `baseRef` and `baseCommit` as W300 when it finds a default ref (else `baseCommit` the repo's HEAD and no `baseRef`), and never delete that branch when the attempt is undone (a refused `prepare` or a tmux failure); a branch checked out in another folder is refused with W131's held-branch sentence. Ceiling: one test holds a case per clause.
  Proof: src/main/workspaces.test.ts a worktree opens on a local branch that already exists
- **W1181** When main reads a registered repo's Libretto state (`librettoStateFor(repoId)`, IPC `atril:libretto:state` and the counts of `atril:libretto:repos`), the `inFlight` list shall also hold the non-queued change folders of every record of that repo that is neither a `review` nor `merged`, whose `path` differs from the repo's path and exists, read as the checkout's are (W111's checklist counts); a name found in a work and in the checkout shall appear once, from the first work in the records' order holding it; a queued idea in a work's folder shall not appear; a checkout's queued idea whose name is in flight in a work (started from the queue) shall leave `queued` and count once, in flight; a repo whose own checkout has no `.agents/changes` stays `{ none: true }`. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts works in flight in a work's folder count on the repo
- **W1182** If a record of the repo that is not `merged` has a branch matching `retro/<YYYY-MM-DD>` or `retro/<YYYY-MM-DD>-<n>` (any date, alive or not), then `startRetro(repoId)` shall answer `{ workspace }` with the first such record (its `alive` read from tmux's pane list) and run no git and no other tmux command.
  Proof: src/main/libretto.test.ts a second retro goes to the open one
- **W1183** If a registered repo's folder does not exist, then `librettoStateFor(repoId)` and `initLibretto(repoId)` shall answer `{ error: «La carpeta de {repo} ya no existe ({path}).», fix: 'settings' }` and spawn nothing; `librettoCounts` for it answers `{ none: true, queued: 0, inFlight: 0 }`. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts a missing repo folder is said as such, not as a missing libretto
- **W1184** While the selected repo's state answers W1183's error, the Libretto screen shall show W653's `Problem` with that sentence, «No puedo enseñarte su cola.» and «Abrir Ajustes» (which opens Ajustes), and no «Iniciar Libretto», no «Comprobar specs» and no «Lecciones» section; the repo's button shall read «carpeta no encontrada» when its `health` is `missing` (and «no es un repo git» when `not-git`) in place of its counts. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a missing repo folder points to Settings, not to Iniciar Libretto
- **W1185** If a non-review work's repo is no longer registered, or its registered folder does not exist, then closing that work (`removeWorkspace`) shall run no git, stop nothing and answer `fix: 'forget'` with «No hay ningún repo «{id}»» or «La carpeta de {repo} ya no existe ({path}).», and forgetting it (W133) shall drop its record. Ceiling: one test holds a case per clause.
  Proof: src/main/workspaces.test.ts a work whose repo is gone can be forgotten from close
- **W1186** `checkSpecs` shall leave out of `orphans` every path starting `.agents/`; when that leaves no finding at all, it shall answer `{ clear: true }` (W953). Ceiling: one test holds both.
  Proof: src/main/speccheck.test.ts orphans under .agents are not counted
- **W1187** Every file the spec check shows (each orphan and the file of every «Criterios sin Proof» and «Criterios que no se pueden fallar» group, spec or change) shall be its path as text followed by a visible button «Mostrar en Finder» whose accessible name is «Mostrar {file} en Finder»; the path itself shall not be a button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts each file in the spec check has a Finder button
- **W1193** When `librettoStateFor` answers the `queued`/`inFlight` lists and `git -C <repo> ls-files -- .agents` exits 0 printing nothing and `git -C <repo> check-ignore -q .agents` does not exit 0, it shall add `untracked: true`; with any tracked file under `.agents`, an ignored `.agents`, or an `ls-files` that fails, it shall add nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts an uncommitted .agents folder is flagged
- **W1194** While the state carries `untracked: true`, the Libretto screen shall show, above «Comprobar specs», «.agents/ aún no está en git: los trabajos nuevos salen de la rama por defecto y no lo verán hasta que hagas commit.» with «Abrir en Terminal», which asks main for Terminal at the repo (`workspaces.terminal({ repoId })`); without it, neither shows. Ceiling: one test holds both.
  Proof: src/renderer/libretto.test.ts an uncommitted .agents folder is said with a Terminal button
- **W1189** On the QA screen, the bar's bold line (`.qa-bar b`, not W113's cards) shall be the chosen target's label, or the work's Jira key (else its branch) when there is no target, never «sin detectar»; an untested criterion's row shall show the tag «Sin probar» and no «Aún no probado.»; with no criteria the bar shall have no all-criteria button; with criteria it shall read «Probar todo» while no criterion has a report entry and «Reprobar todo» once one has, both doing W116's «Reprobar todo». Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-screen.test.ts the QA bar says what is missing without repeating itself
- **W1190** The `.sk-bar select` rule in `styles.css` shall set a border, `background: var(--card)` and `color: var(--text)`, colours only as tokens.
  Proof: src/renderer/theme.test.ts the skills repo select follows the theme

### Merged works clean up (merged-cleanup, 16 dic 2026)

- **W1200** When a sweep reaches a work whose record is `merged`, whose mode is `worktree` and whose folder exists, and every check of W1201–W1205 passes, main shall close it through `removeWorkspace`: its tmux session `atril-<id>` and that session's pane process are gone, `git worktree remove <path>` ran without `--force`, the folder is gone, `refs/heads/<branch>` still exists in the repo, its record is dropped (from the records as they are after the removal, so one written meanwhile stays) and its history line appended; other sessions on the same tmux server stay.
  Proof: src/main/cleanup.test.ts a merged clean work is removed, its session closed and its branch kept
  Proof: src/main/cleanup.test.ts a record written while a work is removed survives
- **W1201** If `git merge-base --is-ancestor HEAD <ref>` in the work's folder does not exit 0, where `<ref>` is W300's default ref of the repo (fetched once per repo per sweep), or the repo has no default ref, the sweep shall keep the work with `kept: { why: 'ahead', detail }`, `detail` holding the ref and `git log --oneline <ref>..HEAD` (at most 20 lines), one per line (with no ref: `origin/HEAD, origin/main, origin/master: none`), and leave its folder, session, branch and record otherwise as they were.
  Proof: src/main/cleanup.test.ts commits not in main keep the work with the reason
- **W1202** If `git status --porcelain` in the work's folder prints anything, the sweep shall keep it with `why: 'dirty'` and those lines (at most 20) as `detail`.
  Proof: src/main/cleanup.test.ts uncommitted changes keep the work with the reason
- **W1203** If a file listed by `git ls-files -z --others --ignored --exclude-standard --directory` in the work's folder (each listed folder walked), with no path segment in `BUILD_DIRS` and not named `.DS_Store`, has no regular file at the same path in the repo's checkout or `cmp -s` says the two differ (a link: no link with the same target there), the sweep shall keep the work with `why: 'ignored'` and those paths (at most 20) as `detail`; an ignored file under `node_modules/` or `out/`, or one identical in the checkout, keeps nothing; a listed entry that cannot be read keeps the work with `why: 'ignored'` and the error, and the sweep goes on to the next work.
  Proof: src/main/cleanup.test.ts own ignored files keep the work with the reason
  Proof: src/main/cleanup.test.ts one work that cannot be read does not stop the sweep
- **W1204** If `git symbolic-ref -q HEAD` in the work's folder does not exit 0, the sweep shall keep it with `why: 'detached'` and `HEAD <sha>` as `detail`.
  Proof: src/main/cleanup.test.ts a detached head keeps the work with the reason
- **W1205** If the work's tmux session is listed with a live pane and `agentState` of the work with `merged` dropped is `working`, `needs-you` or `paused`, the sweep shall keep it with `why: 'session'` and that state as `detail`; `done`, `stopped` or no session pass.
  Proof: src/main/cleanup.test.ts an active session keeps the work with the reason
- **W1206** The checks shall run in the order W1201, W1202, W1203, W1204, W1205 and only the first that fails is kept; when every check passed and the close answers an error or throws, the sweep shall keep the work with `why: 'failed'` and `detail` the error and its detail joined by a newline, unless its record is gone by then. Ceiling: one test with a stub close and one work failing two checks.
  Proof: src/main/cleanup.test.ts a refused removal keeps the work with git's words
- **W1207** `sweepMerged(close, only?, run)` shall look only at works with `merged: true`, mode `worktree` and an existing folder (`only` narrows them to one id), run no git and call no close when there is none, and drop `kept` from a merged work whose folder is gone.
  Proof: src/main/cleanup.test.ts the sweep leaves unmerged, in-place and missing works alone
- **W1211** `createSweeper(close, after, run)` shall answer a `sweep(only?)` whose calls run one after another, never two at once, each followed by `after()` (a failed sweep too); main shall make one with `closeWork` (the `atril:ws:remove` body: W178's closing set, the terminal detached, `flow.forget`, plans dropped, then `removeWorkspace`) and `after` sending `atril:history:changed`, and call it at launch, after a `merged` notice marks a work, every 5 minutes, and on `workspaces.cleanup(id)` (`atril:ws:cleanup`, for that id); the window lists its works again on `history.onChange`. Ceiling: the queue and the window are tested; the four triggers in `index.ts` are seen in the real app.
  Proof: src/main/cleanup.test.ts sweeps queue one after another
  Proof: src/renderer/history.test.ts a pushed history change lists the works again
- **W1208** While a merged work's record has `kept`, its row in «Terminados» shall show a `Problem` under its card with the sentence for its `why` (English key → Spanish) — `ahead` «Its folder stays: it has commits that are not in the main branch.» → «Su carpeta sigue aquí: tiene commits que no están en la rama principal.», `dirty` «Its folder stays: it has uncommitted changes.» → «Su carpeta sigue aquí: tiene cambios sin commit.», `ignored` «Its folder stays: it has ignored files your copy does not have the same.» → «Su carpeta sigue aquí: tiene archivos ignorados que tu copia no tiene igual.», `detached` «Its folder stays: it is on no branch (detached HEAD).» → «Su carpeta sigue aquí: no está en ninguna rama (HEAD suelto).», `session` «Its folder stays: its agent is still working or waiting for your answer.» → «Su carpeta sigue aquí: su agente sigue trabajando o espera tu respuesta.», `failed` «Its folder stays: git could not remove it.» → «Su carpeta sigue aquí: git no ha podido quitarla.» — `detail` under «Ver detalle», «Abrir en Terminal» (W134 at the work's folder) for every `why` but `session`, and «Volver a comprobar», which calls `workspaces.cleanup(id)` and is disabled until it answers; a work without `kept`, or not merged, shows none.
  Proof: src/renderer/history.test.ts a kept merged work says why with its detail and buttons
- **W1209** Under vitest, main's real runner shall reject a `tmux` call whose first argument is not `-L` (except `tmux -V`) before any process starts, so a tmux function called while `ATRIL_TMUX_SOCKET` is unset fails its test or the run instead of reaching the default server; a fake runner is never stopped.
  Proof: src/main/tmux.test.ts without its own socket a tmux call throws and starts nothing
- **W1210** `tmuxSock()` shall name sockets `atril-test-<pid>-<rand>` with the vitest run's pid (`ATRIL_TEST_PID`, set by the `slow` project's setup in `test/tmux-leaks.ts` before the workers start; the worker's own pid without it); `reapTestServers(own?)` in `src/main/test-helpers.ts` does the reaping; that setup shall, before the tests, kill the server of every socket in tmux's folder named `atril-test-<pid>-…` whose pid is not a live process (its own servers are left to W1326's teardown) (amended); a socket of a live run or of the old `atril-test-<rand>` form is never touched.
  Proof: src/main/tmux.test.ts the reaper kills dead runs' test servers and nothing else

### Final QA blockers (qa-blockers, 16 dic 2026)

- **W1151** When the selected work's `openedAt` changes, even with the same `paneId`, Trabajo shall mount a new terminal for it (which attaches a new tmux client), and the stopped bar (W143) shall leave once the reopen answers.
  Proof: src/renderer/reopen.test.ts a reopen on a reused pane id attaches a new terminal
- **W1152** The tutorial's first step shall read «A la izquierda tienes las diez pantallas: Trabajo, Tareas, MR, Libretto, QA, Avisos, Automatizaciones, Bots, Skills y Ajustes. …» (the rest as before), and a step titled «Skills», right after «QA», shall go to the Skills screen and spotlight the rail's Skills button (`data-tour="skills"`), with the text «Las skills y los plugins de tu Claude Code, los de tu Mac y los de cada repo: búscalas, enciéndelas o apágalas y mira cuándo usaste cada una por última vez. «Nueva skill» escribe una con su editor. Leerlas no gasta cuota.»
  Proof: src/renderer/tutorial.test.ts the first step names every screen and skills has its step
- **W1153** While the footer shows the quota's error (`.foot-err`), the tutorial's quota step shall read «Abajo va tu cuota de Claude de las últimas 5 horas y 7 días. Ahora no puedo leerla: la línea dice por qué y su botón lo arregla.»; otherwise «Abajo ves cuánto te queda de Claude ahora y esta semana, y cuándo se recarga. Pulsa los tokens de hoy para ver en qué se han ido.».
  Proof: src/renderer/tutorial.test.ts the quota step says why when the quota cannot be read
- **W1154** The footer's «Ver detalle» (`.foot-err summary`) shall be coloured `var(--sub)` and underlined, never `var(--faint)`. Ceiling: the rule is read from `styles.css`; the contrast is seen in the photo.
  Proof: src/renderer/footer.test.ts the detail link reads like the rest of the line
- **W1155** The welcome card (`.tip.welcome`) shall be 560 px wide and its chain (`.tip .flowmini`) shall not wrap (`flex-wrap: nowrap`, each `li` `white-space: nowrap`). Ceiling: the rules are read from `styles.css`; that the Spanish chain fits on one line is seen in the photo.
  Proof: src/renderer/tutorial.test.ts the welcome chain stays on one line
- **W1156** The terminal box (`.pane`) shall have a 1 px solid border of `--term-edge`, a token that is `transparent` in `:root` and `[data-palette='grafito']` and a visible colour in `[data-theme='dark']` and `[data-palette='grafito'][data-theme='dark']`. Ceiling: the rules are read from `styles.css`; the edge is seen in the dark photo.
  Proof: src/renderer/layout.test.ts the terminal box has its own edge in dark themes
- **W1157** While the window is narrower than 1240 px, the centre shall have no strip above its header, and the open panel shall start where the 48 px header ends. Ceiling: read from `styles.css`; seen in the 900 px photo.
  Proof: src/renderer/layout.test.ts the panel button sits in the header, over no strip of its own
- **W1158** When «Cerrar trabajo…» opens its confirmation (W136), that confirmation shall be scrolled into view with `scrollIntoView({ block: 'nearest' })`.
  Proof: src/renderer/closework.test.ts the close confirmation scrolls into view
- **W1159** While the doctor's list of missing tools is open, the window losing focus (`blur`) shall close it, as Escape and a click elsewhere do.
  Proof: src/renderer/doctor.test.ts the tools list closes when the window loses focus

### Proof video (proof-video, 17 dic 2026)

- **W1136** `concatList(frames, end)` shall write, for frames `{ file, ts }` in seconds, one `file '<file>'` line and one `duration <d>` line per frame kept, a frame less than 0.04 after the last one kept giving it its file instead of being kept, `d` being the next kept frame's `ts` minus its own and, for the last, `max(end - ts, 1)`, followed by the last `file` line again (an empty list throws «no frames»); and `ffmpegArgs(list, out)` shall answer two argument lists, the first reading `-f concat -safe 0 -i <list>` and writing `<out>.mp4` as H.264 `yuv420p` with width and height rounded down to even, the second reading `<out>.mp4` and writing `<out>.gif` through `palettegen` and `paletteuse`. Ceiling: one test holds a case per clause.
  Proof: scripts/cdp-record.test.ts frames last until the next one and encode to mp4 and gif
- **W1137** `fakeShell(dir)` shall write `<dir>/doubles/claude` and `<dir>/shell`, both executable, such that `<dir>/shell -ilc 'command -v claude'` and `<dir>/shell -c 'command -v claude'` print `<dir>/doubles/claude`; `checkFake(shell, doubles)` shall throw, naming the path it got, when the shell's `-ilc` answer is not the double. Ceiling: one test holds a case per clause, running the real `/bin/sh`.
  Proof: scripts/cdp-record.test.ts the fake shell puts the fake claude first
- **W1138** `launch({ root, seed, spawn, attach, exec })` shall check the fake shell first, call `seed(home, socket)`, and then spawn `pnpm -s dev` in `root` as a new process group with `ATRIL_HOME` a new temp folder, `ATRIL_CLAUDE_DIR` an empty `claude` folder inside it unless the seed set another, `ATRIL_TMUX_SOCKET` starting `atril-rec-`, `ATRIL_CDP_PORT` from 40000 to 59999, `ATRIL_LAUNCH_TOKEN` 32 characters of `A-Za-z0-9_-` and `SHELL` the fake shell, retrying `attach(port, token)` (by default `attachVerified`) until it answers a page or 90 s pass, then wait `settleMs` (3 s), close that connection and attach once more (the dev window can reload once while Vite settles, leaving the first page dead); if the child exits first, then `launch` shall reject at once naming its exit code and the last lines of its output (kept in `<home>/dev.log`), and after 90 s it shall reject, having stopped the child. Its `stop()` shall signal the spawned process group, run `pkill -f <root>/node_modules` and `tmux -L <socket> kill-server`, and nothing else that ends processes. `record(page, out, drive)` shall start `Page.startScreencast` on a CDP session of `page`, write each frame's JPEG to a new temp folder with its `metadata.timestamp`, acknowledge every frame, run `drive(page)`, take `end` as the time (epoch seconds) the drive returned, stop the screencast even when `drive` throws (rethrowing it after), and only after a drive that did not throw run ffmpeg with `ffmpegArgs`, answering `{ mp4, gif }`, and remove the temp folder either way. Ceiling: one test holds a case per clause.
  Proof: scripts/cdp-record.test.ts launch starts a dev atril only inside the safe setup
  Proof: scripts/cdp-record.test.ts record acks frames stops on failure and encodes

### Libretto CLI bundled with Atril (bundle-libretto-cli, 17 dic 2026)

- **W1140** `scripts/build-libretto-bin.mjs [--out <dir>]` shall build Libretto's CLI from `$LIBRETTO_SRC`, else
  `~/gitrepos/libretto-automata`, by running, for each arch in `electron-builder.config.cjs`'s `mac.target`
  (deduplicated, `x64` mapped to Go's `amd64`), `make -C <source> build BIN=<stage>/libretto-<goarch>` with `GOOS=darwin`,
  `GOARCH=<goarch>` and `CGO_ENABLED=0`; then put that one file, or `lipo -create -output` of two or more, at
  `<out>/libretto-automata` (default `<repo>/resources/libretto/bin`) and write `<out>/libretto`, an `sh` wrapper that
  runs `<out>/libretto-automata` with every argument and `LIBRETTO_ROOT` set to `<out>`'s parent unless already set;
  both files mode 0755. If the source folder has no `Makefile` or `go` is not on PATH, it shall exit non-zero naming
  which, before building anything.
  Proof: scripts/build-libretto-bin.test.ts the build plan follows the mac targets
  Proof: scripts/build-libretto-bin.test.ts the wrapper runs the binary beside it with the payload as root
  Proof: scripts/build-libretto-bin.test.ts a missing source or go stops before building
  Proof: scripts/build-libretto-bin.test.ts run directly it reads LIBRETTO_SRC and exits non-zero on a missing source
- **W1145** `.gitignore` shall ignore `resources/libretto/bin/`, and `clearPayload(out)` in `scripts/bundle-libretto.mjs`
  (what it runs before copying the payload) shall remove every entry of `out` but `bin`.
  Proof: src/main/packaging.test.ts the bundled libretto is built at package time and never committed
  Proof: scripts/build-libretto-bin.test.ts rewriting the payload keeps the built cli
- **W1141** When `<bin>/libretto` exists, `useBundledLibretto(env, bin)` shall put `<bin>` first on `env.PATH` (any other
  copy of it removed) and change nothing else in `env`; main calls it on `process.env` with
  `join(librettoDir(), 'bin')` right after W128's `loginPath`, so a `run('libretto', …)` runs the bundled file even
  when another `libretto` is on the login PATH. Ceiling: the call in `index.ts` is seen in the real-app video (the
  session's `command -v libretto`), not in a unit test.
  Proof: src/main/login-path.test.ts a bundled libretto runs before the one on the PATH
- **W1142** If `<bin>/libretto` does not exist, `useBundledLibretto` shall leave `env` as it was, so a
  `run('libretto', …)` runs the login PATH's.
  Proof: src/main/login-path.test.ts without a bundled libretto the one on the PATH runs
- **W1143** With no bundled and no PATH `libretto`, the doctor's `libretto` row shall be `ok: false` with a `problem` and
  W21's install, and `installTool('libretto')` shall open that command in Terminal as W70 does.
  Proof: src/main/doctor.test.ts a missing libretto is a doctor problem with its install command
- **W1144** An agent pane started by `newSession` and a pane started by `splitCommand` shall run with Atril's
  `process.env.PATH`, even on a tmux server that started earlier with another PATH, so `command -v libretto` inside
  both answers the bundled file once W1141 ran. Ceiling: tmux's own behaviour (a pane takes the requesting client's
  environment), seen on tmux 3.7b; the test is a guard that passed before this change.
  Proof: src/main/tmux.test.ts a session sees the bundled libretto first on an older server

### Session guard (session-guard, 17 dic 2026)

- **W1400** The bundled plugin shall carry `hooks/hooks.json` holding exactly `{"hooks": {"PreToolUse": [{"matcher":
  "Bash", "hooks": [{"type": "command", "command": GUARD_COMMAND}]}]}}`, equal to what `bundle-libretto.mjs` exports
  and writes, so every `claude --plugin-dir <resources>/libretto` session Atril starts (W29) runs the guard on each
  Bash call. Ceiling: the test holds the committed file and the constant; the script writing it is seen in the sync
  (a rerun leaves no diff); a real Claude Code loading it is on the untested list.
  Proof: src/main/libretto-bundle.test.ts the bundled plugin registers the libretto guard
- **W1401** When the guard command runs with a hook payload on stdin, it shall run `${CLAUDE_PLUGIN_ROOT}/bin/libretto
  guard` when that file is executable, else the first `libretto` on PATH, passing stdin through and the guard's
  stderr out; it shall exit 2 when that `libretto` exits 2, and 0 for any other exit or when no `libretto` exists.
  Proof: src/main/libretto-bundle.test.ts the guard command blocks only when libretto says so
  Proof: src/main/libretto-bundle.test.ts the guard command prefers the bundled libretto
- **W1402** When PreToolUse reports a Bash command whose text holds `gh`, `glab`, `git` or `rm` as a whole word and the hook's
  `libretto` (W1401's order, `<resources>/libretto` as the plugin root) answers `guard` for that payload with exit 2
  within 5 s, the activity line shall read «Bloqueado: la MR no lleva sus evidencias» when its stderr mentions
  `## Evidence`, else «Bloqueado: la MR no lleva vídeo de prueba» when it mentions `## Demo`, else «Bloqueado: borraría un cambio sin commit», kind `fail`, in place of A2's «Ejecutando …»; any other
  answer, a timeout or no `libretto` leaves A2's line; any other command never runs `libretto`.
  Proof: src/main/activity.test.ts a blocked request reaches the work as a block
  Proof: src/main/activity.test.ts a command the guard lets through keeps its line
  Proof: src/main/activity.test.ts the evidence refusal reads as missing evidence
- **W1403** The activity feed shall show «Bloqueado: la MR no lleva sus evidencias», «Bloqueado: la MR no lleva vídeo de prueba» and «Bloqueado: borraría un
  cambio sin commit» in English as «Blocked: the MR lacks its evidence», «Blocked: the MR has no proof video» and «Blocked: it would delete an uncommitted
  change».
  Proof: src/main/activity.test.ts the block lines are localised
- **W1404** Where `~/gitrepos/libretto-automata` holds the commit `resources/libretto/.claude-plugin/plugin.json` records as `version`, every file Libretto's `skills`, `agents`, `commands`, `LICENSE`, `THIRD-PARTY.md` and `licenses` hold at that commit (dotfiles included) shall be in the bundle at the same path: `agents/<name>.md` equal to `pinModels(<upstream>, <name>)`, the two files of W1405 and W1412 equal to their patch of upstream, every other one byte-identical; and the bundle shall hold no further file but `.claude-plugin/plugin.json`, `hooks/hooks.json` and what is under `bin/`. Libretto landing commits past the recorded one shall not change this check's result.
  Proof: src/main/libretto-bundle.test.ts the bundle is libretto at its recorded commit plus atril's patches
- **W1405** The tracker patch shall take the first `[A-Z][A-Z0-9]+-[0-9]+` of `skills/find-work/tracker.md` and replace every whole-word occurrence of that key's prefix with `WEB`, changing nothing else; if the file holds no such key, or the prefix still appears in any case or inside another word after the swap, then it shall throw.
  Proof: scripts/libretto-own.test.ts the tracker patch swaps the upstream prefix for WEB
- **W1406** If W1402 reads a PreToolUse Bash call as blocked, then the hook shall not print W59's `ask` for it, even in
  an automatic work; a call it lets through still gets the `ask` as before.
  Proof: src/main/agent.test.ts a request the guard refuses is not asked about

### Corrections as checks (corrections-as-checks, 17 dic 2026)

- **W1300** Each `## ` block of `.agents/lessons.md` shall hold exactly one line starting `Check: `, whose value is either `none — ` followed by a reason, or one or more items joined by ` · `, each `<repo path>` optionally followed by ` «<name>»`, where the path is a file in the repo and the name appears verbatim in it; only `none — ` with an em dash counts; any other block shall fail the suite with its header and what is wrong (no check, two checks, no reason, a path that is not a file, a name not in the file).
  Proof: src/main/rules.test.ts every lesson names a check that exists
  Proof: src/main/rules.test.ts a lesson with no check or a dead one is refused
- **W1301** Every `Proof:` line in `.agents/specs/*/spec.md` and `.agents/changes/*/proposal.md` shall cite, per item joined by `;`, a file that exists and a test name that appears verbatim in it; no `it(`/`test(` name in `src` or `scripts` shall be written with an escaped apostrophe (`\'`).
  Proof: src/main/rules.test.ts every proof names a test that exists
  Proof: src/main/rules.test.ts no test name escapes an apostrophe
- **W1302** `.agents/user-map.md` shall name in backticks every screen id of `src/renderer/components/Rail.tsx`, every view name compared as `v === '…'` in a renderer file that calls `snapshotView()`, and every literal `accelerator` of `src/main/menu.ts` (the templated `CmdOrCtrl+${i + 1}` is not a literal); a missing one shall fail naming it.
  Proof: src/renderer/usermap.test.ts the user map names every screen, view and shortcut
- **W1303** `.githooks/commit-msg` shall refuse (non-zero, saying why) a message whose first line is not `<type>[(scope)][!]: <text>` with type one of feat fix docs style refactor perf test build ci chore revert merge, unless it starts with git's own `Merge `, `Revert "`, `fixup! ` or `squash! `; and any message holding a `Co-Authored-By:` line or `Generated with` followed by `Claude` on the same line, case-insensitive, ignoring lines that start with `#`; it shall accept the rest, and a real `git commit` shall run it.
  Proof: src/main/harness.test.ts the commit-msg hook refuses a non-conventional or attributed message
- **W1304** Where the private work-identifier list exists, `.githooks/pre-push` shall refuse a push to a remote whose URL is a network URL (`scheme://` or `user@host:`; an ssh host alias counts as not GitHub) and not `github.com` `pausf/atril` (with or without `.git`); local path remotes and `pausf/atril` over https or ssh shall pass.
  Proof: src/main/harness.test.ts the pre-push hook refuses a remote other than pausf/atril
- **W1305** A selector list made only of the token selectors is a token block too.
  Proof: src/renderer/theme.test.ts colour literals live only in the token blocks
- **W1306** No non-test `src/renderer/**/*.tsx` shall hold JSX text with a Unicode letter, or a string-literal `placeholder`, `title`, `aria-label`, `alt` or `label` attribute with a letter, except the names Atril, Jira, Claude, Libretto, Worktree, In-place, `tmux ·` and the sample inputs `https://gitlab.com`, `.env`, `~/code/my-repo`, `pnpm run dev`.
  Proof: src/preload/i18n.test.ts no bare jsx text or label skips t
- **W1307** No tracked path shall have a segment named `secrets`; the string `secrets.bin` shall appear in non-test source only in `src/main/credentials/store.ts`; `readSecret` and imports of a `credentials/` module shall appear only under `src/main`.
  Proof: src/main/rules.test.ts secrets stay in main and no folder is called secrets
- **W1308** Except `src/main/rules.test.ts` (the scan itself), no file under `.githooks`, `.claude` or `.github`, no `package.json` script and no test file outside `evals/` shall name `evals/run.mjs`.
  Proof: src/main/rules.test.ts nothing automatic starts the evals
- **W1309** Outside `src/main/rules.test.ts`, `connectOverCDP` shall appear only in `scripts/cdp-drive.mjs`; every `screencapture` call in `scripts` and `src` shall pass `-l`; every direct tmux spawn (a call `('tmux', [`) in a test file or `src/main/test-helpers.ts` shall pass `'-L'` as its first argument, and every such spawn in non-test `src/main` shall spread `tmuxArgs()` first.
  Proof: src/main/rules.test.ts drives attach verified, film only the window and tests use their own tmux
- **W1310** `launch` in `scripts/cdp-record.mjs` shall refuse before seeding or spawning anything when `<root>/node_modules/electron/path.txt` is missing or names no file under `<root>/node_modules/electron/dist`, with an error that names `node node_modules/electron/install.js && pnpm -s run rebuild`; nothing is seeded or spawned.
  Proof: scripts/cdp-record.test.ts launch refuses a worktree whose Electron is not installed
- **W1311** `src/main/index.ts` shall have at most 1106 newlines; `src/preload/api.ts` at most 23 occurrences of `{ error: string }`; `.agents/changes` at most one folder whose `proposal.md` has no `Queued:` line (a queued idea is not started work) (amended); no two tracked paths under `src` or `scripts` shall differ only by letter case once the extension is dropped.
  Proof: src/main/rules.test.ts the ratchets hold
- **W1312** `CLAUDE.md` shall name `.agents/user-map.md` and `Check:` and stay at most 7000 bytes.
  Proof: src/main/harness.test.ts CLAUDE.md stays a short brief that points at the hooks
- **W1313** Under vitest, `claude` found first on `PATH` shall be a double that exits 97 saying «the real claude is refused in tests», unless a test puts its own fake first.
  Proof: src/main/rules.test.ts a test that forgets its fake claude meets a refusal

### Flaky tests (flaky-tests, 17 dic 2026)

- **W1314** When a menu action of any kind arrives after a render has committed to the DOM and before React has run that render's passive effects, the App shall handle it against that render's state (a ⌘1 with the rows on screen opens the first row); the App shall subscribe to menu actions once for its life.
  Proof: src/renderer/focus.test.ts a menu action right after a render reads that render
  Proof: src/renderer/focus.test.ts the app listens to the menu once for its life

### Mutation testing (mutation-testing, 17 dic 2026)

- **W1315** When `pnpm mutate` runs with no files, it shall mutate only non-test `.ts`/`.tsx` files under `src` (not `*.d.ts`, `mockApi.ts`, `test-helpers.ts`, the Spanish catalog `i18n-es.ts`, nor the invented tasks of the photographs `jira/fake.ts`) that still exist, and in them only the lines changed since the merge-base of `HEAD` with `origin/main` (else `main`; with `--base <ref>`, that ref), committed or not; untracked files whole; with `--whole`, the changed files whole; with files named, those files whole.
  Proof: scripts/mutate.test.ts only the changed source lines are mutated
- **W1316** After a run, each mutated file whose score is under 80%, or that has a surviving or uncovered mutant not matched by an allowlist line on file, mutator and replacement, shall fail the command (non-zero) with its score, the floor and, per unjustified mutant, the line to add and where it is.
  Proof: scripts/mutate.test.ts a file under the floor or with an unjustified survivor fails
- **W1317** An allowlist line that is not `- <file> | <mutator> | <replacement> — <reason>` with a non-empty reason shall fail the command; the committed allowlist shall parse clean and name only files that can be mutated. Ceiling: one test holds a case per clause.
  Proof: scripts/mutate.test.ts an allowlist line without a reason is refused
- **W1318** `pnpm test` shall not run Stryker; `pnpm mutate` shall be `node scripts/mutate.mjs`; reports, the incremental file and the sandbox shall live under the git-ignored `.mutation/`; `CLAUDE.md` shall name `pnpm mutate` and the allowlist. Ceiling: one test holds a case per clause.
  Proof: scripts/mutate.test.ts the mutation gate stays out of pnpm test and is a written gate
- **W1319** `userHome()` shall return `HOME` when it is set and not empty, else the system's home; the tests that stub `HOME` shall pass under vitest's threads pool, as Stryker runs them. Ceiling: one test holds a case per clause.
  Proof: src/main/paths.test.ts the user home is HOME when set, else the system one
  Proof: scripts/mutate.test.ts the tests that stub HOME pass in threads, as Stryker runs them
- **W1320** `burst` shall run `fn` `wait` ms after the last call of a burst and at least every `maxWait` ms while calls keep coming, counted from the burst's first call; `cancel` shall drop a pending run and start the next burst afresh. Ceiling: one test holds a case per clause.
  Proof: src/main/burst.test.ts a burst of pokes runs once, after the quiet wait or the max wait
  Proof: src/main/burst.test.ts cancel drops a pending run and the next poke waits in full

### Fast gates (fast-gates, 17 dic 2026)

- **W1321** `vitest.config.ts` shall define a project `unit` (every test file not in `SLOW`, 8 workers, first) and a project `slow` (exactly the files in `SLOW`, 4 workers, after); every `SLOW` entry shall be an existing test file; `pnpm test` shall run both projects and `pnpm test:fast` only `unit`. Ceiling: one test holds a case per clause.
  Proof: test/no-spawn.test.ts every test file runs in exactly one project and pnpm test runs both
- **W1322** While a test file in the `unit` project runs, any `child_process` call (`spawn`, `spawnSync`, `exec`, `execSync`, `execFile`, `execFileSync`, `fork`) shall throw an error naming `SLOW` in `vitest.config.ts`.
  Proof: test/no-spawn.test.ts a unit test that starts a process is refused
- **W1323** `node scripts/check.mjs` shall start typecheck (both projects), lint and the `unit` and `slow` test projects as separate steps, all at once (with `--fast`, without `slow`), print each step's name, outcome and seconds, and exit 0 only when every step did; otherwise exit 1 naming each failed step and showing its output. Ceiling: one test holds a case per clause.
  Proof: scripts/check.test.ts the checks run side by side and a red one fails the whole
- **W1324** A test that starts a folder watcher and then writes what it must see shall first write a probe until the watcher reacts (at most 5 s) — a file in that folder, removed afterwards, or the caller's `poke` when the watcher reacts only to a domain change — written every 100 ms or the caller's period when the watcher debounces, then let its burst settle.
  Proof: src/main/activity.test.ts a burst of activity writes refreshes once
  Proof: src/main/status.test.ts a burst of hook writes refreshes once
  Proof: src/main/status-lifecycle.test.ts a pause drops the stuck line from the feed without a hook event
  Proof: src/main/flow/watch.test.ts file change updates the stage
### Tests leave no tmux server behind (test-teardown, 17 dic 2026)

- **W1325** When a test file calls `tmuxSock()` while `ATRIL_TEST_RUN` names a folder, the helper shall append the returned name to that folder's registry.
  Proof: test/tmux-leaks.test.ts tmuxSock registers each name with the run
- **W1326** When the `slow` project's teardown runs, it shall `tmux -L <name> kill-server` every registered name whose server still answers and then throw an error naming each one; it shall not throw when none answers, and it shall never act on a name absent from the registry. Ceiling: one test holds a case per clause.
  Proof: test/tmux-leaks.test.ts the run fails on its own live socket and leaves others alone
- **W1327** When a test file ends, the setup's `afterAll` shall kill every socket that file's `tmuxSock()` created, including a server started after that test's `afterEach` ran.
  Proof: test/tmux-leaks.test.ts a server started after its test ended dies with the file
- **W1329** When a real vitest run with the `slow` project's setup and teardown ends, a server its test started on a `tmuxSock()` name and never killed shall be dead and the run green; if a registered server no file's sweep knew still answers, then the run shall exit non-zero naming it, and the server shall be dead.
  Proof: test/tmux-leaks.test.ts a real run kills what a file forgot and fails on what escaped it
- **W1328** When a subagents test starts the watcher, it shall wait until the watcher reports a probe workspace's change (at most 5 s, else fail) before writing what it checks, and the watcher shall be closed even when the test fails. Ceiling: the close is structural (`afterEach`), no failing test shows it; the wait was seen red with a watcher armed 1.5 s late.
  Proof: src/main/subagents.test.ts the subagent list reaches the window
  Proof: src/main/subagents.test.ts the description comes from the meta file

### Faster slow tests (faster-slow-tests, 18 dic 2026)

- **W1330** The split `status*.test.ts` and `agent*.test.ts` files shall hold exactly the `(file, describe, title)` triples of `test/split-titles.json`, whose `(describe, title)` pairs are the 89 the two files held before the split. Ceiling: titles and placement; the bodies move verbatim by script, which the diff shows.
  Proof: src/main/rules.test.ts the split status and agent tests keep every title
- **W1331** Each of `status.test.ts`, `status-answers.test.ts`, `status-free-text.test.ts`, `status-lifecycle.test.ts`, `agent.test.ts`, `agent-hook-subagents.test.ts`, `agent-hook-stop.test.ts` and `agent-hook-waits.test.ts` shall be listed in `SLOW`.
  Proof: src/main/rules.test.ts the split status and agent tests keep every title
- **W1332** While a status test waits for an agent pane to exit, or for one workspace's hook to fire after another opened, the pane shall wait on a gate file the test writes, not on a fixed sleep.
  Proof: src/main/rules.test.ts status tests cue their panes instead of sleeping
- **W1333** The `rules.test.ts` tmux scan shall read `test/**` as test side, so a harness there that calls tmux without `-L` fails it.
  Proof: src/main/rules.test.ts drives attach verified, film only the window and tests use their own tmux

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

- **W1412** The review-work patch shall insert Atril's paragraph (W1103's sentence and example) before the one line `## Output` of `skills/review-work/SKILL.md`; if that line is absent or repeated, then it shall throw naming the file.
  Proof: scripts/libretto-own.test.ts the review-work patch adds the findings section or refuses
- **W1413** Every file of the payload shall be tracked in `resources/libretto` with the git mode it has upstream at the recorded commit (100755 or 100644), in both directions.
  Proof: src/main/libretto-bundle.test.ts the payload's tools stay executable
- **W1415** Where the maintainer's checkout holds the recorded commit, the string constant `proofMissing` of its `cmd/libretto/guard.go`, read through `guardLine`, shall give «Bloqueado: la MR no lleva sus evidencias».
  Proof: src/main/activity.test.ts the real guard refusals read as their block lines

### Atril's worktrees locked (lock-atril-worktrees, 22 dic 2026) (lock-atril-worktrees, 21 dic 2026)

- **W1416** When Atril opens a work in its own worktree, the folder shall be locked with reason `atril` by the same `git worktree add`, so that `git worktree remove <folder>` exits non-zero and the folder stays.
  Proof: src/main/workspaces.test.ts a new work's folder is locked so a plain remove refuses it
- **W1417** When Atril closes a worktree work, it shall unlock the folder before removing it; if git then refuses the removal, Atril shall lock it again with reason `atril`. Ceiling: one test drives both halves through one close, a clean one and one git refuses.
  Proof: src/main/workspaces.test.ts closing unlocks, and a refused close stays locked
- **W1536** When several works are opened at once in one repo, main shall run their `git worktree add` one after another, a failed one not holding the next: git fails when it reads the half-written data of another.
  Proof: src/main/workspaces.test.ts several works at once make their folders one after another
- **W1418** When Atril forgets a worktree work, it shall run `git worktree unlock <folder>` before `git worktree prune`, so that with the folder gone the branch opens again in a new work.
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git
- **W1419** If opening a worktree work fails after its folder was added, then the undo shall unlock and remove that folder, leaving no folder and no worktree entry.
  Proof: src/main/workspaces.test.ts a failed prepare removes the locked folder
- **W1420** When Atril starts, it shall lock, before its first merged-work sweep, every recorded `worktree` work whose folder exists.
  Proof: src/main/cleanup.test.ts works opened before the lock are locked at start
- **W1421** When Atril locks works at start, it shall run no git command for an in-place or review record, and shall leave a worktree it has no record of unlocked.
  Proof: src/main/workspaces.test.ts the start lock leaves other folders alone

### Rows readable at a glance (scan-rows, 22 dic 2026)

- **W1422** A row that needs the person shall carry no border or background of its own: its mark and its fact say it.
  Proof: src/renderer/rows.test.ts the selected row keeps its look while it needs you
- **W1423** The row of a work that is stopped or merged shall carry the class `over`, and no other.
  Proof: src/renderer/rows.test.ts close shows on the selected row and on works that are over
- **W1424** While a work's flow is unknown or `sin-libretto`, its row shall show no step and no bar.
  Proof: src/renderer/rows.test.ts a row says its step and how far it is
- **W1425** `waitOf` shall answer `since`, the state file's `at` in seconds, when that is a number, and no `since` otherwise. While a not merged work needs the person, its wait has `since` and not every question of the call is answered, its row shall show at the end of its first line, in one `.ws-wait`, how long ago that was («now», «{n} min ago», «{n} h ago», «{n} d ago»), updated every 30 s.
  Proof: src/main/status-answers.test.ts a wait says since when
  Proof: src/renderer/rows.test.ts a row that needs you says since when
- **W1427** When the window asks main for a work's step, main shall answer it and send every later change of it, whichever other works are asked for or selected after, until that work is closed or forgotten.
  Proof: src/main/flow/watch.test.ts every asked work keeps telling its step until it is forgotten
- **W1426** The sidebar shall show under the Jira line the projects with no section title or introductory sentence around them, and at its foot, on screen while the sidebar is, «Open project» and «New task».
  Proof: src/renderer/rows.test.ts the projects start at once and the foot stays
### Up next on every screen, calmer controls (calmer-window, 22 dic 2026)

- **W1428** The top bar shall hold «Up next» (W760) on every screen, and the focus bar in its place while focus is on (W77); no other place shall draw either. When the person clicks an agent chip on any screen, the window shall show that work in Trabajo.
  Proof: src/renderer/nextup.test.ts up next is in the top bar on every screen
- **W1429** `styles.css` shall give the buttons of `.nextup` and `.focusbar` `-webkit-app-region: no-drag`, and `.bar > .nextup` and `.bar > .focusbar` `flex: 1` and `min-width: 0`, and hide the bar's own spacer after them (`.bar > .nextup ~ .sp`, `.bar > .focusbar ~ .sp`: `display: none`). Ceiling: jsdom has no layout; that they can be clicked inside the dragging bar is macOS's own behaviour.
  Proof: src/renderer/nextup.test.ts the strip can be pressed and shrinks inside the bar
- **W1430** `.refresh` shall set `color: var(--text)`, `font-size: 12px` and `padding: 4px 12px`.
  Proof: src/renderer/screens.test.ts secondary buttons read as buttons
- **W1431** In QA's summary, the passing count shall carry the class `pass` and the failing count the class `fail` only when they are above zero.
  Proof: src/renderer/qa-screen.test.ts a zero in the summary has no colour
- **W1432** `styles.css` shall put a criterion's actions on its first line (`grid-row: 1`) when the row has no thumbnail and no note. Ceiling: jsdom has no layout; the drive sees the single line.
  Proof: src/renderer/qa-screen.test.ts a criterion with nothing to show is one line
- **W1433** Skills shall write its context token count with the window language's thousands separator.
  Proof: src/renderer/skills/skills.test.tsx the token count reads as a number

### Split a task (split-po-task, 22 dic 2026)

- **W1434** `splitProblems(criteria, pieces)` shall return, in this order: `{ kind: 'loose', at }` with the positions no piece has, `{ kind: 'twice', at }` with the positions more than one piece has, `{ kind: 'empty', at }` with the pieces with no criterion, `{ kind: 'untitled', at }` with the pieces whose trimmed title is empty, `{ kind: 'same', at }` with the pieces whose trimmed title an earlier piece has, and `{ kind: 'few', at: [] }` with fewer than two pieces; each only when it has something, and `[]` for a complete split. Ceiling: one test holds a case per kind.
  Proof: src/preload/split.test.ts a split is complete only when nothing is loose, repeated, empty or untitled

### Answers in a short window (short-window-card, 23 dic 2026)

- **W1435** While the window is under 800 px high and the card's place holds a card, the terminal's floor shall be `min-height: 96px` and its place's `138px`; at 800 px or more, or with no card, it shall not change. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures at 960×700 that every answer of a question with three options and of a permission can be reached.
  Proof: src/renderer/quickreplies.test.ts in a short window the terminal gives way to the card
### Tidy cards and repo rows (tidy-all-and-repos, 23 dic 2026)

- **W1436** Each «Todos» card shall be as tall as its content (`.ov-grid` with `align-items: start`), and its name (W1451) shall take one line, cut with an ellipsis when it does not fit, with the whole name and the branch as its `title`. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures the cards at 1440×900 and 960×700.
  Proof: src/renderer/overview.test.ts a card fits its content and its branch takes one line
### First steps in minutes (quick-first-run, 23 dic 2026)

- **W1437** If a tool with a `brew install …` command is missing and `brew --version` fails with a code other than 124, then its install command, in the doctor's report and in what `installTool` opens, shall be `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" && /opt/homebrew/bin/brew install …`; while no such tool is missing, the doctor shall not run `brew`. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts without Homebrew the install brings it first
- **W1438** When `claude` answers its version, the doctor shall run `claude auth status --json` with a 5 s limit and put on claude's row `signedIn: true` or `false` from the answer's boolean `loggedIn`, whatever the exit code, and no `signedIn` when the output is not JSON or carries no boolean `loggedIn`; the row shall stay `ok` and carry nothing else of the answer. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts claude's row says whether it is signed in and nothing else
- **W1439** When the window asks to install `missing`, `installTool` shall run the doctor and open one Terminal with the commands of the tools failing among tmux, claude and git, in that order, joined with ` && `, without git's when Homebrew is being installed (its installer brings git); if none of the three fails it shall open nothing and answer `{ ok: true }`. When asked for `claude-login` it shall open `PATH="$HOME/.local/bin:$PATH" claude auth login`. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts one Terminal installs everything an agent needs

### Finished work to review (to-review, 24 dic 2026)

- **W1444** While the selected work's agent is `done` and its branch is not merged, when `flow.review` answers a review, the work screen shall show, right under the header and the «Mientras no estabas» card, a region named «Por revisar» with «{n} de {m} partes con prueba» and one row per point: its text and, under it, «Prueba: {evidence}» cut to two lines; a closed box without proof says «Hecha, sin prueba» and an open one «Sin terminar». Pressing a row shall unfold its whole proof, its mutation line and each criterion with its id, text and tests. Criteria no box names shall show in one row, «Sin casilla que lo cierre», with their ids and texts. With `dirty` above 0 it shall say «{n} archivos sin commit» («1 archivo sin commit»). The window asks again when the work, its agent's state or its flow changes, and drops the answer for an earlier one. Ceiling: one test holds a case per clause.
  Proof: src/renderer/review.test.ts a finished work shows each part with its proof
  Proof: src/renderer/review.test.ts a change of the flow reads the work again
- **W1445** While `landed` is true, the card shall also show «Lo que vio el revisor», folded, with the lines `findingsOf(doc)` gives and their states, and «Decisiones que tomó solo», folded, with `assumedOf(doc)`; each only when it has lines. While the change folder exists it shall show neither.
  Proof: src/renderer/review.test.ts a landed work also shows the findings and the assumed decisions
- **W1446** While the selected work's agent is `needs-you` and every point is closed, the card shall show folded, only its title and count, with a button that unfolds it (and then the uncommitted files) and no «Aceptar» nor «Devolver…». With a point still open, in any other state, on a merged branch, or with a `null` review there shall be no card.
  Proof: src/renderer/review.test.ts a waiting work keeps it folded and other states have no card
- **W1447** When «Aceptar» is pressed, the window shall store `reviewed: { [id]: head }` with `ui.set` and take the card away; it shall stay away while `head` is the stored one, also after a restart, and come back when the work finishes with another. `patchUi` shall merge `reviewed` key by key and drop a value that is not a 40- to 64-digit lowercase hex id.
  Proof: src/renderer/review.test.ts accepting puts the card away until another commit
  Proof: src/main/ui.test.ts reviewed commits merge per work
- **W1448** When «Devolver…» is pressed, a text box named «Qué falta» shall open, already holding «Falta la prueba de: «{text}», «{text}».» when some box has no proof, and otherwise empty; «Enviar» shall be disabled while it is blank or a send is out, and shall call `status.compose(id, 'Te devuelvo el trabajo. ' + text)` once; on `{ ok }` the box closes and «Enviado al agente» shows until the agent's state changes, when the card goes (W1446) and the work reads «trabajando»; on an error or a rejection the text stays and the composer's problem shows (W661), with «El trabajo sigue como estaba.». «Cancelar» and Escape close it and send nothing; closing it gives the focus back to «Devolver…». Ceiling: one test holds a case per clause.
  Proof: src/renderer/review.test.ts sending it back tells the agent what is missing
- **W1449** The card's rules (`.review…`) shall use only colour tokens and give it `max-height: 45vh`, `overflow-y: auto`, `flex-shrink: 1` and `min-height: 64px`; while it shows, `.panes` shall keep `min-height: 216px` (W337's 180 px and the terminal's header) except as W1435 says, `.away` shall be at most `15vh`, and hidden when the window is 760 px high or less, as is the card of a waiting work (the answer comes first), and a waiting work's card shall be at most `25vh` with no `.away` beside it. Ceiling: jsdom has no layout; the test reads the rules, and the real window is measured at 640 px in the drive.
  Proof: src/renderer/review.test.ts the card leaves the terminal its room
### Sidebar by project (project-sidebar, 24 dic 2026)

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
- **W1460** When the panel button is pressed at 1240 px or more, or in focus mode at that width, the Libretto panel shall leave the grid and the tab order and the centre take its room, or come back, remembered as any folded section (W28, id `panel`); ⌘J shall land on the panel's first tab. Ceiling: one test holds a case per clause; the room is measured in the real window.
  Proof: src/renderer/panel.test.ts the Libretto panel hides at any width and stays hidden
- **W1500** When closing a work is asked from outside its row (a Mac notice or Avisos), the sidebar shall show that row's confirmation in sight: its project or, for a merged work, «Finished» unfolded, and the filter cleared; a hidden sidebar shall come back for it (W1574).
  Proof: src/renderer/projects.test.ts a close asked from outside opens on its own work
- **W1461** `styles.css` shall give a row's name and its fact one line each, cut with an ellipsis, and `.ws-close` a place that is always kept, `visibility: hidden` unless its row is hovered, holds the focus or is the selected one, or it carries `over`; the selected row a raised background with a 2 px `--ring` edge that a row that needs the person keeps. Ceiling: jsdom loads no stylesheet; the test reads the rules and the drive measures the rows.
  Proof: src/renderer/projects.test.ts the close button never moves a row

### The conversation in a chat (agent-chat, 24 dic 2026)

- **W1462** When the window asks for a work's conversation, main shall answer its last messages in order, read from the end of the most recently written transcript among those its hook named, at most 60 messages plus the rest of the `did` the page starts in; it shall go back at most 4 MB of file beside the lines that carry a picture, and 32 MB with them, and keep reading back until it has one message or reaches the start, so `more` is true only while something older may be left and a page with `more` true is never empty; an unknown work or one with no transcript named shall get an empty list with `more` false.
  Proof: src/main/chat.test.ts a conversation is read from its end
  Proof: src/main/media.test.ts pictures do not leave a page short
- **W1463** Main shall make of the transcript only these messages, each with an `id` and its time: `person` for a `user` line whose content is text or has text blocks or pictures (joined by a line break), and for an `attachment` line of type `queued_command` whose origin is `human` and is not meta (what was sent while the agent was busy), once when both lines carry the same text one after the other; `person` too for each answer of an `AskUserQuestion` result, with the question it answers beside it; `agent` for each text block of an `assistant` line; `did` for each run of consecutive tool uses other than `AskUserQuestion`, ended by any other message, holding per tool its name, its argument on one line of at most 200 characters and whether its result was an error; and `cut` for a compaction. A line marked as meta, as a compaction summary or as a side chain, one whose origin is neither absent nor `human`, one whose text starts with `[Request interrupted by user`, `<task-notification`, `<local-command`, `<bash-` or `<command-` (but W1464), a line that is not JSON, an unfinished last line and every other line shall give none.
  Proof: src/main/chat.test.ts only what was said and done becomes messages
- **W1464** Where a person's text holds a `<command-name>` tag and starts with `<command-name>` or `<command-message>`, main shall give it as `person` with the command and its arguments as they were typed, as the exception to W1463's tags.
  Proof: src/main/chat.test.ts a command reads as it was typed
- **W1465** When the window asks for what is before a page, main shall answer the page that ends right before it, with no message repeated nor lost between pages and each tool's error known even when its result is in the later page; a `did` longer than 4 MB of file may be split at that point; a cursor of another file shall answer an empty page with nothing before it.
  Proof: src/main/chat.test.ts older pages join without gaps
- **W1466** While a window follows a work, main shall send it the messages that its transcript gained, within 1 second of the write, reading only the new bytes, a growing `did` sent again under its id; following another work, or none, shall stop the previous one; and if the most recently written transcript is another file, or the same path is a new file or a shorter one, then main shall send that file's last page (W1462) in place of the conversation.
  Proof: src/main/chat.test.ts new lines arrive by themselves
- **W1467** While a work is selected and the chat is chosen, the centre shall show its conversation in a region named «Conversation» with the person's messages on the right, the agent's text (W1472) and each `did` as one line, closed except as W1489 says, that counts its steps by kind, each kind an icon with its number and its words («2 files read») as its title and for a screen reader, and says how many failed, and opens to the list, where each step says what it was used on without the work's folder; a stopped work shall show its conversation too, under «Reopen»; each message shall name who says it to a screen reader, and a new answer shall be announced once, a page never.
  Proof: src/renderer/chat.test.ts the centre shows the conversation
  Proof: src/renderer/chat/seen.test.tsx the steps leave out the folder of the work
- **W1468** While the end of the conversation is on screen, a new message shall keep the end on screen; while the person has scrolled up, the view shall not move and a button «New messages» shall appear, which goes to the end.
  Proof: src/renderer/chat.test.ts reading further up is not interrupted
- **W1469** When the person reaches the top and `more` is true, the older page shall be added above with the message being read kept in place; «Show earlier messages» shall do the same by keyboard.
  Proof: src/renderer/chat.test.ts earlier messages come on asking
- **W1470** The work's header shall have a «Chat» and «Terminal» switch, «Chat» at first, whose choice is kept across works and restarts; the terminal shall attach only while it is chosen, and in the chat the strip for the question, permission or approval (W76) and the composer (W204) shall show as they do with the terminal.
  Proof: src/renderer/chat.test.ts the terminal is one press away
- **W1471** While the agent is working, the end of the chat shall say what it is doing with its latest activity line, and nothing while it is not.
  Proof: src/renderer/chat.test.ts the chat says what is being done now
- **W1472** Agent text shall be drawn with headings, bold, italics, inline code, fenced code with a «Copy» button, lists, quotes, tables, rules and links; anything else, HTML included, shall show as the text it is; only `http:` and `https:` links shall be links, opened by a press in the person's browser through main, which shall refuse any other scheme, and an image shall show as a link with its name.
  Proof: src/renderer/markdown.test.ts agent text is formatted and never becomes HTML
- **W1473** If the conversation is empty, then the chat shall say «Nothing said yet»; if the transcript named is missing or cannot be opened, or has complete lines and none of them is a JSON object with a text `type`, then the chat shall say that it cannot read it and that the agent is not affected, and offer «Open the terminal» and «Try again», with the detail folded.
  Proof: src/renderer/chat.test.ts an empty or unreadable conversation says so
- **W1474** When the person sends from the composer, their text shall show at once at the end of the chat as «Sending…» and give way to the first new `person` message with the same text, spaces at the ends apart; if the send fails it shall go, the text staying in the box (W204), and after 10 seconds with no such message it shall lose «Sending…» and stay as sent, all of it the same after changing work or view; only a message said after it was sent can be it, and it shall go when everything on screen is newer and there are earlier messages to ask for.
  Proof: src/renderer/chat.test.ts what I send shows at once
- **W1475** While a work that is not stopped is selected, the centre shall show under the message box «Context {n} %» with its bar when there is a reading (W912), in W914's «full» colour from 90 %, and a «Compact» button that does what W913 says, disabled while the agent is working with «when its turn ends» beside it and while main answers, a refusal showing there as W915 says.
  Proof: src/renderer/chat.test.ts compacting is always at hand
- **W1476** While the window is under 760 px high and the chat shows, the centre shall hide the line of shared criterion ids, so that at 900x600 the conversation has at least 200 px. Ceiling: jsdom has no layout; the test reads the rules and the heights are measured in the real app.
  Proof: src/renderer/chat.test.ts a short window gives its room to the conversation

### The new look (new-look, 24 dic 2026)

- **W1482** The rail shall be 52 px wide and draw each screen as an icon whose button keeps the screen's name as its accessible name and as its `title`.
  Proof: src/renderer/look.test.ts the rail shows icons that keep their names
- **W1483** While the window is at least 1240 px wide, a screen other than Trabajo is open and the sidebar is not
  hidden (W1573), the sidebar shall stay visible beside it, with the centre and the panel hidden and still mounted; when the
  person presses a work's row in it, the window shall show that work in Trabajo, in «Uno». One test holds both clauses; the
  hidden case is W1573's.
  Proof: src/renderer/look.test.ts the projects stay beside every screen when there is room
- **W1491** While the sidebar is beside Ajustes, it shall show every list of repos Ajustes shows, so one added or removed there is added or removed beside it.
  Proof: src/renderer/look.test.ts the projects beside Ajustes follow what changes there
- **W1484** While the window is narrower than 1240 px, a screen other than Trabajo shall take the whole width beside the rail.
  Proof: src/renderer/look.test.ts a narrow window gives another screen all its width
- **W1485** The message box shall hold, inside one border, the text field, the context line with «Compactar» (W1475) and a round button named «Enviar», disabled while there is neither text but spaces nor files, while it is being sent, while a picture is being saved and while the work is stopped (W204). One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
- **W1492** While a work is selected, the page shall have under the work header a row, `.wnotes`, with, in this order, its stuck line (W933), its clashes (W168, W311) and the files it carried (W487); with none of them the row shall take no room. Ceiling: one test holds the clashes; the order is read in the real app.
  Proof: src/renderer/radar.test.ts clashes are told in the work header

### A livelier conversation (chat-alive, 25 dic 2026)

- **W1486** When an agent's message (W1472) arrives as news and the chat is at its end, the chat shall draw its text word by word, each word starting `min(40 ms, 1600 ms / words)` after the one before and taking 400 ms, so that all of it is there within 2 s, and then draw it as plain text with no element per word left. A message of more than 600 words shall arrive the same way by top-level blocks. A message in a page, one said before, one that arrives while the person reads further up, a code block and a table shall be drawn whole at once. Ceiling: one test holds a case per clause; jsdom has no layout, so that the height does not move is measured in the real app.
  Proof: src/renderer/alive.test.ts what the agent says arrives word by word
- **W1487** While a message is arriving, the chat shall show «Skip animation» on the working line; pressing it, sending a message, or another conversation in its place shall leave every message whole at once, the focus going to the messages if the button had it. While the Mac asks to reduce motion, no message shall arrive word by word and no element of the chat shall have an animation. Ceiling: one test holds a case per clause; the style rule is read from `styles.css`.
  Proof: src/renderer/alive.test.ts an effect never holds anyone back
- **W1488** When agent messages arrive as news, a hidden polite live region shall hold the text of all of them, as written, once, wherever the person is reading; a page shall announce nothing.
  Proof: src/renderer/alive.test.ts a screen reader gets each message once and whole
- **W1489** While the agent works, the working line shall show three dots, with class `talks` while a message is arriving. While the last message is a `did` that came or grew as news and the agent works, it shall be open, each new step coming in on its own; when another message follows it or the agent stops working, it shall fold into its line, at once if the end is on screen and otherwise when it is again. A long one shall keep its newest step in sight. What the person opened or closed shall stay so. Ceiling: one test holds a case per clause.
  Proof: src/renderer/alive.test.ts the steps come in one by one and fold
- **W1490** When the hooks tell that the agent went from working to done while its chat is on screen, the chat shall show a card with a check that draws itself, «It has finished» and, of the last turn (W1600), how long passed from the person's message to the last one («4 min», «1 h 5 min»), how many files have a card and how many steps were taken, leaving out what is zero, and the time when it is under a minute or that message is not on screen, until the state changes or another work is chosen; a state not told yet shall count as none. Ceiling: one test holds the state, another the figures.
  Proof: src/renderer/alive.test.ts the end of a turn is seen
  Proof: src/renderer/chat.test.ts the app tells the conversation how its agent is
  Proof: src/renderer/chat/seen.test.tsx the end says how long, how many files and steps
### The code of a work (see-code, 25 dic 2026)

- **W1493** When the window asks a work's code, main shall answer the files that differ from the work's base (W303) as F18 lists them, without those under `.agents/`, each that is not deleted with when it was last written; for a work it does not know, no files. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts a work's changed files and when each was written
- **W1494** When the window asks one file of a work, main shall answer its lines with both numbers and their kind, the whole file with its changes in place: `context` for all of them when it has none, `added` when git does not track it yet, `removed` for a deleted file that the base had; `binary` for a binary one and `cut` when the file, or the file with its changes, is over 1 MB, both without lines. Neither the name of the file nor the person's settings for diffs shall change the answer, and no diff program of theirs shall run; git's own filters do, as in any `git status`. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts one file is read whole with its changes
- **W1501** If a path the window asks for is a folder, is ignored by git, lies outside the work's folder, is a link or goes through one, or is neither there nor a file the base had, then main shall answer null and read nothing of it. Ceiling: one test holds a case per clause.
  Proof: src/main/code.test.ts a path git does not list is never read
- **W1495** When the window asks to open a file of a work in the editor, main shall run `open -t` on it if W1501 lets it through and it is there, and otherwise run nothing and answer false.
  Proof: src/main/code.test.ts the editor opens only what the tab can show
- **W1496** The right panel shall have a third tab, «Code», with the number of changed files when there is any; while a work is selected and the window is visible it shall ask for that list every 3 s, skipping a tick while one is pending. While the tab is chosen, the panel shall show one tab per file with its name, what it gained and lost, and a mark named «Being written now» on the one written last while the agent works; the chosen file's path; «Changes» or «Whole file»; and its lines with their number and sign, read again when the list says it was written again. In «Changes», the unchanged lines further than 3 from a change shall fold, when more than 3 in a row, into one button «{n} lines the same» that shows them. With no changed file it shall say «No changes yet»; for a file main answers null, that it cannot be shown here. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the changed files and their lines show in the panel
- **W1497** While the «Code» tab is chosen and the person has picked no file, it shall show the one written last, changing with it; a file they pick shall stay until the tab is left, the work changes or the file is no longer in the list. An answer for a file no longer chosen shall be dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the code follows the agent until the person chooses
- **W1498** From 1240 px up, while the «Code» tab is chosen, the panel's column shall take `minmax(420px, 46%)`; pressing «See it large» shall hide the centre and give the panel its room, and «Back to the chat», another tab or another work shall bring it back; below 1240 px, where the drawer already covers the chat, there shall be no «See it large». Ceiling: jsdom has no layout; the test reads the rules and the classes, and the room is measured in the real app.
  Proof: src/renderer/code.test.ts the code can be seen large and gives the chat back
- **W1499** When the person presses inline code of the conversation that is the path of one changed file, or its end after a `/`, as written or with `:line` after it, the window shall open the «Code» tab on that file, with that line in sight in «Whole file»; inline code that fits no changed file, or more than one, or that is inside a link, shall be text and not a button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts a name in the conversation opens its code
- **W1502** When the person presses ⌘E with a work selected, the window shall show the «Code» tab, or go back to «Libretto» when «Code» is in sight. Every way into the tab shall unfold the panel (W1460) or open the drawer (W522). Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts the code is one key away
- **W1503** When the person presses «+» on a line that is not a removed one, the panel's Code shall mark that line and open under it a box that says the file's name and the line, with the focus in it; pressing another with ⇧, or dragging from a «+» or a number to another line, shall take all between them, whichever way, removed ones aside, and leave the box under the last. Lines folded between them shall be taken too. Escape, or «Cancelar», shall close it, asking first when there are words in it; whenever the box or a kept request goes with the focus in it, the focus shall go back to its line, or to the bar when the line is not on screen. The file written again under the box shall leave the person writing where they were, and what is asked, kept too, shall go with its lines to the nearest place that says the same; where none does, it shall stay at its number. A work has one box: pointing at another line, in this file or another, shall move it there with its words. Another file, tab or work on screen shall leave it where it was. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx a line takes a request
  Proof: src/renderer/code/asks.test.tsx escape in the box is not the drawer’s
  Proof: src/renderer/code/asks.test.tsx the code written again leaves the person writing
### Pictures and videos in the chat (chat-media, 25 dic 2026)

- **W1504** A message of the person's, sent while the agent was busy or not, shall carry in `shots`, in order, one reference per image of its content, also when it has no text, and a stretch of tools one per image of its tools' results, whichever page the result is in; both only for PNG, JPEG, GIF and WebP written as base64, in a line of 16 MB or less. A message with none shall carry no `shots`, and none shall carry a picture. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a message tells its pictures without carrying them
- **W1505** When the window asks for a picture by its reference, main shall answer it as a `data:` address of its type; for a reference that is malformed, of another file than the work's newest transcript, of a place where no whole line of 16 MB or less starts, or of an image that line does not have, null. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a picture is read again from its place
- **W1506** When the window asks for a file a message names, by its path from the work's folder or its whole path, main shall answer it as a `data:` address if its real path is inside the work's real folder, it is a file of 25 MB or less, and its first 64 bytes are of a PNG, JPEG, GIF, WebP, MP4, MOV or WebM, and of no other kind that opens like them (HEIC, AVIF, M4A, Matroska); `big` if it is one of those and over 25 MB; otherwise null. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a file is shown only from inside the work and for what it is
- **W1507** The conversation shall show a message's `shots` under it as buttons named «Capture {n} of {total}», the newest four and, when there are more, one «{n} more» that shows them all; each picture shall be asked for when it nears the screen and once, keep its room while it comes, and be left out when main answers null, with the others numbered and counted without it. Under a folded stretch of tools they shall stay in sight. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts the captures show under what they belong to
  Proof: src/renderer/media.test.ts the hidden captures show when asked for
- **W1508** When the person presses a capture, a dialog shall show it large with the number it has in its message, going with the arrows to all the others of it, also those not shown yet, and closing with Escape, the button or a press outside; the focus shall go back to the capture, or to the first one shown when that one is no longer. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a capture opens large and gives the focus back
  Proof: src/renderer/media.test.ts the large view goes through the captures not drawn yet
- **W1509** Where a message of the agent's names, in inline code or as a Markdown image and outside a block of code, a path that ends, in capitals or not, in `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.mp4`, `.mov` or `.webm`, taken as written and with no scheme such as `https:` or `file:`, the conversation shall ask main, once and when the message nears the screen, one after another, for the first 8 different ones, and show under it those it answers: a picture as a capture that opens large among the pictures so named in that message, a video with its controls, never playing on its own; for one that is `big`, its name and that it is over 25 MB. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a file the agent names is shown under its message

### Tests that wait for signals (steady-tests, 25 dic 2026)

- **W1561** If a test file (`*.test.ts` or `*.test.tsx` under `src/`, `scripts/`, `evals/` or `test/`), a `test/*harness.ts` or `src/main/test-helpers.ts` hands a promise's resolver straight to `setTimeout` or takes a timer from `node:timers/promises`, then `pnpm check` shall fail naming the file and the line.
  Proof: src/main/rules.test.ts no test waits a fixed time
  Proof: src/main/rules.test.ts a planted fixed wait is seen
- **W1562** If a file that is not on the rule's list calls `still`, then `pnpm check` shall fail naming the file.
  Proof: src/main/rules.test.ts only folder watchers wait for nothing
- **W1563** When what `until` reads satisfies its condition, `until` shall answer that reading.
  Proof: test/wait.test.ts until answers what it was waiting for
- **W1564** If what `until` reads does not satisfy its condition within its limit, 15 s unless the caller names another, then `until` shall throw an error with the limit and the last reading.
  Proof: test/wait.test.ts until says what it last saw
- **W1565** While the test's clock is a fake one, `until` and `turn` shall still go on by the real one.
  Proof: test/wait.test.ts a held clock does not hold a wait

### Every QA run in one list (qa-list, 25 dic 2026)

- **W1510** A run shall show «{p} de {n} pasan» and when; and one row per criterion of the change, in its order, with «Pasa», «Falla» or «Sin probar» told by an icon with that name, its text and the time its steps took; pressing a row unfolds its numbered steps, its note (for one untested with no note, «QA no ha llegado a probarlo») and its steps' captures, which open large as in W1508 among those of that row; a failing one is unfolded from the start. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts a run shows what was tested and how
- **W1511** «Todas las pruebas» shall show one run per live workspace that has one, the ones with a failure first and then the newest first, each under its work's title and project, with «Abrir el chat» and «Ver su QA» (W113's view of that work); above, «{p} de {n} pasan · {w} tareas» over them all; and below, by name and with «Ver su QA», the works with no run. With no run at all, it shall say «Todavía no se ha probado nada» above them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts every run is in one list
- **W1512** The list shall offer as filters «Todas», «Fallan», «Sin probar» and «Pasan», each with its count, and one per project when there are two or more; the one chosen shall leave only the rows that match and the runs that have any, and the works with no run only under «Todas»; with none left it shall say «Ninguna prueba así». Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the list is filtered
- **W1513** While a work's conversation is shown and it has a run, the run shall be in it as a card after the last message said before the run's time, or before the first one shown when all are later and there are none earlier to load; when the first one shown is later and there are earlier ones to load, it shall not show. The card shall add «Ver todas las pruebas», which opens the list. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the run is in the conversation where it happened
- **W1514** In both places a run with a failure shall offer «Que lo arregle», which sends the work's agent, in one message, each failing criterion with its note and steps, and then says «Enviado al agente», in both places and after changing view, until a newer run comes or Atril is closed; and every run «Volver a probar», W116's «Reprobar todo», the button and the run's first line saying «Probando…» while W116 waits, its rows as they were. An error of either shall show in the run with «Ver su QA», where its fix is (W126), and neither shall be sent twice by a second press while it is on its way. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts a failing run can be fixed and tested again
- **W1515** While the list or any work's conversation is on screen, the window shall ask for the reports of its works every 3 s, the next time only after the last answer, and not while the window is hidden; a work whose report fails to come shall keep what it had. Ceiling: one test holds a case per clause.
  Proof: src/renderer/qa-list.test.ts the runs keep up
  Proof: src/renderer/qa-list.test.ts a first run shows in the conversation that is open

### What the tokens went on (see-spend, 25 dic 2026)

- **W1516** Main shall count each message of W93 in the local calendar day of the `timestamp` of its first line, a message without a readable one in no day; and per work and day hold the tokens re-read (cache read), read new (input and cache write) and written (output), and their price, by W93's rules, over the messages whose model has one.
  Proof: src/main/spend.test.ts each message counts in its own day by what it was
- **W1517** When the window asks for the spending, main shall answer two spans, today and the last 7 local calendar days with today, each with those three counts, the price (null when no message in it has one), whether some message had none, and its works from most to least tokens, those with none left out: the live ones by id, and each closed one on its own, by the change, else the branch, of its history line. When a work is closed, its history line shall carry its days of the last 7; a line without them (from an older Atril) adds nothing.
  Proof: src/main/spend.test.ts today and the week add up the open works and the closed ones
- **W1518** While the quota is known, the footer shall show for «Ahora» (the 5 hours) and «Semana» a meter (`role="meter"`, 0 to 100) with what is left, 100 less what is used and never under 0, as «Queda {n} %», «Solo queda {n} %» at 25 or less (class `low`) and «¡Queda {n} %!» at 10 or less (class `bad`), and when it refills, as «se recarga {hoy 17:20 | mañana 09:00 | el jueves 12:00}», which at a window of 1100 px or less is only in the meter's title; the age of old data (W37) and the error with its button (W20) stay as they are.
  Proof: src/renderer/footer.test.ts the strip says what is left and when it refills
- **W1519** The footer shall show a button «Hoy {n} tokens» with today's tokens shortened to one decimal («4,2 M», «720 mil»), read on mounting and every 60 s, also while the quota shows its error, and not shown before the first answer. When pressed, a dialog «En qué se han ido los tokens» shall open above it, read again, with «Hoy» and «7 días» («Hoy» first), the total, the price as «{usd} $ si los pagaras sueltos; con tu plan ya están pagados», without it when there is none, and with «sin contar los modelos que no sé cuánto cuestan» when part had none; the three counts named «Repasar la conversación», «Leer cosas nuevas» and «Escribir», each with a sentence of what it is; the works with their tokens, the first five and «El resto» for the others; and that only Atril's works count. Escape, a press outside or the button again shall close it, Escape returning the focus to the button. With no tokens in the span it shall say «Nada todavía».
  Proof: src/renderer/footer.test.ts the card tells what the tokens went on
- **W1520** When a live work's name in the card is pressed, Atril shall open that work and close the card; a closed work, and one no longer in the sidebar, shall be plain text.
  Proof: src/renderer/footer.test.ts a work in the card opens it
- **W1521** The price table shall hold `claude-opus-5-6` (4 / 20 $, cache read 0.20) and `claude-sonnet-5-6` (2 / 10 $, cache read 0.10), with its date.
  Proof: src/main/cost.test.ts usage is totalled once per message and priced by model

### Who works for the agent (see-subagents, 25 dic 2026)

- **W1522** When the window asks for a work's team, main shall answer one entry per listed subagent, in the list's order, each with `id`; `ask`, the first user text of its transcript cut at 2000 characters; `steps`, its last 200 tool uses as name, argument (W69's) and whether it failed; `said`, its last text; `tokens`, the sum of its messages' usage counting each message id once; and `model`, the last one named; a subagent with no stored path or no readable transcript shall come with an empty `ask`, `steps` and `said`, 0 `tokens` and a null `model`. One test holds a case per field.
  Proof: src/main/team.test.ts a subagent tells what it was asked, did, said and used
- **W1523** While the selected work has listed subagents and its conversation is shown, the conversation shall show one card after the last message whose time is not later than the second the first of them started, by W1513's rule (before all of them when there is none, and not at all while that message is in an earlier page not yet asked for); its title shall be «{n} subagentes a la vez» («1 subagente trabajando») while any runs, «Los subagentes han terminado» («El subagente ha terminado») when none does, and «Subagentes cortados» while the work is stopped and any had not ended, with the total of tokens beside it when it is above 0. One test holds a case per title and place.
  Proof: src/renderer/chat/team.test.ts the card sits where they started and says how many work
- **W1524** Each row of the card shall show its description (or its type), its type when the description is shown, its time as F27 writes it («cortado» instead when it was cut), its tokens when above 0, and one line: while it runs, its last step's name and argument, or «Pensando…» before the first; once it ended, the first non-empty line of what it said without the marks of a heading, a list, a quote, bold or code, or «Ha terminado» when it said nothing; and «cortado» when the work is stopped and it had not ended. One test holds a case per line.
  Proof: src/renderer/chat/team.test.ts each row says what it does now, and then what it answered
- **W1525** While the card or the subagents' tab can be seen (the work's screen in front and, for the tab, the panel neither folded nor a closed drawer), the window shall ask for the team when it appears and each time a subagent starts, ends or leaves the list, so once more after the last one ends, and every 2 s while any runs and the work is not stopped, and an answer for another work shall be ignored; one that cannot be seen shall not ask. One test counts the calls in each case.
  Proof: src/renderer/chat/team.test.ts the team is asked only while somebody looks
- **W1526** While the selected work has listed subagents, the right panel shall have a fourth tab, «Subagentes», with a button per subagent (the pressed one marked) and, for the chosen one, «Le ha pedido» with its `ask`, «Lo que hace» or, once ended or cut, «Lo que ha hecho» with its steps, failed ones said as such, «Le ha contestado» with what it said once it ended, and its model, time and tokens, each part left out when empty, and «Aún no ha hecho nada» or, once ended or cut, «Sin registro de este subagente» when its ask, steps and answer all are; with none chosen, the one that was the newest running, or the newest, when the tab opened, kept while it is listed. When the list becomes empty the tab shall go and, if it was the one in sight, the panel shall show «Libretto». One test holds a case per part.
  Proof: src/renderer/chat/team.test.ts the tab tells one subagent whole
- **W1527** When a row of the card or a branch (F27) is pressed, the right panel shall open (also when it was hidden) on the subagents' tab with that subagent chosen and the focus on its button. One test presses both, one of them with the panel hidden.
  Proof: src/renderer/chat/team.test.ts a row and a branch open the same place

And in `spec-flow-status.md`: F28 (amended).

### Model and effort in the bar (effort-bar, 25 dic 2026)

- **W1528** While a work is selected that is not a review session, the foot of the message box shall show a button named «Model and effort: {model}, {level}» with the model («Default model» without one) and the level («Default» without one, «Permanent» while the record holds `permanent`), and «from its next turn» while the record holds `tuning`; pressing it shall open a dialog above it with the model as radios (default, Haiku, Sonnet, Opus), the bar, what the level is for and what it spends, in words and without figures, only at «Permanent» the choice of 10, 20, 40 or 100 % of the week (20 at first), and «Keep it for» this task (at first) or every task; Escape, a press outside or the button shall close it, Escape and the button with the focus back on the button; so shall the focus leaving it, and another work taking its place.
  Proof: src/renderer/effort.test.ts the box names the model and the effort and opens the card
- **W1529** The bar shall be one `input type="range"` of six stops (low, medium, high, extra, maximum, permanent) whose `aria-valuetext` is the level and what it spends, with 49 drawn bars that light up to the stop and six labels that choose theirs; without a level of its own it shall show «Default» and stand at medium with no bar lit, and leave the level untouched unless the bar is moved; under «reduce motion» no bar shall move.
  Proof: src/renderer/effort.test.ts the bar moves by its labels and its keys
  Proof: src/renderer/effort.test.ts the bars stay still under reduce motion
- **W1530** When the card is closed and the model, the level, the share or «every task» differ from what it opened with, the window shall ask main once for `workspaces.tune(id, { model, effort, permanent, all })`, where `permanent` is the share or absent, and show what it refuses with «Try again»; main shall refuse a model or effort outside its lists, a share other than 10, 20, 40 or 100, an unknown work and a review session, before anything is written.
  Proof: src/renderer/effort.test.ts the choice is asked once, when the card closes
  Proof: src/renderer/effort.test.ts every way out asks once, and looking asks nothing
  Proof: src/main/tune.test.ts what is not a choice is refused before anything is written
- **W1531** When a choice reaches main, it shall store `model`, `effort` (`max` whenever `permanent` is given) and `permanent` in the record; if the model or the effort changed while the agent's pane is alive, it shall put `tuning: true` in the record and, once the agent waits at its prompt, replace the process of that same pane (`respawn-pane -k`, so the session, its QA pane and the terminal's client stay) by `agentArgv` with the record's flags and `--resume <id>`, the id being the name of the newest file of `transcripts/<session>` (no `--resume` without one), and drop `tuning`. A choice that changes neither, or a stopped work (no session, or its pane dead), shall only be stored; a newer choice replaces the older. The window shall list the works again every 2 s while one holds `tuning`, and every minute while one holds `permanent`.
  Proof: src/main/tune.test.ts a waiting agent goes on in its pane with its conversation and the new flags
  Proof: src/renderer/effort.test.ts the list is read again while main has something to drop
- **W1535** The agent waits at its prompt when its state is `done`, `idle`, `paused` or an end of turn, no subagent of it is running, its last stop left no background shell and Atril typed nothing in it in the last 5 seconds (`/compact`: two minutes), nor while it worked if that turn ended less than 5 seconds ago; this is read from the hook's file, also for a merged work; main shall look again every 2 s while any work holds `tuning`, also after Atril starts. While the work is in Automático, W206's «Sigue» shall wait for it and be the first message of the new process. Words the person sends (composer, «Sigue», a notice's reply, resuming) while the agent waits with `tuning` shall be the first message of the new process too; sent while a new process starts, they shall be typed once its pane says the same twice in a row, or after 10 s. Reopening a stopped work (W141) or a pane found dead shall drop `tuning`. Ceiling: a subagent that ends without its hook holds the change until the work is reopened.
  Proof: src/main/tune.test.ts a working agent is left alone until its turn ends
  Proof: src/main/tune.test.ts words sent around a change reach the agent
  Proof: src/main/tune.test.ts what is not a wait is never cut
  Proof: src/main/status-lifecycle.test.ts automatic goes on in the new process
- **W1532** Where `$ATRIL_HOME/permanent/<session>` exists, a `Stop` that would block under W217 shall do so without the cap of 5 in a row; but at 100 in a row, at 6 in a row without a tool call between them, or when this stop and the two before it said the same non-empty sentence, the hook shall write `needs-you` with `kind: turn-end`, `why: 'stuck'` and W291's `box`. A pause, a question and a permission shall count as at any other level, and the work's mode (W205 to W207) shall answer as it does, except that Automático shall not answer a `stuck` one.
  Proof: src/main/agent-hook-stop.test.ts a permanent agent goes on past five and stops when it goes round
- **W1533** When main stores `permanent`, it shall write that file with the share, the 7-day reading of that moment (null without one) and its `resetsAt`, keeping the first reading when only the share changes; on each quota reading, for each mark: without a first reading it shall take this one; in another week it shall count from 0; and when the reading is `share` points or more over the first, or 100, it shall remove the mark and the record's `permanent`, leave `effort` at `max`, and tell the person «{work} has spent its share of the week» with «It has used the {n} % you gave it: it goes on without «Permanent».» once, as a quota notice that opens the work. Another level, or forgetting the work, shall remove the mark.
  Proof: src/main/tune.test.ts the share of the week ends the permanent mark once
- **W1534** When a choice is for every task, main shall also keep `startWith: { model, effort }` in `ui.json` («Permanent» as `max`), and «New work» and «Start» shall open with it instead of «Default», their effort selector offering «Maximum» too.
  Proof: src/renderer/effort.test.ts new works start with what was kept for every task

### Go back to a message (undo-to-here, 25 dic 2026)

- **W1537** When `UserPromptSubmit` fires in the session of a work whose record's mode is `worktree`, the hook shall, after writing the state and before ending (Claude Code waits for it), keep the files of the record's folder — tracked, changed, new; not those git ignores at that moment — as a tree under `refs/worktree/atril/<ms>`, `<ms>` being the hook's start, without changing the branch, the index, the files or `git status`, running no hook of the repo and printing nothing for it; past 100 the oldest shall go. If any git call fails or all of it takes over 5 s, there shall be no checkpoint and the rest of the hook shall go on as without it. In any other mode there shall be none.
  Proof: src/main/checkpoint.test.ts a message keeps the files as they were and touches nothing
  Proof: src/main/checkpoint.test.ts the oldest go past a hundred, and none is left by a git that takes too long
  Proof: src/main/checkpoint.test.ts a change of the same size in the same moment is seen
- **W1538** While the agent of such a work is at rest — stopped; or paused, at its prompt or having asked in prose, with no subagent running and no shell of its own left — for each checkpoint the message of the person in the chat closest in time to it, answers to a question apart and at most 10 s away, shall have a button «Go back to here», shown on hover and with the focus on it; no other message shall. The list shall be asked for on opening the chat, each time the state changes to one that is not working, and after each move.
  Proof: src/renderer/chat/goback.test.tsx the messages with a checkpoint offer to go back
- **W1539** When it is pressed, the app shall show under the message how many files would change, that the commits stay, and the first 8 by name — those removed first, then the changed, then those that come back — with «is removed», «changes» or «comes back» and «and {n} more», with «Go back» and «Cancel», changing nothing yet; with no difference, only «The files are already like this» and «Close». Escape shall cancel; closing it shall give the focus back to the button.
  Proof: src/renderer/chat/goback.test.tsx it says which files would change before touching any
  Proof: src/main/checkpoint.test.ts the preview names each file and what will happen to it
- **W1540** When «Go back» is pressed, main shall first keep the files of now as `undo-<ms>` (when one is already pending, only if no name holds that same tree), then leave every file of the two trees as in the chosen one, new ones removed and removed ones back, take everything out of the index (as `git reset` does) but what is there in spite of being ignored, and leave the branch, its commits, the files in neither tree and those git ignored in the chosen moment as they were, whatever its name, with no hook of the repo run and no temporary folder left. While an `undo-` newer than the last message's checkpoint is left, the chat shall say at its end «The files are as they were in an earlier message», on whatever screen the person comes back from and after a restart, with «Undo», which goes back to the newest of them and spends it, and «Leave them like this», which drops them; and closing the work shall be refused, saying so, as with changes not committed (W10).
  Proof: src/main/checkpoint.test.ts going back leaves the files as they were and can be undone
  Proof: src/main/checkpoint.test.ts a folder whose place a file took comes back, and so does a name in other letters
  Proof: src/main/checkpoint.test.ts what git ignored in either moment is neither moved nor lost
  Proof: src/renderer/chat/goback.test.tsx going back says so and can be undone
  Proof: src/main/checkpoint-git.test.ts none of the repo's hooks runs, going or coming back
  Proof: src/main/checkpoint-git.test.ts what git ignored then is spared, and a git that cannot say what it ignores moves nothing
- **W1541** If the agent is not at rest or Atril typed in it in the last 5 s, another move is under way, a merge, rebase, cherry-pick or revert or another git is, a file git ignores, or a link, is where one has to come back or on its way, the folder's files are not those the preview was made from, or git refuses, then nothing shall change and the chat shall say why in words where it was asked, with «Try again», which looks again. If git stops halfway, or it cannot be known that it did not, the chat shall say that only some are back and «Undo» shall be there. What Atril has to say to the agent shall wait until the move ends. If the checkpoint is not one of the work's own, main shall do nothing and answer that it is no longer kept.
  Proof: src/main/checkpoint.test.ts what could lose something is refused and changes nothing
  Proof: src/main/checkpoint.test.ts a move cut short says so and can be undone
  Proof: src/main/checkpoint.test.ts a file git took away and could not write again is kept
  Proof: src/main/checkpoint.test.ts while the files move nobody speaks to the agent, and while someone does they do not move
  Proof: src/renderer/chat/goback.test.tsx a refusal is said where it was asked
- **W1542** When the files of a work were moved by W1540, undoing included, and the person's next message fires `UserPromptSubmit`, the hook shall print `hookSpecificOutput` with `additionalContext` saying, in English, that the person moved the folder's files to another moment and that files must be read again before editing, once; no other event shall print it.
  Proof: src/main/checkpoint.test.ts the agent hears of it once with the next message
- **W1566** When a program that main starts answers in several pieces, main shall join them by letters and not by bytes, so none arrives broken.
  Proof: src/main/run.test.ts a letter cut between two pieces of a long answer arrives whole

### Open a project from anywhere (open-anywhere, 25 dic 2026)

- **W1543** When the window asks where projects can come from, main shall answer with the folders beside the registered repos that hold a `.git` folder and are not registered, the last touched first and 100 at most, and with the folder where a clone goes: the one that holds most registered repos, or `~/Projects` with none. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts the folders beside the projects are offered
- **W1544** When the window asks for a forge's repos, main shall answer with the name, the date of the last change and the HTTPS and SSH addresses of the 100 latest the person is a member of there, in one request with the token only in its headers and no redirect followed; without a token, that it is not connected; when it fails, W150's sentence, its detail and its fix.
  Proof: src/main/open-project.test.ts the repos of a forge are listed
- **W1545** When the window asks about an address or to clone it, main shall take `https://`, `ssh://` and `git@host:path` ones, cut to their repo, and answer its name; and refuse any other, an `https://` one with a user, one with a password, one whose user, host or path is more than plain names (it ends in a command to paste), and to clone into a folder that was neither picked nor proposed since Atril opened, before running anything; with none, the proposed one. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts only the address of a repo is cloned
- **W1546** When the address is taken, main shall answer with the registered repo that has the same origin, or with the folder of that name in the chosen one, once registered, if it has the same origin; and otherwise clone with the first address and, if it fails, with the other protocol's, take that name only once whole, making the chosen folder when it is not there, and register it; asked twice at once, clone once; and two repos wanting one folder, one after the other. The address goes to git as it was pasted. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts a repo is cloned once and opened
  Proof: src/main/open-project.test.ts clones at once do not mix
- **W1547** If the folder of that name is anything else, both addresses fail, git does not work, or the disk refuses, then main shall answer what happened, git's words as detail and the command to do it by hand, and leave the folder and the list of repos as they were; if it cloned but could not add it, say so and leave the clone. Ceiling: one test holds a case per clause.
  Proof: src/main/open-project.test.ts a clone that fails leaves nothing behind
- **W1548** «Abrir proyecto» shall have the tabs «Carpeta», «GitHub», «GitLab» and «Pegar URL», moved with the arrows. «Carpeta» is what W1458 shows with W1543's folders under its field, filtered by what is typed, each adding itself. A forge's tab shows its repos filtered by a search field, «Conecta {forge} en Ajustes» with its button when it is not connected, W1544's failure as a `Problem`, and when nothing matches a button to «Pegar URL». The last three say the folder where it will be cloned, with «Cambiar…». Ceiling: one test holds a case per clause.
  Proof: src/renderer/openproject.test.tsx a project is opened from four places
- **W1549** When a repo is chosen or a URL sent, the dialog shall show W1545's refusal and stay, or close and the top bar show, on every screen and one per clone, «Clonando {name}…», the repo's own name with the whole one as its title, until main answers; then, without taking the focus or the screen, the sidebar shall list the project's group unfolded, the task it was opened from go to it, and the bar show for 10 s «{name} está listo», which goes to its group; and if it failed, «No se ha podido clonar {name}», which opens the dialog with a `Problem` holding W1547's answer, «Volver a intentar» and «Cerrar aviso». Ceiling: one test holds a case per clause.
  Proof: src/renderer/openproject.test.tsx a clone goes on in the background

### The question on the message box (question-box, 25 dic 2026)

- **W1567** While a workspace is needs-you, its card shall be between the conversation, or the terminal, and the message box, touching the box, and hidden with them while the code is large (F39); and with a question that takes free text, the box's placeholder shall be «O escribe tu respuesta…  ⌘↩ envía»; with one that has a `preview`, the box shall be disabled and say «Elige una de las opciones de arriba». Ceiling: jsdom has no layout; the test reads the order and the placeholder, and the drive measures the gap.
  Proof: src/renderer/components/questionbox.test.tsx the question sits on the message box
- **W1568** When the person sends the message box while the card shows a question that takes free text (it has options, no `preview`, and is not multiSelect), the box shall answer `{ question: next, other: text }` instead of composing, clear itself of what was sent, and only of it, and move the card on once main says ok, and keep the text and show the error under itself with «Volver a intentar» otherwise, which goes when the question changes; with any other wait it shall compose as W204 says. An answer is not a message: it shall not show in the chat as «Sending…» (W1474); while it is on its way the options stay live, and main refuses a second one (W339). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/questionbox.test.tsx what is written answers the question
- **W1569** Where an option of a question that is not multiSelect brings a `preview`, the card, in «Uno» and in «Todos», shall show what each brings, never behind another press: a drawing of boxes made of letters as a sketch, with its strokes as lines with round corners, its words in the window's letter, `[Buy]` as a button and `░▒▓█` as shades; anything else (code, a tree of files, a table, words) as text with its line breaks, out of its code fence. When every `preview` is a drawing of at most 40 columns, the options shall be cards side by side, the drawing on top, in fewer columns when they do not fit; otherwise they shall be the plain list of any question, each with its own below. A question with no `preview` shall show none. What an option shows and says shall be read out with its name. Pressing one, or its number key, shall send it, as in any question (W76). Ceiling: one test holds a case per clause; the layout is seen in the real app.
  Proof: src/renderer/components/questionbox.test.tsx options with something to see are compared
  Proof: src/renderer/components/wireframe.test.ts a drawing made of letters becomes a sketch
  Proof: src/renderer/components/wireframe.test.ts what draws no box is not a sketch
  Proof: src/renderer/quickreplies.test.ts the question card reads in every theme
- **W1570** While an answer to a card is on its way or sent, the option pressed shall carry a check in place of its number and the others shall fade; if it fails, none shall. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/questionbox.test.tsx the option pressed is marked until it lands
- **W1571** Where a call has more than one question, the card shall say «{n} de {total}» for the one due now, and nothing with one.
  Proof: src/renderer/components/questionbox.test.tsx a call with several questions says which one this is
- **W1572** When a text is composed (W204), or written in the Mac's notice (N3), for a workspace whose wait is an unanswered question with options, main shall never write it over the options: for one that is not multiSelect, the notice's text shall go as its answer (W642) and the composed one be refused with «Contesta antes a su pregunta.»; for a multiSelect one, and for a permission, main shall press Escape, wait until the pane changes and write it then, or write nothing and answer «La respuesta no llegó al agente: su pregunta sigue en pantalla.» if it does not in 2 s. Over a permission the box shall say «O dile qué hacer en su lugar…  ⌘↩ envía». Ceiling: one test holds a case per clause; Claude Code closing its prompt with Escape and taking the text after is untested with a real one.
  Proof: src/main/status-free-text.test.ts a message never lands on a question's options
  Proof: src/main/status-free-text.test.ts a message takes the place of a permission and of a question of several answers

### The left bar, hidden (fold-sidebar, 25 dic 2026)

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

### Ten themes (themes, 25 dic 2026)

- **W1589** The stylesheet shall hold one token block for each of the ten themes vaudeville, nocturne, meadow, voxel, harvest, sumi, lagoon, dune, fog and heist, which overrides only tokens of `:root`, and every text and background pair of W72's proof, plus `--on-main` on `--main`, shall reach 4.5:1 in it.
  Proof: src/renderer/themes.test.ts every theme keeps its texts readable
- **W1590** In each of the ten themes `--run`, `--you`, `--ok` and `--bad` shall be four colours at least 0.08 apart from each other in OKLab, and each shall reach 3:1 on `--win`, `--card` and `--rail`.
  Proof: src/renderer/themes.test.ts the four states stay apart in every theme
- **W1591** Settings, Appearance shall show a group «Theme» with twelve buttons, Original and Graphite first, each drawing a small window (sidebar with the three marks, sheet with its main button) from its own tokens and carrying its own `data-palette` and the `data-theme` it is worn with; when one is pressed the window shall wear it at once, `ui.set` shall get `{ palette }`, and it shall survive a restart.
  Proof: src/renderer/themes.test.ts a theme is worn on one press and remembered
- **W1592** While a one-sided theme is worn, the window's `data-theme` shall be that theme's side whatever the light and dark choice and the Mac say, and Appearance shall say «{theme} is always light» or «{theme} is always dark» in place of the Light, Dark and Auto buttons, whose group is now named «Light or dark».
  Proof: src/renderer/themes.test.ts a one-sided theme ignores light and dark
- **W1593** When light, dark or auto is asked for from the command palette while a one-sided theme is worn, Atril shall go back to Original with that choice, in one `ui.set` call.
  Proof: src/renderer/themes.test.ts light and dark from the palette leave a one-sided theme
- **W1594** The filled buttons (`.btn.p`, the chat's `.send` and the code panel's) shall be painted with `--main` and `--on-main`, which are `--text` and `--on-text` in Original and Graphite; `.btn.p` has its border in `--main` too.
  Proof: src/renderer/themes.test.ts the main button wears the theme
- **W1595** The count of lines changed and the letter of each file, in the Libretto panel and in Code, shall be written with `--ok-text`, `--you-text` and `--bad-text`, readable on every theme; the big view of the code, dark in all, keeps the editor's own.
  Proof: src/renderer/themes.test.ts the counts of a change are read on light themes
- **W1596** While a theme card has the keyboard's focus, its outline shall take the colour of the theme worn, not the card's own.
  Proof: src/renderer/themes.test.ts the focus on a card is drawn in the colour of the window

### A conversation to see (chat-seen, 26 dic 2026)

- **W1598** The chat shall show the person's messages in a bubble whose background is `--run-text` and whose text is `--card`. After the first of what is loaded, a message of the person or a summary (`cut`), and before the next thing of the agent's, be it a message, a run (W1513) or the subagents (W1523), there shall be a line with «Claude» and the hour and minute of that next thing. Everything of the agent's shall have one vertical line at its left without gaps, and the person's messages, the days and the summaries shall not. Ceiling: one test holds a case per clause, the vertical line by its style.
  Proof: src/renderer/chat/seen.test.tsx who speaks and when is seen
- **W1599** Where two messages that follow each other are of different days, and before the first message once there is no earlier page, the chat shall show the day of the one that comes: «Today», «Yesterday», or the weekday with day and month, with the year when it is not this one. A time that cannot be read shall give neither a day nor an hour. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx each day says where it starts
- **W1600** A turn runs from a message the person wrote (an answer to a question, `asked`, is not one) to the next, and is over when there is a next, or when the agent's state is neither `working`, `needs-you` nor `paused` and is known, or the work is stopped. When a turn is over, the chat shall show after its last message one card per file that a step of that turn edited (`Edit`, `Write`, `MultiEdit`, `NotebookEdit`) without failing and that is among the work's changes (W1493), in the order of the first edit, each with its name, its folder, «new» or «deleted» when it is, its lines added and removed, and a title that says that they are the whole branch's; past six the rest shall wait behind «{n} more». Pressing a card shall open that file's code (W1499). While the work's changes are not known there shall be no card. Files that a subagent or a command changed have none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx the files of a turn are cards that open the code
- **W1604** When the window or the column changes size, a chat that was at its end shall stay at it, and one being read further up where it was; and in a column where the foot of the message box does not fit in one row, the context line (W1475) shall take a row of its own. Ceiling: jsdom has no layout; the test gives the sizes and reads the rule, and the look is seen in the real app.
  Proof: src/renderer/chat/seen.test.tsx a narrower window keeps the end in sight

### Pointing at the code (code-asks, 26 dic 2026)

- **W1601** While it has no words, the box shall have «Explícame esto», «Hazlo más simple» and «Quítalo», which send those words at once; and always «Pedírselo a Claude» (also ⌘↩), which sends what is written and is disabled without words. What is sent shall be one message, `{path}:{n}` or `{path}:{a}-{b}`, the code as it was when pointed at, in a fence longer than any run of backticks in it, cut at 2,000 characters with «…», and the words. It shall show in the conversation as W1474 says, there and in the messages already said with the code between fences drawn as code, the box shall close once main accepts it, with «Enviado a Claude» at the foot until another line is pointed at, and with an error stay with its words and the reason; meanwhile nothing in the box can be pressed again, nor the box closed or moved. What is sent shows under everything said, the end of the turn too. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx a request goes to the agent with its lines
  Proof: src/renderer/code/asks.test.tsx a request that does not go stays
  Proof: src/renderer/code/asks.test.tsx a long piece of code goes cut
  Proof: src/renderer/chat/seen.test.tsx the end says how long, how many files and steps
- **W1602** «Añadir otra» shall keep the request under its lines, with the line, its words, «Cambiar» (which takes it back into the box, and is disabled while the box has words) and «Quitar», and close the box; a folded stretch that holds one shall be unfolded. While there are kept ones, of any file of the work, a bar at the foot of the panel shall say how many, list them all on a press with file, line, words and «Quitar», and its button, «Pedírselo a Claude» or «Pedirle las {n} a Claude», shall send them all as one message, each as W1601 writes it, numbered when they are more than one, in the order they were kept. While they are on their way they cannot be changed, removed nor sent again, also after leaving the tab and coming back; accepted, those sent shall go, and one kept meanwhile shall stay; refused, all shall stay with the reason in the bar, also while something else is written. Each file's tab shall say how many it holds. They shall stay when the file, the tab or the work changes, and one whose line or file is not there any more shall be only in the bar's list; the box being written, at the end of the code. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx several requests go together
- **W1603** If the agent waits for a permission or an answer, or main refuses because the work is stopped, when the box or the bar are asked to send, then nothing shall be sent, the words shall stay, and it shall say why, with «Volver a abrir» when it is stopped. Pointing, writing and keeping shall go on meanwhile. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx nothing is sent to an agent that cannot take it

### Files in the conversation (chat-files, 26 dic 2026)

- **W1605** When files are dropped anywhere on the work's column while the message box is on screen, in the chat or in the terminal, pasted in the box, or picked with its button «Añadir archivos», each shall show over the words: a picture (PNG, JPEG, GIF or WebP) as a small picture, any other file or folder by its name, all with the name on hover and a button «Quitar {name}», whose press leaves the focus in the words. While files are held over the column the box shall say «Suelta para dárselo a Claude»; what is not a file, and pasted text, also when it brings a picture of itself, shall do what they do today. Nothing shall be taken while the work is stopped or the box answers a question or takes nothing (W1567, W1568). Past 20 for one message the first ones shall be taken and the box shall say that no more fit; one that is no picture and has no path on the disk, or whose path has a line break, shall not be taken and the box shall name it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx files come into the message
- **W1606** When the window gives main a picture for a work, main shall write it in Atril's folder, under that work, with a name of its own ending in the kind its first bytes say, only for the person to read, and answer its path; if the work does not exist, the first bytes are of none of the four kinds, it is over 25 MB, or the disk does not let it, main shall write nothing and answer why. Removing or forgetting the work shall delete its pictures. Ceiling: one test holds a case per clause.
  Proof: src/main/given.test.ts a picture given is kept for the agent
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git
- **W1607** The settings file Atril passes to the agents of its works shall name the folder of those pictures as an additional one, and it shall exist by then. The QA agent, which gets no settings file, is out.
  Proof: src/main/agent.test.ts claude loads the hooks file that reports agent state
- **W1608** When a message with files is sent, what reaches the agent shall be the words, an empty line, and a line «- {path}» for each file in the order they were added; with no words, which shall be enough to send, «Mira esto:» in their place. Inside the work's folder the path shall be from it, with «./» before. An answer to a question shall go without them, and they shall stay for the next message. While a picture is being saved the message shall not be sent, and one that could not be shall be taken out saying why. Accepted, the files sent shall go and one added meanwhile shall stay; refused, all shall stay with the words. What the box said of files not taken shall go with the message. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx the message says where its files are
- **W1609** When the person goes to another work and comes back, the words and the files not sent shall be in the box as they left them, each work its own. A message on its way when they left shall still be on its way on coming back, with «Enviar» disabled; accepted, it shall not be offered again, and refused, it shall be there with the reason, which waits while a question is on the card. Why an answer failed is about its question: it shall go when they leave, and the words stay. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx what is half written waits for its work
  Proof: src/renderer/given.test.tsx why it did not go is kept for a message, and not for an answer
- **W1610** Where a message of the person ends as W1608 writes one, an empty line and then only lines «- {path}» whose path starts with «./» or with «/» and a folder, the conversation shall show, in place of those lines, each file: a picture kept by W1606, or a picture or film inside the work's folder, as W1506 shows it; any other, or one that is no longer there, by its name, with its whole path on hover. Any other list shall be shown as written. Main shall read for the window, besides what W1506 allows, only the pictures kept for that same work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx a message shows its files and not their paths
  Proof: src/main/media.test.ts a picture given is read only for its work

### Naming with an at sign (chat-at, 26 dic 2026)

- **W1611** While the box is for a message (W1605), when the person types «@» at the start or after a space or a line break, the box shall show over itself a list of what can be named, which follows what is typed after the «@» up to the next space or line break: at most eight files, first those whose name starts with it, then those whose name has it, then those whose path has it, whatever the case or the accents; the shorter path first, then by alphabet. The list shall go with Escape, which leaves the words and does not open again for that «@», when nothing matches, when the caret leaves that word, and when the focus leaves the box. An «@» inside a word shall open nothing, nor shall one that was not typed now: pasted, already there when the caret comes to it, or in words that waited for their work (W1609). Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx an at sign offers the files of the work
- **W1612** While the list is open, ↓ and ↑ shall move through it, round its ends, Enter and Tab alone, with no other key held, shall choose the marked one, the first at first, and a press shall choose the pressed one, without the box losing the focus; ⌘↩ shall send as always. Choosing a file shall put its path between backquotes, and a space if there is none after, in the place of the «@» and what follows it up to that space or line break, with the caret after. The box shall tell a screen reader that it has a list, whether it is open and which one is marked. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx what is chosen is written in its place
- **W1613** The list shall have, after its files, up to four of the other works whose name or branch matches, in the order of W1611 with the branch in the path's place, each with its project; choosing one shall write its name, its branch and its folder: «{name}» (`{branch}`, `{folder}`), the folder from the work's own when they are side by side (`../{folder}`).
  Proof: src/renderer/mention.test.tsx another work can be named
- **W1614** When the window asks main for the files of a work, main shall answer the paths git follows and the new ones it does not ignore, each once, without those deleted from the disk nor those with a control character or a backquote in their path, at most 20,000; for a work that does not exist, or when git fails, none.
  Proof: src/main/named.test.ts the files of a work are what git knows
- **W1615** The message box shall grow with its words from two lines to a third of the window's height, less in one under 840 px high but never under three lines, and scroll from there. Ceiling: the test reads the style; the size was measured in the app.
  Proof: src/renderer/look.test.ts the message box grows with its words

### Copy, quote, write again (chat-again, 26 dic 2026)

- **W1616** Under each message of the agent and of the person the conversation shall have a button «Copiar el mensaje», seen while the pointer is over the message or the focus is in its buttons, which puts in the clipboard the message as it was written, with its Markdown (of the person's, the words, without the list of files W1608 adds), and says «Copiado» for two seconds, also to a screen reader; if the clipboard refuses it shall say «No se ha copiado». A message still arriving (W1486) and one still «Enviando…» shall have none; one sent that no longer says so and has not arrived (W1474) shall. Showing them shall move nothing. Ceiling: one test holds a case per clause; that they are seen on hover and on focus is read in the style, and that nothing moves is measured in the app.
  Proof: src/renderer/chat/again.test.tsx a message is copied as it was written
- **W1617** Under each message of the agent there shall be «Citar», which adds to the message box, after what it holds without its last spaces and one empty line, or first when it holds nothing, what is selected inside that message, or its whole text when nothing is, each line after «> », then an empty line, and puts the focus and the caret at the end. A selection with words from outside that message shall count as none; one that only ends at the start of what follows, as three clicks on the last paragraph do, shall not.
  Proof: src/renderer/chat/again.test.tsx an answer is quoted in the message box
- **W1618** Under each message of the person, answers to a question apart, there shall be «Escribir otra vez», which adds its words to the message box in the way of W1617, without the «> », and to its files the ones the message gave (W1610), a picture shown as one if main can still read it (W1610) and by its name otherwise, with the focus and the caret at the end of the words. Past the 20 of W1605 it shall say what W1605 says.
  Proof: src/renderer/chat/again.test.tsx what was said comes back to the box
- **W1619** While the message box takes no message (W1605's condition), «Citar» and «Escribir otra vez» shall be disabled and «Copiar el mensaje» shall not.
  Proof: src/renderer/chat/again.test.tsx nothing comes to a box that takes no message
