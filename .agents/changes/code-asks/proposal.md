# Pointing at the code

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> aparte molaria que cuando vea el c odigo pueda verni señalando linea cosas que nome gusten si quieres mostrtralo ene l boceto

> pero la nota que se auna peti a la IA ehh

> me gusta mucho desarolla todo esto

## Reading

Second of the seven landings of the sketch he approved. In the panel's Code, pressing a line, or dragging over several, opens a box there to ask Claude for something about them. It is a request and not a comment: it goes to the agent, and the answer comes in the conversation.

## Decision log

### Session 2026-12-26
- Q: what becomes of W1503, where «+» put `path:line` in the message box? → A: the box under the line takes its place; it does the same with fewer steps, and can be kept (assumed)
- Q: does «Ask Claude» in the box send the kept ones too? → A: no, only the one being written; the bar at the foot sends the kept ones, all in one message (assumed)
- Q: do kept requests outlive closing Atril? → A: no, as the text in the message box; they do outlive another file, tab or work (assumed)
- Q: a kept request whose lines have changed since? → A: it keeps the code it was written on, which is what the agent gets, and shows under the line with that number; with none, only in the bar's list (assumed)
- Q: the quoted code, how long? → A: whole, in a fence: the message is pasted, not typed, and the agent reads it as written. Past 2,000 characters it is cut and says so (assumed)
- Q: asking while the agent waits for an answer? → A: nothing is sent from the code until it has it: main would step over a permission to write (assumed)
- Q: (spec-reviewer) a ready-made request with words already written? → A: the three show only while the box is empty (assumed)
- Q: (spec-reviewer) «+» on another line or file with words in the box? → A: there is one box per work: it moves there with its words, as in the MR (M75) (assumed)
- Q: (spec-reviewer) when is the code quoted taken? → A: when the lines are pointed at, and kept with the words: the agent gets what the person saw (assumed)
- Q: (spec-reviewer) «Cambiar» with the box in use? → A: it takes the request back into the box, so it waits until the box is empty; from there it is a request being written like any other (assumed)
- Q: (spec-reviewer) a kept one whose file or line is not on screen? → A: the bar lists them all, so none is sent unseen (assumed)

## Outcomes

- Pointing at a line and pressing «Hazlo más simple» is two presses, and Claude knows which line and what it says.
- Several things seen in one reading go in one message.
- Nothing written is lost by looking at another file.

## Scope boundaries

In: the panel's Code (W1496), its three widths and the twelve themes; mouse and keyboard.

