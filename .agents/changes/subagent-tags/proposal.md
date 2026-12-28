# subagent-tags

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> «Haría agregar también en el apartado [subagentes], pues por ejemplo, cuánto rato lleva trabajando, si es una rama nueva, ¿sabes? Si se ha creado una rama nueva, ¿no? O sea, con el símbolo de la branch» (Pau, 27 Dec 2026).
> «tener subagentes no significa que tengas bots» · «Hacer el diseño de las etiquetas mucho mejor. Me parece muy feo.» · «Vale» to the drawing without pills (Pau, 27 Dec 2026).

## Reading

Each subagent, on the Mac and on the phone, says with a look whether it works, for how long, and on which branch when it has one of its own: one it made, or that of the folder Claude Code made for it.

## Decision log

### Session 2026-12-27
- Q: Which design? → A: the last of the drawings: no pills; the time at the right, bold, and the branch under it in blue with its symbol. On the phone, the time beside the name and the branch under the text.
- Q: What is at the left of a subagent? → A: only its state, turning while it works and a tick when it is done; never a face, that is for bots.
- Q: The word «new» beside the branch? → A: no: a branch is only shown when it is the subagent's own (assumed).
- Q: Its tokens in the row? → A: the row no longer has them; the title keeps the total and the tab those of each one (assumed: the drawing has none, and three figures at the right are too many).
- Q: And the one of a folder that Claude Code made for it alone? → A: it is its own as well, whichever that folder is on (assumed).
- Q: Which one, when it made several? → A: the last (assumed).

## Scope boundaries

In: `resources/trees.mjs`, `src/main/team.ts`, `src/main/subagents.ts`, `src/main/phone/ops.ts`, `src/preload/{api,phone}.ts`, `src/renderer/chat/Team.tsx`, `src/renderer/phone/Team.tsx`, their styles, the user map.
Lands after `phone-team`, whose W1522, PH55 and PH56 it amends again.
Out: the sidebar, that already has the worktrees under their work (W1695); the branches of F27; opening the branch from here; whether it was merged or deleted since.

## Outcomes

In the card of the subagents and in their tab, a subagent that works has a sign that turns, and one that ended a green tick. At the right of its row, how long; under it, in blue, the branch it made. On the phone, the same in «Team». Another AI gets the branch by `work_team` as well.

## Constraints

- Nothing but a branch name leaves a command: it may hold a key (W1692).
- No process is started for this: the team is asked every 2 seconds.
- No new colour; the animation stays in the block that «reduce motion» turns off.
- Colour is never alone: the state and the branch have words for a screen reader.

## Prior decisions

- The branch is read from what the subagent asked git for, in its transcript, not from `gitBranch`, that says the one of the work whatever it does.
- A subagent wears no face and no letter: only bots have a face.

## Task breakdown

- Main tells the branch each one made.
- The card and the tab of the Mac.
- The phone.

## Verification criteria

- **W1707** When main tells a subagent of a team (W1522), it shall give as `branch`, its own one, the last that a Bash step of its transcript asked git to make, from when it asks and unless that step fails, with `-b` or `-B` of `git worktree add` or `git checkout`, or with `-c`, `-C`, `--create` or `--force-create` of `git switch`, glued to its name or after it, where a command starts (W1692) and not in a heredoc, a comment or between quotes, when W1692 would keep such a name; without one, the branch that the `HEAD` of the folder it runs in names, when that folder is the one Claude Code made for it (its last part is `agent-` and the start of its id, W1694) and is still there; and none otherwise. Ceiling: one test holds a case per clause; a name held by a variable, or that git takes from the folder when no option gives it, is not known, and one made in another repo counts as well.
  Proof: src/main/team.test.ts a subagent tells the branch it made
  Proof: src/main/team.test.ts the branch of the folder made for it
