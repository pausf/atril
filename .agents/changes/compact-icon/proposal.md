# compact-icon

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Habría bien un botón para compactar en el chat, mándame 5 bocetos» · «Me gustaría un botón sutil o algo así con icono para no molestar dame 5 bocetos» · «Me gusta en la linea de abajo» (Pau, 27 Dec 2026, to the second of the five drawings).

## Reading

«Compact» is there today as a bar, a number and a button with words, all the time. It becomes one quiet icon at the right end of the line under the message box, on the Mac and on the phone, that only has colour when little room is left.

## Decision log

### Session 2026-12-27
- Q: which of the five? → A: «Me gusta en la linea de abajo»
- Q: does one press compact? → A: no, it opens one line with how full it is and «Compact»: a summary cannot be undone (as drawn; assumed)
- Q: from when does it have colour? → A: from 70 %, the level the rows already use (assumed; as drawn)
- Q: what is at the left of that line on the phone? → A: the model and the effort, to read only, as drawn (assumed)

- Q: (spec-reviewer) W1485 has the context inside the box's border, and the drawing under it: which? → A: under it, as drawn. The border keeps the words, what goes with them, «Add files» and «Send»; W1485 is amended (assumed)
- Q: (spec-reviewer) PH8 carries the model and the effort, and permanent? → A: also `permanent`: the Mac's chip says it instead of the effort (assumed)
- Q: (spec-reviewer) what does the phone say with nothing chosen, or in a work that only reads? → A: what the Mac's chip shows: «Default» with nothing chosen, and nothing in a review, that has no chip. Not its «from its next turn» (assumed)
- Q: (spec-reviewer) and when a question hides the phone's box? → A: the line goes with it (assumed)

## Outcomes

- The line under the message box, outside its border, has the model and the effort at one end and a grey icon at the other.
- Pressing the icon says how full the conversation is and lets the person compact it; the same on the phone.

## Scope boundaries

- In: the selected work's line on the Mac; the conversation of a work on the phone.
- Out: the rows and the cards of «All», that say it from 70 % and 90 % (W914, W1167); changing the model from the phone; what to keep in mind while compacting.

## Constraints

- What «Compact» does and when it refuses is main's (W913). The MCP already has it (`compact_work`, `work_context`).

## Prior decisions

- A secondary action of the chat is a grey icon that takes colour only when it is needed (his taste, 27 Dec 2026).

## Task breakdown

- The icon and its line, for both windows; the phone's two questions to the Mac.

## Verification criteria

- **W1485** (amended) The message box shall hold, inside one border, the text field, what goes with the message, «Add files» and a round button named «Send», disabled while there is neither text but spaces nor files, while it is being sent, while a picture is being saved and while the work is stopped (W204). Under that border, one line shall hold the saved requests, «Turn into a task» in a conversation with the project, the model and the effort, and W1475's icon at its right end. One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
- **W1475** (amended) While a work that is not stopped is selected, the line under the message box shall end in an icon button named «Compact the conversation», with how full it is in its name when there is a reading (W912), in `--sub` below 70 % and in `--you-text` from there.
  Proof: src/renderer/chat.test.ts compacting is always at hand
- **W1708** When that icon is pressed, one line shall open over it with «{n} % full» when there is a reading and «Compact», which does what W913 says: disabled while the agent works, with «when its turn ends» beside it, and while main answers, reading «Compacting…». The line shall close when main has done it, with Escape, that gives the focus back to the icon, on a press outside, and when the focus goes elsewhere; a refusal shall close it and show as W915 says.
  Proof: src/renderer/chat.test.ts compacting is always at hand
  Proof: src/renderer/components/CompactIcon.test.tsx the line opens over the icon and closes by itself
- **W1560** (amended) While a talk is selected, «Turn into a task» shall stand in the line under its message box, beside the model and the effort, and open the dialog of the sidebar's «New task» with that repo and W1558's text. An MR's review on the branch the talk is on shall open its own session, never the talk. Ceiling: one test holds a case per clause and the MR's is main's.
  Proof: src/renderer/talk.test.tsx a project is talked with and a task comes out
  Proof: src/main/talk.test.ts an MR's review is never the talk
- **W1604** (amended) When the window or the column changes size, a chat that was at its end shall stay at it, and one being read further up where it was. Ceiling: jsdom has no layout; the test gives the sizes, and the look is seen in the real app.
  Proof: src/renderer/chat/seen.test.tsx a narrower window keeps the end in sight

And in `spec-mobile.md`: PH5 and PH8 (amended), PH60.

## Approach

### Summary

One component, `CompactIcon`, draws the icon and its line and knows nothing of who asks. `ContextLine` of the Mac and `Under` of the phone give it the reading and what to do.

### The approach

- `components/CompactIcon.tsx`: `{ reading, working, busy, onCompact }`; the line closes when `busy` ends. Classes `ctx-ask`, `ctx-icon`, `ctx-tip`, drawn by each window's stylesheet.
- `effort.ts` keeps the names of models and levels, that both windows use; `Effort.tsx` takes them from there.
- `ops.ts`: `context` is `cost:context`, `compact` is `status:compact`; `now` carries `runs` (`model`, `effort`, `permanent`), and none in a review.
- `Composer` draws the line under its border: the saved requests, then the `tools` it is given.
- The container rule that gave the context a row of its own goes: an icon always fits.

### Alternatives it beat

| Considered | Why it lost |
|---|---|
| The icon inside the box, a ring, by the title, only from 70 % | he chose the line under the box |
| A press that compacts at once | a press by mistake cannot be undone |

### Risks

- Somebody looks for the word «Compact»: the icon has it as its title, and «All» and the rows still say it.

### Validation and rollback

The proofs above, red first; the app driven light and dark, narrow, and the phone at 390 px. Rollback: revert the request.

## Review findings

- nit · always · sticks: an outcome of the workspaces spec still put the context and «Compactar» inside the box. Reworded there.
- nit · always · sticks: W1560 still said «in its message box, in place of the effort». Amended here.

## Checklist

- [x] The icon on the Mac · Closes: W1475, W1485, W1604, W1708
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (44/44), Compact.tsx 100.0% (5/5), CompactIcon.tsx 98.5% (64/65), Composer.tsx 100.0% (6/6), effort.ts 100.0% (63/63), Talk.tsx 97.7% (43/44); survivors justified in the allowlist
- [x] The icon on the phone, and the user map · waits on box 1 · Closes: PH5, PH8, PH60
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (44/44), Compact.tsx 100.0% (5/5), CompactIcon.tsx 98.5% (64/65), Composer.tsx 100.0% (6/6), effort.ts 100.0% (63/63), Talk.tsx 97.7% (43/44); survivors justified in the allowlist
