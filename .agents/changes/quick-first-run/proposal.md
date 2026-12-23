# quick-first-run

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Necesito que este software sea mejor que Orca y T3

> me gusta el 1 2 3

(1 being «Instalar y arrancar en 5 minutos»)

## Reading

On a Mac with nothing installed, «Primeros pasos» ticks «Herramientas listas» with Claude Code signed out, so the first agent fails; each missing tool opens its own Terminal; and `brew install tmux` fails where there is no Homebrew. This change covers from the open app to the first agent. Publishing a `.dmg` is a separate step.

## Decision log

### Session 2026-12-23
- Q: how does Atril know Claude Code is signed in? → A: `claude auth status --json`, exit 1 and `"loggedIn": false` when signed out; it spends no quota (assumed). Rejected: reading the keychain, which a person signed in with an API key does not use
- Q: a `claude` too old to know that command? → A: unknown, never «signed out»: the step says it cannot check and does not block (assumed)
- Q: is being signed out a missing tool? → A: no: it is its own step; the chip and W963's five rows stay (assumed)
- Q: no Homebrew? → A: the same command first runs Homebrew's official installer, which also brings Apple's command line tools (assumed). Rejected: bundling tmux
- Q: which button stands out? → A: the next required step's, not always «Nuevo trabajo», which cannot work before the others (assumed; seen in the photos)
- Q: `CLAUDE.md`? → A: its Autonomy line says that pushing to pausf/atril is already answered, so `record-work` does not ask it again; no criterion, it is a working rule (accepted by the person on 2026-12-23 with the prompt audit)
- Q: one button for all? → A: yes, in one Terminal; the chip's list keeps one button per tool (assumed)

## Outcomes

- With nothing installed, one button in «Primeros pasos» installs what an agent needs, in one Terminal window, Homebrew included.
- A second step says whether Claude Code is signed in, and its button starts the sign-in. Back in Atril, both tick themselves.

## Scope boundaries

**In:** `src/main/doctor.ts`, `src/preload/api.ts` (`ToolReport`), `src/preload/i18n-es.ts`, `src/renderer/App.tsx` (when the doctor runs again), `src/renderer/components/Setup.tsx`, `src/renderer/styles.css`, `README.md` (Requirements), `CLAUDE.md` (Autonomy, the untested list, and «Next», with the order the person agreed on 2026-12-23), `.agents/user-map.md`.
**Out (named):** publishing or notarizing a `.dmg`; choosing the repo's folder without going to Ajustes; a signed-out warning outside «Primeros pasos» (the footer already says it, W20); Codex.

## Constraints

- The window sends a name, never a command (W70). `claude auth status` answers the person's email and organization: main reads only `loggedIn` and nothing else leaves `doctor()`.
- The app is arm64 only (W98), so a new Homebrew is at `/opt/homebrew`.

## Prior decisions

- (2026-12-23, quick-first-run) Claude Code's sign-in is asked to `claude auth status`, not to the keychain, and an answer Atril does not understand is «unknown», never «signed out».
- (2026-12-23, quick-first-run) A tool installed with Homebrew installs Homebrew first where it is missing; tmux is not bundled.

## Task breakdown

- A person with an empty Mac gets the tools and the sign-in from «Primeros pasos».

## Verification criteria

- **W1437** If a tool with a `brew install …` command is missing and `brew --version` fails with a code other than 124, then its install command, in the doctor's report and in what `installTool` opens, shall be `/bin/bash -c "$(curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh)" && /opt/homebrew/bin/brew install …`; while no such tool is missing, the doctor shall not run `brew`. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts without Homebrew the install brings it first
- **W1438** When `claude` answers its version, the doctor shall run `claude auth status --json` with a 5 s limit and put on claude's row `signedIn: true` or `false` from the answer's boolean `loggedIn`, whatever the exit code, and no `signedIn` when the output is not JSON or carries no boolean `loggedIn`; the row shall stay `ok` and carry nothing else of the answer. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts claude's row says whether it is signed in and nothing else
- **W1439** When the window asks to install `missing`, `installTool` shall run the doctor and open one Terminal with the commands of the tools failing among tmux, claude and git, in that order, joined with ` && `, without git's when Homebrew is being installed (its installer brings git); if none of the three fails it shall open nothing and answer `{ ok: true }`. When asked for `claude-login` it shall open `PATH="$HOME/.local/bin:$PATH" claude auth login`. Ceiling: one test holds a case per clause.
  Proof: src/main/doctor.test.ts one Terminal installs everything an agent needs
- **W21** (amended) If git, tmux, claude, jira or libretto is missing or fails its version command — `-V`
  for tmux, `version` for jira, `--version` for the rest — then Atril shall
  name it with its install command — git `xcode-select --install`, tmux `brew install tmux`,
  claude `curl -fsSL https://claude.ai/install.sh | bash`,
  jira `brew install ankitpokhrel/jira-cli/jira-cli`,
  libretto `go install github.com/pausf/libretto-automata/cmd/libretto@latest && mkdir -p ~/.local/bin && ln -sf "$(go env GOPATH)/bin/libretto" ~/.local/bin/libretto` (where there is no Homebrew, the `brew` ones as W1437 says) — and keep the rest of the app working. The doctor lists the five in that order.
  Proof: src/main/doctor.test.ts names each missing tool with its install command
