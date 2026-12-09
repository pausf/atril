# nextup-one-line · work-inbox

Targets: work-inbox

## Verification criteria

- **I9** (amended) While a workspace record carries a task's key as `jiraKey`, or — when none does — a record's branch, taken after its last `/` and compared ignoring case, is the key, the key followed by one letter A–Z (I10's suffix) or the key followed by `-` and anything, the inbox shall link the task to that record (the first such record in `workspaces.json`'s order) instead of Start, also after a restart; a branch whose segment continues the key with a digit (`PF-10` for `PF-1`) shall not link. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/inbox.test.ts task with a workspace shows it instead of start
- **W764** While a Tareas row's task is linked to a workspace (I9), the row shall offer «Ir al trabajo ▸», named «Ir al trabajo de {key}», which opens that workspace, and no «Empezar ▸»; a row with no link shall offer «Empezar ▸» and no «Ir al trabajo ▸». This holds in every section. Ceiling: the test covers «Por empezar», «En curso» and «En revisión y despliegue»; board columns and «Fuera del tablero» draw the same row.
  Proof: src/renderer/inbox/inbox.test.ts a task with a work offers to go to it in every section
- **W765** A Tareas row shall show its Jira status as a pill only when its section is neither «Por empezar» (`todo`) nor «En curso» (`doing`) and the status differs from the section's title once both are trimmed, lower-cased and stripped of accents; the type pill stays in every row.
  Proof: src/renderer/inbox/inbox.test.ts a row shows its status only where the section does not say it
- **W766** The Start dialog's «Lanza» line shall show exactly `/libretto:libretto-flow <KEY>`, or `/libretto:libretto-attacca <KEY>` while Automático is chosen, built in main by the prompt the start sends; it shall hold no `claude`, flag or path, whatever the repo, model, effort or lessons file. Ceiling: one test holds a case per clause.
  Proof: src/main/jira/start.test.ts the shown command is the libretto command alone
- **I15** (amended) While no board is picked, the Tareas screen shall keep the status-category groups and show «Elige tu tablero para ver sus columnas.» followed by a button «Abrir Ajustes» that opens Ajustes.
  Proof: src/renderer/inbox/inbox.test.ts no board keeps the status groups and asks to pick one
