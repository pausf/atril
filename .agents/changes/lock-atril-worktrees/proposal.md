# lock-atril-worktrees

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> mira las cosas nueva de libretto para meterlo en atril

Started 22 Dec with:

> vale pues sigue hacia delante pero ten en cuenta esto [the BettaTech «Software Factory» notes: critical rules as deterministic code, not Markdown]

## Reading

Libretto's `record-work` (route-worktrees-through-orca, 18 Dec, `skills/record-work/forge.md` «Then remove the worktrees the push made safe») now removes, after a confirmed push, every linked worktree whose branch is clean and fully contained in the pushed branch. An agent pushing from one Atril work can remove another Atril work's folder (a stacked work, or an MR under review) while its tmux session still runs there. Atril should `git worktree lock` the worktrees it creates, so `git worktree remove` refuses them, and unlock them in its own cleanup (merged-cleanup) before removing.

Not a bug: nothing Atril built misbehaves today; this protects its folders from a tool that arrived later.

## Decision log

### Session 2026-12-22
- Q: lock at `git worktree add` (`--lock`), or with a second `git worktree lock` after it? → A: `--lock --reason atril` on the add itself: no window where the folder exists unlocked (assumed)
- Q: lock works opened before this change? → A: yes, once at start, for every recorded worktree or review work whose folder exists; old data is fixed, never left to «close and reopen» (assumed; Pau's «fix, don't sidestep»)
- Q: a close git refuses after the unlock — leave it unlocked? → A: lock it again, so a failed close never leaves the folder unprotected (assumed)
- Q: show the lock anywhere in the UI? → A: no; it is git's business, and `git worktree list` already says «locked» (assumed)
- Q: does «review» mean `mode: 'review'` records? → A: no; those run in the repo's root with no add (W90), so only `worktree` records are locked; an MR opened as its own worktree is one of those (assumed, cold review finding 1)
- Q: forgetting a work whose folder still exists — unlock it? → A: yes, always: a forgotten folder is the person's again, as before this change, never locked forever with no record (assumed, cold review finding 4)
- Q: the start-up lock pass and the start-up merged sweep — order? → A: the pass first, then the first sweep, chained in `createClosing` (assumed, cold review)
- Q: the stop before code → A: carried into phase 6 by /libretto-attacca; the fresh reader's findings acted on are listed under its review below (assumed)

## Outcomes

- A folder Atril opens for a work in its own worktree (a new branch, or an MR opened as a worktree) is locked in git, reason `atril`, from the moment it exists. `git worktree remove` without `-f -f` — what Libretto's `worktree-cleanup` runs after a push — refuses it, so another agent's cleanup cannot take a running work's folder.
- Closing a work («Cerrar trabajo», and the merged-work cleanup that goes through it) unlocks the folder, then removes it as today. If git refuses the removal, the folder is locked again.
- Forgetting a broken work (W133) unlocks its entry, whether or not the folder is still there, before `git worktree prune`, so its branch opens again; W133 is amended to allow that one git call.
- When opening fails after the folder was made, the undo still removes it.
- On start, before the first merged-work sweep, every `worktree` work Atril recorded whose folder still exists is locked; works opened before this change are covered.

## Scope boundaries

In: the add, close, forget and undo paths in `src/main/workspaces.ts`; one start-up pass.

Out:
- worktrees Atril did not make — they are never locked or unlocked by it;
- in-place and review works: both run in the main checkout, which cannot be locked and Libretto never removes;
- any UI for the lock;
- changing Libretto's `worktree-cleanup`: it already refuses locked folders.

## Constraints

