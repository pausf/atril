# lock-atril-worktrees

Tracker: none

## The ask, verbatim

> mira las cosas nueva de libretto para meterlo en atril

Started 22 Dec with:

> vale pues sigue hacia delante pero ten en cuenta esto [the BettaTech «Software Factory» notes: critical rules as deterministic code, not Markdown]

## Reading

Libretto's `record-work` (route-worktrees-through-orca, 18 Dec, `skills/record-work/forge.md` «Then remove the worktrees the push made safe») now removes, after a confirmed push, every linked worktree whose branch is clean and fully contained in the pushed branch. An agent pushing from one Atril work can remove another Atril work's folder (a stacked work, or an MR under review) while its tmux session still runs there. Atril should `git worktree lock` the worktrees it creates, so `git worktree remove` refuses them, and unlock them in its own cleanup (merged-cleanup) before removing.
