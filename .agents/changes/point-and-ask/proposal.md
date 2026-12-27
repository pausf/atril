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

- Q: what is said of a field? → A: its label or its placeholder, never what is written in it (assumed; from the cold reader)
- Q: and while the box is for the answer to a question? → A: «Señalar» is not offered, as files are not taken then (assumed; same)

## Outcomes

QA runs in Chrome and I see a button that is too small. I press «Señalar», press the button on the picture, and my message box
has its picture and a line with its selector, `#pay`, its size and its words. I write «más grande» and send it.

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

- **W1656** When `atril:qa:point` (work, platform, point in parts of the picture from 0 to 1) is asked for a Chrome of the work's live QA, main shall ask the page, in an isolated world, which element is at that point, going into open shadow roots and taking a piece of an SVG for the SVG, and answer the page's path without query or hash, a selector, its tag, its words and its size in whole CSS pixels; and shall keep, as W1606 does, a PNG of that element with 24 px around it, cut to what is seen. The selector goes from the nearest of the element and its ancestors whose id no other has in the same root, else from the root's top, each step a tag and, when it has siblings of that tag, its position among them; a shadow root's follows its host's after « >>> ». The words are its `aria-label`, else, in a field or in what holds one, its `placeholder` if it has it, else what is seen written in it; what is written in a field shall never be told. It shall press nothing, and shall not need the hold (W1623).
  Proof: src/main/qa-live.test.ts what is at a point of the page is told and pictured
  Proof: src/renderer/qa-page.test.ts the element at a point says where it is
- **W1657** Whatever the page answers, each text shall reach the window in one line, without control characters, backquotes nor «», cut at its end to 120 characters, the selector at its start to 300, and a tag that is not letters, digits and hyphens, or a size that is not two numbers, shall be an error.
  Proof: src/main/qa-live.test.ts what the page says is only words
- **W1658** For an Android or an iPhone, main shall keep the whole picture and answer it alone.
  Proof: src/main/qa-live.test.ts a phone gives its picture
- **W1659** If the point is not two numbers from 0 to 1, that platform is not in the QA, nothing answers in W1622's time, the page has nothing at that point or the picture cannot be kept, then main shall answer an error that says that it could not be pointed at; with no QA running, W1623's. Ceiling: one test holds a case per clause.
  Proof: src/main/qa-live.test.ts what cannot be pointed at is said
- **W1660** (amends W1626, W1636) While a screen of the card «En directo» has a picture and the message box takes files (W1605), the card shall offer «Señalar», a pressed-state button. While it is on, the card shall say «Pulsa en la imagen lo que quieras cambiar», and a press on a picture, an iPhone's too, shall be asked of main and never sent to the device, also while the person has the screen; it shall not change where the box of the card writes. One press at a time: another before the answer shall do nothing. Escape in the card, the box taking no files any more, or leaving the work shall turn it off, and an answer that comes after shall be dropped. An error shall be said in the card, with «Señalar» still on. (ceiling: a point needs a pointer; the picture pressed can be a second old, and what was taken is seen in the box)
  Proof: src/renderer/chat/point.test.tsx a point of the screen is pressed to be told and not used
- **W1661** When main answers, «Señalar» shall go off, and the message box shall get, after what it holds, the picture among its files and one line: for a page, that it is in Chrome, its path and selector between backquotes, its tag, its size, and its words after «la página dice» between «»; for a phone, its device's name and the point in parts of a hundred from the left and from the top. The focus shall be in the box with the caret at its end.
  Proof: src/renderer/chat/point.test.tsx what is pointed at goes to the message box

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
checks and cleans the answer: it comes from a page. What runs in the page is one plain function, `atPoint(x, y)` in
`src/main/qa-page.ts`, sent as its own text: its test calls it on a DOM (jsdom, with the element at the point given), and the
drive runs it in a real Chrome. The window writes the line, in the person's language.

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

- [x] a point of a live screen becomes words and a picture in the message box · Closes: W1656, W1657, W1658, W1659, W1660, W1661
  Evidence: qa-live.test.ts, qa-page.test.ts and point.test.tsx red, then green; driven in the real app with a real Chrome at 1240 and 900, light and dark · Mutation: given.ts 100.0% (5/5), qa-ipc.ts 100.0% (1/1), qa-live.ts 99.0% (103/104), qa-page.ts 100.0% (71/71), Again.tsx 100.0% (14/14), Chat.tsx 100.0% (3/3), Live.tsx 98.9% (86/87); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold work-reviewer (Sonnet) re-ran every proof, all green, and found seven things. All fixed; the first six have a test, seen red before:

- Escape did nothing after a press on the picture (should-fix · sometimes · sticks)
- leaving the work before the answer threw (should-fix · rare · sticks)
- a late answer was written in a box that takes nothing (should-fix · rare · sticks)
- the words of a drawing were its CSS, and a submit button had none (nit · sometimes · sticks)
- the cut could split an emoji (nit · rare · sticks)
- a phone's picture had no limit as a whole (nit · rare · self-heals)
- the times of a test of W1625 were loosened: put back as they were (nit · rare · sticks)
- asked, and true: with a scrollbar on screen a press fell up to 15 px to the left, also in «Tomar el control» (should-fix · sometimes · sticks): fixed in both, red first
