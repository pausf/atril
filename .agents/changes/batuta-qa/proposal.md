# batuta-qa

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> Alguna cosa que digas que debería estar visible para dar mas facilidades etc? Por ejemplo las pruebas de QA en los emuladores y esas cosas ?

> El 1 y además lo del +

## Reading

Screen 1 of `bocetos/batuta-qa-30dic.jpg` (local): while a work is being tested, its card on Batuta shows the device live and how each one goes; a run that passed is one green line. And a «+» on each project's heading makes a task there. Batuta's design stays: nothing outside the cards and the heading.

## Decision log

### Session 2026-12-30
- Q: which of the three screens? → A: «El 1»: inside the card; the large view at the right and the red card with «Que lo arregle» were not chosen
- Q: and when it fails? → A: the same place says so, with where and how many, and leads to QA, which has the capture and the way to send it back (assumed)
- Q: pressing the picture? → A: opens QA on that work, where it is seen large and can be taken (assumed)
- Q: several works tested at once? → A: one picture live, that of the work the person last pressed or, without one, the first; the rest say how they go, without a picture: each capture costs an emulator and a process (assumed); if wrong: W1830
- Q: what does «+» open? → A: «Nueva tarea» with that project chosen, as the sidebar's «+» does (assumed)

## Outcomes

- On Batuta I see which work is being tested, on what, and how far it is, without opening it.
- I see in one line that a QA passed or failed.
- I start a task in a project from its own column.

## Scope boundaries

In: Batuta on the Mac. Out: a view at the right for the device, sending a failure to the agent from Batuta, starting a QA from Batuta, the phone, main.

## Constraints

- No new channel in main; `qa.live`, `qa.report` answer already.
- One work's pictures at a time, every 3 s, and none while the window is hidden or Batuta is not on screen.

## Prior decisions

- **The QA is seen inside the work's card**, 2026-12-30, the user: «El 1».
- **One work at a time shows its device live** (assumed), 2026-12-30.

## Task breakdown

- The QA in the card, live and when it ends.
- The «+» of each project.

## Verification criteria

- **W1828** While `qa.live` answers a run for a work on Batuta, its card shall show, between its step and what its agent does, «Testing» with the name of each device (W1633) and, once its report has changed since Batuta first saw that run, «{n} of {m}», the criteria that already have a result (`pass` or `fail`) of those of the change; and for the one work that W1830 says, beside them, the last picture of the first device that has given one, or «Starting up…» with none yet. Without a run there shall be nothing of this. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-qa.test.tsx a work being tested shows its device
- **W1829** When a run that Batuta saw is over, the card shall say «QA passed · {n} checks» if its report has every criterion as `pass`, and otherwise «QA: {n} do not pass», counting those that fail and those not tried; until another run begins or the report's `head` is no longer the one it had. With no report changed by that run, nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-qa.test.tsx a QA that ends says how it went
- **W1830** Batuta shall ask for the picture of one work at a time: of those being tested, the one whose name, card or QA was pressed last on Batuta or, without one, the first in its order, again 3 s after each answer and only of the device that it shows. Of the others it shall ask every 5 s with `only: 'none'`, which main answers without looking at any device; of none while the window is hidden or Batuta is not on screen; and never twice at once for one work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-qa.test.tsx one device live at a time
  Proof: src/main/qa-live.test.ts it can be asked who is being tested without a picture
- **W1831** When the QA of a card is pressed, live or over, Atril shall open the QA screen on that work; it is one button, whose name says the work, the devices and the count.
  Proof: src/renderer/batuta/batuta-qa.test.tsx its QA opens from the card
- **W1832** Each project's heading on Batuta shall have a button «New task in {project}», an icon with that name, that opens «New task» with that project chosen, as the sidebar's does (W1457).
  Proof: src/renderer/batuta/batuta-qa.test.tsx a task is made from its project

## Approach

### Summary

One hook that asks for each work's QA, one small button inside the card, one icon in the heading.

### Technical context

`window.atril.qa.live(id, only)` and `qa.report(id)`; main compares `only` with each platform, so a value that is none of them already looks at nothing: the type gains `'none'` and a test holds it. The agent rewrites its report after each criterion (`qaPrompt`), for the whole work, not per device. Blast radius: `src/renderer/batuta/Batuta.tsx`, new `Testing.tsx` beside it, `App.tsx` (to open QA and the new task), `src/preload/api.ts` (the type), `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `useLive` of the chat, one per card | it asks for every picture each second: with three works, three emulators photographed at once |
| A count per device, as in the sketch | nobody writes it: the report is by criterion, that passes only when it passes on all |
| A panel at the right with the device large | the user chose the card; QA already shows it large |

### Risks

| Risk | What catches it |
|---|---|
| Several emulators and their pictures heat the Mac | one work at a time (W1830) |
| An old report read as this run's | nothing is counted until it changes (W1828) |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440 and 900 px in both themes with a fake device, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [ ] a task from its project's heading · Closes: W1832
- [ ] the QA in the card, live and over · Closes: W1828, W1829, W1830, W1831
