# Files and pictures into the conversation

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> añade mucha feature en el chat es importante que sea amigable nueva feature de interaccion con el exterior etc.... haz todo lo posible casos

> me gusta mucho desarolla todo esto

## Reading

The first part of «bringing things in» of the approved chat sketch: a file or a picture dropped on the conversation, pasted, or picked with a button goes with the message. Today a screenshot has to be saved somewhere and its path written by hand, and what is half written is lost by going to look at another work.

## Decision log

### Session 2026-12-26
- Q: the picture's bytes into Claude Code, or its path? → A: its path, in the message: Atril only talks to the agent by pasting text in its pane, and Claude Code reads a picture from its path (assumed)
- Q: a picture is copied, or its own path given? → A: copied into Atril's folder: a pasted one has no path, one dragged from a Mac's screenshot preview has one that goes away, and one outside the work's folder would make the agent ask for permission each time. Any other file goes by its own path (assumed)
- Q: how does the agent read Atril's copy without asking? → A: `permissions.additionalDirectories` in the settings file Atril already passes. Every work's agent can read the pictures given to another; they are all the same person's (assumed). An agent already open asks once (assumed)
- Q: where do the pictures end? → A: with the work: they go when it is removed or forgotten (assumed)
- Q: is what is half written kept when Atril closes? → A: no, only between works; as today for the requests about the code (assumed)
- Q: does the sent message show its files? → A: yes: driven in the app, the bubble was six lines of folders. W1610 shows the picture or the name; until then it was out of scope (assumed)

## Outcomes

- Dropping three files and a screenshot on the conversation, or pasting a screenshot, puts them over the message box, each with its name or its picture and a way to take it out. The message sent names where they are, and the agent opens them.
- What is half written in a work is there on coming back from another.

## Scope boundaries

In: the message box of a work's conversation; files, folders, and PNG, JPEG, GIF and WebP pictures.

Out: `@` to name a file, a task or another work; links that become cards; files in the answer to a question (its road is one line of 2,000 characters); the bots' conversations; keeping drafts across restarts.

## Constraints

- What is sent goes through `status.compose`, unchanged.
- The window never writes files: main saves the pictures, and trusts neither the name, the size nor the type it is told.
- `src/main/index.ts` is at its limit of lines.

## Prior decisions

- The copy and its folder, as in the log.
- The list of files is written under the words, one path a line, each after «- »: a path may have spaces. The conversation reads it back by its shape, so «./» goes before a path inside the work.

## Task breakdown

1. The box takes files and sends where they are; main keeps the pictures for the agent, and deletes them with their work.
2. The box keeps what is half written for each work.

## Verification criteria

- **W204** (amended) Under the terminal, the composer «Escribe al agente» shall send its trimmed text, with the files of W1608, to the pane as a bracketed paste followed by Enter with «Enviar», or ⌘↩ while the composer has focus (elsewhere N2 and W79 keep ⌘↩), clear itself on success, keep the text and show the error (Problem) on failure, and send nothing when it has neither text nor files or when the workspace is stopped.
  Proof: src/renderer/given.test.tsx the message says where its files are
- **W1485** (amended) The message box shall hold, inside one border, the text field, the context line with «Compactar» (W1475) and a round button named «Enviar», disabled while there is neither text but spaces nor files, while it is being sent, while a picture is being saved and while the work is stopped (W204). One test holds every clause.
  Proof: src/renderer/look.test.ts the message box holds its tools and a round send button
