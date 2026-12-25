# add-automations

Tracker: none
Targets: automations
Also: `spec-avisos.md`, `spec-settings.md`
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> molaria hacer […] lo de
>
> Automatizaciones · Nueva automatización · Automatizaciones / Ejecuciones · Filtros · Buscar… · Empezar desde una plantilla:
> - Salud del Repositorio — Auditoría de repositorios entre semana: verifique las dependencias, las pruebas fallidas y los cambios abiertos riesgosos todos los días de la semana.
> - Preparación de lanzamiento — Prepare un resumen semanal del riesgo de liberación del estado actual del proyecto.
> - Revisión recurrente — Revisión diaria de cambios: escanee trabajos recientes y mencione los riesgos de corrección, UX y cobertura de pruebas.
> - Mantenimiento — Verificación de cola por hora: busque trabajos atascados, archivos generados obsoletos y validación local fallida.

On 2026-12-24, after agreeing to every proposal: «automatizaciones tb».

On 2026-12-25: «muchas opciones de auotmatizaciones que pruebas probar».

## The reading

A screen in the rail, «Automatizaciones», with two tabs: the automations and what each run found. Two checks that spend
nothing, run by Atril itself, and requests in the person's words that an agent does in a work of its own.

## Decision log

### Session 2026-12-24

- Q: a screen, or a section inside Avisos as agreed on 18 December? → A: a screen, as in the sketch he saw later (assumed)
- Q: what does a run that uses the plan leave? → A: a normal work, in its own worktree, that reads and reports; it is in the sidebar and in the run's row (assumed)
- Q: when does one that uses the plan not start? → A: when the week is already spent beyond the share the person sets, 50 % at first; when that cannot be read; or while the work of its last run is still open (assumed)
- Q: «dejar la tarea preparada»? → A: a run that found something has «Crear tarea», which opens the new-task dialog with it written; nothing is created alone (assumed)
- Q: what does «Salud del repo» look at? → A: my open MRs there with red CI, conflicts or three days without moving, and dependencies with a known serious hole. Not the test suite: running it in the person's folder could break what they have in hand (assumed)
- Q: when does the run of a request end, and what did it find? → A: when its work is open; it has no findings of its own: what the agent asks or ends with comes as for any work (assumed; from the cold reader)
- Q: which code does a second run read? → A: today's: each run has a new branch, `auto/<name>-<date>-<time>`, from the project's default branch (assumed; same)
- Q: does muting a notice stop the automations that wait for it? → A: no: muting is about being told (assumed; same)
- Q: does pressing «Ejecutar ahora» skip the switch, the limit and the open work? → A: only the switch; the press is the consent, the limit and the open work still hold and say so (assumed; same)
- Q: the same findings every hour? → A: one notice; another only when what it finds changes (assumed; same)
- Q: which states has `stuck` in mind? → A: an agent that asks (`needs-you`) and one whose process ended (`stopped`); one that finished its turn or was paused is where the person left it (assumed; same)
- Q: which approach (the fork)? → A: a tick in main while Atril is open. Lost: launchd, which would spend with nobody looking; cloud schedules, which are not this Mac's (assumed)

### Session 2026-12-25

- Q: «muchas opciones»: which? → A: fourteen templates in five groups, all but two requests that only read; and trying one when saving it (assumed)

## Outcomes

I open «Automatizaciones», pick a template, say in which project and when, and save. The free ones are on from the start and wait for their time. The ones
that use my plan stay off until I press their switch. When one finds something I get a notice; pressing it opens the run,
and from there the task. I see every run: when, what it found, how long it took.

## Scope boundaries

In: the two checks, the requests, the times and the two events, the runs with their filters, the notice.
Out: running with Atril closed; saved requests without a time (`saved-asks`); several tasks in line (`night-queue`);
OpenBot's own routines (`openbot-bots`); the tests of the main branch; what a run cost in % of the week, which the plan
does not say per work (its tokens are in the work, as for any other).

## Constraints

- Nothing that uses Claude runs without a switch the person turned on (the no-automatic-calls rule).
- Atril never merges, pushes or publishes in a run, and the request tells the agent the same.
- The checks run fixed commands with an argument array; what the window sends is validated in main.

## Prior decisions

- **A missed run happens once** (2026-12-24, assumed): on opening Atril after three days, each automation runs at most once.
- **One run at a time per automation** (2026-12-24, assumed): and at most one open work per automation, so they never pile up.
- **The limit is the whole week's use, not only the automations'** (2026-12-24, assumed): it is the number the plan gives, and it protects the person's own work.

