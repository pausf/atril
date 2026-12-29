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
- **AU21** While «Automatizaciones» is on screen, the sidebar shall hold, in place of the projects, the tasks and the two buttons at its foot, a list with one row for each automation, in the order they are kept, each with its name, when it runs and, in words as well as with a mark, the state of its last run: something to look at, could not finish, did not start, running, all fine or its work is open; «Off» for one that is off, whatever its last run, and «Not run yet» with none; the row of the one chosen marked as current. The bots (BT11) shall stay under it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx the sidebar is the person's automations
- **AU22** When a row is pressed, the right side shall show that automation: what AU8 says of it and its runs among those kept, newest first, the newest open with what it found and each other one with when it was and what it came to, that a press opens; with no run, that it has not run yet and when it will, or that it is off. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx one shows what it found, now and before
- **AU23** When the screen opens by itself, it shall choose the first automation whose last run found something or could not finish and that is on, else the first; with none, the templates. What is chosen shall not move when the automations are read again, unless it is deleted: then it chooses anew. One just saved shall be the one chosen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx it opens on the one with something to look at
- **AU24** Under the automations the list shall have «New automation», which shows the templates and a button to write one's own, «All the runs» and «In line» (AU16), each showing at the right what it says. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx templates, runs and the line are in the list
- **AU25** When a notice about a run opens the screen (V26), it shall choose its automation with that run open and in sight; if the automation is gone, «All the runs» with it marked; the notice of the line (AU15), «In line». Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations.test.tsx its notice opens the run
- **AU26** Where the sidebar is hidden or has no room, the same list shall be over what is chosen, whole and in the same order.
  Proof: src/renderer/automations/automations-list.test.tsx without a sidebar the list is over it

## Approach

### Summary

`Automations` draws its own two sides: the list, in an `aside` with the look of the sidebar, and what is chosen. App stops putting the works' sidebar beside this screen and hands it the bots and whether the sidebar is hidden.

### Technical context

`App.tsx` puts the works' `Sidebar` beside the screens that ask for it (`beside`); this one leaves that list. The works' area stays mounted and hidden, as on Settings: the terminals survive. Blast radius: `src/renderer/automations/Automations.tsx`, a new `AutomationList.tsx` and a new `RunRow.tsx` (the run of today's list, now used twice), `App.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`, the tutorial's words if they name the tabs.

### The approach

One value says what is chosen: `{ id }` of an automation, `'new'`, `'runs'` or `'line'`; the person's choice, or none, and with none it is worked out at the first reading and kept. The data stay in one place, `Automations`, read as today. The hidden sidebar changes only a class: the same markup, one column.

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

- [ ] the list, the one chosen and its runs · Closes: AU8, AU9, AU21, AU22, AU23, AU25
- [ ] templates, runs, the line and the hidden sidebar · waits on the first · Closes: AU24, AU26
