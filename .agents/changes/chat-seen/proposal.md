# The conversation, to be seen and not only read

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> el diseño del chat mas visual

> [me] gusta el 1 y2

> me gusta mucho desarolla todo esto

## Reading

The first of seven landings of the sketch he approved. This one is how the conversation looks: who speaks and when, what was done as icons with their count, the files changed as cards that open the code, and how a turn ended. Pointing at the code, devices, proof to touch, bringing in, taking out and dictating come after, each on its own.

## Decision log

### Session 2026-12-26
- Q: a colour of its own for the person's bubble? → A: none; `--run-text` behind `--card`, a pair the themes' test already measures in the twelve (assumed)
- Q: a card for the files after each stretch of tools, or once per turn? → A: once, at the end of the turn: the same file edited five times is one card (assumed)
- Q: which numbers does a card show? → A: what the branch has changed in that file, as the panel's Code says, and its title says so; the transcript does not count lines (assumed)
- Q: the ring of light while it works? → A: three dots, as the sketch; the ring goes (assumed)
- Q: do the icons of the steps replace the words? → A: on screen; the words stay as each icon's title and for a screen reader (assumed)

## Outcomes

- A glance tells who speaks: the person's bubbles are in the accent at the right; everything the agent says and does hangs from one line at the left, under its name and the time.
- A stretch of tools is a row of icons with their count, and says apart what failed.
- After a turn, the files it changed are cards: one press opens the code there.
- When a turn is seen ending, it says how long it took, how many files and how many steps.
- A conversation of several days says where each day starts.

## Scope boundaries

In: the chat's messages (W1467–W1490), light and dark, in the twelve themes, at 720 px and up.

Out: notes on the code (next landing); the subagent's panel (W1527); the message box; a card for a file only read; the lines of a change inside the conversation; how a past turn ended (only a turn seen ending says so, W1490).

## Constraints

- One flat list of rows under `.ch-in` stays (W1513, W1523): a run or the subagents that change place move, they do not start again.
- Every animation stays inside the block that «reduce motion» turns off (W1487).
- No new colour token.
- What the person reads stays in place when the cards above it come, change or go with the branch: the browser's own scroll anchoring, seen in the real app.

## Prior decisions

- The person's bubble is `--run-text` with `--card` as its text: a pair measured in every theme. (2026-12-26, assumed)
- A file card belongs to the turn, not to the stretch of tools, and its numbers are the branch's. (2026-12-26, assumed)
- A step names its file by an absolute path; a card needs that path to end in `/` and the path of a changed file, the longest one when several fit; inside the work's folder only that very path. Ceiling: a file of another project whose end is the same gets the card. A path of more than 200 characters is cut by main and gets none.

## Task breakdown

- Who and when, with the line and the days
- The steps as icons
- The cards of the files
- The end with its figures, and the dots

## Verification criteria

- **W1598** The chat shall show the person's messages in a bubble whose background is `--run-text` and whose text is `--card`. After the first of what is loaded, a message of the person or a summary (`cut`), and before the next thing of the agent's, be it a message, a run (W1513) or the subagents (W1523), there shall be a line with «Claude» and the hour and minute of that next thing. Everything of the agent's shall have one vertical line at its left without gaps, and the person's messages, the days and the summaries shall not. Ceiling: one test holds a case per clause, the vertical line by its style.
  Proof: src/renderer/chat/seen.test.tsx who speaks and when is seen
- **W1599** Where two messages that follow each other are of different days, and before the first message once there is no earlier page, the chat shall show the day of the one that comes: «Today», «Yesterday», or the weekday with day and month, with the year when it is not this one. A time that cannot be read shall give neither a day nor an hour. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx each day says where it starts
- **W1467** (amended) While a work is selected and the chat is chosen, the centre shall show its conversation in a region named «Conversation» with the person's messages on the right, the agent's text (W1472) and each `did` as one line, closed except as W1489 says, that counts its steps by kind, each kind an icon with its number and its words («2 files read») as its title and for a screen reader, and says how many failed, and opens to the list, where each step says what it was used on without the work's folder; a stopped work shall show its conversation too, under «Reopen»; each message shall name who says it to a screen reader, and a new answer shall be announced once, a page never.
  Proof: src/renderer/chat.test.ts the centre shows the conversation
  Proof: src/renderer/chat/seen.test.tsx the steps leave out the folder of the work
- **W1600** A turn runs from a message the person wrote (an answer to a question, `asked`, is not one) to the next, and is over when there is a next, or when the agent's state is neither `working`, `needs-you` nor `paused` and is known, or the work is stopped. When a turn is over, the chat shall show after its last message one card per file that a step of that turn edited (`Edit`, `Write`, `MultiEdit`, `NotebookEdit`) without failing and that is among the work's changes (W1493), in the order of the first edit, each with its name, its folder, «new» or «deleted» when it is, its lines added and removed, and a title that says that they are the whole branch's; past six the rest shall wait behind «{n} more». Pressing a card shall open that file's code (W1499). While the work's changes are not known there shall be no card. Files that a subagent or a command changed have none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/chat/seen.test.tsx the files of a turn are cards that open the code
- **W1490** (amended) When the hooks tell that the agent went from working to done while its chat is on screen, the chat shall show a card with a check that draws itself, «It has finished» and, of the last turn (W1600), how long passed from the person's message to the last one («4 min», «1 h 5 min»), how many files have a card and how many steps were taken, leaving out what is zero, and the time when it is under a minute or that message is not on screen, until the state changes or another work is chosen; a state not told yet shall count as none. Ceiling: one test holds the state, another the figures.
  Proof: src/renderer/alive.test.ts the end of a turn is seen
  Proof: src/renderer/chat.test.ts the app tells the conversation how its agent is
  Proof: src/renderer/chat/seen.test.tsx the end says how long, how many files and steps
