# chat-alive

Tracker: none
Targets: workspaces
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> Más animado cuando me está hablando la IA, ¿sabes? O cuando está dando la información, que haya como efectos, ¿sabes? En
> el chat. Que no solamente aparezca el texto ahí escrito y tal cual, ¿sabes? Sino que haya como un poco más de gracia.
> Hazlo también el boceto para que lo pueda ver, pero bueno, desarrollarlo.

## Decision log

### Session 2026-12-24
- Q: which of the effects drawn in the sketch? → A: the ring of light, the text word by word, the steps coming in one by one, and the check at the end; the lines of a change and the tests turning green need data the conversation does not carry, and come with `see-code` and `qa-list` (assumed; if wrong, those two grow sooner)
- Q: how long may an effect hold the text back? → A: 2 seconds for a whole message, however long (assumed)
- Q: a switch in Settings? → A: no, the Mac's «reduce motion» is that switch (assumed)

## Outcomes

- What the agent says while the person watches arrives with life; what was already said is still.
- Nobody waits for an effect: it is short, it can be skipped, and with «reduce motion» there is none.

## Scope boundaries

In: the messages of the chat (W1467) that arrive as news while it is on screen, and the «working» line under them.
Out: sound; the lines of a change; tests turning green; the terminal; the typing pace of the model (the transcript brings whole messages).

## Constraints

- Effects only in `styles.css`, on opacity, filter and transform; no library, no timers per word.
- Colours only as tokens. The text keeps its place in the layout from the first frame: nothing moves under the reader.

## Prior decisions

- The transcript brings whole messages, so word by word is how they are drawn, never how they are written.
- Only news moves: a page (W1463, W1465) is drawn still, whatever its age.
- «Reduce motion» is the setting; Atril adds none.

## Task breakdown

- the text that arrives word by word, its skip and its still cases
- the ring, the steps coming in and the check at the end

## Verification criteria

- **W1486** When an agent's message (W1472) arrives as news and the chat is at its end, the chat shall draw its text word by word, each word starting `min(40 ms, 1600 ms / words)` after the one before and taking 400 ms, so that all of it is there within 2 s, and then draw it as plain text with no element per word left. A message of more than 600 words shall arrive the same way by top-level blocks. A message in a page, one said before, one that arrives while the person reads further up, a code block and a table shall be drawn whole at once. Ceiling: one test holds a case per clause; jsdom has no layout, so that the height does not move is measured in the real app.
  Proof: src/renderer/alive.test.ts what the agent says arrives word by word
- **W1487** While a message is arriving, the chat shall show «Skip animation» on the working line; pressing it, sending a message, or another conversation in its place shall leave every message whole at once, the focus going to the messages if the button had it. While the Mac asks to reduce motion, no message shall arrive word by word and no element of the chat shall have an animation. Ceiling: one test holds a case per clause; the style rule is read from `styles.css`.
  Proof: src/renderer/alive.test.ts an effect never holds anyone back
- **W1488** When agent messages arrive as news, a hidden polite live region shall hold the text of all of them, as written, once, wherever the person is reading; a page shall announce nothing.
  Proof: src/renderer/alive.test.ts a screen reader gets each message once and whole
- **W1489** While the agent works, the working line shall show a ring of light, with class `talks` while a message is arriving. While the last message is a `did` that came or grew as news and the agent works, it shall be open, each new step coming in on its own; when another message follows it or the agent stops working, it shall fold into its line, at once if the end is on screen and otherwise when it is again. A long one shall keep its newest step in sight. What the person opened or closed shall stay so. Ceiling: one test holds a case per clause.
  Proof: src/renderer/alive.test.ts the steps come in one by one and fold
- **W1490** When the hooks tell that the agent went from working to done while its chat is on screen, the chat shall show a line with a check that draws itself and «It has finished», until the state changes or another work is chosen; a state not told yet shall count as none.
  Proof: src/renderer/alive.test.ts the end of a turn is seen
  Proof: src/renderer/chat.test.ts the app tells the conversation how its agent is
