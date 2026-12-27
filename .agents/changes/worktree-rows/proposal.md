# worktree-rows

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «lo que se debería hacer es que cuando cuando estoy acá hablando con la guía al sobre la tarea no sé cuánto iba a hacer word trip en el despergable del lado de él o sea en la columna» (Pau, 27 Dec 2026, dictated)
> «Que el worktree sea más fino», «Me gusta pero dame diferente diseño», and, of four designs, the one with rings; then «adelante con todo».

## Reading

When the agent of a work makes worktrees of its own while it talks with the person, they hang from that work in the sidebar, one thin row each, with a ring that closes as its checklist does.

## Decision log

### Session 2026-12-27
- Q: whose is a worktree? → A: of the work whose agent asked git for it, read from its own commands by the hook that already sees them; or the one whose folder holds it; or, for a work opened through MCP, the one it says it comes from (assumed)
- Q: and one nobody claims? → A: it is not shown: a guess would hang it from the wrong work (assumed)
- Q: what does pressing a row do? → A: a work of Atril's opens; a plain worktree shows its folder in Finder, the only thing there is of it (assumed)
- Q: does Atril remove them? → A: no: whoever made them does; the row goes when git no longer lists it (assumed)

## Outcomes

A person who asks for four things at once sees under the work's row which four folders are open, how far each one is and which is finished, without opening anything. Folded, only the rings are seen, beside a caret.

## Scope boundaries

In: worktrees of the same repo, made by the work's agent or by its subagents, and works that say which one they come from.

Out: creating, removing or merging worktrees; a conversation for each (they have none); works of another repo; phones and «All», which stay as they are.

## Constraints

- The hook writes nothing of what a command says but the names after `worktree add`: a command may hold a key.
- No watcher per worktree: they are read when the hook tells of one, when the works are listed and every 30 seconds while one is on screen.
- At most 20 rows per work, the latest first, and «{n} more» under them.

## Prior decisions

- **What a command names is evidence, a branch's history is not.** Two agents may cut worktrees from the same commit; only the one that ran the command knows which are its own.
- **A row says less than a card.** Name, ring and time: who wants more opens the work.

## Task breakdown

- The hook keeps the names of the worktrees an agent asks for.
- Main joins them with git's list and reads how far each one is.
- The sidebar draws the rows, folded and unfolded.
- A work opened through MCP can say which one it comes from.

## Verification criteria

- **W1692** When an agent runs a Bash command with `git worktree add`, or `git -C <folder> worktree add`, the hook shall append to `worktrees/<session>` in Atril's folder, one per line and none twice, the last part of the path and the branch that follow it, and nothing else of the command; when a subagent starts, `agent-<its id>`. A name with anything but letters, digits, `.`, `_`, `-` and `/` shall not be kept. Ceiling: a name that a variable holds whole is not known.
  Proof: src/main/worktrees.test.ts "the hook keeps only the names"
- **W1693** For each work that is not merged, the system shall list the worktrees of its repo (`git worktree list --porcelain`) that are no work's own folder nor the repo's, and are inside the work's folder or whose folder's name or branch is among its session's names; one that two works would have shall go to the one whose folder holds it, else to the one that named it last. A folder that is gone (`prunable`) shall not be listed.
  Proof: src/main/worktrees.test.ts "each worktree goes with who made it"
- **W1694** Of each one the system shall say its name (its change's when it has one in flight, else its branch, else its folder), how many parts of its checklist are closed and in total when it has one, whether it is finished (all its parts closed, or its change landed), and when its latest commit or its making was, the later of the two.
  Proof: src/main/worktrees.test.ts "how far each one is"
- **W1695** The row of a work with worktrees shall have after its name a button with `aria-expanded` named «{n} worktrees of {work}» that folds them, remembered as W28 does, unfolded at first; under the row, one per worktree and per work that comes from it, the latest first, 20 at most and «{n} more» after them.
  Proof: src/renderer/worktrees.test.tsx "the worktrees hang from their work"
- **W1696** Each row shall have a ring filled as far as its closed parts, whole when it has no checklist, blue while the work's agent is working, grey while it is not, and a green tick when it is finished; its name in one line; and its time. A work that comes from another shall have the ring of its own state, amber and «Needs you» in place of the time while it waits. Its words («{closed} of {total} parts», «Finished», the state's) shall be its text for a screen reader.
  Proof: src/renderer/worktrees.test.tsx "each ring says how far it is"
