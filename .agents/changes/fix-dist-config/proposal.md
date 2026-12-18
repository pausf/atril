# fix-dist-config

Tracker: none
Targets: workspaces
Durable decisions: none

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
- Q: Fork — pass the config by flag, rename it to a name electron-builder detects, or move it into package.json `build`? → A: the flag, as the ask says (assumed). If wrong: renaming to `electron-builder.config.js`-style detected name would need the identity fallback re-proved; `build` in package.json loses the JS fallback.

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

## Approach

### Summary

Add `--config electron-builder.config.cjs` to the `dist` script and make the packaging test pin it.

### Technical context

pnpm scripts in `package.json`; electron-builder 26.18.0; vitest in `src/main/packaging.test.ts`. Blast radius: 2 files (`package.json`, `src/main/packaging.test.ts`) plus this change folder. Gates: typecheck, lint, test.

### The approach

Red first: replace the last assertion of the packaging test (`scripts.dist` equals the old string) with one that the script matches `/electron-builder\b.*--config electron-builder\.config\.cjs/` and still starts `electron-vite build`; run it, see it fail. Then edit the script to `electron-vite build && electron-builder --mac --config electron-builder.config.cjs`; see it green.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Rename the config to an auto-detected name | the `.cjs` name was chosen so the identity falls back to ad-hoc in JS; a rename changes the file the whole packaging spec cites |
| `build` key in package.json | JSON cannot express the ad-hoc fallback |

### Risks

| Risk | Mitigation |
|---|---|
| The flag is present but the path is wrong | the test loads the same path the script names (`electron-builder.config.cjs` at the repo root, already read by `loadConfig`) |
| The real packed file list is never observed | not mitigated here: building is forbidden; the person's next `pnpm dist` is the check, reported as untested |

### Validation and rollback

`pnpm -s test` on `packaging.test.ts`; the amended assertion must be seen red against the old script before the edit. One revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [ ] the packaging test pins `--config electron-builder.config.cjs` (seen red), and the `dist` script passes it (green) · Closes: W1127
