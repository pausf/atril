# loose-ends

Tracker: none
Targets: notices, mr, mobile, workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Three loose ends: a notice clicked before the lists load says the MR is gone; on the phone, what arrives while one reads further up moves the view; the card offers «Sigue» while Claude's limit lasts.

## Reading

Each thing says what is true now: not loaded is not gone, the place one reads at stays, and going on is offered when it can work.

## Decision log

### Session 2026-12-29
- Q: Wait on Notices or go to the MR screen? → A: the MR screen: it already says it is loading and what each forge failed at, and opens the MR once listed (assumed).
- Q: The MR is not there and a forge failed? → A: not «gone»: the screen's own problem says what failed (assumed).
- Q: Where does the card learn when the plan refills? → A: from the same line of the conversation that the chat and the phone read (assumed).
- Q: The phone's card outside the conversation offered it too → A: it takes the same rule (assumed).
- Q: The grey line under «En cola» has no subject → A: the sentence said on its own gets one, «Lo que empieces sigue solo…», wherever it stands with no card; the «Automático» card keeps its words.
- Q: `small-things` gave the phone its own `until` → A: one source, the wait's, that also serves the Mac; main computes it the same way at each reading, so PH9's comparison holds (assumed).

## Scope boundaries

In: `src/renderer/{inbox/ModePicker.tsx,App.tsx,mr/MrScreen.tsx,mr/useMrs.ts}`, `src/renderer/phone/{Talk,Answer}.tsx`, `src/renderer/components/AgentCard.tsx`, `src/renderer/chat/{Happened,Event}.tsx`, `src/main/stop.ts`, `src/preload/{api,i18n-es}.ts`.
Out: the bots' conversation on the phone; going on by itself when the plan refills.

## Outcomes

A notice leads where it says, a person reading keeps their place, and no button offers what cannot work yet.

## Constraints

- No new call to Claude and no new dependency.

## Prior decisions

- The reset time is the transcript's (W1677), not the quota's: one rule for the chat, the phone and the card.

## Task breakdown

- A notice before the lists.
- The place in the phone's conversation.
- Going on while the limit lasts.

## Verification criteria

- **V6** (amended) Opening a notice shall mark it read and: for `review`, `comment`, `ci`, `cipass`, `following` and `opened`, open its MR page (M43) when the MR is in the latest listing (held app-wide, M9), say «Esta MR ya no está en la lista» when a listing that no forge failed in does not have it, and otherwise go to the MR screen, that opens the page once it is listed (M108); for `merged`, `closed` and `gone`, open the MR in its forge; for `ask`, `done`, `idle`, `stopped`, `qa`, `radar` and the stored legacy `agent`, open its workspace (for `qa`, its QA screen; for `radar`, the first of the two), or say «Ese trabajo ya no está» when it is gone; for `quota`, open nothing beyond marking it read.
  Proof: src/renderer/notices/notices.test.ts a notice opens what it is about
  Proof: src/renderer/notices/notices.test.ts merged, closed and gone open the forge
  Proof: src/renderer/notices/notices.test.ts a notice clicked before the lists waits for them
- **M108** While the MR screen is asked to open an MR, it shall say that the lists are loading until they come and then open it; when they come from every forge without it, «This MR is no longer in the list»; when a forge failed, that forge's problem and nothing about the MR being gone; and when the lists cannot be read at all, that they could not, with «Check again».
  Proof: src/renderer/notices/notices.test.ts a notice clicked before the lists waits for them
- **PH73** While the person reads further than 80 px from the end of a conversation, what arrives shall leave their place where it was; at the end, it shall scroll into view; and «Earlier messages» shall keep what was on screen where it was.
  Proof: src/renderer/phone/phone.test.tsx what is seen of a conversation is what it says
- **W1686** (amended) The card of such a wait shall head with W1684's text in the person's language, with «Iniciar sesión» for `login`, which opens the Terminal, and says why when it does not open, and «Sigue» for the others, except as W1780 says; in a row of the sidebar it says it in one short line.
  Proof: src/renderer/components/agentcard.test.tsx a card says that Claude failed and what to do
- **W1780** While a wait of a `limit` has a time the plan refills at that is yet to come, the card shall not offer «Sigue» and shall say when it can go on, as W1677 does; once that time passes it shall offer it, with no new reading.
  Proof: src/renderer/components/agentcard.test.tsx a limit offers to go on only once the plan refills
- **W1781** For a wait of a `limit`, main shall give as `until` the time of the last `limit` of the work's conversation, and none when it has no such time.
  Proof: src/main/stop.test.ts a limit says when the plan refills
