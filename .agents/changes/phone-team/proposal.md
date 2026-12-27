# phone-team

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «siempre lo principal es el trabajo de los subagentes y los bots»; «Que en el móvil se vean bots»; «Adelante con todo me gusta las últimas propuestas que me has hecho. Me encantan tira hacia adelante y para terminar con la parte del móvil.» (Pau, 27 Dec 2026).
> «En el móvil si no hay conexión en el chat que ponga que está reconectando la conexión» (Pau, 27 Dec 2026).

## Reading

A work on the phone has three sides, one press apart: what is said, who is at it, and what has changed. A line of code can be spoken about. And a bot is talked to as an agent is.

## Decision log

### Session 2026-12-27
- Q: Which design? → A: the drawings «Equipo», «Cambios» and «Hablar con un bot», approved.
- Q: The drawing has «Pasos» too? → A: no: the step of Libretto goes on top of the team (assumed; the last sketch he saw has it so).
- Q: Does a line that is spoken about go at once, or are they kept to send together, as on the Mac? → A: at once, one at a time (assumed: on a phone a pile of notes is one more thing to look after).
- Q: The buttons over a bot's box («Crear tarea», «Avisar menos»)? → A: none: OpenBot offers no such thing, and a new task is one press away (assumed).
- Q: Routines, instructions and face of a bot? → A: on the Mac (assumed).

## Scope boundaries

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.
Out: «More» and the new task as a sheet (the next change); the Mac's window.

## Outcomes

Opening a work on the phone shows its conversation with two tabs beside it: «Team 3» and «Changes 4». In «Team», the step of Libretto on top and each subagent with what it is doing now; pressed, what it was asked, its steps and its answer. In «Changes», a line pressed opens a box under it, and what is written there reaches the agent with the file, the line and its code. Pressing a bot's name in the home opens its conversation, with a box to write to it.

## Constraints

- A team is read only while its tab is on screen: every transcript is read for it.
- What a step, an ask or an answer of a subagent names goes from the folder of the work when it is in it, and with the home as `~` when it is not; nothing else is taken out, as in what an agent says in its conversation. A step is cut at 80 characters after the folder of the work is taken out, on the Mac too (W1522).
- What is written is kept in the phone until it lands (PH19), and is on its way once (PH17).
- Buttons at least 44 px tall; a line of code is as tall as its text, and each is a button named by its number and its text.

## Prior decisions

- (2026-12-27, phone-team) The three sides of a work share one step of the phone's history: its back gesture leaves the work, never goes from tab to tab.
- (2026-12-27, phone-team) Words about a line reach the agent as the Mac sends them (`messageOf`), by the message box's own door.

## Task breakdown

- The tabs of a work.
- Its team.
- Words about a line.
- A bot's conversation.
- The line of the connection.

## Verification criteria

### Of `mobile`

- **PH54** While a work is open, the page shall show under its title three tabs, «Chat», «Team» with how many subagents run, as the home says it (PH53), and «Changes» with how many files, the number only when it is known and not zero; pressing one shall show that side, and the phone's back gesture shall leave the work from any of them. «See changes» of a card shall open the work on «Changes».
  Proof: src/renderer/phone/team.test.tsx a work has three sides, and going back leaves it
- **PH55** While «Team» is on screen, the page shall ask with each look of the works for the subagents of that work, and list them as PH56 orders them, each with its kind, how long it has run or ran (nothing when it was cut off: it is not known), what it was asked in a line, its last step or, once it ended, the first line of its answer, and how many steps, of the latest 200; the step of Libretto with its parts is in the heading, that every side has. Pressed, one shall show its whole ask as the Mac keeps it when it says more than that line, its latest steps and its answer. Without subagents it shall say so.
  Proof: src/renderer/phone/team.test.tsx each subagent says what it is at, and pressed, all it did
  Proof: src/renderer/phone/team.test.tsx the team is asked for only while it is on screen
- **PH56** When a phone asks for `team` with a work, the system shall answer its subagents joined by id, those that run first and the latest of each first, with what each was asked (its description, and its prompt), its latest 40 steps and how many of them the Mac read, and its answer; in all three a file of the work from its folder and the home as `~`; a subagent whose transcript cannot be read shall come with its kind, its times and its description alone.
  Proof: src/main/phone/ops.test.ts a team goes with what each one did, and nothing of where
- **PH57** When a line of a changed file is pressed, the page shall open a box under it with its number; «Ask for it» shall give the agent the file, the line, its code and the words by the message box's door, and close the box saying «Sent»; if it does not land, the box shall stay with the words and why. While the agent waits for a question or a permission, the box shall say to answer it first and not send. A line that was removed shall take no words. One box is open at a time in a file; the words of each line are its own and stay with its number (PH19), also after folding the file, leaving, or the agent writing it again; what is sent is the line as it is on screen.
  Proof: src/renderer/phone/team.test.tsx a line is spoken about
  Proof: src/renderer/phone/team.test.tsx what does not land keeps its words
  Proof: src/renderer/phone/team.test.tsx why it did not land is there for who looked away meanwhile
