# Chat events: whatever happens in the conversation is said in the chat

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Recuerda hacer todas la posibilidades en el chat es decir que todo este solventado todo lo que puede llegar , informacion útil etc

## Reading

Whatever Claude Code writes in a conversation that is of use to the person has to be seen in the chat, in words that say what happened and with what to do about it. Nothing useful is dropped in silence.

## What arrives today and is not said

Counted by kind on 27 Dec 2026 over the last 150 to 250 transcripts of this Mac, without reading their text.

| What | Today in the chat |
|---|---|
| the plan's limit, the session gone, the server failing, the Mac asleep half way (38) | Claude's English line, as if the agent had answered |
| something left running in the background ends (2,600) | nothing |
| a check of the person's own setup made it go on, or warned (157) | nothing |
| the summary Claude writes while the person is away (355) | nothing |
| a scheduled task wakes it up (47) | nothing |
| a command the person ran with `!` and what it printed (80) | nothing |
| a turn the person stopped | nothing |
| what Claude Code itself tells (86) | nothing |
| a compaction (280) | that it happened, not how much it freed |
| a web search, or a tool of another program | the step, with nothing after its name |

## Decision log

### Session 2026-12-26
- Q: which ones? → A: all that say something to the person; what is told only to Claude (files that changed, tools it may use, checks that ran late) stays out (assumed)
- Q: how loud? → A: only what stops the agent now is a card with a button; the rest is one quiet line, whole when it is opened (assumed)
- Q: does the button send? → A: no: it writes in the message box, as the quick answers do (assumed)
- Q: something new that Claude Code adds tomorrow? → A: if it is written for the person it is shown as it comes (assumed)

- Q: what did the cold reader of this contract find? → A: ten gaps, all settled here: the fields to read, W1463 amended, the draft never overwritten, the state after a stop, nothing announced by a page

### Session 2026-12-28
- Q: and on the phone, that came after? → A: the same words; «Tell it to go on» writes in the box; signing in is said to be done on the Mac, as it opens a program there (assumed)

## Outcomes

Reading the chat is enough to know why the agent stopped, what ended behind it and what it was told by others. When it cannot go on, the chat says why in the person's language and gives the one button that fixes it.

## Scope boundaries

- In: the lines of the transcript that W1463 leaves out and are for the person; the arguments of the steps.
- Out: that the state of the work changes when the API fails (it needs another hook, `StopFailure`: its own change); the messages between agents (the card of the subagents has them); what is told only to Claude; notices of the Mac for these events; going on by itself when the plan refills (another change).

## Constraints

- The transcript's format is internal and undocumented: each field is checked by its type, and what does not fit gives nothing.
- Nothing is asked of Claude nor of the network.
- Claude's own words are data: shown as text, never as markup.

## Prior decisions

- An event is a message of its own kind, never the agent's: it is not announced, found, kept nor answered as something the agent said.
- Only an event with nothing said or done after it is a card; once the agent goes on it is history, and one line.
- What a new Claude Code writes for the person is shown as it comes, and what it writes for Claude is not: told apart by `type: system` with text and without `isMeta`.

## Task breakdown

- What happened becomes a message, in main.
- The chat says it.
- The steps say what they were used on.

## Verification criteria

- **W1463** (amended) Main shall make of the transcript only these messages, each with an `id` and its time: `person` for a `user` line whose content is text or has text blocks or pictures (joined by a line break), and for an `attachment` line of type `queued_command` whose origin is `human` and is not meta (what was sent while the agent was busy), once when both lines carry the same text one after the other; `person` too for each answer of an `AskUserQuestion` result, with the question it answers beside it; `agent` for each text block of an `assistant` line that is not an API error, and for the plan of an `ExitPlanMode` that has one; `did` for each run of consecutive tool uses other than `AskUserQuestion` and that `ExitPlanMode`, ended by any other message, holding per tool its name, its argument on one line of at most 200 characters, whether its result was an error and, for a `Bash`, what W1709 says; `cut` for a compaction; and `event` as W1674 says. A line marked as meta, as a compaction summary or as a side chain, a `user` line whose origin is neither absent nor `human` (but W1674), a line that is not JSON, an unfinished last line and every other line shall give none.
  Proof: src/main/chat.test.ts only what was said and done becomes messages
- **W1522** (amended) When the window asks for a work's team, main shall answer one entry per listed subagent, in the list's order, each with `id`; `ask`, the first user text of its transcript cut at 2000 characters; `steps`, its last 200 tool uses as name, argument (W69's, without the work's folder, taken out before it is cut) and whether it failed; `said`, its last text; `tokens`, the sum of its messages' usage counting each message id once; `model`, the last one named; and `branch` (W1707) when it made one; a subagent with no stored path or no readable transcript shall come with an empty `ask`, `steps` and `said`, 0 `tokens`, a null `model` and no `branch`. One test holds a case per field.
  Proof: src/main/team.test.ts a subagent tells what it was asked, did, said and used
