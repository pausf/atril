# agent-chat

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

> cosas a mejorar la barra lateral donde esta lo agente deberia ser separada por workscape , agents etc... no solo se puede abrir proyecto creando tarea si no que se puede abrir por carpeta loca, github , gitlab lo que sea y puede havlar desde alli y crear tareas de alli […]. aparte de esto no em gusta que todo sea en la terminal si son que la ocnversacion sea en un chat […]

## The reading

The work's centre is a conversation: the person's messages, the agent's answers as formatted text, each tool call as one line that
opens, and the questions, permissions and composer Atril already has. The terminal stays one press away.

Built over the running Claude Code, reading the transcript its hook already names (`~/.atril/transcripts`). Not the Agent SDK for now: it would replace tmux, the hooks and every state Atril reads today.
Ceiling: the text arrives by whole messages, not letter by letter.

> que la secciones de chat sea capaz de mostra imagenes , videos, chrmoium etc..

- An image, a video or a local page the agent made shows inside the conversation, and opens large.
- The page is a real browser view of the work's own server, usable there; pointing at something in it adds it to the message with a picture.
- Images and files can be attached to a message.
- Only files of the work's folder and pages of this Mac load by themselves; any other address is a link that opens in the person's browser (assumed).

## Notes, 24 December: images and QA in the conversation

Asked: «boceto de como e ven imagenes» and «ver los test de qa en el chat». Drawn in the local concept.

- A pasted image shows inside the person's message. Two shots of one screen show as before and after with a slider;
  several show as a strip. Opening one gives next, previous and a point to comment, which goes to the message box.
- The QA run is a card in the conversation: how many criteria pass, and per criterion its state, steps, time and
  screenshots. A failure opens by itself and says what went wrong; an untested one says why. Its actions are «Have it
  fixed», «Test again» and the video. The data is already in `QaReport` (`criteria`, `entries` with `steps` and `shot`).

> Añadir un botón de compactar.

## Decision log

### Session 2026-12-24
- Q: One change or several? → A: three, each its own PR: this one is the conversation in text; `chat-media` brings images, video, the page and attachments; `qa-list` the QA card and list (assumed). If wrong: one PR nobody can review.
- Q: Where does the text come from? → A: the transcript Claude Code writes, named by its hook (W92), read by main (assumed). If wrong: the Agent SDK, which replaces tmux and every state.
- Q: What does the centre open on? → A: the chat; the terminal is one press away and the choice is remembered for every work (assumed).
- Q: How much is read? → A: the end of the file, more on asking. Measured on three real conversations: 42, 110 and 209 MB, the longest line 2.1 MB, and about 9 lines in 10 are not conversation (assumed).
- Q: A markdown library? → A: no: a small reader for what agents write, drawn as React elements, so no text ever becomes HTML (assumed). If wrong: a library plus a sanitiser.

## Outcomes

- Selecting a work shows its conversation: what the person said, what the agent answered as formatted text, and what it did folded into one line per stretch.
- New messages appear by themselves; reading further up is never interrupted.
- The question, permission and approval cards and the composer stay where they are and work as today.
- The terminal, as it is today, is one press away.

## Scope boundaries

In: the text conversation of a Claude Code work, alive or stopped, and the switch between chat and terminal.

Out: images, video, web pages and attachments (`chat-media`); the QA card (`qa-list`); going back to a message (`undo-to-here`); talking to a project with no task (`open-anywhere`); letter-by-letter text; the inside of subagents (they have their panel); searching; Codex.

## Constraints

- Transcript lines are an internal, undocumented format: every field is checked by type and what is not known is skipped (as W69).
- The transcript is untrusted text: never HTML, links open only `http` and `https`, in the person's browser, on a press.
- The window never gets a path to read: it asks by work id. No Claude call. Main never holds a whole transcript.
- `src/main/index.ts` stays at or under 1106 lines.

## Prior decisions

- Transcript over the Agent SDK (above). Ceiling: whole messages, and a format that may change; an unreadable one falls back to the terminal, which does not depend on it.
- The terminal stays read-only (W196) and every answer goes through Atril's own cards and composer (W204).
- Thinking is not shown: its text is empty in the file.
- A turn that is not the person's (hook feedback, task notices, commands' output, compaction summaries) is never shown as theirs.

## Task breakdown

- Read a conversation's end, and its new lines, into typed messages.
- Show it, follow it, and switch to the terminal.
- Formatted text.

