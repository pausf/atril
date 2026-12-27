# phone-faces

Tracker: none
Targets: mobile
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «siempre lo principal es el trabajo de los subagentes y los bots, así que no tengo que ir a muchas páginas para ver lo principal»; «las preguntas arriba más pequeña porque si te fijas ocupan mucho espacio»; «que siempre se vea el icono de los bots»; «Adelante con todo me gusta las últimas propuestas» (Pau, 27 Dec 2026).

## Reading

The first screen of the phone holds what matters: a row of faces with who waits for the person and every bot, one small balloon under it with what is asked, and below the works with their subagents.

## Decision log

### Session 2026-12-27
- Q: Which design for the questions? → A: «La primera»: faces with a balloon, the bots always in sight.
- Q: And with two or three questions? → A: «me ha gustado»: one in sight, the others piled behind, «+2» opens them all, and answering one brings the next.
- Q: What does a bot's ring say? → A: that it works or that it waits; OpenBot gives no progress, so none is drawn (assumed; if it ever gives one, the ring closes as a work's).
- Q: What is said of a subagent? → A: its kind and what it was asked, not each step: reading every transcript each 3 seconds is too much (assumed; the steps go in the work's own «Team», in the next change).
- Q: Talking to a bot, «Team» and «More»? → A: the next change (assumed).
- Q: How soon does a bot's request show? → A: as on the Mac, that looks at OpenBot each minute while nobody is in «Bots» (assumed).

## Outcomes

Opening Atril on the phone shows how many wait, their faces, the bots, and the first question with its answers in one row of buttons. Answering brings the next. The works below say which subagents they have running and at what.

## Scope boundaries

In: `src/main/phone/ops.ts`, `src/preload/phone.ts`, `src/renderer/phone/`, the user map.

Out: a bot's conversation, «Team» in a work, «More», the new task as a sheet; an «Install» button on Android (it needs HTTPS); the Mac's own window; pods.

## Constraints

- Nothing of a bot goes to the phone but its id, name, face, what it waits for and its latest message.
- Buttons at least 44 px tall, also in the balloon and in the row.
- What waits is never told by colour alone.
- How to install the page goes before what waits, until it is installed or put away: the person asked for it to be the first thing; this replaces what phone-install said ("What waits for the person stays first").
- With motion reduced, nothing turns nor slides.

## Prior decisions

- (2026-12-27, phone-faces) The phone has one home: what waits, the bots and the works with their subagents, with no page of their own for the bots.
- (2026-12-27, phone-faces) One question at a time in a balloon; the others behind it, in the order they began to wait, the works before the bots, of which nobody says since when they wait.

## Task breakdown

- See and answer what waits in the balloon.
- See the bots and answer them.
- See the subagents of each work.

## Verification criteria

### Of `mobile`

- **PH48** While some work waits, the home shall have under its title the face of one of them, the one in the balloon or, if that is a bot, the one that waits longest: a ring as closed as its parts are (whole without parts) with `closed/total` inside, or the first letter of its title without them, its title cut to one line and «question», «permission» or «its turn»; and, when more works wait, a round button «+n» with how many more. After them, every bot with its face, its name and whether it needs the person, works or is at rest, always in sight whatever waits, and scrolling sideways within their own part when they do not fit.
  Proof: src/renderer/phone/faces.test.tsx the row has who waits, how many more, and every bot
- **PH49** While something waits, the balloon under the row shall show one thing that waits: the one it was showing or the person pressed in the row, while that still waits, whatever else begins to wait; otherwise the first (works by the longest wait, then bots). It shall have the title of the work, that opens its conversation, or the bot's name, its place among all that wait («1 of 3»), a bot counting once however much it asks, and what it asks as PH16 says, its options in a row that wraps, without the descriptions that they carry, which «See more» shows. When it no longer waits, the first of those left shall take its place. Behind it an edge shall be drawn for each other one, two at most.
  Proof: src/renderer/phone/faces.test.tsx the balloon has the one that waits longest, and answering brings the next
  Proof: src/renderer/phone/faces.test.tsx what the person pressed stays while it waits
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
- **PH8** (amended) When a phone asks for `now`, the system shall answer the works (id, project, title or branch, state, whether the agent is there, its latest line and when, the step of Libretto it is at, its closed and total parts, whether the person accepted it, whether it is merged and, while it works, the subagents of PH53: kind, what it was asked and whether it ended), what each one waits for, whatever its state, the bots (id, name, face, what each waits for, and, of its latest message, its state, when it was sent and 300 characters at most of what was asked, or once it ended of the answer or of why there is none), and the person's language, and none of the works' folders, sessions or comments ids. Without bots, or if they cannot be read, the works shall come all the same.
  Proof: src/main/phone/ops.test.ts now has the bots, and the works come without them
- **PH15** (amended) The works that do not wait for the person shall come in one list, first those that are ready, then those working, then the rest, each part by their latest line, the newest first; those that wait shall be in the row and the balloon, and not in the list. Ready is what the Mac says is to be reviewed (W1454: its step is `landed`, it is not accepted, and its agent is neither stopped nor paused), even while its agent works, and one of another step whose agent's state is `done`; a merged work is never ready nor working. While the page is looked at it shall ask every 3 seconds, one request at a time; hidden, never; back in sight, at once.
  Proof: src/renderer/phone/faces.test.tsx the list has the works that do not wait, the ready ones first
- **PH37** (amended) The home's title shall say how many wait for the person, works and bots, or «All up to date» with none, or «Works» without works or bots; and under it how many works there are, how many subagents run in those that work, and how many bots, only those that are not zero.
  Proof: src/renderer/phone/faces.test.tsx the title says how many wait, and the line under it what there is
- **PH38** (amended) Where a work has a checklist of Libretto with parts, its card shall have a ring as closed as its parts are, with `closed/total` inside, and say it in words to who cannot see it; without one, the dot of its state; a ready one, a tick instead of either, and say so to who cannot see it.
  Proof: src/renderer/phone/phone.test.tsx each work says how far it is
- **PH35** (amended) While the page is open in the browser with its works read, the system shall say, before anything else of the home, how it is kept on the home screen in that phone: Share in Safari, the menu of Chrome on Android.
  Proof: src/renderer/phone/faces.test.tsx how to install it goes first
- **PH24** (amended) While the home or the MRs are shown, the page shall have at the bottom «Home», with how many wait for the person, works and bots, «New task» and «MRs», the place shown marked as current; from «MRs», «Home» and the phone's back gesture shall both go to the home. In a conversation, an MR, the changes of a work, the list of PH50 or a new task there shall be none.
  Proof: src/renderer/phone/faces.test.tsx the bar counts the bots too
- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find`, `read`, `bot-answer` or `bot-allow`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/ops.test.ts a bot is answered by its request
  Proof: src/main/phone/server.test.ts only what is on the list is run
  Proof: src/main/phone/ops.test.ts nothing says where things are on the Mac
  Proof: src/main/phone/ops.test.ts a repo is found and downloaded
  Proof: src/main/phone/ops.test.ts only what was on screen goes to the forge

## Approach

### Summary

`now` grows by two things the Mac already keeps in memory or in small files: `bots:get` and `subagents:get`. The home is redrawn in a file of its own, `Home.tsx`, taken out of `Phone.tsx`: `Faces` (the row), `Balloon` (one that waits) and `Pile` (all of them). What answers a work stays `Answer.tsx`; its `Question` and `Permission` are exported and a bot's request is given to them in the same shape.

### Technical context

React 19, Electron 45, Vitest (unit, jsdom). The page has one stylesheet, `page.css`; its Content Security Policy already lets `data:` pictures in, which a bot's own image is. Faces are drawn by `src/renderer/bots/BotFace.tsx`, whose styles live in the Mac's stylesheet: the few that a face needs are copied to `page.css` with its tokens.

### The approach

- Main: `now` asks `bots:get` once, and `subagents:get` only for works whose state is `working`; each fails apart (`catch`, nothing). `bot-answer` takes `[answers, bot, request]`, `answers` a record of lists of strings; `bot-allow` `[yes, bot, request]`.
- Page: `queue = [works that wait, by since] + [bots with waits]`. The key pressed is kept in the home's state; the one shown is that key while it is in the queue, or a bot that waited for nothing when it was pressed; otherwise `queue[0]`, which is then the key kept.
- «+n» goes through the history as another screen (`all`), as every other place.
- The balloon's options are compact: a class on the balloon turns `ph-opt` into a pill; descriptions are hidden until «See more», which exists only if some option carries one; a sketch is seen, as PH16 says, by picking its option.
- PH23 holds: the box that `useStill` watches is the home's whole `main`, the row and the balloon in it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A strip over the bottom bar | It hides the works under it, and the person chose the faces |
| A page for the bots | «no tengo que ir a muchas páginas» |
| The steps of each subagent in the home | It reads whole transcripts every 3 seconds |

### Risks

- A bot's picture (up to 100 KB) travels in every `now`. Accepted on a local network; the ceiling is marked in the code.
- What waits changes while the finger goes down: PH23's guard, and an answer that names its request or carries what was on screen (PH9).

### Validation and rollback

`pnpm check`, mutation of the files changed, a drive of the real app at 390 px in light and dark. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Review findings

Cold review of the work, 27 Dec: 77 tests, all passed. Fixed: the title in the balloon was under 44 px (blocks); a finished subagent lost what it was asked, and its proof said so too (should-fix); a bot pressed at rest kept the balloon after its question was answered (should-fix); a second tap answered a bot's next question (should-fix); the balloon remembered who was in it with nothing waiting (nit); a bot's first answers were lost by looking at another face (nit); a bot at work with a later message ended was said to rest (nit); «+n» had a name that was not its words (nit).

## Checklist

- [x] The subagents of each work in its card · Closes: PH53
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (160/160), phone.ts 100.0% (4/4), Answer.tsx 99.2% (125/126), Bar.tsx 100.0% (1/1), Home.tsx 99.8% (468/469), Phone.tsx 100.0% (34/34); survivors justified in the allowlist
- [x] The home: who waits and the bots in faces, one balloon, all of them behind «+n» · waits on box 1 · Closes: PH5, PH8, PH15, PH24, PH35, PH37, PH38, PH48, PH49, PH50, PH51, PH52
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (160/160), phone.ts 100.0% (4/4), Answer.tsx 99.2% (125/126), Bar.tsx 100.0% (1/1), Home.tsx 99.8% (468/469), Phone.tsx 100.0% (34/34); survivors justified in the allowlist

## Review findings

A cold reading of the contract found twelve gaps (which face is in the row with only bots waiting, what stays in the balloon when another begins to wait, whose words a bot's are, that the Mac too refuses a blind «Allow», a box that could not close alone); all settled above.
