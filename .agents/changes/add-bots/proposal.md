# add-bots

Tracker: none
Queued: 2026-12-24

## The ask, verbatim

> molaria agregar na seccion de bots que esos bots los puedas personalizar para qu ecada uno tenga una personalidad , por ejemplo bot de sistema y que vaya mirando los pods de kubes y te mande notificacion etc.. coges la idea si no mira en internet que son lso bots , dots, muse etc...

It takes in `add-automations`, queued on 2026-12-18, a bot being an automation with a name and a voice:

> molaria hacer […] lo de
>
> Automatizaciones · Nueva automatización · Automatizaciones / Ejecuciones · Filtros · Buscar… · Empezar desde una plantilla:
> - Salud del Repositorio — Auditoría de repositorios entre semana: verifique las dependencias, las pruebas fallidas y los cambios abiertos riesgosos todos los días de la semana.
> - Preparación de lanzamiento — Prepare un resumen semanal del riesgo de liberación del estado actual del proyecto.
> - Revisión recurrente — Revisión diaria de cambios: escanee trabajos recientes y mencione los riesgos de corrección, UX y cobertura de pruebas.
> - Mantenimiento — Verificación de cola por hora: busque trabajos atascados, archivos generados obsoletos y validación local fallida.

Pau then said «si» to this minimal version: no new screen, an «Automatizaciones» section inside Avisos; first the two templates that spend no Claude quota — «Salud del repo» (weekdays: tests, lint, outdated dependencies, open PRs with red CI) and «Trabajos atascados» (hourly: agents stopped for long, unpushed branches, orphan worktrees); later, off by default and behind a quota cap (never start above a weekly %, spend shown per run), «Revisión diaria de cambios» (review lenses over what merged yesterday) and «Preparación de lanzamiento» (weekly risk summary). They run only while Atril is open (no launchd), and each run leaves its result as an aviso.

## Reading

A «Bots» section: each bot has a name, a face, a personality, one thing it watches, how often, and when to notify.
It opens with templates: «Sistema» (Kubernetes pods), «Salud del repo» and «Trabajos atascados».

To settle in the contract, with the reading taken so far (assumed):

- The watching is a fixed command run by Atril, with no Claude call. Claude is called only on a press («Explícamelo») or, if the person turns it on per bot, when something changes, under a quota cap.
- The personality writes the notice from templates when Claude is not called, so it costs nothing.
- A bot only reads. The Kubernetes one runs `kubectl get` on the context and namespace the person picks, never the current context by default, and never `exec`, `delete` or `apply`.
- It notifies when something changes (a pod starts failing, or recovers), not on every round.
- Bots run while Atril is open; each round leaves its result, and what matters goes to Avisos and the Mac.

Added on 2026-12-24:

> en los vatares del bot posibilidades de crear la imagend el bot

> eso bots sirven como automatizaciones de vigilar pods, datadog si ven cosas raras etc

- The face is picked, assembled from parts, drawn by Claude from a description (only on press) or uploaded (PNG, JPG, WebP; kept on this Mac). A drawn SVG is shown as an image, never put in the page as markup.
- «Datadog» joins the templates: monitors, errors and latency, through its API with a read-only key kept where the other tokens live, only in main.
- Each bot has a rule in plain words («Avisa si…») and what it does then: notify, or notify and leave a task ready to start. Neither calls Claude.
- The bots live in a section of the sidebar, under the projects.

Seen elsewhere: OpenAI's Dots and Meta's Muse work with the app closed, report when something changes and ask before acting; Lens's agents read a plain-language list of what to check on a timer.