- **PH68** (amended) While a wait has one of W1684's `why`, the phone shall say W1684's words, with «Go on», or for `login` that it is signed in from Atril, on the Mac; and in a conversation that ends with that event (PH67) only the event's card shall say it. While W1780 holds, it shall have no «Go on», and say instead W1677's words with when it refills.
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
  Proof: src/renderer/phone/phone.test.tsx a work stopped by the limit is not told to go on
  Proof: src/main/phone/ops.test.ts a work stopped by the limit says until when
- **W1733** (amended) Where a start is automatic with no mode control (the phone's New task sheet, «Empezar» of a queued idea, the one-click Start of a task and of the board) and in the tour, Atril shall say that what is started goes on alone and asks before it pushes, opens a request or merges: «Lo que empieces sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar» as a grey line or a tooltip, or the tour's own sentence; the «Automático» card, whose title names it, keeps «Sigue solo con las respuestas recomendadas; te pregunta antes de subir, abrir una petición o fusionar».
  Proof: src/renderer/phone/more.test.tsx a task is asked for over what was on screen
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the queue and queues an idea
  Proof: src/renderer/inbox/projects.test.tsx each row says its project or asks for it
  Proof: src/renderer/board/board.test.tsx each step does what it says
  Proof: src/renderer/tutorial.test.ts the tour says what a start does
  Proof: src/renderer/inbox/mode.test.ts the start dialogs offer manual or automatic

## Approach

### Summary

Three small conditions where the decision is already made.

### Technical context

`MrScreen` already opens `openUrl` once listed. `refills` (W1677) is the rule; the wait lacked the time it reads, and `waitWithStop` is the one door every reader of a wait goes through. The box scrolls by itself when something is added under what is seen.

### The approach

- `openNotice` says «gone» only of a listing with no errors.
- `Talk` moves the box only when it follows the end, or when messages were put above.
- `waitWithStop` adds `until` from `chatPage`; the card and the phone's `TurnEnd` ask `refills`, and `small-things`'s own `until` for the phone goes.

### The alternatives it beat

- Keeping the click waiting on Notices: a second «loading» and «failed» to write.
- Measuring a message to hold the place: more code than not touching the scroll.
- The quota's `resetsAt`: another rule than the chat's, and which window ran out is not said by it.

### Risks

- A wait of a `limit` reads the end of the transcript each time it is asked for.

### Validation and rollback

The tests below; one revert.

### Complexity deliberately kept

The timer of `useRefill`: nothing else redraws the card when the time comes.

## Checklist

- [x] a notice before the lists · Closes: V6, M108
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (42/42), stop.ts 95.8% (23/24), App.tsx 93.3% (14/15), Event.tsx 100.0% (1/1), Happened.tsx 100.0% (8/8), AgentCard.tsx 100.0% (26/26), ModePicker.tsx 100.0% (5/5), MrScreen.tsx 95.6% (43/45), useMrs.tsx 100.0% (2/2), Answer.tsx 100.0% (1/1), Talk.tsx 94.1% (16/17); survivors justified in the allowlist
- [x] the place in the phone's conversation · Closes: PH73
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (42/42), stop.ts 95.8% (23/24), App.tsx 93.3% (14/15), Event.tsx 100.0% (1/1), Happened.tsx 100.0% (8/8), AgentCard.tsx 100.0% (26/26), ModePicker.tsx 100.0% (5/5), MrScreen.tsx 95.6% (43/45), useMrs.tsx 100.0% (2/2), Answer.tsx 100.0% (1/1), Talk.tsx 94.1% (16/17); survivors justified in the allowlist
- [x] going on only once the plan refills · Closes: W1686, W1780, W1781, PH68
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (42/42), stop.ts 95.8% (23/24), App.tsx 93.3% (14/15), Event.tsx 100.0% (1/1), Happened.tsx 100.0% (8/8), AgentCard.tsx 100.0% (26/26), ModePicker.tsx 100.0% (5/5), MrScreen.tsx 95.6% (43/45), useMrs.tsx 100.0% (2/2), Answer.tsx 100.0% (1/1), Talk.tsx 94.1% (16/17); survivors justified in the allowlist
- [x] the sentence on its own has a subject · Closes: W1733
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (42/42), stop.ts 95.8% (23/24), App.tsx 93.3% (14/15), Event.tsx 100.0% (1/1), Happened.tsx 100.0% (8/8), AgentCard.tsx 100.0% (26/26), ModePicker.tsx 100.0% (5/5), MrScreen.tsx 95.6% (43/45), useMrs.tsx 100.0% (2/2), Answer.tsx 100.0% (1/1), Talk.tsx 94.1% (16/17); survivors justified in the allowlist

## Review findings

1. «Go on» did not come back when the plan refilled, unless something else drew the card: `useRefill` keeps the time and not a flag. Seen in the app too.
2. Earlier messages pressed from under 80 px of the end lost the place: the distance is read to the pixel.
