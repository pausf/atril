# bundle-libretto-cli

Tracker: none (Pau, 17 Dec: «el que se instala Atril ya le viene el Libretto»)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim: «Pero una cosa, el que se instala atril ya le viene el libreto no instalado también.»

Brief: Atril ships Libretto's payload (`resources/libretto`: skills, agents, commands) but no `libretto` binary. Atril's
own `libretto init` and the agents' `libretto land`, `libretto wiki`, `libretto init` and `libretto proof record|host`
need the person's own CLI on the login PATH, so someone who installs only Atril lacks them. Atril must ship the CLI
and use it: built from Libretto's source at package time, preferred over PATH with PATH as fallback, put first on the
PATH of the agent sessions Atril starts, and a doctor row when neither exists.

## Reading

- `resources/libretto` is committed (payload synced by hand with `scripts/bundle-libretto.mjs`, which wipes the
  whole folder each run) and copied whole into the app by `extraResources: [{ from: 'resources', to: '.' }]`
  (`electron-builder.config.cjs`); `resourcesDir()` (`src/main/paths.ts`) answers it packaged and in dev.
- The only `libretto` call in main is `initLibretto` (`src/main/libretto.ts:163`, `run('libretto', ['init'])`). `run`
  spawns without a shell, inheriting `process.env`, whose `PATH` is set once at startup from `loginPath(run)`
  (`src/main/index.ts:388`, W128) before any other spawn.
- Agent sessions are tmux sessions (`newSession`, `src/main/tmux.ts:68`): `new-session -d … sleep 86400`, then
  `respawn-pane -k … <argv>`. On Pau's Mac they run on the default tmux server, which may have been started long
  before Atril, so a pane's environment is that server's global environment, not Atril's `process.env`.
- Every Atril agent is `claude --plugin-dir <resources>/libretto …` (`agentArgv`, `src/main/agent.ts`). Claude Code
  puts a plugin's `bin/` folder on the PATH of its Bash tool, after the person's own entries (Claude Code plugin docs,
  «Executables»). So `resources/libretto/bin/libretto` is also reachable from the agent's Bash tool by that route.
- Libretto CLI (`~/gitrepos/libretto-automata`, Go, public module `github.com/pausf/libretto-automata`): `make build
  BIN=<path>` stamps `-X main.version=$(git describe --tags --always --dirty)`; `VERSION` can be overridden.
  `--version` prints `libretto-automata <version>` without needing a payload. `land`, `init`, `proof`, `queue` never
  read the payload; `wiki` (and the panel, `install`, …) refuse with «no payload at …» unless the payload root resolves,
  which on another machine is only `LIBRETTO_ROOT` (`cmd/libretto/root.go`).
- The doctor (`src/main/doctor.ts`) checks `git`, `tmux`, `claude`, `jira` by running each one's version command; a
  failure is a row with `problem` and an `install` command the chip (`DoctorChip`) shows with «Instalar» (W21, Terminal).
- The app targets only `arm64` (`mac.target`, packaging test).

## Decision log

### Session 2026-12-17
- Q: lane? → A: contract lane: packaging script, startup PATH, tmux session env, a doctor row (assumed).
- Q: commit the binary or build it at package time? → A: built at package time and gitignored (assumed). A Go binary is
  ~10 MB per arch and changes every release: committed, each bump adds it to the history forever (Atril is a public
  repo cloned whole), and a committed binary can drift from the source silently; built at `pnpm dist`, it always
  matches the Libretto checkout on the building machine and `--version` says which. Cost: `pnpm dist` needs Go and
  the Libretto checkout (it already needs the checkout for `bundle-libretto.mjs`).
- Q: which arches? → A: the arches of `electron-builder.config.cjs`'s `mac.target` (today only `arm64`), read from the
  config, one `make build` per arch with `GOOS=darwin GOARCH=<arch> CGO_ENABLED=0`; two or more are joined with
  `lipo -create` into one universal file (assumed). An Intel Mac cannot run the arm64 Atril, so a universal CLI today
  would be 10 MB nobody runs; the day the config adds `x64` the script makes it universal with no change.
- Q: which Libretto source? → A: the working tree of `~/gitrepos/libretto-automata` as it is, through its own `make build`
  so the version stamp is Libretto's (`-dirty` when the tree has uncommitted tracked changes) (assumed). Rejected:
  building at the payload's `plugin.json` sha: the payload today is a hand-synced mix newer than its sha (the
  proof-video skills are in it, the sha's CLI has no `proof`).
