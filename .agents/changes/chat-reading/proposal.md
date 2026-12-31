# Reading a long conversation: aloud, only what matters, and a rail

Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask

"El resto de tipos de mensaje del chat" (Pau, 2026-12-31), over the sixteen groups approved on 30 December. This is the group «Para leer mejor»; the others follow, each with its contract.

## The reading

A conversation of an hour is long: one looks for what one said, reads past thirty steps that went well, and has to be in front of it to read it.

## Decision log

### Session 2026-12-31
- Q: which voice reads? → A: the Mac's own, never one that sends the words out (assumed)
- Q: is what is hidden kept hidden? → A: yes, it is a choice of the person's look, for all the works, in the chat and in Settings (assumed)
- Q: what goes on showing? → A: what failed, what is running, questions, tests, files and pictures (assumed)
- Q: the question aside, of the same group? → A: apart: it asks Claude, and spends (assumed)

## Outcomes

- One presses a message and hears it.
- One leaves only what matters, and the steps that went well go.
- One goes back to anything one said, from the edge of the chat.

## Scope boundaries

In: the chat of a work and of a project, in both designs. Out: the phone, the question aside, reading by itself what arrives, choosing the voice.

## Constraints

- No word leaves the Mac to be read.
- It reads one thing at a time, and never goes on out of sight of what stops it.
- The rail does not take the scroll nor the width from the messages, and the keyboard reaches it.

## Prior decisions

- «Only what matters» is a choice of the person's look (W1895), and the styles hide it: the messages are the same, so nothing jumps when it changes.
- The rail has only what the person said: what the agent says is found with the search (W1646).

## Task breakdown

- a message read aloud
- only what matters
- the rail of what the person said

## Verification criteria

- **W1920** Each message of the agent that is whole shall have, with its other buttons (W1616), «Read aloud», while the Mac has a voice of its own for the language of the window. When it is pressed, Atril shall read the message with that voice, without its blocks of code, its marks nor the addresses of its links; the button shall be «Stop reading» until it ends, is pressed, another message is read, or the conversation stops being in view: another work, another section, the terminal or another tab in its place.
  Proof: src/renderer/chat/aloud.test.tsx a message is read with the voice of the Mac
  Proof: src/renderer/chat/aloud.test.tsx the reading stops
  Proof: src/renderer/chat/aloud.test.tsx what is read has no code nor marks
- **W1921** The person's look (W1895) shall have «Steps in the chat»: «All» or «Only what matters». With the second, the chat shall not show a stretch of tools (W1467, W1489) that has ended without a failure, nor a console (W1710) whose commands have all gone well, the ones it keeps folded included; the last stretch has not ended while the agent works or waits for the person; a turn of only what is hidden has no heading either; the pictures they left stay; a console with one that failed or is running shall stay whole, as shall everything else, the card of the tests included. «Commands: Out of sight» (W1895) shall go on hiding every console. The same choice shall be in Settings, with the commands' one, and at the end of the conversation, as two buttons, once it has a stretch of tools.
  Proof: src/renderer/chat/matters.test.tsx only what matters is a choice of the look
  Proof: src/renderer/look.test.ts only what matters hides the steps that went well
  Proof: src/renderer/chat/matters.test.tsx a stretch that has not ended stays
- **W1922** With four messages of the person or more in what is loaded, neither answers to a question nor still on their way, the chat shall show at its left edge, while the chat itself is 760 px wide or more, a rail named «What you said», with one mark for each of the newest 40, in their order; the one nearest above the middle of what is in sight shall be marked. A mark shall have as name the first 80 characters of its words in one line, or the names of its files when it has none, or «Your picture», and shall show them, with how long ago it was, while the pointer or the keyboard's focus is on it; pressed, it shall bring that message to the top of what is in sight, or as near as it can.
  Proof: src/renderer/chat/marks.test.tsx the rail has what the person said
  Proof: src/renderer/chat/marks.test.tsx a mark brings its message

## Approach

### Summary

Three small pieces in the chat's folder and one more choice in the person's look.

### Technical context

`src/renderer/chat/{Chat,Again}.tsx`, new `aloud.ts` and `Marks.tsx`, `src/preload/own.ts`, the settings of the look, styles, Spanish. The browser's `speechSynthesis`; tests with a double of it.

### The approach

`aloud.ts` holds the one that is read, outside React, and tells whoever listens; it only takes voices with `localService`. The rail is a `nav` with a button for each message, over the left edge; which is marked is worked out on scroll from where each message is, once a frame at most. The look's choice is an attribute of the root, as the others, and the styles hide `.ch-did` and the console's lines by it.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a voice from a service | the words would leave the Mac |
| taking the steps out of the list | everything under them moves, and the place read is lost |
| a small picture of the whole conversation | it is heavy to draw and says nothing one can read |

### Risks

| Risk | What catches it |
|---|---|
| a Mac with no voice in the language | the button is not there; tested |
| the rail over the words in a narrow window | it goes by the width of the chat, not of the window; seen in the app at three sizes |

### Validation and rollback

Red first; driven in the app at 1440, 1000 and 760 px, light and dark. One revert; a look that says «only what matters» is read by the version before as nothing chosen.

### Complexity deliberately kept

None.

## Checklist

- [x] a message read aloud · Closes: W1920
  Evidence: driven in the real app at 1440, 1000 and 760 px, light and dark; every new test red before its code · Mutation: Markdown.tsx 100.0% (29/29), aloud.ts 98.5% (67/68), Again.tsx 95.0% (19/20), Chat.tsx 98.3% (118/120), Console.tsx 100.0% (4/4), Marks.tsx 100.0% (91/91), Personal.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] only what matters · Closes: W1921
  Evidence: driven in the real app at 1440, 1000 and 760 px, light and dark; every new test red before its code · Mutation: Markdown.tsx 100.0% (29/29), aloud.ts 98.5% (67/68), Again.tsx 95.0% (19/20), Chat.tsx 98.3% (118/120), Console.tsx 100.0% (4/4), Marks.tsx 100.0% (91/91), Personal.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] the rail of what the person said · Closes: W1922
  Evidence: driven in the real app at 1440, 1000 and 760 px, light and dark; every new test red before its code · Mutation: Markdown.tsx 100.0% (29/29), aloud.ts 98.5% (67/68), Again.tsx 95.0% (19/20), Chat.tsx 98.3% (118/120), Console.tsx 100.0% (4/4), Marks.tsx 100.0% (91/91), Personal.tsx 100.0% (5/5); survivors justified in the allowlist
