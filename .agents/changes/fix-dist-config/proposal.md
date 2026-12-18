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
- Q: Pin the whole script string, or only that `--config electron-builder.config.cjs` is present? → A: the whole string, because W98 already pinned `electron-vite build` then `electron-builder` and `--mac`, and a flag-only regex would drop that (assumed; acts on spec-reviewer 2026-12-18). If wrong: loosen to a regex, at the price of leaving `--mac` unpinned.
- Q: Prove the packed file list by running `pnpm dist`? → A: no, the ask forbids `pnpm dist` and `pnpm build`; the test pins the script text and the config's `files` text, never a built app (assumed). The existing test did NOT pin `files` (spec-reviewer found it), so this change adds that assertion. If wrong: someone builds and lists the asar by hand.
- Q: Is W98 amended or does W1127 sit beside it? → A: W98's last clause is amended to the new script string and W1127/W1128 are new (assumed; acts on spec-reviewer). If wrong: two statements about one script.
- Q: Does the PR and its demo belong in the checklist? → A: no, they are phase 8 and the invocation's ask (PR against main, `## Demo` from `libretto proof record` + `libretto proof host`, not merged); the checklist covers the code only (assumed; acts on spec-reviewer).
- Q: Fork — pass the config by flag, rename it to a name electron-builder detects, or move it into package.json `build`? → A: the flag, as the ask says (assumed). If wrong: renaming to `electron-builder.config.js`-style detected name would need the identity fallback re-proved; `build` in package.json loses the JS fallback.

## Outcomes

- The `dist` script hands `electron-builder.config.cjs` to electron-builder, whose `files` (`out/**`, `package.json`) then decide what is packed, so `bocetos/`, `.claude/`, `.agents/` and `evals/` stay out of the app. Proved on text only; the person's next `pnpm dist` is the real check.
- A later edit that drops the flag, or widens `files`, turns `pnpm test` red.

## Scope boundaries

In: the `dist` script in `package.json`; the `packaging` test that pins it and the config's `files`; W98's last clause (amended). `package.json` is claimed by no capability's `Governs:`; left that way (adding it is out of scope).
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
- All Decision-log answers above are **assumed**; each names what changes if wrong.
- Root cause (the `.cjs` name is not auto-detected) rests on the ask and was not observed here.

## Task breakdown

- Pin the exact script and the config's `files` in the packaging test (red first).
- Add the flag to the `dist` script.
- Amend W98's `dist` clause at landing.

## Verification criteria

- **W1127** The `dist` script in `package.json` shall be `electron-vite build && electron-builder --mac --config electron-builder.config.cjs`. (W98's last clause, amended: it said `electron-vite build` then `electron-builder`.)
  Proof: src/main/packaging.test.ts the packaging config asks for a signed arm64 app
- **W1128** The packaging config's `files` shall be exactly `out/**` and `package.json`.
  Proof: src/main/packaging.test.ts the packaging config asks for a signed arm64 app

Ceiling: one case holds W98, W1127 and W1128; it proves the script and config text, never a built app.

## Approach

### Summary

Add `--config electron-builder.config.cjs` to the `dist` script and make the packaging test pin it.

### Technical context

pnpm scripts in `package.json`; electron-builder 26.18.0; vitest in `src/main/packaging.test.ts`. Blast radius: 2 files (`package.json`, `src/main/packaging.test.ts`) plus this change folder. Gates: typecheck, lint, test.

### The approach

Red first: in the packaging test, change the last assertion (`scripts.dist` equals the old string) to the new exact string, and add `expect(config.files).toEqual(['out/**', 'package.json'])`; run it, see the script one fail (the `files` one passes: the config was right, only unloaded). Then edit the script to `electron-vite build && electron-builder --mac --config electron-builder.config.cjs`; see it green.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Rename the config to an auto-detected name | the `.cjs` name was chosen so the identity falls back to ad-hoc in JS; a rename changes the file the whole packaging spec cites |
| `build` key in package.json | JSON cannot express the ad-hoc fallback |

### Risks

| Risk | Mitigation |
|---|---|
| The flag names a wrong path | the exact-string assertion; the same literal `electron-builder.config.cjs` is what `loadConfig` reads |
| The real packed file list is never observed | not mitigated here: building is forbidden; the person's next `pnpm dist` is the check, reported as untested |

### Validation and rollback

`pnpm -s test` on `packaging.test.ts`; the amended assertion must be seen red against the old script before the edit. One revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [ ] the packaging test pins the exact `dist` script and the config's `files` (script assertion seen red), and the script passes `--config` (green) · Closes: W1127, W1128
