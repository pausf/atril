# phone-more

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «El riseño más chulo más UX , fácil de navegar etc» · «Adelante con todo me gusta las últimas propuestas que me has hecho. Me encantan tira hacia adelante y para terminar con la parte del móvil.» (Pau, 27 Dec 2026).

## Reading

The last piece of the phone: a third place, «More», with what is looked at now and then (notices, pods, tests, the board, how much of the Claude plan is left), and a new task as a sheet over what one was seeing.

## Decision log

### Session 2026-12-27
- Q: What was drawn? → A: a bar with «Home», «MR», «More» and a round «+» apart; the new task as a sheet with the projects as chips; «More» with three rows, the plan with two bars, and the Mac.
- Q: And «Notices on this phone», with its switch, that was in the drawing? → A: it cannot be: a browser only gives notices to a page with a secure address, and Pau said no to HTTPS. In its place, the list of Atril's notices (assumed; it changes if he takes HTTPS up again).
- Q: Can one act from there? → A: only read: marking the notices as read, and opening the work or the MR they are about (assumed).
- Q: Spec reviewer, 27 Dec, nine findings → A: what PH20 and PH24 already promised stays; «It is done apart» is said by the project's own mode; three columns of the board, without reviews; tests count criteria; the cluster chosen in Atril; the plan is what Atril already read (assumed).

## Scope boundaries

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, its page's styles, the user map.
Lands after `bot-new`.
Out: the logs of a pod, launching tests, moving anything on the board, the security screen; automations.

## Outcomes

From the sofa one sees whether something is down, whether the tests pass and how much of the plan is left, two presses away at most, and asks for a task without leaving where one was.

## Constraints

- What «More» shows is asked for only while it is on screen: `kubectl` runs in the Mac for the pods.
- Nothing about where things are on the Mac (PH5).
- Presses of 44 px, text of 16 px where one writes, 360 px of width.

## Prior decisions

- Each row says its summary: whether it is worth opening is seen before.
- The board uses the same function as the Mac's to say in which column each work is.

## Task breakdown

- The bar with three places and the new task as a sheet.
- «More» with its summaries, the plan and the Mac.
- The three lists and the notices.

## Verification criteria

- **PH24** (amended) While the home, the MRs or «More» are shown, the page shall have at the bottom a bar with «Home», with how many wait for the person, works and bots, «MR» and «More», the one on screen marked as current, and beside it, round and apart, «New task». The MRs and «More» shall be over the home in the phone's history, so that «Home» and the back gesture return to it, and going from one to the other adds no steps. In a conversation, an MR, a bot, the list of PH50, the search or a list of PH66 there shall be none.
  Proof: src/renderer/phone/more.test.tsx three places and a new task
- **PH20** (amended) «New task» shall open, over the screen that is on, a sheet from below with what needs doing, the projects as buttons to pick one, «Look for another repo», that opens the search (PH42) and comes back with the one opened picked, and «Start»; picked beforehand shall be the one the person last picked and did not start with, else that of the work that moved last, in sight. When the project picked gives each work its own folder, it shall say «It is done apart: it does not touch what you have half done.» It shall start as «New task» does in Atril and open its conversation unless the person closed the sheet meanwhile; a refusal shall be told in it in Atril's words, with «In its own folder» when that gets past it. Without the Mac it shall say what PH21 says. What is written shall be there after closing it by the background, by «Cancel», by Escape, by the back gesture or with the page. The focus shall stay inside while it is open and return to «New task».
  Proof: src/renderer/phone/more.test.tsx a task is asked for over what was on screen
  Proof: src/renderer/phone/phone.test.tsx a task is started from the phone
  Proof: src/renderer/phone/more.test.tsx the sheet says that it reads the projects, and is not there without a key
- **PH64** While «More» or its board is on screen, the page shall ask for `more` on entering, on coming back to it and each 30 s, and, in «More», for `pods-count` too, and list «Notices» with how many are unread, «Pods» with how many are well and down, «Tests» with how many criteria pass and fail in the open works, and «Board» with how many works are in progress and in test, each with «Reading…» until it is known and, when it could not be, why in a line; «Your Claude plan» with a bar for now and one for the week, how much is left and when each fills up again, and from when it is if it is not of now; and «Your Mac», with whether it answers. Without a cluster or without tests the row shall say so and not open.
  Proof: src/renderer/phone/more.test.tsx more says how each thing is
  Proof: src/renderer/quota.test.ts when it fills up again is said as near as it is
- **PH65** When a phone asks for `more` or `pods-count`, the system shall answer each part apart, so that one that fails or takes over 15 s leaves the rest: the notices unread; the tests of each work that has them; the column of each open work that is not a review, by the Mac's own function, «Tasks» left out; and the plan as Atril last read it, asking nobody; and in `pods-count`, so that a cluster that does not answer keeps nothing else waiting, the pods by state of the cluster chosen in Atril, else kubectl's current one, else that none is chosen. Two phones at once shall share one reading, and none of the pods shall begin while another goes on.
  Proof: src/main/phone/ops.test.ts more answers part by part
  Proof: src/main/phone/ops.test.ts two phones share one reading, and a cluster that is slow keeps nothing else waiting
