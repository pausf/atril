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
- Q: the code of a box (⌘⇧E)? → A: stays as it is, over the centre: it belongs to the checklist, not to the conversation (assumed)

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

- **W1470** (amended) Under the header of a work there shall be a list of tabs with «Chat» and «Terminal» first, which cannot be closed, «Chat» at first; which of the two was chosen last is kept across works and restarts; the terminal shall attach only while it is chosen, and in the chat the strip for the question, permission or approval (W76) and the composer (W204) shall show as they do with the terminal. With no work selected there shall be no tabs.
  Proof: src/renderer/chat.test.ts the terminal is one press away
- **W1699** What is opened shall add its tab after the ones there, or go to it when it is already open, and come to the front; each shall have its icon, its name and a button to close it. The arrows, Home and End shall go from tab to tab, and Delete, or the middle button of the mouse, close the one it is on. Closing the one in front shall bring the one that was in front before it, or the chat or terminal; the focus shall go to the tab that comes to the front. Ceiling: one test holds a case per clause.
  Proof: src/renderer/tabs.test.tsx "tabs open, go and close"
- **W1700** Each work shall keep its own tabs and which is in front while Atril is open, and lose them when it is closed or forgotten. While another tab is in front the conversation shall stay as it was, hidden, and so shall the composer and the agent's card; ⌘F, a message to go to (W1668) and the «Chat» tab shall bring it back. Ceiling: one test holds a case per clause.
  Proof: src/renderer/tabs.test.tsx "each work keeps its tabs and its conversation"
- **W1508** (amended) When the person presses a capture of a conversation, a tab shall show it large, named «Capture» or, when it has one, as its file, with the number it has in its message when there are several, going with the arrows and two buttons to all the others of it, also those not shown yet. One that can no longer be read shall say so. On closing it, the focus shall go back to the capture, or to the chat's tab when that one is no longer there. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a capture opens large and gives the focus back
  Proof: src/renderer/media.test.ts the large view goes through the captures not drawn yet
- **W1701** A video of a conversation shall have a button «Open large», that opens it in a tab with its controls, never playing on its own, and stops it in the conversation.
  Proof: src/renderer/tabs.test.tsx "a video opens large"
- **W1702** When the person presses a changed file named in the conversation (W1499), a tab «Code» shall show it at its line, as the panel's does (W1496–W1507), under the name of the file in sight; pressing another shall change it, not add one. ⌘E shall still show the panel's. Ceiling: one test holds a case per clause.
  Proof: src/renderer/tabs.test.tsx "a file named in the chat opens beside it"
- **W1703** The card «Live» (W1625) shall have a button «Open large», that opens the device under test in a tab with the same card, in the height there is; while it is in front the conversation shall not ask for it too. When there is no longer a test, the tab shall say so.
  Proof: src/renderer/tabs.test.tsx "the device under test opens large"
- **W1704** While a tab that is not the chat or the terminal is in front and Claude waits for the person (a question, a permission or an approval), a line above it shall say so, with «Answer», that brings the chat; while the agent works or is done, there shall be no line.
  Proof: src/renderer/tabs.test.tsx "Claude asks while something else is looked at"
- **W1705** With such a tab in front and the centre 760 px wide or more, a button «Side by side» shall show the conversation, or the terminal, to the left of what is open, with its composer; pressed again, only what is open. It shall be kept across works and restarts, and with less room one alone shall be seen, and no button. Ceiling: jsdom has no layout; the test gives the width.
  Proof: src/renderer/tabs.test.tsx "the chat and what is open, side by side"
- **W1706** At the end of the tabs, a button «+» shall open a menu with «Code», when the work has changed something, and «Live», when there is a test that can be seen; with neither, it shall not be there.
  Proof: src/renderer/tabs.test.tsx "the plus opens what there is"

## Approach

### Summary

`Workspace` already lives through every change of work, so it holds the tabs: for each work, what is open and the order in which it was in front. A context gives the conversation one function, `open(tab)`. `components/Tabs.tsx` draws the pill; `components/Opened.tsx`, what is in front.

### Technical context

React 19, no router. `Workspace.tsx` draws the header, the panes and the composer; `Shots.tsx`, captures; `Code.tsx`, the code; `Live.tsx`, the device. About ten files. Tests in jsdom with `mockApi`.

### The approach

- A tab is `{ kind: 'picture', from: 'shot' | 'media', all: string[], at: string }`, `{ kind: 'video', at }`, `{ kind: 'code', pick }` or `{ kind: 'live' }`; its key is the kind and, for pictures, the group. Nothing heavy lives in it: `Opened` asks for the picture with `chat.shot` or `chat.media`, as the conversation does.
- `Workspace` wraps its panes in `OpenTab.Provider`, and gives `CodeLinks` an `open` that adds the code's tab.
- The panes take `hidden` when a tab is in front and they are not side by side: the conversation is never unmounted. `qa.shown` is false then, which stops its questions (W1625).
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

- [ ] the pill: chat, terminal, pictures, videos, code, the device, side by side and the line when Claude asks · Closes: W1470, W1508, W1699, W1700, W1701, W1702, W1703, W1704, W1705, W1706
