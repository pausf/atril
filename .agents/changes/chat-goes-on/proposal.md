# What goes on by itself: the plan's limit, a goal, things in the background, an automation made

Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask

"Enséñame cómo quedaría en el chat todo, todas las posibilidades" · "Ok, añádelo para desarrollar" · "Haz esto: el resto de tipos de mensaje del chat" · "Para terminar todo esto, tendrás que hacer la versión 0.4" (Pau, 2026-12-30 and 31), over the sketch's group «Que siga solo».

## The reading

Four things go on without the person and the chat says little of them: the plan ran out and will refill, the agent has a goal it does not leave, something it started still runs, and it made an automation. He wants to see each one and to be able to act on it.

## Decision log

### Session 2026-12-31
- Q: does Atril make the agent go on when the plan refills? → A: no: Claude Code does it by itself since 2.1.234, unless its setting says no, and when the refill is within 24 h. Atril says it, and offers another model (assumed; if wrong, two would tell it to go on)
- Q: can a goal be paused, and its progress shown, as the sketch has it? → A: no: Claude Code has no pause, and its record of a goal is not documented. The goal's words and «Remove» (assumed)
- Q: how does Atril stop something in the background? → A: it writes the request in the message box and the person sends it: nothing outside Claude Code can stop one (assumed)
- Q: «Edit» and «Remove» on the automation's card? → A: one button, that opens Automations, where both are (assumed)

- Q (cold reading): «Remove goal» while a permission waits? → A: not there: sending would press Escape and deny it (assumed)
- Q (cold reading): does another model go on by itself? → A: no: the choice starts Claude Code again and it must be told; the words say so (assumed)
- Q (cold reading): does the automation's card say that it waits to be approved? → A: no: what it was called with does not tell; Automations does (assumed)

## Outcomes

- With the plan used up, one reads whether it goes on alone and when, and may choose another model there.
- The goal stands over the message box while the agent is after it, and goes with a press.
- One sees what still runs in the background, and asks for one to stop with two presses.
- An automation the agent made is seen in the chat with its name, and opens Automations.

## Scope boundaries

In: the chat of a work, on the Mac. Out: the phone; how far a goal has got; pausing a goal; a setting to go on by itself; proposing a goal; stopping anything without the person sending it; subagents, which have their own card.

## Constraints

- No Claude is started, and nothing is sent that the person did not press.
- What the hook writes is short: at most 20 things, each text cut at 200 characters.
- Texts through `t()`, with their Spanish entry; colours only as tokens.

## Prior decisions

- What Claude Code does by itself, Atril says and does not repeat.
- What is in the background is what Claude Code gave its hook at the last stop (`background_tasks`, documented), not a reading of the transcript.
- A goal is known by what the person wrote (`/goal`), because the transcript's own record of it is not documented. Ceiling: one whose agent has just reached it stays until the agent is done; one still alive when the person writes something else is no longer shown, nor one whose `/goal` is before what the chat has read since Atril opened.

## Task breakdown

- The plan's limit
- The goal
- Things in the background
- The automation made

## Verification criteria

- **W1933** While the problem of W1677 is a `limit` whose refill is yet to come, it shall say when the plan refills; while the box takes messages (W1619) and that is within 24 hours, also that Claude Code goes on by itself then if it is left as it is; and, while it takes them in a work that has the card of W1528, that with another model it can go on now once it is told to, with the button «Use another model», that opens that card with the focus in it. A session without that card (a review) shall have neither those words nor the button. Once the time passes it shall be as W1677 has it.
  Proof: src/renderer/chat/goeson.test.tsx a used up plan says when it goes on and offers another model
- **W1934** While the last thing the person said, in all the chat has read of the work since Atril opened, is a command `/goal` with a condition, and the work's state is `working`, `needs-you` or `paused`, a line over the message box shall show the condition, whole in its `title` and to who listens. While the box takes messages (W1619) and the agent does not wait for the person, and only then, it shall have «Remove goal», that sends `/goal clear`; refused, the line shall stay and say why, until another goal is set. A `/goal` with `clear`, `stop`, `off`, `reset`, `none` or `cancel`, in any case, is no goal and ends the one before; an answer to a question, a bare `/goal` and any other command but `/clear` count as nothing said.
  Proof: src/renderer/chat/goeson.test.tsx the goal stands over the box until it is removed
  Proof: src/renderer/chat/goal.test.ts a goal is the last thing the person asked for
  Proof: src/main/chat-automation.test.ts a goal set while the agent worked is a command
- **W1935** When a `Stop` arrives, the hook shall write in the state file, as `background`, those of its `background_tasks` whose `status` is `running` and whose `type` is not `subagent`: `id`, `type`, and as `text` the `description`, or the `command` when it has none, on one line and cut at 200 characters, the first 20; with none, or with something else in its place, it shall write no `background`. A `UserPromptSubmit` shall drop it, and any other event that writes the file shall keep what there was.
  Proof: src/main/agent-hook-background.test.ts a stop writes what still runs in the background
  Proof: src/main/agent-hook-background.test.ts the rest of the hooks keep it and a new message drops it
- **W1936** While a work's state file has something in `background` and its session lives, a line over the message box shall say how many there are and the text of the first; pressed, it shall list them all, read again every 5 seconds, each with «Ask it to stop», described by its text, that writes in the box a request with its text and its id and sends nothing. While the box has words or files or takes no messages (W1619), that button shall not be there.
  Proof: src/renderer/chat/goeson.test.tsx what runs in the background is listed and can be asked to stop
  Proof: src/main/status-background.test.ts only what has its shape is given to the window
