# session-guard

Tracker: none (Pau, 17 Dec: «desarrolla todo, tanto en libreto como en atril. Implementa esto de los WAS, de las correcciones»)
Targets: workspaces
Durable decisions: the four in Prior decisions below

## Ask

Verbatim: «Vale, pues sí, desarrolla todo, tanto en libreto como en atril. Implementa esto de los WAS, de las
correcciones.» and «Diría que cuando se suba el vídeo a la MR y todo, que se borre».

Brief (from the coordinating session): Libretto now has `libretto guard`, a Claude Code PreToolUse hook (matcher
`Bash`, JSON on stdin, exit 2 blocks with the reason on stderr, fails open) that refuses `gh pr create` / `glab mr
create` without a `## Demo` video, edits that drop it, `git push` to a branch whose open request lacks it, and
`rm`/`git rm` of an uncommitted `.agents/changes/<c>`; and `proof host` now deletes the hosted files. Atril must
(1) carry the new payload, (2) run the guard in every agent session it starts, with the bundled or the PATH
`libretto`, without touching `~/.claude/settings.json` and without breaking its own hooks, and (3) show a block on
the work it happened in.

## Reading

- `resources/libretto` is the Libretto payload as a Claude Code plugin, rewritten by `scripts/bundle-libretto.mjs
  [ref]` (copies `skills agents commands LICENSE THIRD-PARTY.md licenses` from a git ref of
  `~/gitrepos/libretto-automata`, pins agent models, writes `.claude-plugin/plugin.json`; `clearPayload` keeps only
  `bin/`). Two files in the committed payload differ from Libretto's `main` on purpose: `skills/find-work/tracker.md`
  (example keys sanitised, the pre-push work-identifier check refuses the upstream ones) and
  `skills/review-work/SKILL.md` 1.3 (Atril's `## Review findings` section, W-review panel). A plain re-bundle would
  revert both.
- Every Claude agent is `claude --settings $ATRIL_HOME/hooks.json --plugin-dir <resources>/libretto …`
  (`agentArgv`, `src/main/agent.ts`); the QA agent drops `--settings` (`hooks: false`) but keeps the plugin.
  `hooks.json` registers `claude-hook.mjs <Event>` for eight events, PreToolUse among them.
- Claude Code plugin contract (plugins and hooks reference, code.claude.com, read 17 Dec through the
  claude-code-guide agent): a plugin's `hooks/hooks.json` is loaded by default, shape `{"hooks": {"PreToolUse":
  [{"matcher": "Bash", "hooks": [{"type": "command", "command": "…"}]}]}}` (the `hooks` wrapper is required);
  `${CLAUDE_PLUGIN_ROOT}` is expanded in `command` and exported to the hook; plugin hooks merge with settings hooks
  and matching hooks run in parallel; exit 2 blocks and Claude reads stderr as the reason; any other non-zero exit
  is a non-blocking «hook failed» notice. A call blocked by a PreToolUse hook never runs, so neither PostToolUse nor
  PostToolUseFailure fires for it (inferred from the docs' definitions, not stated).
- `libretto guard` (Libretto `cmd/libretto/guard.go`): reads `tool_name`, `cwd`, `tool_input.command`; on a block
  prints `libretto guard: blocked …` to stderr and exits 2. Request and push blocks name `## Demo`; the removal
  block says `… is not in HEAD, so removing it loses the change …`. An older `libretto` answers `unknown command
  "guard"` with exit 1.
- Atril's activity feed: `claude-hook.mjs` writes one line per event via `summarise` (`resources/summarise.mjs`);
  the renderer localises known Spanish prefixes (`src/preload/activity-i18n.ts`) and draws a `fail` line with
  `a-fail`.

## Decision log

### Session 2026-12-17
- Q: lane? → A: contract lane: a generated plugin hooks file, a hook change, a renderer string, a payload sync (assumed).
- Q: where does the guard get registered for a session? → A: in the bundled plugin, `resources/libretto/hooks/hooks.json`,
  written by `bundle-libretto.mjs` like `plugin.json` (assumed). Every Claude Code that loads the plugin gets it — Atril's
  works, the QA agent (which has no `--settings`), and anyone running `claude --plugin-dir` on the payload — and
  nothing is written to the person's `~/.claude`. Rejected: adding it to `$ATRIL_HOME/hooks.json`: the QA agent would
  miss it, the plugin's other users too, and a second copy would double every block.