## Verification criteria

- **W1462** When the window asks for a work's conversation, main shall answer its last messages in order, read from the end of the most recently written transcript among those its hook named, at most 60 messages plus the rest of the `did` the page starts in; it shall hold at most 4 MB of file at a time and keep reading back until it has one message or reaches the start, so `more` is true only while something older may be left and a page with `more` true is never empty; an unknown work or one with no transcript named shall get an empty list with `more` false.
  Proof: src/main/chat.test.ts a conversation is read from its end
- **W1463** Main shall make of the transcript only these messages, each with an `id` and its time: `person` for a `user` line whose content is text or has text blocks (joined by a line break), and for an `attachment` line of type `queued_command` whose origin is `human` and is not meta (what was sent while the agent was busy), once when both lines carry the same text one after the other; `person` too for each answer of an `AskUserQuestion` result, with the question it answers beside it; `agent` for each text block of an `assistant` line; `did` for each run of consecutive tool uses other than `AskUserQuestion`, ended by any other message, holding per tool its name, its argument on one line of at most 200 characters and whether its result was an error; and `cut` for a compaction. A line marked as meta, as a compaction summary or as a side chain, one whose origin is neither absent nor `human`, one whose text starts with `[Request interrupted by user`, `<task-notification`, `<local-command`, `<bash-` or `<command-` (but W1464), a line that is not JSON, an unfinished last line and every other line shall give none.
  Proof: src/main/chat.test.ts only what was said and done becomes messages
- **W1464** Where a person's text holds a `<command-name>` tag and starts with `<command-name>` or `<command-message>`, main shall give it as `person` with the command and its arguments as they were typed, as the exception to W1463's tags.
  Proof: src/main/chat.test.ts a command reads as it was typed
- **W1465** When the window asks for what is before a page, main shall answer the page that ends right before it, with no message repeated nor lost between pages and each tool's error known even when its result is in the later page; a `did` longer than 4 MB of file may be split at that point; a cursor of another file shall answer an empty page with nothing before it.
  Proof: src/main/chat.test.ts older pages join without gaps
- **W1466** While a window follows a work, main shall send it the messages that its transcript gained, within 1 second of the write, reading only the new bytes, a growing `did` sent again under its id; following another work, or none, shall stop the previous one; and if the most recently written transcript is another file, or the same path is a new file or a shorter one, then main shall send that file's last page (W1462) in place of the conversation.
  Proof: src/main/chat.test.ts new lines arrive by themselves
- **W1467** While a work is selected and the chat is chosen, the centre shall show its conversation in a region named «Conversation» with the person's messages on the right, the agent's text (W1472) and each `did` as one closed line that counts its steps by kind («2 files read · 1 edit · 1 command») and says how many failed, and opens to the list; a stopped work shall show its conversation too, under «Reopen»; each message shall name who says it to a screen reader, and a new answer shall be announced once, a page never.
  Proof: src/renderer/chat.test.ts the centre shows the conversation
- **W1468** While the end of the conversation is on screen, a new message shall keep the end on screen; while the person has scrolled up, the view shall not move and a button «New messages» shall appear, which goes to the end.
  Proof: src/renderer/chat.test.ts reading further up is not interrupted
- **W1469** When the person reaches the top and `more` is true, the older page shall be added above with the message being read kept in place; «Show earlier messages» shall do the same by keyboard.
  Proof: src/renderer/chat.test.ts earlier messages come on asking
- **W1470** The work's header shall have a «Chat» and «Terminal» switch, «Chat» at first, whose choice is kept across works and restarts; the terminal shall attach only while it is chosen, and in the chat the strip for the question, permission or approval (W76) and the composer (W204) shall show as they do with the terminal.
  Proof: src/renderer/chat.test.ts the terminal is one press away
- **W1471** While the agent is working, the end of the chat shall say what it is doing with its latest activity line, and nothing while it is not.
  Proof: src/renderer/chat.test.ts the chat says what is being done now
- **W1472** Agent text shall be drawn with headings, bold, italics, inline code, fenced code with a «Copy» button, lists, quotes, tables, rules and links; anything else, HTML included, shall show as the text it is; only `http:` and `https:` links shall be links, opened by a press in the person's browser through main, which shall refuse any other scheme, and an image shall show as a link with its name.
  Proof: src/renderer/markdown.test.ts agent text is formatted and never becomes HTML
