# add-automations

Tracker: none
Queued: 2026-12-18

## The ask, verbatim

> molaria hacer […] lo de
>
> Automatizaciones · Nueva automatización · Automatizaciones / Ejecuciones · Filtros · Buscar… · Empezar desde una plantilla:
> - Salud del Repositorio — Auditoría de repositorios entre semana: verifique las dependencias, las pruebas fallidas y los cambios abiertos riesgosos todos los días de la semana.
> - Preparación de lanzamiento — Prepare un resumen semanal del riesgo de liberación del estado actual del proyecto.
> - Revisión recurrente — Revisión diaria de cambios: escanee trabajos recientes y mencione los riesgos de corrección, UX y cobertura de pruebas.
> - Mantenimiento — Verificación de cola por hora: busque trabajos atascados, archivos generados obsoletos y validación local fallida.

Pau then said «si» to this minimal version: no new screen, an «Automatizaciones» section inside Avisos; first the two templates that spend no Claude quota — «Salud del repo» (weekdays: tests, lint, outdated dependencies, open PRs with red CI) and «Trabajos atascados» (hourly: agents stopped for long, unpushed branches, orphan worktrees); later, off by default and behind a quota cap (never start above a weekly %, spend shown per run), «Revisión diaria de cambios» (review lenses over what merged yesterday) and «Preparación de lanzamiento» (weekly risk summary). They run only while Atril is open (no launchd), and each run leaves its result as an aviso.

Asked again on 2026-12-24, after agreeing to every proposal: «automatizaciones tb».

## Reading

An «Automations» screen in the rail, with two tabs: the automations and their runs. It replaces the «no new screen» of the
18 December version (assumed, from the second ask).

- One automation is: what to do, in which project, when (every hour, weekdays, one day a week, or after an event: a merged
  MR, a red CI), and what to do with the result (only tell, or leave a task ready to start).
- Two kinds, always told apart on the row. **Free**: fixed commands Atril runs, no Claude call («Repo health», «Stuck
  works»). **Uses your plan**: an agent does it in its own worktree («Daily review», «Release summary», or a saved ask).
- The ones that use the plan are off until the person turns each on, and stop above a weekly % the person sets; every run
  shows what it spent. That switch is the consent the no-automatic-calls rule needs.
- Runs: when, how long, result, spend; filters by project and by failed; a run opens what it produced.
- They run while Atril is open. A run missed meanwhile happens once on opening, never several in a row.
- They never merge, push to a main branch or publish: at most they leave a task.
- `saved-asks` is the same thing without a «when»: one store for both. OpenBot's routines stay in «Bots».
