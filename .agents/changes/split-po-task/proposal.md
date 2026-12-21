# split-po-task

Tracker: none
Queued: 2026-12-21

## The ask, verbatim

> los puntos que em gusta, se olvida del plan y pasa a la spec, la spec se sube en el jira por ejemplo si cal, luego la tarea de puee romper en diferente branch y worktrees y escribirlo ene l jira tb la separcion de tareas

> las tareas que tiene que crear es por ejemplo si a mi el po me pasa un task tengo que hacer la tareas tecnicas y mirar si lo que me pide se tiene que dividir en sub tarea lo pillas?

## Reading

Technical refinement of a PO's task. A product owner hands over a Jira task (the what, in product terms). Today the developer turns it into technical work by hand: decides whether it is one piece or must be split, and if split, creates the technical sub-tasks in Jira. Atril should do that step with him, at spec time:

1. Read the PO's task (W766 start from Jira), ask what is unclear (refine-request W208 already asks).
2. Decide one task or several, by Libretto's own rule (write-tasks, vertical-slices): a piece is separate only if it could merge and deploy on its own; pieces that only make sense together stay one task.
3. Propose the technical sub-tasks (title + what it closes + its criteria), the person edits and approves; only then Atril creates them in Jira under the PO's task. Nothing reaches Jira unapproved.
4. Each approved sub-task becomes its own Atril work (branch + worktree, stacked when one builds on another), one PR each.

The Jira write (step 3) is the core; the branches (step 4) follow from it. Stacked, one at a time, not parallel (assumed): the video's warning that parallel feature work loses visibility, and Atril's goal of three tasks at once without losing focus. Builds on spec-to-jira (same Jira write path). From BettaTech's «Software Factory» video (19 Dec).

## Review against the video (21 Dec)

Human in the loop, kept on purpose:
- The cut. Atril proposes it; the person approves or edits it before anything reaches Jira. The cut is a product and architecture judgment, and Jira is read by others (the PO): an outward write.
- Stacked, one work at a time, by default. Parallel only for independent fixes (the video's own exception), later and opt-in.

Automatic: proposing the cut, creating the approved sub-tasks, opening each work, running every check below.

Deterministic checks (code, not prose) before a sub-task or its PR counts as done:
1. The split loses nothing: every criterion of the PO's task lands in exactly one sub-task, and no sub-task has zero criteria. Checked on the proposal, before the Jira write.
2. «Merges on its own» is proved, not claimed: each stacked branch runs the full gates by itself, on top of its base only.
3. The proof proves: the sub-task's new tests fail on the base branch and pass on its branch (run both, mechanically). A test green on both proves nothing.
4. Mutation ≥ 80 % on the files that PR changes (Atril's existing gate).
5. Each PR names its Jira sub-task; the guard refuses the request otherwise, like the missing `## Demo`.
