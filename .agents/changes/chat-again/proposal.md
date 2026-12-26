# Copy, quote and write again from the conversation

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

> me gusta mucho desarolla todo esto

## Reading

From «taking things out» and «talking easily» of the approved chat sketch, what is done on a message already said. Today an answer is copied by dragging over it, which takes the drawing and not its Markdown; quoting it is done by hand; and a message that was nearly right is typed again.

## Decision log

### Session 2026-12-26
- Q: a menu over the message, a bar that floats over a selection, or buttons under it? → A: small buttons under it, shown on hover and on focus, as «Volver aquí» is today; a floating bar cannot be reached with the keyboard (assumed)
- Q: words or drawings on the buttons? → A: drawings, with their name on hover and for a screen reader, in the free space: under an answer in the gap there is, and beside the person's bubble at its left, where «Volver aquí» is not (assumed)
- Q: quote what? → A: what is selected in that message, or the whole of it (assumed)
- Q: does writing again undo what came after? → A: no: that is «Volver aquí» (W1542). It only brings the words and the files back to the box (assumed)
- Q: is what the box holds lost? → A: never: what comes goes after it (assumed)

## Outcomes

- Under an answer, «Copiar el mensaje» and «Citar»; beside what the person said, «Copiar el mensaje» and «Escribir otra vez». What is quoted or written again is in the message box, with the caret at its end.

## Scope boundaries

In: the messages of a work's conversation.

Out: copying a stretch of tools, a run of tests or the whole conversation; keeping messages; searching; sending to Jira or an MR; the bots' conversations.

## Constraints

- Nothing is sent by these buttons.
- The conversation is long: no message is drawn again because another's button was pressed.

## Prior decisions

- Buttons under the message, as in the log.

## Task breakdown

1. Copy a message.
2. Quote an answer in the box.
3. Bring back what was said, with its files.

## Verification criteria

- **W1616** Under each message of the agent and of the person the conversation shall have a button «Copiar el mensaje», seen while the pointer is over the message or the focus is in its buttons, which puts in the clipboard the message as it was written, with its Markdown (of the person's, the words, without the list of files W1608 adds), and says «Copiado» for two seconds, also to a screen reader; if the clipboard refuses it shall say «No se ha copiado». A message still arriving (W1486) and one still «Enviando…» shall have none; one sent that no longer says so and has not arrived (W1474) shall. Showing them shall move nothing. Ceiling: one test holds a case per clause; that they are seen on hover and on focus is read in the style, and that nothing moves is measured in the app.
  Proof: src/renderer/chat/again.test.tsx a message is copied as it was written
- **W1617** Under each message of the agent there shall be «Citar», which adds to the message box, after what it holds without its last spaces and one empty line, or first when it holds nothing, what is selected inside that message, or its whole text when nothing is, each line after «> », then an empty line, and puts the focus and the caret at the end. A selection with words from outside that message shall count as none; one that only ends at the start of what follows, as three clicks on the last paragraph do, shall not.
  Proof: src/renderer/chat/again.test.tsx an answer is quoted in the message box
- **W1618** Under each message of the person, answers to a question apart, there shall be «Escribir otra vez», which adds its words to the message box in the way of W1617, without the «> », and to its files the ones the message gave (W1610), a picture shown as one if main can still read it (W1610) and by its name otherwise, with the focus and the caret at the end of the words. Past the 20 of W1605 it shall say what W1605 says.
  Proof: src/renderer/chat/again.test.tsx what was said comes back to the box
- **W1619** While the message box takes no message (W1605's condition), «Citar» and «Escribir otra vez» shall be disabled and «Copiar el mensaje» shall not.
  Proof: src/renderer/chat/again.test.tsx nothing comes to a box that takes no message

## Approach

### Summary

One component, `Again.tsx`, drawn under each message; the words go to the store of drafts (`given.ts`), which the message box already reads.

### Technical context

React 19, vitest with jsdom. Touches `Chat.tsx`, `given.ts`, `styles.css`, `i18n-es.ts`; `Workspace.tsx` tells the conversation whether the box takes a message.

### The approach

`addWords(work, words, paths)` in `given.ts` appends to the draft, and asks `chat.media` for the pictures. The focus goes to the box by its id (`composerId`), after React has drawn it. The buttons are transparent until hovered or focused, like «Volver aquí». Under an answer they sit in the gap between messages, 10 px taller for them; the person's hang at the left of the bubble, and what is said after copying covers them there, as nothing else fits beside a wide bubble. Whether the box takes a message reaches them by a context, so the messages are not drawn again.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a bar over the selection | no keyboard way to it, and it covers what is read |
| a context menu | nobody would find it |

### Risks

| Risk | What catches it |
|---|---|
| a long conversation gets slower | `Message` stays memoised: the buttons take stable props |
| the row under each message makes the conversation taller | measured in the app: 10 px after each answer |

### Validation and rollback

Four tests, and a drive in the app. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Spec review

One cold spec-reviewer, seven findings, all settled above: what goes between the box's words and what comes, whether the list of files is copied, answers to a question, a sent message that never arrived, how a file that comes back looks, more than 20, and what proves the hover.

## Review findings of the work

One cold work-reviewer, three findings, all fixed, each with its case: three clicks on the last paragraph quoted the whole answer, the first selected line of code lost its indentation, and quoting while a message ended in a space was on its way kept its words in the box.

## Checklist

- [x] copy a message · Closes: W1616
  Evidence: whole unit project 1106 passed; mutation of the lines changed, and Again.tsx run again whole after its last case; driven in the real app at 1240x820 and 900x640 in both themes: with the pointer over a message its buttons show and nothing moves, and copying, quoting a selection and writing again were read back · Mutation: Again.tsx 100.0% (70/70), given.ts 98.1% (51/52), Chat.tsx 88.2% (15/17), Composer.tsx 100.0% (18/18), Workspace.tsx 100.0% (11/11); survivors justified in the allowlist
- [x] quote an answer · waits on box 1 · Closes: W1617
  Evidence: whole unit project 1106 passed; mutation of the lines changed, and Again.tsx run again whole after its last case; driven in the real app at 1240x820 and 900x640 in both themes: with the pointer over a message its buttons show and nothing moves, and copying, quoting a selection and writing again were read back · Mutation: Again.tsx 100.0% (70/70), given.ts 98.1% (51/52), Chat.tsx 88.2% (15/17), Composer.tsx 100.0% (18/18), Workspace.tsx 100.0% (11/11); survivors justified in the allowlist
- [x] write again what was said · waits on box 2 · Closes: W1618, W1619
  Evidence: whole unit project 1106 passed; mutation of the lines changed, and Again.tsx run again whole after its last case; driven in the real app at 1240x820 and 900x640 in both themes: with the pointer over a message its buttons show and nothing moves, and copying, quoting a selection and writing again were read back · Mutation: Again.tsx 100.0% (70/70), given.ts 98.1% (51/52), Chat.tsx 88.2% (15/17), Composer.tsx 100.0% (18/18), Workspace.tsx 100.0% (11/11); survivors justified in the allowlist
