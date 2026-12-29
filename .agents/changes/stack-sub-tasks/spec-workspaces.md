# stack-sub-tasks · workspaces

Targets: workspaces

## Verification criteria

- **W300** (amended) When a new work (not `existing`, not a review) opens in a worktree of a repo that has a remote named `origin`, main shall run `git fetch origin` with a 15 s timeout and create the branch with `--no-track` from `origin`'s default ref — the target of `refs/remotes/origin/HEAD`, else `refs/remotes/origin/main`, else `refs/remotes/origin/master` — recording that commit as `baseCommit` and the ref's short name (`origin/main`) as `baseRef`; when a local branch of that name already exists it is reused instead of created (W1180), with the same fetch, `baseCommit` and `baseRef`; the person's checkout keeps its branch and HEAD. A new branch stacked on another (W1760) is the exception: no fetch, and its base is that branch.
  Proof: src/main/workspaces.test.ts a new work branches from origin's default branch, not the local checkout
- **W301** (amended) When a new work opens in place (W7), main shall do W300's fetch and switch the person's copy with `git switch --no-track -c <branch> <ref>` from the same default ref, recording the same `baseCommit` and `baseRef`; a branch that already exists locally is switched to as it is, with its HEAD as `baseCommit` and no `baseRef`; a new branch stacked on another (W1760) is created from that one with no fetch.
  Proof: src/main/workspaces.test.ts an in-place new work starts from origin's default branch
- **W306** (amended) When a `merged` notice is added and W187's rule matches it to a work, main shall set `merged: true` on that work's record unless the record has `on`; a `closed` notice or a notice with no match changes no record. Ceiling: a stacked work squash-merged into the default branch is never marked; the person closes it.
  Proof: src/main/workspaces.test.ts a merged notice marks its work merged and nothing else
- **W1760** When `openWorktree` is given the key and local branch to sit on and makes a new branch, it shall create it from that branch and record `refs/heads/<branch>` as `baseRef`, its commit as `baseCommit` and `on: { key, branch }`; a branch reused (W1180) or one with nothing to sit on gets no `on`. Ceiling: one test holds a case per clause.
  Proof: src/main/workspaces.test.ts a work sits on another work's branch
- **W1761** W307 shall keep comparing a work that has `on` with the default ref, never with its `baseRef`: one merged only into the branch below stays unmarked, and one whose commits reached the default ref is marked. Ceiling: one test holds a case per clause.
  Proof: src/main/workspaces.test.ts a stacked work is merged only when it reaches the main branch
- **W1763** When a work that has `on` no longer has its `baseCommit` in its history, and what it shares with the branch below is already in the default branch (or that branch is gone), Atril shall read it without `on`, with the default ref as `baseRef` and their merge-base as `baseCommit`: the row, the header, W303, W304 and W306 treat it as a work of the default branch. It is worked out from git each time it changes and never stored; a git that fails changes nothing. Ceiling: a branch below that reached main by a merge commit keeps the work «on» it; a repo with no `origin` default ref never detaches.
  Proof: src/main/workspaces.test.ts a work rebased onto main stops saying it sits on top
- **W1762** Under the header of a work, in chat and terminal, Atril shall show «On top of {key}» («Encima de {key}») when its record has `on`, and «Next: {key} {title}» («Ahora: {key} {title}») with «Start» («Empezar») when the task list marks a next one after this work (I59); «Start» shall do what Tareas' does, and nothing shall start without it. When the agent of a work with a task key turns `done`, the window shall read the task list again. Ceiling: one test holds a case per clause; a work finished any other way is offered at the list's next reading.
  Proof: src/renderer/components/workspace.test.tsx a work says what it sits on and offers the next one
- **W1766** The works main lists shall carry `on`, and the tasks it lists `on` and `next`, so MCP's `list_works` and `list_tasks` give them with no new channel or tool.
  Proof: src/main/jira/stack.test.ts the tasks carry what they sit on and which one is next