- **W1697** Folded, the button shall show the rings, 6 at most, and «{n} need you» before them when any does.
  Proof: src/renderer/worktrees.test.tsx "folded, the rings are still seen"
- **W1698** When a row is pressed, a work shall open, and a worktree shall be shown in Finder; one that is no longer listed shall do nothing.
  Proof: src/renderer/worktrees.test.tsx "pressing one opens it"
  Proof: src/main/worktrees.test.ts "only what is listed is shown in Finder"
- **W1699** When `open_work` of the MCP is given `from`, the id of a work of the same repo, the new work shall keep it and be drawn under that one and not in the project's list; if there is no such work, it shall be refused with those words. When the work it comes from is closed or merged, it shall be drawn in the project's list. ⌘1–9 and «All» shall count it in the place where it is drawn.
  Proof: src/main/worktrees.test.ts "a work can come from another"
  Proof: src/renderer/worktrees.test.tsx "a work without the one it came from is on its own"
- **W1452 (amended)** The sidebar shall list one group per repo of `repos.json` in that file's order, then one per other repo id named by a work that is not merged, each with its works that are not merged in the order of the `workspaces` list, those that come from another right after it (W1699); a group with none shall show «No tasks yet» («Sin tareas»). Ceiling: one test holds a case per clause.
  Proof: src/renderer/projects.test.ts "works hang from their project in one order"

## Approach

### Summary

A hook line keeps names; `src/main/worktrees.ts` joins them with git and with the reader of stages; one channel `atril:ws:trees` gives them all and one event says to ask again; `src/renderer/components/Trees.tsx` draws them under the row.

### Technical context

The hook (`resources/claude-hook.mjs`) already sees each Bash command and each subagent. `stageOf` (`src/main/flow/stage.ts`) reads change, checklist and landing of any folder. `WorkspaceList.tsx` draws the rows; `projectsOf` orders them. About 14 files.

### The approach

- **Hook**: on `PreToolUse` of Bash, a regular expression finds each `worktree add` and the words up to `&&`, `;`, `|` or the line's end; options are skipped (`-b`, `-B` keep their value as a branch), quotes and `$VAR/` taken off, the last part of the path kept.
- **Main**: `treesOf(works, repos, run)` runs one `git worktree list` per repo with works; `stageOf` per tree with its merge base; the result kept by path until its `HEAD` or its change's folder changes.
- **When**: `fs.watch` on `worktrees/` as the state folder has, after `ws:list` changes, and 30 s while the window is in sight.
- **Window**: `useTrees()` beside `useFlows`; the ring is a conic gradient with a mask, `role="img"` left out and its words in `.sr-only`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A worktree goes with the work whose branch it was cut from | two works on the same commit are the usual case |
| Claude Code's `WorktreeCreate` hook | it takes the place of the creation, and only sees Claude's own |
| A project's worktrees in a group of their own | loses who made them, which is what was asked |

### Risks

| Risk | What catches it |
|---|---|
| An agent writes the path in a variable | the ceiling of W1692 says it; its branch is usually written |
| Many worktrees make git slow | one list per repo, and a stage read only when its `HEAD` moves |
| A command with a key in it ends on disk | W1692's test gives one and reads the file whole |

### Validation and rollback

The hook's test runs the real script. One revert; the `worktrees/` folder stays and nobody reads it.

### Complexity deliberately kept

None.

## Checklist

- [ ] the worktrees an agent makes hang from its work, with their rings · Closes: W1692, W1693, W1694, W1695, W1696, W1697, W1698
- [ ] a work opened through MCP can come from another · waits on box 1 · Closes: W1699, W1452
