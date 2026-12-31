# The week of the automations, with the dock

Queued: 2026-12-31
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

- **AU48** When asked for the times of an automation between two moments, the sum that main uses (AU2, AU28) shall answer them all, in order, in local time, as main would run it with each one run on time: Monday to Friday, a weekday, every so many days from its last run or since it was saved; none for every hour, an event or the free room.
  Proof: src/preload/automation-times.test.ts the times of a week
  Proof: src/main/automations.test.ts a time runs once, however many were missed
- **AU49** While the design is the dock and there is some automation, Automations shall open on «Week», beside «List», that is the screen as AU21 to AU26 say, and «All the runs»; a notice about a run (V26) shall open what AU25 says, in «List». With none, or in the usual design, it shall open as AU23 says, with no such buttons.
  Proof: src/renderer/automations/week.test.tsx with the dock it opens on the week
  Proof: src/renderer/automations/week.test.tsx a notice opens its run in the list
- **AU50** The week shall be a table with a column for each day of this week, Monday first, today marked, and a row for each hour that has something. Until now, a cell shall have each run kept that began in it, with its name and what it came to, but for those of an automation of every hour; from now on, each time (AU48) of an automation that is on. Each automation that no cell has shall be in a row over the table, with when it runs and what its last run came to, or that it is off or waits for approval. Over it all, how many times they work by themselves this week: those runs and those times.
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

- [ ] when each will run this week, from the same sum as main · Closes: AU48
- [ ] the view, and what is pressed in it · waits on box 1 · Closes: AU49, AU50, AU51