- **W1674** Main shall make an `event` message, with its `what` and Claude Code's words as `text` (at most 4,000 characters), of each line of the table «What gives an event», and of no other. Ceiling: one test holds a case per row.
  Proof: src/main/chat-events.test.ts whatever happens becomes an event
- **W1675** A field of another type than the table's shall give no event. An event with the same `what`, `text` and `command` as the message right before it shall give no other.
  Proof: src/main/chat-events.test.ts what is for Claude alone is left out
- **W1676** Where the `compactMetadata` of a compaction has numbers in `preTokens` and `postTokens`, its `cut` shall carry both, and the chat shall say them after «The conversation was summarised here».
  Proof: src/main/chat-events.test.ts a compaction says how much it freed
  Proof: src/renderer/chat/events.test.tsx each thing that happens is said in its words
- **W1677** While an event `limit`, `login`, `slept` or `failed` has no message of the agent, of its tools or of the person after it, nor one being sent, the chat shall show it as a problem: what happened, what it means, and Claude's words folded; for `limit`, when the plan refills, and once that time passes that it can go on. For `login` it shall have the button «Sign in», that opens the Terminal with the sign-in. For `slept`, `failed` and a `limit` whose time has passed, while the message box takes messages (W1619) and has neither words nor files, whatever the agent's state, «Tell it to go on», that writes «Go on from where you left off» in it and sends nothing.
  Proof: src/renderer/chat/events.test.tsx what stops the agent says why and how to go on
- **W1678** The chat shall show every other event, and those of W1677 once something follows them, as one line with an icon and its words, in red only what failed in the background, that opens to Claude's words when it does not say them itself; a `recap` as a card with its text; a `ran` with its command and, folded when it has more than eight lines, its output. An event shall carry none of the buttons of a message.
  Proof: src/renderer/chat/events.test.tsx each thing that happens is said in its words
- **W1683** When an event of W1677 or a `stopped` arrives as news, the hidden live region of W1488 shall say what happened, once; a page shall announce nothing, the problem of W1677 included. While one of those is the last thing said or done, the working line (W1489) shall not show, whatever the agent's state.
  Proof: src/renderer/chat/events.test.tsx what stops the agent is heard once
- **W1679** Events and compactions shall not count as messages for the quick answers (W1651) nor for how long a turn took (W1490). When a `stopped` is the last thing said or done, the quick answers shall be «Go on from where you left off» alone, whatever the agent's state, with W1651's other conditions.
  Proof: src/renderer/chat/events.test.tsx what is usually answered looks past what happened
- **W1680** A step whose tool has none of the known arguments, in the chat, in the card of the subagents and in their log alike, shall say the first text it was given; a search on the web says so what was searched.
  Proof: src/main/chat-events.test.ts a step always says what it was used on

### What gives an event

| Line | `what` | `text` |
|---|---|---|
| `type: assistant`, `isApiErrorMessage: true`, with a number in `quotaLimits.resetsAt` or `apiErrorParams.rate_limit_info.resetsAt` (seconds; given as `until`) | `limit` | its text blocks |
| the same, without it, `error: authentication_failed` | `login` | the same |
| the same, `apiError: computer_slept` | `slept` | the same |
| any other `isApiErrorMessage: true` | `failed` | the same |
| `user` without origin (as the next two), text that starts with `[Request interrupted by user` | `stopped` | none |
| `user` with origin `task-notification`, or `attachment` `queued_command` with that origin: `<task-notification>` with a `<summary>` | `background`, `bad` when its `<status>` is `failed` | the summary |
| `user`, `<bash-input>` | `ran`, with its `command` | none |
| `user`, `<bash-stdout>` and `<bash-stderr>`; `user` or `system`, `<local-command-stdout>` or `<local-command-stderr>`: without colour codes, and neither empty nor «(no content)» | the `ran` right before it when it has no text yet; one of its own otherwise | what was printed |
| `system` `away_summary` | `recap` | `content` |
| `system` `scheduled_task_fire` | `scheduled` | `content` |
| `system` `agents_killed` | `killed` | none |
| any other `system` with text in `content`, but `turn_duration`, `stop_hook_summary`, `compact_boundary` and `local_command` | `note` | `content` |
| `attachment` `hook_blocking_error`, `blockingError.blockingError` | `hook`, `bad` | that |
| `attachment` `hook_system_message` | `hook` | `content` |

