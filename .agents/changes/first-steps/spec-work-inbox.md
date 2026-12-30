# work-inbox

Targets: work-inbox

## Outcomes

- A task that needs a project opens one without losing what was written.

## Scope boundaries

In: the task's dialog with no repo. Out: the dialog coming back by itself after a clone.

## Constraints

- None beyond the ones of `proposal.md`.

## Prior decisions

- The ones of `proposal.md`.

## Task breakdown

- A task without projects.

## Verification criteria

- **I25** (amended) If no repo is registered, then the dialog shall say «Una tarea necesita un proyecto.» and offer «Abrir proyecto», which closes it and opens W1548's dialog, and Empezar shall be disabled; when a folder is added there, the task's dialog shall come back with that repo chosen and with its text, the branch if the person wrote it, what must stay fixed and its questions as they were; closed without adding one, or cloning, it shall not come back, and the next «Nueva tarea» shall hold what was written, until a task's dialog closes. Ceiling: one test holds a case per clause.
  Proof: src/renderer/inbox/owntask.test.ts own task needs a repo