- Q: which `libretto`? → A: `${CLAUDE_PLUGIN_ROOT}/bin/libretto` when executable (the bundled CLI), else the first
  `libretto` on PATH, else nothing (assumed). The plugin's own folder first, because Atril ships it with the app.
- Q: fail open how? → A: the command maps every exit but 2 to 0, and no `libretto` at all to 0 (assumed): an older
  CLI without `guard` (exit 1) would otherwise print «hook failed» on every Bash call.
- Q: how does Atril learn of a block, when no Post event fires for a blocked call? → A: Atril's own PreToolUse hook,
  which runs in parallel with the guard on the same payload, asks the same `libretto` (resolved the same way, with
  `<resources>/libretto` as the root) with that payload when the command mentions `gh`, `glab`, `git` or `rm`, and
  writes «Bloqueado: …» in place of «Ejecutando …» when it answers 2 (assumed). Same binary, same input, same
  verdict. Cost: one extra local process for those commands, and a second forge read for `git push` (the push rule
  asks the forge for the open request). Rejected: reading the next transcript tail for the hook-error tool_result
  (shape undocumented, the line would come late); making the plugin's command call back into Atril (couples the
  plugin to Atril).
- Q: the line's words? → A: a request or push block (stderr mentions `## Demo`): «Bloqueado: la MR no lleva vídeo de
  prueba»; any other block: «Bloqueado: borraría un cambio sin commit» (assumed); kind `fail`. English:
  «Blocked: the MR has no proof video» / «Blocked: it would delete an uncommitted change».
- Q: how long may Atril's check take? → A: 5 s, then no line about it and the usual «Ejecutando …» (assumed): the hook
  must never hold Claude; the guard itself has Claude Code's own hook timeout.
- Q: payload sync? → A: `bundle-libretto.mjs main`, then put back `find-work/tracker.md` and `review-work/SKILL.md` as
  Atril has them (assumed): the five named skill files become byte-identical to `main` a6151ef, and the two kept files
  are Atril's deliberate differences (Reading). If wrong: those two need an upstream change first.
- Q: (fork) one approach? → A: plugin hooks file for the guard + Atril's own PreToolUse asking the same guard for the
  line (assumed); the losers are under the Approach's table. If wrong: register in `$ATRIL_HOME/hooks.json` instead.
- Q: (spec-reviewer) W1402 replaces A2's line? → A: A2 is amended: «Ejecutando …» unless W1402 says blocked (assumed).
- Q: (spec-reviewer) in an automatic work Atril's hook asks before `gh pr create`/`git push` (W59) while the guard blocks
  the same call? → A: a call the guard refuses gets no `ask` from Atril (W1406): asking the person about a call that is
  refused anyway is a question for nothing (assumed).
- Q: (spec-reviewer) the 5 s wait? → A: kept: both hooks run in parallel and Claude Code waits for both, so Atril's
  check costs about what the guard costs (the same binary, same input); 5 s caps a hung CLI far below Claude Code's
  own hook timeout (assumed). Risk row added.
- Q: (spec-reviewer) a `fail` block line feeds W292's `fail` memory? → A: yes, intended: a refused call repeated
  across stops is the same «it keeps failing» signal W292 exists for (assumed).
- Q: (spec-reviewer) «containing the word»? → A: anywhere in the command text, as a whole word
  (`\b(?:gh|glab|git|rm)\b`): `docker run --rm` and `git status` ask the guard; a cheap superset, the guard decides (assumed).
- Q: (spec-reviewer) W1404 against which copy? → A: the working tree of `~/gitrepos/libretto-automata`, which was on
  `main` a6151ef, clean, at sync time; the kept two files get W1405 (assumed).
- Q: (spec-reviewer) W1400 restated W29 and «writes on every bundle» had no failing run? → A: the `agentArgv` part is
  dropped (W29 owns it); the write is named as a ceiling: seen in the sync (rerunning the script left no diff) (assumed).
