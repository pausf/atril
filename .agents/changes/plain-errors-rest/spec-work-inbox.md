# plain-errors-rest — work-inbox

## Verification criteria

- **W654** If the repo list or the start of a work rejects in «Nueva tarea» or «Empezar», then the dialog shall show a `Problem` — «No he podido leer tus repos.» or «Atril no ha podido empezar el trabajo.», then «No he creado el trabajo.» — with «Volver a intentar», which lists the repos again or starts again with the same fields, and under «Ver detalle» the rejection's message without Electron's «Error invoking remote method '<channel>': » prefix nor a leading «Error: » (`rejection`); never the message as the sentence. Ceiling: one test per dialog holds both cases.
  Proof: src/renderer/inbox/owntask.test.ts a rejected call is a problem with a retry
  Proof: src/renderer/inbox/start.test.ts a rejected call is a problem with a retry
- **W655** If the one-click start from Tareas rejects, then Tareas shall show a `Problem` «Atril no ha podido empezar el trabajo.» / «No he creado el trabajo.» with «Volver a intentar», which starts the same task again, and the rejection folded as W654; main's own refusals keep their notice.
  Proof: src/renderer/inbox/inbox.test.ts a rejected quick start is a problem with a retry
