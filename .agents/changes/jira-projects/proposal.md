# jira-projects

Tracker: none
Targets: work-inbox
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> las tareas del jira como sabremos a que proyecto va cada una

> como sera lo de que el jira sepa a que proyecto pa vinculado?

> lo que veo la secciond e tareas un poco corta la de atril de antes molaba mas era mas completa

## Reading

Today «Start» remembers the repo by Jira project and first component (`memoryKey`, `src/main/jira/start.ts`), but only
once a task has been started, and the Tasks screen does not show it.

- Every row of Tasks shows its project, or «¿De qué proyecto es?» when it is not known; «Start» waits for it.
- Choosing it once places every task of the same Jira project and component, and says how many it placed.
- Changing one already placed moves only that task.
- Tasks filters by project and by «Sin proyecto».
- Nothing is guessed from the text and Claude is not called (assumed).

## Decision log

### Session 2026-12-24

- Q: what does «Empezar» do on a task with no project? → A: it is disabled and says why, as in the sketch; the question is beside it in the same row. The palette and «Qué me toca» keep opening the dialog, which asks for the repo (assumed)
- Q: and when the project is not in Atril yet, or there is none? → A: the list ends with «Abrir otro proyecto…», the same dialog as in the sidebar, and the task goes to the one opened (assumed)
- Q: starting a task with another repo in the dialog? → A: it follows the same rule as the row: the first one places its group, a later change only that task. Until now the last start moved the whole group (assumed)
- Q: which approach (the fork)? → A: the choices in `repos.json`, beside the ones that are there, and main puts the project on each task. Lost: a table in Settings (Jira project → repo), one more screen for what the row already asks; guessing from the branches or the text, which would place wrongly in silence (assumed)

- Q: (cold review) seven points → A: settled in the criteria: «had» means the two choices kept, not the work's repo; I4, I20 and I21 amended; the state is the agent's; a repo that is gone cannot be picked; Start proved twice; the origin's format; no «Sin proyecto 0». Not taken: one box for main and window, which no smaller cut makes better (assumed)

## Outcomes

Each open task of Tareas says which project it goes to, on the row. I choose it once for each Jira project and component;
the rest of those tasks take it, and a line says how many. If one goes elsewhere, I change only that one. The filters above
show the tasks of one project, or those without.

## Scope boundaries

In: the project on the row, its choice, the filters, the row in two lines with the state of its work.
Out: guessing; undoing a choice back to «no project» (another can be chosen); a choice per epic or label; asking Jira for
more fields (priority, due date); changing the group's project in one go once it is placed.

## Constraints

- `repos.json` is written whole and atomically, and keeps what it already holds; older files stay readable.
- No new call to Jira on choosing: the answer uses the list already read.
- Colours only as tokens; every text through `t()`.

## Prior decisions

- **A task's own project beats its group's** (2026-12-24): `jiraRepos` in `repos.json` holds both, `PF|checkout` for the group and `PF-12` for one task. A Jira key has no `|`, so they never collide.
- **What is placed is moved one by one** (2026-12-24, assumed): the first choice places the group; every later one, from the row or from the start dialog, only its task. A wrong first choice is mended task by task; ceiling: with many, a «move them all» button.

## Task breakdown

- main: where each task goes, and choosing it
- the screen: row, choice, filters

## Verification criteria

- **I41** Each task main gives the window shall carry in `repoId` its work's repo, or, without a work, the first of these that is a registered repo: the one chosen for that task, the one chosen for its Jira project and first component; and none when there is none.
  Proof: src/main/jira/place.test.ts each task carries the project it goes to
- **I42** When the window sends a task's project, or Start opens the work of a task in a repo, main shall write it for the task's Jira project and first component if neither choice of I41 gave the task a registered repo, for that task alone if they gave another, and nothing if they gave the same; and shall refuse, writing nothing, a key that is not Jira's or a repo that is not registered. The window gets the last list read, with its projects as they are now. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/place.test.ts the first choice places the group and a later one only its task
- **I4** (amended) When the person starts a task whose project and component have no repo chosen (I42), Atril shall keep the one of that start for the next tasks of that project and component; when they have another, for that task alone.
  Proof: src/main/jira/start.test.ts remembers the repo per project and component
- **I20** (amended) When the person clicks Empezar on a task that has a project (I41) and whose proposed branch is free, Atril shall start it without the dialog and without a `--model` flag.
  Proof: src/renderer/nextup.test.ts one click starts a remembered task
