# The week of the automations, with the dock

Targets: automations
Durable decisions: none

## The ask

"El calendario de Automatizaciones" (Pau, 2026-12-31), as in the sketch of the dock he approved: Monday to Sunday, what ran and what will run at its hour, and below the one that is pressed.

## The reading

A list says each automation's time in words; to know what will happen tomorrow, or what ran on Tuesday, one opens them one by one.

## Decision log

### Session 2026-12-31
- Q: does the list go? → A: no: «Week», «List» and «All the runs», as in the sketch; the week first (assumed)
- Q: in the usual design? → A: no (assumed, by «el de siempre»)
- Q: and what has no hour: every hour, when CI turns red, when the disk is full? → A: in a row over the days; every hour in each cell would bury the rest (assumed)
- Q: other weeks? → A: not yet: the runs that are kept are few (assumed)
- Q: what of a time that passed with Atril closed? → A: nothing is drawn: the past is what ran (assumed)

## Outcomes

- Opening Automations with the dock one sees the week: what has run and how it went, and what is to come.
- Pressing one shows it below with all it has today: run now, edit, turn off, its runs.

## Scope boundaries

In: the view of the week with the dock. Out: moving an automation by dragging, other weeks, the phone, the usual design, when things run (AU2, AU28).

## Constraints

- What it says will run is what main will run: the same sum of times, not a second one.
- Every automation is somewhere in the view.
- A table that a screen reader reads by day and hour; colour never alone.

## Prior decisions

- An automation runs once however many of its times were missed (AU2).

## Task breakdown

- when each will run this week, from the same sum as main
- the view, and what is pressed in it

## Verification criteria

- **AU48** When asked for the times of an automation between two moments, the sum that main uses (AU2, AU28) shall answer them all, in order, in local time, as main would run it with each one run on time: Monday to Friday, a weekday, every so many days from its last run or since it was saved; none for every hour, an event, the free room, or a file whose moment or number of days is not a number.
  Proof: src/preload/automation-times.test.ts the times of a week
  Proof: src/main/automations.test.ts each one runs at its time and once
- **AU21** (amended) While «Automatizaciones» is on screen, but for its «Week» (AU49), the sidebar shall hold, in place of the projects, the tasks and the two buttons at its foot, a list with one row for each automation, in the order they are kept, each with its name, when it runs and, in words as well as with a mark, the state of its last run: something to look at, could not finish, did not start, running, all fine or its work is open; «Waits for your approval» for a script without it (AU44), «Off» for one that is off, whatever its last run, and «Not run yet» with none; the row of the one chosen marked as current. The bots (BT11) shall stay under it, the last thing there. ⌘L shall take the focus to this list and ⌘B hide it, as W1573 does elsewhere. Ceiling: one test holds a case per clause.
  Proof: src/renderer/automations/automations-list.test.tsx the sidebar is the person's automations
- **AU49** While the design is the dock and there is some automation, Automations shall open on «Week», beside «List», that is the screen as AU21 to AU26 say, and «All the runs», that is «List» with them chosen; the week takes the place of the list, whose heading and count go over it; a notice about a run (V26) shall open what AU25 says, in «List». With none, or in the usual design, it shall open as AU23 says, with no such buttons.
  Proof: src/renderer/automations/week.test.tsx with the dock it opens on the week
  Proof: src/renderer/automations/week.test.tsx a notice opens its run in the list
- **AU50** The week shall be a table with a column for each day of this week, Monday first, today marked, and a row for each hour that has something. Until now, a cell shall have each run kept that began in it, with its name and what it came to, but for those of an automation of every hour or that is gone; from now on, each time (AU48) of an automation that is on. Each automation with no hour (every hour, an event, the free room), off, waiting for approval, or on and in no cell, shall be in a row over the table, with when it runs and what the list says of it (AU21). Over it all, how many runs the days have and how many times are to come.
  Proof: src/renderer/automations/week.test.tsx the week holds what ran and what will run
  Proof: src/renderer/automations/week.test.tsx what has no hour is over the days
- **AU51** When one is pressed in the week, the screen shall show it under the week as AU22 does, with the run that was pressed open, bring it in sight and mark it; «New automation», over the week, shall show the templates (AU24), and once one is saved it shall be the one shown under the week.
  Proof: src/renderer/automations/week.test.tsx what is pressed shows below

## Approach

### Summary

The sum of times moves from main to `src/preload`, where both sides read it; `Week.tsx` draws it over the panel that already shows one automation.

### Technical context

`src/main/automations.ts` (`due`), new `src/preload/automation-times.ts`, `src/renderer/automations/{Automations,Week}.tsx`, `src/renderer/App.tsx` (passes the design), styles and Spanish.

### The approach

`due(when, since, now)` is today a walk over days for one answer. `times(when, since, from, to)` walks the same days and answers all; `due` keeps its shape. `Automations` keeps one more thing, whether it is on the week: then the list gives its place to `Week`, and the panel under it only shows when one is chosen.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a calendar library | a table does it |
| hours to scale, from 0 to 24 | mostly empty; two things at the same hour would cover each other |
| the times worked out in the window | they would drift from main's |

### Risks

| Risk | What catches it |
|---|---|
| the clocks going forward | the case that `due` already has, now of `times` |
| an open window crossing midnight or its hour | it is worked out again each minute |

### Validation and rollback

Red first; driven in the app with runs of made-up days. One revert, nothing kept changes.

### Complexity deliberately kept

None.

## Checklist

- [x] when each will run this week, from the same sum as main · Closes: AU48
  Evidence: automations/week.test.tsx and automation-times.test.ts red, then green; driven in the app · Mutation: tools.ts 100.0% (0/0), diary.ts 100.0% (144/144), automations.ts 100.0% (4/4), away.ts 100.0% (11/11), automation-times.ts 98.4% (61/62), App.tsx 96.0% (24/25), AutomationList.tsx 100.0% (13/13), Automations.tsx 97.6% (122/125), Week.tsx 98.1% (153/156), Notices.tsx 98.9% (93/94); survivors justified in the allowlist
- [x] the view, and what is pressed in it · waits on box 1 · Closes: AU21, AU49, AU50, AU51
  Evidence: automations/week.test.tsx and automation-times.test.ts red, then green; driven in the app · Mutation: tools.ts 100.0% (0/0), diary.ts 100.0% (144/144), automations.ts 100.0% (4/4), away.ts 100.0% (11/11), automation-times.ts 98.4% (61/62), App.tsx 96.0% (24/25), AutomationList.tsx 100.0% (13/13), Automations.tsx 97.6% (122/125), Week.tsx 98.1% (153/156), Notices.tsx 98.9% (93/94); survivors justified in the allowlist
