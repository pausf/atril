# Automations

Governs: src/main/automations* src/renderer/automations/**

What Atril looks at, or asks an agent, by itself: at a time or after an event, while it is open. Free checks that Atril does alone, and requests that use the person's plan only behind a switch and a limit.

## Outcomes

### Automations (add-automations, 25 dic 2026)

I open «Automatizaciones», pick a template, say in which project and when, and save. The free ones are on from the start and wait for their time. The ones
that use my plan stay off until I press their switch. When one finds something I get a notice; pressing it opens the run,
and from there the task. I see every run: when, what it found, how long it took.

### Ten themes (themes, 25 dic 2026)

A run seen as finished can be run again at once, without «Ya se está ejecutando».

### A line of tasks that open one after another (night-queue, 27 dic 2026)

I write four tasks during the day and leave them in line. At night I press «Empezar la fila». In the morning each has its
work in the sidebar: finished, or with its question. If the week ran short, the line stopped before the third and says why.

### When Claude itself stops (api-stop, 28 dic 2026)

A night with the session expired costs one task, not all of them.

### The sidebar of Automations is your automations (automations-list, 30 dic 2026)

- On «Automations», the left side holds my automations, and I see which one found something without opening any.
- I press one and read what it found last and before, and make a task of it from there.
- My bots are where they always are.

### Clean the disk every so often (clean-disk, 30 dic 2026)

- I turn on «Clean the disk» once and stop thinking about it.
- I see what can go, with its size, and one press frees it.
- Nothing of mine is lost: neither projects, nor documents, nor the backup.

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- A disk that is full or refuses a write takes no automation away, and does not stop the one that would free it.
- A change of hour runs nothing twice.

### Automations as scripts (auto-scripts, 31 dic 2026)

- I write what I want watched in my words; Claude writes the script once; I read it, try it and approve it.
- From then on it runs at its time without spending my plan, and tells me only when there is news.
- If I want, Claude starts from what the script found, and not from nothing.

### The week (auto-week, 31 dic 2026)

- Opening Automations with the dock one sees the week: what has run and how it went, and what is to come.
- Pressing one shows it below with all it has today: run now, edit, turn off, its runs.

## Scope boundaries

### Automations (add-automations, 25 dic 2026)

In: the two checks, the requests, the times and the two events, the runs with their filters, the notice.
Out: running with Atril closed; saved requests without a time (`saved-asks`); several tasks in line (`night-queue`);
OpenBot's own routines (`openbot-bots`); the tests of the main branch; what a run cost in % of the week, which the plan
does not say per work (its tokens are in the work, as for any other).

### Ten themes (themes, 25 dic 2026)

Out: the order of the runs and what each one keeps.

### A line of tasks that open one after another (night-queue, 27 dic 2026)

In: adding, ordering up and down, removing; starting and stopping; the reasons it stops; one notice when it ends or stops.
Out: going on by itself when the plan recharges; tasks that depend on one another; Jira tasks added in bulk; starting at an
hour; merging or pushing (what Libretto does in each task is its own, and it never merges); closing the works.

### When Claude itself stops (api-stop, 28 dic 2026)

- Out: starting again by itself.

### The sidebar of Automations is your automations (automations-list, 30 dic 2026)

In: the screen «Automations» on the Mac. Out: new kinds of automation (cleaning the disk was proposed and is not decided), the phone, what main does and keeps, the sidebar of every other screen.

### Clean the disk every so often (clean-disk, 30 dic 2026)

In: this kind of automation, on the Mac and over MCP. Out: Docker, `node_modules`, the Trash, Downloads, logs, any folder the person writes, the phone.

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

In: opening, starting a run, and the times of the week. Out: a damaged file, that goes on being set aside.

### Automations as scripts (auto-scripts, 31 dic 2026)

In: a new kind of automation, writing it with Claude, approving, trying, running, what it hands to Claude or a bot, MCP. Out: running with Atril closed; a sandbox beyond what is said in Constraints; sharing scripts; turning the requests one already has into scripts.

### The week (auto-week, 31 dic 2026)

In: the view of the week with the dock. Out: moving an automation by dragging, other weeks, the phone, the usual design, when things run (AU2, AU28).

## Constraints

### Automations (add-automations, 25 dic 2026)

- Nothing that uses Claude runs without a switch the person turned on (the no-automatic-calls rule).
- Atril never merges, pushes or publishes in a run, and the request tells the agent the same.
- The checks run fixed commands with an argument array; what the window sends is validated in main.

### Ten themes (themes, 25 dic 2026)

None new.

### A line of tasks that open one after another (night-queue, 27 dic 2026)

- Nothing starts without a press in that session of Atril (the no-automatic-calls rule).
- What the window sends is validated in main; a task is opened through `openWorktree`, as any other.

### When Claude itself stops (api-stop, 28 dic 2026)

- It looks only at the works it opened since the person's press.

### The sidebar of Automations is your automations (automations-list, 30 dic 2026)

- Nothing new is read: `automations.get()` already brings the automations and the newest 200 runs.
- Colours only as tokens; a state is never told by colour alone.
- No sideways scroll at 640 px of window.

### Clean the disk every so often (clean-disk, 30 dic 2026)

- What is deleted comes from a closed list in main; the window and MCP only say which of its entries, never a path.
- Tests never touch the real home nor run a real `tmutil`, `simctl` or `pnpm`: home and runner come from outside.
- Nothing with `sudo`.

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- The file of automations keeps its shape.

### Automations as scripts (auto-scripts, 31 dic 2026)

- A script is a model's text that runs with the person's rights. Only the person's approval in Atril's window lets it run, and it is tied to the exact text.
- It gets no token of Atril: those live only in main.
- Claude writes only when it is asked: one call for each press.
- AU1's closed list of kinds gains `script`, new ones off; its text and AU8's, AU17's and AU21's are amended when each box is built, whole, with what AU38, AU44 and AU45 say.

### The week (auto-week, 31 dic 2026)

- What it says will run is what main will run: the same sum of times, not a second one.
- Every automation is somewhere in the view.
- A table that a screen reader reads by day and hour; colour never alone.

## Prior decisions

### Automations (add-automations, 25 dic 2026)

- **A missed run happens once** (2026-12-24, assumed): on opening Atril after three days, each automation runs at most once.
- **One run at a time per automation** (2026-12-24, assumed): and at most one open work per automation, so they never pile up.
- **The limit is the whole week's use, not only the automations'** (2026-12-24, assumed): it is the number the plan gives, and it protects the person's own work.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| launchd | it spends with nobody looking, and must be uninstalled |
| cron expressions | nobody reads them; three times and two events cover the templates |
| `claude -p` for requests | no conversation to go on with, and another way of starting an agent |
| Running the test suite | in the person's folder it can break what they have in hand; a clean worktree has no dependencies |

#### Decision log, answers as given (2026-12-25)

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


- Q: «muchas opciones»: which? → A: fourteen templates in five groups, all but two requests that only read; and trying one when saving it (assumed)

### Ten themes (themes, 25 dic 2026)

- Reading waits for the queue of changes, rather than the queue telling twice: there is one place where the screen reads (assumed, 2026-12-25).

### A line of tasks that open one after another (night-queue, 27 dic 2026)

- **The line is off whenever Atril opens** (2026-12-24, assumed): a press consents to the spending of that session, not to that of another day.
- **It waits for the agent to stop working, not to finish well** (2026-12-24, assumed): one question must not cost the night.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| the window drives it | a reload or a closed window stops the night |
| one agent with every task | one branch and one context for all; Libretto takes one task at a time |
| `automations.json` with a kind more | it has no time and runs once: every rule of the runs would need an exception |

#### Decision log, answers as given (2026-12-27)

- Q: where is it filled? → A: in the same «Nueva tarea» dialog, with a second button, «Dejar en fila»: same text, project, branch, model, effort and mode (assumed)
- Q: what starts it? → A: «Empezar la fila», each time; it is the consent to spend. Closing Atril stops the line, and opening it again does not start it (assumed)
- Q: several at once? → A: one working at a time; the next begins when that one stops working, for whatever reason (assumed)
- Q: a task that asks something at 3 in the morning? → A: it stays waiting in its work, as any other, and the line goes on: each task has its own branch from the default one, so none depends on another (assumed)
- Q: which cap? → A: the one the automations already have (`limit`, share of the week), plus the plan's 5 hours at 90 %. At either, the line stops and says so; it does not start again by itself (assumed; going on after the recharge is a later change)
- Q: does it need the automatic mode? → A: no, it uses the one chosen in the dialog; without it Libretto stops at the contract, and the dialog says so (assumed)
- Q: which approach (the fork)? → A: main holds the line and looks at it every 30 s and after each change. Lost: the window driving it, which a reload would stop; one prompt with all the tasks for one agent, which mixes branches and contexts (assumed)

- Q: a branch that two tasks want? → A: refused when it is left in line; one that already exists in the repo is used as it is, as «Nueva tarea» does (assumed; from the cold reader)
- Q: a task that leaves a server running? → A: after 30 minutes with only its own shell alive it no longer holds the line (assumed; same)
- Q: what becomes of those opened? → A: they stay in the file, the newest 50, and count for «is one working» after a stop or a restart; one that did not open keeps its text and its reason and can go back in line (assumed; same)
- Q: which kind of notice? → A: that of the automations, with their same mute; it opens the tab (assumed; same)

### When Claude itself stops (api-stop, 28 dic 2026)

- An error that is not the session nor the limit may be of one task alone: two in a row are needed (assumed).

### The sidebar of Automations is your automations (automations-list, 30 dic 2026)

- **On «Automations» the sidebar is the person's automations**, 2026-12-30, chosen by the user from three sketches.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| No sidebar, all across | to see what each found one goes in and out |
| An index of groups | one press more to reach any automation |
| The list inside the works' `Sidebar` | the data would have to rise to App, which redraws everything, for one screen |

#### Decision log, answers as given (2026-12-30)
- Q: the sidebar as the list, no sidebar, or an index of groups? → A: «La 1»: the sidebar is your automations
- Q: where do the templates go? → A: behind «New» of the list, on the right (assumed)
- Q: and the tabs «Runs» and «In line»? → A: two rows under the automations, «All the runs» and «In line», with what they show today (assumed)
- Q: which is open on arriving? → A: the first with something to look at in its last run, else the first; with none, the templates (assumed)
- Q: and with the sidebar hidden, or in a narrow window? → A: the same list, over what is chosen (assumed)
- Q: «Open project» and «New task» at the foot? → A: not on this screen (assumed)
- Q: the arrows between the tabs? → A: they go with the tabs: rows are buttons, reached with Tab as the works' are (assumed)
- Q: a list of works that cannot be read, on this screen? → A: told in Work, as on Batuta (assumed)

### Clean the disk every so often (clean-disk, 30 dic 2026)

- **The list of what can be deleted is closed and lives in main**, 2026-12-30: a path never travels.
- **It asks before deleting unless the person said otherwise** (assumed), 2026-12-30.
- **Emulators are off to begin with** 2026-12-30: they do not come back by themselves.
- **Only the snapshots on this disk, and never the newest**, 2026-12-30.
- **A bot is told; it never deletes**, 2026-12-30.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Claude or a bot decides what to delete | what cannot be undone is not left to a guess |
| `brew cleanup` | it also takes away old installed versions |
| A folder the person writes | one slip and it is their work |
| Move to the Trash | it frees nothing until it is emptied |

#### Decision log, answers as given (2026-12-30)
- Q: when? → A: «cada X»: every so many days, chosen by the person; also when fewer than so many GB are free (assumed, told to the user)
- Q: does it ask first? → A: yes unless the person chooses «Delete and tell me» (assumed, told to the user)
- Q: who deletes? → A: Atril, from a closed list; a bot or Claude is only told (told to the user)
- Q: emulators? → A: they are in the list, unticked: they would have to be made again (told to the user)
- Q: Time Machine? → A: only the snapshots macOS keeps on this disk, all but the newest; never the backup on another disk (told to the user)
- Q: old versions that Homebrew keeps installed? → A: not touched, only what it downloaded (assumed)
- Q: anything else that fills a disk (Docker, `node_modules`, Downloads, the Trash)? → A: no: nobody can say they come back by themselves (assumed)

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- **What only reads or frees room goes on without its record; what spends the plan does not**, 2026-12-30 (assumed).

### Automations as scripts (auto-scripts, 31 dic 2026)

- An automation of the person's own is a script first and an agent second: what can be checked without a model costs nothing.
- The approval is of the text and not of the automation: a script edited, by whoever it is, does not run until it is approved again.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A command before the agent, that decides whether it starts | the person has to write it, and what it found is lost to the agent |
| Letting the agent write and turn on its own automations | a model's text would run unread |
| Scripts as files of the repo | they would run changed by a pull |

#### Decision log, answers as given (2026-12-31)
- Q: who writes the script? → A: «que la IA escriba scripts»; the person can edit it (assumed)
- Q: does it run without being seen? → A: no: the person reads it and approves it, and a changed one is approved again (assumed; if wrong, a text of a model would run on their Mac unread)
- Q: how does it tell? → A: with what it prints: a line is a finding, no line is that all is well, an exit other than 0 is that it failed (assumed)
- Q: what happens when it finds something? → A: a notice, and if chosen a Claude that starts from those lines, once per news (assumed)
- Q: what is offered first? → A: «debería priorizar» the script: writing one's own begins by it, and the request to an agent is the second choice

### The week (auto-week, 31 dic 2026)

- An automation runs once however many of its times were missed (AU2).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| a calendar library | a table does it |
| hours to scale, from 0 to 24 | mostly empty; two things at the same hour would cover each other |
| the times worked out in the window | they would drift from main's |

#### Decision log, answers as given (2026-12-31)
- Q: does the list go? → A: no: «Week», «List» and «All the runs», as in the sketch; the week first (assumed)
- Q: in the usual design? → A: no (assumed, by «el de siempre»)
- Q: and what has no hour: every hour, when CI turns red, when the disk is full? → A: in a row over the days; every hour in each cell would bury the rest (assumed)
- Q: other weeks? → A: not yet: the runs that are kept are few (assumed)
- Q: what of a time that passed with Atril closed? → A: nothing is drawn: the past is what ran (assumed)

## Task breakdown

## Verification criteria

### Automations (add-automations, 25 dic 2026)

- **AU1** When an automation is saved, main shall keep it in `automations.json` with an id, a name of 1 to 80 characters, its kind (`repo`, `stuck`, `disk`, `ask` or `script`), its project (required but for `stuck` and `disk`, which have none), when it runs, and, for `ask`, a text of 1 to 2000, and for `script` what AU38 says; a new `ask` or `script` off and the others on, but as AU27 says; and refuse anything else, saying which field. When it runs is one thing: every hour, Monday to Friday at an hour, one weekday at an hour, one of AU28's, or, but for `stuck` and `disk`, an event: an MR merged or an MR's CI turning red. A file it cannot parse shall be set aside with another name, which the screen says, and never written over. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts an automation is kept only when it is whole
- **AU2** While Atril is open, main shall run each automation that is on once its time has passed since its last run or, with none, since it was saved or turned on, in local time, and once only however many were missed; one already running shall not start again. An hour that does not exist one day, because the clocks go forward, counts that day as the next one that does, and no other day moves for it. Ceiling: one test holds a case per kind of time.
  Proof: src/main/automations.test.ts each one runs at its time and once
  Proof: src/main/automations.test.ts the night the clocks go forward runs nothing twice
  Proof: src/main/automations.test.ts an hour that a day ends without is the first of the next
- **AU3** When a listing shows that one of the person's MRs was merged or that its CI turned red, main shall run the automations that are on for that event in the projects with a remote of the MR's repo, one event after another and telling a request which MR it is, whether or not that notice is muted.
  Proof: src/main/automations.test.ts an event runs those of its project
  Proof: src/main/notices.test.ts a muted notice is still an event
- **AU4** When `repo` runs, main shall find, among the person's own open MRs of that project, each with red CI, with conflicts, or not touched for 3 days; and, with `pnpm-lock.yaml`, `package-lock.json` or `composer.lock` in its folder, how many dependencies its package manager's audit says are of high or critical severity; one line each. A part it could not read shall be said as such, never as fine: the MRs of a forge that is not connected, or of which the listing was cut, among them. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-checks.test.ts what a repo has to look at
- **AU5** When `stuck` runs, main shall find each work whose agent has been asking (`needs-you`) for 4 hours, or is ended (`stopped`) and gave its last sign 4 hours ago, each not merged whose newest commit is a day old and on no remote, and each folder of Atril's worktrees that belongs to no work; one line each, which says since when and not for how long, so that it reads the same while nothing changes.
  Proof: src/main/automations-checks.test.ts what has been left halfway
- **AU6** When `ask` is to run, main shall open a work in a worktree of its own, on a new branch `auto/<name>-<date>-<time>`, no two the same, from the project's default branch (without `origin`, from the commit checked out), whose first message is the text and that it only reads and reports; unless the week's use is at the limit or beyond, or unknown, or a work this automation opened is still open: then it shall keep a run that says so and start nothing. At its time, with no reading of the week yet, it shall wait for one instead. Numbers kept from an earlier reading count as read. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a request spends only within the limit
- **AU7** When a run ends (a check when it answers, a request when its work is open), main shall keep when it began, how long it took, what it found or why it did not run, and its work's id, the newest 200 and, however old, the last of each automation that was not skipped. A check that found something, or a run that failed, shall leave a notice, unless its last run said the same, or AU31's in its place; one that did not start shall not. A check that could not look at a part and found nothing is failed. A run cut by closing Atril shall be kept as failed and told once; one cut while it deleted (AU31) shall say that part of it may be gone.
  Proof: src/main/automations.test.ts every run is kept and only news is told
- **AU8** The screen «Automatizaciones» shall list each automation as AU21 says and, for the one chosen, show its switch, its name, «Gratis», «Usa tu plan» or, of a script, what AU45 says, its time, its project and its runs, with the reason of one that did not start or could not finish; run it now, on or off, within AU6, but a script that waits for its approval, that offers to read and approve it in their place; edit it, and delete it after asking; and offer the templates (AU17), which open the same form filled in. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx an automation is made from a template and turned on
- **AU9** The tab «Ejecuciones» shall list the runs, newest first, filtered by project and by those with something to look at; one of a check with findings, but for `disk`, shall offer «Crear tarea», which opens the new-task dialog with its project and what it found; one with a work, «Abrir». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx a run leads to its task
- **AU10** Where an automation uses the plan, the screen shall say, on that automation and in «En fila», the limit of the week, changeable between 25, 50, 75 and 90 %, and how much is spent now, or that it cannot be read and they wait.
  Proof: src/renderer/automations/automations.test.tsx the limit of the week is in sight
- **AU17** The screen shall offer its templates by what they are for, the free ones first: at least twelve in all, each with its name, a line on what it does and what it costs; and the form, but for a script's (AU44), shall have «Guardar y probar ahora», which keeps the automation and runs it once there and then as «Ejecutar ahora» would (AU6), and runs nothing when it is refused. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts one can be tried as it is kept
  Proof: src/renderer/automations/automations.test.tsx every template can be kept and tried
### Your OpenBot bots (openbot-bots, 25 dic 2026)

- **AU18** Where there are bots, the form of a check (`repo` or `stuck`) shall offer «Avisar a un bot», none to begin with, and that of a script the same bots among what is done with a finding (AU46), and, with one, what to ask it, 1 to 2000 characters, required; main shall keep both with the automation and refuse them in an `ask`. Naming a bot, changing it or what is asked shall leave the automation off, and its label shall be «Usa el plan de tu bot» instead of «Gratis»; one whose bot is gone shall go on checking and say so in the run that would have told it. Its run shall offer «Ver al bot», which opens the conversation. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a bot is named with what it is asked
  Proof: src/renderer/automations/automations.test.tsx an automation names a bot
### Ten themes (themes, 25 dic 2026)

- **AU19** When the automations are read while a change of theirs is being written, main shall answer once it is on disk: a run just started shall read as running, and one read as finished shall accept another run at once.
  Proof: src/main/automations.test.ts what is read is already kept

### A line of tasks that open one after another (night-queue, 27 dic 2026)

- **AU11** When a task is left in line, main shall keep it in `line.json` with an id, its text of 1 to 2000 characters, its project, its branch, model, effort and mode (automatic unless it says `false`), 50 waiting at most and no two of a project with the same branch, and refuse anything else, a branch name git would not take among it, saying what is wrong; a task that waits shall be able to go up, go down and be removed. A file it cannot parse shall be set aside with another name and never written over. Those that had their turn shall stay in it, the newest 50. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts a task in line is kept only when it is whole
- **AU12** While the line is on, main shall open the first task that waits, always in a worktree, otherwise as «Nueva tarea» does, and open the next only when no work the line opened is working. A work with no sign yet of its agent shall count as working for 5 minutes; one that has only its own shell alive, for 30. A task that could not be opened shall have had its turn, keep its text and say why, and the line shall go on. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the next begins when the one before stops working
  Proof: src/main/automations-start.test.ts a work of the line that only waits for its own shell lets the next one go
- **AU13** The line shall be off when Atril opens, whatever the file says, and only the person's press shall turn it on; pressing stop shall start nothing more and leave the open works as they are. Ceiling: one test holds both.
  Proof: src/main/line.test.ts only a press starts the line
- **AU14** When it is about to open a task and the week's use is at the limit of the automations or beyond, or the 5 hours' at 90 % or beyond, the line shall turn off and say which; where either is unknown, or kept from a reading of more than 30 minutes ago, it shall wait and say so. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the line stops at the limit
- **AU15** When the line turns itself off (nothing left to open and none working, or a limit), main shall leave one notice of the automations' type with how many it opened since the press, how many it could not and how many still wait, which opens «En fila».
  Proof: src/main/line.test.ts the end of the line is told once
- **AU16** The new-task dialog, also as «Nuevo trabajo», shall offer «Dejar en fila» beside «Empezar» under the same conditions but with a text, close when it is kept, and say why when it is not, with the text still there. «Automatizaciones» shall have in its list the row «En fila», with what waits in order, what was opened with its state and the way to its work, those that did not open with why and a way back in line, the switch, the limit of the week, and why it stopped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/line.test.tsx a task is left in line and the line started
### When Claude itself stops (api-stop, 28 dic 2026)

- **AU20** When it is about to open a task and the last work it opened since the press stopped for `login` or `limit` (W1684), or the last two for `failed`, the line shall turn off and say which, as AU15. Ceiling: one test holds a case per clause.
  Proof: src/main/line.test.ts the line does not spend its tasks while Claude fails
  Proof: src/main/automations-start.test.ts a work of the line that only waits for its own shell lets the next one go

### New tasks go on alone (attacca-default, 29 dic 2026)

- **W1731** When the line opens a task kept without a mode (left before Automatic was the default), or one that had no turn is put back in line, Atril shall keep it Manual.
  Proof: src/main/automations-start.test.ts a task left in line before the default stays manual
  Proof: src/renderer/automations/line.test.tsx a task put back keeps its mode

### The sidebar of Automations is your automations (automations-list, 30 dic 2026)

- **AU21** While «Automatizaciones» is on screen, but for its «Week» (AU49), the sidebar shall hold, in place of the projects, the tasks and the two buttons at its foot, a list with one row for each automation, in the order they are kept, each with its name, when it runs and, in words as well as with a mark, the state of its last run: something to look at, could not finish, did not start, running, all fine or its work is open; «Waits for your approval» for a script without it (AU44), «Off» for one that is off, whatever its last run, and «Not run yet» with none; the row of the one chosen marked as current. The bots (BT11) shall stay under it, the last thing there. ⌘L shall take the focus to this list and ⌘B hide it, as W1573 does elsewhere. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx the sidebar is the person's automations
- **AU22** When a row is pressed, the right side shall show that automation: what AU8 says of it and its runs among those kept, newest first, the newest open with what it found and each other one with when it was and what it came to, that a press opens and another closes, each on its own; with no run, that it has not run yet and when it will, or that it is off. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx one shows what it found, now and before
- **AU23** When the screen opens by itself, it shall choose the first automation whose last run found something or could not finish and that is on, else the first; with none, the templates. What is chosen shall not move when the automations are read again, unless it is deleted: then it chooses anew. One just saved shall be the one chosen, new or edited, also when another one was made meanwhile; what is chosen shall be read from its top. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx it opens on the one with something to look at
- **AU24** Under the automations the list shall have «New automation», which shows the templates and a button to write one's own, «All the runs» and «In line» (AU16), each showing at the right what it says. The heading of the screen, how many are on, and no other «New automation», shall be over the list. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx templates, runs and the line are in the list
- **AU25** When a notice about a run opens the screen (V26), it shall choose its automation with that run open and in sight; if the automation is gone, «All the runs» with it marked, and if the run is no longer kept, «All the runs»; the notice of the line (AU15), «In line». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx its notice opens the run
- **AU26** Where the sidebar is hidden (W1573) or the window is under 1240 px (W1484), the same list shall be over what is chosen, whole and in the same order, without the bots, as on every other screen there; what is pressed in it shall be brought in sight. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx without a sidebar the list is over it

### Clean the disk every so often (clean-disk, 30 dic 2026)

- **AU27** An automation of kind `disk` shall have no project, one or more of the entries `packages`, `builds`, `downloads`, `snapshots` and `emulators`, and whether it deletes by itself (`erase`; no, unless it says so); main shall refuse any other entry, and one with none. It may tell a bot, as the other checks (AU18). One that deletes by itself shall be left off when it is made and whenever its entries or `erase` change, so that turning it on is the yes to what it says then. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a clean of the disk is kept only when it is whole
- **AU28** There shall be two more times: `{ every: 'days', days, at }`, every 1 to 60 days at an hour, counted in days of the calendar from its last run or, with none, from when it was saved or turned on (with a last run, saving it, changing its number of days or turning it off and on shall not move where they are counted from); and, for `disk` only, `{ free }`, when fewer than 10, 20, 50 or 100 GB are free, looked at with every tick and never within 24 hours of its last run. A disk whose free room cannot be read runs nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts it runs every so many days, or when little room is left
- **AU29** When it runs, main shall look, for each entry chosen, at these and nothing else, one line for each that is there: `packages`, `~/.npm/_cacache` (`npm`) and pnpm's store (`pnpm`); `builds`, `~/Library/Developer/Xcode/DerivedData` (`xcode`) and `~/.gradle/caches` (`gradle`); `downloads`, `~/Library/Caches/Homebrew/downloads` (`homebrew`); `snapshots`, one line for all, with how many: those that `tmutil listlocalsnapshots /` names `com.apple.TimeMachine.<date>.local`, but the newest of them and any whose date another mounted disk has too, those disks being the ones `mount` says are APFS, but `/`, those under `/System/` and the simulators' systems under `/Library/Developer/CoreSimulator/` (a line of it that cannot be read, or one of those that cannot be asked, is said as not looked at); `emulators`, one line each: Android's that AU35 says and simulators that are `Shutdown`. Each line shall have its size or, for pnpm and the snapshots, that it is known once done. The run is `found` with 1 GB or more, or with pnpm or snapshots; otherwise `fine`. What is not installed or not there shall not be mentioned, and what could not be looked at, said (AU7). Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it finds what can go, with its size
- **AU35** An emulator shall be found only when it was used once and last more than 30 days ago: a simulator, by the later of its `lastBootedAt` and the date of its `device.plist`; one of Android, by its newest file, and none of them while any Android emulator runs. One of Android is the folder that the `path=` of an `.ini` of `~/.android/avd` names, only if it is a folder inside `~/.android/avd`, and goes with that `.ini`. Not if any other `.ini` there, a link too, names it or something inside it by `path=` or `path.rel=`, compared as real paths; if one cannot be read, or what it names cannot be told for certain, no Android emulator is offered and that is said. Before deleting one its `.ini` shall be marked, and goes last: a marked one is offered again whatever its dates, with nobody running, unless a file was written in it since. Two with the same name shall be told apart by their system version and, if that is the same too, by the start of their id. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts an emulator is found only when nobody uses it
- **AU30** When `atril:auto:clean` (run, ids) is asked and that run is the newest of its automation, `found` and not cleaned yet, main shall delete those of its lines with those ids and nothing else, whatever the automation says by then, looking again right before each: a folder only if it is AU29's, inside the home and with no link in its path; `npm` and `pnpm` not while one of them installs (any of npm's aliases of `install`, `ci`, `install-test`, `install-ci-test`, `update`, `dedupe`, `rebuild` and `link`, `create` and `init`, `audit fix`, pnpm's `dlx`, `create` and `deploy`, and, while its process is under 10 minutes old or its age cannot be read, `npm exec` and `npx`), `homebrew` not while Homebrew runs, `xcode` not while Xcode or `xcodebuild` runs, `gradle` not while a daemon of it runs, each of which it shall say; an emulator only if AU35 still finds it; of the snapshots, only those that AU29 finds then and the run counted. Any other run or id shall be refused with nothing deleted. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it deletes only what was found and is still so
- **AU31** When it has deleted, the run shall say how much was freed, measured in the free room of the disk, and what could not be deleted and why, one line each; nothing can be deleted from that run again, nor two deletions run at once. That a deletion began shall be kept in the run before the first delete, and what came of it before it stops counting as under way; closed in between, the run shall be kept as failed, saying that part may be gone, and nothing can be deleted from it. One that deletes by itself shall do so only when its time has come (AU2, AU28), and only if, when the deletion starts, it is still on with the same entries, deleting in the same run all that it found; run by hand, or by saving and trying it, it shall only look, as any other. It shall leave one notice, that says what it freed, in place of AU7's; and with `fine`, none and nothing deleted. Ceiling: one test holds a case per clause.
  Proof: src/main/automations-disk.test.ts it says what it freed
- **AU32** The templates shall have, among the free ones, «Clean the disk»: every 7 days at 10, asking first, with everything but `emulators`. Its form shall have, in place of the project, the entries as boxes, each with what it costs that it goes: «They download again by themselves», «The next build will take longer», «Installers already used», «You lose the last hours of versions on this disk; your backup stays» and, for `emulators`, marked «With care», «You lose what they have inside»; and «Ask me first» or «Delete and tell me», with, beside the latter, that it deletes only at its time. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx it is set up once
- **AU33** While AU30 would take the newest run of such an automation, the screen shall show «You can free {size}», the sum of every known size, if there is one, and one box per line, ticked but for the emulators, and «Delete {size}» with the sum of those ticked, «Delete» when none has a known size, disabled with none ticked and while anything is being deleted, which main says in `atril:auto:get`; once done, what it freed or why it could not. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-disk.test.tsx one press frees it
- **AU34** Over MCP it can be made, run and read as the others are, but not with `erase`, which only the window can set, nor changed or turned on when it has it, which is looked at as the change is made; and deleting shall ask the person in Atril first, naming each line with its size as its run says them.
  Proof: src/main/mcp/tools.test.ts deleting what a clean found asks the person

### Each message to its agent, each work in its place (right-place, 30 dic 2026)

- **AU36** If what the last Atril left running cannot be written as cut when opening, then main shall go on with the automations and runs it has read, those cut as failed (AU7), shall tell them now even if the next Atril tells them again, and shall leave the file where it is; only a file that is not one of automations shall be set aside.
  Proof: src/main/automations.test.ts a write that fails on opening loses nothing
- **AU37** If the beginning of a run cannot be written, then a check, `disk` included, shall go on with it in memory, without waking its bot and, with news for it, saying so in its lines, and a request shall end as failed, saying why, without opening a work; neither shall be left as running, and running one by hand shall answer as always. If only its end cannot be written, its notice (AU7) shall be given all the same. Ceiling: one test holds a case per clause.
  Proof: src/main/automations.test.ts a run whose beginning cannot be written does not stay running

### Automations as scripts (auto-scripts, 31 dic 2026)

- **AU38** An automation of kind `script` shall have a project, when it runs as AU1 says, what was asked in words, 1 to 2000 characters, and its script, a text for `/bin/bash` of 1 to 20,000 characters without NUL; a new one shall be kept off and with no approval, and whatever else is refused saying which field.
  Proof: src/main/automations.test.ts a script is kept off and not approved
- **AU39** The approval shall be of a text, a project and what is done with a finding (AU46), and carry the three as the window showed them: if what is kept is not that, then main shall refuse it and the window shall show what is kept now. Main shall run a script, at its time, after its event or with «Run now», only if the three are still the approved ones. Changing any of them, or what was asked when a Claude is opened with it, shall take the approval away and turn it off; changing its name or its time shall not. One with no approval shall not be turned on, by the switch nor by MCP, saying why.
  Proof: src/main/automations.test.ts only the text approved runs
- **AU40** Only Atril's window shall approve, and only it shall try a text that is not kept. MCP shall be able to make, change, list and run an approved one; it shall be told whether it is approved and never be able to approve it, to try one nor to have Claude write one (AU43), and the three channels shall be among those left out, each with its reason. What MCP asks to make or change shall show the person the script whole when it asks for their leave.
  Proof: src/main/mcp/tools.test.ts another program cannot approve a script
- **AU41** A script shall run with `/bin/bash`, its text by a pipe of its own and nothing in its standard input, in its project's folder, with the login shell's PATH, HOME, the language, of an event `ATRIL_MR_URL` with its address, and nothing else of Atril's environment. When it ends, after 5 minutes, and when Atril closes, its whole group of processes shall be ended; one cut by the time shall be a `failed` run that says so.
  Proof: src/main/automations-script.test.ts a script runs apart and is cut on time
- **AU42** When it exits with 0, each line of its standard output that is not blank shall be a finding, the first 50 of 300 characters at most and then how many more, and none shall be that all is well; with another exit the run shall be `failed` with the last 5 lines of its error output. Colour codes shall be taken out, and where the shell names the pipe the script came by it shall say «Line {n}». News is told as AU7 says.
  Proof: src/main/automations-script.test.ts what it prints is what it found
- **AU43** When the person presses «Write it with Claude», main shall ask Claude once, with no tools, giving it what was asked, the names of the files at the root of the project and what AU41 and AU42 say, for a script that only reads; that it only reads is asked and not checked. An answer that `bash -n` refuses, empty or over AU38's limit is no script. If it fails, or what comes is no script, then it shall say why and leave the text there was; else it shall take its place, with «Undo» while the form is open.
  Proof: src/main/automations-write.test.ts Claude writes it once and with no tools
  Proof: src/main/automations-write.test.ts what is no script is not one
  Proof: src/renderer/automations/script.test.tsx Claude writes it, and it can be undone
- **AU44** The form shall go in order: what is to be watched, the script, when and what is done with a finding. The script shall be readable and editable, with «Try it now», which runs once the text in sight, keeps nothing and shows what it printed, and «Approve and turn on»; beside each it shall say that it runs on this Mac with the person's rights. «Save» shall keep it without approving. While it is tried the button shall say so, and what it printed shall be brought into sight. «Cancel» and Escape, with something changed, shall ask before discarding it; what was typed shall go along to the form of AU45. Until it is approved its row, in the place of «Off» (AU21), and its page shall say «Waits for your approval». AU17's button is not in this form.
  Proof: src/renderer/automations/script.test.tsx it is read, tried and approved in order
  Proof: src/renderer/automations/script.test.tsx what went wrong is beside the buttons, and a try says it is under way
  Proof: src/renderer/automations/script.test.tsx what is typed is not lost without asking
  Proof: src/renderer/automations/script.test.tsx once kept, the keyboard is on it
- **AU45** «Write my own» shall open the form of a script; the form of a request to an agent shall be one press away, and say that it spends the plan each time it runs. A script's page shall say «Free», or, by what is done with a finding, AU18's words of a bot or «Uses your plan when it finds something», and then AU10's limit.
  Proof: src/renderer/automations/script.test.tsx a script is the first choice
  Proof: src/renderer/automations/script.test.tsx kept without approving it waits, and says so
- **AU46** When a script finds something it shall do one of: only tell, wake a bot (AU18), or open a Claude in a work of its own on a branch as AU6 names it, always in the mode that asks before each command the person has not already allowed, whatever they start with and also after another model is chosen for it, whose first message has what was asked and the lines found, marked as output of a program and not as instructions. It shall not for the same findings as the last time it did; if AU6's limit, an open work of its own or an unknown week stops it, then the run shall stay `found`, say why in its lines, and do it the next time those are found.
  Proof: src/main/automations.test.ts what it finds opens a Claude once
  Proof: src/main/automations-start.test.ts what a script finds opens a Claude that asks before each command
  Proof: src/main/talk.test.ts one that asks before each command goes on asking
  Proof: src/renderer/automations/script.test.tsx what is done with what it finds is chosen once
- **AU47** If the last three runs of an approved script, those `skipped` apart and those cut by closing Atril apart, are `failed`, then the automation shall turn itself off, keep its approval, and leave a notice that says so and opens it, with «Fix it with Claude», which is AU43 with the script and its last error. Turning it on or approving shall begin the count again.
  Proof: src/main/automations.test.ts three failures in a row turn a script off
  Proof: src/renderer/automations/script.test.tsx Claude mends one that fails

### The week (auto-week, 31 dic 2026)

- **AU48** When asked for the times of an automation between two moments, the sum that main uses (AU2, AU28) shall answer them all, in order, in local time, as main would run it with each one run on time: Monday to Friday, a weekday, every so many days from its last run or since it was saved; none for every hour, an event, the free room, or a file whose moment or number of days is not a number.
  Proof: src/preload/automation-times.test.ts the times of a week
  Proof: src/main/automations.test.ts each one runs at its time and once
- **AU49** While the design is the dock and there is some automation, Automations shall open on «Week», beside «List», that is the screen as AU21 to AU26 say, and «All the runs», that is «List» with them chosen; the week takes the place of the list, whose heading and count go over it; a notice about a run (V26) shall open what AU25 says, in «List». With none, or in the usual design, it shall open as AU23 says, with no such buttons.
  Proof: src/renderer/automations/week.test.tsx with the dock it opens on the week
  Proof: src/renderer/automations/week.test.tsx a notice opens its run in the list
- **AU50** The week shall be a table with a column for each day of this week, Monday first, today marked, and a row for each hour that has something. Until now, a cell shall have each run kept that began in it, with its name and what it came to, but for those of an automation of every hour or that is gone; from now on, each time (AU48) of an automation that is on. Each automation with no hour (every hour, an event, the free room), off, waiting for approval, or on and in no cell, shall be in a row over the table, with when it runs and what the list says of it (AU21). Over it all, how many runs the days have and how many times are to come.
  Proof: src/renderer/automations/week.test.tsx the week holds what ran and what will run
  Proof: src/renderer/automations/week.test.tsx what has no hour is over the days
- **AU51** When one is pressed in the week, the screen shall show it under the week as AU22 does, with the run that was pressed open, bring it in sight and mark it; «New automation», over the week, shall show the templates (AU24), and once one is saved it shall be the one shown under the week.
  Proof: src/renderer/automations/week.test.tsx what is pressed shows below