- **I21** (amended) When the person ⌥-clicks Empezar, or starts from the palette or «Qué me toca» a task with no project, or the proposed branch is taken, Atril shall open the Start dialog.
  Proof: src/renderer/nextup.test.ts option click or unknown project opens the dialog
- **I43** Each row of Tareas without a work shall have a select «Proyecto de {KEY}» with the registered repos, those whose folder is gone or is not git disabled and said so as W1192 does, and «Abrir otro proyecto…», on «¿De qué proyecto es?» while the task has none, and then «Empezar» shall be disabled with the title «Elige antes el proyecto»; a row with a work shall say its repo instead, and the state of its agent in the sidebar's words, «Fusionada» once merged and none if Atril does not list the work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx each row says its project or asks for it
- **I44** When a project is chosen in a row, the screen shall say in a `status` line «Las tareas de {origen} irán a {repo}.» for a task that had none, followed by «También he colocado {n} más.» when others took it («1 más» in the singular), and «Solo {KEY} pasa a {repo}.» for one that had; if it is refused or main does not answer, shall say so in an `alert` and leave the task as it was. {origen} is the Jira project, followed by « · » and the first component when there is one. «Abrir otro proyecto…» shall open the dialog that opens a project and choose the one opened. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx choosing a project says what it placed
- **I45** Where the open tasks go to two or more projects, or some have none and some do, Tareas shall show the filters «Todas», one per project with tasks and «Sin proyecto {n}» while n is not 0, one pressed; a filter shall leave only its tasks, with the sections left empty gone and each count its own, and when no task is left in it the screen shall go back to «Todas». Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/projects.test.tsx the filters show the tasks of one project

## Approach

### Summary

`src/main/jira/place.ts` owns the memory: `projectsOf(result)` puts `repoId` on the issues and `place(issue, repoId)` writes.
The inbox handler passes its answer through the first; `atril:jira:place` calls the second and answers with the last list,
placed again. The window keeps no copy of the rule: it compares the list before and after to say how many were placed.

### Technical context

TypeScript, vitest. Main: `jira/place.ts` (new), `jira/start.ts` (uses it in place of `memoryKey`), `jira/inbox.ts` (the work's repo),
`index.ts` (two lines; its ratchet holds), preload. Window: `inbox/Inbox.tsx`, `inbox/TaskRow.tsx` (new), `App.tsx`, `styles.css`.
About ten files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A table in Settings | one more screen; the row already has the question |
| The window works out where each task goes | two copies of the rule: start and row would disagree |
| Reading Jira again after choosing | seconds of waiting for what is already known |

### Risks

| Risk | What catches it |
|---|---|
| A removed repo leaves tasks placed nowhere | I41 only gives registered repos; its test removes one |
| The list changes while the dialog that opens a project is up | the choice goes by key, and main answers with the list of then |

### Validation and rollback

`pnpm check`, mutation on the files touched, and the real app at 1240 and 900 px in both themes. One revert; the extra keys in
`repos.json` are ignored by the version before.

### Complexity deliberately kept

None.

## Review findings

- should-fix · sometimes · sticks: a filter left without tasks came back by itself with the next task of its kind and hid the rest. Fixed: it is over, with its test.
- nit · rare · sticks: a work's repo shows even when it is not registered, and I41 said otherwise. Fixed in the criterion: it is where the work is.

## Checklist

- [x] main knows where each task goes and keeps what is chosen · Closes: I41, I42, I20, I21, W1315
  Evidence: the proofs of the five criteria pass, each seen red · Mutation: place.ts 100% (56/56), start.ts 100% (1/1), floor 80; jira/inbox.ts 50% (1/2), one equivalent; repos.ts 0% (0/1), a mutant Stryker cannot switch, broken by hand and 3 tests fail; index.ts and preload wiring 0%, driven in the app
- [x] Tareas shows it, asks for it and filters by it · waits on box 1 · Closes: I43, I44, I45, I4
  Evidence: the proofs of the four criteria pass, each seen red; driven in the real app at 1240 and 900 px, both themes, with invented tasks · Mutation: Inbox.tsx 99.4% (154/155), TaskRow.tsx 97.6% (83/85), App.tsx 95.5% (21/22), repoOption.ts 100% (12/12), floor 80, survivors equivalent and in the allowlist
