# Mobile

Governs: src/main/phone/** src/renderer/phone/** src/preload/phone.ts src/renderer/settings/Phone.tsx

The person looks after their agents from the phone, away from the desk and on the same network: a page that the Mac serves, only when the person has turned it on, encrypted for each phone that was let in with a code.

## Outcomes

### Atril from your phone (phone, 27 dic 2026)

In Settings the person turns on «Phone», scans a code and, from then on, that phone shows their works with what waits for them on top. There they answer a question, allow or refuse what an agent asks, read the conversation, write, pause, let go on, and start a task. Off, the Mac listens on nothing. «Remove» puts a phone out at once. What the person was writing is there when they come back.

### The phone's page is an app (phone-install, 27 dic 2026)

On an iPhone, what is kept on the home screen has Atril's icon and name, opens with nothing of the browser around it and is already connected. The page tells how, in the words of that phone, and does not say it again once it is an installed app or the person has said «Got it» (on Android over HTTP the icon opens the browser, so there it is the button).

### Merge requests on the phone (phone-mrs, 27 dic 2026)

At the bottom of the phone there are two places, «Works» and «MRs». In «MRs» what waits for the person goes first, the most critical above. An MR opens with what it is about, what people say, each with the lines it is about, and its files. The person answers a thread, or has Claude write the answer and changes it before sending, and approves the ones they were asked to review.

### The phone's home (phone-home, 27 dic 2026)

Opening the page, the person reads in one line how many wait for them, how many work and how many are ready. Each work shows how far it is and what it is doing. A question takes one press. From a finished work, or from its conversation, «See changes» lists its files and opens each one with its lines coloured.

### Finding from the phone (phone-find, 27 dic 2026)

From the works, a magnifying glass opens the search. Typing «cart» shows the projects, repos and files with that in their name. Pressing a repo downloads it on the Mac and opens a new task with it chosen; pressing a file shows it.

### The phone's faces (phone-faces, 28 dic 2026)

Opening Atril on the phone shows how many wait, their faces, the bots, and the first question with its answers in one row of buttons. Answering brings the next. The works below say which subagents they have running and at what.

### The team of a work on the phone (phone-team, 28 dic 2026)

Opening a work on the phone shows its conversation with two tabs beside it: «Team 3» and «Changes 4». In «Team», the step of Libretto on top and each subagent with what it is doing now; pressed, what it was asked, its steps and its answer. In «Changes», a line pressed opens a box under it, and what is written there reaches the agent with the file, the line and its code. Pressing a bot's name in the home opens its conversation, with a box to write to it.

### Subagents with their time and branch (subagent-tags, 28 dic 2026)

«Team» on the phone says of each subagent the branch it made.

### Compact from an icon (compact-icon, 28 dic 2026)

- A conversation can be compacted from the phone, with the same icon as on the Mac.

### Commands as a console (chat-console, 28 dic 2026)

- What the agent runs, and how it ended, is read and copied from the phone in the same console as on the Mac.

### What a permission does (permission-facts, 28 dic 2026)

- A permission says on the phone what it does, and can be given for the whole work.

### Bots you create (bot-new, 28 dic 2026)

- A bot is asked for from the phone.

### The phone's third place (phone-more, 28 dic 2026)

From the sofa one sees whether something is down, whether the tests pass and how much of the plan is left, two presses away at most, and asks for a task without leaving where one was.

### Everything the chat can receive (chat-events, 28 dic 2026)

- Why the agent stopped, and what happened in the conversation, is read from the phone in the same words as on the Mac.

### When Claude itself stops (api-stop, 28 dic 2026)

- A turn that Claude failed is read on the phone as what it is, once, with what can be done from there.

### Why a pod fell (pods-why, 28 dic 2026)

- Away from the Mac, the notice of a fall says why too.

## Scope boundaries

### Atril from your phone (phone, 27 dic 2026)

In: `src/main/phone/`, `src/renderer/phone/` (the page), the card in Settings, the QR, the closed list, `electron.vite.config.ts`, the user map.

Out: MRs, notices, pods, bots, Jira, QA and pictures of the conversation from the phone (second change); notices pushed to the phone; use away from the Wi-Fi; HTTPS; more than one Mac; choosing model, effort, branch or automatic mode for a new task (it starts with the person's usual ones, in manual); connecting accounts from the phone.

### The phone's page is an app (phone-install, 27 dic 2026)

In: the icon and the name, the page that says how, the words in Settings.

Out: HTTPS, a manifest and a service worker (they do nothing without it); notices with the phone locked; the stores.

### Merge requests on the phone (phone-mrs, 27 dic 2026)

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: merging, asking for changes, resolving, reactions, comments on a line, applying a proposed change, giving work to an agent, scoring, lens reviews, commits and checks, creating an MR; notices and pods (next change).

### The phone's home (phone-home, 27 dic 2026)

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: searching projects and files, notices, the plan (next changes); commenting on a line, editing a file, tests and proofs; the window of the Mac.

### Finding from the phone (phone-find, 27 dic 2026)

In: `src/main/phone/files.ts` (new), its channels, `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the MCP's list, the words of the «Phone» card, the user map.

Out: searching inside files, changing, sending or giving a file to an agent; PDF and video; choosing where a repo goes; the Mac's own window.

### The phone's faces (phone-faces, 28 dic 2026)

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: a bot's conversation, «Team» in a work, «More», the new task as a sheet; an «Install» button on Android (it needs HTTPS); the Mac's own window; pods.

### The team of a work on the phone (phone-team, 28 dic 2026)

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.
Out: «More» and the new task as a sheet (the next change); the Mac's window.

### Subagents with their time and branch (subagent-tags, 28 dic 2026)

- Out: the home, that lists the subagents of a work by name (PH51).

### Compact from an icon (compact-icon, 28 dic 2026)

- In: a work's conversation. Out: a bot's; changing the model or the effort.

### Commands as a console (chat-console, 28 dic 2026)

- In: the commands of a work's conversation. Out: what the other tools were used on; the commands of subagents and bots.

### What a permission does (permission-facts, 28 dic 2026)

- In: the card of a permission. Out: those of a bot.

### Bots you create (bot-new, 28 dic 2026)

- In: asking for one and seeing what is left. Out: its label once made, that is changed on the Mac.

### The phone's third place (phone-more, 28 dic 2026)

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, its page's styles, the user map.
Lands after `bot-new`.
Out: the logs of a pod, launching tests, moving anything on the board, the security screen; automations.

### Everything the chat can receive (chat-events, 28 dic 2026)

- In: the events of a work's conversation. Out: signing in to Claude from the phone, that opens a program on the Mac; notices for these events.

### When Claude itself stops (api-stop, 28 dic 2026)

- In: the wait of W1684 in the home and in a conversation. Out: signing in to Claude from the phone.

### Why a pod fell (pods-why, 28 dic 2026)

- In: the list of notices of the phone. Out: asking Claude from the phone to look into a pod.

## Constraints

### Atril from your phone (phone, 27 dic 2026)

- Off by default; no port open while it is off.
- No token, no key of another phone and no path that Atril itself adds (attached files, pictures, what a tool worked on) in any answer; what the person and the agent wrote goes as they wrote it.
- No call to Claude of its own.
- Every request with a body is refused before it runs if it cannot be decrypted, is old or was already seen.
- The page asks nothing of the Internet.
- A press on the phone never counts for something the person did not have on screen.
- Buttons at least 44 px tall; text boxes at 16 px or more (iOS zooms below it); light and dark as the phone.

### The phone's page is an app (phone-install, 27 dic 2026)

- The icon is the only thing served besides the page; it says nothing of the person.
- What waits for the person stays first.

### Merge requests on the phone (phone-mrs, 27 dic 2026)

- The list of what a phone can ask for stays closed; each new thing runs the window's own handler.
- Nothing is sent to a forge without a press for that very text or that very commit.
- Claude is only called by the press that says so.
- Buttons at least 44 px tall; code no smaller than 13 px, and it never makes the page scroll sideways.

### The phone's home (phone-home, 27 dic 2026)

- The list of what a phone can ask for stays closed; each new thing runs the window's own handler.
- Buttons at least 44 px tall; code no smaller than 13 px, and it never makes the page scroll sideways.
- What a colour says is also said in words.

### Finding from the phone (phone-find, 27 dic 2026)

- What the phone can ask for stays a closed list, and each thing runs a handler of the window.
- What is typed never becomes part of a command: it goes as one argument, with what Spotlight's own language would read escaped.
- The only paths a phone sees that Atril adds are those of the files it searched for and of a refused download, always from the home, `~`.
- A folder the Mac asks permission for is read only if the person gave it: the refusal is said, never got round.

### The phone's faces (phone-faces, 28 dic 2026)

- Nothing of a bot goes to the phone but its id, name, face, what it waits for and its latest message.
- Buttons at least 44 px tall, also in the balloon and in the row.
- What waits is never told by colour alone.
- How to install the page goes before what waits, until it is installed or put away: the person asked for it to be the first thing; this replaces what phone-install said ("What waits for the person stays first").
- With motion reduced, nothing turns nor slides.

### The team of a work on the phone (phone-team, 28 dic 2026)

- A team is read only while its tab is on screen: every transcript is read for it.
- What a step, an ask or an answer of a subagent names goes from the folder of the work when it is in it, and with the home as `~` when it is not; nothing else is taken out, as in what an agent says in its conversation. A step is cut at 80 characters after the folder of the work is taken out, on the Mac too (W1522).
- What is written is kept in the phone until it lands (PH19), and is on its way once (PH17).
- Buttons at least 44 px tall; a line of code is as tall as its text, and each is a button named by its number and its text.

### Subagents with their time and branch (subagent-tags, 28 dic 2026)

- Nothing wider than 390 px, whatever the name of the branch.

### Compact from an icon (compact-icon, 28 dic 2026)

- Nothing wider than 390 px; the icon takes a press of 44 px.

### Commands as a console (chat-console, 28 dic 2026)

- The phone never learns where the work is, nor the person's home.
- Each look brings the page again: of an answer goes only its end.
- Nothing wider than 390 px; a press takes 44 px.

### What a permission does (permission-facts, 28 dic 2026)

- Who asks from outside never decides what is safe: main judges again.

### Bots you create (bot-new, 28 dic 2026)

- What the person wrote does not leave the Mac but to their own phone, encrypted, and to who comes in by the door of the MCP.

### The phone's third place (phone-more, 28 dic 2026)

- What «More» shows is asked for only while it is on screen: `kubectl` runs in the Mac for the pods.
- Nothing about where things are on the Mac (PH5).
- Presses of 44 px, text of 16 px where one writes, 360 px of width.

### Everything the chat can receive (chat-events, 28 dic 2026)

- The phone never learns where the work is, nor the person's home.
- Nothing wider than 360 px; a press takes 44 px.

### When Claude itself stops (api-stop, 28 dic 2026)

- What opens a program on the Mac is not asked for from the phone.

### Why a pod fell (pods-why, 28 dic 2026)

- The answer goes as every other text of a notice: with no path of the Mac.

## Prior decisions

### Atril from your phone (phone, 27 dic 2026)

- (2026-12-27, phone) The phone is a web page served by the Mac on the local network over HTTP, each body encrypted with AES-256-GCM and a key per phone. No TLS, no cloud. Ceiling: the page itself travels in clear, so it is for a network one trusts; an HTTPS address replaces it.
- (2026-12-27, phone) The phone runs only a closed list of operations, each over the window's own handler; widening it is a change with a contract.
- (2026-12-27, phone) The code's key only serves to pair, once: the phone gets its own in the answer, encrypted. Ceiling: who has a photo of the code and also recorded the network while it was used can read that answer; a key agreement (X25519) replaces it if it ever matters.
- (2026-12-27, phone) Fixed port 47801, and only on the address where the person turned it on; taken or gone is a trouble that is told, never another port or address.
- (2026-12-27, phone) The key lives in the page's address after `#`, that browsers do not send: the icon on the home screen of an iPhone does not share the browser's storage.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| An app for each system | two stores, a paid account, a week each; the page does the same today |
| HTTPS with a certificate of our own | the phone would show a warning and each system has its own steps to trust it |
| Widening the MCP door to the network | it is for programs, answers in MCP and asks the person for leave: here the person is the one asking |
| Serving the window's own page to the phone | made for 900 px and `window.atril`; two thirds would need another design |
| WebSocket | another dependency and protocol; asking every 3 s on a local network costs nothing visible |
| Keeping the key only in `localStorage` | on an iPhone the icon of the home screen does not see the browser's |

#### Decision log, answers as given (2026-12-27)
- Q: Installed app or web page? → A: a web page, opened by a QR and kept on the home screen (assumed: nothing to install or sign; the person said a PWA is fine).
- Q: What does the phone go through? → A: a server of its own in main, that runs a closed list of the window's own handlers (assumed: the MCP door is for programs of this Mac and asks the person for leave; the phone is the person).
- Q: How is it encrypted without HTTPS? → A: each body with AES-256-GCM and a key per phone that never travels in clear; in the page with `@noble/ciphers` (MIT), as browsers give `crypto.subtle` only to secure pages (assumed).
- Q: What can go wrong with that? → A: the page itself arrives in clear, so any device of the same network that gets in between (not only the router) could change it, take that phone's key and, with it, write to the agents until the phone is removed. It is accepted for now, as the person asked for a local connection; Settings says it in those words, and the door only opens in the network where the person opened it (assumed; an HTTPS address ends it).
- Q: Notices with the phone locked, or offline? → A: not now: a browser wants HTTPS for both (assumed; when Atril has an HTTPS address).
- Q: What is the same network? → A: the same address of the Mac and the same router (its hardware address): an address alone repeats from one café to the next (assumed).
- Q: Can a phone allow something Atril knows only by the name of its tool? → A: no: that is looked at on the Mac (assumed).
- Q: What if what waits changes while the person reads it? → A: the answer goes with what was on screen, and one to something else is not given (assumed).

### The phone's page is an app (phone-install, 27 dic 2026)

- (2026-12-27, phone-install) The Mac serves the icon at an address of its own: an iPhone takes no icon written inside the page.
- (2026-12-27, phone-install) No manifest while the page goes over HTTP: Android ignores it there, and on an iPhone its start address would take the place of the one that carries the key.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The icon as `data:` in the page | an iPhone only takes icons from an http address |
| A manifest now | see Prior decisions |
| Saying it only in Settings, on the Mac | whoever installs has the phone in their hand |

#### Decision log, answers as given (2026-12-27)
- Q: An app of each store, or the page kept as an app? → A: the page (assumed: he said a PWA is fine; a store wants a paid account and a review).
- Q: What does Android give without HTTPS? → A: an icon that opens the browser; Chrome only installs from an HTTPS address. Said to the person; an HTTPS address through Tailscale is asked and is another change (assumed).
- Q: Where is it said? → A: in the page, below what waits for the person, until it is installed or put away (assumed).

### Merge requests on the phone (phone-mrs, 27 dic 2026)

- (2026-12-27, phone-mrs) The forges are read from the phone only when an MR screen is opened, seen again after a minute, or by a press: never on a clock, as each reading spends the person's calls.
- (2026-12-27, phone-mrs) The phone does not merge. Whoever adds it settles first what stands for the Mac's checks and its question.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The window's `Thread` and `CodeView` on the phone | they bring reactions, changes to apply and picking lines, and styles for a wide page |
| Reading the forges with the works, every 3 seconds | 1200 readings an hour, each of several calls |
| Tabs that each leave a step in the history | going back would walk through the tabs instead of leaving |

#### Decision log, answers as given (2026-12-27)
- Q: All that the Mac's page does, or a part? → A: read, answer a thread, let Claude write the answer, approve (assumed: the four things done away from the desk; the rest needs to see much code at once).
- Q: «Ask for changes», as in the sketch? → A: not now: Atril does not do it on the Mac either (assumed).
- Q: Merge from the phone? → A: no (assumed: it cannot be undone, and the sketch does not have it).
- Q: How often is the list read? → A: when its screen is opened or seen again, at most once a minute, and when it is pressed (assumed: each reading costs calls to the forge, that has a limit; the works are read every 3 seconds because they are on the Mac).
- Q: One press to approve? → A: two, as on the Mac: the second says who will see it (assumed).

### The phone's home (phone-home, 27 dic 2026)

- (2026-12-27, phone-home) On the phone an option is an answer: one press gives it. What protects from a wrong one is that a press just after something moved counts for nothing (PH23).
- (2026-12-27, phone-home) Of a changed file the phone gets the changed lines and three around them, never the rest.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Whole files on the phone | hundreds of lines to pass by to find the three that changed |
| A confirmation after each option | the two presses there were, with another name |
| Counting the changed files on each card | git on every work every 3 seconds |

#### Decision log, answers as given (2026-12-27)
- Q: One press to answer, or pick and then «Answer»? → A: one press, as in the sketch (assumed: PH23 already drops the presses that come just after something moved; if it is wrong, «Answer» comes back).
- Q: And when the options carry sketches to compare? → A: pick and «Answer», as now: a press is how each sketch is seen (assumed).
- Q: How is progress shown? → A: a ring with the closed parts of Libretto's checklist, the one the worktrees have on the Mac (assumed).
- Q: Where is «New task»? → A: in the middle of the bar, on every screen that has it (the sketch).
- Q: Whole files or only what changed? → A: what changed with three lines around it (assumed: a whole file is long to read and to send).
- Q: A work landed whose agent still works, ready or working? → A: ready, as the Mac's mark (cold review; assumed).
- Q: Merged works? → A: in «The rest»: the Mac takes them to «Finished» (cold review; assumed).
- Q: Notices, plan and searching? → A: the next changes: each needs its own reading of the Mac (assumed).

### Finding from the phone (phone-find, 27 dic 2026)

- (2026-12-27, phone-find) A phone reads only the files that a search showed it since Atril opened, by their real path, and never one whose name or folder says it holds secrets.
- (2026-12-27, phone-find) Files are found by name with Spotlight: nothing of Atril's own reads the disk to index it.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Walking the disk | minutes, and every folder asks for permission |
| Reading any path the phone sends | a lost phone would read whatever one can name |
| GitHub's own search | other people's repos, one call for each key, and GitLab's is another one |

#### Decision log, answers as given (2026-12-27)
- Q: One search or one for each thing? → A: one box, the results in groups (assumed: on a phone, fewer places).
- Q: Which files? → A: by name, those of the person's home that Spotlight knows, never hidden ones, the Library, `node_modules`, nor those whose name says they hold keys or passwords (assumed; if more are wanted, the list is one function).
- Q: Can the phone read any path? → A: no, only what a search of this same Atril has shown (assumed: a lost phone should not be a way to ask for a path one knows).
- Q: What of a file can be read? → A: text up to 200 KB and pictures up to 3 MB; of the rest, that it is to be opened on the Mac (assumed).
- Q: Searching all of GitHub, or the person's repos? → A: the person's 100 latest, as on the Mac, and any other by its address (assumed).
- Q: Do the searches of others (the MCP) let a phone read? → A: no: only a phone searches here; the MCP has no such tool (cold review; assumed).
- Q: And a link? → A: it is shown only if where it leads could be shown, and read only while it leads to the same place (cold review; assumed).
- Q: Where is a repo downloaded? → A: where the Mac offers by default, beside the other projects (W1543); choosing a folder is for the Mac (assumed).

### The phone's faces (phone-faces, 28 dic 2026)

- (2026-12-27, phone-faces) The phone has one home: what waits, the bots and the works with their subagents, with no page of their own for the bots.
- (2026-12-27, phone-faces) One question at a time in a balloon; the others behind it, in the order they began to wait, the works before the bots, of which nobody says since when they wait.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A strip over the bottom bar | It hides the works under it, and the person chose the faces |
| A page for the bots | «no tengo que ir a muchas páginas» |
| The steps of each subagent in the home | It reads whole transcripts every 3 seconds |

#### Decision log, answers as given (2026-12-28)
- Q: Which design for the questions? → A: «La primera»: faces with a balloon, the bots always in sight.
- Q: And with two or three questions? → A: «me ha gustado»: one in sight, the others piled behind, «+2» opens them all, and answering one brings the next.
- Q: What does a bot's ring say? → A: that it works or that it waits; OpenBot gives no progress, so none is drawn (assumed; if it ever gives one, the ring closes as a work's).
- Q: What is said of a subagent? → A: its kind and what it was asked, not each step: reading every transcript each 3 seconds is too much (assumed; the steps go in the work's own «Team», in the next change).
- Q: Talking to a bot, «Team» and «More»? → A: the next change (assumed).
- Q: How soon does a bot's request show? → A: as on the Mac, that looks at OpenBot each minute while nobody is in «Bots» (assumed).

### The team of a work on the phone (phone-team, 28 dic 2026)

- (2026-12-27, phone-team) The three sides of a work share one step of the phone's history: its back gesture leaves the work, never goes from tab to tab.
- (2026-12-27, phone-team) Words about a line reach the agent as the Mac sends them (`messageOf`), by the message box's own door.

#### Decision log, answers as given (2026-12-28)
- Q: Which design? → A: the drawings «Equipo», «Cambios» and «Hablar con un bot», approved.
- Q: The drawing has «Pasos» too? → A: no: the step of Libretto goes on top of the team (assumed; the last sketch he saw has it so).
- Q: Does a line that is spoken about go at once, or are they kept to send together, as on the Mac? → A: at once, one at a time (assumed: on a phone a pile of notes is one more thing to look after).
- Q: The buttons over a bot's box («Crear tarea», «Avisar menos»)? → A: none: OpenBot offers no such thing, and a new task is one press away (assumed).
- Q: Routines, instructions and face of a bot? → A: on the Mac (assumed).

### Subagents with their time and branch (subagent-tags, 28 dic 2026)

- The branch goes under the text, and not at the right as on the Mac: there is no room beside the name (his choice, in the drawing).

### Compact from an icon (compact-icon, 28 dic 2026)

- The model and the effort are only read there: changing them stays on the Mac.

### Commands as a console (chat-console, 28 dic 2026)

- It is served over plain http, where the browser gives no clipboard.

### What a permission does (permission-facts, 28 dic 2026)

- One file of rules for all.

### Bots you create (bot-new, 28 dic 2026)

- The one that waits is kept by main: whoever asks for it, there is one.

### The phone's third place (phone-more, 28 dic 2026)

- Each row says its summary: whether it is worth opening is seen before.
- The board uses the same function as the Mac's to say in which column each work is.

#### Alternatives that lost

- Everything in `now`: it goes each 3 s, and `kubectl` with it.
- The rows that unfold, as in the prototype: with 60 pods the plan ends up a metre below.

#### Decision log, answers as given (2026-12-28)
- Q: What was drawn? → A: a bar with «Home», «MR», «More» and a round «+» apart; the new task as a sheet with the projects as chips; «More» with three rows, the plan with two bars, and the Mac.
- Q: And «Notices on this phone», with its switch, that was in the drawing? → A: it cannot be: a browser only gives notices to a page with a secure address, and Pau said no to HTTPS. In its place, the list of Atril's notices (assumed; it changes if he takes HTTPS up again).
- Q: Can one act from there? → A: only read: marking the notices as read, and opening the work or the MR they are about (assumed).
- Q: Spec reviewer, 27 Dec, nine findings → A: what PH20 and PH24 already promised stays; «It is done apart» is said by the project's own mode; three columns of the board, without reviews; tests count criteria; the cluster chosen in Atril; the plan is what Atril already read (assumed).

### Everything the chat can receive (chat-events, 28 dic 2026)

- As on the Mac, «Tell it to go on» writes in the box and sends nothing.

### When Claude itself stops (api-stop, 28 dic 2026)

- The conversation says it, as on the Mac (W1687).

### Why a pod fell (pods-why, 28 dic 2026)

- What the Mac shows below the notice (P40), the phone shows in the same line.

## Task breakdown

## Verification criteria

### Atril from your phone (phone, 27 dic 2026)

- **PH1** When the person turns the phone door on, the system shall listen on port 47801 of the Mac's address on its local network and on no other address, keep that it is on and in which network (that address and the hardware address of its router), and open again there when Atril starts; when it is turned off, it shall close the port and every connection. The address is the first private IPv4 (10/8, 172.16/12, 192.168/16) of an `en*` interface.
  Proof: src/main/phone/server.test.ts it opens where the person said and nowhere else
- **PH2** If the port is taken, the Keychain does not keep keys, the Mac has no local network, or it is in another than the one the door was turned on in, then the system shall listen on nothing and say which of the four it is (`taken`, `keychain`, `no-network`, `moved`). It shall look at the network when Atril starts, when the Mac wakes and every 30 seconds while on, close at once when it is another and open by itself when it is back; turning it on again while `moved` shall open it in the new one.
  Proof: src/main/phone/server.test.ts why it does not open is told
  Proof: src/main/phone/server.test.ts in another network it closes, and opens when back
- **PH3** When the person asks for a code, the system shall make one that lasts 10 minutes, in place of the one before: an address `http://<ip>:47801/#c.<id>.<key>` with a random id of 16 bytes and key of 32. When a phone says hello with it, the system shall answer, encrypted under the code's key, an id and a key of its own, keep that phone with its name (its browser's word for it: iPhone, iPad, Android, or Phone), and the code shall serve no more: a second hello with it, or one after 10 minutes, shall be refused.
  Proof: src/main/phone/server.test.ts a code pairs one phone, once
- **PH4** If a request comes from an unknown or removed phone, cannot be decrypted, or repeats one already seen, then the system shall answer 401 with nothing else and run nothing; if it was sealed more than 60 seconds away from the Mac's clock it shall run nothing and answer, encrypted, only `{ late }` with the Mac's time; if it does not name the door as it last opened, whatever the clocks say, it shall run nothing and answer, encrypted, only that `{ door }`, and the page shall ask once more with it; a body over 256 KB shall get 413 and any address but the page's, `/icon.png` and `/ask` 404.
  Proof: src/main/phone/server.test.ts what is forged, old, repeated or too big runs nothing
  Proof: src/main/phone/server.test.ts what was recorded before it opened again runs nothing
  Proof: src/renderer/phone/ask.test.ts when the Mac opened again it is asked once more
- **PH5** When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find`, `read`, `bot-answer`, `bot-allow`, `team`, `bot`, `bot-say`, `context`, `compact`, `bot-new`, `bot-forget`, `bot-guess`, `more`, `pods-count`, `notices`, `read-notices`, `pods` or `tests`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id, whether it can be used and whether it gives each work its own folder, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/ops.test.ts more answers part by part
- **PH6** The keys of the phones shall be kept only through the Keychain, and shall appear in no answer but the hello's; the state for the window shall carry of each phone its id, name, when it was paired and when it was last there.
  Proof: src/main/phone/server.test.ts a key is never told twice
- **PH7** When the person removes a phone, the system shall refuse its next request, also after Atril starts again and when another phone came in meanwhile.
  Proof: src/main/phone/server.test.ts a removed phone is out at once
  Proof: src/main/phone/server.test.ts one that comes in while another is removed does not bring it back
- **PH8** When a phone asks for `now`, the system shall answer the works (id, project, title or branch, state, whether the agent is there, its latest line and when, the step of Libretto it is at, its closed and total parts, whether the person accepted it, whether it is merged, the model, the effort and `permanent` it was given, but in a review, and, while it works, the subagents of PH53: kind, what it was asked and whether it ended), what each one waits for, whatever its state, the bots (id, name, face, what each waits for, and, of its latest message, its state, when it was sent and 300 characters at most of what was asked, or once it ended of the answer or of why there is none), and the person's language, and none of the works' folders, sessions or comments ids. Without bots, or if they cannot be read, the works shall come all the same.
  Proof: src/main/phone/ops.test.ts what the phone sees of each work
- **PH9** When a phone answers or writes, the system shall read again what that work waits for and pass it on only if it is what the phone had on screen, also when that was nothing; if not, it shall answer `changed` and give nothing to the agent. It shall refuse to allow a tool of which only the name is known.
  Proof: src/main/phone/ops.test.ts an answer to something else is not given
- **PH10** The page shall be one document with its code and styles inside, sent with a policy that lets it run only its own code and talk only to where it came from, and never be kept by a cache nor framed by another page.
  Proof: src/main/phone/server.test.ts the page only runs its own code
- **PH11** While Atril's own window asks (`atril:phone:get`, `turn`, `code`, `remove`), the system shall answer the state; none of these four shall be offered through MCP.
  Proof: src/main/mcp/tools.test.ts nothing of Atril is forgotten

### Settings
- **PH12** The «Phone» card shall have the switch, off by default; on, the phones paired, each with when it was last there and «Remove», and «Add a phone», which shows the code as a picture with a text for who cannot see it, that it lasts 10 minutes and serves for one phone, and goes away by itself when a phone comes in, saying which one and with «Remove» beside it, or when the time passes. It shall say that it is for a network one trusts, as somebody in the same one could get in between, write to the agents and read files.
  Proof: src/renderer/settings/phone.test.tsx a phone is added and removed
- **PH13** If the door is in trouble, then the card shall say which of the four with one button that fixes it: «Try again», «Open Keychain Access», or, when the Mac has moved, «Open it here» and that the phones have to scan again.
  Proof: src/renderer/settings/phone.test.tsx what is wrong with the door is said with one button

### The page
- **PH14** When the page opens with a code, it shall say hello, change its address for one with the key it was given, and show the works; opened with a key, it shall show the works at once; without either, or when it is refused, it shall say that this phone is not connected and how to do it from Settings.
  Proof: src/renderer/phone/phone.test.tsx the code becomes this phone's key
- **PH15** The works that do not wait for the person shall come in one list, first those that are ready, then those working, then the rest, each part by their latest line, the newest first; those that wait shall be in the row and the balloon, and not in the list. Ready is what the Mac says is to be reviewed (W1454: its step is `landed`, it is not accepted, and its agent is neither stopped nor paused), even while its agent works, and one of another step whose agent's state is `done`; a merged work is never ready nor working. While the page is looked at it shall ask every 3 seconds, one request at a time; hidden, never; back in sight, at once.
  Proof: src/renderer/phone/faces.test.tsx the list has the works that do not wait, the ready ones first
- **PH16** A work that asks a question shall show it with its options as buttons, the recommended one first in colour and saying so in words, without moving any from its place, and pressing one shall give it as the answer; when some option carries a sketch, each shall be picked first, the recommended one beforehand, and given with «Answer». One that asks permission shall show the tool and the whole command or file, with «Allow» and «Deny» and nothing picked, and without «Allow», saying to look at it on the Mac, when only the tool's name is known; one that ended its turn, «Go on». Questions with more than one question shall go one at a time, and those that take several options shall say to answer them on the Mac. A question shall also take the person's own words, behind «Other…», with «Answer», and one asked in prose only them; not one whose options carry sketches, as on the Mac (W1568).
  Proof: src/renderer/phone/phone.test.tsx a question is answered from the list
- **PH17** When an answer, a message, a pause or a new task is on its way the system shall not take another, also for who left that screen and came back; when it lands the work shall leave «Waiting for you»; if it comes back `changed`, the page shall show what waits now, or that nothing does, and say that it changed; if it fails, it shall say so with «Try again» and keep what was picked.
  Proof: src/renderer/phone/phone.test.tsx an answer that does not land is said
  Proof: src/renderer/phone/phone.test.tsx who leaves while it is on its way finds it so
- **PH18** When a work is opened, the page shall show its latest messages, «Earlier messages» while there are more, what the agent did as one line per stretch, the same question as the home, a box to write and, on any of its sides, a button to pause a working agent or let a paused one go on, and why it could not; the phone's back gesture shall go back to where it was opened from.
  Proof: src/renderer/phone/phone.test.tsx a conversation is read and written in
- **PH19** What is written and not sent, in a conversation or as the answer to a question, shall be there after leaving that screen or closing the page, and be gone once sent.
  Proof: src/renderer/phone/phone.test.tsx what was being written is still there
- **PH20** «New task» shall open, over the screen that is on, a sheet from below with what needs doing, the projects as buttons to pick one, «Look for another repo», that opens the search (PH42) and comes back with the one opened picked, and «Start»; picked beforehand shall be the one the person last picked and did not start with, else that of the work that moved last, in sight. When the project picked gives each work its own folder, it shall say «It is done apart: it does not touch what you have half done.» It shall start as «New task» does in Atril and open its conversation unless the person closed the sheet meanwhile; a refusal shall be told in it in Atril's words, with «In its own folder» when that gets past it. Without the Mac it shall say what PH21 says. What is written shall be there after closing it by the background, by «Cancel», by Escape, by the back gesture or with the page. The focus shall stay inside while it is open and return to «New task».
  Proof: src/renderer/phone/more.test.tsx a task is asked for over what was on screen
  Proof: src/renderer/phone/phone.test.tsx a task is started from the phone
  Proof: src/renderer/phone/more.test.tsx the sheet says that it reads the projects, and is not there without a key
- **PH21** If the Mac does not answer, or the phone says that it has no network, then every screen of the page shall say, in a line under its title that stays in sight however far one has scrolled, «Reconnecting with your Mac…» and from when what is seen is: the last look at the works, or in the MRs the last reading of theirs; when nothing was ever read, or the clocks do not agree, what PH22 and the pairing already say. It shall keep what is seen on screen, go on asking each 3 seconds and at once when the network is back, and take the line away when it answers. What is written meanwhile shall stay in its box.
  Proof: src/renderer/phone/phone.test.tsx a conversation without the Mac says that it is reconnecting
  Proof: src/renderer/phone/phone.test.tsx every screen says that it is reconnecting
- **PH22** If an answer cannot be opened with this phone's key as the answer to that very request, then the page shall show nothing of it and treat it as the Mac not answering; a 401 shall read as this phone not being connected; a `late` shall say that the two clocks do not agree.
  Proof: src/renderer/phone/ask.test.ts only the answer to this question is believed
- **PH23** If something moves in the home, in all that waits, in the MRs, in one of them, in any side of a work, in the search or in a bot's conversation without the person having pressed anything, then the page shall take no press there for the next 400 ms.
  Proof: src/renderer/phone/phone.test.tsx a press just after something moved counts for nothing
  Proof: src/renderer/phone/team.test.tsx a press just after the Mac is back counts for nothing
### The phone's page is an app (phone-install, 27 dic 2026)

- **PH34** When a phone asks for `/icon.png`, the system shall answer Atril's icon as a PNG, and the page shall name it as its icon, be let load it, and give its own background as the colour of the phone's bar in light and in dark; any other address shall still answer 404.
  Proof: src/main/phone/server.test.ts the icon is served beside the page
- **PH35** While the page is open in the browser with its works read, the system shall say, before anything else of the home, how it is kept on the home screen in that phone: Share in Safari, the menu of Chrome on Android.
  Proof: src/renderer/phone/faces.test.tsx how to install it goes first
- **PH36** When the person presses «Got it», the system shall not say it again on that phone; while it is open from the home screen of an iPhone or as an installed app, it shall not say it.
  Proof: src/renderer/phone/phone.test.tsx it says how to have it as an app

### Merge requests on the phone (phone-mrs, 27 dic 2026)

- **PH24** While the home, the MRs or «More» are shown, the page shall have at the bottom a bar with «Home», with how many wait for the person, works and bots, «MR» and «More», the one on screen marked as current, and beside it, round and apart, «New task». The MRs and «More» shall be over the home in the phone's history, so that «Home» and the back gesture return to it, and going from one to the other adds no steps. In a conversation, an MR, a bot, the list of PH50, the search or a list of PH66 there shall be none.
  Proof: src/renderer/phone/more.test.tsx three places and a new task
- **PH25** When a phone asks for `mrs`, the system shall answer what the window's listing gives with the scores that are done of those in it, and score none; for one that is being scored again the page shall keep the score it already had.
  Proof: src/main/phone/ops.test.ts the merge requests, with the scores there are
- **PH26** The MRs shall come in the groups of the window (M69), only those that have any and in its order, each with its title, project and when it moved, and, but in «Following» (M70), its criticality or that it has none, whether its checks fail, it clashes, and how many threads wait for the person. If a forge failed, then the page shall say it in the Mac's words above those of the other; without any forge connected it shall say to connect it on the Mac.
  Proof: src/renderer/phone/mrs.test.tsx what waits for you goes first
- **PH27** The page shall read the list when its screen is opened or is seen again, if a minute has passed since the last reading, and when «Check again» is pressed; an MR each time it is opened, when it is seen again after a minute, and when «Check again» is pressed; neither on a clock. What was read shall be on screen meanwhile, also when reading it again fails. If the Mac does not answer, then it shall say so and keep it. If an MR cannot be read, then «Check again» shall read the list before it, as the Mac only knows those of its last listing. An MR that was open shall be there when the page is read again, its score as soon as the list is.
  Proof: src/renderer/phone/mrs.test.tsx the forge is not asked on a clock
  Proof: src/renderer/phone/mrs.test.tsx an MR is still there after the page is read again
- **PH28** When a phone asks for `mr` with an address, the system shall answer that MR's page and threads together, each with its own trouble when it could not be read.
  Proof: src/main/phone/ops.test.ts an MR with what is said in it
- **PH29** When an MR is opened, the page shall show what it is about, why Claude scored it so if it did, its threads, those whose turn is the person's first and the resolved ones last and folded whoever's turn it is, none moving from its place while the MR is open, each with the line it is about and the two before when they are in the diff, and its files folded, with their lines coloured and signed. The comments on no line shall each go apart, under «Conversation». A file, or a whole diff, too large to be sent shall say so. Threads that could not be read shall not hide the files, nor the other way round.
  Proof: src/renderer/phone/mrs.test.tsx an MR is read
  Proof: src/renderer/phone/mrs.test.tsx each thread shows its own line
  Proof: src/renderer/phone/mrs.test.tsx what is on its way says so, and only the first time
- **PH30** When the person answers a thread, or writes in the box that «Conversation» always has, the system shall send that text once, to that thread or as a general comment, and show it there; while it is on its way it shall take no other for the same place, also for who left and came back. If it fails, then the page shall say why, or that it is not known whether it arrived, also to who had left and comes back, read the threads again and keep the text. What is written and not sent shall be there after closing the page.
  Proof: src/renderer/phone/mrs.test.tsx a thread is answered
  Proof: src/renderer/phone/mrs.test.tsx what goes on in one thread is not told in another
- **PH31** When «Let the AI write it» is pressed, the system shall ask Claude with what the person had typed as the hint, wait for it up to 4 minutes, and put its words in the box in place of the person's, who gets them back with «Back to mine»; pressed again over Claude's words untouched, the hint shall still be the person's, and once changed they are the person's. Meanwhile the box shall take neither words nor presses, also for who left and came back. If it fails, then the box shall keep the person's words and the page shall say why. Nothing shall be sent to the forge.
  Proof: src/renderer/phone/mrs.test.tsx Claude writes and the person sends
- **PH32** Where an MR waits for the person's review, its head is known and they have not approved it, the page shall offer «Approve»; the press shall ask, saying that everybody in the MR will see it, and only «Yes, approve» shall do it, once, for the head that was read; with another head on screen it shall no longer be asked. Then «Approved» shall take its place, although the next listing no longer has the MR. If it is refused, as when it changed since, then the page shall say why in the Mac's words, or that it is not known whether it arrived, with «Check again».
  Proof: src/renderer/phone/mrs.test.tsx approving takes two presses
  Proof: src/renderer/phone/mrs.test.tsx approving one says nothing of another, nor takes the focus from where it is
- **PH33** When a phone asks for `reply`, `suggest` or `approve`, the system shall run the window's handler with exactly the address, the thread, the words or the head it was given.
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge

### Of `phone`

### The phone's home (phone-home, 27 dic 2026)

- **PH37** The home's title shall say how many wait for the person, works and bots, or «All up to date» with none, or «Works» without works or bots; and under it how many works there are, how many subagents run in those that work, and how many bots, only those that are not zero.
  Proof: src/renderer/phone/faces.test.tsx the title says how many wait, and the line under it what there is
- **PH38** Where a work has a checklist of Libretto with parts, its card shall have a ring as closed as its parts are, with `closed/total` inside, and say it in words to who cannot see it; without one, the dot of its state; a ready one, a tick instead of either, and say so to who cannot see it.
  Proof: src/renderer/phone/phone.test.tsx each work says how far it is
- **PH39** When a phone asks for `changes` with a work, the system shall answer what the window's list of changed files gives, without when each was written; when it asks for `file` with a work and a path, that file's changed lines with the three before and after each, or that it is binary, too large, or not there.
  Proof: src/main/phone/ops.test.ts what a work has changed
- **PH40** When «Changes» of a work is on screen, by its tab or by «See changes» of its card, the page shall list the work's changed files, each with its lines added and removed and whether it is new or deleted, and say so when there are none; pressing one shall read it and show its lines coloured and signed, with a mark between two stretches that are not together; pressing it again shall fold it. Of one that is binary, too large, gone or without a changed line it shall say that and offer nothing. If the Mac does not give the list or a file, then the page shall say why with «Try again».
  Proof: src/renderer/phone/changes.test.tsx what a work has changed is read on the phone
  Proof: src/renderer/phone/changes.test.tsx a file that cannot be read says why
- **PH41** While the conversation of a work with a step of Libretto is open, its header shall say the step and, when it has parts, how many are closed. What the phone says of the step may be 30 seconds old while the agent does nothing new.
  Proof: src/renderer/phone/phone.test.tsx each work says how far it is

### Finding from the phone (phone-find, 27 dic 2026)

- **PH42** When «Search» is pressed over the works, the page shall open a screen with one box, ready to type in, and below it the projects that are open; as the person types it shall show those projects, the repos of each connected forge (by their whole name, `acme/shop`) and the files whose name has what is typed, whatever the capitals, each in its group, a group only when it has any; and, once all have answered, that nothing was found when no group has. A project that cannot be used shall not be listed. There shall be no bar at the bottom. What is typed shall still be there on coming back from a result.
  Proof: src/renderer/phone/search.test.tsx projects and repos are found as one types
- **PH43** When a project is pressed, the page shall open a new task with it chosen. When a repo is pressed, it shall ask the Mac to download it, say so meanwhile, and then open a new task with it chosen; a refusal shall be said in the Mac's words, and without an answer, that it may still be downloading and that pressing it again goes on with it. While one is on its way no other shall be asked for, and who left the search shall not be taken to the new task. When what is typed begins as an address does (`https://`, `ssh://`, `git@`) and has no spaces, it shall offer to download that one, and look for no files.
  Proof: src/renderer/phone/search.test.tsx a repo is downloaded and a task starts in it
- **PH44** If a forge does not give its list, then its group shall say why with «Try again»; one that is not connected shall not be named, and when none is, the screen shall say that they are connected on the Mac.
  Proof: src/renderer/phone/search.test.tsx a forge that does not answer says why
- **PH45** When files are asked for by two characters or more, the system shall give the 50 last changed, of the first 5,000 that Spotlight gives, of the person's home whose name has them, each with its name, its folder from the home and when it changed; never one that is hidden or inside something hidden, in the home's `Library`, in a `node_modules`, a folder, or private: when its name or that of a folder it is in has `secret`, `credential`, `password`, `passwd` or `contraseña`, begins with `clave` or `claves` not followed by a small letter, is `token` or `tokens` (alone, `.txt` or `.json`), begins as an SSH key (`id_rsa`, `id_ed25519`…), has `.env` not followed by a letter, or ends in `.pem`, `.key`, `.p12`, `.pfx`, `.jks`, `.keystore`, `.keychain`, `.keychain-db`, `.kdbx`, `.ppk`, `.gpg`, `.asc`, `.ovpn`, `.tfstate` or `.tfvars`; nor a link that leads to one of those or out of the home. If Spotlight does not answer, then it shall say so. The phone shall ask 300 ms after the last key, and an answer to something typed before shall not be shown.
  Proof: src/main/phone/files.test.ts files are found by name, never the private ones
  Proof: src/main/phone/files.test.ts what is typed is never read as anything but a name
  Proof: src/renderer/phone/search.test.tsx files are asked for when one stops typing
- **PH46** When a file is asked for that a phone's search has shown since Atril opened, the system shall give its text (no zero byte in it) up to 200 KB, or its picture (PNG, JPEG, GIF or WebP) up to 3 MB; otherwise that it is of another kind, too large, gone, or that the Mac does not let Atril read it. If it was not shown by a search, or it is a link that leads elsewhere since, then the system shall refuse it and read nothing.
  Proof: src/main/phone/files.test.ts only what a search showed is read
  Proof: src/main/phone/files.test.ts what a file is decides what is given of it
- **PH47** When a file is pressed, the page shall open it with its name and folder: text as it is, wrapped; a picture as wide as the screen; or why it cannot be shown, with «Try again» only when the Mac did not answer or refused it. Going back shall return to the results.
  Proof: src/renderer/phone/search.test.tsx a file is read on the phone

### The phone's faces (phone-faces, 28 dic 2026)

- **PH48** While some work waits, the home shall have under its title the face of one of them, the one in the balloon or, if that is a bot, the one that waits longest: a ring as closed as its parts are (whole without parts) with `closed/total` inside, or the first letter of its title without them, its title cut to one line and «question», «permission» or «its turn»; and, when more works wait, a round button «+n» with how many more. After them, every bot with its face, its name and whether it needs the person, works or is at rest, always in sight whatever waits, and scrolling sideways within their own part when they do not fit.
  Proof: src/renderer/phone/faces.test.tsx the row has who waits, how many more, and every bot
- **PH49** While something waits, the balloon under the row shall show one thing that waits: the one it was showing or the person pressed in the row, while that still waits, whatever else begins to wait; otherwise the first (works by the longest wait, then bots). It shall have the title of the work, that opens its conversation, or the bot's name, that opens its own (PH58), its place among all that wait («1 of 3»), a bot counting once however much it asks, and what it asks as PH16 says, its options in a row that wraps, without the descriptions that they carry, which «See more» shows. When it no longer waits, the first of those left shall take its place. Behind it an edge shall be drawn for each other one, two at most.
  Proof: src/renderer/phone/faces.test.tsx the balloon has the one that waits longest, and answering brings the next
  Proof: src/renderer/phone/faces.test.tsx what the person pressed stays while it waits
  Proof: src/renderer/phone/bot.test.tsx a bot is talked to
- **PH50** When «+n» is pressed, the page shall show over the home everything that waits, works and bots, each answered there; the phone's back gesture and «Back» shall return to the home, and so shall it do by itself when nothing waits any more.
  Proof: src/renderer/phone/faces.test.tsx all that waits, in one list over the home
- **PH51** When a bot is pressed, the balloon shall be its own: the first thing it waits for, with its answers, or, when it waits for nothing, what it was last asked while it is at it, its answer once it ended or why it has none, and when it was asked; pressing it again shall put it away, and the balloon be as if nothing had been pressed. Of a request only answered in OpenBot it shall say so and offer nothing.
  Proof: src/renderer/phone/faces.test.tsx a bot tells what it is at, and pressing it again puts it away
- **PH52** When a phone asks for `bot-answer` or `bot-allow` with a bot, a request and the answer, the system shall give it to that request through the window's handler, and answer what it gives; it shall not allow one that no longer waits, or that has neither a command, nor a place to write, nor permissions. A bot's request with several questions shall be asked one at a time and given whole at the end; one with any question that takes several options shall say from the start to answer it on the Mac. A permission shall show its command, or its kind, and its folder, reason, where it writes and permissions, those it has; one that the system would not allow shall have no «Allow», and say to look at it on the Mac.
  Proof: src/main/phone/ops.test.ts a bot is answered by its request
  Proof: src/renderer/phone/faces.test.tsx what a bot asks leave for is seen whole, or is not allowed
  Proof: src/renderer/phone/faces.test.tsx a bot's questions go one at a time and are given whole
- **PH53** Where a work that works has subagents running, its card shall list them, and those that ended and began no earlier than the first of the ones running: each one's kind, what it was asked, cut to one line, and whether it works or has finished; four at most, the ones running before the finished and the newest before the older, in the order they began, and how many more.
  Proof: src/main/phone/ops.test.ts the subagents of a work are those of its latest round
  Proof: src/renderer/phone/faces.test.tsx a work lists its subagents

### The team of a work on the phone (phone-team, 28 dic 2026)

- **PH54** While a work is open, the page shall show under its title three tabs, «Chat», «Team» with how many subagents run, as the home says it (PH53), and «Changes» with how many files, the number only when it is known and not zero; pressing one shall show that side, and the phone's back gesture shall leave the work from any of them. «See changes» of a card shall open the work on «Changes».
  Proof: src/renderer/phone/team.test.tsx a work has three sides, and going back leaves it
- **PH55** While «Team» is on screen, the page shall ask with each look of the works for the subagents of that work, and list them as PH56 orders them, each with its state as a sign (W1524) and in words, its kind, how long it has run or ran beside it (nothing when it was cut off: it is not known), its own branch (W1707) under the rest, with its symbol and in one line, cut where it does not fit, what it was asked in a line, its last step or, once it ended, the first line of its answer, and how many steps, of the latest 200; the step of Libretto with its parts is in the heading, that every side has. Pressed, one shall show its whole ask as the Mac keeps it when it says more than that line, its latest steps and its answer. Without subagents it shall say so. Ceiling: jsdom has no layout: that nothing is wider than the screen is seen in the real app.
  Proof: src/renderer/phone/team.test.tsx each subagent says what it is at, and pressed, all it did
  Proof: src/renderer/phone/team.test.tsx the team is asked for only while it is on screen
  Proof: src/renderer/phone/team.test.tsx each subagent says the branch it made
- **PH56** When a phone asks for `team` with a work, the system shall answer its subagents joined by id, those that run first and the latest of each first, with what each was asked (its description, and its prompt), its latest 40 steps and how many of them the Mac read, its answer, and its own branch (W1707) if any; in the first three a file of the work from its folder and the home as `~`; a subagent whose transcript cannot be read shall come with its kind, its times and its description alone.
  Proof: src/main/phone/ops.test.ts a team goes with what each one did, and nothing of where
  Proof: src/main/phone/ops.test.ts a team goes with the branch each one made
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

### Compact from an icon (compact-icon, 28 dic 2026)

- **PH60** While the conversation of a work whose agent is there is on screen, the page shall show under the box to write the words of the Mac's chip for its model and effort (W1528), or none in a review, that has no chip, and at its right end W1475's icon with W1708's line, asking for how full it is with each look at the works. The line shall go with the box, away while a question of one choice takes its place. A refusal, or the Mac not answering, shall be said over the box.
  Proof: src/renderer/phone/phone.test.tsx a conversation is compacted from the phone

### Commands as a console (chat-console, 28 dic 2026)

- **PH61** When the page of a conversation goes to a phone, each command of a `did` and its answer shall go, as an exception to PH5, with the work's folder left out and the home as `~` in both, the answer with its last 8 lines and 1000 characters and only for the latest three and those that failed, `lost` for the rest; the arguments of the other steps shall go empty as until now. The phone shall leave the commands out of the line of a stretch, with no line when there is nothing else, and show them in the same console, with presses of at least 44 px and a «Copy» that copies what is shown through a hidden field of the page, since the clipboard of the browser asks for a secure address.
  Proof: src/main/phone/ops.test.ts the commands go to the phone without where the work is
  Proof: src/renderer/phone/phone.test.tsx a command is read and copied from the phone

### What a permission does (permission-facts, 28 dic 2026)

- **PH62** When a phone looks at a work that asks for a permission, it shall get the verdict and facts of W1714 with it and show them as W201's card does, «Allow» wide and first and the other two under it, or, when `careful`, «Deny» and «Allow this time» side by side and neither in colour; «Always allow» shall go by the same `answer`, that main judges again.
  Proof: src/renderer/phone/phone.test.tsx a permission says on the phone what it does
  Proof: src/main/phone/ops.test.ts always goes through the same door

### Bots you create (bot-new, 28 dic 2026)

- **PH63** While there are bots or OpenBot is installed on the Mac, the row of faces shall end in «New», alone when there is nobody else, that opens BT25's dialog as a sheet from below; once asked for, OpenBot shall open on the Mac and the sheet say what is left to do there, without saying that anything was copied on the phone, and «Forget it». A bot's label shall be under its name in its conversation. `now` shall say whether one can be asked for and which one waits.
  Proof: src/renderer/phone/bot.test.tsx a bot is asked for from the phone
  Proof: src/main/phone/ops.test.ts a new bot goes through the window's door

### The phone's third place (phone-more, 28 dic 2026)

- **PH64** While «More» or its board is on screen, the page shall ask for `more` on entering, on coming back to it and each 30 s, and, in «More», for `pods-count` too, and list «Notices» with how many are unread, «Pods» with how many are well and down, «Tests» with how many criteria pass and fail in the open works, and «Board» with how many works are in progress and in test, each with «Reading…» until it is known and, when it could not be, why in a line; «Your Claude plan» with a bar for now and one for the week, how much is left and when each fills up again, and from when it is if it is not of now; and «Your Mac», with whether it answers. Without a cluster or without tests the row shall say so and not open.
  Proof: src/renderer/phone/more.test.tsx more says how each thing is
  Proof: src/renderer/quota.test.ts when it fills up again is said as near as it is
- **PH65** When a phone asks for `more` or `pods-count`, the system shall answer each part apart, so that one that fails or takes over 15 s leaves the rest: the notices unread; the tests of each work that has them; the column of each open work that is not a review, by the Mac's own function, «Tasks» left out; and the plan as Atril last read it, asking nobody; and in `pods-count`, so that a cluster that does not answer keeps nothing else waiting, the pods by state of the cluster chosen in Atril, else kubectl's current one, else that none is chosen. Two phones at once shall share one reading, and none of the pods shall begin while another goes on.
  Proof: src/main/phone/ops.test.ts more answers part by part
  Proof: src/main/phone/ops.test.ts two phones share one reading, and a cluster that is slow keeps nothing else waiting
- **PH66** When one of the four rows is pressed, the page shall open its list over «More»: the notices, newest first, 50 at most, in the same words as the Mac, with their time, those unread marked, and those shown read on leaving, one that is about an open work, or an MR that is in the list of MRs, opening it, and the rest not pressable; the pods, those down first with their reason and how many times they started again, by namespace; the tests by work, those that fail first, with their words and on what they were tried; the board, «In progress», «Test» and «Completed», as the Mac calls them, one under another with their open works, that open them. Each with «Nothing here» when it is empty and what PH21 says without the Mac.
  Proof: src/renderer/phone/more.test.tsx each list is read, and leads where it can
  Proof: src/main/phone/ops.test.ts the lists go without where things are
  Proof: src/renderer/phone/more.test.tsx a list with nothing says so, and one that could not be read, why

### Everything the chat can receive (chat-events, 28 dic 2026)

- **PH67** When the page of a conversation goes to a phone, each event (W1674) shall go with the work's folder left out of its words and its command, and the home as `~`. The phone shall draw events and compactions as W1676 and W1678 say, with presses of at least 44 px; and while one of W1677 is the last thing said or done and nothing is being sent, as a card with what happened, what it means and Claude's words folded: for `login`, that it is signed in from Atril, on the Mac; for the others, unless the plan has yet to refill, and while the box is there and empty and the agent asks nothing, «Tell it to go on», that writes in the box and sends nothing.
  Proof: src/main/phone/ops.test.ts what happened goes to the phone without where the work is
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone

### When Claude itself stops (api-stop, 28 dic 2026)

- **PH68** While a wait has one of W1684's `why`, the phone shall say W1684's words, with «Go on», or for `login` that it is signed in from Atril, on the Mac; and in a conversation that ends with that event (PH67) only the event's card shall say it. While W1780 holds, it shall have no «Go on», and say instead W1677's words with when it refills.
  Proof: src/renderer/phone/phone.test.tsx what happened in a conversation is said on the phone
  Proof: src/renderer/phone/phone.test.tsx a work stopped by the limit is not told to go on
  Proof: src/main/phone/ops.test.ts a work stopped by the limit says until when
### Why a pod fell (pods-why, 28 dic 2026)

- **PH69** When a notice of a fall has what Claude saw in it (P38), the phone shall show it after the notice's own words.
  Proof: src/main/phone/ops.test.ts the lists go without where things are

### Small faults (small-things, 29 dic 2026)

- **PH70** While the person is at the end of a bot's conversation, what arrives shall take them to the end; further up, it shall leave them where they are; what they send, or answer in its card, shall take them to the end, also when the look comes before the answer of the call; refused, it shall leave them where they were.
  Proof: src/renderer/phone/bot.test.tsx who reads older turns of a bot is left there
  Proof: src/renderer/phone/bot.test.tsx what is given takes to the end though the look comes before the answer
- **PH71** A step that failed, among those of a subagent (PH55), shall say so in words and in the colour of what is wrong.
  Proof: src/renderer/phone/team.test.tsx a failed step says so
- **PH72** When compacting is refused while the person has another conversation on screen, the refusal shall be there (PH60) when they come back to that one. It shall go once the reading is empty or lower than when it was pressed, or the work's state is `working`.
  Proof: src/renderer/phone/phone.test.tsx a compact refusal waits for who went elsewhere
  Proof: src/renderer/phone/phone.test.tsx a refused compaction goes once it was compacted or the agent works

### Loose ends (loose-ends, 29 dic 2026)

- **PH73** While the person reads further than 80 px from the end of a conversation, what arrives shall leave their place where it was; at the end, it shall scroll into view; and «Earlier messages» shall keep what was on screen where it was.
  Proof: src/renderer/phone/phone.test.tsx what is seen of a conversation is what it says
