# A question apart: Claude answers it and the conversation does not grow

Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask

"Enséñame cómo quedaría en el chat todo, todas las posibilidades" · "Ok, añádelo para desarrollar" · "Haz esto: el resto de tipos de mensaje del chat" · "Para terminar todo esto, tendrás que hacer la versión 0.4" (Pau, 2026-12-30 and 31), over the sketch's «Pregunta aparte: no entra en esta conversación».

## The reading

He wants to ask something small («what is a strict cookie?») while the agent works, without interrupting it and without the question staying in its conversation.

## Decision log

### Session 2026-12-31
- Q: how is it asked? → A: in the same box, starting with `/aparte` (`/aside` in English), which is in the list of «/»; `/btw`, Claude Code's own, does the same here, because its answer is drawn over the terminal and nobody would see it (assumed)
- Q: does Claude get the whole conversation? → A: no: what was last said, 12 000 characters at most. The whole of it, without tools, would be paid whole each time (assumed; if wrong, it answers of old things that it does not know them)
- Q: which model? → A: Sonnet, once, without tools, as every question that Atril asks (assumed)
- Q: is it kept? → A: no: closed, it is gone. One press takes it to the message box (assumed)
- Q (cold reading): with a question or a permission of the agent on its card? → A: apart too: it is when one wants to ask, and it answers nothing of the agent's (assumed)
- Q (cold reading): what of one closed before its answer? → A: it is not shown when it comes, and another can be asked at once (assumed)
- Q (cold reading): a skill of the same name? → A: Atril's wins, and the list has only that one (assumed)

## Outcomes

- With the agent at work, one asks something in the box and reads the answer in a card over it; the agent is not told and goes on.
- The answer goes with a press, or into the message box with another.

## Scope boundaries

In: the box of a work and of a conversation without a task, on the Mac, and the same by MCP. Out: the phone; files in the question; asking on over an answer; keeping them; reading the project's files to answer.

## Constraints

- Claude is only started by the person's press, or by a call of the tool.
- What goes to it (the conversation has text of others) can do nothing: no tools, no MCP servers.
- Texts through `t()`, with their Spanish entry; colours only as tokens.

## Prior decisions

- It goes by `oneShot` (W1691), and not by Claude Code's `--resume --fork-session`: without the agent's tools nothing is read from the plan's cache, and all the conversation is paid again.
- The commands of Atril's own are known by the box and never typed in the agent's terminal.
- The answer says that Claude knew only the last of the conversation.

## Task breakdown

- Main asks and answers
- The box sends it apart and the card shows it

## Verification criteria

- **W1943** When a question apart is asked of a work, main shall run `claude -p` once, as W1691 has it, with Sonnet and 60 s at most, and by its standard input the question and before it the last texts of the person and of the agent in that conversation, in their order, of the last page of the chat (W1463), the oldest left out first so that they are 12 000 characters at most, and of one longer than that its last 12 000; where the conversation cannot be read or has none, the question alone; and it shall answer Claude's text, or a sentence that says what failed. A blank question or one longer than 2 000 characters is refused, without running anything.
  Proof: src/main/aside.test.ts a question apart goes with the last of the conversation
  Proof: src/main/aside.test.ts what cannot be asked is refused and what fails is said
- **W1944** While the box can be written in, also when it answers a question, a permission waits (W1568) or a message is on its way, when what is sent starts with `/aparte`, `/aside` or `/btw`, in any case, followed by a space or a line break and something more, the box shall ask it apart instead of sending it to the agent, and be left blank; with files, with nothing after it, with more than 2 000 characters, or while the card of W1945 waits for an answer, nothing shall be sent nor asked, the words shall stay, and the box shall say why. Under the terminal it shall do the same. The list of «/» (W1611) shall have the first one or the second, by the language, with what it does, before the others that match, and none of the work's with one of the three names.
  Proof: src/renderer/chat/aside.test.tsx a question apart is not sent to the agent
  Proof: src/renderer/chat/aside.test.tsx a question apart does not wait for a message on its way
  Proof: src/renderer/mention.test.tsx the list has the question apart
- **W1945** Over the box of that work, and over the agent's own card (W1567), there shall be a card, with a dashed edge, with the question, that it is not in the conversation and that Claude knows only the last of it, and that Claude is answering, and then the answer, as W1472 draws it, said to who listens; it shall be there on coming back to the work. «Close» shall take it away, also before the answer, which then is not shown, and give the focus to the box; «Take it to the message», only with an answer, while the box takes messages (W1619) and has neither words nor files, shall write in the box the question and the answer, sending nothing, and close it. Where it failed it shall say what failed, with «Try again», that asks the same and gives the focus to the box. Another question apart shall take the place of the one that is answered or failed.
  Proof: src/renderer/chat/aside.test.tsx the answer is read in a card and goes with a press
  Proof: src/renderer/chat/aside.test.tsx what failed can be asked again
- **W1946** The MCP shall have `ask_aside`, among those that act, that says that it spends quota, with a work and a question, that answers as W1943.
  Proof: src/main/mcp/tools.test.ts a question apart can be asked from outside

## Approach

### Summary

One more way out of the box, one card, and one more question that Atril asks Claude once.

### Technical context

`src/main/oneshot.ts`, `refine.ts` (`claudeFailure`, and the pattern), `chat.ts` (`chatPage`), `renderer/components/Composer.tsx` (`send`), `components/Mentions.tsx` (the list of «/»). New: `src/main/aside.ts`, `renderer/chat/Aside.tsx`. Tests: vitest.

### The approach

- `aside.ts`: `askAside(id, question)`: `chatPage(id)` gives the last page; its texts, from the end, until 12 000; then `oneShot`.
- `asideOf(text)` in `Aside.tsx` tells whether it is one; the module keeps them by work, with `useSyncExternalStore`, as `given.ts` its drafts.
- `Composer.send` asks it first. The card is drawn by `Workspace`, before the agent's: it is there with the terminal too.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Typing `/btw` in the agent's terminal | its answer is drawn over the terminal and is in no file; read from the screen it would be cut |
| `--resume --fork-session` without tools | it pays the whole conversation each time |
| A second box for it | one more thing on the screen, for something rare |

### Risks

- It answers wrong for not knowing something old: the card says what it knew.
- What others wrote in the conversation gives orders: there is no tool to obey them with, and the answer is only drawn.

### Validation and rollback

Tests first, red. In the real app with a fake `claude`, at 1440, 1000 and 760 px, in both themes. Not seen: a real answer (it spends quota). One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] main asks it and the MCP can too · Closes: W1943, W1946
  Evidence: window, main and rule tests, mutation, and a walk in the real app at three widths · Mutation: tools.ts 100.0% (0/0), Aside.tsx 100.0% (97/97), answers.ts 100.0% (3/3), aside.ts 98.8% (79/80), aside.ts 100.0% (18/18), Composer.tsx 100.0% (16/16), Mentions.tsx 96.8% (61/63), Workspace.tsx 100.0% (6/6); survivors justified in the allowlist
- [x] the box sends it apart and its card shows it · waits on box 1 · Closes: W1944, W1945
  Evidence: window, main and rule tests, mutation, and a walk in the real app at three widths · Mutation: tools.ts 100.0% (0/0), Aside.tsx 100.0% (97/97), answers.ts 100.0% (3/3), aside.ts 98.8% (79/80), aside.ts 100.0% (18/18), Composer.tsx 100.0% (16/16), Mentions.tsx 96.8% (61/63), Workspace.tsx 100.0% (6/6); survivors justified in the allowlist
