# slices-as-branches

Tracker: none
Queued: 2026-12-21

## The ask, verbatim

> los puntos que em gusta, se olvida del plan y pasa a la spec, la spec se sube en el jira por ejemplo si cal, luego la tarea de puee romper en diferente branch y worktrees y escribirlo ene l jira tb la separcion de tareas

## Reading

Libretto's write-tasks already cuts a change into boxes that could each merge on their own (vertical-slices). Atril could open each box as its own stacked branch and worktree (`feat/<change>-1`, `-2`…), one PR per box, and record the split in Jira as sub-tasks of the task. Stacked and one at a time, not parallel (assumed): the video's own warning is that parallel feature work loses visibility, and Atril's goal is three tasks at once without losing focus, not one task in ten pieces. Depends on spec-to-jira for the Jira half.
