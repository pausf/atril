# spec-check-button

Tracker: none (idea «spec-drift en un botón», `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the idea «spec-drift en un botón» ★:

> «Comprobar specs» corre spec-drift --trace y --ears en el repo y enseña huérfanos y criterios sin Proof:, sin Claude.

Brief: on the Libretto screen, for a repo that follows Libretto, a «Comprobar specs» button runs `spec-drift --trace` and `--ears` in that repo, from main, with a timeout and no Claude, and says the result in plain words: orphans, criteria without `Proof:`, by capability, each with the file to open; all clear → «Las specs están al día»; a missing tool or a failure → a Problem with a fix button. Criterion ids from W950.

## Reading

A **new function** on a built screen. Observed: `resources/libretto/skills/record-work/spec-drift` is a bash script that ships in the bundle (`librettoDir()` = `<resources>/libretto`); `--help` is not a flag (an unknown flag prints `usage: … [--anchors|--ears|--retired|--trace|--block|--self-test]` and exits 2). Real outputs, run in this repo:

- `--trace` always exits 0 and prints four sections: `  orphan  <file>` per tracked file no `Governs:` claims, `  dead    <spec> claims <glob> — …`, `  unproven  <spec file>` followed by a line with the criterion text (12-space indent), `  joined  …`; then a summary `spec-drift --trace: N orphan(s), …`. With no spec folders it prints `spec-drift: no specs found`; outside git it writes `--trace needs a git repository` to stderr and exits 0.
- `--ears` exits 1 when a criterion in a change delta has no `shall`, printing `  NOT EARS  <file> — <first 70 chars>…`; exit 0 and `every criterion in a change delta is falsifiable` otherwise.
- Without `rg` on PATH both print `spec-drift: rg (ripgrep) is required…` to stderr and exit 2.

`spec-drift` is not on PATH on this Mac (`command -v spec-drift` finds nothing): the bundled copy is the one Atril can rely on. The repo's own tests do not run it. Today the Libretto screen (`Libretto.tsx`, `libretto.ts`) reads `.agents/changes/` only; «follows Libretto» there is `librettoState` answering `queued`/`inFlight` rather than `none`.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: new IPC, new parsing, new window states, each with a criterion and a red proof (assumed).
- Q: which `spec-drift`? → A: the bundled one, `<librettoDir()>/skills/record-work/spec-drift`, run as `bash <path> --trace` / `--ears` so the exec bit never matters; not a `spec-drift` from PATH, which may be another version (assumed). If wrong: PATH lookup first, one line.
- Q: «in main»? → A: the Electron main process runs it (the window never spawns), with `cwd` the repo's registered path (its own checkout), not a worktree and not another branch (assumed). The script reads the working tree and `git ls-files`; it writes nothing.
- Q: timeout? → A: 60 s for each command, the runner's `timeoutMs` (SIGKILL, code 124); the two run in parallel (assumed). A repo with thousands of tracked files makes `--trace` loop in bash; 60 s is the line between slow and hung.
- Q: what does «Comprobar specs» show? → A: three kinds: orphans (files no spec governs), criteria with no `Proof:` grouped by capability with the spec file, and criteria that cannot fail (`NOT EARS`, from `--ears`) grouped by change file. Dead `Governs:` globs and joined criteria (`--trace`'s other two sections) are left out: the idea names orphans and missing proofs, and joined is a warning the script itself says never fails (assumed). If wrong: two more groups from the same parser.
- Q: what is «all clear»? → A: no orphan, no unproven criterion and no `NOT EARS` line. Dead globs and joined criteria do not break it (assumed).
- Q: «each with the file to open»? → A: every file path in the result is a button that reveals it in Finder (`shell.showItemInFolder`, as the skills screen does), never `openPath`, which could run a script from the repo; main refuses anything that is not an existing file inside the repo after resolving links (assumed).
- Q: a repo with `.agents/changes/` but no specs? → A: `--trace` prints «no specs found»; Atril says «Este repo todavía no tiene specs que comprobar.» (not «al día», which would be false) (assumed).
- Q: where does the button live? → A: under the repo selector, above the idea box, only when `libretto.state` answers a lists state (`queued` and `inFlight` keys, even with both empty: it follows Libretto); `none` and error states show no button (assumed).
- Q: failures? → A: four, each a Problem with what / what it stops / one button (CLAUDE.md «Errors»): ripgrep missing (exit 2 with «ripgrep» in stderr) → «Instalar ripgrep», which opens Terminal with `brew install ripgrep` through the doctor's `installTool` (a new `rg` entry that is not a doctor row), plus «Volver a comprobar»; the script missing from the bundle, a timeout (124), and any other failure or output without the script's own summary line → «Volver a intentar», stderr folded as the detail; a rejected IPC call → «Volver a intentar» (assumed).
- Q: does a result stay? → A: until pressed again or the repo changes; leaving the screen unmounts it; never stored (assumed). A check still running when the repo changes is dropped when it answers (W962). No watcher: «al día» is true at the time shown, and the line says when («hace un momento» is not built; the button itself is the refresh).
- Q: texts about counts? → A: written so no plural form is needed («Archivos que ninguna spec gobierna: {n}») (assumed).
### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) W950's states vs the log? → A: any lists state (`queued`/`inFlight` keys) shows the button; W950 says so and names its ceiling (assumed).
- Q: (spec-reviewer) `none` with `NOT EARS` lines? → A: «no specs found» wins: `--ears`'s lines are dropped and the answer is `none` (W961, split from W953) (assumed).
- Q: (spec-reviewer) `capability` of a change file? → A: the change folder's name (`.agents/changes/foo/proposal.md` → `foo`; `spec-<cap>.md` in it too) (assumed).
- Q: (spec-reviewer) the 160 cut on `NOT EARS`? → A: it applies to `unproven` texts only; `NOT EARS` keeps the script's own 70 characters and «…» as printed (assumed).
- Q: (spec-reviewer) what does `{n}` count? → A: orphans: all orphan files, not the 8 shown; criteria: all criteria, not groups (assumed).
- Q: (spec-reviewer) the reveal call's argument? → A: `(repoId, file)`; main finds the repo's path in the registry and refuses an unknown id (assumed).
- Q: (spec-reviewer) two failures at once? → A: timeout beats ripgrep beats any other, in W957's order (assumed).
- Q: (spec-reviewer) joined W950/W953/W959/W960? → A: split W953 (W961), W959 (W962), W960 (W963); W950 names its ceiling (assumed).
- Q: does `rg` need Atril's PATH? → A: main already sets `process.env.PATH` to the login shell's at start (W128), so `rg` from Homebrew is found; the child inherits it (no `env` passed).

## Outcomes

- The Libretto screen of a repo that follows Libretto has «Comprobar specs»; pressing it, with no Claude, tells in words which files no spec governs, which criteria have no `Proof:` (by capability, with the spec file) and which cannot fail, each file a button that shows it in Finder; or «Las specs están al día».
- A missing `rg`, a missing script, a hung check or a crash reads as a Problem with a button that tries to fix it.

## Scope boundaries

**In:** `src/main/speccheck.ts` (new), `src/main/index.ts` (two IPC handlers), `src/main/doctor.ts` (the `rg` install entry), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/libretto/SpecCheck.tsx` (new), `src/renderer/libretto/Libretto.tsx`, `src/renderer/mockApi.ts`, `src/renderer/styles.css`; tests `src/main/speccheck.test.ts`, `src/main/doctor.test.ts`, `src/renderer/libretto.test.ts`.

**Out:** `--anchors`, `--retired`, `--block`, `--self-test`; dead `Governs:` globs and joined criteria; fixing a finding for the person; any Claude call; installing ripgrep without a press; running it on a schedule or on landing; a spec-drift from PATH; the other screens (a work's panel, Tareas).

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- No Claude call and no write: the only process main spawns for this is `bash` on the bundled script (and `osascript` through the existing `installTool`, on a press).
- A repo-relative path from the window is never trusted: main checks it (W955).
- Tests use their own temp `ATRIL_HOME`; the real script runs only against temp git repos built in the test.
- jsdom has no layout: the look is seen in the real window.

## Prior decisions

- 2026-12-09: the bundled `spec-drift` via `bash`, from main, cwd the repo's path, 60 s each, in parallel (assumed).
- 2026-12-09: show orphans, criteria without `Proof:` by capability and `NOT EARS` by change; dead globs and joined criteria are not shown and do not break «al día» (assumed).
- 2026-12-09: a file is revealed in Finder after main checks it is an existing file inside the repo (assumed).
- 2026-12-09: four failure kinds, each a Problem with one button; ripgrep's button runs `brew install ripgrep` in Terminal (assumed).

## Task breakdown

- Tests first, red: main (run, parse, clear, none, failures, reveal path, installTool `rg`), window (button, result, clear, files, problems, running, repo switch).
- Main: `speccheck.ts`, two handlers, `doctor.ts` entry.
- Window: API types and preload, mockApi, `SpecCheck.tsx`, Libretto, CSS, Spanish.
- Real-app photo of the screen with a finding and with «al día».

## Verification criteria

- **W950** While a repo's Libretto state holds the `queued` and `inFlight` lists, its screen shall show a «Comprobar specs» button; a repo that does not follow Libretto (state `none`) shall show none. Ceiling: one test holds both.
  Proof: src/renderer/libretto.test.ts the check specs button is only for a repo that follows Libretto
- **W951** When main checks a repo's specs, it shall spawn exactly two processes, `bash <bundle>/skills/record-work/spec-drift --trace` and `bash <bundle>/skills/record-work/spec-drift --ears`, each with `cwd` the repo's path and `timeoutMs` 60000, and no other command.
  Proof: src/main/speccheck.test.ts runs only the bundled spec-drift in the repo with a timeout
- **W952** When `--trace` lists `orphan` lines, `unproven` entries or `--ears` prints `NOT EARS` lines, main shall answer `{ orphans, unproven, notEars }` where `orphans` is the files in order, and `unproven` and `notEars` are groups `{ capability, file, criteria }` — `capability` being the name of the folder holding the file (`.agents/specs/mr/spec.md` → `mr`, `.agents/changes/foo/proposal.md` → `foo`), one group per file, criteria in the order printed, each text without its `**` marks, an `unproven` one cut to 160 characters with «…» and a `NOT EARS` one as the script cut it (70 characters and «…») — leaving out dead `Governs:` and joined lines.
  Proof: src/main/speccheck.test.ts reads orphans and criteria by capability from a real repo
- **W953** If `--trace` finds no orphan and no unproven criterion and `--ears` finds no `NOT EARS` line, then main shall answer `{ clear: true }`.
  Proof: src/main/speccheck.test.ts a repo without findings is clear
- **W961** If `--trace` prints «no specs found», then main shall answer `{ none: true }`, never `clear`, dropping any `NOT EARS` line `--ears` printed.
  Proof: src/main/speccheck.test.ts a repo without specs is none
- **W954** When the answer is findings, the window shall show under «Comprobar specs», each only when it has entries, «Archivos que ninguna spec gobierna: {n}» ({n} all the files) with the first 8 and «y {n} más» for the rest; «Criterios sin Proof: {n}» ({n} the criteria, not the groups) with each capability's name, its spec file and its criteria; and «Criterios que no se pueden fallar: {n}» likewise by change file. When the answer is `clear` it shall show «Las specs están al día» and when `none` «Este repo todavía no tiene specs que comprobar.». Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts the spec check says its findings in words
- **W955** When the person clicks a file in the result, the window shall ask main to reveal `(repoId, file)`, main taking the path from the repo registry and answering `false` for an unknown id; main shall reveal only a path that is relative, has no `..` segment and, with links resolved, is an existing file inside the repo, and answer `false` for anything else without revealing.
  Proof: src/main/speccheck.test.ts only a real file inside the repo is revealed
  Proof: src/renderer/libretto.test.ts a file in the spec check is revealed from main
- **W956** If `--trace` or `--ears` exits 2 with «ripgrep» in its stderr, then the window shall show a Problem «No puedo comprobar las specs: falta ripgrep.» that says «spec-drift lo necesita para leer el repo.» and offers «Instalar ripgrep», which asks main to open Terminal with `brew install ripgrep`, and «Volver a comprobar», which checks again.
  Proof: src/main/speccheck.test.ts a missing ripgrep is its own problem
  Proof: src/renderer/libretto.test.ts a missing ripgrep offers to install it
- **W957** If the bundled script is missing, a check hits its timeout (code 124; this wins over W956's ripgrep, which wins over the rest), a check exits with any other failure, or `--trace` prints neither its summary line nor «no specs found», then main shall answer an error naming what happened («No encuentro spec-drift, el comprobador de specs de Libretto.», «spec-drift no ha contestado en 60 s.» or «spec-drift ha fallado.»), «Las specs siguen sin comprobar.», stderr (or stdout) trimmed as `detail` and `fix: 'retry'`; the window shall show it as a Problem with «Volver a intentar» and the detail folded. Ceiling: one test holds a case per cause.
  Proof: src/main/speccheck.test.ts a missing script, a timeout and a crash are problems with a retry
  Proof: src/renderer/libretto.test.ts a failed spec check is a problem with a retry
- **W958** If the check's call is rejected, then the window shall show a Problem «No he podido comprobar las specs.» with «Las specs siguen sin comprobar.», the rejection folded as W654 and «Volver a intentar», which asks again.
  Proof: src/renderer/libretto.test.ts a rejected spec check retries
- **W959** While a check runs, the button shall read «Comprobando specs…» and be disabled.
  Proof: src/renderer/libretto.test.ts the spec check waits while it runs
- **W962** When the person picks another repo, the window shall drop the previous result and show no answer of a check still running for the old repo. Ceiling: one test holds both cases.
  Proof: src/renderer/libretto.test.ts the spec check forgets on another repo
- **W960** When the window asks to install `rg`, `installTool` shall open Terminal with `brew install ripgrep`, any other name outside the doctor's four and `rg` still being refused.
  Proof: src/main/doctor.test.ts rg installs from Terminal
- **W963** The doctor's tool list shall stay git, tmux, claude and jira.
  Proof: src/main/doctor.test.ts rg is not a doctor row

## Approach

### Summary

A new main module `speccheck.ts` runs the bundled `spec-drift` twice through the runner and parses its text into a small typed answer; two IPC handlers (`atril:libretto:specs`, `atril:libretto:open`) wrap it; a `SpecCheck` component under the repo selector asks, renders the answer and its problems. Nothing is stored.

### Technical context

Electron + TypeScript + React 19. `run` (`src/main/run.ts`) is the only spawner, argv array, `timeoutMs` → code 124. `librettoDir()` gives the bundle. The Libretto screen's `LbProblem`/`Problem` pattern and `rejection()` already exist; `installTool` runs a fixed command in Terminal. `mockApi` carries the window's fake `window.atril`.

### The approach

- **Run.** `checkSpecs(repoPath, run)`: `script = join(librettoDir(), 'skills', 'record-work', 'spec-drift')`; `existsSync` else the missing-script error; `Promise.all` of `run('bash', [script, '--trace'], { cwd, timeoutMs: 60000 })` and `…'--ears'`.
- **Failures first.** Any code 124 → timeout error; any code 2 with `ripgrep` in stderr → ripgrep error; `--trace` code ≠ 0, or `--ears` code ∉ {0, 1}, or `--trace` stdout with neither `spec-drift --trace:` nor `no specs found` → failure with `detail`.
- **Parse.** Line-based over `--trace`: `  orphan  <f>` → orphans; under «criteria with nothing holding them up», `  unproven  <f>` then the next line trimmed; `--ears`: `  NOT EARS  <f> — <text>…`. Group by file keeping first-seen order; `capability = basename(dirname(file))`; criterion text with `*` removed, cut at 160.
- **Reveal.** `revealablePath(repo, file)`: string, not absolute, no `..` segment, `realpath` of the join under `realpath(repo)` and `statSync().isFile()`; the handler calls `shell.showItemInFolder`.
- **Install.** `doctor.ts` gets `INSTALL_ONLY = [{ tool: 'rg', install: 'brew install ripgrep' }]` that `installTool` searches after `TOOLS`; `doctor()` still maps `TOOLS` only.
- **Window.** `SpecCheck({ repoId })` keyed by repo; a state machine `idle | running | result | error`; the Problem reuses `Problem`; `fix: 'ripgrep'` calls `installTool('rg')` and shows «Volver a comprobar» as `alt`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| `spec-drift` from PATH | Not installed here; another version may differ from the contract Atril ships. |
| Run it in the window | The window never spawns; main is the one runner and the one that can time it out. |
| Have Claude summarise the output | The idea says no Claude, and the text is already structured enough to parse. |
| `shell.openPath` for the file | Could run a script from the repo; showing in Finder cannot. |
| Add `rg` to the doctor's tools | A new row on every Mac's tools list for a need only this button has. |
| Show every `--trace` section | Dead globs and joined criteria are noise for «what is thin»; the idea names two kinds. |

### Risks

| Risk | What catches it |
|---|---|
| The script's wording changes and the parser reads nothing | The «neither summary line» guard turns it into a failure instead of a false «al día»; the test runs the real bundled script on a temp repo. |
| A big repo makes `--trace` slow | The 60 s timeout and its Problem. |
| A repo-relative path escapes the repo | W955's tests hold `..`, an absolute path and a link out. |
| `CLAUDE.md` crosses 7000 bytes at landing | `harness.test.ts`; «Last landed» keeps three entries. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert of the branch: nothing is stored or migrated.

### Complexity deliberately kept

- The two commands run in parallel though `--ears` is fast: one `Promise.all`, not two awaits, so the wait is the slower of them.

## Checklist

- [x] main: `speccheck.ts` (run, failures, parse, reveal path), the two handlers, `installTool`'s `rg` (W951–W953, W955–W957, W960, W961, W963), each test red first
- [x] window: API and preload, mockApi, `SpecCheck` under the repo selector with findings, clear, none, running, problems and file buttons (W950, W954–W959, W962), Spanish, each test red first
- [x] the real app: the screen with findings (2 orphans, 1 criterion without Proof:, 1 that cannot fail) and with «al día», driven over CDP; photos under the session scratchpad
