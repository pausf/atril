# batuta-say

Targets: workspaces
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> Cuando mando info a pagos API, claro, ese pagos API tiene dos subagentes, por ejemplo. Claro, si yo estoy escribiendo al chat, la IA debería mandárselo al que pertoca, a la sesión que le toca esa información, no a los dos, porque entonces estaría gastando el doble de tokens.

And, of the drawing he took: «que de la batuta salen pues hilos», threads from the box at the bottom to each project, a pulse along them when something is sent.

## Decision log

### Session 2026-12-29
- Q: who gets what is written? → A: one session only, the one it is about; it is seen before sending and changed with a tap (his words, and the sketch)
- Q: how is it known whom it is about, without spending tokens? → A: by the words it shares with each work and subagent; with none, the one with the latest activity of those that can be written to (assumed); if wrong: the rule is one function
- Q: to all? → A: «All» sends it to one session of each project, the one it would choose (the sketch)
- Q: how does it reach a subagent? → A: Claude Code tells its hooks which subagent is running; Atril leaves the message in a file of its own and the hook hands it over after that subagent's next step. Nothing is typed in the terminal and the main agent spends nothing (assumed)
- Q: and if that subagent ends before its next step? → A: it is given to it as it is about to end, which makes it go on; if it was cut short, the work's agent gets it with the person's next message, told whom it was for (assumed)
- Q: undo? → A: nothing leaves for 4.5 s, with «Undo» (the sketch)
- Q: a work that is waiting for an answer? → A: it is not written to from here: its card takes answers, and what is written would be typed over its question; the same for its subagents (assumed)
- Q: what is «waiting for an answer»? → A: a question or a permission; a work that finished its turn or stopped with a failure can be written to (assumed)
- Q: another message while one can still be undone? → A: the first leaves at once and «Undo» is then about the second (assumed)
- Q: ⌘↩ with the focus in the box? → A: it sends, as in the conversation; elsewhere on Batuta it goes to what comes next (W1809)
- Q: files, dictation, slash commands? → A: not in this delivery; its conversation has them (assumed)

## Outcomes

From Batuta the person writes one line and it goes to the session it is about, in one project or in all of them, and they see it leave along its thread.

## Scope boundaries

In: the box, choosing whom, undo, handing a message to a subagent, the threads and their pulse. Out: answering what an agent asks (its card), files, dictation, `/` and `!`, the replies (they are in the conversation and, next, in «Lo importante»), messages between projects, starting works, the bots (`batuta-bots`), the phone.

## Constraints

- One message, one session: never two of a project.
- Choosing whom spends no tokens and takes no time.
- The hook adds nothing to a call when there is no message: one `existsSync`.
- `prefers-reduced-motion`: the threads stand still and nothing flies.

## Prior decisions

- What is written in Batuta goes to one session of each project, chosen by the words it shares, never by asking an AI (2026-12-29).
- A message to a subagent travels by the hooks, not by the terminal (2026-12-29, assumed).
- Nothing written in Batuta leaves for 4.5 s, and until then it can be undone (2026-12-29).
- A work waiting for an answer is not written to from Batuta (2026-12-29, assumed).

## Task breakdown

- Writing to a subagent: the file, the hook, MCP.
- Whom it is for.
- The box, with undo.
- The threads.

## Verification criteria

- **W1810** When the window asks to write to a subagent of a work, main shall keep the text, trimmed and without control characters, in a file of its own under `<home>/tell/<session>/<agent id>/`, and answer `ok`. If it is over 10,000 characters, main shall write nothing and say so. If that subagent is not among those running of that session, or the work is stopped, main shall write nothing and answer that it has already finished.
  Proof: src/main/tell.test.ts a message waits for its subagent
  Proof: src/main/tell.test.ts one that has finished is not written to
  Proof: src/main/tell.test.ts one too long is refused whole
- **W1811** When Claude Code calls the hook after a step of a subagent (`PostToolUse`, `PostToolUseFailure`) with messages kept for its `agent_id`, the hook shall delete them and answer them, in the order they were written, as `additionalContext`, told to be from the person; a step of any other agent shall leave them there. When that subagent is about to end (`SubagentStop`) with messages kept, the hook shall delete them and block that end with them as the reason, and it shall not count as ended; with none kept it shall let it end. When the person writes to the session (`UserPromptSubmit`) with messages kept for subagents that no longer run, the hook shall delete them and add them to that message as context, told whom each was for. One cut without a word counts as no longer running when its own log ends with the interruption, or when it started before the tmux session it is in. Ceiling: one killed with nothing written keeps its messages until its work is opened again. With none kept, the hook shall answer nothing it did not before.
  Proof: src/main/tell-hook.test.ts the message is handed over at the next step of its subagent only
  Proof: src/main/tell-hook.test.ts one about to end goes on with it
  Proof: src/main/tell-hook.test.ts what a cut subagent never read reaches the agent
  Proof: src/main/tell-hook.test.ts one cut without a word is known by its own log, or by a session older than this one
