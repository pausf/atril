# compact-icon, on the phone

Targets: mobile

## Outcomes

- A conversation can be compacted from the phone, with the same icon as on the Mac.

## Scope boundaries

- In: a work's conversation. Out: a bot's; changing the model or the effort.

## Constraints

- Nothing wider than 390 px; the icon takes a press of 44 px.

## Prior decisions

- The model and the effort are only read there: changing them stays on the Mac.

## Task breakdown

- `context` and `compact` for the phone, and the line under its box.

## Verification criteria

- **PH5** (amended) When a paired phone asks for one of `now`, `page`, `answer`, `write`, `pause`, `resume`, `projects`, `start`, `mrs`, `mr`, `reply`, `suggest`, `approve`, `changes`, `file`, `repos`, `open`, `find`, `read`, `bot-answer`, `bot-allow`, `team`, `bot`, `bot-say`, `context` or `compact`, the system shall run the window's handler for it and answer encrypted under that phone's key: of `projects` only each one's id and whether it can be used, of `start` only the work's id, or the refusal's words and whether a folder of its own gets past it, of `page` the messages with the names of their files and tools and not where they are, of `open` the project's id or the refusal's words with the home as `~`, of `find` where each file is only from the person's home, of the rest what the handler gives or what its own criterion keeps of it; anything else, or arguments of another kind, shall be answered with an error and run nothing. A handler that throws shall be answered with its words.
  Proof: src/main/phone/ops.test.ts the conversation goes through the same handlers
- **PH8** (amended) When a phone asks for `now`, the system shall answer the works (id, project, title or branch, state, whether the agent is there, its latest line and when, the step of Libretto it is at, its closed and total parts, whether the person accepted it, whether it is merged, the model, the effort and `permanent` it was given, but in a review, and, while it works, the subagents of PH53: kind, what it was asked and whether it ended), what each one waits for, whatever its state, the bots (id, name, face, what each waits for, and, of its latest message, its state, when it was sent and 300 characters at most of what was asked, or once it ended of the answer or of why there is none), and the person's language, and none of the works' folders, sessions or comments ids. Without bots, or if they cannot be read, the works shall come all the same.
  Proof: src/main/phone/ops.test.ts what the phone sees of each work
- **PH60** While the conversation of a work whose agent is there is on screen, the page shall show under the box to write the words of the Mac's chip for its model and effort (W1528), or none in a review, that has no chip, and at its right end W1475's icon with W1708's line, asking for how full it is with each look at the works. The line shall go with the box, away while a question of one choice takes its place. A refusal, or the Mac not answering, shall be said over the box.
  Proof: src/renderer/phone/phone.test.tsx a conversation is compacted from the phone