- **W1605** When files are dropped anywhere on the work's column while the message box is on screen, in the chat or in the terminal, pasted in the box, or picked with its button «Añadir archivos», each shall show over the words: a picture (PNG, JPEG, GIF or WebP) as a small picture, any other file or folder by its name, all with the name on hover and a button «Quitar {name}», whose press leaves the focus in the words. While files are held over the column the box shall say «Suelta para dárselo a Claude»; what is not a file, and pasted text, also when it brings a picture of itself, shall do what they do today. Nothing shall be taken while the work is stopped or the box answers a question or takes nothing (W1567, W1568). Past 20 for one message the first ones shall be taken and the box shall say that no more fit; one that is no picture and has no path on the disk, or whose path has a line break, shall not be taken and the box shall name it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx files come into the message
- **W1606** When the window gives main a picture for a work, main shall write it in Atril's folder, under that work, with a name of its own ending in the kind its first bytes say, only for the person to read, and answer its path; if the work does not exist, the first bytes are of none of the four kinds, it is over 25 MB, or the disk does not let it, main shall write nothing and answer why. Removing or forgetting the work shall delete its pictures. Ceiling: one test holds a case per clause.
  Proof: src/main/given.test.ts a picture given is kept for the agent
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git
- **W1607** The settings file Atril passes to the agents of its works shall name the folder of those pictures as an additional one, and it shall exist by then. The QA agent, which gets no settings file, is out.
  Proof: src/main/agent.test.ts claude loads the hooks file that reports agent state
- **W1608** When a message with files is sent, what reaches the agent shall be the words, an empty line, and a line «- {path}» for each file in the order they were added; with no words, which shall be enough to send, «Mira esto:» in their place. Inside the work's folder the path shall be from it, with «./» before. An answer to a question shall go without them, and they shall stay for the next message. While a picture is being saved the message shall not be sent, and one that could not be shall be taken out saying why. Accepted, the files sent shall go and one added meanwhile shall stay; refused, all shall stay with the words. What the box said of files not taken shall go with the message. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx the message says where its files are
- **W1609** When the person goes to another work and comes back, the words and the files not sent shall be in the box as they left them, each work its own. A message on its way when they left shall still be on its way on coming back, with «Enviar» disabled; accepted, it shall not be offered again, and refused, it shall be there with the reason, which waits while a question is on the card. Why an answer failed is about its question: it shall go when they leave, and the words stay. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx what is half written waits for its work
  Proof: src/renderer/given.test.tsx why it did not go is kept for a message, and not for an answer
- **W1610** Where a message of the person ends as W1608 writes one, an empty line and then only lines «- {path}» whose path starts with «./» or with «/» and a folder, the conversation shall show, in place of those lines, each file: a picture kept by W1606, or a picture or film inside the work's folder, as W1506 shows it; any other, or one that is no longer there, by its name, with its whole path on hover. Any other list shall be shown as written. Main shall read for the window, besides what W1506 allows, only the pictures kept for that same work. Ceiling: one test holds a case per clause.
  Proof: src/renderer/given.test.tsx a message shows its files and not their paths
  Proof: src/main/media.test.ts a picture given is read only for its work

## Approach

### Summary

A module of main saves the picture; the box holds a list beside its words, in a map by work outside React; the message is the words and the paths.

### Technical context

`src/renderer/components/Composer.tsx` (the box, `useState` for the words, made anew for each work), `Workspace.tsx` (the column), `src/renderer/code/asks.ts` (the same kind of map, with `useSyncExternalStore`), `src/main/media.ts` (tells the kind from the first bytes), `src/main/agent.ts` `hooksSettings`, `dropFiles` in main (what goes with a work), `webUtils.getPathForFile` in the preload (gives '' for a file that is not on disk).

### The approach

1. `src/main/given.ts`: `saveGiven(id, bytes)` writes `<home>/given/<id>/<time>-<random>.<kind>` with mode 0600; `dropGiven(id)` from `dropFiles`. The channel is registered beside another one, without a new line in `index.ts` if it can be.
2. `hooksSettings()` gains `permissions.additionalDirectories`; `writeHooksFile` makes the folder.
3. `src/renderer/given.ts`: by work `{ text, files: Given[], busy, problem }`, `Given = { id, name, path?, src? }`; `take(work, files)` tells a picture from a file by its type, sends its bytes to main, and puts the path in when it is back; `messageOf(text, files, folder)`, pure.
4. `src/renderer/components/Given.tsx`: the row of files and the button. The column in `Workspace.tsx` listens to `dragenter`, `dragover`, `dragleave` and `drop`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The picture through the Mac's clipboard and ⌃V in the pane | It takes the person's clipboard, and nothing tells whether Claude Code took it |
| Claude Code's own `@path` | Typing «@» opens its picker, and Enter could choose there instead of sending |
| A copy inside the work's folder | It would show among the changes and could end in a commit |
| `--add-dir` for each work | More to thread through every way of starting an agent, to separate pictures of the same person |