## Approach

### Summary

A new file in main, `chat-events.ts`, reads one line and gives at most one event; `chat.ts` asks it first and places what it gives. A new component, `Event.tsx`, draws them.

### Technical context

`src/main/chat.ts` (400 lines) already reads lines, pages and follows; `ChatMessage` in `src/preload/api.ts` gains a kind. The window's `Message` in `Chat.tsx` draws by kind; `turns.ts` holds the quick answers. Tests: vitest, a real file for the transcript in main, jsdom in the window. About eight files.

### The approach

`eventOf(line)` answers null or `{ what, text, until?, bad?, command? }`. `partsOf` calls it before anything else, after the check of meta lines. In `messagesOf` an event is placed as any message, but for two cases: an output goes into the `ran` before it, whose `to` grows so no page splits them; and one equal to the previous is skipped.

The window tells «now» from «then» by looking whether anything said or done follows. The sign-in reuses `installTool('claude-login')`; the text of the button is written with `setDraft`, as `Next.tsx` does, moved to one function both use.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a strip above the message box for each problem | the conversation is where the person looks for why it stopped, and a strip loses its place in time |
| showing every line the transcript has | 68,000 lines of hooks that ran well would bury the conversation |
| translating Claude's words | they change with each version; the kind is translated and the words are kept as they are |

### Risks

| Risk | What catches it |
|---|---|
| Claude Code renames a field | the event is lost, not the conversation: every field is checked by type, and the test gives it wrong ones |
| many lines in a row of what ended in the background | one line each and equal ones once; measured in the drive with a long conversation |
| an event at the end hides the quick answers | W1679 |

### Validation and rollback

Red first. The real app with a transcript that has one of each, light and dark, 1240 and 900 wide. Rollback: one revert; nothing is saved.

### Complexity deliberately kept

None.

## Review findings

A cold reviewer ran the proofs, all green, and found ten things. All fixed.

- should-fix · sometimes · sticks: a long output in a `system` line was cut before its closing tag and lost → it is read whole and then cut.
- should-fix · sometimes · sticks: a long command could not be read whole → it wraps when it is opened.
- should-fix · rare · sticks: every failure was said to be of the server → it says where Claude Code's words are.
- nit: the quick answers and the problem came back while a message was on its way → what was sent counts.
- nit: a compaction took the problem away → it is not something said.
- nit: two limits with the same words and another time were one → the time counts.
- nit: a line of another type with an attachment gave an event; a person's text like a tag did too → the type and the origin are looked at.
- nit: «Sign in» said nothing when the Terminal did not open → it says it.
- The tool that gives a conversation to another AI says now that it holds what the person's commands printed.

A second cold reader looked at the phone's part; both proofs green, five findings, all fixed:

- should-fix · sometimes · sticks: the reminder that nobody has written took «Tell it to go on» away and drew a second card → only a question or a permission asks something.
- should-fix · rare · sticks: a text cut halfway through the home sent that half to the phone → the end is looked at too.
- nit · sometimes · self-heals: a command sent with «!» stayed as on its way, and hid the card → what it ran counts as arrived.
- nit · sometimes · sticks: Claude's words lost their line breaks in the card → they keep them.
- nit · rare · sticks: the proof did not look that the words are folded → it does.

## Checklist

- [x] what happens in a conversation is said in the chat, and the steps say what they were used on · Closes: W1463, W1522, W1674, W1675, W1676, W1677, W1678, W1679, W1680, W1683
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: chat-events.ts 100.0% (191/191), chat.ts 94.3% (164/174), tools.ts 100.0% (0/0), ops.ts 97.0% (32/33), subagent-log.ts 100.0% (24/24), team.ts 100.0% (7/7), Chat.tsx 92.4% (85/92), Event.tsx 97.8% (44/45), Happened.tsx 100.0% (120/120), Next.tsx 100.0% (31/31), turns.ts 100.0% (38/38), Problem.tsx 100.0% (2/2), Talk.tsx 98.9% (94/95); survivors justified in the allowlist
- [x] the same on the phone · Closes: PH67
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: chat-events.ts 100.0% (191/191), chat.ts 94.3% (164/174), tools.ts 100.0% (0/0), ops.ts 97.0% (32/33), subagent-log.ts 100.0% (24/24), team.ts 100.0% (7/7), Chat.tsx 92.4% (85/92), Event.tsx 97.8% (44/45), Happened.tsx 100.0% (120/120), Next.tsx 100.0% (31/31), turns.ts 100.0% (38/38), Problem.tsx 100.0% (2/2), Talk.tsx 98.9% (94/95); survivors justified in the allowlist
