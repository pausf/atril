# undo-to-here

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> haz todo

(said on 2026-12-24 to the list of proposals this one comes from)

## Reading

In each message of the chat, «Go back to here» returns the work's files to how they were then.

- A checkpoint per person's message, kept in git without touching the branch or the index, only in worktree works.
- Going back makes a checkpoint first, so it can itself be undone; it shows which files change before doing it.
- Never while the agent is working, never in the person's own copy, never what was already pushed.
- Waits on `agent-chat`.

## Decision log

### Session 2026-12-24

- Q: when is the state of the files kept? → A: in the `UserPromptSubmit` hook, which Claude Code waits for before the agent starts; main would learn of the message with the agent already writing (assumed)
- Q: where? → A: as a git tree under `refs/worktree/atril/<ms>`: git keeps those references apart for each worktree, never lists them as branches and drops them with the worktree (tried on git 2.49) (assumed)
- Q: does going back undo commits? → A: no: only files. The branch and its commits stay, so what was pushed is never rewritten, and the difference shows as changes not committed (assumed; if wrong, a second button for the commits)
- Q: how does the agent learn that its files changed under it? → A: the same hook adds one sentence of context to the person's next message; nothing is typed or sent by itself, no tokens spent until then (assumed)
- Q: works in the person's own folder, and reviews? → A: no checkpoints there: what is not the agent's would be moved too (assumed)
- Q: which approach (the fork)? → A: git trees made with a throwaway index. Lost: `git stash create`, which leaves out new files; a copy of the folder, slow and big; Claude Code's own rewind, which only knows the files its editing tools wrote and has no command to ask for from outside (assumed)
- Q: (cold review) fifteen points → A: settled in the criteria: undoing lives in git and holds the folder; the preview's tree is checked on going; what was removed goes first; the index keeps its time; a cut move says so. Not taken: keeping the staged version apart (assumed)

## Outcomes

On each of my messages in the chat there is «Volver aquí». Pressing it says which files would change; «Volver» leaves the
folder's files as they were when I sent that message, and «Deshacer» brings back those there were. The agent is told with my next message.

## Scope boundaries

In: the checkpoint in the hook, its list, the preview, going back and undoing it, in works with a worktree of their own.