Out: a removed line (the agent's file no longer has it); the MR's code, which has its own (M75–M77); a request on a whole file; keeping them after Atril closes; showing in the chat which lines a message was about other than by its text.

## Constraints

- The words and the code reach the agent through `status.compose` (W204), which pastes and strips control characters; no new door in main.
- One press sends once: what is on its way cannot be sent again.
- No new colour token.

## Prior decisions

- A request about code is a message like any other: it shows in the conversation as sent (W1474) and goes through the message box's own door. (2026-12-26, assumed)
- Kept requests live in the window's memory, by work, outside the panel. Ceiling: they go when Atril closes; on disk with the message box's text the day either is lost by somebody. (2026-12-26, assumed)

## Task breakdown

- Point at lines and write there
- Send one: words, or one of the three ready ones
- Keep several and send them together

## Verification criteria

- **W1503** (amended) When the person presses «+» on a line that is not a removed one, the panel's Code shall mark that line and open under it a box that says the file's name and the line, with the focus in it; pressing another with ⇧, or dragging from a «+» or a number to another line, shall take all between them, whichever way, removed ones aside, and leave the box under the last. Lines folded between them shall be taken too. Escape, or «Cancelar», shall close it, asking first when there are words in it; whenever the box or a kept request goes with the focus in it, the focus shall go back to its line, or to the bar when the line is not on screen. The file written again under the box shall leave the person writing where they were, and what is asked, kept too, shall go with its lines to the nearest place that says the same; where none does, it shall stay at its number. A work has one box: pointing at another line, in this file or another, shall move it there with its words. Another file, tab or work on screen shall leave it where it was. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx a line takes a request
  Proof: src/renderer/code/asks.test.tsx escape in the box is not the drawer’s
  Proof: src/renderer/code/asks.test.tsx the code written again leaves the person writing
- **W1601** While it has no words, the box shall have «Explícame esto», «Hazlo más simple» and «Quítalo», which send those words at once; and always «Pedírselo a Claude» (also ⌘↩), which sends what is written and is disabled without words. What is sent shall be one message, `{path}:{n}` or `{path}:{a}-{b}`, the code as it was when pointed at, in a fence longer than any run of backticks in it, cut at 2,000 characters with «…», and the words. It shall show in the conversation as W1474 says, there and in the messages already said with the code between fences drawn as code, the box shall close once main accepts it, with «Enviado a Claude» at the foot until another line is pointed at, and with an error stay with its words and the reason; meanwhile nothing in the box can be pressed again, nor the box closed or moved. What is sent shows under everything said, the end of the turn too. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx a request goes to the agent with its lines
  Proof: src/renderer/code/asks.test.tsx a request that does not go stays
  Proof: src/renderer/code/asks.test.tsx a long piece of code goes cut
  Proof: src/renderer/chat/seen.test.tsx the end says how long, how many files and steps
- **W1602** «Añadir otra» shall keep the request under its lines, with the line, its words, «Cambiar» (which takes it back into the box, and is disabled while the box has words) and «Quitar», and close the box; a folded stretch that holds one shall be unfolded. While there are kept ones, of any file of the work, a bar at the foot of the panel shall say how many, list them all on a press with file, line, words and «Quitar», and its button, «Pedírselo a Claude» or «Pedirle las {n} a Claude», shall send them all as one message, each as W1601 writes it, numbered when they are more than one, in the order they were kept. While they are on their way they cannot be changed, removed nor sent again, also after leaving the tab and coming back; accepted, those sent shall go, and one kept meanwhile shall stay; refused, all shall stay with the reason in the bar, also while something else is written. Each file's tab shall say how many it holds. They shall stay when the file, the tab or the work changes, and one whose line or file is not there any more shall be only in the bar's list; the box being written, at the end of the code. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx several requests go together
- **W1603** If the agent waits for a permission or an answer, or main refuses because the work is stopped, when the box or the bar are asked to send, then nothing shall be sent, the words shall stay, and it shall say why, with «Volver a abrir» when it is stopped. Pointing, writing and keeping shall go on meanwhile. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code/asks.test.tsx nothing is sent to an agent that cannot take it

## Approach

### Summary

A small store by work holds the box being written and the kept requests; `Code.tsx` draws them between its lines; sending is `status.compose`, with the chat told as the message box tells it.

### Technical context

`src/renderer/code/Code.tsx` (rows, one delegated click, arrows), `App.tsx` (`onSay`, which goes), `Composer.tsx` (`addToMessage`, which goes if nobody else uses it), `Workspace.tsx` (`onSending`, W1474), `status.compose` in main, unchanged. Tests in jsdom with `mockApi`; layout and dragging in the real app.

### The approach

1. `src/renderer/code/asks.ts`: `messageOf(asks)`, pure; `useAsks(workspaceId)`, on a `Map` at module level read with `useSyncExternalStore`: `{ open: Ask | null, kept: Ask[], sending: ids }`. An `Ask` is `{ id, path, from, to, code, words }`.
2. `Code.tsx`: a pick is the numbers of two lines of the new file, so folding does not matter to it; a stretch folded inside the pick unfolds. Dragging: `pointerdown` on the gutter, `pointerover` on the rows while the button is down, both delegated. The text of the lines stays selectable.
3. `src/renderer/code/AskBox.tsx`: the box, a kept one and the bar.
4. `onSending` moves from `Workspace.tsx` to where both can call it: a map by work, as the message box's own `addToMessage`, which goes.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep putting `path:line` in the message box | One line at a time, no code quoted, and the words end far from the line |
| The MR's `LineBox` and `pickOf` for both | They live on hunks and on a forge; what is shared is one fence, which is taken from there |
| Sending each kept request as its own message | The agent would start on the first and take the rest as interruptions |

### Risks

| Risk | What catches it |
|---|---|
| The file is written again under an open box | The box is held by numbers and words, not by the lines read; a test gives new lines while it is open |
| Dragging selects text or moves the panel | The drive in the real app, at the three widths |
| A message sent twice | A test presses twice while main has not answered |

### Validation and rollback

`pnpm check`, mutation on the touched files, a drive in the real app in both themes. One revert.

### Complexity deliberately kept

The store outside React: the panel's Code goes away with its tab, and the words must not.

## Spec review

One cold spec-reviewer, eight findings, all settled above: what happens to an agent that waits (W1603), the ready-made ones with words (W1601), the one box that moves (W1503), «Cambiar», a request out of sight, what is on its way (W1602), when the code is taken (W1601), and the box that closed W1603 too early.

## Review findings

One cold work-reviewer: every proof passed; six findings, all fixed, each with its test seen red first (the last one by writing it into the contract).

- blocks · rare · sticks: Escape closed the box while its request was on its way, and a refusal had nowhere to say so: the words were lost (W1601)
- should-fix · sometimes · sticks: the agent writing the file drew the box again and whoever was writing lost the focus (W1503)
- should-fix · always · sticks: «Cambiar» and «Quitar» left the focus nowhere (W1503)
- should-fix · sometimes · sticks: a fence with its language made the words between two of them code (W1601)
- nit · sometimes · sticks: writing something else took away the reason in the bar (W1602)
- nit · always · sticks: what is sent going under the end of the turn was not in the contract (W1601)

## Checklist

- [x] point at lines and write there · Closes: W1503
  Evidence: whole unit project 1087 passed on main, then 56 of the code and chat tests with the last cases; driven in the real app at two widths and both themes, reading back what reached the agent's terminal · Mutation: Chat.tsx 100.0% (37/37), AskBox.tsx 100.0% (154/154), Code.tsx 99.2% (253/255), asks.ts 98.6% (140/142), FlowPanel.tsx 100.0% (7/7), Workspace.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] send one, by words or ready made · waits on box 1 · Closes: W1601
  Evidence: whole unit project 1087 passed on main, then 56 of the code and chat tests with the last cases; driven in the real app at two widths and both themes, reading back what reached the agent's terminal · Mutation: Chat.tsx 100.0% (37/37), AskBox.tsx 100.0% (154/154), Code.tsx 99.2% (253/255), asks.ts 98.6% (140/142), FlowPanel.tsx 100.0% (7/7), Workspace.tsx 100.0% (3/3); survivors justified in the allowlist
- [x] keep several and send them together · waits on box 2 · Closes: W1602, W1603
  Evidence: whole unit project 1087 passed on main, then 56 of the code and chat tests with the last cases; driven in the real app at two widths and both themes, reading back what reached the agent's terminal · Mutation: Chat.tsx 100.0% (37/37), AskBox.tsx 100.0% (154/154), Code.tsx 99.2% (253/255), asks.ts 98.6% (140/142), FlowPanel.tsx 100.0% (7/7), Workspace.tsx 100.0% (3/3); survivors justified in the allowlist
