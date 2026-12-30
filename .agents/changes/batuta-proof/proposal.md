# batuta-proof

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Que cosa mejorarías de la batuta si quieres mira en internet necesidades o cosas que libretto pueda necesitar en este diseño

> Si, pero no modifique el diseño que tenemos

> Falta en esto alguna manera de ver los cambios que está habiendo en el código, ¿sabes?

## Reading

Five improvements were offered and taken, on one condition: Batuta's design stays. This change is the first three (room for what needs the person, the plan before code, «finished» with its proof) with the count of changed lines that was already agreed. Clashes, the order to merge and leaving the plan come in the next ones.

## Decision log

### Session 2026-12-30
- Q: the five, in that order? → A: «Si, pero no modifique el diseño que tenemos»: they go inside the cards there are; no strip, no panel, no column folded to a strip, and the top bar stays
- Q: then what is «room for what needs you»? → A: only where the columns do not fit: those where nobody needs the person go down to 150 px before anything scrolls (assumed); if wrong: only W1803 goes back
- Q: who writes the plan's lines? → A: nobody new: they are read from the proposal Libretto wrote, no question to Claude (assumed)
- Q: is the code read inside Batuta? → A: no, in Work, in the panel that does it already (assumed, 2026-12-29)

## Outcomes

- With five projects and a bot's conversation open in a 1440 px window, the five columns are whole while three of them at most need me.
- When a work asks before it writes code, I read on its card what it will do, what it will not and how much there is to check, and I answer there.
- When a work finishes, its card says how much of what it promised has proof and what the reviewer found, before I open it.
- Each work says how many lines it has changed, and a press shows them.

## Scope boundaries

In: the cards and the columns of Batuta on the Mac. Out: clashes and the order to merge, leaving the plan, accepting a work from Batuta, «Lo importante», the phone, what `AgentCard` shows, any change of what is where.

## Constraints

- No new question to Claude and no new channel in main: `flow.docs`, `flow.review` and `code.list` answer already.
- A work is read again only when its state or its step changes, but for its code, which goes as in the panel (W1496).
- What could not be read is not shown, never as a zero.

## Prior decisions

- **What Batuta gains goes inside the cards it has**, 2026-12-30, the user: «no modifique el diseño que tenemos».
- **Batuta shows how much code has changed; it is read in Work** (assumed), 2026-12-29.
- **Libretto's documents do not count as code**, as in the panel (W1493).

## Task breakdown

- The count of changed lines, with its press.
- The plan before code.
- «Finished» with its proof.
- The columns that give way.

## Verification criteria

- **W1803** (amended) Batuta shall show one column for each project with a work not merged, in the sidebar's order (W1452), headed by the project's name, and in it its works in order; the sidebar shall not be beside it. Columns shall share the width and never be narrower than 220 px, or 150 px for one with no work in `needs-you`: past that they scroll sideways inside the section. Ceiling: the test reads the widths in `styles.css`; the photos at 900 px show the scroll.
  Proof: src/renderer/batuta/batuta.test.tsx every project with work in progress has its column
- **W1819** While a work on Batuta has changed files (W1493), it shall show a button with the lines added and removed in all of them, «+{added} −{removed}», named «See its changes: {n} files, {added} lines added and {removed} removed» for a screen reader; it shall follow the changes as the panel does (W1496). With none, or before the first answer, there shall be no button; when a later reading is refused, the last count shall stay. Ceiling: one test holds a case per clause; a git that fails answers with no files, as the panel has it (W1493).
  Proof: src/renderer/batuta/batuta-proof.test.tsx a work says how much code it has changed
- **W1820** When that button is pressed, Atril shall open the work in Work as its name does (W1804), with the «Code» tab of its right panel open (W1496), on the file that panel chooses (W1497).
  Proof: src/renderer/batuta/batuta-proof.test.tsx the changes open in the work
