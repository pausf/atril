# add-automations

Tracker: none
Queued: 2026-12-18

## The ask, verbatim

> molaria hacer como orca lo de
>
> Automatizaciones · Nueva automatización · Automatizaciones / Ejecuciones · Filtros · Buscar… · Empezar desde una plantilla:
> - Salud del Repositorio — Auditoría de repositorios entre semana: verifique las dependencias, las pruebas fallidas y los cambios abiertos riesgosos todos los días de la semana.
> - Preparación de lanzamiento — Prepare un resumen semanal del riesgo de liberación del estado actual del proyecto.
> - Revisión recurrente — Revisión diaria de cambios: escanee trabajos recientes y mencione los riesgos de corrección, UX y cobertura de pruebas.
> - Mantenimiento — Verificación de cola por hora: busque trabajos atascados, archivos generados obsoletos y validación local fallida.

Pau then said «si» to this minimal version: no new screen, an «Automatizaciones» section inside Avisos; first the two templates that spend no Claude quota — «Salud del repo» (weekdays: tests, lint, outdated dependencies, open PRs with red CI) and «Trabajos atascados» (hourly: agents stopped for long, unpushed branches, orphan worktrees); later, off by default and behind a quota cap (never start above a weekly %, spend shown per run), «Revisión diaria de cambios» (review lenses over what merged yesterday) and «Preparación de lanzamiento» (weekly risk summary). They run only while Atril is open (no launchd), and each run leaves its result as an aviso.

## Reading

Recurring checks Atril runs on its own, Orca-style templates and run history, without breaking the no-automatic-quota rule: Claude-backed templates are opt-in and capped.