- Q: (spec-reviewer) nothing proves a real Claude Code loads `hooks/hooks.json`? → A: ceiling named in W1400 and an
  untested line in CLAUDE.md; the video's fake claude runs both registered commands as the docs say Claude Code does (assumed).
- Q: (spec-reviewer) a person who ran `libretto guard install` too? → A: two identical refusals; accepted, out (assumed).
- Q: (spec-reviewer) the QA agent's blocks? → A: refused by the plugin, not shown on the work (it has no Atril hook,
  W29 `hooks: false`); out (assumed).
- Q: tests touch the real `libretto`? → A: no: a fake `libretto` script on a temp PATH or in a temp plugin root
  (assumed). The real binary is driven only in the proof video, against a fake `gh` that is never reached for
  `gh pr create`. Every test file gets a silent fake first on PATH (`test/setup.ts`), so Atril's hook never reaches the
  person's own CLI; a tree where `pnpm dist` built `resources/libretto/bin` would run that bundled one instead
  (accepted: its push rule reads no forge in a test repo without `origin`).

## Outcomes

- Every Claude session Atril starts runs `libretto guard` before each Bash call; a `gh pr create` without a
  `## Demo` video is refused by Claude Code, and the person's `~/.claude/settings.json` is untouched.
- The work's activity feed shows «Bloqueado: la MR no lleva vídeo de prueba» for that call.
- A Mac with no `libretto`, or an old one, keeps working with no notice on every command.
- The bundled payload carries Libretto `main`'s retro, record-work and build-and-check/write-spec changes.

## Scope boundaries

**In:** `scripts/bundle-libretto.mjs` (write `hooks/hooks.json`, export the hooks object); `resources/libretto/**`
(the sync and the new `hooks/hooks.json`); `resources/claude-hook.mjs` and `resources/summarise.mjs` (the block
line); `src/preload/activity-i18n.ts` and `src/preload/i18n-es.ts` (the two English lines); `test/setup.ts`; tests `src/main/libretto-bundle.test.ts`, `src/main/activity.test.ts`,
`src/main/agent.test.ts`; `CLAUDE.md` untested line.

**Out:** changing `libretto guard` itself; a new activity kind or icon; a card or notification for a block; the
guard for OpenCode or Codex sessions; blocking anything in Atril's own hook (the plugin's guard blocks); upstreaming
the two kept payload differences; a real `claude` run; showing a QA agent's block; deduplicating a guard the person
installed in their own settings.

## Constraints

- Never write the person's `~/.claude`, `~/.claude.json`, real `~/.atril` or default tmux server; tests use a temp
  `ATRIL_HOME` and their own socket.
- The hook must never disturb Claude (W-hook rule in `claude-hook.mjs`): any failure in the new check leaves the
  usual line.
- Texts through the localiser with a Spanish source in the hook (S27).
- No network in tests.

## Prior decisions

- 2026-12-17: the guard is registered by the bundled plugin's `hooks/hooks.json`, generated by
  `bundle-libretto.mjs`, never in `$ATRIL_HOME/hooks.json` or `~/.claude` (assumed).
- 2026-12-17: the hook prefers `${CLAUDE_PLUGIN_ROOT}/bin/libretto`, then PATH, and blocks only on exit 2 (assumed).
- 2026-12-17: Atril reads a block by asking the same `libretto` in its own PreToolUse hook; ceiling: a guard rule that
  reads state changing between the two parallel runs (a push whose request is edited in that instant) could disagree
  for that one line (assumed).
- 2026-12-17: the bundled payload keeps Atril's own `find-work/tracker.md` and `review-work/SKILL.md` (assumed).

## Task breakdown

- Generate `hooks/hooks.json` in the bundle script; sync the payload.
- The guard command: bundled first, PATH second, fail open.
- Atril's PreToolUse hook: ask the guard for matching commands, write the block line.
- Localise the two lines.
- Tests; real-app video; gates video.

## Verification criteria

- **W1400** The bundled plugin shall carry `hooks/hooks.json` holding exactly `{"hooks": {"PreToolUse": [{"matcher":
  "Bash", "hooks": [{"type": "command", "command": GUARD_COMMAND}]}]}}`, equal to what `bundle-libretto.mjs` exports
  and writes, so every `claude --plugin-dir <resources>/libretto` session Atril starts (W29) runs the guard on each
  Bash call. Ceiling: the test holds the committed file and the constant; the script writing it is seen in the sync
  (a rerun leaves no diff); a real Claude Code loading it is on the untested list.
  Proof: src/main/libretto-bundle.test.ts the bundled plugin registers the libretto guard
