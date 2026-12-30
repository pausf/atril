# batuta-sketch

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> La batuta no me gusta en cuadro que engloba las tarjetas

> El diseño no era así más orgánico con recuadros pequeño de subagente y worktree

> A la app y escritorio

## Reading

Batuta was built with one card per work and everything inside it. The sketch that the user approved has the works listed on top of each project and each subagent or worktree in a small card of its own, to one side and to the other, joined by threads. This takes the Mac back to it; the phone follows in its own change (`batuta-phone`).

## Decision log

### Session 2026-12-30
- Q: do the pieces that came after the sketch (plan, proof, QA, shared files) stay? → A: yes, each in the head or with what is asked (assumed)
- Q: what do several works of one project look like? → A: their heads together, as in the sketch, and what each asks says whose it is (assumed)
- Q: is the order for a screen reader that of the eye? → A: no: each work whole, one after another, is easier to follow (assumed)
- Q: the digits and Esc of a question, that the sketch does not draw? → A: they work as before and are not drawn here; the one pressed has its tick (assumed)

## Outcomes

- I see at a glance who works in each project: one small card for each, loose.
- What needs me stands out in its colour, and its thread too.
- No box holds other boxes.

## Scope boundaries

In: the layout of Batuta on the Mac. Out: what each piece says or does, the bubbles of what a subagent says (its own change, `batuta-heard`), the phone, every other section.

## Constraints

- Only tokens for the colours; both themes; from 900 px of width.
- The cards of a question elsewhere in Atril stay as they are.

## Prior decisions

- **The design of Batuta is the approved sketch: small loose cards, never one that holds them**, 2026-12-30, the user: «más orgánico con recuadros pequeño de subagente y worktree».
- **On screen a column goes by kind of piece; in the document, by work** (assumed), 2026-12-30.

## Task breakdown

- The column and its small cards.
- The threads to each.

## Verification criteria

- **W1806** (amended) Under a work that is not stopped, each subagent with no end shall have a small card of its own (W1844) with the person icon, its description (its type without one), how long it has been running, its last step and its own branch when `team` gives them, read at once and every 10 s while one runs. The ones that ended shall be one line, «{n} finished» («{n} terminados»).
  Proof: src/renderer/batuta/batuta.test.tsx a subagent shows while it runs and folds when it ends
  Proof: src/renderer/batuta/batuta.test.tsx a subagent says its own branch
- **W1807** (amended) A stopped work shall have, in the place of its subagents, one small card (W1844) with a dashed border, the branch icon, its branch and «Nobody is working here now» («Ahora no trabaja nadie aquí») in place of its activity, and nothing of its subagents, running or ended.
  Proof: src/renderer/batuta/batuta.test.tsx a work with nobody in it is told apart
- **W1817** (amended) From the box a thread shall go to the foot of each project's column that is on screen, brighter to those chosen, and on from there to each small card (W1844) in sight and from each to what is over the first of them; with no card, straight to it; and in a column scrolled past that, to the column's top. Those of a project shall have the colour of a failure if one of its works has stopped so, else of a question, else of a permission; when a message leaves, a dot shall run along the thread of each on screen that gets it, once. They shall be hidden from a screen reader, take no press, follow the columns as they scroll or resize, and stand still for who prefers less motion. Ceiling: jsdom has no layout; the paths are proved from given boxes and the look by the photos.
  Proof: src/renderer/batuta/threads.test.tsx a thread goes to each project
  Proof: src/renderer/batuta/threads.test.tsx a dot runs once to each that gets it
  Proof: src/renderer/batuta/threads.test.tsx with less motion nothing runs
  Proof: src/renderer/batuta/threads.test.tsx a thread goes on to each small card
  Proof: src/renderer/batuta/threads.test.tsx what a project gains is watched too
- **W1825** (amended) While a work's wait has `stop` (W870), its card shall show, between its step and the question, what the change's documents say: «It will» with the first two items or, without a list, the first paragraph of «Outcomes»; «It will not» with what follows «Out:» in «Scope boundaries», up to the end of its paragraph or of the list item that holds it; and «{n} things to check · {m} parts» with the criteria of `proposal.md` and of every `spec-*.md` beside it, and the boxes of its «Checklist». Each of the first two shall take one line at most, whole in its `title`; one that the document does not have shall not be there, and with no document, nothing. The marks of the text (`**`, backticks) shall not be seen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/plan.test.ts the plan is read from the proposal
  Proof: src/renderer/batuta/batuta-proof.test.tsx before code the card says the plan
