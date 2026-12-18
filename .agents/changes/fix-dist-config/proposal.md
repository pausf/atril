# fix-dist-config

Tracker: none

## Ask (verbatim)

Arreglar `pnpm dist`: hoy no carga `electron-builder.config.cjs` (electron-builder no lo detecta solo) y empaqueta el repo entero dentro de la app (bocetos/, .claude/, .agents/, evals/). Añadir `--config electron-builder.config.cjs` al script `dist` de package.json y un test que falle si el script deja de pasarlo. Sin ejecutar `pnpm dist` ni `pnpm build`. Abre la PR contra main en pausf/atril con su vídeo de prueba (libretto proof record + libretto proof host) en la sección ## Demo; no la fusiones.

## Reading

A bug: something already built (`pnpm dist`, spec workspaces «Packaging») behaves wrong.
- Observed: electron-builder does not pick up `electron-builder.config.cjs`, so its `files: ['out/**', 'package.json']` never applies and the whole repo (bocetos/, .claude/, .agents/, evals/) lands in the app.
- Expected: `pnpm dist` loads the config and packages only `out/**` and `package.json`.
- Cause: the script is `electron-vite build && electron-builder --mac`, with no `--config`.
