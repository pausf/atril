# Naming a task or an MR, and drawing on a photo

Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask

"Enséñame cómo quedaría en el chat todo, todas las posibilidades" · "Ok, añádelo para desarrollar" · "Haz esto: el resto de tipos de mensaje del chat" (Pau, 2026-12-30 and 31), over what is left of the sketch's group «Al escribir»: «"#" nombra una MR o una tarea» and a photo with a ring drawn over the button that is cut.

## The reading

To talk about an MR or a task one goes to its screen, copies the address and comes back. To say «this button» of a photo one describes where it is. He wants to type «#» and choose, and to draw on the photo.

## Decision log

### Session 2026-12-31
- Q: does «#» ask the forge or Jira? → A: no: it offers what Atril last read for its own screens, as the cards of links do (W1641) (assumed; if wrong, it would be a request per message, with its wait)
- Q: what is written? → A: the title between quotes and the address, which the agent can open and he can read (assumed)
- Q: what tools to draw? → A: one: a freehand red line, with undo. Arrows, texts and colours are out (assumed: it is to point, not to edit)
- Q: does the drawing replace the photo? → A: yes, in the message: the agent gets one picture. The file it came from is never touched (assumed)

## Outcomes

- One types «#pay», chooses the MR, and the agent knows which one.
- One draws a ring over what looks wrong and the agent sees it.

## Scope boundaries

In: «#» in the message box of a work, on the Mac, in the chat and the terminal; drawing on a picture that waits in that box. Out: the phone; naming an MR or a task that Atril has not read; drawing on a picture already sent; other tools; a GIF, which would lose its movement: it has no «Draw on it» (a PNG or a WebP that moves is rare, and becomes its first image).

## Constraints

- No request is made to name something.
- The person's own file is never written.
- Everything by keyboard but the line itself, which needs a pointer, as pointing at a device does (W1489).

## Prior decisions

- «#» offers what Atril already read; it never asks anywhere.
- What is drawn makes a new picture in Atril's folder; the original is not written.

## Task breakdown

- an MR or a task named with «#»
- a line drawn on a photo of the message

## Verification criteria

- **W1929** While the box is for a message (W1605), when the person types «#» at the start or after a space or a line break, the box shall show over itself, with the keys, the match and the closing of W1611 and W1612, at most five of the MRs and then at most five of the tasks Atril last read, each by its title, with its reference (`owner/repo#41`, `group/repo!41`, `SHOP-12`) beside. In each of the two, whatever the case or the accents, first those whose number (`41`, and `12` for a task) or whole key starts with what follows the «#», then those whose title has it, then those whose reference has it; those alike, and all of them when nothing follows yet, in the order main gave them. Choosing one shall write its title between quotes and its address between round brackets, and a space, in the place of the «#» and its word. Where nothing has been read there shall be no list, and the «#» stays as typed, as it does when a space follows it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mention.test.tsx a hash offers the requests and the tasks
- **W1930** When the window asks for what can be named with «#», main shall answer, without making any request, the MRs of the last lists read (his own, to review and followed, each once) and then the tasks of the last inbox read, each with its address, its reference and its title; a task only when the site of Jira is known, as its address needs it; and none when nothing has been read.
  Proof: src/main/links.test.ts what was read can be named without asking anybody
- **W1931** Over a picture that waits in the message box (W1605), PNG, JPEG or WebP and already kept (W1606), there shall be «Draw on it», which opens it over the window as large as it fits, never larger than it is, with «Undo», «Cancel» and «Done». Pressing and moving on it shall leave a red line where the pointer goes, with a white edge so that it is seen on any colour, the same red in every theme; «Undo» shall take away the last line, and shall be disabled when there is none, as «Done» shall. «Cancel» and Escape shall leave the picture as it was. Whichever closes it, the focus shall go back to the box. While it is open the shortcuts of the menu shall do nothing, so that no work is left with a drawing half done. Ceiling: one test holds a case per clause.
  Proof: src/renderer/draw.test.tsx a line is drawn over a photo and undone
- **W1932** When «Done» is pressed, a picture of the same size with its lines, their width being the one seen, shall take the place of the other in the message, in its order and with its name; while it is being kept (W1606) the message shall not be sent, and if it cannot be kept, then the one before shall stay and the box shall say why. The file the person gave shall not be written.
  Proof: src/renderer/draw.test.tsx what was drawn takes the place of the photo
  Proof: src/renderer/draw.test.tsx a drawing that cannot be kept leaves the photo

## Approach

### Summary

«#» is a third list of `useMentions`, fed by a new question to main that answers what `links.ts` already knows. Drawing is a native `<dialog>` with an SVG over the picture; «Done» paints both on a canvas and gives the bytes to main by the way a pasted picture goes.

### Technical context

`mention.ts` has the word at the caret (`wordAt`, for «@» and «/») and the match; `Mentions.tsx` the lists. `serveLinks` receives `known()` with `lastMrs`, `lastInbox` and Jira's site. `given.ts` holds the files of each message, `keep` gives a picture to main, `saveGiven` writes it with a new name each time. New: `src/renderer/components/Draw.tsx`, channel `atril:chat:known`, in the MCP list as left out: the MRs and tasks have their own tools.

### The approach

`links.ts` gains `named(known)`: the MRs as `mrCard` gives them and the issues as cards of kind `task`. In the window each is a choice `{ name: title, path: ref, writes }`; it has an order of its own (number or key, title, reference), a small function beside `matching`. The words go with the address between brackets, which the chat draws as a link and so shows its card.

`Draw.tsx`: lines are lists of points in the picture's own measure, kept in state; the SVG has the picture's size as its `viewBox`, so what is seen is what is painted. «Done» draws the picture and the lines on a canvas, `toBlob` as PNG, and `redraw(work, id, blob)` in `given.ts` keeps the new one: the item has no path meanwhile, which already stops the sending, and gets the old one back if main refuses.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| asking the forge while one types | a wait and a request per letter; what one talks about is nearly always in the lists |
| the Mac's own markup window | it needs the file on disk, writes over it, and Electron has no way to know when it is done |
| arrows, texts and colours | more to learn than to describe the button in words |

### Risks

| Risk | What catches it |
|---|---|
| «# » of a heading opens the list | a space closes it (W1611); in the test |
| a photo over 25 MB once painted as PNG | main refuses it (W1606) and the photo before stays; in the test |
| jsdom has no canvas | the test gives one that notes what it is asked; the picture itself is looked at in the real app |

### Validation and rollback

Red first; driven in the app with a photo wider and one narrower than the window, light and dark. One revert, nothing kept but pictures in Atril's folder, which go with their work.

### Complexity deliberately kept

None.

## Checklist

- [x] an MR or a task named with «#» · Closes: W1929, W1930
  Evidence: src/renderer/draw.test.tsx, src/renderer/mention.test.tsx and src/main/links.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: mention.ts 97.7% (42/43), links.ts 91.7% (11/12), App.tsx 100.0% (3/3), Draw.tsx 97.3% (72/74), Given.tsx 100.0% (22/22), Mentions.tsx 94.5% (52/55), given.ts 100.0% (21/21); survivors justified in the allowlist
- [x] a line drawn on a photo of the message · Closes: W1931, W1932
  Evidence: src/renderer/draw.test.tsx, src/renderer/mention.test.tsx and src/main/links.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: mention.ts 97.7% (42/43), links.ts 91.7% (11/12), App.tsx 100.0% (3/3), Draw.tsx 97.3% (72/74), Given.tsx 100.0% (22/22), Mentions.tsx 94.5% (52/55), given.ts 100.0% (21/21); survivors justified in the allowlist
