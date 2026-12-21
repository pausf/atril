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
