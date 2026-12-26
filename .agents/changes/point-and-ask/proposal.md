# point-and-ask

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## The reading

Press something on the device shown «En directo» in the conversation, say what to change, and the agent gets a picture of it
and the exact place.

## Decision log

### Session 2026-12-26

- Q: where? → A: in the card «En directo», with a button «Señalar», on any device it shows (assumed)
- Q: does it need the control of the screen? → A: no: it only looks, and Claude goes on with its test (assumed)
- Q: what is sent? → A: nothing by itself: the words and the picture go to the message box, with the caret after them, and the person says what to change and sends (assumed)
- Q: and on a phone, where there is no page to ask? → A: the whole picture and the point, in parts of a hundred (assumed)
- Q: the page's own words are not trusted → A: they go cut, in one line, between quotes and said to be the page's; the person reads them in the box before they go (assumed)
- Q: which approach (the fork)? → A: main asks the page, from a world of its own, what is at that point, and takes the picture of that piece. Lost: letting the page answer from its own world, where its code could change what is asked; drawing on the picture, which gives the agent no element to look for (assumed)

## Outcomes

QA runs in Chrome and I see a button that is too small. I press «Señalar», press the button on the picture, and my message box
has its picture and «el botón «Pagar», `#pay`, 64 × 22». I write «más grande» and send it.

## Scope boundaries

In: Chrome, with the element; Android and iPhone, with the point. Out: Safari, which is not shown live; several at once in one
press (pressing again adds another); drawing; reading an app's views on a phone; a page opened outside the QA.

## Constraints

- Only a recorded work's own browser is reached, as W1622 does.
- The page is untrusted: nothing it says is run, nor written as anything but words.

## Prior decisions

- **Pointing only looks** (2026-12-26, assumed): it never takes the screen nor presses on it, so it is offered at any moment there is a picture.
- **What the page says goes to the person first** (2026-12-26, assumed): to the box, never straight to the agent.

## Task breakdown

- main says what is at a point of a screen and takes its picture
- the card lets the person point, and what comes goes to the box

## Verification criteria

- **W1656** When `atril:qa:point` (work, platform, point in parts of the picture from 0 to 1) is asked for a Chrome of the work's live QA, main shall ask the page, in an isolated world, which element is at that point, through open shadow roots, and answer its place: the page's path without query or hash, a selector (from the nearest ancestor with an id that is only its, else from `body`, each step by tag and, among siblings of its tag, position), its role or tag, its visible text or accessible label, and its size in whole CSS pixels; and shall keep by W1606 a PNG of that element with 24 px around it inside what is seen. Each text shall be of one line, without control characters nor backquotes, cut to 120 characters, the selector to 300. It shall press nothing, and shall not need the hold (W1623).
  Proof: src/main/qa-point.test.ts what is at a point of the page is told and pictured
  Proof: src/main/qa-point.test.ts what the page says is only words
- **W1657** For an Android or an iPhone, main shall keep the whole picture and answer the point alone. If the point is not two numbers from 0 to 1, the platform is not on, nothing answers in W1622's time or the picture cannot be kept, then main shall answer an error that says it, and no QA running shall be said as W1623 does.
  Proof: src/main/qa-point.test.ts a phone gives its picture and the point
- **W1658** While a screen of the card «En directo» has a picture, the card shall offer «Señalar», a pressed-state button. While pressed, the card shall say «Pulsa en la imagen lo que quieras cambiar», a press on a picture shall be asked as W1656 or W1657 and never be sent to the device, also while the person has the screen, and Escape in the card shall leave it. When it answers, «Señalar» shall go off, and the message box shall get, after what it holds, a line that says the device, the path, the element, its text between «», its selector between backquotes and its size, or the point in parts of a hundred, and the picture among its files (W1605), with the focus in the box and the caret at its end. An error shall be said in the card, with «Señalar» still on. (ceiling: a point needs a pointer; the picture pressed can be a second old, and what was taken is seen in the box)
  Proof: src/renderer/chat/live.test.tsx what is pointed at goes to the message box

## Approach

### Summary

`src/main/qa-point.ts` holds what the page is asked and how its answer is cleaned; `createQaLive` gains `point`, over the same
connection, pictures and limits. The card gains the mode and reuses `addWords`.

### Technical context

`qa-live.ts` (`onPage`, `picture`, `running`), `given.ts` (`saveGiven`), `qa-ipc.ts`, `preload`, `Live.tsx`, `Chat.tsx`, `given.ts`
of the window, i18n, styles, the user map. About 11 files.

### The approach

On the page: `Page.getFrameTree`, `Page.createIsolatedWorld` on the main frame, `Runtime.evaluate` in it with the point in CSS
pixels and `returnByValue`; then `Page.captureScreenshot` with `clip`, moved by where the page is scrolled. `placeOf(unknown)`
checks and cleans the answer: it comes from a page. The window writes the line, in the person's language.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the page's own world | its code can replace `elementFromPoint` or any getter it is asked through |
| `Overlay.setInspectMode` | it needs a pointer over the real window, that is not in sight |
| the picture alone | the agent has to guess which element it was |

### Risks

| Risk | What catches it |
|---|---|
| the page writes orders for the agent in its texts | cut, in quotes, and in the box before it goes; the test with a hostile page |
| the page moved since the picture | the picture taken is the one in the box |

### Validation and rollback

The proofs, a real Chrome in the real app, and mutation. One revert; the pictures kept go with the work as the others do.

### Complexity deliberately kept

None.

## Checklist

- [ ] a point of a live screen becomes words and a picture in the message box · Closes: W1656, W1657, W1658