- git ≥ 2.35 for `worktree add --lock --reason` (Atril's doctor already requires a working git; this Mac has 2.49).
- `git worktree remove` on a locked folder needs `-f -f`, which Atril never passes; `git worktree prune` skips locked entries. Both are why every removal path unlocks first.
- Atril runs git with its default English messages; «already locked» and «not locked» are git's wording.

## Prior decisions

- 2026-12-22 · Atril locks every worktree it creates, reason `atril`, and only Atril's own close, forget and undo unlock it. Another tool's cleanup cannot remove a running work. (assumed — if wrong: drop `--lock` from the add and the start-up pass; nothing else depends on it)
- 2026-12-22 · Works recorded before the lock are locked at start, once per launch, never by asking the person to close and reopen them. (assumed — if wrong: remove `lockWorks` from start-up; old works stay unprotected)

## Task breakdown

- a new work's folder is locked; closing, forgetting and undoing unlock first; a refused close re-locks
- works opened before the change are locked at start

## Verification criteria

- **W1416** When Atril opens a work in its own worktree, the folder shall be locked with reason `atril` by the same `git worktree add`, so that `git worktree remove <folder>` exits non-zero and the folder stays.
  Proof: src/main/workspaces.test.ts a new work's folder is locked so a plain remove refuses it
- **W1417** When Atril closes a worktree work, it shall unlock the folder before removing it; if git then refuses the removal, Atril shall lock it again with reason `atril`. Ceiling: one test drives both halves through one close, a clean one and one git refuses.
  Proof: src/main/workspaces.test.ts closing unlocks, and a refused close stays locked
- **W1418** When Atril forgets a worktree work, it shall run `git worktree unlock <folder>` before `git worktree prune`, so that with the folder gone the branch opens again in a new work.
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git
- **W1419** If opening a worktree work fails after its folder was added, then the undo shall unlock and remove that folder, leaving no folder and no worktree entry.
  Proof: src/main/workspaces.test.ts a failed prepare removes the locked folder
- **W1420** When Atril starts, it shall lock, before its first merged-work sweep, every recorded `worktree` work whose folder exists.
  Proof: src/main/cleanup.test.ts works opened before the lock are locked at start
- **W1421** When Atril locks works at start, it shall run no git command for an in-place or review record, and shall leave a worktree it has no record of unlocked.
  Proof: src/main/workspaces.test.ts the start lock leaves other folders alone
- **W133** (amended) When forgetting a workspace is asked by id, Atril shall end its tmux session, drop its record and Atril's own files for it by session name (as W60, W65 and W92) — never the work's folder —, run no git command other than `git worktree unlock <folder>` then `git worktree prune` in the repo for a worktree record, and write no history line; an unknown id answers «Ese trabajo ya no existe».
  Proof: src/main/workspaces.test.ts forgetting a broken work runs no git

## Approach

### Summary

Four git calls added in `src/main/workspaces.ts` and one start-up pass: `--lock --reason atril` on the add, `worktree unlock` before each of Atril's own removals, a re-lock when a close is refused, and `lockWorks` at start for older works.

### Technical context

Electron main, TypeScript, git through the injectable `Runner` (`src/main/run.ts`). Tests in `src/main/workspaces.test.ts` run real git in a temp `ATRIL_HOME` with its own tmux socket (`makeRegisteredRepo`); `failing()` there makes one chosen git call fail. Blast radius: `workspaces.ts`, one line in `index.ts`, the test file, `user-map.md` untouched (nothing visible).

### The approach

- `openWorktree`: the worktree add becomes `git -C <repo> worktree add --lock --reason atril …where`. Review works (W90) run in the repo's root and make no add, so nothing changes for them.
- `undo` (worktree mode): `git worktree unlock <path>` then the existing `remove --force`. A single `-f` does not override a lock.
- `removeWorkspace`: `git worktree unlock <path>` before `worktree remove <path>` (no `--force`, unchanged). Its result is ignored: an older work may not be locked. If the remove fails, `git worktree lock --reason atril <path>` before returning the same error.
- `forgetWorkspace`: `git worktree unlock <path>` before `prune`, which skips locked entries; always, folder present or not, result ignored.
- `lockWorks(run)`: for each record with `mode === 'worktree'` whose folder exists and whose repo is registered, `git -C <repo> worktree lock --reason atril <path>`; any refusal («already locked») is ignored. `createClosing` runs it, then its first sweep: `void lockWorks(run).then(() => sweep())`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| a separate `git worktree lock` after the add | a window where the folder exists unlocked, and one more failure path to undo |
| teaching Libretto's cleanup to skip Atril's folders | Atril would depend on a convention in another project; git's lock is the native mechanism the cleanup already honours |
| locking old works when they are next listed | a side effect inside a read, run on every refresh |

### Risks

| Risk | Caught by |
|---|---|
| a removal path forgets to unlock and a close fails «locked» | W1417, W1418, W1419 each drive a locked folder through its path with real git |
| `unlock` by path fails once the folder is gone | W1418 forgets with the folder deleted |
| a person pressing «Cerrar trabajo» in the milliseconds the start pass runs: close unlocks, the pass locks, the remove is refused | not caught; the refusal re-locks and says so, and the next close works (accepted: a window of one git call per work, once per launch) |
| a git older than 2.35 rejects `--reason` | not caught; Atril's doctor checks git runs, not its version (accepted: macOS ships 2.39+) |

### Validation and rollback

Real-git tests, each forced red before believed: removing `--lock` turns W1416 red; removing the unlock in close turns W1417 red. `pnpm check`, `pnpm mutate` on `workspaces.ts`. Rollback: revert; locked folders left behind are unlocked with `git worktree unlock`, and only block other tools' plain removes.

### Complexity deliberately kept

The re-lock after a refused close: without it, one failed close leaves the folder as exposed as before this change.

## Checklist

- [x] lock on open; unlock in close, forget and undo; re-lock on a refused close · Closes: W1416, W1417, W1418, W1419, W133
  Evidence: pnpm check green; W1416–W1419 tests red first, then green; the unlocks in close and undo removed by hand turn W1417 and W1419 red · Mutation: 100% (77/77, floor 80) workspaces.ts, no survivor (three killed by tests: the review undo, a gone folder, a gone repo)
- [x] lock works recorded before the change, once at start, before the first sweep · waits on box 1 · Closes: W1420, W1421
  Evidence: W1420 red with the sweep before the lock pass, W1421 red with review records locked; both green · Mutation: 100% (1/1, floor 80) cleanup.ts, no survivor. Ceiling: W1420's test catches the reversed order, not the two run unchained (the lock pass wins that race in the test)