- **W1937** When a step of the agent is a call of Atril's own `save_automation` that ended well, it shall carry the automation's name, and the chat shall show after that run of steps a card with that name and «See it in Automations», that opens that screen. One that failed, that has not ended, or without a name, has no card.
  Proof: src/main/chat-automation.test.ts a kept automation gives its name
  Proof: src/renderer/chat/goeson.test.tsx an automation made in the chat opens its screen

## Approach

### Summary

Two small lines over the message box, one more button in the problem that exists, and a card under a step. The hook writes one more field.

### Technical context

`resources/claude-hook.mjs` (the hook), `src/main/status.ts` (reads the state file), `src/main/chat.ts` (steps), `preload/api.ts`, `renderer/chat/Event.tsx` (the problem), `components/Effort.tsx` (the card of the model), `renderer/chat/Chat.tsx`, `App.tsx`. New: `renderer/chat/GoesOn.tsx`, `renderer/chat/goal.ts`. Tests: vitest; those that spawn the hook go in `SLOW`.

### The approach

- `goal.ts`: `goalOf(messages)` walks back over the person's messages; pure.
- `GoesOn.tsx`: `Goal` and `Background`, drawn by `Chat` before the box; the second with the native `<details>`.
- The model's card opens by an event of the window, as `writeInBox` writes in it: the chat does not hold the button.
- The hook maps `background_tasks` with a function of `keepgoing.mjs`, as it does with the shells. The state's view carries it and it is read again on each change of the file.
- `chat.ts` keeps, for a `mcp__…atril…__save_automation`, `automation`, its name, in its step, from what it was called with.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Atril sends «go on» when the plan refills | Claude Code already does it: it would be told twice |
| Reading `goal_status` in the transcript | not documented: it can change in any release |
| Counting the shells of the transcript | it only knows shells, and only those in its last piece |
| A timer that asks Claude what runs | it spends the plan |

### Risks

- What the hook brings has another shape: read by its types, and what does not fit is left out (W1935's test).
- Claude Code's setting says not to go on: once the time passes «Tell it to go on» is there.
- The list is of the last stop: one that ended since is still there until the next, which its end brings about. A respawn for another model ends what is not a shell and the list has it until the person writes.

### Validation and rollback

Tests first, red. In the real app with a fake `claude`: the four, at 1440, 1000 and 760 px, in both themes. Not seen with a real Claude Code: a real `background_tasks`, a real `/goal`. One revert; the field in the state file is ignored by an older Atril.

### Complexity deliberately kept

None.

## Checklist

- [x] the plan's limit says when it goes on and offers another model · Closes: W1933
  Evidence: src/renderer/chat/goeson.test.tsx, src/renderer/chat/goal.test.ts, src/main/chat-automation.test.ts and src/main/status-background.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: tools.ts 100.0% (0/0), Event.tsx 100.0% (41/41), goal.ts 96.9% (31/32), Effort.tsx 94.7% (18/19), answers.ts 100.0% (3/3), chat.ts 97.9% (47/48), status.ts 93.8% (15/16), Chat.tsx 80.0% (12/15), App.tsx 100.0% (2/2), GoesOn.tsx 99.0% (98/99), Workspace.tsx 97.4% (37/38); survivors justified in the allowlist
- [x] the goal stands over the box · Closes: W1934
  Evidence: src/renderer/chat/goeson.test.tsx, src/renderer/chat/goal.test.ts, src/main/chat-automation.test.ts and src/main/status-background.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: tools.ts 100.0% (0/0), Event.tsx 100.0% (41/41), goal.ts 96.9% (31/32), Effort.tsx 94.7% (18/19), answers.ts 100.0% (3/3), chat.ts 97.9% (47/48), status.ts 93.8% (15/16), Chat.tsx 80.0% (12/15), App.tsx 100.0% (2/2), GoesOn.tsx 99.0% (98/99), Workspace.tsx 97.4% (37/38); survivors justified in the allowlist
- [x] what runs in the background, from the hook to its list · Closes: W1935, W1936
  Evidence: src/renderer/chat/goeson.test.tsx, src/renderer/chat/goal.test.ts, src/main/chat-automation.test.ts and src/main/status-background.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: tools.ts 100.0% (0/0), Event.tsx 100.0% (41/41), goal.ts 96.9% (31/32), Effort.tsx 94.7% (18/19), answers.ts 100.0% (3/3), chat.ts 97.9% (47/48), status.ts 93.8% (15/16), Chat.tsx 80.0% (12/15), App.tsx 100.0% (2/2), GoesOn.tsx 99.0% (98/99), Workspace.tsx 97.4% (37/38); survivors justified in the allowlist
- [x] an automation made has its card · Closes: W1937
  Evidence: src/renderer/chat/goeson.test.tsx, src/renderer/chat/goal.test.ts, src/main/chat-automation.test.ts and src/main/status-background.test.ts seen red then green; driven in the real app at 1440, 1000 and 760 px in both themes; one cold review, its findings fixed · Mutation: tools.ts 100.0% (0/0), Event.tsx 100.0% (41/41), goal.ts 96.9% (31/32), Effort.tsx 94.7% (18/19), answers.ts 100.0% (3/3), chat.ts 97.9% (47/48), status.ts 93.8% (15/16), Chat.tsx 80.0% (12/15), App.tsx 100.0% (2/2), GoesOn.tsx 99.0% (98/99), Workspace.tsx 97.4% (37/38); survivors justified in the allowlist
