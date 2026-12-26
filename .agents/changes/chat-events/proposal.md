# Chat events: whatever happens in the conversation is said in the chat

Tracker: none
Targets: workspaces
Queued: 2026-12-26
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

## Outcomes

Reading the chat is enough to know why the agent stopped, what ended behind it and what it was told by others. When it cannot go on, the chat says why in the person's language and gives the one button that fixes it.

## Scope boundaries

- In: the lines of the transcript that W1463 leaves out and are for the person; the arguments of the steps.
- Out: the messages between agents (the card of the subagents has them); what is told only to Claude; notices of the Mac for these events; going on by itself when the plan refills (another change).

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

- **W1674** Main shall make of the transcript an `event` message, with its `what`, for: an `assistant` line marked as an API error, whose `what` is `limit` when it carries the time at which the plan refills (given as `until`), `login` when its error is `authentication_failed`, `slept` when its cause is `computer_slept` and `failed` otherwise, instead of the `agent` message of W1463; a `user` text that starts with «[Request interrupted by user», `stopped`; a `<task-notification>` with a summary, in a `user` line or in a queued one, `background`, `bad` when its status is neither `completed` nor missing; `<bash-input>`, `ran` with its command, and `<bash-stdout>` or `<local-command-stdout>`, the output of the `ran` right before it when that has none and a `ran` of its own otherwise, without the codes of colour and nothing when it is empty or «(no content)»; the `system` lines `away_summary`, `recap`, `scheduled_task_fire`, `scheduled`, `agents_killed`, `killed`, and any other that has text, `note`; and the attachments `hook_blocking_error` and `hook_system_message`, `hook`. Its `text` shall be Claude Code's words, of at most 4,000 characters. Ceiling: one test holds a case per kind.
  Proof: src/main/chat-events.test.ts whatever happens becomes an event
- **W1675** A line marked as meta or as a side chain, a `system` line of type `turn_duration`, `stop_hook_summary` or `compact_boundary`, an attachment of any other type, and a field of another type than the expected one shall give no event; and an event with the same words as the message right before it shall give no other.
  Proof: src/main/chat-events.test.ts what is for Claude alone is left out
- **W1676** Where a compaction tells how many tokens there were before and after, its `cut` shall carry both, and the chat shall say them after «The conversation was summarised here».
  Proof: src/main/chat-events.test.ts a compaction says how much it freed
  Proof: src/renderer/chat/events.test.tsx each thing that happens is said in its words
- **W1677** While an event `limit`, `login`, `slept` or `failed` has no message of the agent, of its tools or of the person after it, the chat shall show it as a problem: what happened, what it means, one button and Claude's words folded. The button shall be «Sign in», that opens the Terminal with the sign-in, for `login`; for `slept` and `failed`, «Tell it to go on», that writes «Go on from where you left off» in the message box and sends nothing, only while the box takes messages; and for `limit` none, with the time at which the plan refills.
  Proof: src/renderer/chat/events.test.tsx what stops the agent says why and how to go on
- **W1678** The chat shall show every other event, and those of W1677 once something follows them, as one line with an icon and its words, that opens to Claude's words whole when they are not all in it; a `recap` as a card with its text; a `ran` with its command and its output, folded when it has more than eight lines. No event shall be announced as the agent's, nor carry the buttons of a message.
  Proof: src/renderer/chat/events.test.tsx each thing that happens is said in its words
- **W1679** When the last message, `background`, `hook`, `note`, `recap`, `scheduled` and `killed` events aside, is `stopped`, `slept` or `failed`, the quick answers (W1651) shall be «Go on from where you left off» alone; those events after an agent's message shall not take its quick answers away.
  Proof: src/renderer/chat/events.test.tsx what is usually answered looks past what happened
- **W1680** A step whose tool has none of the known arguments shall say the first text it was given; a search on the web shall say what was searched; and the plan of an `ExitPlanMode` shall be a message of the agent instead of a step.
  Proof: src/main/chat-events.test.ts a step always says what it was used on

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

## Checklist

- [ ] what happens in a conversation is said in the chat, and the steps say what they were used on · Closes: W1674, W1675, W1676, W1677, W1678, W1679, W1680
