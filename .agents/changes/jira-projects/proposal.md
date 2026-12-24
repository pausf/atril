# jira-projects

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> las tareas del jira como sabremos a que proyecto va cada una

## Reading

Today «Start» remembers the repo by Jira project and first component (`memoryKey`, `src/main/jira/start.ts`), but only
once a task has been started, and the Tasks screen does not show it.

- Every row of Tasks shows its project, or «¿De qué proyecto es?» when it is not known; «Start» waits for it.
- Choosing it once places every task of the same Jira project and component, and says how many it placed.
- Changing one already placed moves only that task.
- Tasks filters by project and by «Sin proyecto».
- Nothing is guessed from the text and Claude is not called (assumed).
