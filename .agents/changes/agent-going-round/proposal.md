# agent-going-round

Tracker: none (idea «Avisar si un agente da vueltas» ★ in `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, from `bocetos/ideas.html`:

> Avisar si un agente da vueltas ★ — Si un agente repite el mismo comando que falla 3 veces, la fila lo dice («atascado en pnpm test») antes de que gaste más.

Brief: the same failing Bash command 3 times in a row (text normalised for whitespace, each one ending in a non-zero exit or an error) makes the row and the work header say «Atascado en <short command>» in the needs-you accent, with «Pausar» (W86) on that line, and sends one Mac notice through the existing path, settings and grouping. It clears as soon as a different command or a success follows. Atril never interrupts the agent by itself. No automatic Claude calls. Criterion ids from W930.

## Reading

A **new signal on existing surfaces**. Today the hook (`resources/claude-hook.mjs`) only listens to `PostToolUse` and marks a failed Bash with A3's line «✗ <cmd> falló» from `tool_response.exit_code`/`error`/`interrupted`. Claude Code's current hooks reference (code.claude.com/docs/en/hooks, read 9 Dec 2026) says a tool that fails — for Bash, a command that exits non-zero, whose `error` starts `Exit code N` — fires **`PostToolUseFailure`** (`tool_name`, `tool_input`, `error`, `is_interrupt`), not `PostToolUse`; Atril does not register it (`HOOK_EVENTS` in `src/main/agent.ts`). So the source of truth for «a Bash command failed» is `PostToolUseFailure` for `Bash`, plus A3's `PostToolUse` reading for older Claude Codes; «it succeeded» is a `PostToolUse` for `Bash` that A3 does not read as failed. The hook already carries per-session memory in the state file across events (W292's `fail`, `lastStop`, `repeat`); the streak lives there too. The row's subtitle reads the activity feed's first line (`readActivity`, which already puts W199/W290's «Esperando a …» on top); Trabajo's header shows no activity line today, so the header line is a new consumer of the same feed; notices go `createStatus` → `avisos.onAgent` → `notifier.notify`.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: a hook memory, a feed line, two surfaces, a notice kind (assumed).
- Q: which event says a command failed? → A: `PostToolUseFailure` with `tool_name: 'Bash'` (any `error`, interrupts included), and a `PostToolUse` for Bash that A3 reads as failed; Atril registers `PostToolUseFailure` and treats it as a tool event (state `working`, A8), and its activity line is A3's «✗ <first 60> falló» (assumed). A3 and A8 amended.
- Q: what is «the same command»? → A: the `tool_input.command` with every whitespace run collapsed to one space and trimmed; compared through its SHA-1 (first 16 hex), so the whole command never reaches disk (A1); the file keeps only its first 60 characters for display, like A2/A3 (assumed).
- Q: what breaks «in a row»? → A: only Bash results and the person: a successful Bash removes the streak, a failed different Bash starts a new one at 1, a `UserPromptSubmit` removes it (the person stepped in); Read, Edit and every other tool leave it as it is, so «edit, run the same failing test» still counts (assumed). If wrong: one condition in the hook.
- Q: subagents? → A: a payload with `agent_id` (a subagent's tool) neither counts nor clears: the streak is the main agent's (assumed).
- Q: when does the line show? → A: while the streak is at 3 or more and the work's effective state is `working`; never while paused, needs-you, done or stopped (the card, W293's loop, speaks then), and below W199/W290's waiting line (assumed).
- Q: «short command»? → A: the stored first 60 characters, as the row already cuts with «…» by CSS (assumed).
- Q: which notice? → A: a new work notice kind `stuck`, sent once per streak (identified by its key and the time of its first failure) when main first sees it at 3 while working, never on main's first pass (as W15). It rides the «Te pregunta» (`ask`) settings row (`typeOf`), so mute, list, focus, quiet hours and «Agrupar» apply unchanged; V18 groups it with the agent notices and V11 marks it read when the state changes (pausing included) (assumed). Mac: «{work} está atascado» / «Atascado en {cmd}», a click opens the work, no reply field (assumed).
- Q: «Pausar»? → A: the existing `status.pause` (W86: Escape plus the mark), only on the person's press; an error stays beside the button, as on the Todos card (assumed).
- Q: (spec-reviewer) new `fail` lines from `PostToolUseFailure` now feed W292's `fail`, so W292's `repeat` and W293's «Se repite» card start working on real failures? → A: yes, intended: W292 already promises «the newest failed-Bash line»; it never saw one from a current Claude Code. W292/W293's text stays (assumed).
- Q: (spec-reviewer) which «working» for the line and the notice? → A: one condition, **stuck-visible**: no pause mark, the hook file's `state` is `working` with no `waiting`, and `stuck.n` ≥ 3. That excludes W199 (only on turn-end/done files), W290 (`waiting: 'shell'`) and Automático's answered waits (their file says `needs-you`) (assumed). W932 and W934 both use it.
- Q: (spec-reviewer) a streak already at 3 when Atril starts? → A: the first pass records it in `notifiedStuck` and announces nothing, as W15 (assumed).
- Q: (spec-reviewer) the pause mark writes no hook event, so the feed would keep «Atascado»? → A: the activity feed watches `paused/` beside `state/` (assumed).
- Q: (spec-reviewer) opening the work and the badge? → A: `stuck` is an agent notice: V20 counts it per workspace, V21 marks it read on opening, V13 shows its detail (amended in spec-avisos.md) (assumed).
- Q: (spec-reviewer) `.agents/specs/README.md` mirrors A3/A8? → A: it is generated by `libretto wiki` at landing, not hand-edited (assumed).
- Q: (work-reviewer) one failed call reported through both `PostToolUse` and `PostToolUseFailure`? → A: counted once: the streak keeps the last counted `tool_use_id` (`id`) (assumed).
- Q: (build) the full suite once saw the feed emit «Atascado» after the pause? → A: two feed passes ran at once and the older one finished last; `createActivity` now runs one pass at a time (assumed).
- Q: the Todos cards? → A: unchanged: they already show the feed's first line and their own «Pausar» (assumed).

## Outcomes

- An agent that runs the same failing command three times in a row shows «Atascado en pnpm test» in the needs-you colour on its row and in Trabajo's header, with «Pausar» beside it.
- The Mac says it once («PF-1 está atascado» / «Atascado en pnpm test»), under the «Te pregunta» notification setting.
- The line goes as soon as the agent runs something else, the command passes, or you write to it.
- Atril never stops the agent by itself.

## Scope boundaries

**In:** `resources/claude-hook.mjs`, `resources/summarise.mjs` (+ `summarise.d.mts`), `src/main/agent.ts` (`HOOK_EVENTS`), `src/main/pause.test.ts` (W86's case for the new event), `src/main/status.ts` (the line and the notice), `src/main/activity.ts` (the line, the `paused/` watch), `src/main/index.ts` (wiring), `src/main/notify.ts` (`present`), `src/preload/api.ts` (`ActivityKind`, `AvisoKind`), `src/preload/activity-i18n.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/WorkspaceList.tsx`, `src/renderer/components/Workspace.tsx`, a new `src/renderer/components/StuckLine.tsx`, `src/renderer/styles.css`, `src/renderer/mockApi.ts`, `src/renderer/flow/ActivityFeed.tsx` (the icon map must name every `ActivityKind`: `stuck` takes `needs-you`'s icon); tests `src/main/agent.test.ts` (the registered events), `src/main/activity.test.ts`, `src/main/status.test.ts`, `src/main/notify.test.ts`, `src/renderer/stuck.test.ts` (new). `spec-avisos.md`: `src/main/avisos.ts`, `src/renderer/avisos/Avisos.tsx`, tests `src/main/avisos.test.ts`, `src/renderer/avisos/avisos.test.ts`. `CLAUDE.md` «Last landed».

**Out:** stopping or answering the agent automatically; tools other than Bash; a new Ajustes row; the go-on card (W293); the Todos overview; the context-use meter another change adds to the row.

## Constraints

- A1: the hook never writes a raw payload; the command reaches disk only as a hash and its first 60 characters.
- Texts through `t()`, Spanish in `src/preload/i18n-es.ts`; the colour is the `--you-text` token.
- No automatic Claude call and no key sent to the agent by this feature.
- Tests on their own tmux socket and a temp `ATRIL_HOME`.

## Prior decisions

- 2026-12-09: a failed Bash is `PostToolUseFailure` for Bash, or A3's failed `PostToolUse`; Atril registers `PostToolUseFailure` (assumed).
- 2026-12-09: the streak is the hook's, in the state file as `stuck: { key, cmd, n, since, at }`, hashed key, 60-character `cmd`; Bash results and `UserPromptSubmit` move it, nothing else (assumed).
- 2026-12-09: «Atascado en {cmd}» is a feed line on top while working at n ≥ 3; one `stuck` notice per streak on the `ask` settings row (assumed).

## Task breakdown

- Tests first, red: the hook's streak, the feed line, the notice once per streak, the Mac text, the row and header with «Pausar», Avisos' label/line/grouping.
- Hook: `PostToolUseFailure`, `stuckAfter` in `summarise.mjs`, the state memory.
- Main: `stuckLine` in `status.ts`, `readActivity`, `createStatus`'s `stuck` callback, `present`, `typeOf`, avisos kind.
- Window: `StuckLine` in the row and the header, CSS, Spanish, Avisos label and line.
- Real-app photo with a hand-seeded stuck state.

## Verification criteria

- **W930** When a Bash call of the main agent (no `agent_id` in the payload) ends, the hook shall keep in the session's state file, carried unchanged across every other event, `stuck: { key, cmd, n, since, at, id }`: a failure whose `tool_use_id` equals the stored `id` changes nothing; on a failure (`PostToolUseFailure` for Bash, or a `PostToolUse` for Bash that A3 reads as failed) whose key — the SHA-1, first 16 hex characters, of `tool_input.command` with whitespace runs collapsed to one space and trimmed — equals the stored key, `n` grows by 1 and `at` becomes now; on a failure with another key, or with none stored, it becomes `{ key, cmd: the first 60 characters of the collapsed command, n: 1, since: now, at: now }`, each with `id` the call's `tool_use_id` when it has one; on a `PostToolUse` for Bash that A3 does not read as failed, and on `UserPromptSubmit`, it is removed. The whole command is never written. Ceiling: one test holds a case per clause.
  Proof: src/main/activity.test.ts the same failing command is counted in a row
- **W931** Atril's hook settings shall register Claude Code's `PostToolUseFailure` event with the same hook command as the other events.
  Proof: src/main/activity.test.ts the failure event is registered
- **W932** While a work is stuck-visible — no pause mark (W86), its hook file's `state` is `working` with no `waiting` (so neither W199 nor W290 holds), and `stuck.n` ≥ 3 — the first line of its activity shall be «Atascado en {cmd}» (kind `stuck`, the stored `cmd`); otherwise no such line; after a pause through Atril the feed drops it without waiting for a hook event.
  Proof: src/main/status.test.ts a command failing three times in a row tops the feed while working
  Proof: src/main/status.test.ts a pause drops the stuck line from the feed without a hook event
- **W933** While a work reads `working` in the window and its first activity line is of kind `stuck`, its sidebar row and Trabajo's header shall show it, localised («Stuck on {cmd}» in English), in the `--you-text` colour, with a «Pausar» button that calls `status.pause` for that work (W86) and shows a refusal's text beside it; the row then shows no other activity subtitle. Without such a line, or in any other state (a dead pane can leave a `working` file behind), neither shows it.
  Proof: src/renderer/stuck.test.ts a stuck agent says so on its row and header with pause
  Proof: src/renderer/stuck.test.ts a stopped or paused work shows no stuck line
- **W934** When main's poll sees a stuck-visible work (W932) whose streak (`key` and `since`) it has not seen before, it shall record the streak and, unless this is its first pass, call its `stuck` callback with «Atascado en {cmd}», which main adds as a `stuck` notice through `avisos.onAgent`; the poll sends no key and no text to the agent.
  Proof: src/main/status.test.ts a stuck agent is announced once per streak and never interrupted
- **W86** (amended) When the person pauses a working workspace (Trabajo → Pausar, ⌘⇧P, its card, or W933's line), main shall send
  Escape to that workspace's recorded agent pane and write `$ATRIL_HOME/paused/<session>`; while that mark
  exists the workspace's effective state shall be paused, read as stopped by every consumer of the state; a
  PreToolUse, PostToolUse or PostToolUseFailure shall not clear it; pausing shall be refused unless the state is working. One
  test holds a case per clause.
  Proof: src/main/pause.test.ts pausing interrupts only that agent
- **W177** (amended) Main shall build each Mac notification as: for `ask` «{work} te pregunta» with the question after «Te pregunta: » as body (else «Claude te necesita»); `done` «{work} ha terminado su turno» with the hook text; `stuck` «{work} está atascado» with its text localised as an activity line and no reply field; `stopped` «{work} se ha parado» / «Su terminal se ha cerrado.»; `idle` «{work} te espera» / «Desde hace {m} min. Solo te lo recuerdo una vez.»; `qa` «QA terminada en {work}» / W181's count; `radar` «Dos trabajos tocan lo mismo» / W182's sentence; `review` «Te piden revisión», `comment` «Comentario nuevo en tu MR», `ci` «La CI falla en tu MR», `cipass` «La CI vuelve a pasar», `merged` «MR fusionada», `closed` «MR cerrada», `gone` «Ya no está abierta», `following` «MR nueva en lo que sigues», `opened` «Has abierto una MR», each with the MR title as body; `quota` W183's text. `{work}` is the record's `jiraKey`, else its branch; a work's notification carries its repo's name as subtitle; none is titled «Atril». (Bug 7.)
  Proof: src/main/notify.test.ts every type is titled by what it is about
- **A3** (amended) If `PostToolUseFailure` reports a Bash command, or `PostToolUse` reports a Bash command that failed — a non-zero exit code, an error or
  an interruption in the tool response — then the line shall read «✗ <first 60 chars> falló».
  Proof: src/main/activity.test.ts failed command is marked
- **A8** (amended) When UserPromptSubmit fires, the line shall read «Le has escrito: <first 80
  characters of the prompt>», and PreToolUse / PostToolUse / PostToolUseFailure shall set the agent state to `working`.
  Proof: src/main/activity.test.ts prompt line is short and tool events mean working

## Approach

### Summary

The hook gains one event and one piece of memory; main turns that memory into a feed line and a notice; the window draws the line where the row and header already draw activity, plus a button that calls the existing pause.

### Technical context

Electron + TypeScript + React 19; vitest (node for main and the real hook under a test tmux socket, jsdom with `mockApi` for the window). The hook runs as Atril's own Electron in Node mode and rewrites `state/<session>.json` on every event with `...memory`.

### The approach

- **Hook.** `summarise.mjs` exports `stuckAfter(prev, event, payload, now)` (pure, `node:crypto` for the hash) and its `PostToolUseFailure` case returns A3's line for Bash. `claude-hook.mjs` adds `PostToolUseFailure: 'working'` to `STATES` and spreads `stuck` into `memory`. `agent.ts` adds the event to `HOOK_EVENTS`.
- **Feed.** `status.ts` exports `stuckLine(session)`: the hook file's `stuck` when stuck-visible (no pause mark, file `state: 'working'` with no `waiting`, `n ≥ 3`). The feed also watches `$ATRIL_HOME/paused/`, so a pause mark re-reads it. `readActivity` tops with `waiting ?? stuck ?? decided`, kind `'stuck'`.
- **Notice.** `createStatus` gains `stuck?: (ws, text) => void`; on every pass, for each stuck-visible work, a `notifiedStuck` map keyed by work id holds `${key}|${since}`; a new value calls `stuck` only when `seeded` (the first pass records only). `index.ts` wires it to `tell(avisos.onAgent(ws, 'stuck', text))`.
- **Kinds.** `AvisoKind` and `WorkKind` gain `stuck`; `typeOf('stuck')` is `ask`; `ANSWERED` holds it (V11, V18); `present` and Avisos' `line`, `label`, `KINDS`, `AGENT` and detail rendering learn it.
- **Window.** `StuckLine({ workspaceId, line })` renders `<div class="stuck-line">` with the localised text and a «Pausar» button; `WorkspaceList` renders it after the row's button (a button cannot nest in a button) and hides `ws-act`; `Workspace` renders it under the header's title line.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Count failures from the transcript's `tool_result.is_error` in main | Reads the transcript on every poll for every work; the hook already sees each result once and owns the per-session memory. |
| Count from activity lines («✗ … falló») | They keep only 60 characters, so two commands sharing a prefix would count as one. |
| Keep the whole command in the state file | Breaks A1's «only short summaries leave the hook». |
| A new Ajustes row for the notice | More settings for one signal that is, in effect, «the agent needs you». |
| Send Escape at 3 automatically | The brief says never interrupt by itself. |

### Risks

| Risk | What catches it |
|---|---|
| A Claude Code that sends failures only through `PostToolUse` | A3's reading stays; W930's test feeds both events. |
| `PostToolUseFailure` unknown to an older Claude Code | It ignores unknown hook events; nothing else changes. |
| The row grows by a line for a stuck agent | Only while stuck; drive photo. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert: an extra `stuck` field in a state file is ignored by older code.

### Complexity deliberately kept

- `since` in the streak: without it a streak that clears and comes back on the same command would never notify again.

## Checklist

- [x] hook: `PostToolUseFailure` registered (W931, A3, A8) and the streak (W930), tests red first
- [x] main: the feed line (W932), the notice once per streak (W934), `present` (W177), avisos kind (spec-avisos), tests red first
- [x] window: `StuckLine` in row and header with «Pausar» (W933), Avisos label and line, Spanish, tests red first
- [x] the real app: a hand-seeded stuck work on a live test tmux socket; row and header read «Atascado en pnpm -s vitest run …» in the accent with «Pausar» (the first photo showed the row's button squeezed to «P…», fixed with `flex-shrink: 0`); photo under the session scratchpad. The Mac notice was not seen for real