- **W1812** While text is written in Batuta's box to a project, the box shall say whom it goes to, among the works of that project that can be written to and their running subagents: a work can when it is not stopped and does not wait with a question or a permission, and a subagent when its work can. It shall be the one that shares most words with the text, counted once each, of four letters or more, without accents, case or a final «s» or «es», against the subagent's name and branch and the work's name and branch; a Jira key written whole counts as a word, whatever its length. On a draw, or with none, it shall be the work with the latest activity. A subagent shall be named «{subagent} · {work}».
  Proof: src/renderer/batuta/whom.test.ts it goes to who its words are about
  Proof: src/renderer/batuta/whom.test.ts with nothing in common it goes to the work with the latest activity
  Proof: src/renderer/batuta/whom.test.ts who waits for an answer is not written to
- **W1813** Batuta shall have, at the bottom, a box «Write to your agents» with whom it is for: a button with the project, that opens the list of projects and «All the projects»; and, for one project, one button for each session it can go to (W1812), the one of W1812 pressed. One pressed by the person shall stay chosen whatever is written after, until the message is sent, the project changes or that session can no longer be written to, also while Batuta is left and come back to; while it is not known yet whether it can, nothing is sent to another. Pressing a project's name, or writing «@» and the start of one, shall choose it, the one of that very name first. At the start it is the project with the latest activity. A project none of whose works can be written to shall be off in the list, saying why.
  Proof: src/renderer/batuta/say.test.tsx the box says whom it goes to
  Proof: src/renderer/batuta/say.test.tsx a project is chosen by its name
  Proof: src/renderer/batuta/say.test.tsx the one pressed is not lost on the way
  Proof: src/renderer/batuta/say.test.tsx a project of that very name goes before a longer one
- **W1814** When the person sends (Enter, the button, or ⌘↩ with the focus in the box, which elsewhere on Batuta keeps W1809; ⇧Enter is a new line), the box shall empty and say «To {whom}» with «Undo» for 4.5 s, whom fixed at that moment; undoing shall bring the text back before what was written since, and send nothing; after them it shall send it, to a work with `status.compose`, to a subagent by W1810. A second message sent within them shall make the first leave at once. Text that starts with `/` or `!` shall not be sent, saying that those go in its conversation. Leaving Batuta, or closing the window, before then shall send it at once.
  Proof: src/renderer/batuta/say.test.tsx nothing leaves until it can no longer be undone
  Proof: src/renderer/batuta/say.test.tsx a second message lets the first go
  Proof: src/renderer/batuta/say.test.tsx leaving sends it
  Proof: src/renderer/batuta/batuta.test.tsx the send shortcut is the box's while it has the focus
- **W1815** When the person sends to «All the projects», each project shall get it in one session, the one W1812 says, and those that cannot take it shall be left out and named.
  Proof: src/renderer/batuta/say.test.tsx to all is one of each project
- **W1816** If a message cannot be delivered, or by the time it leaves its work waits with a question or a permission or is stopped, then nothing shall be typed there and the box shall say to whom and why, with the text and «Try again», which sends only to those it did not reach. When it was for a subagent that had finished, it shall offer «Give it to {work}» too. It shall stay until it is sent or discarded, also when the person had left Batuta and comes back.
  Proof: src/renderer/batuta/say.test.tsx what does not arrive is told
  Proof: src/renderer/batuta/say.test.tsx trying again leaves out who got it
  Proof: src/renderer/batuta/say.test.tsx what failed after leaving is there on coming back
- **W1817** From the box a thread shall go to each project's column that is on screen, brighter to those chosen; when a message leaves, a dot shall run along the thread of each on screen that gets it, once. They shall be hidden from a screen reader, take no press, follow the columns as they scroll or resize, and stand still for who prefers less motion. Ceiling: jsdom has no layout; the paths are proved from given boxes and the look by the photos.
  Proof: src/renderer/batuta/threads.test.tsx a thread goes to each project
  Proof: src/renderer/batuta/threads.test.tsx a dot runs once to each that gets it
  Proof: src/renderer/batuta/threads.test.tsx with less motion nothing runs
