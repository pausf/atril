# center-tabs

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «luego otra cosas añadir a atril es sistema de pestañas para cuando abres foto, navegador , codigo etc... sabes?» (Pau, 27 Dec 2026)
> «pestañas que sean full width, ¿sabes? Con el chat. Es decir, no que sean en la barra de la derecha, sino que sean la mismo que el chat, es decir, que el chat tenga como pestañas dentro.»
> Of four designs: «me gusta la 1» (one pill, centred, over the whole centre, with the chat first); then «adelante con todo».

## Reading

What is opened from the conversation (a picture, a video, a file of code, the device under test) opens as a tab beside the chat, in the same room and as wide as it, instead of covering it or going to the panel on the right.

## Decision log

### Session 2026-12-27
- Q: where does the pill go? → A: centred, in a line of its own under the work's header; the «Chat» and «Terminal» switch of the header becomes its two first tabs, so that there is one control and not two (assumed)
- Q: one tab per file of code, or one for the code? → A: one, named after the file in sight: ten files pressed are not ten tabs (assumed)
- Q: and pictures? → A: one for each message's group, with the arrows among them as today; pressing another of the same group goes to it (assumed)
- Q: do tabs survive a restart? → A: no, only a change of work: they are what is being looked at, not something kept (assumed)
- Q: the box that writes to Claude, with another tab in front? → A: not there; a request is written on the code's own lines. If Claude asks, a line says so and takes to the chat (assumed)
- Q: the browser? → A: the one under test, which Atril already shows live; a browser to go anywhere is another change (assumed)
- Q: the code of a box (⌘⇧E)? → A: stays as it is, over the centre, tabs included: it belongs to the checklist, not to the conversation (assumed)

After the cold reading, all (assumed):
- Q: do the arrows change the tab or the picture? → A: whichever has the focus: on a tab they move among tabs, without bringing them; in the picture, among pictures
- Q: where does the focus go on closing? → A: to what opened it when the conversation comes to the front and it is still there; else to the tab that comes to the front
- Q: side by side, who answers Claude? → A: its card, which is in sight: no line then
- Q: pointing at something in the device's tab? → A: brings the chat, where the box that receives it is
- Q: the file cards at the end of a turn? → A: open where a name does: beside the conversation
- Q: what does «+» know of the device? → A: it asks when pressed, and is always there

## Outcomes

The person presses a picture and it opens as wide as the chat, with a tab; presses a file's name and the code does; goes from one to another and back to the conversation, which is where it was. When Claude asks something meanwhile, a line above says so. With one button, the chat and what is open are seen side by side.

## Scope boundaries

In: a picture or video of a message, the work's code, the device under test.

Out: a browser with an address bar; QA's own screens and its comparisons, that keep their dialog; moving tabs by dragging; the phone; the enlarged code of a box; the panel on the right, that keeps its own «Code» tab (⌘E).

## Constraints

- The conversation stays mounted while another tab is in front: its place, its draft and its search are not lost.
- A picture may be 25 MB: only the one in front is held.
- Every colour from the theme; at 900 px wide the pill fits, scrolling inside itself.

## Prior decisions

- **What opens from the conversation opens beside it, never over it.** One covering the other was the complaint.
- **A tab says where to find the thing, not the thing.** It is asked for again when it comes to the front, so ten open tabs cost ten names.

## Task breakdown

- The pill, with the chat and the terminal in it.
- Pictures, videos and code open in it.
- The device under test opens in it; side by side; what is said when Claude asks.

## Verification criteria

- **W1470** (amended) Under the header of a work there shall be a list of tabs with «Chat» and «Terminal» first, which cannot be closed, «Chat» at first; which of the two was chosen last is kept across works and restarts; the terminal shall attach only while it is chosen, and in the chat the strip for the question, permission or approval (W76) and the composer (W204) shall show as they do with the terminal. With no work selected, or with a box's code enlarged (F39), there shall be no tabs.
  Proof: src/renderer/chat.test.ts the terminal is one press away
  Proof: src/renderer/tabs.test.tsx the code of a box takes the place of the tabs
- **W1699** What is opened shall add its tab after the ones there, or go to it when it is already open, and come to the front with the focus in it; each shall have its icon, its name and a button to close it. On a tab, the arrows, Home and End shall move the focus among tabs, Enter or Space bring that one to the front, and Delete, or the middle button of the mouse, close it. Closing the one in front shall bring the one that was in front before it, or the chat or terminal; the focus shall go to what opened it when the conversation comes to the front and it is still there, else to the tab that comes to the front; closing another one shall leave the focus where it was, or take it to the tab in front when it was on the one closed. What is not in front shall not be drawn, the conversation aside. When they do not all fit, the one in front shall be brought into sight whole, also when the pill gets narrower. Ceiling: one test holds a case per clause.
  Proof: src/renderer/tabs.test.tsx tabs open, go and close
  Proof: src/renderer/tabs.test.tsx the tab in front is always in sight
  Proof: src/renderer/tabs.test.tsx closing another one leaves the focus where it was
  Proof: src/renderer/tabs.test.tsx a tab is told to who does not see it