### Risks

| Risk | What catches it |
|---|---|
| Dropping a file makes the window open it | `will-navigate` is already refused; the drive drops one outside the column |
| `dragleave` fires on every child and the notice blinks | A test goes into a child and out; the drive looks |
| A path with a line break breaks the list | It is refused as any other that cannot be taken; a test |

### Validation and rollback

`pnpm check`, mutation on the touched files, a drive in the real app with a real picture in both themes. One revert; the pictures already saved stay in Atril's folder until their work goes.

### Complexity deliberately kept

Main looks at the first bytes though the window has already filtered: what is written on disk is main's to vouch for.

## Spec review

One cold spec-reviewer, seven findings, all settled above: files in an answer (W1608), a message with no words (W204), the terminal's view, files with no path and more than 20 (W1605), the message on its way (W1609), the QA agent (W1607), and a first box that nobody would have called.

## Review findings of the work

One cold work-reviewer, six findings, all fixed: a test left the environment without its folder (blocks); the reason a message did not go was lost on changing work, and the one of an answer came back offered as a message; a picture sent before it was drawn stayed in the box; the proof of W1485 lacked the new clauses; the note of files not taken outlived its message.

## Checklist

- [x] files and pictures come into the box and the agent is told where they are · Closes: W204, W1485, W1605, W1606, W1607, W1608
  Evidence: whole unit project 1095 passed before the last cases, and 94 of the files these touch with them; the mutation run again with none left; driven in the real app at two widths and both themes, with files really dragged in · Mutation: agent.ts 100.0% (4/4), chat.ts 100.0% (1/1), given.ts 100.0% (45/45), media.ts 100.0% (4/4), paths.ts 100.0% (2/2), workspaces.ts 100.0% (10/10), index.ts 100.0% (3/3), byWork.ts 87.5% (7/8), Shots.tsx 97.3% (36/37), asks.ts 100.0% (0/0), Composer.tsx 100.0% (144/144), Workspace.tsx 100.0% (34/34), given.ts 99.1% (115/116), Given.tsx 100.0% (18/18); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the conversation shows the files of a message, not their paths · waits on box 1 · Closes: W1610
  Evidence: whole unit project 1095 passed before the last cases, and 94 of the files these touch with them; the mutation run again with none left; driven in the real app at two widths and both themes, with files really dragged in · Mutation: agent.ts 100.0% (4/4), chat.ts 100.0% (1/1), given.ts 100.0% (45/45), media.ts 100.0% (4/4), paths.ts 100.0% (2/2), workspaces.ts 100.0% (10/10), index.ts 100.0% (3/3), byWork.ts 87.5% (7/8), Shots.tsx 97.3% (36/37), asks.ts 100.0% (0/0), Composer.tsx 100.0% (144/144), Workspace.tsx 100.0% (34/34), given.ts 99.1% (115/116), Given.tsx 100.0% (18/18); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what is half written waits for its work · waits on box 1 · Closes: W1609
  Evidence: whole unit project 1095 passed before the last cases, and 94 of the files these touch with them; the mutation run again with none left; driven in the real app at two widths and both themes, with files really dragged in · Mutation: agent.ts 100.0% (4/4), chat.ts 100.0% (1/1), given.ts 100.0% (45/45), media.ts 100.0% (4/4), paths.ts 100.0% (2/2), workspaces.ts 100.0% (10/10), index.ts 100.0% (3/3), byWork.ts 87.5% (7/8), Shots.tsx 97.3% (36/37), asks.ts 100.0% (0/0), Composer.tsx 100.0% (144/144), Workspace.tsx 100.0% (34/34), given.ts 99.1% (115/116), Given.tsx 100.0% (18/18); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
