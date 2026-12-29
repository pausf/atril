# small-things

Tracker: none
Targets: workspaces
Durable decisions: none

## The ask, verbatim

> Fix these small known faults, each with a test seen red first.

## Outcomes

- A compact refusal is there when the person comes back to that conversation.

## Scope boundaries

In: the compact refusal (Mac and phone); focus on an opened MR; in the phone, a bot's scroll, a subagent's failed step and «Go on» during the plan's limit; a test of `podwatch` that writes into the next one's folder; a repeated id and a repeated heading in the specs.

Out: the Mac's card, that keeps «Go on» during the limit (W1686); how the phone's work chat scrolls.

## Constraints

- No new dependency, no Claude call.

## Prior decisions

- The older of the two W76, that speaks of the strip above the terminal, is gone: it is the earlier wording of the other, with the same proof, and says of the card's place what is no longer true (assumed).

## Task breakdown

- isolate the pods watch's test
- the six faults the person sees

## Verification criteria

- **W1751** When «Compact» under the message box is refused while the person has another work selected, the refusal shall be there (W915) when they select that work again, unless meanwhile its agent started again or a compaction, however it was asked, emptied or lowered its reading; either takes it away too while it is in sight. It shall be on the line under that box, over nothing that can be pressed.
  Proof: src/renderer/chat.test.ts a compact refusal waits for who went elsewhere
  Proof: src/renderer/chat.test.ts a compact refusal is over nothing
  Proof: src/renderer/context.test.ts a refusal goes once the work started again or was compacted
- **W1752** When a test of the pods watch ends with a round in hand, that round shall have ended before its folder goes, so that it writes nothing in the next one's.
  Proof: src/main/podwatch.test.ts nothing of the test before writes into this folder

## Approach

### Summary

Keep each thing where it outlives the screen that showed it, and reuse what the other screen already does.

### The approach

`Workspace` holds `useCompact`, that the line under the box only shows; the phone keeps its refusal with `useTold`. The MR's page focuses its heading when it mounts, that is each time one is opened. A bot's conversation follows its end only from the end. The phone's look adds `until` to a work stopped by the limit, read from its conversation, and its card says `haltWords`. The pods watch's test stops every watch and awaits its round.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| focus in `openMr` and in `openNotice` | the page is not there yet, and the row and J/K would be left out |
| `until` in the wait | the wait is compared with main's before answering (PH9) |

### Risks

| Risk | What catches it |
|---|---|
| reading the conversation at every look | only while a work waits for the limit; PH68's test |

## Checklist

- [x] isolate the pods watch's test · Closes: W1752
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (65/65), podwatch.ts 100.0% (1/1), Happened.tsx 100.0% (8/8), Compact.tsx 100.0% (38/38), Workspace.tsx 100.0% (4/4), context.ts 100.0% (16/16), MrPage.tsx 90.0% (9/10), Answer.tsx 100.0% (18/18), Bot.tsx 100.0% (22/22), Talk.tsx 100.0% (35/35), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] the compact refusal stays · Closes: W1751, PH72
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (65/65), podwatch.ts 100.0% (1/1), Happened.tsx 100.0% (8/8), Compact.tsx 100.0% (38/38), Workspace.tsx 100.0% (4/4), context.ts 100.0% (16/16), MrPage.tsx 90.0% (9/10), Answer.tsx 100.0% (18/18), Bot.tsx 100.0% (22/22), Talk.tsx 100.0% (35/35), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] an opened MR takes the focus · Closes: M107
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (65/65), podwatch.ts 100.0% (1/1), Happened.tsx 100.0% (8/8), Compact.tsx 100.0% (38/38), Workspace.tsx 100.0% (4/4), context.ts 100.0% (16/16), MrPage.tsx 90.0% (9/10), Answer.tsx 100.0% (18/18), Bot.tsx 100.0% (22/22), Talk.tsx 100.0% (35/35), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] the phone: scroll, failed step, limit · Closes: PH68, PH70, PH71
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (65/65), podwatch.ts 100.0% (1/1), Happened.tsx 100.0% (8/8), Compact.tsx 100.0% (38/38), Workspace.tsx 100.0% (4/4), context.ts 100.0% (16/16), MrPage.tsx 90.0% (9/10), Answer.tsx 100.0% (18/18), Bot.tsx 100.0% (22/22), Talk.tsx 100.0% (35/35), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] the repeated id (the earlier W76 is gone) and heading, edited in the specs
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (65/65), podwatch.ts 100.0% (1/1), Happened.tsx 100.0% (8/8), Compact.tsx 100.0% (38/38), Workspace.tsx 100.0% (4/4), context.ts 100.0% (16/16), MrPage.tsx 90.0% (9/10), Answer.tsx 100.0% (18/18), Bot.tsx 100.0% (22/22), Talk.tsx 100.0% (35/35), Team.tsx 100.0% (5/5); survivors justified in the allowlist

## Review findings

- should-fix: a «Reopen» refusal outlived a later reopen: it goes when the agent starts again or the reading drops.
- should-fix: the MR's page took the focus from a dialog or a text field: it leaves it there.
- should-fix: a refusal stayed after a compaction by another way: it goes with the reading, and on the phone also with `working`.
- should-fix: the phone's bot lost the end when the look came before the answer, or from its card: it follows from the press.
- nit: W1752's proof proved nothing run alone: one test holds both halves.
- should-fix: found in the app: that refusal was drawn over the permission's buttons, and now came back each time: it is on the line under the box, small, so that the card keeps its place.