## Task breakdown

- a free check runs at its time and says what it found
- a request runs with the plan, behind its switch and its limit
- after an event
- the screen, its filters and the way to a task

## Verification criteria

- **AU1** When an automation is saved, main shall keep it in `automations.json` with an id, a name of 1 to 80 characters, its kind (`repo`, `stuck` or `ask`), its project (required but for `stuck`, which looks at all and has none), when it runs, and, for `ask`, a text of 1 to 2000; a new `ask` off and the others on; and refuse anything else, saying which field. When it runs is one thing: every hour, Monday to Friday at an hour, one weekday at an hour, or, but for `stuck`, an event: an MR merged or an MR's CI turning red. A file it cannot parse shall be set aside with another name, which the screen says, and never written over. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts an automation is kept only when it is whole
- **AU2** While Atril is open, main shall run each automation that is on once its time has passed since its last run or, with none, since it was saved or turned on, in local time, and once only however many were missed; one already running shall not start again. Ceiling: one test holds a case per kind of time.
  Proof: src/main/automations.test.ts each one runs at its time and once
- **AU3** When a listing shows that one of the person's MRs was merged or that its CI turned red, main shall run the automations that are on for that event in the projects with a remote of the MR's repo, one event after another and telling a request which MR it is, whether or not that notice is muted.
  Proof: src/main/automations.test.ts an event runs those of its project
  Proof: src/main/avisos.test.ts a muted notice is still an event
- **AU4** When `repo` runs, main shall find, among the person's own open MRs of that project, each with red CI, with conflicts, or not touched for 3 days; and, with `pnpm-lock.yaml`, `package-lock.json` or `composer.lock` in its folder, how many dependencies its package manager's audit says are of high or critical severity; one line each. A part it could not read shall be said as such, never as fine: the MRs of a forge that is not connected, or of which the listing was cut, among them. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-checks.test.ts what a repo has to look at
- **AU5** When `stuck` runs, main shall find each work whose agent has been asking (`needs-you`) for 4 hours, or is ended (`stopped`) and gave its last sign 4 hours ago, each not merged whose newest commit is a day old and on no remote, and each folder of Atril's worktrees that belongs to no work; one line each, which says since when and not for how long, so that it reads the same while nothing changes.
  Proof: src/main/automations-checks.test.ts what has been left halfway
- **AU6** When `ask` is to run, main shall open a work in a worktree of its own, on a new branch `auto/<name>-<date>-<time>`, no two the same, from the project's default branch (without `origin`, from the commit checked out), whose first message is the text and that it only reads and reports; unless the week's use is at the limit or beyond, or unknown, or a work this automation opened is still open: then it shall keep a run that says so and start nothing. At its time, with no reading of the week yet, it shall wait for one instead. Numbers kept from an earlier reading count as read. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a request spends only within the limit
- **AU7** When a run ends (a check when it answers, a request when its work is open), main shall keep when it began, how long it took, what it found or why it did not run, and its work's id, the newest 200 and, however old, the last of each automation that was not skipped. A check that found something, or a run that failed, shall leave a notice, unless its last run said the same; one that did not start shall not. A check that could not look at a part and found nothing is failed. A run cut by closing Atril shall be kept as failed and told once.
  Proof: src/main/automations.test.ts every run is kept and only news is told
- **AU8** The screen «Automatizaciones» shall list each with its switch, its name, «Gratis» or «Usa tu plan», its time, its project and its last run, with the reason of one that did not start or could not finish; run one now, on or off, within AU6; delete it after asking; and offer the templates (AU17), which open the same form filled in. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx an automation is made from a template and turned on
- **AU9** The tab «Ejecuciones» shall list the runs, newest first, filtered by project and by those with something to look at; one of a check with findings shall offer «Crear tarea», which opens the new-task dialog with its project and what it found; one with a work, «Abrir». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx a run leads to its task
- **AU10** Where an automation uses the plan, the screen shall say the limit of the week, changeable between 25, 50, 75 and 90 %, and how much is spent now, or that it cannot be read and they wait.
  Proof: src/renderer/automations/automations.test.tsx the limit of the week is in sight
- **AU17** The screen shall offer its templates by what they are for, the free ones first: at least twelve in all, each with its name, a line on what it does and what it costs; and the form shall have «Guardar y probar ahora», which keeps the automation and runs it once there and then as «Ejecutar ahora» would (AU6), and runs nothing when it is refused. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts one can be tried as it is kept
  Proof: src/renderer/automations/automations.test.tsx every template can be kept and tried