- **W1401** When the guard command runs with a hook payload on stdin, it shall run `${CLAUDE_PLUGIN_ROOT}/bin/libretto
  guard` when that file is executable, else the first `libretto` on PATH, passing stdin through and the guard's
  stderr out; it shall exit 2 when that `libretto` exits 2, and 0 for any other exit or when no `libretto` exists.
  Proof: src/main/libretto-bundle.test.ts the guard command blocks only when libretto says so
  Proof: src/main/libretto-bundle.test.ts the guard command prefers the bundled libretto
- **A2** (amended) When PreToolUse reports Read, Edit, Write, Bash, Grep/Glob or Task, the line shall
  read «Leyendo <file>», «Editando <file>», «Escribiendo <file>», «Ejecutando <first 60 chars of
  the command>», «Buscando <pattern>» or «Lanzando un subagente: <first 80 characters of the
  description>», except a Bash call W1402 reads as blocked; any other tool shall show its name.
  Proof: src/main/activity.test.ts summarises each tool
- **W1402** When PreToolUse reports a Bash command whose text holds `gh`, `glab`, `git` or `rm` as a whole word and the hook's
  `libretto` (W1401's order, `<resources>/libretto` as the plugin root) answers `guard` for that payload with exit 2
  within 5 s, the activity line shall read «Bloqueado: la MR no lleva vídeo de prueba» when its stderr mentions
  `## Demo`, else «Bloqueado: borraría un cambio sin commit», kind `fail`, in place of A2's «Ejecutando …»; any other
  answer, a timeout or no `libretto` leaves A2's line; any other command never runs `libretto`.
  Proof: src/main/activity.test.ts a blocked request reaches the work as a block
  Proof: src/main/activity.test.ts a command the guard lets through keeps its line
- **W1403** The activity feed shall show «Bloqueado: la MR no lleva vídeo de prueba» and «Bloqueado: borraría un
  cambio sin commit» in English as «Blocked: the MR has no proof video» and «Blocked: it would delete an uncommitted
  change».
  Proof: src/main/activity.test.ts the block lines are localised
- **W1404** The five payload files `skills/retro/SKILL.md`, `skills/record-work/SKILL.md`,
  `skills/record-work/forge.md`, `skills/build-and-check/SKILL.md` and `skills/write-spec/SKILL.md` shall be
  byte-identical to Libretto's copy when the maintainer's checkout is present.
  Proof: src/main/libretto-bundle.test.ts the synced skills match libretto
- **W1405** The bundled `skills/find-work/tracker.md` shall use the example key `WEB-1234`, and the bundled
  `skills/review-work/SKILL.md` shall carry Atril's `## Review findings` section.
  Proof: src/main/libretto-bundle.test.ts the bundle keeps atril's own two payload files
- **W1406** If W1402 reads a PreToolUse Bash call as blocked, then the hook shall not print W59's `ask` for it, even in
  an automatic work; a call it lets through still gets the `ask` as before.
  Proof: src/main/agent.test.ts a request the guard refuses is not asked about

## Approach

### Summary

`bundle-libretto.mjs` exports `GUARD_HOOKS` and writes it as `resources/libretto/hooks/hooks.json`; Claude Code loads
it with the plugin Atril already passes. Its command is a short `sh` line that picks the bundled or the PATH
`libretto` and maps every exit but 2 to 0. `claude-hook.mjs`, on a matching Bash PreToolUse, asks that same CLI for
its verdict and writes a «Bloqueado: …» line instead of «Ejecutando …».

### Technical context

Node ESM scripts in `scripts/` and `resources/` (plain `.mjs`, run by Atril's Electron as Node), vitest in
`src/main/*.test.ts` importing them; gates `pnpm -s typecheck && pnpm -s lint && pnpm -s test`. `resources/libretto`
is generated by `bundle-libretto.mjs`, committed. Blast radius: `scripts/bundle-libretto.mjs`,
`resources/libretto/hooks/hooks.json` (new), the five synced skill files and `plugin.json`, `resources/claude-hook.mjs`,
`resources/summarise.mjs`, `src/preload/activity-i18n.ts`, `src/preload/i18n-es.ts`, two test files.

### The approach

- `GUARD_COMMAND` (sh): `L="${CLAUDE_PLUGIN_ROOT}/bin/libretto"; [ -x "$L" ] || L=$(command -v libretto) || exit 0;
  "$L" guard; [ $? -eq 2 ] && exit 2; exit 0`. Stdin and stderr pass through untouched.
- `summarise.mjs` exports `guardLine(stderr)` → the W1402 line, and `GUARD_WORDS` (the prefilter regex
  `\b(gh|glab|git|rm)\b`).
- `claude-hook.mjs`: for `PreToolUse` + `Bash` + prefilter, `spawnSync(libretto, ['guard'], { input: raw payload,
  timeout: 5000, env: { ...env, CLAUDE_PLUGIN_ROOT: <resources>/libretto } })` where `libretto` is the bundled file
  beside the hook (`<script dir>/libretto/bin/libretto`) when executable, else `libretto` from PATH; status 2 →
  `guardLine(stderr)` replaces the summarised line. Any throw → the usual line.
- `localiseActivity` gains the two whole-line matches; `i18n-es.ts` their Spanish.
- Sync: `node scripts/bundle-libretto.mjs main`, `git checkout` the two kept files.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Guard in `$ATRIL_HOME/hooks.json` (Atril's `--settings`) | Misses the QA agent and every non-Atril user of the plugin; Atril-only. |
| Both plugin and settings | Two identical blocks per call. |
| Read the block from the transcript's hook-error tool_result on the next event | Undocumented shape; the line arrives one event late or never if the agent stops. |
| Plugin command calls back into Atril on exit 2 | Couples the generic plugin to Atril's env and file layout. |
| New activity kind `blocked` with its own icon | A new kind touches the type, the icon map and the renderer for one line `fail` already draws. |

### Risks

| Risk | Mitigation |
|---|---|
| `${CLAUDE_PLUGIN_ROOT}` not set when the hook runs | `[ -x ]` fails on `/bin/libretto`, PATH is used; W1401's PATH case covers it. |
| Old `libretto` without `guard` | exit 1 → 0 (W1401 case). |
| A real Claude Code's shell differs from `sh` | The command is POSIX sh; untested with a real Claude Code (accepted, on the untested list). |
| The two parallel guard runs disagree (push rule reads the forge) | Accepted, Prior decisions ceiling. |
| Atril's check hangs | `spawnSync` timeout 5 s, then the usual line; the guard runs in parallel and costs the same. |
| Tests reach the person's own `libretto` | A silent fake first on PATH in `test/setup.ts`. |
| A re-bundle reverts the two kept files | Named in Prior decisions; W1404 only pins the five. |

### Validation and rollback

New cases in `libretto-bundle.test.ts` (W1400, W1401, W1404) and `activity.test.ts` (W1402, W1403), with a fake
`libretto` script. W1402's case must be seen red before the hook change (it would read «Ejecutando gh pr create…»).
The fake must print to stderr and read stdin, or a guard that ignored the payload would pass. Rollback: one revert.

### Complexity deliberately kept

Atril asks the guard a second time instead of trusting a Post event: none fires for a blocked call.

## Checklist

- [x] 1. Payload sync from Libretto `main` (five skills byte-identical, two kept files restored) and `hooks/hooks.json` generated by `bundle-libretto.mjs`, with its guard command, tests first and seen red · Closes: W1400, W1401, W1404, W1405
- [x] 2. Atril's PreToolUse hook asks the guard (silent fake in test setup), writes the block line, skips the auto `ask` for it, localised, tests first and seen red · waits on box 1 · Closes: A2, W1402, W1403, W1406
- [ ] 3. Gates; real-app video: a reopened work whose fake claude reads its own `--settings` and `--plugin-dir` and runs both PreToolUse commands for a `gh pr create` without Demo, with the real `libretto`; gates video; `## Demo` markdown; cold work-reviewer; lessons; land · waits on box 2 · Closes: W1400–W1404 (evidence)