- **W1828** (amended) While a work on Batuta is being tested, its card shall show, after its step, what its agent does and its question, and before its subagents, «Testing» with the name of each device (W1633) and, once its report is of that run, «{n} of {m}», the criteria of the change that already have `pass` or `fail`; and, for the one work that W1830 says, beside them the last picture of the device it asks for, or «Starting up…» with none yet. A report is of the run when it was written after the run began, which `qa.live` says in `since`, the time of its launch. A run is over when its report is of it and has `pass` or `fail` for every criterion, or when `qa.live` answers none; being tested is that it answers one that is not over. Otherwise there shall be nothing of this. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-qa.test.tsx a work being tested shows its device
  Proof: src/main/qa-live.test.ts it says since when it is being tested
- **W1835** (amended) While `radar.get` answers that a work on Batuta changes files that another on Batuta changes too, its card shall show, at the end of its head (W1844), one line per such work, two at most and then «+{n}» for the other works: «Also changes {file}: {work}», the file by its last segment, with «+{n}» for the other files, followed by «this one goes first» or «goes after». The `title` of a line shall have the whole paths of all the shared files; that of the last «+{n}», the names of its works. Those it goes after shall come first, then as the works are ordered in the column. With no file in common, or a work that is not on Batuta, nothing. It shall be asked as W168 asks, only while Batuta is on screen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-clash.test.tsx a card says whom it clashes with and who goes first
- **W1838** (amended) While W1837 names files of a work on Batuta, its card shall show, at the end of its head (W1844), before the lines of W1835, one line: «It leaves its plan: {file}», the file by its last segment, with «+{n}» for the others, and its `title` with the whole paths; asked at once and every 10 s, only while Batuta is on screen, and with what was known kept when an answer fails. With none, nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-plan.test.tsx a card says what its plan did not name
- **W1844** A project's column on Batuta shall have, under its name, first the head of each of its works (its name, its state, its step, what its agent does and the lines of W1835 and W1838), then what each one asks or says (its plan, its question, its QA and its proof), headed by the work's name when the project has more than one, and then, loose and alternately to the left and to the right all along the column, narrower than the column, one small card for each subagent and for each work with nobody in it. No box shall hold a work or a project. Before the project's name a dot shall have the colour of what W1817 says, or that of «working» while one of its works is, or grey. A screen reader and the Tab key shall find each work whole, one after another. Ceiling: jsdom draws nothing: the test reads the order and the sides in `styles.css`, and the photos show them.
  Proof: src/renderer/batuta/batuta.test.tsx each one that works stands on its own

## Approach

### Summary

The document keeps one article per work and the style sheet lays out its three parts in the column.

### Technical context

`Work` and `Crew` in `src/renderer/batuta/Batuta.tsx`, `measure` in `Threads.tsx`, `styles.css`. The question is `AgentCard`, shared with the rest of Atril and restyled only inside `.bt-note`. Blast radius: those three and the tests of `src/renderer/batuta/`.

### The approach

`.bt-work` is `display: contents`, and `.bt-head`, `.bt-note` and `.bt-crew` take their place with `order`. The threads are measured from the drawing, as they were: what is over the cards is the lowest end of a head or a note. The colour of a project is `:has()` on what its works show.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Three lists in the document, by kind | a work would be read in three places, and its question would lose its state when it moves |
| Only taking the border off the card | the subagents would still be a list inside a work, not the sketch |

### Risks

| Risk | What catches it |
|---|---|
| A column too tall, with its cards out of sight | the heads take one line per fact, the column scrolls; photos at 860 px of height |
| The order of the eye and of the Tab key differ | the note says whose it is, and the focus is visible |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440, 1280 and 900 px in both themes, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] each one that works in its small loose card, with its thread · Closes: W1806, W1807, W1817, W1825, W1828, W1835, W1838, W1844
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: Batuta.tsx 94.0% (47/50), Threads.tsx 100.0% (103/103); survivors justified in the allowlist
