# nextup-one-line

Tracker: none (findings #34 and #35 of the 11 Nov tour, `bocetos/hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, finding #34 (diseño, media, Trabajo):

> Con Jira conectado la franja «Qué me toca» mete cada tarea por empezar como píldora ancha (APP-4800 … APP-4804 + «+5») y pasa a dos líneas: empuja todo 60 px abajo y el único agente que te necesita (SHOP-2630) queda diluido entre 5 tareas que pueden esperar. Esperado: una línea; agentes primero y las tareas resumidas («10 tareas por empezar ›»).

Verbatim, finding #35 (diseño, media, Tareas):

> - Las tareas «En curso» siguen ofreciendo «Empezar ▸», también las que ya tienen trabajo abierto; esperado «Ir al trabajo» cuando lo hay.
> - La píldora «Por empezar» / «En curso» de cada fila repite el título de la sección.
> - «Elige tu tablero en Ajustes para ver sus columnas Ajustes»: «Ajustes» dos veces y sin punto.
> - En el diálogo «Empezar APP-4800», «Lanza» enseña el comando interno entero: `claude --settings /var/folders/…/hooks.json --plugin-dir /…/resources/libretto "/libretto:libretto-flow APP-4800"`. Ruido y rutas temporales; en «Nuevo trabajo» solo sale `/libretto:libretto-flow «tu texto»`.

Brief: always one line, agents that need you first, tasks summarised as one «N tareas por empezar ›» chip that opens Tareas; in Tareas every row with a work offers «Ir al trabajo»; criterion ids from W760.

## Reading

A **design fix** of built things: the strip (N1, N2), the Tareas rows (I9, I11, I15) and the Start dialog's «Lanza» line (I6, W175). Observed in a dev Atril with a fake Jira of 10 tasks: the strip wrapped to two lines with one chip per task; Tareas rows with a work still offered «Empezar ▸»; each row repeated its section in a pill; the board notice ran into its own link; «Lanza» showed the full argv with temporary paths. Today's code: `NextUpStrip.tsx` renders one chip per item up to 6, `.nextup` has `flex-wrap: wrap`; `Inbox.tsx` already shows «Abrir trabajo ▸» when `workspaceId` is set, but main links a task to a work only through the record's `jiraKey` (`linkWorkspaces`), so a work opened from «Nuevo trabajo» on branch `APP-4800` stays unlinked; `proposeStart` returns `display(agentArgv(…))`.

## Decision log

### Session 2026-12-09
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

### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) W766 contradicts W137's «and the command «Empezar» shows»? → A: yes; W137 is amended to drop that clause, its proof stays the run command's (assumed).
- Q: (spec-reviewer) the strip's count and the sidebar's «{todo} por empezar» (I12, I17) can differ? → A: yes, on purpose: the sidebar counts Jira's first column; the strip counts what is still to start, without the tasks that already have a work (assumed). W760 says so.
- Q: (spec-reviewer) N1 restated N1's «no open workspace» in other words? → A: N1 is amended to use I9's link and N1 is dropped; its test cites N1 (assumed).
- Q: (spec-reviewer) an `agent` item the window cannot match to a workspace? → A: not drawn and not counted in «+{n}»; when nothing is drawable the strip does not render, as today (assumed).
- Q: (build) `a11y.test.ts` required two tags per Tareas row (type and status)? → A: W765 removes the status tag where the section says it, so that check now requires the type tag and keeps «every tag has text» (assumed). Not a criterion's proof.
- Q: (spec-reviewer) which record wins when two branches match? → A: the first in `workspaces.json`'s order, as `listWorkspaces` returns it (assumed).

## Outcomes

- «Qué me toca» is always one line: the agents that need you (oldest first, up to 3, then «+n»), then one chip «1 tarea por empezar ›» / «{n} tareas por empezar ›» that opens Tareas, then «⌘↩ siguiente».
- In Tareas, every task with a work, whether opened through Empezar or on a branch named after its key, offers «Ir al trabajo ▸» and opens it; only tasks with no work offer «Empezar ▸»; such a task is not counted in the strip either.
- A row shows its Jira status only where the section does not already say it.
- The tour's «Qué me toca» step says the tasks are counted and open Tareas (the exact text is in the Decision log).
- With no board picked, Tareas reads «Elige tu tablero para ver sus columnas.» and a button «Abrir Ajustes».
- The «Empezar <KEY>» dialog's «Lanza» shows only `/libretto:libretto-flow <KEY>` (or `…-attacca` in Automático).

## Scope boundaries

**In:** `src/renderer/components/NextUpStrip.tsx`, `src/renderer/App.tsx` (the chip's handler), `src/renderer/styles.css` (`.nextup`, `.nx`), `src/renderer/inbox/Inbox.tsx` (row button, status pill), `src/main/jira/inbox.ts` (the link), `src/main/nextup.ts`, `src/main/jira/board.ts` (notice text), `src/main/jira/start.ts` (`command`), `src/preload/api.ts` (comment of `command`), `src/preload/i18n-es.ts`, `src/renderer/tour/Tour.tsx` (step text); `src/renderer/tour/Tour.tsx`; tests `src/renderer/nextup.test.ts`, `src/main/nextup.test.ts`, `src/main/jira/inbox.test.ts`, `src/renderer/inbox/inbox.test.ts`, `src/main/jira/start.test.ts`, `src/main/agent.test.ts` (its «shown command» line), `src/renderer/a11y.test.ts` (the Tareas tags count), `src/main/jira/board.test.ts` if it holds the notice text; `CLAUDE.md` «Last landed».

**Out:** what N1 lists and its order; ⌘↩; the sidebar's Jira summary (I12, I17); MRs in the strip; the Start dialog's other rows; «Nuevo trabajo»'s «Lanza» line; a new link field in records.

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- jsdom has no layout: «one line» is proved by the rules in `styles.css` and seen in the real window.
- The link by branch is a guess about how a person names a branch; it never links across keys whose prefix is a different number (`PF-1` never links `PF-10`).
- W333: a merged work is never an `agent` item; it can still link its task (I9), which then reads «Ir al trabajo ▸».

## Prior decisions

- 2026-12-09: agents first, at most 3 chips, the tasks as one counted chip that opens Tareas (assumed).
- 2026-12-09: I9 links by `jiraKey`, else by the branch's last segment (key, key + one letter, key + `-…`), case ignored; N1 uses the same link (assumed).
- 2026-12-09: the status pill is hidden in «Por empezar», «En curso» and wherever it equals its section's title (assumed).
- 2026-12-09: «Lanza» shows `flowPrompt(key, auto)` alone, built in main (assumed).

## Task breakdown

- Tests first, red: strip content, chip to Tareas, one-line CSS, N1's link, I9's link, row button, status pill, notice text, shown command.
- Main: `linkedWork` in `jira/inbox.ts` used by `linkWorkspaces` and `nextUp`; board notice; `proposeStart`'s `command`.
- Window: strip, App handler, CSS, Inbox row, tour text, Spanish.
- Real-app photo of Trabajo with tasks and Tareas.

## Verification criteria

- **W760** «Qué me toca» shall show, in this order: one chip «{branch} te necesita» per `agent` item of N1 whose workspace the window knows, in N1's order, at most 3, then «+{n}» with n the rest of those known agents; then, when N1 holds `task` items, exactly one chip «1 tarea por empezar ›» or «{n} tareas por empezar ›», n being the number of `task` items (this count leaves out tasks with a work, so it may differ from the sidebar's I12/I17 count); then «⌘↩ siguiente». It shall show no chip naming a task. An `agent` item with no known workspace is neither drawn nor counted; when nothing is drawable the strip shall not render. Ceiling: one test holds a case per clause.
  Proof: src/renderer/nextup.test.ts the strip shows agents first and one chip for the tasks
- **W761** When the person clicks the tasks chip, Atril shall show Tareas and open no dialog.
  Proof: src/renderer/nextup.test.ts the tasks chip opens tareas
- **W762** «Qué me toca» shall never wrap: `.nextup` shall have `flex-wrap: nowrap`; an agent chip shall be cut with «…» (`text-overflow: ellipsis`, `min-width: 0`, a `max-width`) and carry its full text as `title`; the title, the tasks chip, «+{n}» and the hint shall not shrink (`flex-shrink: 0`). Ceiling: jsdom has no layout; the test reads these rules from `styles.css` and the chip's `title`, and the real window's single line is seen in the drive.
  Proof: src/renderer/nextup.test.ts the strip never wraps
- **N1** (amended) The «Qué me toca» list shall order agents in `needs-you` by how long they have been
  waiting (oldest first), then the tasks from the first board column — or
  from «Por empezar» when there is no board or it cannot be read (I18) — in Jira's order, leaving out every task
  that I9 links to a workspace record (by key or by branch, the link Tareas shows).
  Proof: src/main/nextup.test.ts orders waiting agents before tasks
  Proof: src/main/nextup.test.ts a task with a work by branch is not next
- **W137** (amended) When a workspace opens from «Nuevo trabajo» or «Empezar» with an effort of `low`, `medium`, `high` or `xhigh`, the agent command shall carry `--effort <level>` before the prompt and the record shall keep `effort`; with `default` or no effort the command has no `--effort` and the record has no `effort` field; any other value is refused in main with ««{effort}» no es un esfuerzo disponible» before anything runs. (What «Empezar» shows is W766's.)
  Proof: src/main/agent.test.ts effort reaches the command only from the list
  Proof: src/main/jira/start.test.ts an unknown effort is refused before anything runs
- **W175** (amended) When a workspace's agent starts or is reopened, it shall get `lessons: true` exactly when, in the workspace's folder, `.agents` is a real directory and `.agents/lessons.md` a regular file (`lstat`, no links); the QA agent never gets it.
  Proof: src/main/workspaces.test.ts a new or reopened work is told about lessons only with a real file

## Approach

### Summary

The strip keeps its data (N1 from main) and changes its drawing: agent chips capped at 3, one counted tasks chip wired to a new `onTasks` prop that App points at `setScreen('tasks')`, and CSS that forbids wrapping. Main gets one `linkedWork(key, records)` in `jira/inbox.ts` that both `linkWorkspaces` (I9) and `nextUp` (N1) use. The Tareas row switches its button on `workspaceId` as today, with the new label, and receives its section's id and title to decide the pill. The board notice is a text change. `proposeStart` returns `command: flowPrompt(key, auto)`.

### Technical context

Electron + TypeScript + React 19, vitest with jsdom for the window (`mockApi`, `issue`, `workspace` helpers), plain node for main. `nextUp` receives `listWorkspacesOrNone` records (they hold `id`, `branch`, `jiraKey`). `StartDialog` prints `proposal.command` verbatim.

### The approach

- **Link.** `linkedWork(key, records)` returns the first record with `jiraKey === key`, else the first whose branch's last `/` segment, upper-cased, is `KEY`, `KEY` + one letter A–Z, or starts with `KEY-`. `linkWorkspaces` and `nextUp` call it; `nextUp`'s records type gains `id` and `branch`.
- **Strip.** `NextUpStrip` builds agent chips as today, slices 3, «+n» for the rest, then one tasks chip if any `task` item; props gain `onTasks`; the `issues` prop goes (the count no longer depends on it).
- **CSS.** `.nextup { flex-wrap: nowrap; overflow: hidden }`, `.nx { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; min-width: 0; max-width: 28ch }`, `.nextup > b, .nx.count, .nextup .more, .nextup .hint-key { flex-shrink: 0 }`; `.nx.count { max-width: none }` so the count is never cut.
- **Row.** `Task` gets `section: { id, title }`; the pill is hidden when `id` is `todo` or `doing` or the normalised status equals the normalised title (NFD, accents removed, lower case, trimmed). The «Open work ▸» key becomes «Go to the work ▸».
- **Notice.** `board.ts` text «Pick your board to see its columns.»; the window's button reads `t('Open Settings')`.
- **Shown command.** `proposeStart`: `command: flowPrompt(issue.key, opts.auto)`; `display` and `hasLessons` imports go if unused.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep task chips and only stop wrapping | Hides the overflow instead of summarising it; the agent is still one chip among many. |
| A horizontal scroll in the strip | One line, but the agent that needs you can still be off screen. |
| Build the Libretto command in the window | Two definitions of the prompt; main's `flowPrompt` already is the one the start runs. |
| Drop `command` from the proposal | More churn (API, fixtures, IPC) for the same screen. |
| Hide every status pill | Loses which step a task is in under «En revisión y despliegue» and «Fuera del tablero». |
| Link only by `jiraKey` (today) | Rows with a work opened from «Nuevo trabajo» keep offering «Empezar», the finding. |

### Risks

| Risk | What catches it |
|---|---|
| The strip still wraps in the real window | W762's CSS test, then the drive's photo. |
| A branch links the wrong task (`PF-1` vs `PF-10`) | I9's test holds a `PF-10` branch that must not link `PF-1`. |
| A row loses information it needed | W765's test keeps the pill in «En revisión y despliegue». |
| `CLAUDE.md` crosses 7000 bytes at landing | `harness.test.ts`; «Last landed» keeps three entries. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert of the branch: no stored data changes.

### Complexity deliberately kept

- `proposeStart` still takes `model` and `effort`: it refuses a bad one before the dialog can start (W41-style), as today.

## Checklist

- [x] main: `linkedWork` for I9 and N1, the board notice (I15), `proposeStart`'s command (W766, W175, W137), each test red first
- [x] window: the strip (W760–W762) with `onTasks` in App, the Tareas row (W764, W765) and the notice button (I15), tour text, Spanish, each test red first
- [x] the real app: Trabajo with the tasks chip on one line (52 px) and Tareas without status pills and with the fixed notice; photos under the session scratchpad. The agent chips were not seen in the real window (seeded agents read «parado»): jsdom only
