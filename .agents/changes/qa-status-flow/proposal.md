# qa-status-flow

Tracker: none (QA round of 16 Dec on main `cdc7b29`, findings in `bocetos/qa-final-hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the brief for this change:

> **M1:** a new work shows a queued idea from main as its «Cambio». stage.ts:32 takes the newest changes/ folder without skipping `Queued:` ones.
> **M3:** «terminado» appears after the first answer, before any checklist exists (rule W220).
> **M4:** «trabajando» shows while the agent is idle at the prompt.
> **M5:** «Copiar informe» lists every Outcome as done, and the open boxes appear nowhere (report.ts:70-72). Make the report honest: done vs still open.
> **Pulido 4:** the work header says «· claude» (PR #40 promised never to show it).
> **Pulido 5:** Actividad says «Claude ha terminado» on a blocked Stop.
> **Pulido 6:** the «Todos» view lacks the context meter/«Compactar» and sorts cards differently from the sidebar.

The QA report's own words (Spanish, as written):

> **M1.** Pasos: con ideas en cola en main (dark-checkout, retry-queue), crea un trabajo nuevo o pulsa «Retro». Esperado: «Entrada», sin cambio. Visto: «Cambio: dark-checkout» (shop-web) y «Cambio: retry-queue» (acme y los dos de retro).
> **M3.** Pasos: trabajo con petición en acme; el agente contesta la primera vez (aún no hay checklist). Esperado: «te necesita» o «en espera». Visto: «terminado» con su check.
> **M4.** Pasos: abre un trabajo sin texto, o reabre uno. Esperado: «en espera». Visto: «trabajando» con la rueda hasta que el agente recibe algo.
> **M5.** Pasos: cambio con 2 de 4 casillas, pulsa «Copiar informe». Esperado: «Qué se hizo» con lo cerrado; «Qué no se hizo» con las 2 casillas abiertas. Visto: «Qué se hizo» copia todos los Outcomes; las casillas abiertas no salen en ningún sitio.
> **Pulido 4.** Cabecera del trabajo. Dice «shop-web · claude» (PR #40 prometía no enseñar nunca «claude»).
> **Pulido 5.** Actividad. Dice «Claude ha terminado» en un Stop bloqueado, cuando el agente sigue.
> **Pulido 6.** Vista Todos. No enseña «Contexto 94 %» ni «Compactar», y ordena las tarjetas distinto que la barra lateral.

## Reading

Seven **bugs**: each is something already built that behaves against what it promises or against what the person sees. Causes, each read in the code on `origin/main`:

- **M1.** `changeFolders` (`src/main/flow/stage.ts:20`) sorts every folder under `.agents/changes/` by modification time, and `stageOf` takes the first. A worktree checked out from main carries main's queued ideas (`/libretto-queue` writes a `proposal.md` with `Queued: <date>` above its first `## `), so the newest queued idea becomes the work's «Cambio». The same list feeds the documents (`readDocs`), the report, the QA criteria, the «while away» card, the lens review's ask and the panel's `currentChange` — all wrong the same way. Only the Libretto screen's queue (`librettoState`) wants the queued ones.
- **M3.** The hook (`resources/claude-hook.mjs`, W220) writes `done` on any Stop with no open box anywhere and no question. Before a change has a checklist there is no open box, so the first answer reads «terminado».
- **M4.** A work started with no text (or reopened, which never sends one) has no state file until the first hook fires, or keeps the previous run's; `hookState` (`src/main/status.ts`) answers `working` for a missing file and the old state for an old one.
- **M5.** `reportText` (`src/main/flow/report.ts:66-72`) puts the whole `## Outcomes` section under «What was done» and lists the boxes only inside Evidence; the open boxes never appear as not done.
- **Pulido 4.** `Workspace.tsx:122` renders `${ws.repoId} · ${ws.agent}`; `ws.agent` is always `claude`. The row (rows-and-welcome) reads «repo · model» or «repo».
- **Pulido 5.** The hook writes the Stop's activity line (`summarise`, «Claude ha terminado» when the transcript has no words) before deciding whether the Stop is blocked (W217).
- **Pulido 6.** `AgentsOverview` sorts with `overviewOrder` (W81/W224: needs-you, working by activity, stopped by branch) while the sidebar keeps the records' order; the cards never read `useContextReadings`.

## Decision log

### Session 2026-12-16
- Q: lane? → A: contract lane: seven bugs, several criteria amended (assumed).
- Q: M1, where is a queued folder left out? → A: in `changeFolders` itself, so every reader of «the current change» skips it; `librettoState` asks for them with `{ queued: true }`. The queue marker is read as `librettoState` reads it: a `Queued: YYYY-MM-DD` line above the first `## ` heading of `proposal.md` (one definition, exported from `stage.ts`) (assumed).
- Q: M1, a work started from a queued idea («Empezar» on the queue, `startQueued`)? → A: `startQueued` removes the `Queued:` line in the work's first commit, so that folder is the work's change as before (assumed, read in `src/main/libretto.ts:176-190`).
- Q: M3, in the hook or in main? → A: in main (assumed). The hook knows only `cwd`; telling «just started» from «landed» needs the work's base commit (F6 vs F10), which main has. Main already rewrites the hook's state (W580, W460, W199).
- Q: M3, which state? → A: `needs-you` with a turn-end wait («te necesita» with the turn's words), as the QA report expected; it notifies as a turn end does today (V3 reads «Claude dice: …» as `done` kind) (assumed).
- Q: M3, which stages? → A: Entrada, Spec and Plan: no checklist yet, so nothing can be finished. Construir already blocks (W217); Terminado, Aterrizado and «sin Libretto» keep `done` (assumed). A review session (no flow, W91) keeps `done`.
- Q: M4, a new state or `needs-you`? → A: a new state `idle`, written «en espera» («waiting») (assumed). `needs-you` would ring a Mac notice the moment a work is opened, put a «Ha terminado su turno» card with «Sigue» on an agent that was never given anything, and let Automático press «Sigue» on it.
- Q: M4, how does main know the agent sits at its prompt? → A: main writes the state file `{ state: 'idle', at }` itself just before it starts an agent with no first message (a new work with no text, every reopen); the first hook event overwrites it. A missing file still reads `working` (the agent given a first message, before its `UserPromptSubmit` lands) (assumed).
- Q: M4, Claude Code's idle reminder after a minute at the prompt? → A: it keeps `idle` as it keeps a wait (W195): no «Claude te necesita», no notice (assumed).
- Q: M4, can «Compactar» run on an idle agent? → A: yes, it waits at its prompt: W913 amended (assumed).
- Q: M5, what is «done»? → A: the closed boxes; the open ones go to a new «Qué falta» section; the Outcomes and criteria move under «Qué se proponía»; Evidence keeps the count and the commits (assumed). «Qué no se hizo» keeps the Out scope (deliberately not built), so «still open» and «left out» are told apart.
- Q: Pulido 4, what does the header say? → A: what the row says: the repo, then «· Revisión» for a review, «· <model>» for a chosen model; never the agent's name (assumed). The «Auto» badge stays in the row only.
- Q: Pulido 5, what line does a blocked Stop leave? → A: the turn's words as today («Claude dice: …») when there are any; with none, «Sigue: le quedan casillas abiertas» («Keeps going: boxes still open») in place of «Claude ha terminado» (assumed).
- Q: Pulido 6, which order wins? → A: the sidebar's: the cards follow the records' order, unmerged works first, then merged ones, as the sidebar's two sections do (assumed). A grid that reorders on every state change also moves the card under the pointer; the strip «Qué me toca» already ranks who waits.
- Q: Pulido 6, the context on the card? → A: the same `contextLevel` as the row (W914): «Contexto {n} %» from 70 %, `full` and a «Compactar» button from 90 %, the same refusals (W915) under the card (assumed). The compacting logic moves into one hook both use.

- Q: (spec-reviewer) W1165 contradicted W112's «{repo} · {agent}»? → A: W112 amended instead; no W1165.
- Q: (spec-reviewer) W1161's wait text, its notice and Automático? → A: the stored text as is; one notice whose kind V3 reads; Automático's «Sigue» as for any turn end (W1161).
- Q: (spec-reviewer) a work that never gets a checklist? → A: «te necesita» until its first commit, then `done` (Aterrizado) (assumed, W1161).
- Q: (spec-reviewer) where W1161 sits against W580, W460, W199? → A: after them, on the final `done` only.
- Q: (spec-reviewer) the other readers of `idle`, the reminder's flag, the icon, «task», a reopen over a live wait? → A: settled in W1162–W1164: not stopped, not in N1, no Pausar, no card; the file stays byte for byte; icon `idle` without `spin`; any first message counts; a reopen replaces a pending wait.
- Q: (spec-reviewer) «the records' order», a stopped work's place, per-card refusals? → A: `workspaces.json` order as main sends it; stopped keeps its place; refusals per card (W224, W1167).
- Q: (spec-reviewer) W1040's Evidence with no boxes, «not closed»? → A: `0 of 0`, no listed boxes; not closed = `current` or `pending`.
- Q: (spec-reviewer) only the stage proves the queued rule? → A: W1160 names every reader and a report proof is added; the queued rule is one exported `isQueued`.

## Outcomes

- A new work, or one opened from a repo with queued ideas, shows «Entrada» and no «Cambio:» line until it has a change of its own; the queued ideas still show on the Libretto screen.
- An agent that answers before its change has a checklist reads «te necesita» with its words, never «terminado».
- An agent sitting at its prompt with nothing given reads «en espera», with no spinner and no notice.
- «Copiar informe» says what was done (closed boxes), what is still open (open boxes) and, apart, what was deliberately left out.
- The work header reads like its row: «shop-web» or «shop-web · opus», never «claude».
- A Stop that Atril sends back to work says it keeps going, not that Claude finished.
- «Todos» shows the cards in the sidebar's order, with «Contexto N %» and «Compactar» as the rows have them.

## Scope boundaries

**In:** `src/main/flow/stage.ts` (`changeFolders`, `isQueued`), `src/main/libretto.ts` (asks for queued folders), `src/main/flow/report.ts`, `src/main/status.ts` (early turn, `idle`, compact), `src/main/workspaces.ts` (writes `idle` on start), `resources/claude-hook.mjs` (idle reminder keeps `idle`, blocked-Stop line), `src/preload/api.ts` (`AgentState`), `src/preload/activity-i18n.ts`, `src/preload/i18n-es.ts`, `src/renderer/components/StateLabel.tsx`, `Icon.tsx`, `Workspace.tsx` (header), `AgentsOverview.tsx`, `WorkspaceList.tsx`, a new `src/renderer/compact.tsx` (shared compact hook and refusal), `src/renderer/agents.ts` (order), `src/renderer/App.tsx`, `src/renderer/palette/items.ts`, `src/renderer/styles.css`; their tests; `CLAUDE.md` «Last landed».

**Out:** every finding owned by `qa-blockers` (B1, B2, M10, pulido 1–3, 7, 8, 14, 17–19, 21, 24) and by `qa-libretto-repos` (M2, M6–M9, pulido 9–13, 15, 16, 22, 23); a hook-side W220 change; a SessionStart hook; reordering the sidebar; the strip «Qué me toca».

## Constraints

- No Claude call; tests use a temp `ATRIL_HOME`, their own tmux socket and fake agents.
- Texts through `t()`/`useT()` with the Spanish in `src/preload/i18n-es.ts`; colours only as tokens; an activity line is stored in Spanish and localised when shown (S27).
- `pnpm build` is never run.

## Prior decisions

- 2026-12-16: a change folder whose `proposal.md` carries `Queued:` above its first heading is a queued idea, not a change, for everything but the queue (assumed).
- 2026-12-16: `done` before a change has a checklist is read by main as a turn end (assumed).
- 2026-12-16: `idle` («en espera») is the state of an agent at its prompt that was given nothing since it started; main writes it (assumed).
- 2026-12-16: «Todos» keeps the sidebar's order (assumed).

## Task breakdown

- Tests first, red: queued folders (F12, W1160), report (W1040), early turn (W1161), idle (W1162–W1164, W913), header (W112), blocked line (W1166), Todos order and context (W81, W224, W1167).
- Main, hook, window.
- Real-app photos with a fake `claude`.

## Verification criteria

- **W1161** While a work's hook state reads `done` (W220, or W580's reading; applied after W460 and W199, so it only ever turns a final `done`) and the work is not a review and its flow stage (F1–F12 over its record's path and base commit) is Entrada, Spec or Plan, main shall read the work as `needs-you`, and `waitOf` shall answer `{ kind: 'turn-end', text }` with the state file's `text` exactly as stored («Claude dice: <words>», or «Claude ha terminado» for a Stop with no words). It then behaves as any turn end does today: one notice per entry whose kind V3 reads from that text (`done` for both texts), shown on the Mac as W15 routes it, and Automático answers it with «Sigue» (W205's turn-end rule). With the stage Construir, Terminado, Aterrizado or «sin Libretto», or a review, `done` stays. A work with no change folder and no commit past its base is Entrada (F10), so a work that never uses a checklist reads «te necesita» until its first commit and `done` after it (Aterrizado, F6). Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts a turn that ends before the change has a checklist needs you
- **W1162** When main starts an agent whose command carries no first message — a new work with no request text and no task, and every reopen (W141, which never sends one) — it shall write the session's state file as `{ state: 'idle', at }` before the agent starts, replacing any older one, a pending question or permission included (the reopened agent starts at its prompt and no longer holds it); a work started with a first message (a request, a task, «Empezar» on a queued idea) gets no such file and, until its first hook event, reads `working` as today. `hookState` shall answer `idle` for that file; Atril shall send no notice for it (W15 counts only `needs-you` and `done`); Automático shall leave it alone (W205); the first hook event replaces it. Every other reader that compares the state with a named one treats `idle` as none of them: it is not stopped (W700), not listed in the strip «Qué me toca» (N1 lists `needs-you`), shows no «Pausar» (W86, `working` only) and no agent card (`needs-you` only). Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts an agent started with nothing to do waits at its prompt
- **W1163** If the hook gets Claude Code's idle reminder (W195) while the state file says `idle`, then it shall leave the file byte for byte as it was (no `needs-you`, no text, no `idle: true` flag) and write no activity line.
  Proof: src/main/status.test.ts the idle reminder keeps an agent waiting at its prompt
- **W1164** `StateLabel` shall write `idle` as «en espera» («waiting») in a `span.state.idle`, whose colour is `.state`'s own `--sub`, with the icon `idle` (a circle with three dots) carrying no `spin` class; the palette's state words (`STATE_KEYS`) include it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/statelabel.test.tsx an agent at its prompt reads en espera
- **W913** (amended) When the person presses «Compactar» (`status.compact(id)`), main shall type `/compact` and Enter into that workspace's own pane (`sendText`) only if the agent state the row reads (`hookState`, where an answered wait (W460) and a turn end behind a running subagent (W199) read `working`) is `done`, `idle` (W1162), or `needs-you` with a turn-end wait; otherwise it shall type nothing and answer «Ese agente no está esperando en su prompt: compacta cuando acabe su turno.» with no `fix`. A damaged or unreadable `workspaces.json` answers its state Problem's sentence with no `fix`, typing nothing, as pausing does; a session or pane that is gone, or keys the pane refuses, answer W660's refusal. Ceiling: one test holds a case per state (working, question, permission, paused, behind a subagent, turn end, done, idle, gone); the answered wait is W460's state and is proved by W460's tests.
  Proof: src/main/compact.test.ts compact types /compact only at the prompt
- **W112** (amended) While «Uno» shows a workspace, the work header shall show, above the branch, the work's repo id, then « · Revisión» («Review») for a review session and « · {model}» for a model other than `default`, in that order, never the agent's name; beside the
  branch the same state label and icon as its row in the list (no pill), and to the right one group with the
  Uno/Todos switch and an icon button named «Modo foco», titled «Modo foco (⌘⇧F)», `aria-pressed` while focus is on,
  that turns focus on and off as the menu item does (W77), disabled while no workspace is selected; «Todos» shall not
  show that button. One test holds a case per clause.
  Proof: src/renderer/focus.test.ts the work header shows the state and a focus button
  Proof: src/renderer/workheader.test.ts the work header names the repo and model, never claude
- **W1166** When the hook gets `Stop` and answers it with a block (W217), the activity line it appends shall be «Claude dice: <words>» when the transcript tail has words (as today) and otherwise «Sigue: le quedan casillas abiertas», never «Claude ha terminado»; an unblocked Stop keeps today's line. While the language is English the window shows that line as «Keeps going: boxes still open». Ceiling: one test holds a case per clause.
  Proof: src/main/agent.test.ts a blocked stop with no words says it keeps going
  Proof: src/preload/activity-i18n.test.ts the keeps-going line is said in english
- **W81** (amended) When the person picks «Todos» (or ⌘⇧A) on Trabajo, the workspace area shall show one card per
  workspace with its branch, repo, written state, Libretto stage and checklist «{closed}/{total}» when it
  has one (else «sin Libretto»), last activity aged «ahora» / «hace {n} min» / «hace {n} h» / «hace {n} d»
  refreshed every 30 s (else «sin actividad»), and the count of running subagents when any (W701 while the work is stopped), in W224's order;
  arrow keys shall move between cards; «Uno» (or ⌘⇧A again) shall return to the terminal;
  ⌘⇧A shall be enabled only on Trabajo with a workspace; entering «Todos» shall turn focus mode off; the
  mode shall not be stored across restarts. Ceiling: one test holds a case per clause.
  Proof: src/renderer/overview.test.ts all agents show as ordered cards
- **W224** (amended) «Todos» shall order its cards as the sidebar's two lists show the works: the works that are not merged, in the order of the `workspaces` list main sends (the order of `workspaces.json`, the same list the sidebar's «Trabajo en marcha» renders as given), then the merged ones in that same order (its «Terminados»); a stopped or paused work keeps its place among the unmerged; a state change, a new activity line or the strip's order (N1) moves no card. Ceiling: one test holds a case per clause.
  Proof: src/renderer/agents.test.ts todos keeps the sidebar order
- **W1167** A «Todos» card shall show W914's context text and classes under the same conditions as the work's row (70–89 % «Contexto {n} %», from 90 % class `full` and a «Compactar» button named «Compactar el contexto de {branch}», nothing for a stopped work or below 70 %), the button outside the card's main button so pressing it never opens the work (W82), and W915's busy text, refusals and their «Cerrar aviso» / «Volver a abrir» under that card; each card's refusal is its own (another card's press neither shows nor clears it), and a refusal on a card and on the same work's row are independent. Ceiling: one test holds a case per clause.
  Proof: src/renderer/context.test.ts a todos card shows the context and compacts

## Approach

- **M1.** `changeFolders(dir, { queued = false } = {})` reads each folder's `proposal.md` head and drops queued ones unless asked; `isQueued(text)` and `QUEUED` move from `libretto.ts` to `stage.ts`, which `libretto.ts` imports.
- **M5.** `reportText` builds «Qué se proponía» (Outcomes + criteria), «Qué se hizo» (closed boxes), «Qué falta» (other boxes), Evidence (count and commits), «Qué no se hizo» (Out).
- **M3.** `status.ts`: `earlyTurn(session)` finds the record by session (as `finishedBefore220` does), skips reviews, and runs `stageOf`; `hookState` turns `done` into `needs-you`; `waitOf` builds the turn-end wait from the `done` file; `kindOfWait` already reads «Claude dice: …» as `turn-end`.
- **M4.** `AgentState` gains `idle`. `workspaces.ts` writes the file before `newSession` when the prompt is empty and in `reopenOnce`. The hook's W195 branch keeps `prev.state === 'idle'`. `hookState` passes `idle` through; `compactAgent` accepts it.
- **Pulido 4.** The header joins the same parts as the row.
- **Pulido 5.** The hook decides the Stop before it appends the line, and swaps the no-words text when it blocks.
- **Pulido 6.** `overviewOrder` becomes the sidebar order (unmerged, then merged); `AgentsOverview` drops `next`. `src/renderer/compact.tsx` holds `useCompact()` (busy set, refusals) and `CompactRefusal`, used by `WorkspaceList` and the cards.

### The alternatives it beat

- Fixing M3 in the hook: the hook would need the base commit to tell «nothing yet» from «landed»; a `.agents/`-exists test reads every landed work as not finished.
- M4 as `needs-you`: notices, a turn-end card and Automático's «Sigue» on an agent with nothing to do.
- Sorting the sidebar like «Todos»: rows would jump under the pointer as states change.

### Risks

- Existing tests that open a work with no prompt and expect `working` with no hook file now read `idle`: found by the full suite, updated where they meant «just started».
- `stageOf` runs on every 2-s poll for a work in `done`: one folder read and, in Entrada with no folder, one `git rev-list`.

## Checklist

- [ ] M1: queued folders are not a work's change (F12, W1160)
- [ ] M5: the report tells done from still open (W1040)
- [ ] M3: a turn before the checklist needs you (W1161)
- [ ] M4: `idle` written on start, kept by the idle reminder, labelled, compactable (W1162–W1164, W913)
- [ ] Pulido 4 and 5: header and blocked-Stop line (W112, W1166)
- [ ] Pulido 6: «Todos» order and context (W81, W224, W1167)
- [ ] Real-app photos with a fake `claude`; gates green; CLAUDE.md «Last landed»

