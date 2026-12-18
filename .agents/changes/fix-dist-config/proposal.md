# fix-dist-config

Tracker: none
Targets: workspaces

## Ask (verbatim)

Arreglar `pnpm dist`: hoy no carga `electron-builder.config.cjs` (electron-builder no lo detecta solo) y empaqueta el repo entero dentro de la app (bocetos/, .claude/, .agents/, evals/). Añadir `--config electron-builder.config.cjs` al script `dist` de package.json y un test que falle si el script deja de pasarlo. Sin ejecutar `pnpm dist` ni `pnpm build`. Abre la PR contra main en pausf/atril con su vídeo de prueba (libretto proof record + libretto proof host) en la sección ## Demo; no la fusiones.

## Reading

A bug: something already built (`pnpm dist`, spec workspaces «Packaging») behaves wrong.
- Observed: electron-builder does not pick up `electron-builder.config.cjs`, so its `files: ['out/**', 'package.json']` never applies and the whole repo (bocetos/, .claude/, .agents/, evals/) lands in the app.
- Expected: `pnpm dist` loads the config and packages only `out/**` and `package.json`.
- Cause: the script is `electron-vite build && electron-builder --mac`, with no `--config`.

## Decision log

### Session 2026-12-18
- Q: Where does the proof live: a new test file or the existing packaging test? → A: the existing `src/main/packaging.test.ts` — its last assertion already pins the old script string, so it is amended, not duplicated (assumed). If wrong: move the case to a new file; nothing else changes.
- Q: Pin the whole script string, or only that `--config electron-builder.config.cjs` is present? → A: only the flag with its value, so a later `--arm64` or reordering does not fail it (assumed). If wrong: tighten to the exact string.
- Q: Prove the packed file list by running `pnpm dist`? → A: no, the ask forbids `pnpm dist` and `pnpm build`; the config's `files` is already pinned by the existing test and the missing link is only the flag (assumed).

## Outcomes

- `pnpm dist` hands `electron-builder.config.cjs` to electron-builder, so its `files` (`out/**`, `package.json`) decide what is packed, and `bocetos/`, `.claude/`, `.agents/` and `evals/` stay out of the app.
- A later edit that drops the flag turns `pnpm test` red.

## Scope boundaries

In: the `dist` script in `package.json`; the `packaging` test that pins it.
Out, named:
- Running `pnpm dist` or `pnpm build` (the ask and CLAUDE.md forbid it).
- Changing `electron-builder.config.cjs`, signing, targets or `files`.
- Inspecting a built `.app`/asar: nobody builds in this change.
- Renaming the config to a name electron-builder detects on its own (`electron-builder.yml` was rejected earlier for the ad-hoc identity fallback).

## Constraints

- Config stays `.cjs` (the identity falls back to ad-hoc in JS).
- Flag spelled `--config electron-builder.config.cjs`, relative to the repo root where `pnpm dist` runs.
- Gates before commit: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test`.

## Prior decisions

- 2026-11-10 package-and-sign: config in `electron-builder.config.cjs`, `dist` = `electron-vite build && electron-builder --mac`. That decision assumed electron-builder would find a `.cjs` config on its own; the ask reports it does not (not re-run here: building is forbidden), so the config never loaded. This change amends the script, not the decision to use `.cjs`.
- The three Decision-log answers above are all **assumed**; each names what changes if wrong.

## Task breakdown

- Pin the flag in the packaging test (red first).
- Add the flag to the `dist` script.

## Verification criteria

- **W1127** When `pnpm dist` runs, the `dist` script shall pass `--config electron-builder.config.cjs` to electron-builder, so the config's `files` list is the one applied.
  Proof: src/main/packaging.test.ts the packaging config asks for a signed arm64 app
