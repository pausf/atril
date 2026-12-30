# batuta-talk

Tracker: none
Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Que se entre los agentes salga líneas disconronuaa por si se tiene que decir algo entre ellos , pero no aparece siempre , si no que aparece orgánicamente por ejemplo agente de pagos le tiene que decir algo al agente de ventas o al aubagente de ventas

> Me gusta pero cuidado si te fijas la.primera ale como coerado por qué no cabe

> En lo subagente pon un icono más acorde no una persona

> Si no cabe en toda una columna habría como que redimensionar esa columna si quiere ver más detalles de el último subagente y luego cuando vayan terminando lo subagente al rato que vayan muriendo y se mantenga los.nuebos sabes

## Reading

When an agent tells another something, Batuta draws a dashed line between the two with what it says, and takes it away a moment later. The rest of the time there is no line. A column that does not fit on screen makes itself smaller instead of being cut, and a subagent has an icon that is not a person. The person can make a column wider to see more, and a subagent that finishes stays for a moment and leaves its place to the new ones.

## Decision log

### Session 2026-12-30
- Q: what counts as telling? → A: only what is really sent, by Atril's `write_to_agent` or by Claude Code's `SendMessage`; nothing is guessed from the text (assumed)
- Q: how long is it there? → A: 9 s, four at most (assumed)
- Q: what goes first when a column does not fit? → A: the small cards go side by side, then lose their detail but the newest, then the two sentences of the plan, then the newest's; a question never (assumed)
- Q: which icon? → A: a spark (assumed)
- Q: how long does one that has finished stay? → A: a minute, and then it is only counted (assumed)
- Q: is the width kept? → A: yes, per project, until a double click (assumed)
- Q: what goes along the line? → A: «Que aparezca un mensaje de lo que está mandando por la linea»
- Q: a long message is cut on its way → A: «El mensaje su sea resumido para que se vea bien en el cuadro»; by who tells it, with no call to Claude (assumed)

## Outcomes

- I see who tells what to whom, when it happens, without opening either.
- With nothing being said, Batuta is as quiet as before.
- In a column with a lot in it I still see who works there, and I make it wider when I want the detail.
- Who has finished leaves by itself, and the new ones have the room.

## Scope boundaries

In: Batuta on the Mac, and the line that the message leaves in the activity. Out: the phone; answering from the bubble; keeping what was said, which each conversation already has; any new way for agents to write to each other.

## Constraints

- A message still goes to one session only, with the permission it already asks for.
- Only tokens for the colours; both themes; still for who prefers less motion.

## Prior decisions

- **A line between two agents is there only while one tells the other something**, 2026-12-30, the user: «no aparece siempre, sino que aparece orgánicamente».
- **It comes from a message really sent, never from reading what an agent says** (assumed), 2026-12-30.
- **A subagent has the spark icon, not a person**, 2026-12-30, the user: «pon un icono más acorde no una persona».
- **A column is made wider by the person, and one that finished leaves by itself after a while**, 2026-12-30, the user: «redimensionar esa columna» and «al rato que vayan muriendo y se mantenga los nuevos».

## Task breakdown

- What is told leaves a line that says to whom.
- Batuta draws it.
- A column that does not fit, and its width.
- The ones that finish.

## Verification criteria