- Q: how do Atril's own calls prefer the bundled one? → A: at startup, after `loginPath`, the bundled bin folder goes
  first on `process.env.PATH` when `<resources>/libretto/bin/libretto` exists; every `run('libretto', …)` then finds
  it first and, without it, the login PATH's (assumed). No call site changes. Rejected: an absolute path at each call
  site: every future call would need to remember it.
- Q: `LIBRETTO_ROOT`? → A: set to `<resources>/libretto` in `process.env` with the bundled bin, so `libretto wiki` finds a
  payload on a Mac without Libretto's checkout (assumed). Only when the bundled binary is there: a person's own CLI keeps
  its own root.
- Q: how do agent sessions get it? → A: `newSession` passes `-e PATH=<process.env.PATH>` to `tmux new-session`, plus
  `-e LIBRETTO_ROOT=<value>` when `process.env.LIBRETTO_ROOT` is set; the session environment wins over the server's
  global one for the respawned agent and every later split, whenever the server started (assumed). PATH is passed
  even without a bundled binary: the session then gets exactly the login PATH W128 computed, the one Atril itself uses,
  instead of whatever an older server held. The plugin `bin/` route (Reading) is a second way in, not relied on.
- Q: the shells of split panes are login shells (`$SHELL -l`)? → A: their rc files may reorder PATH; the bundled folder
  stays on it, maybe after a person's own `libretto`. Accepted (assumed): only someone who installed Libretto
  themselves has another one, and theirs then wins in a hand-opened shell.
- Q: the doctor row? → A: a fifth tool, `libretto`, checked with `libretto --version`, install
  `go install github.com/pausf/libretto-automata/cmd/libretto@latest` (Libretto's README) (assumed). With the bundled
  binary on PATH it answers ok with the bundled version; neither bundled nor PATH → a row like any missing tool. Not a
  Setup step (`CORE` unchanged): a packaged Atril always carries it, so its absence is a dev or broken-bundle case.
- Q: `bundle-libretto.mjs` wipes `resources/libretto`? → A: it keeps `bin/` (assumed).
- Q: prove the script without packaging? → A: the arch plan and the commands it runs are a pure function tested in
  vitest; the real Go build is run by hand into a temp folder and the binary asked `--version`, on video (assumed).
  `pnpm dist` is not run (the guard denies `pnpm build`; the `.dmg` is already on the untested list).

## Outcomes

- An installed Atril carries its own `libretto` and uses it: Atril's own calls and the agents it starts find it first.
- A Mac without a bundled or installed `libretto` sees it in the doctor with its install command.

## Scope boundaries

**In:** `scripts/build-libretto-bin.mjs` (new) and its test; `scripts/bundle-libretto.mjs` (keep `bin/`);
`package.json` (`dist`); `.gitignore`; `src/main/login-path.ts` (`useBundledLibretto`); `src/main/index.ts` (startup);
`src/main/tmux.ts` (`new-session -e`); `src/main/doctor.ts`; `src/main/libretto.ts` (comment); tests
`src/main/login-path.test.ts`, `src/main/tmux.test.ts`, `src/main/doctor.test.ts`, `src/main/packaging.test.ts`;
`.agents/specs/workspaces/spec.md` Governs (the new script, `scripts/bundle-libretto.mjs`, `package.json`, `.gitignore`);
`CLAUDE.md` «Last landed» and the untested line for `pnpm dist`.

**Out:** running `pnpm dist`; signing or notarising the binary beyond what electron-builder does to the app; pinning the
CLI to a Libretto tag; `libretto update` inside the app bundle (read-only); a universal build while the app is arm64 only;
Windows/Linux.

## Constraints

- No push, no PR. Tests use their own tmux socket and a temp `ATRIL_HOME`; never the default tmux server.
- Texts through `t()` with Spanish in `src/preload/i18n-es.ts` if any are added.

## Prior decisions

- 2026-12-17: the Libretto CLI ships inside Atril at `resources/libretto/bin/libretto`, built at package time, never
  committed (assumed).
- 2026-12-17: Atril sessions get Atril's PATH through `tmux new-session -e PATH=…`, whatever server they land on (assumed).

## Verification criteria

- **W1140** `scripts/build-libretto-bin.mjs [--out <dir>]` shall build Libretto's CLI from `~/gitrepos/libretto-automata`
  by running, for each arch in `electron-builder.config.cjs`'s `mac.target` (deduplicated, `x64` mapped to Go's
  `amd64`), `make -C <source> build BIN=<stage>/libretto-<arch>` with `GOOS=darwin`, `GOARCH=<arch>` and
  `CGO_ENABLED=0`, then put one arch's file, or `lipo -create` of two or more, at `<out>/libretto` (default
  `resources/libretto/bin`) with mode 0755; `pnpm dist` shall run it before `electron-vite build`; `.gitignore` shall
  ignore `resources/libretto/bin/`; `scripts/bundle-libretto.mjs` shall keep `resources/libretto/bin` when it rewrites
  the payload. Ceiling: the plan (arches and commands) is a pure function under test; the real Go build is run by
  hand into a temp folder and its `--version` shown on video.
  Proof: scripts/build-libretto-bin.test.ts the build plan follows the mac targets
  Proof: src/main/packaging.test.ts the packaging config asks for a signed arm64 app
