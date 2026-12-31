# Notices as a diary, with the dock

Targets: notices
Durable decisions: none

## The ask

"El diario «Mientras no estabas»" (Pau, 2026-12-31), as in the sketch of the dock he approved: a big title, one line that sums it up, and the day told by hours, with a button for what each thing asks.

## The reading

With the dock, Notices is still today's flat list: a kind, a title and «5 min ago». One reads row by row to know whether anything waits.

## Decision log

### Session 2026-12-31
- Q: in both designs? → A: only with the dock; the usual one stays as it is (assumed, by «el de siempre»)
- Q: does it answer a question there? → A: yes, with the same card as everywhere; the sketch has its two answers in the row (assumed)
- Q: does the card of an absence (V22) go? → A: no: it says it wherever one is; this is the page behind «See notices» (assumed)
- Q: what does «while you were away» mean on the page? → A: what is not read; with all read it says so (assumed)

## Outcomes

- Opening Notices with the dock one reads in a line how many things wait, failed and finished, and below, what happened, by day and hour, the newest first.
- What waits for an answer is answered there.

## Scope boundaries

In: how the page looks with the dock. Out: which notices there are and when they are read (V1 to V21), the usual design, the phone, the Mac's notifications.

## Constraints

- Nothing of today's page is lost: the filter, «Mark all read», «Close its work», the detail, the empty page.
- Hours and days in the language and zone of the person.
- Colour never alone: each row says its kind in words.

## Prior decisions

- What a notice says is `noticeWords`, one place for the Mac and the phone (V14).

## Task breakdown

- the page as a diary
- answering in it

## Verification criteria

- **V30** While the design is the dock, Notices shall group its rows by local day, the newest first, under «Today», «Yesterday» or the weekday and date, each row beginning with its hour; while it is not, the page shall be as V13 and V14 say, with neither days nor hours.
  Proof: src/renderer/notices/diary.test.tsx with the dock the notices are told by day and hour
  Proof: src/renderer/notices/diary.test.tsx the usual design keeps its list
- **V31** While the design is the dock and the notices have been read from main (V29), if some notice is not read, the title shall be «While you were away» and the line under it shall say how many of those not read wait for the person, how many failed and how many finished, leaving out what is zero, each work and each MR counted once by its newest and any other notice by itself, or how many news there are when none is any of the three; with all read, the title shall be «Notices» and the line «You are up to date.», and with none at all the page of today. The filter does not change the count.
  Proof: src/renderer/notices/diary.test.tsx a line sums up what is not read
- **V32** While the design is the dock, each row shall have the mark of its group: what waits (`ask`, `agent`, `idle`, `review`, `comment`, `leave`, `bot`, `auto`, `quota`, and a `pod` told before it falls), what failed (`ci`, `stuck`, `stopped`, `radar`, a `pod` down, a `qa` with failures, and an `ask` in which Claude failed), what finished (`done`, `cipass`, `merged`, any other `qa`) or news (the rest); and a row that opens something (V6) shall say what for: «Answer» for `ask`, `agent`, `idle` and `comment`, «Review» for `review`, `done` and a `qa` that finished, «See why» for what failed, and «Open» for the rest. Pressing it does what V6 says.
  Proof: src/renderer/notices/diary.test.tsx each row says its group and what it opens for
- **V33** While the design is the dock and an agent waits for the person (`needs-you`, also when its turn ended), the newest `ask`, `agent`, `done`, `idle` or `stuck` of its work among the rows shown shall hold the card with which it is answered everywhere (W18), whatever that card has then, and, while it has something, the row shall not repeat the notice's detail; once answered, the card goes. A question of several choices sends to its work, as on the board.
  Proof: src/renderer/notices/diary.test.tsx a question is answered in the diary

## Approach

### Summary

`Notices.tsx` keeps the state and what each row does; with the dock it groups its rows by day, and `diary.ts` says each one's group, its word, its day and the line that sums them up.

### Technical context

React 19, vitest with jsdom. `src/renderer/notices/Notices.tsx`, `src/renderer/notices/diary.ts`, `src/renderer/App.tsx` (passes the works that wait), `src/renderer/styles.css`, `src/preload/i18n-es.ts`.

### The approach

The rows of today become a function that both designs use, with the hour and the button's word only in the diary. The group of a notice is a pure function beside it. The card is `AgentCard`, as the board uses it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| both designs as a diary | the usual one stays as it is |
| reuse the rows of `Back.tsx` | those are one per work now; the diary tells what happened, also twice |

### Risks

| Risk | What catches it |
|---|---|
| an hour near midnight falls in the wrong day | the test has one on each side |
| two cards of the same work | only its newest notice has it; the test has two |

### Validation and rollback

Red first; driven in the app at 1440, 1000 and 760 px, light and dark. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the page as a diary · Closes: V30, V31, V32
  Evidence: notices/diary.test.tsx red, then green; driven in the app · Mutation: tools.ts 100.0% (0/0), diary.ts 100.0% (144/144), automations.ts 100.0% (4/4), away.ts 100.0% (11/11), automation-times.ts 98.4% (61/62), App.tsx 96.0% (24/25), AutomationList.tsx 100.0% (13/13), Automations.tsx 97.6% (122/125), Week.tsx 98.1% (153/156), Notices.tsx 98.9% (93/94); survivors justified in the allowlist
- [x] answering in it · waits on box 1 · Closes: V33
  Evidence: notices/diary.test.tsx red, then green; driven in the app · Mutation: tools.ts 100.0% (0/0), diary.ts 100.0% (144/144), automations.ts 100.0% (4/4), away.ts 100.0% (11/11), automation-times.ts 98.4% (61/62), App.tsx 96.0% (24/25), AutomationList.tsx 100.0% (13/13), Automations.tsx 97.6% (122/125), Week.tsx 98.1% (153/156), Notices.tsx 98.9% (93/94); survivors justified in the allowlist