## Approach

### Summary

`src/main/automations.ts` holds the store, the clock and the runs; `automations-checks.ts` the two checks. The clock is one
`setInterval` that asks a pure function, `due(when, since, now)`. A request goes through `openWorktree`, like any work.
`src/renderer/automations/` has the screen.

### Technical context

Reused: `spawn` only through `run`; `addressOf` and the origin of a repo (`open-project.ts`); the latest MR listing; the
week from `usage.last()`; `avisos`. New: a screen in the rail, a notice type, a capability spec. About fifteen files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| launchd | it spends with nobody looking, and must be uninstalled |
| cron expressions | nobody reads them; three times and two events cover the templates |
| `claude -p` for requests | no conversation to go on with, and another way of starting an agent |
| Running the test suite | in the person's folder it can break what they have in hand; a clean worktree has no dependencies |

### Risks

| Risk | What catches it |
|---|---|
| It spends without the person knowing | off at first, the limit, one open work each; AU6 |
| Two runs at once | the running ones are in memory by id; AU2 |
| A damaged `automations.json` | set aside with another name and started empty, saying so in the screen |
| An audit that hangs | a minute at most, then «could not read» |

### Validation and rollback

`pnpm check`, mutation, the real app with a fake clock and a fake `claude`. One revert; the file is left unused.

### Complexity deliberately kept

The checks say what they could not read: a check that fails in silence reads as «all fine», the one lie this feature cannot afford.

## Checklist

- [x] the free checks at their time, their runs and their notice, with the screen to make them · Closes: AU1, AU2, AU4, AU5, AU8, AU17, V26, S37
  Evidence: the free checks, their runs and their notice driven in the real app at 1240x800, 900x700 and 900x520, both themes; pnpm check green · Mutation: automations-checks.ts 100.0% (199/199), automations-start.ts 100.0% (114/114), automations.ts 100.0% (552/552), avisos.ts 92.6% (25/27), cleanup.ts 100.0% (10/10), openmr.ts 100.0% (23/23), notify.ts 100.0% (22/22), trust.ts 100.0% (7/7), tune.ts 100.0% (6/6), workspaces.ts 100.0% (30/30), App.tsx 95.2% (40/42), AutomationDialog.tsx 99.5% (193/194), Automations.tsx 99.2% (360/363), when.ts 100.0% (109/109), Avisos.tsx 100.0% (30/30), Rail.tsx 100.0% (4/4), items.ts 100.0% (4/4), Notifications.tsx 100.0% (0/0), notifyTypes.ts 100.0% (22/22) · the wiring of `src/main/index.ts` and `src/preload/index.ts` has no test and stays at 0 %
- [x] requests with the plan, behind the switch and the limit · waits on box 1 · Closes: AU6, AU7, AU9, AU10
  Evidence: the work it opens and the limit driven in the real app with a fake `claude`; pnpm check green · Mutation: in box 1, the same files
- [x] after an event · waits on box 1 · Closes: AU3
  Evidence: an event told by hand in the tests, no real forge; pnpm check green · Mutation: in box 1, the same files

## Review findings

Cold work-reviewer, 2026-12-24: 9 findings, all fixed, each red first; one lesson each. Its open question (the order in which a forge lists) is settled too: a run compares its lines in any order.

### The catalogue (AU17), read cold on 25 Dec

- should-fix · always · sticks: «Daily review» asked for what was merged since yesterday, so on Mondays Friday's was never read. Fixed: since the last working day.
- should-fix · always · sticks: «Security review» asked on Monday for this week. Fixed: the last seven days.
- should-fix · sometimes · sticks: an event did not say which MR, and two at once ran only one. Fixed: one after another, and the request carries the MR's address.
- should-fix · sometimes · sticks: «When CI fails» promised the first red pipeline too. Fixed in its words: when CI turns red.
- nit: the health of a repo said dependencies and looks at npm's and Composer's. Fixed in its words.
- nit: editing one that is on said that it starts turned off. Fixed.
- nit: «Guardar y probar ahora» on one that was running kept the change and showed an error. Fixed: nothing is kept.
- Question: reading a CI failure needs the person's own `gh` or `glab`. The request now asks to say what is missing.

### After the reviews

The mutation run left some 380 survivors; most pointed at spare code (optional props every caller gave, guards a catch already covered, two ways to say one thing), which went away. No behaviour of a criterion changed.
