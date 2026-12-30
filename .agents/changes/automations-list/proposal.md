# automations-list

Tracker: none
Targets: automations
Durable decisions: the one in Prior decisions below

## The ask, verbatim

> La barra lateral de automatizaciones no me cuadra

> La 1

## Reading

On «Automations» the sidebar goes on showing projects and tasks, which are of no use there, and is nearly empty. The one chosen is sketch 1 of `bocetos/automatizaciones-barra.jpg` (local): the sidebar is the person's automations, each with its state; pressing one shows on the right what it found; the bots stay at the bottom.

## Decision log

### Session 2026-12-30
- Q: the sidebar as the list, no sidebar, or an index of groups? → A: «La 1»: the sidebar is your automations
- Q: where do the templates go? → A: behind «New» of the list, on the right (assumed)
- Q: and the tabs «Runs» and «In line»? → A: two rows under the automations, «All the runs» and «In line», with what they show today (assumed)
- Q: which is open on arriving? → A: the first with something to look at in its last run, else the first; with none, the templates (assumed)
- Q: and with the sidebar hidden, or in a narrow window? → A: the same list, over what is chosen (assumed)
- Q: «Open project» and «New task» at the foot? → A: not on this screen (assumed)
- Q: the arrows between the tabs? → A: they go with the tabs: rows are buttons, reached with Tab as the works' are (assumed)
- Q: a list of works that cannot be read, on this screen? → A: told in Work, as on Batuta (assumed)

## Outcomes

- On «Automations», the left side holds my automations, and I see which one found something without opening any.
- I press one and read what it found last and before, and make a task of it from there.
- My bots are where they always are.

## Scope boundaries

In: the screen «Automations» on the Mac. Out: new kinds of automation (cleaning the disk was proposed and is not decided), the phone, what main does and keeps, the sidebar of every other screen.

## Constraints

- Nothing new is read: `automations.get()` already brings the automations and the newest 200 runs.
- Colours only as tokens; a state is never told by colour alone.
- No sideways scroll at 640 px of window.

## Prior decisions

- **On «Automations» the sidebar is the person's automations**, 2026-12-30, chosen by the user from three sketches.

## Task breakdown

- The list at the left, with its states.
- What the chosen one found, at the right.
- Templates, all the runs and the line, from the list.

## Verification criteria

- **AU8** (amended) The screen «Automatizaciones» shall list each automation as AU21 says and, for the one chosen, show its switch, its name, «Gratis» or «Usa tu plan», its time, its project and its runs, with the reason of one that did not start or could not finish; run it now, on or off, within AU6; edit it, and delete it after asking; and offer the templates (AU17), which open the same form filled in. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx an automation is made from a template and turned on
- **AU9** (amended) The row «Todas las ejecuciones» shall list the runs, newest first, filtered by project and by those with something to look at; there and in its automation (AU22), one of a check with findings shall offer «Crear tarea», which opens the new-task dialog with its project and what it found; one with a work still in the list, «Abrir». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx a run leads to its task
- **AU10** (amended) Where an automation uses the plan, the screen shall say, on that automation and in «En fila», the limit of the week, changeable between 25, 50, 75 and 90 %, and how much is spent now, or that it cannot be read and they wait.
  Proof: src/renderer/automations/automations.test.tsx the limit of the week is in sight
- **AU15** (amended) When the line turns itself off (nothing left to open and none working, or a limit), main shall leave one notice of the automations' type with how many it opened since the press, how many it could not and how many still wait, which opens «En fila».
  Proof: src/main/line.test.ts the end of the line is told once
- **AU16** (amended) The new-task dialog, also as «Nuevo trabajo», shall offer «Dejar en fila» beside «Empezar» under the same conditions but with a text, close when it is kept, and say why when it is not, with the text still there. «Automatizaciones» shall have in its list the row «En fila», with what waits in order, what was opened with its state and the way to its work, those that did not open with why and a way back in line, the switch, the limit of the week, and why it stopped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/line.test.tsx a task is left in line and the line started
- **AU21** While «Automatizaciones» is on screen, the sidebar shall hold, in place of the projects, the tasks and the two buttons at its foot, a list with one row for each automation, in the order they are kept, each with its name, when it runs and, in words as well as with a mark, the state of its last run: something to look at, could not finish, did not start, running, all fine or its work is open; «Off» for one that is off, whatever its last run, and «Not run yet» with none; the row of the one chosen marked as current. The bots (BT11) shall stay under it, the last thing there. ⌘L shall take the focus to this list and ⌘B hide it, as W1573 does elsewhere. Ceiling: one test holds a case per clause.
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

## Approach

### Summary

`Automations` draws its own two sides: the list, in an `aside` with the look of the sidebar, and what is chosen. App stops putting the works' sidebar beside this screen and hands it the bots and whether the sidebar is hidden.

### Technical context

`App.tsx` puts the works' `Sidebar` beside the screens that ask for it (`beside`); this one leaves that list (W1483). The works' area stays mounted and hidden, as on Settings: the terminals survive. Blast radius: `src/renderer/automations/Automations.tsx`, a new `AutomationList.tsx` and a new `RunRow.tsx` (the run of today's list, now used twice), `App.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`, the tutorial's words if they name the tabs.

### The approach

One value says what is chosen: `{ id }` of an automation, `'new'`, `'runs'` or `'line'`; the person's choice, or none, and with none it is worked out at the first reading and kept. The data stay in one place, `Automations`, read as today. The hidden sidebar changes only a class: the same markup, one column. `save` answers no id: the one just made is the one that was not there before.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| No sidebar, all across | to see what each found one goes in and out |
| An index of groups | one press more to reach any automation |
| The list inside the works' `Sidebar` | the data would have to rise to App, which redraws everything, for one screen |

### Risks

| Risk | What catches it |
|---|---|
| Terminals lost by hiding the works | they are hidden and not unmounted, as in every other screen; a video goes there and back |
| The tabs' tests stop watching what they watched | they are moved to the rows, none dropped; the cold reviewer compares them |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1280 and 640 px in both themes, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] the list, the one chosen, its runs, templates, all the runs and the line · Closes: AU8, AU9, AU10, AU15, AU16, AU21, AU22, AU23, AU24, AU25, AU26, V26, W1483
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: automations.ts 100.0% (15/15), App.tsx 100.0% (32/32), AutomationDialog.tsx 100.0% (1/1), AutomationList.tsx 98.5% (67/68), Automations.tsx 99.2% (240/242), RunRow.tsx 100.0% (126/126), focus.ts 100.0% (11/11); survivors justified in the allowlist