- **W1825** While a work's wait has `stop` (W870), its card shall show, between its step and the question, what the change's documents say: «It will» with the first two items or, without a list, the first paragraph of «Outcomes»; «It will not» with what follows «Out:» in «Scope boundaries», up to the end of its paragraph or of the list item that holds it; and «{n} things to check · {m} parts» with the criteria of `proposal.md` and of every `spec-*.md` beside it, and the boxes of its «Checklist». Each of the first two shall take two lines at most, whole in its `title`; one that the document does not have shall not be there, and with no document, nothing. The marks of the text (`**`, backticks) shall not be seen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/plan.test.ts the plan is read from the proposal
  Proof: src/renderer/batuta/batuta-proof.test.tsx before code the card says the plan
- **W1826** While a work is `done`, or `needs-you` with every point closed, and `flow.review` answers a review whose commit was not accepted (W1447), its card shall show «{n} of {m} parts with proof» as W1444 counts them; «Not finished: {k}» when some is open; when the change is landed and has findings, «The reviewer found {n}, {k} still open», counting as open those of `findingsOf` that say `stopped` or `not-ours`, or «The reviewer found {n}, all settled»; and «Review», that opens the work in Work. With no review, nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-proof.test.tsx finished comes with its proof
- **W1827** The plan and the review shall be read once when W1825 or W1826 begins to apply and again when the work's step, its state or its question changes; an answer that comes after they stopped applying shall not be shown, and one that fails shall show nothing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-proof.test.tsx it is read when it matters and not again

## Approach

### Summary

Three small pieces inside `Work` of `Batuta.tsx`, each with its reading, and one rule of CSS.

### Technical context

`useCode` reads the changed files; `window.atril.flow.review` and `flow.docs` answer for any work; `ReviewCard.tsx` holds the counting of W1444 and `findingsOf`. Blast radius: `src/renderer/batuta/Batuta.tsx`, `AgentCard.tsx` only to tell who holds it whether the question it shows is a stop, new `Changed.tsx`, `PlanCard.tsx`, `plan.ts` and `Proof.tsx` beside it, `ReviewCard.tsx` only to export what is shared, `App.tsx` to open a work on its code, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The approach

`plan.ts` is a pure function from the text of the proposal to `{ will, wont, checks, parts }`, a reader of its own beside `findings.ts` and `assumed.ts`, which read the same documents in the window: main's `sections` cannot be imported there (it lives with `node:fs`). A criterion is a list item that begins with a bold or bracketed id, as `listedCriteria` of main has it. The columns become a flex row: equal while they fit, with a minimum of 220 or 150 px each. The threads measure the columns as they do now.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A strip with clashes and the order under the columns | it changes the design the user keeps |
| Calm projects folded to strips | the same |
| Claude sums up the plan | spends quota and may say what the contract does not |

### Risks

| Risk | What catches it |
|---|---|
| The card grows too tall with the plan and the question | two lines at most each; the photo with a real question at 1440 × 864 |
| Many works mean many readings | once each and only while they apply (W1827); the code from main's memory (`flow/quiet.ts`) |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440, 1280 and 900 px in both themes, with a bot's conversation open, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [x] the changed lines and the columns that give way · Closes: W1803, W1819, W1820
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 88.9% (8/9), Batuta.tsx 96.6% (56/58), Changed.tsx 100.0% (16/16), PlanCard.tsx 100.0% (71/71), Proof.tsx 100.0% (60/60), plan.ts 98.1% (104/106), AgentCard.tsx 93.9% (46/49), ReviewCard.tsx 100.0% (4/4); survivors justified in the allowlist
- [x] the plan before code and finished with its proof · Closes: W1825, W1826, W1827
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 88.9% (8/9), Batuta.tsx 96.6% (56/58), Changed.tsx 100.0% (16/16), PlanCard.tsx 100.0% (71/71), Proof.tsx 100.0% (60/60), plan.ts 98.1% (104/106), AgentCard.tsx 93.9% (46/49), ReviewCard.tsx 100.0% (4/4); survivors justified in the allowlist