- **W1845** When an agent has sent a message with Atril's `write_to_agent` or with Claude Code's `SendMessage`, the hook shall leave in the activity of its work a line of kind `tells`, «Tells another agent: {text}» («Le dice a otro agente: {text}»), in one line and cut as a prompt is, with `to`: the work and the subagent given, or only the name for `SendMessage`; with `by`, the subagent that sends it, when it is one; and with `brief`, its `summary` cut as a prompt is, when it gives one, which `write_to_agent` shall take and say that it is for the person, 8 words at most. Without a text or somebody to tell, with a tool of another server, or while the answer does not say that it was sent (one that waits for the person's yes, or is refused), it shall leave none. Of the activity of a work, a new line shall be told to the window even when the first stays the same and there are as many. Reading the activity shall give `to`, `by` and `brief` back only when they are text that is not empty. Ceiling: one that the person allows more than 50 s after it was asked for leaves no line; the names that Claude Code gives both tools in a hook are taken from its documentation, not tried live; one test holds a case per clause.
  Proof: src/main/activity.test.ts what one agent tells another leaves a line
  Proof: src/main/activity.test.ts a stored idle reminder is not the newest line
  Proof: src/main/activity.test.ts a new line is told though the first stays and there are as many
- **W1846** When a line of kind `tells` less than 4 s old comes from a work on Batuta to another there, or between two of the same work, the card of who tells it (its small card, or the head of its work) shall say «to {name}» («a {name}») and what is told, in short as W1847 says, for 9 s, and a dashed line shall go from that card to the other's for as long. Who tells it and finishes meanwhile shall still say it, in the card of W1850. The subagent told is found by its id or its name; with none running that is so, it is the work's own agent. A line already seen shall not come back, there shall be four at most, the last ones, and nothing for one that would go to itself or to a work that is not there. Ceiling: a message sent while Batuta is not on screen is not shown later; one test holds a case per clause.
  Proof: src/renderer/batuta/talks.test.tsx what an agent tells another is seen for a while
- **W1847** The dashed line shall go between the sides of the two cards that face each other; in one column, over the two when they are side by side, and otherwise out by the right, along the gap and back; and past other columns, by the gaps between them and over their names, so that it crosses no words. Of a card that its column cuts, it shall go to the part in sight; with one of the two out of sight there shall be no line. It shall draw itself from who tells to who is told, and fade when it goes; along it, over the cards, what is told shall go twice, in one column to the left of the gap, short and with no word cut: the `brief` of who tells it, else the text; whole up to 56 characters, else its first sentences that fit and have 15 or more, else its first words and «…». It shall be hidden from a screen reader, which reads the text in the card, and stand still, with nothing going along it, for who prefers less motion. Ceiling: jsdom has no layout; the paths are proved from given boxes and the look by the photos.
  Proof: src/renderer/batuta/talks.test.tsx a dashed line goes from one to the other
  Proof: src/renderer/batuta/talks.test.tsx what goes along the line is short and whole
  Proof: src/main/mcp/tools.test.ts another ai writes to a subagent
- **W1848** While a column of Batuta does not fit in its height, it shall take the least of these that makes it fit: its small cards one beside another; then with only their name and time, but for the one that began last; then the plan with only its last line; then that one too; and then, still without room, it shall scroll and fade at its foot. What is taken off shall stay for a screen reader, a question shall never be made smaller, and with room again all shall come back, scrolled to where it was.
  Proof: src/renderer/batuta/talks.test.tsx a column that does not fit is made to
  Proof: src/renderer/batuta/batuta.test.tsx the last to begin is the last to lose its detail
- **W1849** Between a project's column and the next, and after the last, there shall be a separator, «Width of {repo}» («Ancho de {repo}»), that makes that column wider or narrower by dragging, or by 40 px with the left and right arrows, from 150 to 900 px; the others share what is left. It shall be kept per project when it is let go; a double click or Home shall make it share the room again. Ceiling: one test holds a case per clause.
  Proof: src/renderer/batuta/grip.test.tsx a project is made wider by dragging and stays so
  Proof: src/renderer/batuta/grip.test.tsx and with the keyboard
  Proof: src/main/ui.test.ts keeps how wide each project of Batuta was left
- **W1850** When a subagent finishes, its small card shall stay for 60 s with only its name and «finished» («terminado»), how long it took in its `title`, in a quiet colour that is still read; and then go, to be counted in the line of W1806. One that finished before that shall only be counted. No line of W1846 shall go to it.
  Proof: src/renderer/batuta/batuta.test.tsx a subagent shows while it runs and folds when it ends
- **W1806** (amended) Under a work that is not stopped, each subagent with no end shall have a small card of its own (W1844) with the spark icon, its description (its type without one), how long it has been running, its last step and its own branch when `team` gives them, read at once and every 10 s while one runs. The ones that ended, once W1850 has let them go, shall be one line, «{n} finished» («{n} terminados»).
  Proof: src/renderer/batuta/batuta.test.tsx a subagent shows while it runs and folds when it ends
  Proof: src/renderer/batuta/batuta.test.tsx a subagent says its own branch

## Approach

### Summary

The hook that already writes the activity writes one more kind of line, with whom it is for. Batuta listens to the activity it already gets, keeps the fresh ones for a moment, and the piece that draws the threads draws these too.

### Technical context

`resources/summarise.mjs` (the hook), `src/main/activity.ts` (`readLines`), `ActivityLine` in `src/preload/api.ts`, and in `src/renderer/batuta/`: `talks.ts` (new), `Threads.tsx`, `Batuta.tsx`. Blast radius: those, the two translations, `ActivityFeed.tsx`, `Icon.tsx`, and for the width `Grip.tsx` (new), `src/main/ui.ts` and `src/renderer/ui.tsx`.

### The approach

`useTalks` follows `activity.onChange` and drops what is older than 4 s, for the whole file is sent each time. Each end has `data-end` with the work, or the work and the subagent, and `between` measures the two. `fit` tries `data-tight` on each column from nothing to all, and keeps the first that fits, before the threads are measured.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Reading in what an agent says that it names another | it would draw messages that nobody sent |
| A line always there between those that have spoken | the user asked for the opposite |
| Container queries for a column that does not fit | they know the size of the column, not that of what it holds |

### Risks

| Risk | What catches it |
|---|---|
| Claude Code names the tools otherwise | nothing is drawn, nothing breaks; the ceiling of W1845 says it |
| `fit` and the observer call each other for ever | the observer watches sizes that `fit` leaves the same the second time |

### Validation and rollback

`pnpm check`, mutation on the changed files, photos in both themes, a video. One revert; an old Atril reads a `tells` line as any other.

### Complexity deliberately kept

None.

## Checklist

- [x] one agent tells another and Batuta draws it, in columns that fit · Closes: W1806, W1845, W1846, W1847, W1848, W1849, W1850
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: activity.ts 100.0% (38/38), tools.ts 100.0% (13/13), ui.ts 100.0% (17/17), activity-i18n.ts 100.0% (6/6), Batuta.tsx 94.5% (121/128), Grip.tsx 96.9% (62/64), Threads.tsx 95.0% (152/160), talks.ts 99.1% (108/109), ActivityFeed.tsx 100.0% (0/0), ui.tsx 92.9% (13/14); survivors justified in the allowlist
