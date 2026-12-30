# first-steps

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Sigue mejorando

## The reading

The person tries Atril for real tomorrow. Driving a new, empty Atril showed what would stop them: the first steps send to Settings to «add a repo» while «Open project» is beside them, that step is not ticked when the project is opened there, the folder picker is under a field for a path and is called «Add repo…», «New task» without a project sends to Settings too, and three texts still speak of a terminal where there is a conversation.

## Decision log

### Session 2026-12-30
- Q: what to call a repo in the first steps? → A: a project, as the button beside it does; Settings keeps «repo» (assumed)
- Q: what is kept of a task being written when a project is opened from it? → A: its text, the branch if it was written by hand, what must stay fixed and the questions; model, effort and mode go back to the usual ones (assumed)
- Q: and when the project is cloned instead, or none is opened? → A: the dialog does not come back, as a clone never takes the screen (W1549), and what was written is in the next «New task» (assumed; found by the cold review, it was lost)
- Q: shorten the tour of 20 steps? → A: not here; only what it says wrongly (assumed)

## Outcomes

- From a new Atril, a project is opened and a task started without going through Settings.
- Each step ticks itself wherever it was done.

## Scope boundaries

In: the first steps, the open-project dialog, «New task» without projects, and the texts named below.
Out: the length of the tour; the words of Settings; the dialog coming back by itself after a clone.

## Constraints

- W444 and W445 hold in Settings as they are.

## Prior decisions

- A task's dialog and the open-project one are never both open: the first closes, and comes back with its text and the project; without one, the next has the text (assumed, 30 Dec 2026).

## Task breakdown

- The first steps by project.
- The folder picker first.
- A task without projects.
- The texts.
- The buttons of a dialog always in view.

## Verification criteria

- **W97** (amended) While Trabajo has no workspace record (stopped ones included), the history (W96) is empty, `setupDismissed` is not set and the tutorial is not open, it shall show «Primeros pasos» with six steps — 1 «Herramientas listas»: git, tmux and claude without a doctor problem («Comprobando…» until the report arrives; while undone it names the missing ones and its button «Instalar lo que falta» asks for `missing`, then shows «Instalando en Terminal…» until the next report, or main's error; when the doctor itself failed its button is «Ver qué falta», which opens W32's list), 2 «Inicia sesión en Claude Code»: claude's `signedIn` (while claude is missing, «primero, las herramientas» and no button; unknown, «no puedo comprobarlo» and no button; no mark, text or button while the report has not arrived or the doctor failed; signed out, «Iniciar sesión» asks for `claude-login`, then shows «Sigue en Terminal…» until the next report, or main's error), 3 «Abre un proyecto»: at least one repo, its button «Abrir proyecto» opening W1548's dialog, 4 a saved Jira token («opcional»), 5 a saved GitHub or GitLab token («opcional»), 6 «Empieza tu primera tarea», its button «Nueva tarea» (never marked) — each of 1–5 marked done from the live state, with a button where it is done while undone; the first undone step that is not optional has the only primary button; «Ya lo tengo» shall set `setupDismissed`, kept across restarts. Ceiling: three tests hold a case per clause.
  Proof: src/renderer/setup.test.ts a new person sees what is left to start
  Proof: src/renderer/setup.test.ts signing in ticks its step on the way back
  Proof: src/renderer/openproject.test.tsx a project opened from the first steps ticks its step
- **W823** (amended) The tutorial's welcome shall show, in this order, the Atril icon (an image of `build/icon.svg` with empty `alt`), the title «Bienvenido a Atril», the paragraph «Tus tareas de Jira, tus agentes de Claude y el flujo de Libretto, en una sola ventana. Te enseño cada pieza en tres minutos.», and the chain «Jira → Empezar → agente trabajando → flujo Libretto → te avisa si te necesita» as an ordered list of five items «Jira», «Empezar», «agente trabajando», «flujo Libretto», «te avisa si te necesita», items 2–5 starting with a «→» hidden from screen readers (their accessible text is the words alone), then «Saltar» and «Enséñamelo · 3 min». Ceiling: one test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts the welcome shows the icon and the chain
- **W1867** The «Carpeta» tab of «Abrir proyecto» shall hold first the button «Elegir una carpeta…», the only primary one of the dialog, which opens the folder picker, and under it W1458's path field; it shall show no «＋ Añadir repo…», which stays in Settings, and a path refused because of its folder shall say so with no second button for the picker. Ceiling: one test holds a case per clause.
  Proof: src/renderer/openproject.test.tsx the folder picker comes first