- **PH58** When the name of a bot is pressed in the balloon or among all that wait, the page shall open its conversation over the home: what it was asked and what it answered, oldest first, with how each message stands, the first thing it waits for with its answers, as its balloon has it, and a box to write to it. What is written shall stay in the box until it lands, and be in the conversation as soon as it does.
  Proof: src/renderer/phone/bot.test.tsx a bot is talked to
  Proof: src/renderer/phone/bot.test.tsx what a bot does not get stays in the box
  Proof: src/renderer/phone/bot.test.tsx why a bot did not get it is there for who left meanwhile, and what is new is in sight
- **PH59** When a phone asks for `bot` with its id, the system shall answer its name, its face, what it waits for and its latest 30 messages; with one that OpenBot no longer lists, that it is gone; with OpenBot closed, that it is, and the page shall keep what it had read. When it asks for `bot-say`, the system shall send the text through the window's own handler.
  Proof: src/main/phone/ops.test.ts a bot's conversation is read and written in
- **PH21** (amended) If the Mac does not answer, or the phone says that it has no network, then every screen of the page shall say, in a line under its title that stays in sight however far one has scrolled, «Reconnecting with your Mac…» and from when what is seen is: the last look at the works, or in the MRs the last reading of theirs; when nothing was ever read, or the clocks do not agree, what PH22 and the pairing already say. It shall keep what is seen on screen, go on asking each 3 seconds and at once when the network is back, and take the line away when it answers. What is written meanwhile shall stay in its box.
  Proof: src/renderer/phone/phone.test.tsx a conversation without the Mac says that it is reconnecting
  Proof: src/renderer/phone/phone.test.tsx every screen says that it is reconnecting
- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find`, `read`, `bot-answer`, `bot-allow`, `team`, `bot` or `bot-say`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/server.test.ts only what is on the list is run
- **PH18** (amended) When a work is opened, the page shall show its latest messages, «Earlier messages» while there are more, what the agent did as one line per stretch, the same question as the home, a box to write and, on any of its sides, a button to pause a working agent or let a paused one go on, and why it could not; the phone's back gesture shall go back to where it was opened from.
  Proof: src/renderer/phone/phone.test.tsx a conversation is read and written in
- **PH40** (amended) When «Changes» of a work is on screen, by its tab or by «See changes» of its card, the page shall list the work's changed files, each with its lines added and removed and whether it is new or deleted, and say so when there are none; pressing one shall read it and show its lines coloured and signed, with a mark between two stretches that are not together; pressing it again shall fold it. Of one that is binary, too large, gone or without a changed line it shall say that and offer nothing. If the Mac does not give the list or a file, then the page shall say why with «Try again».
  Proof: src/renderer/phone/changes.test.tsx what a work has changed is read on the phone
  Proof: src/renderer/phone/changes.test.tsx a file that cannot be read says why
- **PH49** (amended) While something waits, the balloon under the row shall show one thing that waits: the one it was showing or the person pressed in the row, while that still waits, whatever else begins to wait; otherwise the first (works by the longest wait, then bots). It shall have the title of the work, that opens its conversation, or the bot's name, that opens its own (PH58), its place among all that wait («1 of 3»), a bot counting once however much it asks, and what it asks as PH16 says, its options in a row that wraps, without the descriptions that they carry, which «See more» shows. When it no longer waits, the first of those left shall take its place. Behind it an edge shall be drawn for each other one, two at most.
  Proof: src/renderer/phone/faces.test.tsx the balloon has the one that waits longest, and answering brings the next
  Proof: src/renderer/phone/faces.test.tsx what the person pressed stays while it waits
  Proof: src/renderer/phone/bot.test.tsx a bot is talked to
- **PH23** (amended) If something moves in the home, in all that waits, in the MRs, in one of them, in any side of a work, in the search or in a bot's conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx a press just after something moved counts for nothing
  Proof: src/renderer/phone/team.test.tsx a press just after the Mac is back counts for nothing

## Approach

- `Work.tsx` (new) is the frame of an open work: title, pause, tabs, and one side: `Talk`, `Team` or `Changes`, each with its own `main`. `Screen` gets `side` in the place of `changes`; a tab replaces the step of the history.
- `useFollowed` (new, `mac.ts`) asks for something with each look at the works, one at a time; `Talk` already did, and `Team` and `Bot` do as well.
- `changes` is asked for when the work opens, for the number of its tab, and again when its side comes on screen.
- `Code` takes `onLine` and draws each line that is in the file as a button, and what goes under one. The words use `messageOf` of the Mac's `code/asks.ts` and the op `write`.
- `Bot.tsx` (new): turns as bubbles, `BotAnswer` for what it waits for, the box of `Talk`.
- Beaten: a page for each side with its own back (three gestures to leave a work); keeping notes to send together (one more list to look after on a phone); steps of the subagents within `now` (reads every transcript each 3 seconds from the home).

### Risks

- A long team is heavy to read: only on screen, one request at a time.
- A press on a line by accident while scrolling: it opens a box and sends nothing.

### Validation and rollback

The proofs named above, red first; the app driven at 390 px, light and dark. Rollback: revert the request.

## Review findings

A cold reviewer ran the 20 proofs: all passed. Three findings and two questions.

- should-fix · sometimes · sticks: the line «Reconnecting» comes and goes over what is pressed, and nothing held a press just after it (PH23). Fixed: that line is watched too.
- should-fix · sometimes · sticks: why words did not land was lost with the side that was closed meanwhile (PH57, PH58). Fixed: it is kept while the words are.
- should-fix · sometimes · sticks: a subagent that was cut off went on counting its time (PH55). Fixed: it shows none.
- Question: where the focus goes once a line is asked for. Fixed: to «Sent».
- Question: what is new in a bot's conversation past its 30 messages was not scrolled to. Fixed: it follows the last one, not how many.
- Left: a bot's conversation goes to its end when its state changes, also while older turns are read.

## Checklist

- [x] A work has its three sides, «Look again» in the frame while «Changes» is on screen · Closes: PH54, PH18, PH40
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (75/75), team.ts 100.0% (15/15), Bot.tsx 98.6% (70/71), Changes.tsx 100.0% (18/18), Code.tsx 100.0% (30/30), Home.tsx 100.0% (20/20), Mr.tsx 100.0% (5/5), Note.tsx 100.0% (56/56), Phone.tsx 96.6% (57/59), Talk.tsx 97.3% (36/37), Work.tsx 98.9% (91/92), mac.ts 92.3% (24/26), screen.ts 100.0% (12/12), subagents.ts 90.0% (9/10), Team.tsx 99.0% (104/105); survivors justified in the allowlist
- [x] Its team · waits on box 1 · Closes: PH55, PH56, W1522
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (75/75), team.ts 100.0% (15/15), Bot.tsx 98.6% (70/71), Changes.tsx 100.0% (18/18), Code.tsx 100.0% (30/30), Home.tsx 100.0% (20/20), Mr.tsx 100.0% (5/5), Note.tsx 100.0% (56/56), Phone.tsx 96.6% (57/59), Talk.tsx 97.3% (36/37), Work.tsx 98.9% (91/92), mac.ts 92.3% (24/26), screen.ts 100.0% (12/12), subagents.ts 90.0% (9/10), Team.tsx 99.0% (104/105); survivors justified in the allowlist
- [x] Words about a line · waits on box 1 · Closes: PH57
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (75/75), team.ts 100.0% (15/15), Bot.tsx 98.6% (70/71), Changes.tsx 100.0% (18/18), Code.tsx 100.0% (30/30), Home.tsx 100.0% (20/20), Mr.tsx 100.0% (5/5), Note.tsx 100.0% (56/56), Phone.tsx 96.6% (57/59), Talk.tsx 97.3% (36/37), Work.tsx 98.9% (91/92), mac.ts 92.3% (24/26), screen.ts 100.0% (12/12), subagents.ts 90.0% (9/10), Team.tsx 99.0% (104/105); survivors justified in the allowlist
- [x] A bot's conversation · Closes: PH58, PH59, PH49, PH5, PH23
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (75/75), team.ts 100.0% (15/15), Bot.tsx 98.6% (70/71), Changes.tsx 100.0% (18/18), Code.tsx 100.0% (30/30), Home.tsx 100.0% (20/20), Mr.tsx 100.0% (5/5), Note.tsx 100.0% (56/56), Phone.tsx 96.6% (57/59), Talk.tsx 97.3% (36/37), Work.tsx 98.9% (91/92), mac.ts 92.3% (24/26), screen.ts 100.0% (12/12), subagents.ts 90.0% (9/10), Team.tsx 99.0% (104/105); survivors justified in the allowlist
- [x] The line of the connection, on every screen · waits on the others · Closes: PH21
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (75/75), team.ts 100.0% (15/15), Bot.tsx 98.6% (70/71), Changes.tsx 100.0% (18/18), Code.tsx 100.0% (30/30), Home.tsx 100.0% (20/20), Mr.tsx 100.0% (5/5), Note.tsx 100.0% (56/56), Phone.tsx 96.6% (57/59), Talk.tsx 97.3% (36/37), Work.tsx 98.9% (91/92), mac.ts 92.3% (24/26), screen.ts 100.0% (12/12), subagents.ts 90.0% (9/10), Team.tsx 99.0% (104/105); survivors justified in the allowlist
