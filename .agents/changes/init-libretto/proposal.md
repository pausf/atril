# init-libretto

Tracker: none (idea «Iniciar Libretto en un repo» ★ in `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the brief:

> A repo with no `.agents/` folder today only says «sin Libretto». Instead it shows an «Iniciar Libretto» button, with a one-line explanation of what that creates. The button runs `libretto init` in that repo on purpose. Use the bundled CLI the app already uses for `libretto wiki` / `libretto land`; find how it is invoked. Afterwards the repo refreshes and shows as having Libretto. A failure is a `Problem`: it says what happened, what it stops, gives a fixing button, and offers «Ver detalle». No Claude calls.

## Reading

A **new behaviour** on a built screen. The Libretto screen (`src/renderer/libretto/Libretto.tsx`, W103, W111) reads each repo with `librettoState` (`src/main/libretto.ts`), which answers `{ none: true }` when the repo has no `.agents/changes/` directory; the screen then shows «Este repo no usa Libretto» and no text box, and the repo's chip reads «sin Libretto».

What `libretto init` does, read in its source (`~/gitrepos/libretto-automata/cmd/libretto/init.go`; the binary on PATH reports v0.44.2, the checkout v0.46.1-9, same `init`) and run in a scratch folder:

- It finds the root with `git rev-parse --show-toplevel`; outside a git repo it exits 1 with «libretto: not a git repository, or git is unavailable: …» on stderr.
- If the root holds a directory `specs/`, `openspec/`, `docs/specs/`, `spec/`, `changes/` or `openspec/changes/`, it writes nothing and exits 1 with «libretto: this project already consolidates elsewhere: specs/ — init bootstraps only the .agents/ layout».
- Otherwise it creates whatever is missing of `.agents/specs/.gitkeep`, `.agents/changes/.gitkeep` and `.agents/lessons.md` (the standard «# Lessons» header), never overwriting anything present, never committing, and prints the root and one «created»/«exists» line per file on stdout; exit 0.

How Atril reaches the CLI: **it does not bundle it.** `resources/libretto/` holds only the plugin (skills, commands, agents, licences; `scripts/bundle-libretto.mjs` copies those from the libretto-automata checkout), and no code in `src/` runs `libretto wiki` or `libretto land`: those are run by hand while landing, from the person's PATH (`~/.local/bin/libretto`, a link into libretto-automata's `bin/`). Main already sets `process.env.PATH` to the login shell's PATH at start, with `~/.local/bin`, `/opt/homebrew/bin` and `/usr/local/bin` always appended (`loginPath`, `src/main/login-path.ts`), so `run('libretto', ['init'], { cwd })` finds the same binary the person's terminal finds, and a Mac without it answers code 127 (spawn ENOENT, `run.ts`).

## Decision log

### Session 2026-12-13
- Q: lane? → A: contract lane: a new main action with three outcomes, a screen change and its Problem (assumed).
- Q: which CLI? → A: `libretto` from the login PATH, as above; Atril bundles no binary and the brief's «the bundled CLI the app already uses» does not exist, so nothing is added to the bundle (assumed). If wrong: a binary copied by `bundle-libretto.mjs` and run by path instead.
- Q: where does the button show? → A: on the Libretto screen, in the picked repo's body, exactly where `{ none: true }` shows today: «Este repo no usa Libretto», then one line «Crea .agents/ con specs/, changes/ y lessons.md en la raíz del repo, sin hacer commit.» and «Iniciar Libretto» (assumed). The chip keeps «sin Libretto» (W111). The workspace panel's «sin Libretto: este trabajo no tiene carpeta .agents» (flow-status) and the «Todos» cards are out: a workspace is a branch of a repo, and its layout comes from the repo.
- Q: `{ none: true }` means no `.agents/changes/`, not no `.agents/`: what if `.agents/` exists without `changes/`? → A: the button shows too; `libretto init` fills what is missing and never overwrites (assumed).
- Q: does Atril commit what init creates? → A: no: `libretto init` never commits and neither does Atril; the files stay untracked for the person to commit (assumed). The explanation line says «sin hacer commit».
- Q: how is it run? → A: `initLibretto(repoId, run)` in `libretto.ts` looks the id up in `readRepos()` (as `startQueued` does), then `run('libretto', ['init'], { cwd: <repo path>, timeoutMs: 15000 })`; the window sends only the id, never a path (assumed).
- Q: what does a failure say? → A: exit 127 (no binary): «No encuentro el comando libretto en este Mac.»; any other non-zero exit, a timeout (124) included: «Libretto no ha podido empezar en este repo.»; both with `detail` = stderr trimmed, else stdout trimmed, else «exit <code>», and `fix: 'terminal'` (Terminal at the repo, where the person can install the CLI or run init and read it) (assumed).
- Q: what does the Problem show? → A: as W653's other refusals: main's sentence, cant «El repo sigue sin Libretto.», «Abrir en Terminal», the detail folded under «Ver detalle»; a rejected IPC call: «No he podido iniciar Libretto.» / «El repo sigue sin Libretto.», «Volver a intentar», which repeats the call, and the rejection folded as W654 (assumed). It shows below the button.
- Q: while it runs? → A: the button reads «Iniciando…» and is disabled until main answers (assumed).
- Q: after success? → A: the screen reads the repo again (state and chips, the same `read()` as «Actualizar»): the text box and the empty «En cola» / «En curso» show and the chip reads «nada en marcha» (assumed).
- Q: a repo with a foreign layout (`specs/`, `openspec/`, `changes/`…), which init always refuses? → A: the button still shows; pressing it gives W1061's «Libretto no ha podido empezar en este repo.» with the CLI's own sentence, which names the folder, under «Ver detalle» (assumed). Atril does not copy init's list of foreign roots: that list belongs to the CLI and would drift.
- Q: a tutorial step (W23)? → A: no: the button only exists for a repo without Libretto, which the tour cannot count on; it is not a rail screen nor a primary control of every visit (assumed).

### Session 2026-12-13, after the cold review
- Q: (spec-reviewer) the unknown-id clause cannot be reached from `libretto.test.ts`? → A: the id is resolved inside `initLibretto` (above), so the test calls it with an unknown id.
- Q: (spec-reviewer) the real-CLI case is skipped where the CLI is absent? → A: the success clause is proved by a fake `libretto` that writes the layout and always runs; the real CLI case is an extra check that runs only where `libretto` is on PATH, and is not the proof of any clause (assumed).
- Q: (spec-reviewer) the person picks another repo while init runs? → A: the busy flag and the init Problem belong to the repo they were pressed for: changing repo clears both, and an answer that arrives after the repo changed is dropped (no Problem, no read); the chips are read again on the next read anyway (assumed). W1062 says so.
- Q: (spec-reviewer) the mock after init? → A: `mockApi`'s `libretto.init` answers `o.librettoInit ?? { ok: true }`, and on `{ ok: true }` sets that repo's state to `{ queued: [], inFlight: [] }`, so the next `state` and `repos` read it as having Libretto.
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: out: `bocetos/` lives only in Pau's main checkout, which this builder does not touch (as stopped-looks-stopped did); the photo stays in the session scratchpad and is named in the PR (assumed). The real-app box photographs the button and, when the drive works, the screen after pressing it.

### Session 2026-12-13, after the work review
- Q: (work-reviewer) a Problem already shown, then another repo: no assertion? → A: added to «an Iniciar Libretto answer after a repo change is dropped» (it passed at once: the reset effect already cleared it).
- Q: (work-reviewer) api → ops → api while init runs: the id guard let the late answer through? → A: yes, seen red; the guard is now a press counter bumped on every repo change, so any repo change drops the answer (assumed).

## Outcomes

- On the Libretto screen, a repo without Libretto shows «Iniciar Libretto» with one line saying what it creates.
- Pressing it runs `libretto init` in that repo and nothing else; on success the screen reads the repo again and shows its (empty) queue.
- A failure shows as a Problem under the button: what happened, that the repo is still without Libretto, «Abrir en Terminal» and the CLI's own words folded.

## Scope boundaries

**In:** `src/main/libretto.ts` (`initLibretto`), `src/main/index.ts` (IPC `atril:libretto:init`), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/libretto/Libretto.tsx`, `src/renderer/mockApi.ts`; tests in `src/main/libretto.test.ts` and `src/renderer/libretto.test.ts`; `CLAUDE.md` «Last landed».

**Out:** `bocetos/` (local-only, Pau's checkout); bundling the `libretto` binary; committing the created files; the workspace panel's and the «Todos» cards' «sin Libretto»; the repo chips' text (W111); any Claude call.

## Constraints

- No Claude call (CLAUDE.md «Quota»); the CLI runs only on the person's click.
- Texts through `t()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Tests run `libretto init` only in a temp git repo under a temp `ATRIL_HOME`, never in a real one; the failure cases use a fake `libretto` on a test-only PATH.

## Prior decisions

- 2026-12-13: «Iniciar Libretto» runs the person's own `libretto init` (login PATH), not a bundled binary; Atril bundles none (assumed).
- 2026-12-13: what init creates stays uncommitted (assumed).

## Task breakdown

- Tests first, red: main action (W1060, W1061), screen (W103 amended, W1062, W1063).
- Main: `initLibretto` and its IPC; window: the button, its line, busy state, Problem, re-read; Spanish.
- Real-app photo on a temp repo without `.agents/`.

## Verification criteria

- **W1060** When the window asks main to start Libretto in a registered repo (`libretto.init(repoId)`, IPC `atril:libretto:init`, `initLibretto(repoId)` in `libretto.ts`), main shall run `libretto init` (argv exactly `['init']`, no shell) with the repo's registered path as `cwd` and a 15 s limit, and answer `{ ok: true }` when it exits 0; an unknown repo id answers «No hay ningún repo «{id}»» and runs nothing. Ceiling: one test holds a case per clause, with a fake `libretto` on a test-only PATH that records its argv and cwd and writes `.agents/changes/.gitkeep`, after which `librettoState` no longer answers `{ none: true }`; where the real CLI is on PATH, «the real libretto init bootstraps a temp repo» (`src/main/libretto.test.ts`) also runs it in a temp git repo (never a real one) and sees its three files, uncommitted — an extra check, skipped elsewhere, not the clause's proof.
  Proof: src/main/libretto.test.ts libretto init runs in the repo and its layout reads as Libretto
- **W1061** If `libretto` is not found (exit 127), then main shall answer «No encuentro el comando libretto en este Mac.»; if it exits with any other non-zero code (a timeout's 124 included), then «Libretto no ha podido empezar en este repo.»; both with `detail` the trimmed stderr, else the trimmed stdout, else «exit {code}», and `fix: 'terminal'`. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts a failed libretto init says why and offers Terminal
- **W103** (amended) The «Libretto» screen shall show, for the picked repo, the queue with «Empezar» per idea (or «Empezada · feat/<name>» when started), the work in flight with «{closed}/{total}» and its first open box or «Lista para aterrizar», a text box whose «Encolar» is disabled while blank, an error from queueing or starting under what caused it, and for `{ none: true }` «Este repo no usa Libretto» without the text box, followed by the line «Crea .agents/ con specs/, changes/ y lessons.md en la raíz del repo, sin hacer commit.» and an «Iniciar Libretto» button.
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the queue and queues an idea
  Proof: src/renderer/libretto.test.ts a repo without Libretto offers to start it
- **W1062** When the person presses «Iniciar Libretto», the screen shall call `libretto.init` once with the picked repo's id, show the button as «Iniciando…» and disabled until main answers, and on `{ ok: true }` read the repo's state and the chips' counts again, so the text box and «En cola» show and «Iniciar Libretto» is gone. If the person picks another repo before the answer (even coming back to the same one), the busy state and any init Problem are cleared and the late answer is dropped; a repo change also clears an init Problem already shown. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a repo without Libretto offers to start it
  Proof: src/renderer/libretto.test.ts an Iniciar Libretto answer after a repo change is dropped
- **W1063** If starting Libretto fails, then the screen shall show under the button a `Problem` with main's sentence, «El repo sigue sin Libretto.», «Abrir en Terminal», which opens Terminal at the repo, and main's `detail` folded under «Ver detalle»; if the IPC call rejects, «No he podido iniciar Libretto.», «El repo sigue sin Libretto.», «Volver a intentar», which calls `libretto.init` again, and the rejection folded as W654; the button stays. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts a failed Iniciar Libretto is a problem with its fix

## Approach

### Summary

`libretto.ts` gains `initLibretto(repoId, run)`: it finds the repo in `readRepos()` (unknown → `noRepo`'s sentence), then one `run('libretto', ['init'], { cwd, timeoutMs: 15000 })`, mapping the exit code to `{ ok: true }` or a W1061 refusal. `index.ts` registers `atril:libretto:init` → `initLibretto(String(id), run)`, as `atril:libretto:start` does. The preload exposes `libretto.init(repoId)`. `Libretto.tsx` replaces the bare `{ none: true }` sentence with the sentence, the hint line (`lbhint`) and the button (`refresh` class), a `busy` flag of its own and an `LbError` slot rendered with the existing `LbProblem`.

### Technical context

Electron + TypeScript + React 19; vitest (jsdom with `mockApi` for the window; node with a temp `ATRIL_HOME` and temp git repos for main). `run` inherits `process.env`, whose PATH main set from the login shell.

### The approach

- **Main.** Code 0 → `{ ok: true }`; 127 → not found; else → refused; `detail = stderr.trim() || stdout.trim() || 'exit ' + code`.
- **Tests, main.** A test-only runner wraps `run` with `env.PATH` = a temp bin folder holding a fake `libretto` (a shell script that records argv and cwd, or prints to stderr and exits 1), or an empty folder for 127; the real CLI case runs with `it.runIf(libretto on PATH)` in a temp repo from `makeRegisteredRepo`.
- **Window.** pressing → `setInitBusy(true)`, call, `setInitBusy(false)`; an `error` answer → `LbProblem` with cant; a rejection → retry; ok → `await read()`. A press counter, bumped on every press and every repo change, drops an answer whose press is no longer the latest. The error and busy flag clear on a new press and on a repo change (the existing reset effect).
- **Mock.** `librettoInit` override; `{ ok: true }` sets the repo's state to an empty one.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Write the three files from Atril itself | Duplicates init's rules (foreign layouts, symlinks, the lessons header) and drifts from the CLI; the brief asks for `libretto init`. |
| Bundle the `libretto` binary in `resources/` | Arch-specific binary in the app for one command; the person who uses Libretto has it on PATH. Logged as the alternative if PATH proves unreliable. |
| Commit the created files | `libretto init` never commits on purpose; a commit on the person's current branch is a surprise. |

### Risks

| Risk | What catches it |
|---|---|
| `libretto` resolves to the real binary in a test and touches a real repo | Every main test passes a temp repo path as `cwd`; the fake cases set PATH to a temp folder only. |
| `libretto` installed outside the login PATH and the three folders `loginPath` appends | W1061's 127 sentence with Terminal; untested on a packaged app. |
| A hung CLI | The 15 s limit (124) answers the refusal. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert: nothing stored by Atril changes.

### Complexity deliberately kept

- None.

## Checklist

- [x] main: `initLibretto` and IPC (W1060, W1061), tests red first
- [x] window: button, line, busy, re-read, Problem, Spanish (W103, W1062, W1063), tests red first
- [x] the real app: driven over CDP (temp `ATRIL_HOME`, temp repos shop-web without `.agents/` and acme with a `specs/` folder): «Iniciar Libretto» ran the real `libretto init` in shop-web (`?? .agents/` after, chip «nada en marcha», box and «En cola» shown); in acme it showed the Problem with the CLI's «already consolidates elsewhere: specs/» folded; photos `init-libretto-button.png`, `init-libretto-after.png`, `init-libretto-problem.png` in the session scratchpad