- **W1700** Each work shall keep its own tabs and which is in front while Atril is open, and lose them when it is closed or forgotten. While another tab is in front and alone, the conversation, the composer and the agent's card shall be hidden and stay mounted; the notes under the header (stuck, clashes, files carried) shall stay in sight, and the cards «While you were away» and «To review» go with the conversation; ⌘F and a message to go to (W1668) shall bring the conversation, also from the enlarged code of a box, or leave the tab beside it when they are side by side (W1705). Ceiling: one test holds a case per clause; that the conversation is where it was read is seen in the real app.
  Proof: src/renderer/tabs.test.tsx each work keeps its tabs and its conversation
  Proof: src/renderer/tabs.test.tsx what the work has to say stays over what is open
- **W76** (amended) While a workspace is needs-you, the place over its message box shall show one card by `kind` (W200–W202) instead of today's quick replies, hidden with the conversation when a tab is in front and alone (W1700), and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644); on a `permission` card, key 1 allows, Escape denies and 2 sends nothing (W201). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W1508** (amended) When the person presses a capture of a conversation, a tab shall show it large, named «Capture» or, when it has one, as its file, with the number it has in its message when there are several, going with the arrows, while the focus is in it, and with two buttons to all the others of it, also those not shown yet; Escape in it shall close the tab. The captures of one message are one tab: pressing another of them shall go to it with those the message has by then. One that can no longer be read shall keep its number and say so. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a capture opens large and gives the focus back
  Proof: src/renderer/tabs.test.tsx two messages that name the same picture have a tab each
  Proof: src/renderer/media.test.ts the large view goes through the captures not drawn yet
- **W1701** A video of a conversation shall have a button «Open large», that opens it in a tab with its controls, never playing on its own, and stops it in the conversation.
  Proof: src/renderer/tabs.test.tsx a video opens large
- **W1499** (amended) When the person presses inline code of the conversation that is the path of one changed file, or its end after a `/`, as written or with `:line` after it, a tab beside the conversation (W1702) shall show that file, with that line in sight in «Whole file»; inline code that fits no changed file, or more than one, or that is inside a link, shall be text and not a button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/code.test.ts a name in the conversation opens its code
- **W1702** The work's code shall be one tab, with the name of the file in sight, which another file named, or a card of a turn (W1600), changes, and «+» does not; its list of files, its lines, its folds and what is asked on them shall be those of the panel's (W1496, W1503), without «See it large». The file chosen shall stay when the tab is left and come back to; opened from «+», with none chosen, it shall follow the agent (W1497). ⌘E shall still show the panel's. Ceiling: one test holds a case per clause.
  Proof: src/renderer/tabs.test.tsx a file named in the chat opens beside it
- **W1625** (amended) While a work's conversation, or the tab of its device (W1703), is on screen and the window is not hidden, the window shall ask for its live QA: again 1 s after an answer with one, and 5 s after `null`, never two at once. With one, the conversation shall have, after everything read and before what the person has just sent, a card «En directo» with the platform, the device and the last picture, that is not there while the tab of the device is in front; with none yet, «Arrancando…». A question that fails, or an answer with no picture, shall leave the last one of that same `run`; `null` shall take the card away.
  Proof: src/renderer/chat/live.test.tsx the conversation shows the device under test
  Proof: src/renderer/tabs.test.tsx a device that nobody sees is not asked for
- **W1703** The card «Live» (W1625) shall have a button «Open large», that opens the device under test in a tab with the same card without that button; when there is no longer a test, the tab shall say so. What is pointed at there (W1661) shall bring the conversation, or leave the tab beside it when they are side by side (W1705). Ceiling: that it takes the height there is, is seen in the real app.
  Proof: src/renderer/tabs.test.tsx the device under test opens large
- **W1704** While a tab that is not the chat or the terminal is in front and alone, and Claude waits for the person (a question, a permission or an approval), a line above it shall say so, with «Answer», that brings the conversation; while the agent works or is done, there shall be no line.
  Proof: src/renderer/tabs.test.tsx Claude asks while something else is looked at
- **W1705** With such a tab in front and the centre 760 px wide or more, a button «Side by side» shall show the conversation, or the terminal, to the left of what is open, with its composer and the agent's card; pressed again, only what is open. It shall be kept across works and restarts, and with less room one alone shall be seen, and no button. Ceiling: jsdom has no layout; the test gives the width.
  Proof: src/renderer/tabs.test.tsx the chat and what is open, side by side
