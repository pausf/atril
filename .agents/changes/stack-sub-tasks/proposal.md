# stack-sub-tasks

Tracker: none
Targets: work-inbox
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> luego la tarea de puee romper en diferente branch y worktrees y escribirlo ene l jira tb la separcion de tareas

## Reading

Second half of `split-po-task`, which creates a task's approved sub-tasks in Jira (I35, I36, I38–I40). Here each approved sub-task becomes its own Atril work: a branch and a worktree, stacked when one builds on another, one PR each. Stacked and one at a time by default; parallel only for independent fixes, later and opt-in.

Deterministic checks (code, not prose) before a sub-task or its PR counts as done; the first, that the split loses nothing, is W1434:

2. «Merges on its own» is proved, not claimed: each stacked branch runs the full gates by itself, on top of its base only.
3. The proof proves: the sub-task's new tests fail on the base branch and pass on its branch (run both, mechanically). A test green on both proves nothing.
4. Mutation ≥ 80 % on the files that PR changes (Atril's existing gate).
5. Each PR names its Jira sub-task; the guard refuses the request otherwise, like the missing `## Demo`.

First delivery: the order is kept and written in Jira, a sub-task starts on the one below when it builds on it, and the app says so and offers the next one. «The one below» is the piece a work sits on; «the next one» is the piece after.

## Decision log

### Session 2026-12-29

- Q: how is it known that a piece builds on the one below? → A: a box «Builds on the one before», ticked: they go one at a time, and one on top of the other never misses what the one before did; unticking is one press. Claude is not asked (assumed). If wrong: clear by default.
- Q: what says what a work sits on? → A: only its own record, `on: { key, branch }`, written when it really branched from there; the tick is just the wish that decides how a start is made (assumed).
- Q: what is kept of a split? → A: the order of keys and the ticks. No marks of started, merged or closed: a piece has started when a work with its key exists (I9), whoever opened it (assumed).
- Q: what does this delivery leave when the one below moves? → A: nothing: the person asks the agent in the chat. Following it is the next delivery (assumed).
- Q: when is a piece finished? → A: when the Board would put its work in Test or Done (`columnOf`), or its work is closed (W95). So a work that reads `done` with no finished stage and no QA report is not finished, as on the Board (assumed). If wrong: `done` counts too.
- Q: the one below is closed, its request still open? → A: it is still the one below while its branch exists here: the next one sits on it, with its sentence. Only one merged into the default branch, or with its branch gone, makes it start from main (assumed).
- Q: the agent rebased the branch onto main? → A: the record must not lie: when what it started from is no longer in its history and what it shares with the branch below is already in main, it is read as a work of main, worked out from git and never stored (assumed). Comparing the two merge-bases was not used: it fails as soon as main moves on.
- Q: the order cannot be written? → A: the sub-tasks are made and the dialog says Atril could not keep their order (assumed).
- Q: the one below has a work that cannot be sat on (other repo, branch gone) and is not finished? → A: a fourth sentence, «{key} is not finished yet: this one starts from main» (assumed).
- Q: what if it changes between the dialog and «Start»? → A: main decides again with the same function and starts; there is no «look again» answer in a start, and the record says what happened (assumed).
- Q: a request merged into the one below? → A: a stacked work is never marked merged by a notice, only by W307, against main (assumed). If wrong: the notice has to carry the request's target.
- Q: is the order written in Jira? → A: yes, one line at the end of the description; an existing sub-task is never edited, the dialog names the ones that do not say it (assumed).
- Q: does MCP need a tool? → A: no new channel: the lists it already reads carry the fields (assumed).

## Outcomes

- Each approved sub-task starts as its own work; one that builds on the one below starts from its branch, and its size, Changes and new tests are only its own.
- Jira says which sub-task goes on top of which; Tareas and the work say what each work really sits on.
- When one is finished, its work offers the next one.

## Scope boundaries

In: the above, through MCP too.

Out, the next delivery (following the one below): new commits of the one below; «Move onto main» after its merge; marks from forge notices; a request aimed at the wrong branch; saying that the one below was closed without merging. Meanwhile the person asks the agent in the chat.

Out, later: the gates of each branch on its own base; new tests red on the base and green on the branch; mutation per request; a guard on the request (sub-task named, right target); merge order; parallel works; editing the order; editing a sub-task already in Jira; the phone; starting the next one by itself.

## Constraints

- No Claude call, and nothing starts without a press.
- No git that writes beyond the worktree or switch Atril already does; no new IPC channel.
- The window never sends a base branch.

## Prior decisions

- `$ATRIL_HOME/stacks.json`: `{ <task key>: [{ key, onTop }] }`, in order (assumed, 2026-12-29).
- A stacked work is an ordinary work whose `baseRef` is `refs/heads/<the branch below>`, so W303 and W304 measure from it (assumed, 2026-12-29). A rebase onto main is followed (W1763). Ceiling: if the branch below reached main by a merge commit, its commits are in the work and in main, and the work still says «on».

## Task breakdown

- keep the order, write it in Jira and start on the one below
- say what sits on what and offer the next one

## Verification criteria

- **I20** (amended) When the person clicks Empezar on a task that has a project (I41), whose proposed branch is free and for which I58 has no sentence, Atril shall start it without the dialog and without a `--model` flag.
  Proof: src/renderer/nextup.test.ts one click starts a remembered task
- **I21** (amended) When the person ⌥-clicks Empezar, or starts from the palette or «Qué me toca» a task with no project, or the proposed branch is taken, or I58 has a sentence, Atril shall open the Start dialog.
  Proof: src/renderer/nextup.test.ts option click or unknown project opens the dialog
- **I38** (amended) When the window calls `split.create(key, criteria, pieces)`, main shall refuse, sending nothing, a split with any W1434 problem or whose key has not a key's form. Otherwise it shall read the task's project and sub-tasks and the person's `accountId` (`/rest/api/3/myself`), take the project's first issue type with `subtask: true`, and go through the pieces in order: one whose trimmed title is an existing sub-task's is taken as made, with that key, if its description, leaving out I56's line, says the same criteria in any order, read from Jira unless in this run Atril wrote or read those same criteria for it; if it says something else, main shall stop and answer a sentence that names it and asks for another title; any other is created with `parent: { key }`, the title as `summary`, a description that lists its criteria as bullets, followed by I56's line when it has one, and the person as `assignee`. It shall answer `{ created: [{ key, piece }] }`, with `unordered` (I56), whichever way it ends, when there is any. If one fails, it shall stop there and answer `{ created, error, detail?, fix? }` with those already made. A second call for a task whose creating still waits shall send nothing and get that same answer. With no such issue type it shall answer «Este proyecto de Jira no admite subtareas.» and create nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts the approved split is created under the task, once each
- **W766** (amended) The Start dialog's «Lanza» line shall show exactly `/libretto:libretto-flow <KEY>`, or `/libretto:libretto-attacca <KEY>` while Automático is chosen, followed, when the start would be stacked, by I57's sentence on the next line, built in main by the prompt the start sends; it shall hold no `claude`, flag or path, whatever the repo, model, effort or lessons file. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts the shown command is the libretto command alone
  Proof: src/renderer/inbox/start.test.ts the sentence of the command is on its own line, and a typed branch is asked about when its field is left
- **I54** While the split dialog shows pieces, each after the first shall have a checkbox «Builds on the one before» («Se apoya en la anterior»), ticked at first and disabled once the piece is made or while creating; `split.create` shall get it as `onTop`, `false` for the first. While there is more than one piece, one quiet line under the list, which every checkbox is described by, shall say «The ticked ones start from the branch of the one before, without waiting for its merge.» («Las marcadas empiezan desde la rama de la anterior, sin esperar a que se fusione.»). A piece after the first that says no `onTop` is ticked, so MCP's `create_split`, whose pieces take an optional `onTop`, agrees with the dialog.
  Proof: src/renderer/inbox/split.test.ts each piece says if it builds on the one before
  Proof: src/main/mcp/door.test.ts another AI says which pieces build on the one before
  Proof: src/renderer/inbox/split.test.ts one line says what a ticked piece does
- **I55** When `split.create` has sub-tasks confirmed, all or some, main shall merge them into that task's order in `stacks.json` by key: a key already there keeps its place and takes the new `onTop`, a new one goes at the end, none is removed. A file that is not of that shape shall be set aside as `stacks.damaged-<time>.json` and read as empty; when the write fails the answer shall carry `unsaved` and the dialog say «Atril couldn't keep the order of these sub-tasks.» («Atril no ha podido guardar el orden de estas subtareas.»); a file set aside, or one that cannot be read, shall be said on the task list, and shall never stop a start. Setting aside takes its turn with the writes and reads again first. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/stack.test.ts a second split merges the order by key
  Proof: src/main/jira/stack.test.ts two readers of a damaged order set it aside once, and never a good one
  Proof: src/main/jira/split.test.ts the order is written in Jira
  Proof: src/renderer/inbox/split.test.ts it says which sub-tasks Jira has wrong
- **I56** A sub-task whose `onTop` is true and that has one below in I55's order shall have as the last line of its description «Goes on top of {key}.» («Va encima de {key}.», in the app's language) with that one's key. A sub-task taken as made whose last line is not what its `onTop` asks (that line, or for `false` no line of either language) shall be left as it is and its key answered in `unordered`; the dialog shall then say «Jira's order is not right in: {keys}.» («El orden en Jira no ha quedado bien en: {keys}.»). Ceiling: one test holds a case per clause.
  Proof: src/main/jira/split.test.ts the order is written in Jira
  Proof: src/main/jira/split.test.ts what is wrong in Jira is said even when creating stops halfway
  Proof: src/renderer/inbox/split.test.ts it says which sub-tasks Jira has wrong