- **W1818** Another AI shall be able to write to a subagent: `write_to_agent` shall take an optional `subagent`, its id as `team` gives it, with the same permission as writing to the work.
  Proof: src/main/mcp/tools.test.ts another ai writes to a subagent

## Approach

### Summary

A file per message that the hook deletes as it hands it over, one pure function that says whom, a box that waits 4.5 s, and an `svg` behind the columns.

### Technical context

`resources/claude-hook.mjs` (`trackSubagents`, `checkpoint`, what each event answers), `src/main/status.ts` `composeAgent`, `src/main/subagents.ts` (who runs), `src/preload/api.ts` `status`, `src/main/mcp/tools.ts` (`write_to_agent`, `LOOKS/ACTS`), `src/renderer/batuta/Batuta.tsx`, `chat/Team.tsx` `nameOf`.

### The approach

- Main: `src/main/tell.ts` `tellSubagent(id, agentId, text)`; IPC `status:tell`. One file per message, named by its time, written apart and renamed in: main only adds and the hook only deletes, so neither can lose or repeat the other's. Closing a work deletes its folder.
- `src/renderer/batuta/whom.ts`: `sessionsOf(project, states, subs)` and `whom(text, sessions, latest)`; pure.
- `src/renderer/batuta/Say.tsx`: the box; the pending send is a ref with its timer, sent at once on unmount and on `pagehide`. The failure lives in `App.tsx`, so it outlives the box. The form is one of those `App.tsx` hands ⌘↩ to. The person's text while undoing is not lost: undo puts it before what was typed since.
- `src/renderer/batuta/Threads.tsx`: measures the columns with `ResizeObserver` and the scroll, draws one path each; the pulse is a circle with `animateMotion`-like CSS `offset-path`, removed at its `animationend`.
- The foot is `footer.bt-foot`, shared with `batuta-bots`, whose group goes first.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| typing in Claude Code's own list of subagents | keys of a screen that changes with each version, blind |
| telling the main agent to pass it on | a turn of the main agent for each message, and it may word it its own way |
| a cheap model that chooses whom | tokens and seconds for what words settle, and it can still be changed |

### Risks

| Risk | What catches it |
|---|---|
| a message for a subagent that takes no more steps | `SubagentStop` hands it over |
| the wrong session is chosen | it is seen before sending, and 4.5 s of undo |
| blocking the end for ever | the message is taken out before blocking |
| a real Claude ignoring `additionalContext` | not proved here: said in the request |

### Validation and rollback

The hook is run as a process, as Claude Code does. The app with doubles. One revert; `tell/` is left and nothing reads it.

### Complexity deliberately kept

One file per message instead of a list: with a list, main and the hook could each undo what the other wrote.

## Checklist

- [x] a message reaches one subagent, by the window's call and MCP · Closes: W1810, W1811, W1818
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: answers.ts 100.0% (21/21), tools.ts 100.0% (13/13), tell.ts 100.0% (54/54), workspaces.ts 100.0% (14/14), App.tsx 88.9% (8/9), Batuta.tsx 90.9% (20/22), Say.tsx 99.6% (465/467), Threads.tsx 98.1% (101/103), whom.ts 100.0% (124/124); survivors justified in the allowlist
- [x] the box, whom it goes to and undoing · waits on box 1 · Closes: W1812, W1813, W1814, W1815, W1816
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: answers.ts 100.0% (21/21), tools.ts 100.0% (13/13), tell.ts 100.0% (54/54), workspaces.ts 100.0% (14/14), App.tsx 88.9% (8/9), Batuta.tsx 90.9% (20/22), Say.tsx 99.6% (465/467), Threads.tsx 98.1% (101/103), whom.ts 100.0% (124/124); survivors justified in the allowlist
- [x] the threads · waits on box 2 · Closes: W1817
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: answers.ts 100.0% (21/21), tools.ts 100.0% (13/13), tell.ts 100.0% (54/54), workspaces.ts 100.0% (14/14), App.tsx 88.9% (8/9), Batuta.tsx 90.9% (20/22), Say.tsx 99.6% (465/467), Threads.tsx 98.1% (101/103), whom.ts 100.0% (124/124); survivors justified in the allowlist
