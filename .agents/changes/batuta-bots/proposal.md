# batuta-bots

Targets: bots
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> los bots que se vea el chat con ellos sabes?

And before, on where to put them: «Diseño, los bots, ¿dónde los pondrías?», answered in the sketch he took: at the bottom left of Batuta, and pressing a face opens its conversation at the right.

## Decision log

### Session 2026-12-29
- Q: where are the bots in Batuta? → A: at the bottom left; pressing one opens its whole conversation at the right, with its face on each answer, and what is written there goes only to it (the sketch)
- Q: a conversation of its own for Batuta? → A: no, the one of «Bots», taken out to a component both draw (assumed); if wrong: it is one component to split
- Q: how many faces? → A: four, those that wait for the person first; the rest behind «+N», which opens Bots (assumed); if wrong: a number to change
- Q: a bot's finding handed to a project from here? → A: later, with the single conversation (assumed)
- Q: ⌘↩ with the focus in the bot's box? → A: it sends; elsewhere on Batuta it goes to what comes next (W1809) (assumed)
- Q: the open bot falls out of the four, or OpenBot goes quiet? → A: its face and its conversation stay (assumed)
- Q: is a bot made from here? → A: no, that stays in Bots

## Outcomes

With Batuta open the person sees their bots, which of them needs them, and talks to one without leaving the screen that shows every project.

## Scope boundaries

In: the faces, the conversation at the right, on the Mac's Batuta. Out: making, editing or removing a bot, its routines, a bubble over the face with what it saw, handing something to a project, the phone, MCP (it can already list and write to the bots).

## Constraints

- A subagent never wears a bot's face.
- Watching OpenBot spends no tokens: the readings are those of `openbot` in `App.tsx`; Batuta adds none, and asks for the faster one of Bots only while a conversation is open (BT4).
- Below 1240 px the conversation covers the columns instead of squeezing them under 220 px.

## Prior decisions

- The conversation with a bot is one component, drawn by «Bots» and by Batuta (2026-12-29, assumed).
- Four faces at most in Batuta, those that wait first (2026-12-29, assumed).
- A bot is made and edited in Bots only (2026-12-29).

## Task breakdown

- The conversation taken out of «Bots», which stays the same.
- The faces and the conversation in Batuta.

## Verification criteria

- **BT27** While Batuta is open and OpenBot answers with one bot or more, Batuta shall have at its bottom left a group «Your bots» with a button for each, holding its face, its name, and «Needs you» when it waits for the person, else «Working…» while it has a turn queued or running. There shall be at most four, those that wait first and then in OpenBot's order; past four, a button «+{n}» named «See all the bots» shall open Bots. With no bots, or OpenBot not answering, there shall be no group, unless a conversation is open (BT28). The bot whose conversation is open shall keep its button, in the last place if it is not among the four.
  Proof: src/renderer/batuta/bots.test.tsx the bots are at hand in batuta
- **BT28** When the person presses a bot in Batuta, its conversation shall open at the right, in a region with its name and the focus in its box: what was said to it, each answer with its face beside it, what it waits for with its buttons, «Create task» under each answer (BT8), and the box to write, whose text goes only to that bot; ⌘↩ with the focus in it shall send it. The button shall say it is pressed. «Close», Escape with the focus in the conversation or on its button, or pressing the bot again shall close it and give the focus back to the button; another bot shall take its place. While it is open and OpenBot does not answer, it shall stay with what it last had and say so as Bots does. If its bot no longer exists, it shall close.
  Proof: src/renderer/batuta/bots.test.tsx a bot's conversation opens beside the projects
  Proof: src/renderer/batuta/bots.test.tsx what is written goes only to that bot
  Proof: src/renderer/batuta/bots.test.tsx the send shortcut is the bot's while its box has the focus
  Proof: src/renderer/batuta/bots.test.tsx the conversation stays while openbot is quiet
