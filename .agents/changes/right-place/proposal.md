# Each thing in its place

Tracker: conversation
Targets: workspaces
Touches: src/renderer/batuta/** src/renderer/App.tsx src/main/automations.ts src/main/bots.ts src/main/subagents.ts src/main/trust.ts src/renderer/inbox/StartDialog.tsx
Durable decisions: the ones in Prior decisions below

## The ask

«Sigue mejorando atril en fluidez, batería, y encuentra bugs» (30 December). This change is the third part.

## The reading

Two cold readers went over the newest code. These are the faults that hold against the code, those that send or leave something in the wrong place first.

## Decision log

### Session 2026-12-30

- Q: with a draw, who gets a message while it is written? → A: whoever the box said when the last letter was written; what others do meanwhile does not move it (assumed)
- Q: what does «@» and the name of a project that cannot be written to do? → A: it chooses it and says why nothing can be sent (assumed). If wrong: one line of `type()`
- Q: a request to Claude whose run cannot be written to disk? → A: it does not start: without a record, the next Atril could spend the plan on it again (assumed)

## Outcomes

- What is written in Batuta goes to whom the box said when the person looked, also after undoing.
- Starting a task from Batuta or the board, or closing a work, never takes the person out of the work they are in.
- Automations and bots are not lost to one failed write or one failed answer.

## Scope boundaries

In: the faults below. Out: the numbers of the questions changing after each answer, and the top strip leaving Batuta: they come with the sketch for ten projects, that waits for a choice.

## Constraints

- No new text where one there says it. No new dependency. `src/main/index.ts` untouched.

## Prior decisions

- **On a draw the latest activity only chooses the first time**, 2026-12-30. It went on choosing while the person wrote, and Enter reached another agent.
- **Claude Code asks for each repo**, 2026-12-30, tried with 2.1.358: that the folder above is trusted no longer counts, and a conversation with a project waited for ever behind that question.
- **A failed write is not a damaged file**, 2026-12-30. Only what cannot be read as automations is set aside.

## Task breakdown

- whom a message is for · starting and closing · automations that survive a failed write · bots and subagents that keep what is known

## Verification criteria

- **W1812** (amended) While text is written in Batuta's box to a project, the box shall say whom it goes to, among the works of that project that can be written to and their running subagents: a work can when it is not stopped and does not wait with a question or a permission, and a subagent when its work can. It shall be the one that shares most words with the text, counted once each, of four letters or more, without accents, case or a final «s» or «es», against the subagent's name and branch and the work's name and branch; a Jira key written whole counts as a word, whatever its length. On a draw, or with none, it shall be the one the box said for this text when its last letter was written, while it can be written to and is one of those that draw or the work of one of them, and else the work with the latest activity. A subagent shall be named «{subagent} · {work}».
  Proof: src/renderer/batuta/whom.test.ts it goes to who its words are about
  Proof: src/renderer/batuta/whom.test.ts with nothing in common it goes to the work with the latest activity
  Proof: src/renderer/batuta/whom.test.ts who waits for an answer is not written to
  Proof: src/renderer/batuta/say.test.tsx what others do does not change whom a draw goes to
- **W1813** (amended) Batuta shall have, at the bottom, a box «Write to your agents» with whom it is for: a button with the project, that opens the list of projects and «All the projects»; and, for one project, one button for each session it can go to (W1812), the one of W1812 pressed. One pressed by the person shall stay chosen whatever is written after, until the message is sent, the project changes or that session can no longer be written to, also while Batuta is left and come back to; while it is not known yet whether it can, nothing is sent to another. Pressing a project's name, also of one that cannot be written to, or writing «@» and the start of one, shall choose it, the one of that very name first and, with the same likeness, one that can be written to before one that cannot; with one that cannot chosen, also one with no work, or whose last work closes with something written, the box shall say why, as the list does, and nothing shall be sent. At the start it is the project with the latest activity. A project none of whose works can be written to shall be off in the list, saying why.
  Proof: src/renderer/batuta/say.test.tsx the box says whom it goes to
  Proof: src/renderer/batuta/say.test.tsx a project is chosen by its name
  Proof: src/renderer/batuta/say.test.tsx the one pressed is not lost on the way
  Proof: src/renderer/batuta/say.test.tsx a project of that very name goes before a longer one
  Proof: src/renderer/batuta/say.test.tsx a project that cannot be written to is chosen and says why
  Proof: src/renderer/batuta/say.test.tsx a project with nobody working takes no message to another
- **W1814** (amended) When the person sends (Enter, the button, or ⌘↩ with the focus in the box, which elsewhere on Batuta keeps W1809; ⇧Enter is a new line), the box shall empty and say «To {whom}» with «Undo» for 4.5 s, whom fixed at that moment; undoing shall bring back the text, before what was written since, with the project and the session it was for, or with «All the projects», and send nothing; undoing one that came from «Try again» or «Give it to {work}» shall bring its card back as it was, and leave the box as it is; after them it shall send it, to a work with `status.compose`, to a subagent by W1810. A second message sent within them shall make the first leave at once. Text that starts with `/` or `!` shall not be sent, saying that those go in its conversation. Leaving Batuta, or closing the window, before then shall send it at once.
  Proof: src/renderer/batuta/say.test.tsx nothing leaves until it can no longer be undone
  Proof: src/renderer/batuta/say.test.tsx a second message lets the first go
  Proof: src/renderer/batuta/say.test.tsx leaving sends it
  Proof: src/renderer/batuta/batuta.test.tsx the send shortcut is the box's while it has the focus
  Proof: src/renderer/batuta/say.test.tsx undoing brings back whom it was for
  Proof: src/renderer/batuta/say.test.tsx undoing another try brings its card back
- **W1556** (amended) When the window asks to talk with a repo, main shall answer the repo's record with `talk` if there is one, started again as W141 does when it is stopped, and otherwise open a review session (W90) in the repo's folder with `talk`, the title «Conversation» and the branch it is on, or the short commit when on none, running no git that writes; Claude shall start with `--tools Read,Glob,Grep,WebFetch,WebSearch,AskUserQuestion`, `--strict-mcp-config`, `--no-chrome` and a note that says it can only read and where a change goes, joined to the lessons' note (W169) when the repo has them. Two requests at once shall open one. An unknown repo or a broken folder shall be refused as W155 does, and a folder that is not itself trusted, whatever is said of those above it, in Claude Code's own file, with that reason and `fix: 'trust'`. Ceiling: one test holds a case per clause.
  Proof: src/main/talk.test.ts a talk opens once and can only read
- **W1858** When a task is started from Batuta's tray or from the board, the work that is open in Work shall go on being it; started from anywhere else, the new one shall open as until now; also when it goes through the start dialog. Ceiling: one test per place it is started from.
  Proof: src/renderer/board/board.test.tsx a task started from the board leaves the open work open
  Proof: src/renderer/batuta/touch.test.tsx a task started from Batuta leaves the open work open
- **W1859** When a work has been closed or forgotten, Work shall be left with none open only if the one open then is that one.
  Proof: src/renderer/closework.test.ts closing a work leaves the one opened meanwhile
- **W1860** Main shall read the subagents' records one pass after another, so that what it tells last is what was read last.
  Proof: src/main/subagents.test.ts an older pass never comes after a newer one

## Approach

### Summary

Small corrections where each fault is; nothing is moved.

### Technical context

`Say.tsx` computes `session` on each render with `whom(text, sessions, latest)`; `Saying` is kept by `App`. `Message` keeps `typed` and `forced`. `started()` and `remove()` are in `App.tsx`. `activity.ts` already queues its passes with a chain of promises. Blast radius: the files of `Touches:`.

### The approach

- `Saying` gains `aimed?: Record<string, string>`, by project the key of the session the box says for the text, written by `type()` with each letter for each open project (so «All the projects» holds too), and forgotten when the text empties or is sent. `whom` takes the project's as a last argument and, on a draw, returns it when it is among the best or is the work of one of the best; otherwise what it does today.
- `type()` looks for the very name among all `projects`, then for its start among `open`, then among all. The press of a name chooses any project. With a project chosen that has no session, the box shows `why(project)`.
- `Message` gains `picked` and `aimed` (undone, it comes back as aimed: words written later still move it; one pressed comes back as pressed) and, from a card, `failed`: the entry as it was before it was pressed. `undo()` puts back one or the other.
- `beginStart` with `stay` only lists the works again, and hands `stay` to the start dialog, whose `onStarted` then does the same. `remove` uses the updater form of `setSelected`.
- `refresh` of `subagents.ts` is chained as `activity.ts` does.
- `load()` of `automations.ts` keeps inside its `try` only the reading and the checking; the write of what was cut is tried after it, and its failure is let go: the next change writes everything. `run()` lets the first write of a check go when it fails (what `change` did stays in memory) and, for a request, ends as failed. The last write is let go too, and the notice is given all the same.
- `look()` of `bots.ts` asks each bot inside its own `try`: one that fails keeps the `waits` it had, none the first time, and is listed. `follow()` does the same with each delivery.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| To force the first session, as a press does | the words written after would no longer move it, and W1812 asks that they do |
| To warn that whom it goes to has changed | one more thing to read, for something that should not happen |

### Risks

| Risk | What catches it |
|---|---|
| `aimed` outlives its text | «what others do does not change whom a draw goes to», with a second message after the first |

### Validation and rollback

Each test is seen red first. Rollback: one revert, nothing stored changes.

### Complexity deliberately kept

None.

## Checklist

- [x] a message goes to whom the box said, also after undoing · Closes: W1812, W1813, W1814
  Evidence: the tests named by each criterion red, then green · Mutation: automations.ts 93.9% (62/66), bots.ts 94.1% (32/34), subagents.ts 100.0% (1/1), trust.ts 80.0% (4/5), Say.tsx 98.9% (94/95), whom.ts 100.0% (24/24), App.tsx 100.0% (9/9); survivors justified in the allowlist
- [x] starting and closing leave the open work alone · Closes: W1858, W1859, W1556
  Evidence: the tests named by each criterion red, then green · Mutation: automations.ts 93.9% (62/66), bots.ts 94.1% (32/34), subagents.ts 100.0% (1/1), trust.ts 80.0% (4/5), Say.tsx 98.9% (94/95), whom.ts 100.0% (24/24), App.tsx 100.0% (9/9); survivors justified in the allowlist
- [x] automations go on through a failed write and a change of hour · Closes: AU2, AU36, AU37
  Evidence: the tests named by each criterion red, then green · Mutation: automations.ts 93.9% (62/66), bots.ts 94.1% (32/34), subagents.ts 100.0% (1/1), trust.ts 80.0% (4/5), Say.tsx 98.9% (94/95), whom.ts 100.0% (24/24), App.tsx 100.0% (9/9); survivors justified in the allowlist
- [x] bots and subagents keep what is known · Closes: BT32, W1860
  Evidence: the tests named by each criterion red, then green · Mutation: automations.ts 93.9% (62/66), bots.ts 94.1% (32/34), subagents.ts 100.0% (1/1), trust.ts 80.0% (4/5), Say.tsx 98.9% (94/95), whom.ts 100.0% (24/24), App.tsx 100.0% (9/9); survivors justified in the allowlist