- **PH66** When one of the four rows is pressed, the page shall open its list over «More»: the notices, newest first, 50 at most, in the same words as the Mac, with their time, those unread marked, and those shown read on leaving, one that is about an open work, or an MR that is in the list of MRs, opening it, and the rest not pressable; the pods, those down first with their reason and how many times they started again, by namespace; the tests by work, those that fail first, with their words and on what they were tried; the board, «In progress», «Test» and «Completed», as the Mac calls them, one under another with their open works, that open them. Each with «Nothing here» when it is empty and what PH21 says without the Mac.
  Proof: src/renderer/phone/more.test.tsx each list is read, and leads where it can
  Proof: src/main/phone/ops.test.ts the lists go without where things are
  Proof: src/renderer/phone/more.test.tsx a list with nothing says so, and one that could not be read, why

- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find`, `read`, `bot-answer`, `bot-allow`, `team`, `bot`, `bot-say`, `context`, `compact`, `bot-new`, `bot-forget`, `bot-guess`, `more`, `pods-count`, `notices`, `read-notices`, `pods` or `tests`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id, whether it can be used and whether it gives each work its own folder, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/ops.test.ts more answers part by part

## Approach

### Summary

One op for the summary and one for each list that the summary does not carry whole (`notices`, `pods`, `tests`); the board comes from `now` and the columns of `more`. The words of a notice leave `Notices.tsx` for a function in `preload`, used by both. The sheet is a `<dialog>`, the browser's own.

### Technical context

`<dialog>` with `showModal()` holds the focus and Escape; the history step that `useScreen` adds for `fresh` closes it with the back gesture, over the screen in `history.state`. The channels exist: `notices:list`, `notices:markRead`, `pods:clusters`, `pods:list`, `qa:report`. `usage:get` asks Anthropic each time: the plan comes from the last value main pushed, that it keeps.

### The approach

- `ops.ts`: `more`, `notices`, `read-notices`, `pods`, `tests`, with a small `part(promise)` that turns a failure into `{ why }`.
- `columns.ts` moves from `renderer/board` to `preload`, for main to use it.
- `Bar.tsx` with three places; `NewTask.tsx` as a sheet; `More.tsx` and `Lists.tsx`.

### The alternatives it beat

- Everything in `now`: it goes each 3 s, and `kubectl` with it.
- The rows that unfold, as in the prototype: with 60 pods the plan ends up a metre below.

### Risks

- A slow cluster holds the reading: hence each part apart with its limit.

### Validation and rollback

Driven at 390 and 360 px, light and dark, with a fake `kubectl`, one that does not answer, and 40 notices. One revert.

### Complexity deliberately kept

None.

## Review findings

A cold reader, 28 Dec: all the proofs green in their file, six findings and a question, all settled.
- «more says how each thing is» only passed after the others: it leant on the steps they left in the history.
- The mutation meter could not run: a test read a source file without expecting the meter's own copy of it.
- What the tests did not hold, by the meter: held now, or a needless condition gone.
- The sheet did not say that the Mac had stopped answering.
- The board stayed as it was first read while it was on screen.
- A notice about a closed work said the folder of its files.
- Whether `scrollIntoView` gives a promise: it does, in today's Chrome, and choosing a project left the page blank.

Seen in the app: the box of a new task could not be told from the sheet; the pods that are well took a card each; and a cluster that did not answer kept the four rows at «Reading…» for 15 s, so the pods are asked for apart.

## Checklist

- [x] three places and the task as a sheet · Closes: PH20, PH24
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ops.ts 99.1% (222/224), columns.ts 100.0% (5/5), notice-words.ts 100.0% (111/111), pod-words.ts 100.0% (47/47), Notices.tsx 100.0% (1/1), Bar.tsx 100.0% (45/45), Lists.tsx 99.5% (220/221), More.tsx 99.5% (181/182), NewTask.tsx 98.8% (82/83), Phone.tsx 98.1% (106/108), Search.tsx 100.0% (6/6), Pods.tsx 100.0% (2/2), quota.ts 100.0% (34/34); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] «More» with how each thing is · Closes: PH5, PH64, PH65
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ops.ts 99.1% (222/224), columns.ts 100.0% (5/5), notice-words.ts 100.0% (111/111), pod-words.ts 100.0% (47/47), Notices.tsx 100.0% (1/1), Bar.tsx 100.0% (45/45), Lists.tsx 99.5% (220/221), More.tsx 99.5% (181/182), NewTask.tsx 98.8% (82/83), Phone.tsx 98.1% (106/108), Search.tsx 100.0% (6/6), Pods.tsx 100.0% (2/2), quota.ts 100.0% (34/34); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the four lists · Closes: PH66
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: tools.ts 100.0% (0/0), ops.ts 99.1% (222/224), columns.ts 100.0% (5/5), notice-words.ts 100.0% (111/111), pod-words.ts 100.0% (47/47), Notices.tsx 100.0% (1/1), Bar.tsx 100.0% (45/45), Lists.tsx 99.5% (220/221), More.tsx 99.5% (181/182), NewTask.tsx 98.8% (82/83), Phone.tsx 98.1% (106/108), Search.tsx 100.0% (6/6), Pods.tsx 100.0% (2/2), quota.ts 100.0% (34/34); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