- **W1467** (amended) While a work is selected and the chat is chosen, the centre shall show its conversation in a region named «Conversation» with the person's messages on the right, the agent's text (W1472) and each `did` as one line, closed except as W1489 says, that counts its steps by kind («2 files read · 1 edit · 1 command») and says how many failed, and opens to the list; a stopped work shall show its conversation too, under «Reopen»; each message shall name who says it to a screen reader, and a new answer shall be announced once, a page never.
  Proof: src/renderer/chat.test.ts the centre shows the conversation

## Approach

### Summary

`Chat` already tells pages from news. News marks the ids of agent messages as arriving; `Markdown` gets `live` and wraps the words of its text in spans with their number; CSS does the rest. One timer per message ends it.

### Technical context

`src/renderer/chat/Chat.tsx`, `src/renderer/chat/Markdown.tsx`, `src/renderer/styles.css`, `src/preload/i18n-es.ts`; new `src/renderer/alive.test.ts`. The transcript reader and the IPC do not change.

### The approach

- `Chat` keeps `arriving: ReadonlySet<string>`. On news with `atEnd` and motion allowed (`matchMedia('(prefers-reduced-motion: reduce)')`), the agent messages not seen before join it, and one `setTimeout` of the message's own length (words × gap + 400) takes them out. Skip, a sent message and unmounting clear it.
- `Markdown({ text, live })`: the parser stays as it is; when `live`, `byWord` walks the elements it gave and puts each word in a `<span class="w" style="--i:n">`. The gap goes on the root as `--gap`. Code and tables pass whole.
- `.w` stays inline, with opacity and blur only, so nothing around it moves.
- The live region is a `sr-only` paragraph with `aria-live="polite"` holding the last arrived agent text, stripped of nothing: it is what the agent wrote.
- `did` open state: `open` is `last && working && news` until the person's click on the summary, kept in the message's own state.
- The end line: `Chat` receives the state; a ref holds the one before.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a timer that adds words to the state | one render of the whole message per word; long answers stutter |
| a mask sweeping over the block | cheap, but it reads as a curtain, not as somebody speaking |
| an animation library | a dependency for five keyframes |

### Risks

| Risk | What catches it |
|---|---|
| thousands of spans in a long answer | over 600 words the message arrives by block, not by word; the real-app drive measures a 3000-word one |
| the scroll jumping while it arrives | the height is whole from the first frame; the drive measures it |
| news that repeats a message | only ids not seen before arrive |

### Validation and rollback

The five tests, `pnpm check`, mutation on `Chat.tsx` and `Markdown.tsx`, and a drive in the real app that measures height, end of scroll and frames. Rollback is one revert.

### Complexity deliberately kept

None.

## Checklist

- [x] what the agent says arrives word by word, can be skipped and is read whole · Closes: W1486, W1487, W1488
  Evidence: `pnpm check` all green; alive.test.ts 6 passed · Mutation: Chat.tsx 90.8% (157/173, floor 80), Markdown.tsx 92.5% (49/53, floor 80), each survivor in `.agents/mutation-allowlist.md`; Workspace.tsx 100% (11/11, floor 80), no survivor
- [x] the ring, the steps coming in and the end of a turn · waits on box 1 · Closes: W1489, W1490
  Evidence: the same run · Mutation: the same files

## Review findings

One cold reviewer, 2026-12-24: every proof passed; 6 should-fix and 3 nits, all fixed: a repeated React key that left a
blank line behind; long messages paced by a count of blocks that was not the one drawn; a stretch of tools left open after
reading further up; the focus lost with «Skip animation»; proofs that passed with the animation or the app's wiring gone;
struck text unstruck, and lines breaking elsewhere, while arriving; the newest step out of sight; an answer with the same
words not announced.