- **W1473** If the conversation is empty, then the chat shall say «Nothing said yet»; if the transcript named is missing or cannot be opened, or has complete lines and none of them is a JSON object with a text `type`, then the chat shall say that it cannot read it and that the agent is not affected, and offer «Open the terminal» and «Try again», with the detail folded.
  Proof: src/renderer/chat.test.ts an empty or unreadable conversation says so
- **W1474** When the person sends from the composer, their text shall show at once at the end of the chat as «Sending…» and give way to the first new `person` message with the same text, spaces at the ends apart; if the send fails it shall go, the text staying in the box (W204), and after 10 seconds with no such message it shall lose «Sending…» and stay as sent, all of it the same after changing work or view; only a message said after it was sent can be it, and it shall go when everything on screen is newer and there are earlier messages to ask for.
  Proof: src/renderer/chat.test.ts what I send shows at once
- **W1475** While a work that is not stopped is selected, the centre shall show under the message box «Context {n} %» with its bar when there is a reading (W912), in W914's «full» colour from 90 %, and a «Compact» button that does what W913 says, disabled while the agent is working with «when its turn ends» beside it and while main answers, a refusal showing there as W915 says.
  Proof: src/renderer/chat.test.ts compacting is always at hand
- **W1476** While the window is under 760 px high and the chat shows, the centre shall hide the line of shortcuts, the repo and model over the title and the line of shared criterion ids, so that at 900x600 the conversation has at least 200 px; the header's tools shall go under the title when they leave it less than 340 px. Ceiling: jsdom has no layout; the test reads the rules and the heights are measured in the real app.
  Proof: src/renderer/chat.test.ts a short window gives its room to the conversation
- **W52** (amended) Main shall open in the browser only a link it returned from a create or that is
  in its latest MR listing — a link from an earlier listing no longer counts — and clone only into
  the folder its own picker returned last; anything else from the window shall be ignored. It shall also open, only on the press of a link of the conversation (W1472), an address whose parsed protocol is `http:` or `https:`.
  Proof: src/main/forge/guards.test.ts only links and folders main handed out are accepted
  Proof: src/main/chat.test.ts a link of the conversation opens only over http
- **W77** (amended) When the person chooses Trabajo → Modo foco (⌘⇧F) with a workspace selected, the Trabajo screen shall hide the sidebar and «Qué me toca» and keep that workspace's chat or terminal, as chosen (W1470), and Libretto panel (folded behind its button below 1240 px, W521), showing «Salir del foco»; choosing it again, pressing «Salir del foco» or entering «Todos» (W81) shall restore them; the menu item shall be disabled unless Trabajo is shown with a workspace selected; switching workspace keeps focus on the new one; focus shall not be stored across restarts. One test holds a case per clause. The clause about the folded panel is proved by W521's `.body.focus` case; this test is unchanged.
  Proof: src/renderer/focus.test.ts focus keeps only the chosen workspace
  Proof: src/renderer/chat.test.ts focus mode keeps the chat
- **W23** (amended) When Atril launches for the first time, it shall run the tutorial over the 26 steps of «Pasos» in that order, after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; the `workspaces` step shall highlight the list of projects and tell the project, its tasks, the mark and the fact, and the `terminal` step the centre, naming the chat and the terminal; a step that is not optional and has no element (start-mode and palette always, mr-tools while no MR is listed) shows centred, and the optional steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
  Proof: src/renderer/tutorial.test.ts the centre step names the chat and the terminal

## Approach

### Summary

Main reads the transcript backwards in blocks and turns lines into messages with one pure function; the window asks for a page, follows, and draws. Nothing about how the agent runs changes.

### Technical context

TypeScript, Electron, React 19, no new dependency. New: `src/main/chat.ts` (reader and follower), `src/renderer/chat/Chat.tsx`, `src/renderer/chat/Markdown.tsx`. Touched: `src/preload/api.ts` and `index.ts` (`chat.page`, `chat.follow`, `chat.onNew`), `src/main/index.ts` (wiring), `Workspace.tsx` (switch), `styles.css`, i18n, `user-map.md`. Transcript names: `transcriptsFile(session)`; a path is listed once (W92), so after going back to an earlier session the last line is not the newest: the most recent `mtime` is. `readNew` is private and copied in `cost.ts` and `redgreen.ts`: it moves to `src/main/jsonl.ts`, used by the three; the follower also keeps the file's `ino`. `Composer.tsx` tells the chat what it sends.