Out: undoing commits, databases, installed packages or anything git ignores; going back in the conversation itself (Claude
Code's memory of it stays); works in the person's own folder; checkpoints of messages from before this change; choosing
files one by one (the code panel shows them).

## Constraints

- The hook must never disturb Claude: no output beyond Claude Code's own shape, any failure is silence, and a bounded time.
- Nothing of the repo's own runs: no git hook fires for a checkpoint.
- What the prompt said is not written anywhere (as in the rest of the hook).
- Main never trusts what the window sends: a work by its id, a checkpoint by a number it listed itself.

## Prior decisions

- Checkpoints are trees, not commits, under `refs/worktree/atril/`, at most 100 of messages and 100 of moves per work; closing the work deletes them with its folder. Git may keep their contents in the repo's store until its next clean-up, new files not ignored included. (assumed)
- Going back moves files and nothing else: never commits, never the branch, never what git ignores. (assumed)
- A checkpoint belongs to the person's message closest in time, at most 10 s away: the transcript has no id in common with the hook's payload that is documented. Ceiling: a message whose checkpoint failed, sent within 10 s of another, can be given the other's. (assumed)
- What a move leaves to undo is git's, not the window's: it outlives a change of screen and a restart, and holds the work's folder until the person undoes it or settles. (assumed)
- Going back compares files, not history: after a pull or a change of branch it brings the old files over the new commits, as changes not committed, and the preview says which. (assumed)
- Ceilings: what was staged and then edited over is not kept, only the file; a file marked `assume-unchanged` or `skip-worktree` counts as git has it; a repository inside the folder is not entered; a submodule stays where it is and is not listed; a merged work reads `done` whatever its agent does, so its buttons can wait until the chat is opened again; a message no person sent would retire «Undo» if Claude Code fired the hook for it; the repo's filters (LFS, line endings) run as in any `git add`. (assumed)

## Task breakdown

1. A message leaves a checkpoint, the chat offers it, and going back and undoing it move the files.

## Verification criteria

- **W1537** When `UserPromptSubmit` fires in the session of a work whose record's mode is `worktree`, the hook shall, after writing the state and before ending (Claude Code waits for it), keep the files of the record's folder — tracked, changed, new; not those git ignores at that moment — as a tree under `refs/worktree/atril/<ms>`, `<ms>` being the hook's start, without changing the branch, the index, the files or `git status`, running no hook of the repo and printing nothing for it; past 100 the oldest shall go. If any git call fails or all of it takes over 5 s, there shall be no checkpoint and the rest of the hook shall go on as without it. In any other mode there shall be none.
  Proof: src/main/checkpoint.test.ts a message keeps the files as they were and touches nothing
  Proof: src/main/checkpoint.test.ts the oldest go past a hundred, and none is left by a git that takes too long
  Proof: src/main/checkpoint.test.ts a change of the same size in the same moment is seen
- **W1538** While the agent of such a work is at rest — stopped; or paused, at its prompt or having asked in prose, with no subagent running and no shell of its own left — for each checkpoint the message of the person in the chat closest in time to it, answers to a question apart and at most 10 s away, shall have a button «Go back to here», shown on hover and with the focus on it; no other message shall. The list shall be asked for on opening the chat, each time the state changes to one that is not working, and after each move.
  Proof: src/renderer/chat/goback.test.tsx the messages with a checkpoint offer to go back
- **W1539** When it is pressed, the app shall show under the message how many files would change, that the commits stay, and the first 8 by name — those removed first, then the changed, then those that come back — with «is removed», «changes» or «comes back» and «and {n} more», with «Go back» and «Cancel», changing nothing yet; with no difference, only «The files are already like this» and «Close». Escape shall cancel; closing it shall give the focus back to the button.
  Proof: src/renderer/chat/goback.test.tsx it says which files would change before touching any
  Proof: src/main/checkpoint.test.ts the preview names each file and what will happen to it
- **W1540** When «Go back» is pressed, main shall first keep the files of now as `undo-<ms>` (when one is already pending, only if no name holds that same tree), then leave every file of the two trees as in the chosen one, new ones removed and removed ones back, take everything out of the index (as `git reset` does) but what is there in spite of being ignored, and leave the branch, its commits, the files in neither tree and those git ignored in the chosen moment as they were, whatever its name, with no hook of the repo run and no temporary folder left. While an `undo-` newer than the last message's checkpoint is left, the chat shall say at its end «The files are as they were in an earlier message», on whatever screen the person comes back from and after a restart, with «Undo», which goes back to the newest of them and spends it, and «Leave them like this», which drops them; and closing the work shall be refused, saying so, as with changes not committed (W10).
  Proof: src/main/checkpoint.test.ts going back leaves the files as they were and can be undone
  Proof: src/main/checkpoint.test.ts a folder whose place a file took comes back, and so does a name in other letters
  Proof: src/main/checkpoint.test.ts what git ignored in either moment is neither moved nor lost
  Proof: src/renderer/chat/goback.test.tsx going back says so and can be undone
  Proof: src/main/checkpoint-git.test.ts none of the repo's hooks runs, going or coming back
  Proof: src/main/checkpoint-git.test.ts what git ignored then is spared, and a git that cannot say what it ignores moves nothing
- **W1541** If the agent is not at rest or Atril typed in it in the last 5 s, another move is under way, a merge, rebase, cherry-pick or revert or another git is, a file git ignores, or a link, is where one has to come back or on its way, the folder's files are not those the preview was made from, or git refuses, then nothing shall change and the chat shall say why in words where it was asked, with «Try again», which looks again. If git stops halfway, or it cannot be known that it did not, the chat shall say that only some are back and «Undo» shall be there. What Atril has to say to the agent shall wait until the move ends. If the checkpoint is not one of the work's own, main shall do nothing and answer that it is no longer kept.
  Proof: src/main/checkpoint.test.ts what could lose something is refused and changes nothing
  Proof: src/main/checkpoint.test.ts a move cut short says so and can be undone
  Proof: src/main/checkpoint.test.ts a file git took away and could not write again is kept
  Proof: src/main/checkpoint.test.ts while the files move nobody speaks to the agent, and while someone does they do not move
  Proof: src/renderer/chat/goback.test.tsx a refusal is said where it was asked
- **W1542** When the files of a work were moved by W1540, undoing included, and the person's next message fires `UserPromptSubmit`, the hook shall print `hookSpecificOutput` with `additionalContext` saying, in English, that the person moved the folder's files to another moment and that files must be read again before editing, once; no other event shall print it.
  Proof: src/main/checkpoint.test.ts the agent hears of it once with the next message
- **W1566** When a program that main starts answers in several pieces, main shall join them by letters and not by bytes, so none arrives broken.
  Proof: src/main/run.test.ts a letter cut between two pieces of a long answer arrives whole

## Approach

### Summary

`resources/checkpoint.mjs` holds the git work, async, used by the hook and by main (as `keepgoing.mjs` is by both). The chat
asks main for the list and shows the button, the preview and the result in one small component.

### Technical context

Node inside the hook, Electron main, React 19. `atril:back:list|look|go|settle` over IPC, registered beside `serveCode`. Files:
`resources/checkpoint.mjs` + `.d.mts`, `resources/claude-hook.mjs`, `src/main/checkpoint.ts`, one export in `status.ts`,
`src/preload/{api,index,i18n-es}.ts`, `src/renderer/chat/{GoBack,Chat}.tsx`, `styles.css`, tests; the main one spawns git: `SLOW`.

### The approach

- **snapshot(path)**: copy the worktree's index to a temp folder (its stat data spares reading unchanged files), then with
  `GIT_INDEX_FILE` there and `-c core.hooksPath=/dev/null`: `add -A`, `write-tree`. The copy stays until the caller is done.
- The copy of the index keeps its time rounded down: git reads again a file as new as its index, and a copy with today's time
  would hide a change made in that same second (seen red).
- **the move**: snapshot now → `diff-tree -r --no-renames --name-status -z now then`. For each path that comes back, `lstat`:
  anything there but ENOENT is a file git ignores, and `read-tree` would overwrite it without a word (tried): refused, with its name.
  Then `read-tree -m -u now then` with the throwaway index, which checks every file against the snapshot before moving any
  and fails whole when one changed; then `git reset -q` on the real index. `look` gives the tree of now and `go` takes it back:
  if the folder's is another by then, it is refused.
- **at rest**: `status.ts` exports one function built on `waitsForTune`, plus «no live pane» and «question in prose».
- **what git ignored then**: a file that would be removed is first asked against the ignore rules of the tree gone to
  (`check-ignore --no-index` over a temp folder with only its `.gitignore` files). If they ignore it, it was not kept for that
  reason and not because it was not there: it is taken out of both sides and left alone.
- The mark for W1542 is an empty file `$ATRIL_HOME/moved/<session>`, written after the move, removed by the hook that says it.
- One move at a time per work: a second is refused while one is under way.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `git stash create` | leaves out new files; `stash push -u` changes the folder |
| Main taking the checkpoint when it sees `working` | the agent is already writing |
| `git checkout <tree> -- .` | does not remove new files, writes the real index, overwrites what changed meanwhile |
| `git reset --hard` to a commit | rewrites the branch: what was pushed no longer matches |
| Typing a message to the agent after going back | spends tokens on its own |

### Risks

| Risk | What catches it |
|---|---|
| A big folder makes each message wait | 5 s ceiling for all of it, and the index copy; measured in the real app on this repo |
| An ignored file (`.env`, a local database) lost | W1541's test puts one in the way and reads it back |
| Data lost on going back | the checkpoint of now is made first and its reference checked; its test undoes and compares every byte |
| A new file with a password, not ignored, is copied to the repo's store | same store and same disk the agent's own `git add` writes to; never in a branch, so never pushed (accepted) |
| `additionalContext` ignored by a real Claude Code | documented; listed as untested with real data |
| A message sent while the agent works: whether and when the hook fires for it is not documented | whenever it does, the files kept are those of that moment; without it, no button (accepted) |

### Validation and rollback

`checkpoint.test.ts` runs the real hook and the real git in throwaway repositories; the refusal tests are seen red with each
check taken out. Rollback: one revert; leftover references go with their worktrees.

### Complexity deliberately kept

The throwaway index, against `git add` on the real one: the agent may have staged half a commit on purpose.

## Review findings

Cold work review, 24 Dec 2026: 13 of 13 proofs pass; nine findings, all fixed.

1. blocks · sometimes · sticks: a move that failed after git took a file away was told as «none has changed» and dropped the only copy. Fixed: it is compared with the files of before.
2. blocks · sometimes · sticks: «Undo» removed what git ignored by the rules of the other moment (`.env`, `node_modules`). Fixed: asked against those rules and left alone.
3. should-fix · rare · sticks: an ignored link where a folder comes back was replaced. Fixed: every step of the path is looked at.
4. should-fix · rare · sticks: a stop that could not be checked was told as a failure. Fixed: told as half done, with «Undo».
5. should-fix · rare · sticks: Atril could type while the files moved. Fixed: the words wait, and a move waits for the words.
6. should-fix · rare · sticks: after a file added in spite of being ignored, «Undo» was refused. Fixed: it stays in the index.
7. should-fix · always · sticks: three clauses without a test. Fixed.
8. nit · sometimes · sticks: a submodule was listed and never moved. Fixed: not listed.
9. nit · rare · self-heals: with another move under way it blamed the agent. Fixed: its own words.

Seen afterwards, on 25 Dec: the file that moves the files, `resources/checkpoint.mjs`, is outside the mutation gate. Mutated by
hand it left 52 alive: nothing held that no temporary folder stays, that no hook of the repo runs, or that the first move can be
undone when the files are those of a message. Each has its test now. A name that starts with `:` was an order for git, and going back was refused: fixed. And a letter cut between two pieces of git's answer arrived broken (W1566).

## Checklist

- [x] go back to a message's files, seen before and undone after · Closes: W1537–W1542, W1566
  Evidence: the proofs of the seven criteria pass, each seen red; driven in the real app at 1240 and 900 px, both themes, with real worktrees and the real hook script · Mutation: checkpoint.ts 97.2% (103/106), GoBack.tsx 98.4% (179/182), Chat.tsx 94.7% (18/19), radar.ts 93.3% (14/15), workspaces.ts 91.7% (11/12), status.ts 100% (87/87), run.ts 80% (8/10), floor 80, survivors equivalent and in the allowlist; index.ts and preload wiring 0%, driven in the app; by hand, resources/checkpoint.mjs 93.2% (397/426), what survives only spares work or names temporary folders
