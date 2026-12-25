# while-away

Tracker: none
Targets: avisos
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## Reading

On coming back to the window, one summary: what finished, what waits for the person, what failed, one button each.

- Built from the events Atril already stores; Claude is not called.
- It shows only after a real absence and only when something changed; dismissing it marks those events as seen.
- It extends today's away card instead of adding a second one.

## Decision log

### Session 2026-12-24
- Q: what is a real absence? → A: the window without the focus for 10 minutes or more, the same time as the card of one work
  (W891) (assumed). If wrong: the constant.
- Q: extend today's card, how? → A: today's card tells one work in full (boxes, commits, questions); this one names the works
  and MRs in one line each, and pressing a work opens it, where today's card tells the rest. Same title, same look (assumed)
- Q: after closing Atril and opening it again? → A: no summary: nobody was collecting events meanwhile (assumed)
- Q: where? → A: over the top right corner of any screen, without taking the focus or stopping anything (assumed). If wrong: CSS.

- Q: (cold review) fourteen points → A: settled above: the state names the row, ties, order, permissions, what «Entendido» marks
  (only what the card showed) and what V6 answers when an MR is gone (assumed)

## Outcomes

- Back after lunch with three works running, the person reads in one place who waits, what failed and what is finished, and
  goes to each with one press.
- A short look at the browser and back says nothing. Nor does an absence in which nothing changed.

## Scope boundaries

**In:** `src/renderer/avisos/Back.tsx` (new) with its test, `Avisos.tsx` (its labels exported), `App.tsx` (one mount),
`styles.css`, `i18n-es.ts`, the user map.

**Out:** any new event or file on disk; anything in main; a summary written by Claude; telling an absence with the window in
front (someone who leaves with Atril in front and the Mac unlocked); changes to W890–W896.

## Constraints

- Notices muted in Ajustes are not stored (V7), so they are not here either.
- Colour only by token; the group is said by its heading, never by colour alone. Below 900 px it fits the window.

## Prior decisions

- 2026-12-24 · The summary reads the stored notices and the works' state now: a notice says that something happened, the state
  says whether it still matters. (assumed)
- 2026-12-24 · Notices of clashes, quota and MRs that only appeared or went away are not summarised: they
  stay in Avisos, one press away. (assumed)

## Task breakdown

- the summary and its way into each work or MR

## Verification criteria