### The approach

- `messagesOf(lines)`: pure, keeps a map of tool id to its step so a result marks its error. A `did` groups until a text or a person's line. Ids are the line's `uuid` plus the block number.
- A page: read 256 KB blocks from an end offset backwards, cut at line breaks, until 60 messages; past 4 MB what gave no message is let go. A cursor is the byte offset of the page's first line with the file's `ino`, given back as is and checked in main; one from another file gives the last page. A line longer than 4 MB is skipped.
- A page never starts inside a `did`: it goes back to the run's first tool, up to 4 MB. The results read in a page whose tool is older are carried in its cursor, for the older page.
- Following: the 1-second timer of the shape `cost.ts` has, one work at a time per window, `readNew` from the page's end; a last `did` that grows is sent again with the same id, and the window replaces by id.
- The window keeps the pages of the selected work only. The end is kept with `scrollTop`, and an added page above restores the distance to the bottom.
- `Markdown.tsx`: blocks by line, then inline marks; React elements only.
- The switch is stored in `ui.json` with the other choices of the window.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Agent SDK | rewrites tmux, hooks, states and reopening; can come later behind the same `chat.*` calls |
| Reading the tmux pane | wrapped, coloured and cut text; no structure |
| Reading the whole file | 209 MB on opening |
| A markdown library and a sanitiser | two dependencies and an HTML path to guard, for what 150 lines draw |

### Risks

| Risk | What catches it |
|---|---|
| The format changes | every field by type; unreadable falls back to the terminal (W1473); a test with real line shapes and invented text |
| A long conversation slows the window | 60 messages a page; measured in the real app with a 200 MB file: the first page under 300 ms |
| A secret in a tool's argument | the same line the terminal already shows; nothing new is stored or sent |
| The question shows twice, in the chat and in its card | an open question is not in the chat: its tool use has no result yet and W1463's `did` leaves out `AskUserQuestion`, whose answer shows as the person's |

### Validation and rollback

`pnpm check`, mutation on `chat.ts` and `Markdown.tsx`, and a drive of the real app with a fake agent that writes a transcript. W1465 must be seen red with a cursor off by one line; W1466 with a file replaced under the same name. Rollback: revert the request; nothing migrates and an unknown key in `ui.json` is ignored.

### Complexity deliberately kept

Reading backwards by blocks: `readTail` of `cost.ts` is simpler and gives one fixed tail, which cannot page.

## Checklist

- [x] a work's last messages read and shown in the centre, with the switch · Closes: W1462, W1463, W1464, W1467, W1470, W1473, W1476, W77, W23
  Evidence: chat.test.ts and chat.test.tsx red, then green; driven in the real app at 1240 and 900 px, both themes · Mutation: chat.ts 96.5% (655/679), jsonl.ts 84.6% (11/13), Workspace.tsx 91.2% (93/102), each survivor in the allowlist; index.ts 0% (0/5), below the floor: two lines of wiring, driven in the real app
- [x] new messages by themselves, and what I send · waits on box 1 · Closes: W1466, W1468, W1471, W1474, W1475
  Evidence: chat.test.ts, followed.test.tsx and compact.test.ts red, then green; a followed conversation recorded in the real app · Mutation: Chat.tsx 96.0% (337/351), Compact.tsx 96.9% (31/32), each survivor in the allowlist; Composer.tsx 100% (6/6)
- [x] earlier messages · waits on box 1 · Closes: W1465, W1469
  Evidence: chat.test.ts «older pages join without gaps» and «the messages of one line are never in two pages» red, then green · Mutation: in chat.ts and Chat.tsx, above
- [x] formatted text and its links · waits on box 1 · Closes: W1472, W52
  Evidence: markdown.test.ts red, then green; a link opened only over http · Mutation: Markdown.tsx 99.2% (247/249), each survivor in the allowlist

## Review findings

One cold reviewer, 2026-12-24: every cited proof passed but W23's, whose test did not exist; 1 blocks, 4 should-fix and 3
nits, all fixed, each with a test: a line of spaces that froze the window for 90 seconds; a listener added on every change
of work; a sent message mistaken for an older equal one after changing view; messages with no speaker and no announcement
for a screen reader; links with brackets; the focus after closing the code; a page of another transcript joined to this one.