- **W956** (amended) If `--trace` or `--ears` exits 2 with «ripgrep» in its stderr, then the window shall show a Problem «No puedo comprobar las specs: falta ripgrep.» that says «spec-drift lo necesita para leer el repo.» and offers «Instalar ripgrep», which asks main to open Terminal with `brew install ripgrep` (W1437 applies), and «Volver a comprobar», which checks again.
  Proof: src/main/speccheck.test.ts a missing ripgrep is its own problem
  Proof: src/renderer/libretto.test.ts a missing ripgrep offers to install it
- **W70** (amended) When the window asks `atril:doctor:install(tool)` with a tool in W21's list, `rg` (W960), `missing` or `claude-login` (W1439), main shall run
  `osascript` with two `-e` scripts — `tell application "Terminal" to activate` and
  `tell application "Terminal" to do script "<that name's command>"`, with `"` and `\` escaped —
  and answer `{ ok: true }`; if the name is not one of these it shall run nothing and answer `{ error }`;
  if `osascript` exits non-zero it shall answer `{ error }` with its first stderr line. One test holds a
  case per clause: a listed tool, a forged name (`tmux; rm -rf /`), a non-zero exit, and the escaping
  through the exported quoting function.
  Proof: src/main/doctor.test.ts opens the terminal with the listed command only
- **W960** (amended) When the window asks to install `rg`, `installTool` shall open Terminal with `brew install ripgrep` (W1437 applies), any name outside W70's list still being refused.
  Proof: src/main/doctor.test.ts rg installs from Terminal
- **W71** (amended) When the person presses «Instalar» on a tool with an install command, Atril shall ask main to install that tool by name and show «Instalando en Terminal…» on it, or the error main answered; while any tool is missing or claude's row says `signedIn: false`, each time the Atril window regains focus it shall run the doctor again, show the chip only for what is still missing, with the list closed until the person presses the chip again (it closed when the window lost focus, W1159), and put back «Instalar» without state on each tool still missing. One test holds a case for the running text, the error, and the recheck counted before and after a `focus` event.
  Proof: src/renderer/doctor.test.ts install runs in the terminal and rechecks on focus
  Proof: src/renderer/setup.test.ts signing in ticks its step on the way back
- **W97** (amended) While Trabajo has no workspace record (stopped ones included), the history (W96) is empty, `setupDismissed` is not set and the
  tutorial is not open, it shall show «Primeros pasos» with six steps — 1 «Herramientas listas»: git, tmux and claude without a doctor
  problem («Comprobando…» until the report arrives; while undone it names the missing ones and its button «Instalar lo que falta» asks for `missing`, then shows «Instalando en Terminal…» until the next report, or main's error; when the doctor itself failed its button is «Ver qué falta», which opens W32's list), 2 «Inicia sesión en Claude Code»: claude's `signedIn` (while claude is missing, «primero, las herramientas» and no button; unknown, «no puedo comprobarlo» and no button; no mark, text or button while the report has not arrived or the doctor failed; signed out, «Iniciar sesión» asks for `claude-login`, then shows «Sigue en Terminal…» until the next report, or main's error), 3 at least one repo, 4 a saved
  Jira token («opcional»), 5 a saved GitHub or GitLab token («opcional»), 6 «Nuevo trabajo» (a button, never
  marked) — each of 1–5 marked done from the live state, with a button where it is done while undone; the first undone step that is not optional has the only primary button; «Ya lo
  tengo» shall set `setupDismissed`, kept across restarts. Ceiling: two tests hold a case per clause.
  Proof: src/renderer/setup.test.ts a new person sees what is left to start
  Proof: src/renderer/setup.test.ts signing in ticks its step on the way back

## Approach

`doctor()` keeps its five parallel version calls, then asks at most two more things: `brew --version` when a brew tool failed, and `claude auth status` when claude answered. `installTool` maps a name to a fixed command, as today, with two names more. `Setup` keeps one piece of state per step pressed (`running` or the error), cleared by each report, as `DoctorChip` does.

| Considered | Why it lost |
|---|---|
| Install without Terminal, with progress in Atril | Homebrew asks for the Mac's password; Atril should never handle it |
| Bundle tmux in the app | A second binary to build, sign and update, for one tool |
| Sign-in as a sixth doctor row | The chip counts «herramientas por instalar», and signing in is not installing |

Risk: Homebrew's installer moves or changes; its command is the one its README gives, and a failure is read in Terminal. The real run on an empty Mac is not testable here: it goes to «Untested with real data».

Rollback: one revert, nothing stored.

## Checklist

- [x] A person with an empty Mac gets the tools and the sign-in from «Primeros pasos» · Closes: W1437, W1438, W1439, W21, W956, W70, W960, W71, W97
  Evidence: doctor and setup tests red, then green; driven in the app with failing fakes for tmux, brew and claude: one Terminal asked with Homebrew, tmux and Claude Code; a second for `claude auth login`; both steps ticked on the way back; the email of the answer nowhere in the page. The real installers were not run
  Mutation: doctor.ts 98.32% (176/179, floor 80); Setup.tsx 98.95% (188/190), one of the two then killed by hand; the rest equivalent, in the allowlist. App.tsx: its one changed expression mutated by hand, 5/5 killed