- **W1141** When `<bin>/libretto` exists, `useBundledLibretto(env, bin)` shall put `<bin>` first on `env.PATH` (any other
  copy of it removed) and set `env.LIBRETTO_ROOT` to `<bin>`'s parent; main calls it on `process.env` with
  `<resources>/libretto/bin` right after W128's `loginPath`, so a `run('libretto', …)` runs the bundled file even when
  another `libretto` is on the login PATH.
  Proof: src/main/login-path.test.ts a bundled libretto runs before the one on the PATH
- **W1142** If `<bin>/libretto` does not exist, `useBundledLibretto` shall leave `env.PATH` and `env.LIBRETTO_ROOT` as they
  were, so a `run('libretto', …)` runs the login PATH's.
  Proof: src/main/login-path.test.ts without a bundled libretto the one on the PATH runs
- **W1143** The doctor shall check `libretto` with `libretto --version` (5 s, like the others) after `jira`, with install
  command `go install github.com/pausf/libretto-automata/cmd/libretto@latest`; when it cannot run (neither bundled nor
  on PATH) its row is `ok: false` with a `problem` and that install, and `installTool('libretto')` opens it in Terminal.
  Proof: src/main/doctor.test.ts a missing libretto is a doctor problem with its install command
- **W1144** `newSession` shall start the tmux session with `-e PATH=<process.env.PATH>` (when set) and
  `-e LIBRETTO_ROOT=<process.env.LIBRETTO_ROOT>` (when set), so the agent's pane sees that PATH and root even on a
  tmux server that started earlier with another environment; `command -v libretto` inside it answers the bundled file.
  Proof: src/main/tmux.test.ts a session sees the bundled libretto first on an older server

## Approach

### Summary

A build script driven by the packaging config, a startup step that puts the bundled bin folder first on Atril's own
PATH, the same PATH handed to every tmux session with `-e`, and one more doctor row.

### The approach

- `scripts/build-libretto-bin.mjs` exports `plan(config, out, source, stage)` → `{ builds: [{ arch, args, env }], final }`
  and runs it only when executed directly; tested like `libretto-models.mjs`.
- `useBundledLibretto(env, bin)` in `login-path.ts`, beside `loginPath`; `index.ts` calls it with
  `join(librettoDir(), 'bin')`.
- `newSession` adds the `-e` pairs to `new-session`.
- `doctor.ts` gains the `libretto` entry.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Commit the binary in `resources/libretto/bin` | 10 MB per version in a public repo's history forever, and drift from the source. |
| Absolute bundled path at each `run('libretto')` | Every future call must remember it; PATH order already expresses «bundled first, else PATH». |
| Rely only on Claude Code's plugin `bin/` | Plugin bins come after the person's PATH, and a pane's own shell would not see it. |
| Universal binary now | The app is arm64 only; the script follows the config when it changes. |

### Risks

- A tmux server older than the change keeps its global PATH; `-e` fixes only sessions created from now on.
- electron-builder signing/exec bit of a non-Electron Mach-O in Resources is unseen until a real `pnpm dist`.

## Checklist

- [ ] 1. Tests first, seen red: build plan (W1140), packaging (W1140), bundled/PATH (W1141, W1142), doctor (W1143), tmux session (W1144).
- [ ] 2. `scripts/build-libretto-bin.mjs`, `dist`, `.gitignore`, `bundle-libretto.mjs` keeps `bin/`.
- [ ] 3. `useBundledLibretto` + startup; `newSession -e`; doctor row.
- [ ] 4. Gates; Go build by hand into a temp folder + `--version`; real-app video of a session running `command -v libretto`; gates video; cold work-reviewer; lessons; land.
