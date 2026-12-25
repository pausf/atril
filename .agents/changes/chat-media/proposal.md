# chat-media

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> que la secciones de chat sea capaz de mostra imagenes , videos, chrmoium etc..

## Decision log

### Session 2026-12-24
- Q: which images? → A: those pasted by the person, those a tool gave the agent (a browser's captures, an image it read), and the image and video files its messages name inside the work's folder (assumed)
- Q: where? → A: under the message or the stretch of tools they belong to, as small captures that open large, as in the sketch he saw (assumed)
- Q: a live browser inside the chat? → A: not here: `point-and-ask` brings the page of the work; here its captures (assumed; if wrong, that change goes first)
- Q: a file outside the work's folder? → A: never read, whatever the message says (assumed)

## Outcomes

- What the agent sees and what it records is seen in the conversation, without opening Finder.

## Scope boundaries

In: the captures under a message, the large view, video with its own controls.
Out: a live browser; before and after side by side; attaching images to a message; SVG, which is a document and not a picture; files from the web.

## Constraints

- A conversation's page stays light: a message carries references, never the picture.
- The transcript and the names in it are untrusted. The window's policy lets in `data:` only.
- 25 MB per file of the work, 16 MB per line of the transcript (the longest seen on a real Mac, 2026-12-24, among 6,784 with a picture: 6.2 MB). No Claude call.

## Prior decisions

- A picture of the transcript is asked for by its place in the file; main reads that one line again, so nothing is kept in memory.
- What a file is, its first bytes say, not its name.
- A file named in a message is read only when its real path is inside the work's real folder.

## Task breakdown

- main tells which pictures a message has and gives one
- the captures under each message, and the large view
- the files a message names

## Verification criteria

- **W1463** (amended) Main shall make of the transcript only these messages, each with an `id` and its time: `person` for a `user` line whose content is text or has text blocks or pictures (joined by a line break), and for an `attachment` line of type `queued_command` whose origin is `human` and is not meta (what was sent while the agent was busy), once when both lines carry the same text one after the other; `person` too for each answer of an `AskUserQuestion` result, with the question it answers beside it; `agent` for each text block of an `assistant` line; `did` for each run of consecutive tool uses other than `AskUserQuestion`, ended by any other message, holding per tool its name, its argument on one line of at most 200 characters and whether its result was an error; and `cut` for a compaction. A line marked as meta, as a compaction summary or as a side chain, one whose origin is neither absent nor `human`, one whose text starts with `[Request interrupted by user`, `<task-notification`, `<local-command`, `<bash-` or `<command-` (but W1464), a line that is not JSON, an unfinished last line and every other line shall give none.
  Proof: src/main/chat.test.ts only what was said and done becomes messages
- **W1462** (amended) When the window asks for a work's conversation, main shall answer its last messages in order, read from the end of the most recently written transcript among those its hook named, at most 60 messages plus the rest of the `did` the page starts in; it shall go back at most 4 MB of file beside the lines that carry a picture, and 32 MB with them, and keep reading back until it has one message or reaches the start, so `more` is true only while something older may be left and a page with `more` true is never empty; an unknown work or one with no transcript named shall get an empty list with `more` false.
  Proof: src/main/chat.test.ts a conversation is read from its end
  Proof: src/main/media.test.ts pictures do not leave a page short
- **W1504** A message of the person's, sent while the agent was busy or not, shall carry in `shots`, in order, one reference per image of its content, also when it has no text, and a stretch of tools one per image of its tools' results, whichever page the result is in; both only for PNG, JPEG, GIF and WebP written as base64, in a line of 16 MB or less. A message with none shall carry no `shots`, and none shall carry a picture. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a message tells its pictures without carrying them
- **W1505** When the window asks for a picture by its reference, main shall answer it as a `data:` address of its type; for a reference that is malformed, of another file than the work's newest transcript, of a place where no whole line of 16 MB or less starts, or of an image that line does not have, null. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a picture is read again from its place
- **W1506** When the window asks for a file a message names, by its path from the work's folder or its whole path, main shall answer it as a `data:` address if its real path is inside the work's real folder, it is a file of 25 MB or less, and its first 64 bytes are of a PNG, JPEG, GIF, WebP, MP4, MOV or WebM, and of no other kind that opens like them (HEIC, AVIF, M4A, Matroska); `big` if it is one of those and over 25 MB; otherwise null. Ceiling: one test holds a case per clause.
  Proof: src/main/media.test.ts a file is shown only from inside the work and for what it is
- **W1507** The conversation shall show a message's `shots` under it as buttons named «Capture {n} of {total}», the newest four and, when there are more, one «{n} more» that shows them all; each picture shall be asked for when it nears the screen and once, keep its room while it comes, and be left out when main answers null, with the others numbered and counted without it. Under a folded stretch of tools they shall stay in sight. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts the captures show under what they belong to
  Proof: src/renderer/media.test.ts the hidden captures show when asked for
- **W1508** When the person presses a capture, a dialog shall show it large with the number it has in its message, going with the arrows to all the others of it, also those not shown yet, and closing with Escape, the button or a press outside; the focus shall go back to the capture, or to the first one shown when that one is no longer. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a capture opens large and gives the focus back
  Proof: src/renderer/media.test.ts the large view goes through the captures not drawn yet
- **W1509** Where a message of the agent's names, in inline code or as a Markdown image and outside a block of code, a path that ends, in capitals or not, in `.png`, `.jpg`, `.jpeg`, `.gif`, `.webp`, `.mp4`, `.mov` or `.webm`, taken as written and with no scheme such as `https:` or `file:`, the conversation shall ask main, once and when the message nears the screen, one after another, for the first 8 different ones, and show under it those it answers: a picture as a capture that opens large among the pictures so named in that message, a video with its controls, never playing on its own; for one that is `big`, its name and that it is over 25 MB. Ceiling: one test holds a case per clause.
  Proof: src/renderer/media.test.ts a file the agent names is shown under its message

## Approach

### Summary

Main's reader notes where each picture is; a small module reads one, from the transcript or from the work's folder. The window draws a strip under the message and one dialog.

### Technical context

`src/main/chat.ts` (`userParts`, `messagesOf`), new `src/main/media.ts`, `src/renderer/chat/Chat.tsx`, new `src/renderer/chat/Shots.tsx`, `index.html`'s policy (`media-src data:`). Seen in a real transcript, 2026-12-24: a tool's image is `{type:'tool_result', content:[{type:'image', source:{type:'base64', media_type, data}}]}` in a `user` line; a pasted one is the same block at the top of `content`.

### The approach

- A reference is `{ino}:{offset}:{n}`: the file, the line's first byte and the image's number within the line. `entriesOf` knows the offset; `partsOf` counts the images.
- `media.ts` opens the newest transcript, checks the `ino`, reads from the offset to the line break with a limit, parses and takes the n-th.
- For a file, `realpath` of both and `startsWith(root + '/')`; then one handle, opened without following links, for its size, its first bytes and its content.
- Results travel in the page's cursor beside the failed ones, so the page that holds the tool shows its pictures.
- `Shots` asks with an `IntersectionObserver`; the answers are kept by the component, so they go with the conversation.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| sending the picture with the message | sixty messages of captures are tens of megabytes on each change of work |
| a protocol of its own for the files | one more door to guard; at 25 MB `data:` is enough |
| any path the agent names | a message could show a private picture from anywhere on the Mac |

### Risks

| Risk | What catches it |
|---|---|
| a conversation with hundreds of captures | four per message, asked for near the screen; the drive measures 200 |
| a file that says it is a picture and is not | the first bytes, and the browser's decoder never runs scripts in an `img` |

### Validation and rollback

The tests above, `pnpm check`, mutation on the new files, a drive with real PNG and MP4 at 1440 and 900 px in both themes. Rollback is one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] main tells a message's pictures and gives one of them, or a file of the work · Closes: W1462, W1463, W1504, W1505, W1506
  Evidence: media.test.ts and chat.test.ts green · Mutation: chat.ts 95.4% (227/238, floor 80), media.ts 90.3% (139/154), transcript.ts 95.6% (87/91), survivors in the allowlist; preload/index.ts 0% (0/4), wiring with no unit test
- [x] the captures show under their message and open large · waits on box 1 · Closes: W1507, W1508
  Evidence: renderer/media.test.ts green; driven in the real app and recorded · Mutation: Shots.tsx 94.4% (268/284, floor 80), Chat.tsx 100% (18/18), survivors in the allowlist
- [x] the files a message names show under it · waits on box 2 · Closes: W1509
  Evidence: renderer/media.test.ts green; a capture and a video of the work in the recording · Mutation: the same Shots.tsx run, 94.4%

## Review findings

One cold work reviewer, 2026-12-24: every proof passed; 4 to fix and 4 nits, all fixed. The large view counted only the
captures already drawn («3 of 6» opened «1 of 4»); a stretch that grew took the focus away with its capture; «N more»
asked again for what it had; results of two pages came out of order; a line over 16 MB showed live and not on reopening;
two pictures with no words sent one after the other were taken for one; a message whose files do not exist kept a gap;
twenty files of 25 MB were asked for at once. A video named while it is still being written shows what there was, and is
not asked for again until the conversation is reopened: accepted, the agent names it when it is done.
The recording of the proof found one more: with captures of 1 MB the conversation opened on its last message alone.