- **BT29** What is half written to each bot in Batuta shall be kept when another is opened, when its conversation is closed and when Batuta is left, until it is sent or Atril closes. If a message cannot be sent, then the conversation shall say what happened as Bots does, and keep the text; opening another bot shall clear what it said, not the text; what fails with its conversation closed, or with another open, shall be said on opening it, and in no other.
  Proof: src/renderer/batuta/bots.test.tsx a half-written message is kept
  Proof: src/renderer/batuta/bots.test.tsx a message that does not leave says so
- **BT30** «Bots» shall look and act as before: the same conversation, with no face on any answer.
  Proof: src/renderer/bots/bots.test.tsx a bot is talked to
  Proof: src/renderer/bots/bots.test.tsx what a bot asks is answered
  Proof: src/renderer/bots/bots.test.tsx the last thing said is in sight
  Proof: src/renderer/bots/bots.test.tsx no answer wears a face in bots
- **BT31** While the window is under 1240 px wide, a bot's conversation in Batuta shall lie over the columns, which keep their width; from there up it shall be beside them. Ceiling: jsdom has no layout; the test reads the rules in `styles.css` and the photos show it.
  Proof: src/renderer/batuta/bots.test.tsx the conversation covers the columns in a narrow window
- **BT4** (amended) While «Bots» is on screen, a bot's conversation is open in Batuta (BT28), or something sent from Atril has not ended, main shall ask every 5 s what waits for the person (`pending`) in each bot; otherwise every 60 s, and not at all with no bots. A bot with something waiting shall show it in its list and in the count of «Bots» in the rail, and leave one notice (V27) for each request, told once however often it is asked; the bot on screen shall stay there when another begins or stops waiting. Ceiling: one test holds a case per clause.
  Proof: src/main/bots.test.ts what waits for the person is asked for
  Proof: src/renderer/batuta/bots.test.tsx an open conversation is asked about more often

## Approach

### Summary

`BotTalk`, taken out of `Bots.tsx` with its drafts, sending and problem, drawn by both; a small `BotFaces` in Batuta's foot.

### The approach

- `src/renderer/bots/BotTalk.tsx`: header, turns, waits and box of today's `bot-talk` section; props say whether each answer wears the face and what goes at the end of the header (Edit in Bots, Close in Batuta). `useBotTalk` holds drafts, sending and the failure; for Batuta it is called in `App.tsx`, so the drafts outlive the screen. Bots keeps its own.
- `App.tsx` passes `openbot` to `Batuta`, and `showBots` for «+N».
- `Batuta.tsx`: under the columns a `footer.bt-foot` whose first child is the group; the conversation is an `aside.bt-side` beside the columns. `batuta-say`, built at the same time, puts the box to write to the agents in the same foot, after the bots.
- Escape: not when a dialog is open or a text is being composed.
- ⌘↩ is a menu accelerator: `App.tsx` `onMenu` submits the focused box of a `composer` form; the bot's form in Batuta must be one it submits too.
- Batuta calls `bots.watch(true)` while a conversation is open and `false` when it closes or Batuta is left.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a second, smaller conversation | two places for the same rules |
| opening the Bots screen | it hides the projects, which is what Batuta is for |

### Risks

| Risk | What catches it |
|---|---|
| Bots changes by accident | its own tests, untouched |
| the columns get too narrow | photos at 900, 1240 and 1440 px |

### Validation and rollback

The tests above, and the app driven with the fake OpenBot. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Checklist

- [x] the conversation is one component and Bots is as it was · Closes: BT30
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 92.9% (13/14), Batuta.tsx 97.2% (138/142), BotFaces.tsx 100.0% (48/48), BotTalk.tsx 100.0% (137/137); survivors justified in the allowlist
- [x] the bots in Batuta, with their conversation · waits on box 1 · Closes: BT27, BT28, BT29, BT31, BT4
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: App.tsx 92.9% (13/14), Batuta.tsx 97.2% (138/142), BotFaces.tsx 100.0% (48/48), BotTalk.tsx 100.0% (137/137); survivors justified in the allowlist