- **W1706** At the end of the tabs, a button «+» shall open a menu with «Code», when the work has changed something, and «Live», when main, asked as it opens, says that there is a test; with neither, it shall say that there is nothing to open yet.
  Proof: src/renderer/tabs.test.tsx the plus opens what there is

## Approach

### Summary

`Workspace` already lives through every change of work, so it holds the tabs: for each work, what is open and the order in which it was in front. A context gives the conversation one function, `open(tab)`. `components/Tabs.tsx` draws the pill; `components/Opened.tsx`, what is in front.

### Technical context

React 19, no router. `Workspace.tsx` draws the header, the panes and the composer; `Shots.tsx`, captures; `Code.tsx`, the code; `Live.tsx`, the device. About ten files. Tests in jsdom with `mockApi`.

### The approach

- A tab is `{ kind: 'picture', of, from: 'shot' | 'media', all: string[], at: string }`, `{ kind: 'video', at }`, `{ kind: 'code', pick }` or `{ kind: 'live' }`; its key is the kind and, for a picture, `of`, the first name of its group, which does not change as the message grows; for a video, its name. Nothing heavy lives in it: `Opened` asks for the picture with `chat.shot` or `chat.media`, as the conversation does.
- `Workspace` wraps its panes in `OpenTab.Provider`, and gives `CodeLinks` an `open` that adds the code's tab.
- The panes take `hidden` when a tab is in front and they are not side by side: the conversation is never unmounted. `qa.shown` is false then, and also side by side with the device's tab, which stops its questions (W1625); the tab asks with the same `useLive`.
- `Large` keeps its dialog for QA; its inside, the picture with its arrows, is shared.
- The width of the centre is watched with a `ResizeObserver`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Tabs in the panel on the right | He said no: as wide as the chat |
| The state in `App` | `App` is 900 lines and needs none of it |
| Unmounting the conversation | It would lose its place, its draft and its search |
| Keeping each picture in its tab | Ten pictures of 25 MB |

### Risks

| Risk | What catches it |
|---|---|
| The switch's tests, by role and name | They are changed with the amended W1470, and read again |
| Two views of the code at once, the panel's and the tab's | Requests on lines live in one store for both (`code/asks.ts`) |
| Focus lost on closing | "tabs open, go and close" |

### Validation and rollback

The tests above, red first; the real app at 900 and 1440 px in both themes. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] the tabs with the chat and the terminal in them, and pictures and videos open there · Closes: W1470, W1699, W1700, W76, W1508, W1701
  Evidence: typecheck, lint, both test projects and spec-drift --anchors green in the gates video; the real app driven in light and dark · Mutation: Chat.tsx 96.0% (24/25), Live.tsx 93.3% (14/15), Shots.tsx 100.0% (91/91), Code.tsx 100.0% (4/4), Opened.tsx 98.9% (87/88), Tabs.tsx 98.2% (272/277), Workspace.tsx 94.3% (182/193), FlowPanel.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] the work's code and the device under test open there, and «+» · waits on box 1 · Closes: W1499, W1702, W1625, W1703, W1706
  Evidence: typecheck, lint, both test projects and spec-drift --anchors green in the gates video; the real app driven in light and dark · Mutation: Chat.tsx 96.0% (24/25), Live.tsx 93.3% (14/15), Shots.tsx 100.0% (91/91), Code.tsx 100.0% (4/4), Opened.tsx 98.9% (87/88), Tabs.tsx 98.2% (272/277), Workspace.tsx 94.3% (182/193), FlowPanel.tsx 100.0% (2/2); survivors justified in the allowlist
- [x] what is said when Claude asks, and side by side · waits on box 1 · Closes: W1704, W1705
  Evidence: typecheck, lint, both test projects and spec-drift --anchors green in the gates video; the real app driven in light and dark · Mutation: Chat.tsx 96.0% (24/25), Live.tsx 93.3% (14/15), Shots.tsx 100.0% (91/91), Code.tsx 100.0% (4/4), Opened.tsx 98.9% (87/88), Tabs.tsx 98.2% (272/277), Workspace.tsx 94.3% (182/193), FlowPanel.tsx 100.0% (2/2); survivors justified in the allowlist

## Review findings

A cold reviewer ran every proof, all green, and found ten things, all fixed: «+» › «Code» lost the file chosen; ⌘F with a box's code enlarged left the search under a tab; the device's tab asked from behind other screens; closing another tab took the focus out of the box; who opened each tab was kept for good; a name that grows could leave the tab in front cut; two messages naming the same picture shared a tab; tabs did not say what they hold nor that Delete closes them; the clause without tabs had no proof; the notes under the header went with the conversation.
