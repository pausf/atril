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
- Q: whose is a worktree? → A: of the work whose agent asked git for it, read from its own commands by the hook that already sees them; else, of the one whose own folder holds it (assumed)
- Q: and one nobody claims? → A: it is not shown: a guess would hang it from the wrong work (assumed)
- Q: what does pressing a row do? → A: shows its folder in Finder, the only thing there is of it (assumed)
- Q: does Atril remove them? → A: no: whoever made them does; the row goes when git no longer lists it (assumed)
- Q: and works that come from another, opened through MCP? → A: a change of its own: a work has a close button, a fact, an order and a filter that a thin row does not (assumed, after the cold reading)
- Q: the amber of the sketch? → A: a worktree has no conversation, so it cannot ask: that colour waits for the works that hang (assumed)

## Outcomes

A person who asks for four things at once sees under the work's row which four folders are open, how far each one is and which is finished, without opening anything. Folded, only the rings are seen, beside a caret.

## Scope boundaries

In: worktrees of the same repo made by the work's agent or by its subagents.

Out: creating, removing or merging worktrees; a conversation for each; works that hang from another; the phone, «All» and ⌘1–9, which stay as they are.

## Constraints

- The hook writes nothing of what a command says but the names after `worktree add`: a command may hold a key.
- No watcher per worktree: they are read together, every 10 seconds and only while the window is in sight.
- At most 20 rows per work.

## Prior decisions

- **What a command names is evidence, a branch's history is not.** Two agents may cut worktrees from the same commit; only the one that ran the command knows which are its own.
- **A row says less than a card.** Name, ring and time: who wants more opens the folder.

## Task breakdown

- The hook keeps the names of the worktrees an agent asks for.
- Main joins them with git's list and reads how far each one is.
- The sidebar draws the rows, folded and unfolded.

## Verification criteria

- **W1692** When an agent runs a Bash command that has `git worktree add` or `git -C <folder> worktree add` where a command starts (the beginning, a new line, or after `&&`, `||`, `;`, `|` or `(`), the hook shall add to `worktrees/<session>` in Atril's folder a line with the time and the last part of the path, and another with the branch given by `-b` or `-B`, and nothing else of the command, neither the point it is cut from nor the values of other options; when a subagent starts, `agent-<its id>`. A name that was there moves to the end; past 200 the oldest go. One with anything but letters, digits, `.`, `_`, `-` and `/`, or made of dots, shall not be kept. Ceiling: a name that a variable holds whole is not known, and a text that only quotes such a command adds a name that matters only if git lists it.
  Proof: src/main/worktrees.test.ts the hook keeps only the names
- **W1693** For each work that is not merged, the system shall list the worktrees of its repo that git lists, but the repo's own folder, those that are a work's folder and those whose folder is gone, whose folder's last part or branch is among its session's names; one that several named is of the one that named it last, and one that nobody named, of the work whose folder holds it, if that folder is not the repo's own. Any other shall not be listed. Ceiling: one test holds a case per clause.
  Proof: src/main/worktrees.test.ts each worktree goes with who made it
- **W1694** Of each one the system shall say its name (that of its own change, else its branch, else its folder), how many parts of that change's checklist are closed and in total when it has any, whether it is finished (all of them closed, or made for a subagent that ended) and the later of its latest commit and its making. Its own change is the latest in flight in it with a file that is not as it was when the worktree was cut: the rest came with the cut. Ceiling: one test holds a case per clause; one it brought from another branch since reads as its own.
  Proof: src/main/worktrees.test.ts how far each one is
- **W1695** The row of a work with worktrees shall have after its row a button with `aria-expanded` named «{n} worktrees of {work}» («1 worktree of {work}») that folds them, remembered as W28 does, unfolded at first; under the row, one per worktree, the latest first, 20 at most and the text «{n} more» after them. They show and go with their work's row, also under the filter (W1459). They shall be read again every 10 seconds while the window is in sight, and at once when it comes back or the works change. Ceiling: one test holds a case per clause.
  Proof: src/renderer/worktrees.test.tsx the worktrees hang from their work