- **W1489** (amended) While the agent works, the working line shall show three dots, with class `talks` while a message is arriving. While the last message is a `did` that came or grew as news and the agent works, it shall be open, each new step coming in on its own; when another message follows it or the agent stops working, it shall fold into its line, at once if the end is on screen and otherwise when it is again. A long one shall keep its newest step in sight. What the person opened or closed shall stay so. Ceiling: one test holds a case per clause.
  Proof: src/renderer/alive.test.ts the steps come in one by one and fold

- **W1604** When the window or the column changes size, a chat that was at its end shall stay at it, and one being read further up where it was; and in a column where the foot of the message box does not fit in one row, the context line (W1475) shall take a row of its own. Ceiling: jsdom has no layout; the test gives the sizes and reads the rule, and the look is seen in the real app.
  Proof: src/renderer/chat/seen.test.tsx a narrower window keeps the end in sight

## Approach

### Summary

`Chat.tsx` keeps its state and its flat list; a new pure module, `chat/turns.ts`, reads the messages once and says, for each, whether a day or a speaker's line goes before it and which cards go after it. The rest is markup and styles.

### Technical context

React 19, `src/renderer/chat/Chat.tsx`, `styles.css`, `i18n-es.ts`; the changes come from the `CodeLinks` context (W1499), already polled every 3 s. Tests that read `.ch-did summary` text: `chat.test.ts`, `followed.test.tsx`; the ones on ring and end: `alive.test.ts`; `team.test.ts` reads `.ch-in > .md, .ch-in > .team`, so the rows stay children of `.ch-in`.

### The approach

- `turnsOf(messages, files, over)` returns, by the place of its last message, the files of each turn that is over, and the figures of the last one. A `cut` does not end a turn, only calls for the speaker's line again. `notebook_path` joins the arguments a step may be named by.
- The rows of a message are `[message, goBack, cards, day of the next, who]` inside its `Fragment`, with a first row for what goes before all, so a run or the subagents that enter after it are under the speaker's line. A row the agent's side owns is any child of `.ch-in` that is not `.ch-me`, `.ch-back`, `.ch-moved`, `.ch-cut`, `.ch-older`, `.ch-none` or `.problem`; CSS gives it the indent and, by `::before` that reaches up over the gap, the line.
- Times by `Intl` in the app's locale; the day by the local calendar.
- Cards: buttons in a grid of `minmax(200px, 1fr)`; pressing calls `CodeLinks.open(path)`.
- Dots: three `<i>` in one `aria-hidden` span; their beat lives in the block of effects.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A box per turn that holds its rows | a run that changes turn would start again, with its focus (W1513) |
| Main counting the lines of each edit | the transcript is internal; the branch's numbers are already there |
| Cards after each stretch of tools | the same file five times, and cards that move while it works |

### Risks

| Risk | What catches it |
|---|---|
| The bubble unreadable in a theme | `run-text`/`card` is in `PAIRS` |
| The end of the conversation jumps when the cards come | they come as the turn ends, with the end kept (W1468); «reading further up is not interrupted» |
| The line breaks over a gap | driven in the real app, both themes, 1240 and 720 |

### Validation and rollback

Tests first, red; the app driven; one revert.

### Complexity deliberately kept

None.

## Spec review

One cold reader, 2026-12-26: two promises of W1467 and W1489 lost in the amendment are back; what ends a turn, what waiting is, whose hour, where a run goes first, which edits count and what the numbers are of are said now; the days name their ceiling; the promise that nothing above changes height was false and is now the one the browser keeps.

## Review findings

One cold work-reviewer: every proof passed; six findings, all fixed, each with its test seen red first.

- should-fix · sometimes · sticks: the focus ring could not be seen on the bubble (W1598)
- should-fix · rare · sticks: «N more» and the note of a big picture could not be read on the bubble (W1598)
- should-fix · sometimes · sticks: the card of a test run was out of the line at the left by 1 px (W1598)
- nit · sometimes · sticks: no test counted the dots (W1489)
- nit · rare · sticks: a card of the day before went under the next day (W1599)
- nit · rare · sticks: a file of the same folder left out of the changes took another's card (W1600)

## Checklist

- [x] The conversation shows who, when, what was done, the files and the end · Closes: W1598, W1599, W1467, W1600, W1490, W1489
  Evidence: whole unit project 1078 passed on main, then 52 of the chat and subagents tests with the last cases; driven in the real app at three widths and both themes · Mutation: Chat.tsx 98.3% (171/174), Seen.tsx 100.0% (149/149), turns.ts 100.0% (85/85), Workspace.tsx 100.0% (11/11), subagent-log.ts 100.0% (15/15); survivors justified in the allowlist