- **I57** When a task is started, main shall stack it only if it is ticked, the one below in its order has a work (I9) in the same repo that is not `merged`, or a closed one (W95), neither marked `merged` (a closed work's history entry keeps the mark) nor with its tip in the default branch (so one with no commit of its own is not sat on), and that branch is a local branch there; the branch asked for is new; then it shall open the work on it (W1760) and add to the flow's request, on a new line after the command: «This branch is stacked on `{branch}`: open its request into `{branch}`, not into the default branch, and push `{branch}` first if the remote does not have it.» Any other task shall start as before. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts a ticked sub-task starts on the branch below
  Proof: src/main/jira/start.test.ts a sub-task starts from main when the one below is marked merged, whatever git says
  Proof: src/main/jira/start.test.ts an open work below with nothing out of the main branch is not sat on
- **I58** A piece is finished when `columnOf` places its work in `test` or `done`, or it has no work and history (W95) holds its key. Main asks its own `status:list`, `qa:status` and `qa:report` handlers; one that fails finishes nothing. For a ticked piece with one below, main's start proposal shall add to `note`, after any other, one sentence, the first that applies: when the one below is not finished and has no work, «{key} has not started: this one starts from main» («{key} no ha empezado: esta sale de main»); when I57 would stack it and the one below is not finished, «It goes on top of {key}, which is not finished yet» («Va encima de {key}, que aún no está terminada»); when I57 would stack it, «It goes on top of {key}» («Va encima de {key}»); when the one below is not finished, «{key} is not finished yet: this one starts from main» («{key} aún no está terminada: esta sale de main»). Any other task gets no sentence. When the branch field is left holding another value, the dialog shall ask for the proposal again with it (`proposeStart`'s last argument, `branch` in MCP's `propose_start`), and note and command shall say what will happen to that branch: a new name is stacked as I57 says, one already there is not; the note about the proposed name is left out. Nothing is asked while typing, nor when a button of the dialog is pressed, which starts the branch as typed. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/start.test.ts a press on the buttons takes no focus from the branch field
  Proof: src/main/jira/start.test.ts the dialog gets one sentence about the one below
  Proof: src/renderer/inbox/start.test.ts the sentence of the command is on its own line, and a typed branch is asked about when its field is left
  Proof: src/main/jira/start.test.ts a typed branch is told what will happen to it
  Proof: src/main/mcp/door.test.ts another AI asks what a typed branch would do
- **I59** A row of Tareas shall say «on top of {key}» («encima de {key}») when its work's record has `on`; «goes on top of {key}» («irá encima de {key}») when the task has no work, open or closed, is ticked and has one below in its order not marked `merged`, never both; and the grey word «next» («siguiente») when the task is the next one: the first of its order with no work and not closed (W95), provided the one below is finished (I58). No other row shall say anything of the order. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/split.test.ts a row says what its work sits on and which one is next
  Proof: src/renderer/inbox/split.test.ts a row with no work says what it will go on top of
  Proof: src/main/jira/stack.test.ts a sub-task not started says what it will go on top of
  Proof: src/main/jira/stack.test.ts what the Board looks at is asked by the names main answers to

## Approach

### Summary

`src/main/jira/stack.ts` keeps the order and answers what a task sits on and which is next; `start` asks it; `openWorktree` takes the branch below; a row and a line under the header say it.

### Technical context

- `split.ts`: `make` knows the confirmed keys; `readPieces` drops unknown fields, so it reads `onTop`; `mine` becomes what each key was last written or read with.
- `start.ts`: `proposeStart` already has `note`, and `startOrAsk` and `StartDialog` already open and show it: neither changes.
- `openWorktree` (`workspaces.ts`) records `baseRef`, `baseCommit`, and now `on`. `markLanded` compares with `defaultRef`'s ref and never with `baseRef`: unchanged. `markMergedFrom` skips records with `on`.
- `linkedWork` (`jira/inbox.ts`) for «has a work»; `columnOf` over main's own status and QA handlers and `stageOf` (not `flow:get`, which chooses the work the window watches).
- `standing` (`workspaces.ts`) and `baseOf` (`resources/branchsize.mjs`) follow W1763 alike.
- The task list main gives gets `on` and `next: { after, workId? }`; `Workspace.tsx` draws `ws.on` and the `next` that follows it under the header (`.wnotes`), with App's `beginStart` for «Start».
- Files: `src/preload/api.ts`, `i18n-es.ts`; `src/main/jira/stack.ts` (new), `split.ts`, `start.ts`; `src/main/workspaces.ts`, `index.ts`, `mcp/door.ts`; `resources/branchsize.mjs`; `src/renderer/inbox/SplitDialog.tsx`, `TaskRow.tsx`; `src/renderer/components/Workspace.tsx`, `App.tsx`; their tests; `.agents/user-map.md`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| marks of started, merged and closed in `stacks.json` | a second truth that drifts from the works |
| reading the order from Jira | a request per row, and local edits of the text break it |
| Claude says what depends on what | a wider schema for what a tick says |

### Risks

| Risk | What catches it |
|---|---|
| the agent opens its request into main | I57's sentence, in the change document; no guard yet |
| a stacked work squash-merged into main is never marked merged | ceiling of W306: the person closes it |
| the one below gets new commits or is merged | the person, in the chat, until the next delivery |

### Validation and rollback

Tests with a temp `ATRIL_HOME` and real git repos; the real app with the doubles: split, start, finish, start the next one, on video. One revert: `stacks.json` is left unread.

### Complexity deliberately kept

None.

## Checklist

- [x] a split keeps its order, writes it in Jira, and a sub-task starts on the one below · Closes: I20, I21, I38, I54, I55, I56, I57, I58, W766, W300, W301, W306, W1760, W1761, W1763, W1764
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: stage.ts 100.0% (37/37), watch.ts 100.0% (6/6), history.ts 100.0% (6/6), split.ts 100.0% (110/110), stack.ts 99.0% (287/290), start.ts 100.0% (68/68), tools.ts 100.0% (0/0), status.ts 100.0% (3/3), stop.ts 100.0% (2/2), workspaces.ts 97.8% (87/89), App.tsx 98.0% (48/49), Workspace.tsx 100.0% (15/15), SplitDialog.tsx 100.0% (47/47), StartDialog.tsx 100.0% (40/40), TaskRow.tsx 100.0% (21/21); survivors justified in the allowlist
- [x] the app says what each work sits on and offers the next one · Closes: I59, W1762, W1766
  Evidence: gates green in the terminal video; the review's findings seen red · Mutation: stage.ts 100.0% (37/37), watch.ts 100.0% (6/6), history.ts 100.0% (6/6), split.ts 100.0% (110/110), stack.ts 99.0% (287/290), start.ts 100.0% (68/68), tools.ts 100.0% (0/0), status.ts 100.0% (3/3), stop.ts 100.0% (2/2), workspaces.ts 97.8% (87/89), App.tsx 98.0% (48/49), Workspace.tsx 100.0% (15/15), SplitDialog.tsx 100.0% (47/47), StartDialog.tsx 100.0% (40/40), TaskRow.tsx 100.0% (21/21); survivors justified in the allowlist

## Review findings

1. MCP could not stack: `create_split` takes `onTop`, unsaid is ticked in main for both doors.
2. The stacked sentence was not on its own line: the Start dialog's command is `code.launch`.
3. A branch already squash-merged was stacked on: history keeps `merged`, and a marked one is never sat on.
4. `finishedBy` had no proof: tested through `heard()` with the real channel names and `serveQa`.
5. `unordered` was lost when creating stopped halfway: every answer carries it.
6. A stacked work took the change of the one below for its own: W1764.
7. W1763 looked at HEAD: it looks at the work's own branch, in main and in the hook.
8. Setting a damaged order aside raced: it takes its turn with the writes and reads again.
9. «It goes on top of» stayed under another branch name: the dialog hides the note then.
10. An open work below already in main, unmarked, was stacked on: git is asked for it as for a closed one. Ceiling: a repo with no `origin` default ref cannot say.
11. A typed branch lost the note or kept a false sentence: the dialog asks again when the field is left; `propose_start` takes `branch`.
12. «ahora» read as «just now»: «siguiente».
13. A sub-task not started said nothing of the order: «irá encima de {key}».
14. «Encima de {key}» was bare: «Esta rama sale de la de {key}», the key opens that work while it is open.
15. The checkbox did not say what it does: one line under the list.
16. Asking again on leaving the branch field moved the buttons under a press, and the click was lost: pressing them leaves the focus where it was.