- **W1522** (amended) When the window asks for a work's team, main shall answer one entry per listed subagent, in the list's order, each with `id`; `ask`, the first user text of its transcript cut at 2000 characters; `steps`, its last 200 tool uses as name, argument (W69's, with a file of the work named from its folder, and cut after that) and whether it failed; `said`, its last text; `tokens`, the sum of its messages' usage counting each message id once; `model`, the last one named; and `branch` (W1707) when it made one; a subagent with no stored path or no readable transcript shall come with an empty `ask`, `steps` and `said`, 0 `tokens`, a null `model` and no `branch`. One test holds a case per field.
  Proof: src/main/team.test.ts a subagent tells what it was asked, did, said and used
  Proof: src/main/team.test.ts a step names its file from the folder of the work, however long that is
- **W1524** (amended) Each row of the card shall show at its left only the state, a sign that turns while it runs, a tick in `--ok` once it ended and a still one in `--sub` when it was cut, without a letter or a face; its description (or its type), its type when the description is shown; at the right its time as F27 writes it («cortado» instead when it was cut) and, under it, its own branch (W1707) with its symbol in `--run-text`, in one line and whole as its title; the state and what the branch is, in words for a screen reader; and one line: while it runs, its last step's name and argument, or «Pensando…» before the first; once it ended, the first non-empty line of what it said without the marks of a heading, a list, a quote, bold or code, or «Ha terminado» when it said nothing; and «cortado» when the work is stopped and it had not ended. The row shall not show its tokens. One test holds a case per line; the colours and what fits are seen in the real app.
  Proof: src/renderer/chat/team.test.ts each row says what it does now, and then what it answered
  Proof: src/renderer/chat/team.test.ts each row has its state, its time and its branch
- **W1526** (amended) While the selected work has listed subagents, the right panel shall have a fourth tab, «Subagentes», with a button per subagent (the pressed one marked, each with its state as in W1524) and, for the chosen one, «Le ha pedido» with its `ask`, «Lo que hace» or, once ended or cut, «Lo que ha hecho» with its steps, failed ones said as such, «Le ha contestado» with what it said once it ended, and its model, time, tokens and branch, each part left out when empty, and «Aún no ha hecho nada» or, once ended or cut, «Sin registro de este subagente» when its ask, steps and answer all are; with none chosen, the one that was the newest running, or the newest, when the tab opened, kept while it is listed. When the list becomes empty the tab shall go and, if it was the one in sight, the panel shall show «Libretto». One test holds a case per part.
  Proof: src/renderer/chat/team.test.ts the tab tells one subagent whole

And in `spec-mobile.md`: PH55 and PH56 (amended).

## Approach

### Summary

`trees.mjs`, that already reads from a command the names a worktree is asked with, also gives the branches a command makes. `memberOf` keeps the last one of the steps that did not fail. The two windows draw it.

### The approach

- `resources/trees.mjs`: `branchesMade(command)`, over the same words and the same filter as `treeNames`; the start of the command is one pattern with the three verbs.
- `memberOf` keeps, by step id, the branches of a Bash command; a failed step loses them. It also gives the last `cwd` of the transcript whose last part is `agent-` and the start of the id.
- `subagents.team` reads the branch of that folder from `<folder>/.git` (the path of its git data) and its `HEAD`: two small files, no process.
- `Face` of the Mac's `Team.tsx` becomes `State`: the icons `working` (with `spin`), `done` and `stopped`, as `StateLabel` has them.
- `Branch`, one small piece, with the icon `worktree` and the words for a screen reader, in the card and on the phone.

### Alternatives it beat

| Considered | Why it lost |
|---|---|
| `git worktree list` for each team | a process every 2 seconds, and it does not say who made a branch |
| `gitBranch` of the transcript | it is the work's, whatever the subagent does |
| The names the hook keeps (W1692) | they are of the session, not of each subagent |

### Risks

- A branch made and deleted is still shown: it is what it made, and the row is of its past.
- A long name pushes the text: it is cut to a third of the row, and whole as its title.

### Validation and rollback

The proofs above, red first; the app driven with one subagent of each kind, light and dark, and the phone at 390 px. Rollback: revert the request.

## Review findings

- should-fix · sometimes · sticks: a long branch was never cut on the Mac and squeezed the row. Fixed: its column may shrink. Seen in the real app.
- should-fix · sometimes · sticks: text that quotes a git command was told as a branch. Fixed: heredocs, comments and quotes start no command.
- nit · rare · sticks: words read on into a comment. Fixed.
- nit · rare · sticks: `--create=name` and `-bname` gave none. Fixed.

## Checklist

- [x] Main tells the branch · Closes: W1707, W1522
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (20/20), subagents.ts 92.3% (12/13), team.ts 100.0% (62/62), worktrees.ts 95.2% (20/21), Team.tsx 100.0% (23/23), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] The card and the tab · waits on box 1 · Closes: W1524, W1526
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (20/20), subagents.ts 92.3% (12/13), team.ts 100.0% (62/62), worktrees.ts 95.2% (20/21), Team.tsx 100.0% (23/23), Team.tsx 100.0% (5/5); survivors justified in the allowlist
- [x] The phone, and the user map · waits on box 1 · Closes: PH55, PH56
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: ops.ts 100.0% (20/20), subagents.ts 92.3% (12/13), team.ts 100.0% (62/62), worktrees.ts 95.2% (20/21), Team.tsx 100.0% (23/23), Team.tsx 100.0% (5/5); survivors justified in the allowlist