- **V22** When the window gets the focus back 10 minutes or more after losing it, the app shall show, on any screen and without moving the focus, a card titled «Mientras no estabas» with «desde {ago}» (the activity feed's `ago` of the moment it lost the focus) and the rows of V23, made from the notices stored by then, not read, whose `at` is at or after that moment; with less than 10 minutes, or no row, it shall show nothing. With the card still open, a new absence of 10 minutes shall add its notices and keep the first «desde».
  Proof: src/renderer/avisos/back.test.tsx a long absence is summed up on coming back
- **V23** The card shall group its rows under «Te esperan», «Ha fallado» and «Ha terminado», in that order, each with its number and only when it has rows. A work (its state as the sidebar says it, W313) with any notice of kind `ask`, `agent`, `done`, `idle`, `stuck`, `stopped` or `qa` in the card shall have one row at most, by the first of these that holds now: `needs-you` → «Te esperan», «Te pide permiso» when one of its notices is a permission (W1196), else «Te pregunta algo»; `stopped` → «Ha fallado», «Se ha parado»; its last `qa` notice with `f` above 0 → «Ha fallado», «{f} fallan» («1 falla»); `working` with a `stuck` notice → «Ha fallado», «Atascado»; `done` or `idle` → «Ha terminado», «Ha terminado su turno», or «QA terminada» when its only notice is `qa`; else none. An MR (its `url`) shall have one, by its last notice of the kinds `review` and `comment` → «Te esperan»; `ci` → «Ha fallado»; `cipass` and `merged` → «Ha terminado», said with Avisos' label for that kind; of two at the same moment, the first in that order. A work that is gone, and the kinds `radar`, `quota`, `following`, `opened`, `closed` and `gone`, shall give no row. Within a group the one with the newest notice goes first. «Last» and «only» are said of the card's notices. The heading's number counts every row of the group. Past 6 rows, the card shall show the first 6 and «y {n} más». One test holds a case per clause.
  Proof: src/renderer/avisos/back.test.tsx each work and MR has one row, by how it is now
- **V24** When a row is pressed, the app shall open its work — or its QA, when the row speaks of QA — or its MR as V6 does, and mark read that work's or MR's notices in the card; when V6 has something to say instead («Esta MR ya no está en la lista»), the card shall say it and mark nothing. A row shall stay while its notices are unread and V23 gives it one: read in Avisos, answered, or its work opened by any other way, which marks its row's notices read as pressing it does, it goes; the card goes with its last row. «Entendido» shall mark read the notices of every row, those past the sixth too, and close it; «Ver avisos» («y {n} más» too) shall open Avisos and close it, marking nothing; Escape in the card shall close it the same way. When it goes with the focus in it, the focus shall go to the current screen's button in the rail.
  Proof: src/renderer/avisos/back.test.tsx a row opens its work and understood marks all as read
- **V18** (amended) When Atril adds an `ask`, `done`, `idle` or `stuck` notice for a workspace that already has an unread `ask`, `done`, `idle`, `stuck` or legacy `agent` notice, it shall replace that notice (new kind, title, detail and time, unread, moved to the top) instead of adding another, so a workspace never holds more than one unread agent notice. An `idle` that replaces an `ask`, or an `idle` that did, shall keep its detail.
  Proof: src/main/avisos.test.ts one unread agent notice per workspace
- **V25** The card shall stay inside the window at 900 × 600, take at most 70 % of the window's height and scroll inside itself, and each row shall be one button named by its work or MR and what happened. It shall go under any dialog, be reached by keyboard before the screen's own controls, and be told to a screen reader when it shows. Ceiling: the test reads the stylesheet; the size is seen in the real app.
  Proof: src/renderer/avisos/back.test.tsx the card fits a small window

## Approach

### Summary

A hook notes when the window loses the focus and, on its return, keeps the unread notices since then; a component turns them,
with the works' states, into rows. All in the window.

### Technical context

`useAvisos` already holds the notices live, `useAgentStates` the states, and `openAviso` in `App.tsx` the ways in (V6).
`seen(id)` (V21) marks a work's notices read when it is opened, so the card keeps only which notices it was made
from and reads them from the list as it is: one replaced by a newer one (V18 keeps its id) shows the newer.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A summary built in main, with commits and boxes of every work | Git for each work on every return; the card of one work already tells that on opening it |
| A screen or a dialog | It stops the person; what waits is one press away already |

### Risks

| Risk | What catches it |
|---|---|
| A notice stored just after the return is in no summary | It happens in front of the person: the sidebar, «Qué me toca» and Avisos show it (accepted) |
| Two cards at once | The card of one work shows only on opening a work, below the header; this one floats, and opening the work marks its row's notices read, which drops it |

### Validation and rollback

jsdom tests, then the real app at 1240 and 900 in both themes. One revert; nothing migrates.

## Checklist

- [x] the summary on coming back, its rows and its ways in · Closes: V22, V23, V24, V25
  Evidence: back.test.tsx, avisos.test.ts green; driven in the real app at 1240 and 900 px, both themes · Mutation: Back.tsx 95.9% (258/269, floor 80), one covered after the run and the rest in the allowlist; Avisos.tsx 100% (29/29), avisos.ts 100% (19/19), App.tsx 100% (8/8)

## Review findings

A cold reviewer read cf27e71 on 2026-12-24; six findings, all fixed:

1. blocks · always · sticks: the class `.back` was already the way back of the MR page and of focus mode → `.sumup`, and the test refuses a bare `.back` rule.
2. should-fix · sometimes · sticks: the card showed over an open dialog → under it, and mounted before the screen.
3. should-fix · sometimes · sticks: a stopped or QA row stayed when its work was opened from the sidebar → opening it by any way marks the row's notices read.
4. should-fix · rare · sticks: QA, merged, listed MR and «past the sixth» had no test that failed → pressed one by one.
5. should-fix · sometimes · sticks: the reminder erased that the wait was a permission → it keeps the question's words (V18).
6. should-fix · always · sticks: nothing told a screen reader, and the focus was lost → a live region, Escape, and the focus to the rail.

From the mutation run: nothing said that the card leaves the focus where it was, that a screen reader hears it, that only Escape closes it, or that «Entendido» closes when the notices cannot be marked. All four have their test now.

While recording it: the recorder read the real `~/.claude` of whoever records, so Skills showed it. It starts from an empty one now (W1138).
