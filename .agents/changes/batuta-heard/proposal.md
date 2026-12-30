# batuta-heard

Tracker: none
Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> que sea un chat de las cosas más importantes que está hablando la IA en ese momento

## Reading

On Batuta, one conversation with what matters of all the agents at once: what each one said when it finished, what it asks, that it has stopped, what its subagents answered, and what the person wrote. It is «Lo importante» of the sketch the user approved (`bocetos/batuta-8.html`, local).

## Decision log

### Session 2026-12-30
- Q: always at the right, as in the sketch? → A: no: later the user said «no modifique el diseño que tenemos». It opens where a bot's conversation opens, from a button beside their faces (assumed)
- Q: who decides what is important? → A: its kind, never Claude: the last words of a turn, a question, a stop, a subagent's answer (assumed)
- Q: is a question answered here? → A: no: its card is beside it and has the options; here its name takes to it (assumed)
- Q: what the person wrote? → A: yes, with whom it went to, or the answers make no sense (assumed)

## Outcomes

- I read in one place what my agents have said, in order, without opening one conversation after another.
- From any line I go to the conversation it comes from.

## Scope boundaries

In: Batuta on the Mac. Out: writing or answering from this panel (the box and the cards do it), what a bot says, files and commands, searching, keeping it on disk, works merged, the phone, any change of the columns or of the cards.

## Constraints

- What Atril keeps already: `activity.get` and `onChange`, `subagents.team`. No new channel in main, no question to Claude.
- One panel at the right at most: a bot's or this one.

## Prior decisions

- **What matters is told by its kind, not by a judge**, 2026-12-30.
- **It opens beside the bots, and is closed until it is asked for** (assumed), 2026-12-30.
- **It is for reading: one answers in the card, one writes in the box** (assumed), 2026-12-30.
- **A command that failed is not news** (assumed), 2026-12-30: agents fail and go on; that they stopped is.

## Task breakdown

- What was said, in order.
- The panel and its button.

## Verification criteria

- **W1840** Of the works on Batuta, what was said shall be: of `activity.get` and what `activity.onChange` brings, the lines of kind `prompt`, `says`, `asks` and `stuck`, and those of `fail` that say that the agent has stopped, never those of a command that failed; and, of `subagents.team`, the `said` of each subagent that has ended and said something, at the second it ended. They shall go by their time, the oldest first, those of one second as each source gives them; the same words of the same speaker twice in a row, once; and the newest 80 of all. A work whose reading fails shall leave the others. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/heard.test.ts what was said goes in order
- **W1841** With a work on Batuta, the group of the bots' faces shall begin with a button «What matters» («Lo importante») with an icon, that is there with no bots too; pressing it shall open at the right, where a bot's conversation opens (BT28) and in its place, a region with that name, a heading and «Close». Pressing it again, «Close» or Escape shall close it, with the focus on the button; opening a bot shall close it. It shall start closed each time Batuta is opened, and nothing of W1840 shall be read while it is closed. The box, the columns and the cards shall stay as BT28 leaves them. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-heard.test.tsx what matters opens beside the bots
- **W1842** Each line of the panel shall have who speaks (the work's name, or the subagent's with the person icon and its work's name), its time as hours and minutes, with the day before it when it is not today's, and the words, in at most four lines and whole in their `title`, without «Claude says:» nor its like; what the person wrote, at the other side and «to {work}». A question of a work that waits for the person now, only the last of that work, shall wear the tint of W1805's `question`; a stop (`fail` or `stuck`), that of `failed`. Pressing the name of a work shall open it as its card's name does (W1804). With nothing said, it shall say «Nobody has said anything yet» («Nadie ha dicho nada todavía»). Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-heard.test.tsx each line says who and takes to its conversation
- **W1843** The panel shall open at its end, and go to its end when something new is said if it was within 40 px of it; otherwise it shall stay where it was. What is said while it is open shall be announced to a screen reader once, and what was there when it opened shall not. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-heard.test.tsx it follows what is said only from the end

## Approach

### Summary

A pure function that joins what two sources already give, a hook that reads them while the panel is open, and a list in the panel that the bots' conversations use.

### Technical context

`src/renderer/agents.ts` has `useLatestActivity`, over the same channel; `localiseActivity` gives the words in the language worn. `src/renderer/subagents.ts` has the subagents of each work and when each ended. `useOpenBot` in `Batuta.tsx` holds which bot is open, its Escape and its focus. Blast radius: new `src/renderer/batuta/heard.ts` and `Heard.tsx`, `Batuta.tsx`, `BotFaces.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The approach

`heard(lines, answers)` joins, orders, drops repeats and cuts. The hook asks `activity.get` once for each work, follows `onChange`, and asks `subagents.team` for a work when the set of its ended subagents changes. The panel is an `aside.bt-side` as the bots' is.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A fixed column at the right, as in the sketch | it takes 340 px from the projects, and the user asked to keep the design there is |
| Asking a small Claude to choose and shorten | it would spend on every turn of every agent |
| The list of notices | it joins what is unread of one work into one, and has nothing of the subagents nor of the person |

### Risks

| Risk | What catches it |
|---|---|
| Too much is said and nothing stands out | only the end of a turn is said, 80 lines, and tints only for what waits |
| Reading the transcripts of many subagents | once for each that ends, only while the panel is open |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos at 1440 and 900 px in both themes, a video. One revert; nothing is kept on disk.

### Complexity deliberately kept

None.

## Checklist

- [ ] what the agents say is read in one panel, in order, and takes to each conversation · Closes: W1840, W1841, W1842, W1843