- **W1696** Each row shall have a ring filled as far as its closed parts, whole when it has no checklist, `--run` while the work's agent is working and `--sub` while it is not, and a tick in `--ok` when it is finished; its name in one line; and its time. Its words («{closed} of {total} parts», «Finished», or the state's) shall be its text for a screen reader. Ceiling: one test holds a case per clause.
  Proof: src/renderer/worktrees.test.tsx each ring says how far it is
- **W1697** Folded, the button shall show the rings, 6 at most, and its name shall end with «: {n} finished» when any is.
  Proof: src/renderer/worktrees.test.tsx folded, the rings are still seen
- **W1698** When a row is pressed, its folder shall be shown in Finder, if it is still among those of that work; if not, nothing shall be opened and they shall be read again.
  Proof: src/renderer/worktrees.test.tsx pressing one shows its folder
  Proof: src/main/worktrees.test.ts only what is listed is shown in Finder

## Review findings

Cold reading of 27 Dec 2026, all fixed:

- A `;` or `|` inside quotes cut the command, and words of `--reason` were kept: it is read word by word as the shell does.
- Any folder called `agent-…` read as finished: only those with an agent's id, and not when who runs cannot be read.
- Once merged back, a finished one stopped being so: its own change is what it did since it was cut, not what the work lacks.
- A locked one whose folder is gone was still listed: the folder is looked at, not git's word.
- Names with accents were dropped; a redirection was taken for the path.
- One without commits took the dates from all the rest; a failed reading went to the crash report.
- Folded, a screen reader did not hear which were finished; the filter and what is remembered had no test.
- Asked by the reviewer: of two works one inside the other, the inner one holds it.

## Approach

### Summary

A hook line keeps names; `src/main/worktrees.ts` joins them with git's list and each one's checklist; one channel `atril:ws:trees` gives them all, asked for every 10 seconds; `src/renderer/components/Trees.tsx` draws them under the row.

### Technical context

The hook (`resources/claude-hook.mjs`) already sees each Bash command and each subagent. `changeFolders` and `readChecklist` (`src/main/flow/`) read any folder. `WorkspaceList.tsx` draws the rows. About 12 files.

### The approach

- **Hook**: on `PreToolUse` of Bash, one regular expression finds each start and takes the words up to `&&`, `;`, `|`, `)` or the line's end; quotes are taken off and the last part of the path kept.
- **Main**: `treesOf(works, repos, run)` runs one `git worktree list --porcelain` per repo with works and one `git log --no-walk` with all their heads for the dates; nothing is kept between two readings.
- **Window**: `useTrees()` asks; the ring is a conic gradient with a mask and its words go in `.sr-only`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| A worktree goes with the work whose branch it was cut from | two works on the same commit are the usual case |
| Claude Code's `WorktreeCreate` hook | it takes the place of the creation, and only sees Claude's own |
| Watching the folder where the hook writes | it writes before git makes the worktree: the reading would come too early |
| Finished when its branch is merged | one just cut looks merged too |

### Risks

| Risk | What catches it |
|---|---|
| An agent writes the path in a variable | the ceiling of W1692 says it; its branch is usually written |
| Many worktrees make git slow | two commands per repo, only while the window is in sight |
| A command with a key in it ends on disk | W1692's test gives one and reads the file whole |

### Validation and rollback

The hook's test runs the real script and main's a real git. One revert; the `worktrees/` folder stays and nobody reads it.

### Complexity deliberately kept

None.

## Checklist

- [x] the worktrees an agent makes hang from its work, with their rings · Closes: W1692, W1693, W1694, W1695, W1696, W1697, W1698
  Evidence: its tests, slow ones included, and the real app driven in light and dark · Mutation: tools.ts 100.0% (0/0), workspaces.ts 100.0% (12/12), worktrees.ts 98.7% (234/237), Projects.tsx 100.0% (1/1), Trees.tsx 100.0% (81/81), WorkspaceList.tsx 100.0% (3/3); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
