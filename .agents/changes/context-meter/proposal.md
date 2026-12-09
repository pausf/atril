# context-meter

Tracker: none (idea «Contexto del agente casi lleno» ★ in `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the idea:

> La fila enseña cuánto contexto lleva el agente (de su transcript) y, cerca del límite, un botón «Compactar» que envía /compact solo si lo pulsas.

Brief: show context use only when it matters: from 70 % of the model's window a small «Contexto 78 %» in a neutral tone; from 90 % in the needs-you accent with «Compactar», which sends `/compact` only when pressed, through the existing send path, refused with a Problem when the agent is not idle at its prompt. Window 200k by default, 1M when the model id ends in `[1m]` or the transcript shows usage beyond 200k. Read only the tail of the transcript. Ids from W910.

## Reading

A **new behaviour** on built things. Each work's agent is a Claude Code session; the hook lists its transcripts in `$ATRIL_HOME/transcripts/<session>` (W92), and `src/main/cost.ts` already reads them incrementally for usage (W93) and polls every 30 s, pushing only changes (`atril:cost:changed`). Assistant lines carry `message.usage` (`input_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens`) and `message.model`. The sidebar row (`WorkspaceList.tsx`) is a button (`.ws-row`) with a footer (`.ws-foot`) that holds «Cerrar trabajo»; a second button can live in that footer, not inside the row. Sending to a pane: `sendText` (literal keys, then Enter, used by «Reanudar», W87) and `pasteText` (bracketed paste, the composer, W204). «Idle at its prompt» is what the hook file already tells: `done`, or `needs-you` whose wait is a turn end (W197), not answered (W460) and not behind a subagent (W199) — `hookState` computes the first and last two.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: a reading rule, a window rule, a row, an action and its refusal (assumed).
- Q: where does it show? → A: in the sidebar row only (`WorkspaceList`), not in the work screen's header nor the «Todos» cards: the work screen is being changed by another change right now, and the row is what the idea names (assumed). If wrong: the same hook drawn in one more place.
- Q: what is «context in use»? → A: `input_tokens + cache_creation_input_tokens + cache_read_input_tokens` of the last assistant line of the newest listed transcript whose sum is above 0; output tokens do not count (assumed): they become input on the next turn, and that line will count them.
- Q: which transcript? → A: the last `.jsonl` path in the session's transcripts file: the hook appends a new one when Claude Code starts one (assumed). Subagents' transcripts never count: they have their own context.
- Q: how much is read? → A: the last 1 MiB of that file, never the whole file (assumed). A tail with no usage line gives no reading, so no meter: a tool result larger than 1 MiB after the last answer hides it until the next answer.
- Q: after `/compact`? → A: a `{"type":"system","subtype":"compact_boundary"}` line after the last usage line means the number is stale: no reading until the next answer (assumed; the line's shape was not seen on a real transcript, see Untested).
- Q: window size? → A: 1 000 000 when the usage line's `message.model` ends in `[1m]`, or when any usage line read in this session's tails so far in this run of Atril was above 200 000; else 200 000 (assumed). The memory is per session and lives in main's memory, so a 1M session that compacted below 200k keeps 1M until Atril restarts; after a restart, a compacted 1M session under 140k reads as 200k (shows a meter too early, never too late).
- Q: rounding? → A: `floor(100 × tokens / window)`, so 69,9 % is 69 and shows nothing; capped at 100 (assumed).
- Q: thresholds? → A: below 70 nothing; 70–89 «Contexto {n} %» in `--sub`; 90 and up the same text in `--you-text` plus «Compactar» (assumed).
- Q: a stopped work? → A: no meter and no button: nothing can compact it and its number is the past (assumed).
- Q: how does the window learn it? → A: on the cost poll (W93): every 30 s `refresh` also computes each work's reading and pushes it only when the percent or window changed, on `atril:context:changed`; the window asks once per listed work on mount (`cost.context`) and then follows the push, as subagents do (assumed). No Claude call: it is a file read.
- Q: which send path? → A: `sendText` (literal keys then Enter), the one «Reanudar» uses: a slash command typed key by key is what a person does; a bracketed paste of `/compact` was not measured against Claude Code's command menu (assumed). See Untested.
- Q: «idle at its prompt»? → A: the agent's state (`hookState`) is `done`, or `needs-you` with a turn-end wait (`kindOfWait`). A `paused` agent, a question, a permission, a working agent, an answered wait and a wait behind a running subagent are refused (assumed).
- Q: the refusal's three parts? → A: what: «Ese agente no está esperando en su prompt: compacta cuando acabe su turno.»; cant: «Su contexto sigue como estaba.»; no fix button, because the fix is waiting for the turn to end, which no button can do; «Cerrar aviso» (the catalog's «Dismiss») closes it (assumed). A gone agent answers with W660's existing «reopen» refusal, shown as the composer shows it (`ReplyProblem`, «Volver a abrir»).
- Q: while it is sent? → A: the button reads «Compactando…» and is disabled until main answers; then it is back (assumed). The meter changes only with the next reading.

### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) a session that resumes an earlier transcript inside the pane? → A: accepted: the meter reads the last listed path, which may then be the wrong file until Claude Code starts a new one (assumed). W92 lists a path once, so the order is first use.
- Q: (spec-reviewer) the first poll with no reading? → A: «nothing pushed yet» counts as null, as cost does (`known.get(id) ?? 'null'`): a work with no reading is never pushed (assumed). W912 says so.
- Q: (spec-reviewer) names? → A: main's `createCost({ emit, emitContext })` returns `contextFor(session)` (the reading with tokens) and `context(id)` (`{ percent, window }` or null, by workspace id); IPC `atril:cost:context` → `window.atril.cost.context(id)` and `cost.onContext(cb)` on `atril:context:changed`; compact is `atril:status:compact` → `window.atril.status.compact(id)`; the window's hook is `useContextReadings(ids)` (assumed).
- Q: (spec-reviewer) the answered-wait clause (W460) has no case? → A: compact reads the same `hookState` the row reads; an answered wait is `working` there, proved by W460's own tests. W913 says it in those words and names the ceiling (assumed).
- Q: (spec-reviewer) a damaged `workspaces.json`, keys refused? → A: as `pauseAgent`: the state Problem's sentence first, no `fix`, nothing typed; keys refused (`sendText` false) is W660's `reopen` refusal. W660 is amended to list compacting (assumed).
- Q: (spec-reviewer) text the person left in Claude Code's input, and Automático? → A: both accepted, not handled: Atril never types into the pane except through its own controls, so unsent input is unlikely (the pane is read-only, «Abrir en Terminal» aside), and Automático answers a turn end only while the work is in auto; pressing «Compactar» there races its «Sigue» like any composer message does (assumed).
- Q: (spec-reviewer) the `reopen` refusal on the row? → A: the composer's `ReplyProblem`: cant «Su contexto sigue como estaba.», «Volver a abrir» does W661's reopen-then-select. W661 is amended to list compacting (assumed). The compact refusal has its own slot per row, independent of the close refusal (W135): both can show.
- Q: (spec-reviewer) «Descartar»? → A: the catalog's «Dismiss», «Cerrar aviso» (fixed above).
- Q: (spec-reviewer) the real-app photo with a live row? → A: seeded rows read «parado» before (lessons, nextup-one-line · 6), which hides the meter. If that happens again the box closes with jsdom as the only proof of the row, said in the box (assumed).

## Outcomes

- A work whose agent has used 70 % or more of its model's context window shows «Contexto 78 %» in its sidebar row, in a neutral grey.
- From 90 % the same text takes the needs-you accent and the row's footer offers «Compactar».
- «Compactar» types `/compact` into that work's agent pane only when pressed and only while the agent waits at its prompt; otherwise the row shows why it did not.
- Below 70 %, with no transcript, or for a stopped work, the row shows nothing new.

## Scope boundaries

**In:** `src/main/cost.ts` (the reading and its push), `src/main/status.ts` (`compactAgent`), `src/main/index.ts` (IPC and emit), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/renderer/context.ts` (new hook and rule), `src/renderer/components/WorkspaceList.tsx`, `src/renderer/styles.css` (`.ws-ctx`, `.ws-compact`), `src/renderer/mockApi.ts`; tests `src/main/context.test.ts`, `src/main/compact.test.ts`, `src/renderer/context.test.ts` (all new); `CLAUDE.md` «Last landed» and «Untested with real data».

**Out:** the work screen's header and the «Todos» cards; Claude Code's own auto-compact; automatic compaction or any automatic message; the cost total (W93) and how it is read; output tokens; subagents' contexts.

## Constraints

- No Claude call and no message to an agent without the person's click (CLAUDE.md «Quota»).
- Texts through `t()`, English key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens (`--sub`, `--you-text`).
- A transcript can be hundreds of MiB: never read whole for this.
- Tests use their own tmux socket and a temp `ATRIL_HOME`.

## Prior decisions

- 2026-12-09: context in use = input + cache write + cache read of the newest main-transcript answer, from its last 1 MiB (assumed).
- 2026-12-09: window 1M when the model ends in `[1m]` or a reading above 200k was seen this run; else 200k (assumed).
- 2026-12-09: the meter lives in the sidebar row only; «Compactar» types `/compact` with `sendText`, only at the prompt (assumed).

## Task breakdown

- Tests first, red: reading (W910), window (W911), push (W912), compact action (W913), row (W914), refusal and busy (W915).
- Main: `contextOf` in `cost.ts` and its emit in `refresh`; `compactAgent` in `status.ts`; IPC.
- Window: `useContextReadings` hook, row text and button, Problem, CSS, Spanish.
- Real app photo of a row at 92 %.

## Verification criteria

- **W910** When main reads a session's context, it shall take the last path ending `.jsonl` in `$ATRIL_HOME/transcripts/<session>`, read at most its last 1 MiB (1 048 576 bytes), and answer the tokens of the last line, in file order, whose `message.usage` sums `input_tokens + cache_creation_input_tokens + cache_read_input_tokens` above 0 (a missing or non-numeric field counts 0; `output_tokens` never counts); it shall answer nothing when the transcripts file or that transcript is missing, when no such line lies in the tail, or when a line with `type` `system` and `subtype` `compact_boundary` comes after it. Lines of other transcripts and of `subagents/` never count. Ceiling: one test holds a case per clause.
  Proof: src/main/context.test.ts the context is the newest answer's input in the tail
- **W911** The reading's window shall be 1 000 000 when that line's `message.model` ends in `[1m]`, or when any usage line read from that session's tails since Atril started summed above 200 000; else 200 000. Its percent shall be `floor(100 × tokens / window)`, at most 100. Ceiling: one test holds a case per clause.
  Proof: src/main/context.test.ts the window is 1M only when the model or the usage says so
- **W912** Every 30 s, with the cost poll (W93), main shall compute each workspace record's reading and push `atril:context:changed` with the workspace id and `{ percent, window }` (or null) only when it differs from the last one pushed for that id, an id never pushed counting as null; `cost.context(workspaceId)` (`atril:cost:context`) answers the same `{ percent, window }` or null on demand, null for an unknown id.
  Proof: src/main/context.test.ts the reading is pushed only when it changes
- **W913** When the person presses «Compactar» (`status.compact(id)`), main shall type `/compact` and Enter into that workspace's own pane (`sendText`) only if the agent state the row reads (`hookState`, where an answered wait (W460) and a turn end behind a running subagent (W199) read `working`) is `done`, or `needs-you` with a turn-end wait; otherwise it shall type nothing and answer «Ese agente no está esperando en su prompt: compacta cuando acabe su turno.» with no `fix`. A damaged or unreadable `workspaces.json` answers its state Problem's sentence with no `fix`, typing nothing, as pausing does; a session or pane that is gone, or keys the pane refuses, answer W660's refusal. Ceiling: one test holds a case per state (working, question, permission, paused, behind a subagent, turn end, done, gone); the answered wait is W460's state and is proved by W460's tests.
  Proof: src/main/compact.test.ts compact types /compact only at the prompt
- **W914** A sidebar row whose work is not stopped (W700) and whose reading is 70–89 % shall show «Contexto {n} %» (`.ws-ctx`, colour `--sub`) and no «Compactar»; from 90 % it shall show the same text with class `full` (colour `--you-text`) and a «Compactar» button in its footer, before «Cerrar trabajo», named «Compactar el contexto de {branch}»; below 70 %, with no reading, or for a stopped work, neither. Ceiling: one test holds a case per clause; the colours are read from `styles.css`.
  Proof: src/renderer/context.test.ts the row shows the context only from 70 %
- **W660** (amended) When answering a card, composing, pausing, resuming or compacting finds the workspace's agent gone, or its pane refuses the keys, then main shall answer «No se pudo enviar: ese trabajo ya no está» (unchanged, so N3 still reads it as gone) with `fix: 'reopen'`; its other refusals carry no `fix`. Ceiling: one test holds a case per call.
  Proof: src/main/status.test.ts a reply to a gone agent offers to reopen it
  Proof: src/main/compact.test.ts compact types /compact only at the prompt
- **W661** (amended) When a card answer, the composer or «Compactar» gets `fix: 'reopen'`, its `Problem` shall offer «Volver a abrir» instead of «Volver a intentar» (W915 says what «Compactar»'s Problem offers otherwise); pressing it shall reopen the workspace as W141 (`workspaces.reopen(id, false)`), then re-list and select it, and on a W142 refusal show that refusal's sentence, W143's «Su agente no sigue hasta que lo vuelvas a abrir.», its detail and its own fix button (`forget`, `terminal`, as W143 does after W135) in its place; the composer keeps its text. Ceiling: one test per place holds both paths; for «Compactar», the offer is proved and the reopen path is the shared `ReplyProblem`'s.
  Proof: src/renderer/components/composer.test.tsx a gone reply offers to reopen
  Proof: src/renderer/components/agentcard.test.tsx a gone answer offers to reopen
  Proof: src/renderer/context.test.ts compact sends once and shows a refusal
- **W915** While «Compactar» waits for main's answer it shall read «Compactando…» and be disabled; a refusal shall show under the row as a Problem with main's text, «Su contexto sigue como estaba.», no fix button (the fix is waiting for the turn to end, which no button does), and «Cerrar aviso», which closes it; W660's `reopen` refusal shows main's text, «Su contexto sigue como estaba.» and «Volver a abrir» (W661, the composer's `ReplyProblem`); pressing «Compactar» again clears the last refusal before asking main. The compact refusal has its own place under the row, independent of the close refusal (W135). Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts compact sends once and shows a refusal

## Approach

### Summary

`cost.ts` gains `contextFor(session)`: it reads the transcripts file, opens the last transcript, reads `min(size, 1 MiB)` bytes from the end, drops the first partial line when it started mid-file, and walks the lines keeping the last usage line (and whether a compact boundary follows it). `createCost({ emit, emitContext })` keeps a `Set` of sessions seen above 200k and a map of last-pushed readings; it returns `contextFor(session)` and `context(id)`; `refresh` computes the readings beside the cost and calls `emitContext`. IPC: `atril:cost:context` (on demand) and `atril:context:changed` (push) under `window.atril.cost` (`context`, `onContext`); `atril:status:compact` under `window.atril.status.compact`. `status.ts` gains `compactAgent(id, run)`, the `pauseAgent` pattern with the idle check. The window gets `useContextReadings(ids)` (the `useSubagents` pattern) and `contextLevel(reading)` → `null | 'near' | 'full'`; `WorkspaceList` draws the text inside the row and the button in the footer.

### Technical context

Electron + TypeScript + React 19; vitest (jsdom for the window with `mockApi`, plain node and a private tmux socket for main). `refresh` already lists records every 30 s (`POLL_MS`).

### The approach

- **Tail.** `open` + `fh.read(buf, 0, len, size - len)`; when `size > len`, text starts after the first `\n`.
- **Window.** `model.endsWith('[1m]') || seen.has(session)`; any usage line over 200 000 in a tail adds the session to `seen`.
- **Push.** `known` map per id with `JSON.stringify(reading)`, as cost's.
- **Compact.** `orProblem(readState('workspaces'))` first, as `pauseAgent`; `liveWorkspace` → `gone()`; `hookState(session)` must be `done`, or `needs-you` with `kindOfWait(hookFile) === 'turn-end'` (hookState already turns an answered wait and one behind a subagent into `working`); then `sendText(paneId, '/compact')`, false → `gone()`.
- **Row.** Text inside `.ws-row` after the subagents line; button in `.ws-foot` before «Cerrar trabajo»; a map of compact refusals by id, separate from `refusal`; `Problem` with `onClose` for a plain refusal, `ReplyProblem` for `reopen`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Window polls `context.get` every 30 s itself | A second timer per window for what the cost poll already walks. |
| Read the whole transcript incrementally like cost | Keeps every session's offsets; the brief asks for the tail, and the last answer is all that matters. |
| Paste `/compact` with the composer's `pasteText` | Not measured with Claude Code's command menu; typed keys are what a person does. |
| Compact on its own at 90 % | Spends quota without a click (CLAUDE.md «Quota»), and Claude Code already auto-compacts near the limit. |

### Risks

| Risk | What catches it |
|---|---|
| A huge file read whole | W910's case with a usage line only before the last MiB answers nothing. |
| `/compact` typed while Claude works | W913's refusals per state, with a send-keys spy. |
| A wrong window shows 100 % on a 1M session | W911's cases; the memory of >200k per session. |
| The compact boundary's shape differs | Untested with real data; worst case the meter stays until the next answer. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert: nothing stored changes.

### Complexity deliberately kept

- The per-session memory of >200k: without it a 1M session that compacted reads against 200k.

## Checklist

- [x] main: `contextFor` and its push (W910–W912), `compactAgent` (W913), IPC, each test red first
- [x] window: hook, row text and «Compactar», refusal, CSS, Spanish (W914, W915), each test red first
- [x] the real app: three live works opened over CDP with a fake `claude` (92 % terminado with «Compactar», 78 % trabajando, 60 % nothing); «Compactar» on a working agent showed the refusal, on a done one typed `/compact` into its pane (seen with `capture-pane`); photos `context-row.png`, `context-refused.png` under the session scratchpad
