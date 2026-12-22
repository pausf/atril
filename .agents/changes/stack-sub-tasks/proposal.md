# stack-sub-tasks

Tracker: none
Queued: 2026-12-22

## The ask, verbatim

> luego la tarea de puee romper en diferente branch y worktrees y escribirlo ene l jira tb la separcion de tareas

## Reading

Second half of `split-po-task`, which creates a task's approved sub-tasks in Jira (I35, I36, I38–I40). Here each approved sub-task becomes its own Atril work: a branch and a worktree, stacked when one builds on another, one PR each. Stacked and one at a time by default; parallel only for independent fixes, later and opt-in.

Deterministic checks (code, not prose) before a sub-task or its PR counts as done; the first, that the split loses nothing, is W1434:

2. «Merges on its own» is proved, not claimed: each stacked branch runs the full gates by itself, on top of its base only.
3. The proof proves: the sub-task's new tests fail on the base branch and pass on its branch (run both, mechanically). A test green on both proves nothing.
4. Mutation ≥ 80 % on the files that PR changes (Atril's existing gate).
5. Each PR names its Jira sub-task; the guard refuses the request otherwise, like the missing `## Demo`.