- **W1458** (amended) When «Open project» is pressed, the sidebar shall open a dialog with the path field and the folder picker of Settings (W440–W446), laid out as W1867 says, and once the repo is added shall close it, list its group unfolded and put the focus on its heading; a refusal shall show in the dialog with its fix; Escape shall close it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts a folder opens as a project from the sidebar
- **W1868** While no work is chosen, the centre shall say «Aquí saldrá la conversación con tu agente.» under no title; while the chosen work's stage is `no-libretto`, the Libretto tab shall say «Libretto aún no ha empezado en este trabajo: aquí saldrán sus pasos.». Ceiling: one test holds both.
  Proof: src/renderer/openproject.test.tsx nothing chosen and nothing begun say what will be there
- **W1869** The row of buttons at the end of a dialog shall stay in view while what is above it scrolls: `.dlg .btns` shall be `position: sticky` at the dialog's lower edge, over its padding, on its own background, and a field reached with Tab shall stop over them (`scroll-padding-bottom`). Ceiling: jsdom has no layout; the test reads the rule, and «Empezar» on screen is seen in the drive.
  Proof: src/renderer/newwork.test.ts the buttons of a dialog stay in view

## Approach

### Summary

Words and doors: no new screen. `Setup` gets what opens a project and how many there are; `AddRepo` gets a `first` flag that puts its picker on top; the task's dialog hands its seed to the window, which opens the project and brings the dialog back.

### Technical context

`src/renderer/App.tsx`, `components/{Setup,OpenProject,Workspace}.tsx`, `settings/AddRepo.tsx`, `inbox/{OwnTaskDialog,StartDialog}.tsx`, `flow/FlowPanel.tsx`, `tour/Tour.tsx`, `src/preload/i18n-es.ts` and their tests.

### The approach

`openingProject` gains `opened`, used only when a folder was added: a clone keeps `then`, which never takes the screen. `Setup` reads its live state again when the number of projects changes.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Both dialogs open, one over the other | two traps for the focus and two Escapes |
| The task coming back after a clone | it would take the screen minutes later (W1549) |

### Risks

| Risk | What catches it |
|---|---|
| The text of the task lost on the way | «own task needs a repo» checks it is there after opening |

### Validation and rollback

The tests above, red first, and a drive of an empty Atril. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the first steps go by project and tick themselves · Closes: W97, W1458, W1867
  Evidence: the tests named by each criterion red, then green · Mutation: App.tsx 100.0% (11/11), Setup.tsx 100.0% (9/9), Workspace.tsx 100.0% (4/4), FlowPanel.tsx 100.0% (1/1), OwnTaskDialog.tsx 100.0% (16/16), StartDialog.tsx 100.0% (7/7), AddRepo.tsx 100.0% (18/18), Tour.tsx 100.0% (16/16); survivors justified in the allowlist
- [x] a task without projects opens one and comes back, with its buttons in view · Closes: I25, W1869
  Evidence: the tests named by each criterion red, then green · Mutation: App.tsx 100.0% (11/11), Setup.tsx 100.0% (9/9), Workspace.tsx 100.0% (4/4), FlowPanel.tsx 100.0% (1/1), OwnTaskDialog.tsx 100.0% (16/16), StartDialog.tsx 100.0% (7/7), AddRepo.tsx 100.0% (18/18), Tour.tsx 100.0% (16/16); survivors justified in the allowlist
- [x] the texts say what is there · Closes: W823, W1868
  Evidence: the tests named by each criterion red, then green · Mutation: App.tsx 100.0% (11/11), Setup.tsx 100.0% (9/9), Workspace.tsx 100.0% (4/4), FlowPanel.tsx 100.0% (1/1), OwnTaskDialog.tsx 100.0% (16/16), StartDialog.tsx 100.0% (7/7), AddRepo.tsx 100.0% (18/18), Tour.tsx 100.0% (16/16); survivors justified in the allowlist
