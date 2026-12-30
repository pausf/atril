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
- Q: is what was said kept when its source drops it? → A: no: it is a view of what there is; keeping it would be a second history beside the conversation's (assumed)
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
- **Each line says its project**, 2026-12-30, the user: «En lo importante puede que sea buena idea marca de qur proyecto viene». And in grey at first: «Dale un color a cada uno». Not with one project alone (assumed).
- **A command that failed is not news** (assumed), 2026-12-30: agents fail and go on; that they stopped is.

## Task breakdown

- What was said, in order.
- The panel and its button.

## Verification criteria

- **W1840** What was said shall be, of the works on Batuta and as its sources have it at that moment (an answer or a push of a work takes the place of what that work had): of `activity.get` and `activity.onChange`, the lines of kind `prompt`, `says`, `asks` and `stuck`, and those of `fail` that say that the agent has stopped (their text begins with «Se ha parado»), never those of a command that failed or was refused; and, of `subagents.team`, the first plain line of the `said` of each subagent that has ended and said something, at the second it ended. They shall go by their second, the oldest first; within one, by the order of the works on Batuta, the work before its subagents, and each as it was written, the oldest first. A line with the same words, the same speaker and the same work as the line right before it shall be left out; of the rest, the newest 80. A work whose reading fails shall leave the others. Ceilings: one test holds a case per clause; a subagent that goes on after its first end keeps the answer of that end; the lines go when their sources drop them, 200 activities of a work and the subagents of its present turn.
  Proof: src/renderer/batuta/heard.test.ts what was said goes in order
- **W1841** With a work on Batuta, the foot shall begin with a button «What matters» («Lo importante») with an icon, before the group of the bots' faces and out of it, there or not; pressing it shall open at the right, where a bot's conversation opens (BT28) and in its place, a region with that name, a heading and «Close». Pressing it again, «Close», or Escape as BT28 has it, shall close it, with the focus on the button; opening a bot shall close it, and opening it, the bot. It shall start closed each time Batuta is opened, and `activity.get` and `subagents.team` shall not be asked for it while it is closed. Escape on the button of a panel that is not open shall do nothing. With no work left it shall close, and the focus that it had shall go to «New task». Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-heard.test.tsx what matters opens beside the bots
- **W1842** Each line of the panel shall begin, while the works on Batuta are of more than one project, with its project's name, whole in its `title` and in the colour of its place among all the projects (violet, teal, pink, blue, brown, orange, red, and again), read at 4.5:1 in every theme, and have who speaks (the work's name, or the subagent's with the spark icon and its work's name), its time as hours and minutes, with its day before when it is not today, and the words in the language worn, in at most four lines and whole in their `title`, without «Claude says:», «You wrote:» nor «Asks you:», any other beginning kept; what the person wrote, at the other side and «to {work}». While a work is `needs-you`, the last line that it said itself, not its subagents nor the person, shall wear a tint of W1805: `failed` if it is a `fail` or a `stuck`, else `question`; no other line shall. The name of a work, also in «to {work}», shall be a button that opens it as its card's name does (W1804). With nothing said, it shall say «Nobody has said anything yet» («Nadie ha dicho nada todavía»). Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/batuta-heard.test.tsx each line says who and takes to its conversation
- **W1843** The lines shall be shown once every work of then has answered or failed the first time, in a `role="log"` that is on screen, empty and with `aria-live="off"`, before them, and `polite` after, and at their end. When the newest line is another, it shall go to its end if it was within 40 px of it, and stay where it was otherwise. Ceilings: one test holds a case per clause; that a screen reader says only what comes later rests on `log`, and no test hears it.
  Proof: src/renderer/batuta/batuta-heard.test.tsx it follows what is said only from the end

## Approach

### Summary

A pure function that joins what two sources already give, a hook that reads them while the panel is open, and a list in the panel that the bots' conversations use.

### Technical context

`src/renderer/agents.ts` has `useLatestActivity`, over the same channel; `localiseActivity` gives the words in the language worn. `src/renderer/subagents.ts` has the subagents of each work and when each ended. `useOpenBot` in `Batuta.tsx` holds which bot is open, its Escape and its focus. Blast radius: new `src/renderer/batuta/heard.ts` and `HeardPanel.tsx`, `Batuta.tsx`, `BotFaces.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `.agents/user-map.md`.

### The approach

`heard(lines, answers)` joins, orders, drops repeats and cuts. Each answer of a work replaces what it had. The hook asks `activity.get` once for each work, follows `onChange`, and asks `subagents.team` for a work when the set of its ended subagents changes. The panel is an `aside.bt-side` as the bots' is.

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

- [x] what the agents say is read in one panel, in order, and takes to each conversation · Closes: W1840, W1841, W1842, W1843
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: Batuta.tsx 97.8% (91/93), HeardPanel.tsx 97.4% (190/195), heard.ts 96.2% (76/79); survivors justified in the allowlist
