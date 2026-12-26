# Taking a message out of the conversation

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

Sixth landing of the approved sketch: «Taking things out: copy as text or picture, open in the editor or the browser, send to Jira or to the MR, the Mac's own Share».

## Decision log

### Session 2026-12-26
- Q: a screen of its own to share, or the Mac's menu? → A: the Mac's: it knows the person's apps (assumed)
- Q: post to Jira and to the MR on one press? → A: no: others read it. A box shows the words, to be changed, and its button says where they go (assumed)
- Q: which MR is the work's? → A: the one in any of the three lists whose branch and project are the work's, a work of review included; main matches it, since only main knows the repo's origin; with none, the way is not there (assumed)
- Q: closing the box with words changed? → A: they are kept for that message until posted or the app is closed, so nothing has to be asked (assumed)
- Q: a picture of a message taller than the window? → A: what is in sight, and it is said (assumed)

## Outcomes

From a message of the agent the person takes it elsewhere without copying and pasting: to an app of the Mac, as a picture, to the work's Jira task or to its MR. Nothing leaves without a press that names where it goes.

## Scope boundaries

- In: the agent's messages, one at a time.
- Out: the person's own messages; several at once; the whole conversation; pictures attached to a Jira or MR comment; Slack or mail of Atril's own (the Mac's menu has them).
- Already there and not touched: copy as text (W1616), open in the editor (W1495), open in the browser (W1472).

## Constraints

- Tokens live only in main. Main checks what the window asks: the MR has to be in its latest lists; the task is the work's own `jiraKey`, never one the window names.
- The words go as they are: an agent's message is data, and Atril runs nothing of it.

## Prior decisions

- The MR gets the message with the existing reply to its general conversation (M21), and Jira with one new comment: F56 edits its own comment, the contract's, and this one never touches it.
- Markdown: the forges read it as it is; Jira gets paragraphs, lists and code as its own document, and what it does not know as it was written: a line-by-line reading in main, of one level of list. Ceiling: a nested list keeps its lines and loses its steps.
- The work's MR is found by its branch and its project: the one of a fork with a branch of the same name would be offered too, as the lists do not say which is a fork's. The button names the MR.

## Task breakdown

- The Mac's Share and the picture.
- The box that posts to Jira or to the MR.

## Verification criteria

- **W1643** Under each message of the agent there shall be «Compartir», which opens at the button the Mac's own menu with the message's text as it was written. Main shall open it only for a text that is not empty and has at most 100,000 characters; for a longer one the button shall say «Es demasiado largo para compartirlo». Ceiling: the menu itself is the Mac's and is seen in the app.
  Proof: src/main/out.test.ts the Mac's menu gets the message
  Proof: src/renderer/chat/out.test.tsx a message is shared, or copied as a picture
  Proof: src/renderer/chat/out.test.tsx a message too long is not shared
- **W1644** Beside it there shall be «Copiar como imagen», which puts in the clipboard a picture of the message's written text as it is on screen, with its code and links but without any button nor the files and cards under it, and a little air around, brought into sight first, and says «Copiado» for two seconds; when it does not fit, the picture shall be of the part inside the conversation's own scrolling area, never of what is above or below it, and it shall say «Copiado: solo lo que cabe en pantalla»; when there is no picture, «No se ha copiado». Main shall take only what is inside the window that asks, and nothing for a part with no size.
  Proof: src/main/out.test.ts a picture of the window's own part
  Proof: src/renderer/chat/out.test.tsx a message is shared, or copied as a picture
- **W1645** Where main answers that the work has a Jira task, or an MR in its latest lists whose branch and project are the work's, there shall be «Publicar…», which opens under the message a box with its words, to be changed, and one button for each place, «Publicar en WEB-7», «Publicar en la MR !44». Nothing is sent before one is pressed. While it is sent no button takes a press; afterwards the box closes and says where it was posted; if it fails, the box stays with its words and the error in words, with its way out, and trying again sends the words that are there then. Going to another work and back changes nothing of it: what is being sent is still being sent, and what failed is told. Escape, «Cancelar» and «Publicar…» again close it and the focus goes back to «Publicar…»; the words changed are there when it is opened again, until they are posted or Atril is closed. An empty text is not sent.
  Proof: src/main/out.test.ts where a message of the work can be posted
  Proof: src/renderer/chat/out.test.tsx a message is posted where the person says
  Proof: src/renderer/chat/out.test.tsx only the places there are, and Settings when Jira is not connected
  Proof: src/renderer/chat/out.test.tsx what is being posted is posted once, with the words on screen
  Proof: src/renderer/chat/out.test.tsx two messages that say the same have each their own words

## Approach

`src/main/out.ts`: `serveOut(ipc, { share, capture, write })`: `atril:out:share` and `atril:out:picture` (`webContents.capturePage(rect)` cut to the window's own bounds). `src/main/flow/comment.ts`: `commentDoc(markdown)` and `post(id, text)` with F56's request, taken out of `tojira.ts` to be shared. The MR goes by `mr.reply(url, 'general', words)`. In the window: `Out.tsx`, its buttons in the row of `Again`, and main's answer to `atril:out:places` (`{ task?, mr?: { url, ref } }`), asked when «Publicar…» could be shown and again when the lists are read.

| Considered | Why it lost |
|---|---|
| Drawing the picture ourselves in a canvas | a second drawing of the same message, which would drift from the one on screen |
| One press that posts at once | others read it, and it cannot be taken back quietly |

| Risk | What catches it |
|---|---|
| the picture carries something else on screen | the part is the message's cut to the conversation's scrolling area, and a test compares it with a message taller than it |
| the comment lands on another task | the key is read from the record in main, never from the window |

Rollback: one revert, nothing kept on disk.

## Checklist

- [x] a message goes to the Mac's menu and to the clipboard as a picture · Closes: W1643, W1644
  Evidence: src/main/out.test.ts, src/main/flow/comment.test.ts and src/renderer/chat/out.test.tsx green; the real app driven at 1240 and 900 wide, light and dark · Mutation: comment.ts 99.1% (219/221), tojira.ts 100.0% (19/19), branches.ts 100.0% (15/15), out.ts 100.0% (116/116), Again.tsx 100.0% (90/90), Chat.tsx 88.9% (16/18), Post.tsx 97.3% (108/111); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a message is posted to the task or the MR · Closes: W1645, F60
  Evidence: src/main/out.test.ts, src/main/flow/comment.test.ts and src/renderer/chat/out.test.tsx green; the real app driven at 1240 and 900 wide, light and dark · Mutation: comment.ts 99.1% (219/221), tojira.ts 100.0% (19/19), branches.ts 100.0% (15/15), out.ts 100.0% (116/116), Again.tsx 100.0% (90/90), Chat.tsx 88.9% (16/18), Post.tsx 97.3% (108/111); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

One cold reviewer; every proof passed when run again, and four of the findings were reproduced. All fixed, each with a test seen red first:

- blocks · sometimes · sticks: trying again after a failure sent the words of the first press, not those on screen.
- blocks · sometimes · sticks: closing the box while it was sent, or going to another work and back, let the same message be posted twice in the MR, and a failure went untold.
- blocks · rare · sticks: two different messages sent to Jira at once were one comment, and both were said to be posted.
- should-fix · rare · sticks: a line that starts with three quotes and closes them was read as a block and lost its words; a block was closed by a line that opens another.
- nit · sometimes · sticks: a line lost the spaces at its start.
- nit · rare · sticks: two messages with the same text shared what was written in their box.
- (a question) «New messages» floats over the conversation and would be in the picture: hidden while it is taken.
- (a question) the button pressed stops taking the keyboard: the focus goes to the words, so Escape still works after a failure.
- (a question) the MR of a fork with the same branch name: a ceiling, in Prior decisions.
- (a question) a task linked later: not a case, a work gets its task only when it is made.
