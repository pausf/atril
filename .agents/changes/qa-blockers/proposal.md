# qa-blockers

Tracker: none (final QA of Atril, 16 Dec 2026, `bocetos/qa-final-hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

From the final QA's findings, this change takes the two blockers (B1, B2), M10 and pulido 1, 2, 3, 7, 8, 14, 17, 18, 19, 21 and 24. Two other changes run beside it: `qa-status-flow` (M1, M3–M5, pulido 4–6) and `qa-libretto-repos` (M2, M6–M9, pulido 9–13, 15, 16, 22, 23); this one stays out of their items. Ids from W1140.

## Reading

Each cause was read in the code on `origin/main` (cdc7b29):

- **B1.** `src/renderer/flow/FlowPanel.tsx` renders `BigWarning`, `AssumedDecisions` and `NewTests` as siblings with the same `key={workspaceId}` (`ReviewFindings` already has `findings-${workspaceId}`). React matches children by key; three equal keys make it reuse and leave nodes it cannot tell apart, so each refresh can keep an orphan copy (13, 45, 100, 155 «2 decisiones asumidas» seen), a «Vale» on an orphan acts on nothing, and a work switch leaves them behind. The reviewer-findings lesson (14 Dec) named this exact trap for one pair; two siblings still share it.
- **B2.** `src/renderer/components/Workspace.tsx:159` keys `Terminal` by `${ws.id}:${ws.paneId}`. A killed tmux server leaves the list's `alive` true until the next listing while the state reads stopped, so the stopped bar sits above a still-mounted terminal that printed «[server exited]». «Volver a abrir» starts a new server, which numbers its first pane `%0` again: the key does not change, `Terminal` is not remounted, and its exited client is never replaced (`pty.attach` runs only on mount).
- **M10.** `src/renderer/components/AgentCard.tsx:169` labels the permission buttons 1 «Permitir» and 2 «Denegar»; the number keys press them (W76). Claude Code's own menu under it reads «2. Yes, and don't ask again». Atril's deny sends Escape (W75), which is right, but the «2» on the card teaches a key that, typed in the terminal, allows for ever.
- **Pulido 1.** `src/renderer/tour/Tour.tsx`: `mr-tools` is the only optional step off the Work screen, so it is found missing only on arrival and the total falls from 19 to 18 at step 11 (W541 allowed this). Step 1 says «siete pantallas» and the rail has eight (Skills has neither a mention nor a step). The quota step talks about bars that, without a Claude Code session, are not there: the footer shows `.foot-err` instead.
- **Pulido 2.** `.foot-err summary` («Ver detalle») is `var(--faint)`, the colour of disabled things.
- **Pulido 3.** The welcome card is 440 px; the chain at 12 px with 6 px gaps does not fit, and `flex-wrap: wrap` leaves «→ te avisa si te necesita» alone on a second line.
- **Pulido 7.** `.fa-line` (assumed decisions) and `.ff-text` (review findings) are one line with an ellipsis; the assumed answer, which is what the person must check, is the part cut off.
- **Pulido 8.** `slugBranch` (`src/renderer/inbox/branch.ts`) takes five words then cuts at 40 characters; `freeName` (`src/main/libretto.ts`) cuts the slug at 40: «mostrar-el-coste-de-envio-antes-del-chec».
- **Pulido 14.** `.pane` has only a `box-shadow`, invisible on a dark page: the terminal melts into the background.
- **Pulido 17.** `.term-ask` has a floor (W337) but no ceiling, and each option's description takes its own line: a four-option question covers half the terminal.
- **Pulido 18.** `.kbd-line` is `nowrap` + ellipsis (W822): the six shortcuts do not fit even at 1440 px and end in «modo…».
- **Pulido 19.** Below 1240 px W523 hides every step but the current one, so at 900 px the bar reads «Entrada» alone; the «Libretto» tab (W522) hangs into the centre column's 22 px top padding, right over the steps' row.
- **Pulido 21.** The close confirmation (W136) is appended under the row; on the last rows it opens below the sidebar's visible area, under the footer.
- **Pulido 24.** The doctor's popover closes on Escape or a click in the page, never otherwise. «Instalar» opens Terminal: the window loses focus, nothing in the page is clicked, and on return the popover still covers the panel's header.

## Decision log

### Session 2026-12-16
- Q: lane? → A: contract lane: fourteen findings across three capabilities, two of them amend promises (W523, W541) (assumed).
- Q: B1's fix? → A: each panel section gets its own key prefix (`warn:`, `assumed:`, `findings:`, `tests:`) (assumed). The proof renders a work in Construir with assumed decisions, findings and new tests, lets the 3-s tick refresh many times, and counts each section; then switches to a second work.
- Q: B2's fix? → A: main stamps `openedAt` (epoch ms) on the record at every reopen, and the terminal's key adds it (assumed). A window-side counter would miss the reopen paths that are not the stopped bar (the card's and the composer's «Volver a abrir», W653); the stamp covers them all and survives a reload.
- Q: B2, and a record that never had `openedAt`? → A: the key reads `''` for it; the first reopen sets a value, so the key still changes (assumed).
- Q: M10's fix? → A: «Denegar» shows `Esc` instead of `2`, and Escape on the focused card denies; «2» on a permission card sends nothing (assumed). The card then teaches the same keys as Claude Code's menu (1 = Yes, Esc = No); numbering «Denegar» 3 would still put a number on a button that sends Escape.
- Q: pulido 1, the falling total? → A: `mr-tools` stops being optional: like `start-mode` and `palette`, it shows centred when its element is not there (assumed). The total is then fixed when «Show me» is pressed, since every optional step left is on the Work screen.
- Q: pulido 1, Skills? → A: step 1 names the eight screens, and a new step «Skills» after «QA» spotlights the rail's Skills button (`data-tour="skills"` on it) on the Skills screen (assumed). The rail button is the one element of that screen that always exists, and it lives in `Rail.tsx` (workspaces), so no skills file changes.
- Q: pulido 1, the quota step with no session? → A: while the footer shows its error (`.foot-err`), the step reads another text that says the quota cannot be read now and that the line says why (assumed).
- Q: pulido 2? → A: `.foot-err summary` takes `var(--sub)`, the footer's own text colour, and an underline like the footer's link (assumed).
- Q: pulido 3? → A: the welcome card grows to 560 px and the chain does not wrap (`flex-wrap: nowrap`, each item `white-space: nowrap`) at 11.5 px with 5 px gaps; the window's minimum (900 px) still holds it (assumed). The real-app photo shows it fits in Spanish.
- Q: pulido 7? → A: an assumed decision's row shows the whole question, then the whole answer on its own line, both wrapping; «Vale» and «Corregir» sit under them; the row is no longer a button that unwraps (assumed). A review finding's text wraps instead of ending in «…» (assumed).
- Q: pulido 8? → A: a branch proposed from text (I24) and a queued idea's name (W101) keep as many whole words as fit in 40 characters; only a first word longer than 40 is cut (assumed). I24 drops its five-word limit: «mostrar los festivos de cada provincia» now fits whole.
- Q: pulido 14? → A: a new token `--term-edge`, `transparent` in both light palettes and a visible line in both dark ones, as `.pane`'s 1 px border (assumed).
- Q: pulido 17? → A: `.term-ask` gets `max-height: 32vh` and, inside it, an option's description sits on the label's line (`flex-basis: auto`) (assumed). The card scrolls inside itself past the ceiling, as W337 already makes it do past its floor.
- Q: pulido 18? → A: the line wraps between shortcuts, never inside one (each `kbd` + label a `nowrap` span), and no longer ends in an ellipsis (assumed).
- Q: pulido 19? → A: below 1240 px all six bars stay in six columns; only the current step shows its name, on one line, running over the next columns when it is wider than its own; the others' names are clipped like `.sr-only`, so a screen reader still reads them, and their Spec/Plan buttons stay `visibility: hidden` as before (assumed). The centre column's top padding grows to 34 px so the 22 px tab has its own strip above the steps (assumed).
- Q: pulido 21? → A: when the confirmation opens, it is scrolled into view (`scrollIntoView({ block: 'nearest' })`) (assumed).
- Q: pulido 24? → A: the popover also closes when the window loses focus (`blur`) (assumed). «Instalar» leaves for Terminal; on return the doctor checks again (W71) and the chip says what is left. W71 promised «an open list» after the recheck: amended, the list is open on return only if the person opens it again.
- Q: (spec-reviewer) W646 still let 2 deny, W23 still said 25 steps? → A: both amended here.
- Q: (spec-reviewer) W523's hidden names: screen readers or not? → A: clipped like `.sr-only`, read; the current name overflows into the next columns (W523).
- Q: (spec-reviewer) the word cut returned 41 characters for a long first word, and the suffix path? → A: fixed in the Approach; the `libretto.test.ts` case has a 45-character word and a taken name.
- Q: (spec-reviewer) `Date.now()` can repeat? → A: `openedAt` is at least the previous one plus 1.
- Q: (spec-reviewer) W71's «if it was opened again» could not fail? → A: reworded: the list is closed on return until pressed; the test fires `blur` then `focus`.
- Q: (spec-reviewer) W851/W1101's wrapping lives in `styles.css`, which workspaces governs? → A: kept in flow-status, as W854 did: the rows are flow-status's, the stylesheet is shared (assumed).
- Q: the photos? → A: a temp `ATRIL_HOME` seeded by hand, a tmux socket of this builder, a fake `claude` behind a fake `SHELL`, driven only with `attachVerified`; photos in the session scratchpad, not in the repo (assumed).

## Outcomes

- The Libretto panel shows each section once, whatever the refreshes, and a work switch takes them all with it.
- «Volver a abrir» brings the terminal back even when the new tmux numbers its pane as the old one did.
- The permission card teaches Claude Code's own keys: 1 allows, Esc denies.
- The tour counts the same total from start to end, names the eight screens, has a Skills step and does not promise quota bars that are not there; the welcome's chain reads on one line and «Ver detalle» can be read.
- Assumed decisions and review findings show their whole text; names made from text are cut between words.
- The terminal has an edge in dark mode; the question card leaves most of the terminal visible; the shortcuts line shows every shortcut; at 900 px the steps keep their six bars and the «Libretto» tab has its own room; the close confirmation comes into view; the doctor's list goes away once you leave for Terminal.

## Scope boundaries

**In:** `src/renderer/flow/FlowPanel.tsx`, `AssumedDecisions.tsx`, `ReviewFindings.tsx` (flow-status, `spec-flow-status.md`); `src/main/workspaces.ts` (`openedAt` on reopen), `src/preload/api.ts` (`WorkspaceRecord.openedAt`); `src/renderer/components/Workspace.tsx`, `AgentCard.tsx`, `Shortcuts.tsx`, `WorkspaceList.tsx`, `DoctorChip.tsx`, `Rail.tsx`; `src/renderer/tour/Tour.tsx`; `src/renderer/inbox/branch.ts` (work-inbox, `spec-work-inbox.md`); `src/main/libretto.ts` (`freeName` only); `src/renderer/styles.css`; `src/preload/i18n-es.ts`; tests `src/renderer/flow/assumed.test.ts`, `src/renderer/flow/findings.test.ts`, `src/renderer/flow/subagents.test.ts` (F30), `src/renderer/flow/panel.test.ts` (F29 if its text moves), `src/main/workspaces.test.ts`, `src/renderer/reopen.test.ts`, `src/renderer/components/agentcard.test.tsx`, `src/renderer/tutorial.test.ts`, `src/renderer/footer.test.ts`, `src/renderer/quickreplies.test.ts`, `src/renderer/components/workspace.test.tsx`, `src/renderer/layout.test.ts`, `src/renderer/closework.test.ts`, `src/renderer/doctor.test.ts`, `src/main/libretto.test.ts`, `src/renderer/inbox/owntask.test.ts`; `CLAUDE.md` «Last landed».

**Out:** the other QA changes' findings (M1–M9, pulido 4–6, 9–13, 15, 16, 20, 22, 23); `libretto.ts` outside `freeName` (M6–M8 live there); the sidebar row's and «Qué me toca» chip's ellipses; a Skills screen element for the tour; main's tmux pane numbering; the refusal under a closing row (M9's).

## Constraints

- Texts through `t()` with the English key and the Spanish in `src/preload/i18n-es.ts`; colours only as tokens defined in `:root`, `[data-theme='dark']` and both Grafito blocks.
- No `pnpm build`; no Claude call; the drive uses a fake `claude` checked with `$SHELL -ilc 'command -v claude'` before launch.

## Prior decisions

- 2026-12-16: sibling sections of the Libretto panel carry distinct key prefixes (assumed).
- 2026-12-16: a reopen stamps `openedAt` on the record and the terminal's key carries it (assumed).
- 2026-12-16: the permission card's deny is `Esc`, never a number (assumed).
- 2026-12-16: the tour has no optional step off the Work screen, so its total is fixed at «Show me» (assumed).
- 2026-12-16: names made from text keep whole words up to 40 characters (assumed).

## Task breakdown

- Tests first, each seen red: B1, B2, M10, tour, footer, welcome, assumed/findings, names, terminal edge, card ceiling, shortcuts, narrow layout, close confirm, doctor blur.
- Code per finding; Spanish; tokens.
- Real-app photos, one or more per finding.

## Verification criteria

- **W76** (amended) While a workspace is needs-you, the strip above its terminal shall show one card by `kind` (W200–W202) instead of today's quick replies, and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644); on a `permission` card, key 1 allows, Escape denies and 2 sends nothing (W201). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W201** (amended) For a `permission`, the card shall read «Quiere ejecutar {summary}» (or «Quiere usar {tool}», or «Quiere permiso para seguir» with no tool) with «Permitir», its key shown as `1`, and «Denegar», its key shown as `Esc`.
  Proof: src/renderer/components/agentcard.test.tsx a permission card allows or denies
- **W141** (amended) When reopening a workspace is asked by id while its agent is stopped — no session, or a session whose recorded pane is dead (W16), which is ended first — and its folder exists, Atril shall start a tmux session with the same name in that folder running `agentArgv` with the record's model and effort, plus `--continue` only when a transcript is recorded for it (`transcripts/<session>`), leaving its auto marker as it is, store the new pane id and `openedAt` (the time of this start in epoch milliseconds, different from the record's previous one), and answer the workspace as alive; with `more: true` the effort goes one level up (none or `medium` → `high`, `low` → `medium`, `high` → `xhigh`) and is stored.
  Proof: src/main/workspaces.test.ts a stopped work reopens where it was
- **W1141** When the selected work's `openedAt` changes, even with the same `paneId`, Trabajo shall mount a new terminal for it (which attaches a new tmux client), and the stopped bar (W143) shall leave once the reopen answers.
  Proof: src/renderer/reopen.test.ts a reopen on a reused pane id attaches a new terminal
- **W540** (amended) If a step marked optional (next-up, stages, flow-checklist, flow-subagents, doctor, session; all on the Work screen) has no element in the document when «Show me» is pressed, then the tutorial shall skip it, going on to the next shown step on Next and to the previous shown one on Back. An element that appears or disappears later is not re-checked; a step that is not optional and has no element shows centred (W525's look).
  Proof: src/renderer/tutorial.test.ts first launch with no works skips the steps with no target
  Proof: src/renderer/tutorial.test.ts without Jira the session step is skipped
- **W541** (amended) While the tutorial runs, the step counter and the dots shall count only the steps not known to be missing when «Show me» was pressed, so the total never changes during a run and the last step reads «Paso N de N».
  Proof: src/renderer/tutorial.test.ts first launch with no works counts only the steps it shows
- **W542** (amended) If every optional target is in the document (`document.querySelector` finds it, also inside the hidden Work screen), then the tutorial shall show all 26 steps, each reading «Paso n de 26».
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
- **W1142** The tutorial's first step shall read «A la izquierda tienes las ocho pantallas: Trabajo, Tareas, MR, Libretto, QA, Avisos, Skills y Ajustes. …» (the rest as before), and a step titled «Skills», right after «QA», shall go to the Skills screen and spotlight the rail's Skills button (`data-tour="skills"`), with the text «Las skills y los plugins de tu Claude Code, los de tu Mac y los de cada repo: búscalas, enciéndelas o apágalas y mira cuándo usaste cada una por última vez. «Nueva skill» escribe una con su editor. Leerlas no gasta cuota.»
  Proof: src/renderer/tutorial.test.ts the first step names the eight screens and skills has its step
- **W1143** While the footer shows the quota's error (`.foot-err`), the tutorial's quota step shall read «Abajo va tu cuota de Claude de las últimas 5 horas y 7 días. Ahora no puedo leerla: la línea dice por qué y su botón lo arregla.» instead of its text about the bars; with the bars shown, its text stays.
  Proof: src/renderer/tutorial.test.ts the quota step says why when the quota cannot be read
- **W1144** The footer's «Ver detalle» (`.foot-err summary`) shall be coloured `var(--sub)` and underlined, never `var(--faint)`. Ceiling: the rule is read from `styles.css`; the contrast is seen in the photo.
  Proof: src/renderer/footer.test.ts the detail link reads like the rest of the line
- **W1145** The welcome card (`.tip.welcome`) shall be 560 px wide and its chain (`.tip .flowmini`) shall not wrap (`flex-wrap: nowrap`, each `li` `white-space: nowrap`). Ceiling: the rules are read from `styles.css`; that the Spanish chain fits on one line is seen in the photo.
  Proof: src/renderer/tutorial.test.ts the welcome chain stays on one line
- **W101** (amended) When the person queues an idea, Atril shall write `.agents/changes/<name>/proposal.md` with `# <name>`, `Tracker: none`, `Queued: <local date>`, `## The ask, verbatim` with every line of the text quoted, and `## Reading` holding the text's first line, the name taken from that line (lowercase, accents stripped, non-alphanumerics to one dash, no edge dashes, as many whole words as fit in 40 characters including a `-2`… suffix when taken — a first word longer than that is cut —, `idea` when empty), and commit only that file as `docs(queue): capture <name>`, leaving every other change in the repo uncommitted; if the text is blank or the repo has no `.agents/changes/`, then it shall write nothing; if the commit fails, then it shall remove the folder and return the error. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts queueing an idea writes and commits only its proposal
  Proof: src/main/libretto.test.ts a long idea name is cut between words
- **W1146** The terminal box (`.pane`) shall have a 1 px solid border of `--term-edge`, a token that is `transparent` in `:root` and `[data-palette='grafito']` and a visible colour in `[data-theme='dark']` and `[data-palette='grafito'][data-theme='dark']`. Ceiling: the rules are read from `styles.css`; the edge is seen in the dark photo.
  Proof: src/renderer/layout.test.ts the terminal box has its own edge in dark themes
- **W337** (amended) The strip above the terminal (`.term-ask`) shall shrink down to `min-height: 64px`, grow at most to `max-height: 32vh`, and scroll with `overflow-y: auto`, and the terminal (`.xterm-host`) shall keep `min-height: 180px`; inside the strip, the card's question text (`.term-ask .ask-q`) shall scroll on its own past `max-height: 8lh`, so its buttons and a problem stay in view under it, and an option's description (`.term-ask .ask-desc`) shall sit on its label's line (`flex-basis: auto`). Ceiling: the proof reads the rules from `styles.css`; the layout they produce is watched in the real-app drive.
  Proof: src/renderer/quickreplies.test.ts a tall card scrolls inside itself and the terminal keeps its height
- **W822** (amended) While a workspace is selected and its code is not enlarged, Trabajo shall show under the composer the line «⌘1…9 ir a un trabajo · ⌘⇧E ampliar el código · ⌘J panel de Libretto · ⌘L barra lateral · ⌘K buscar · ⌘⇧F modo foco», each key in a `<kbd>` inside a `nowrap` span with its label, its whole text as `title`, wrapping between those spans and never ending in an ellipsis; every key it shows shall be an accelerator of the «Trabajo» menu (⌘1…9 meaning ⌘1 to ⌘9); with no workspace selected, or while the code is enlarged (F39), it shall not show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/workspace.test.tsx the line under the terminal lists only real shortcuts
- **W523** (amended) While the window is narrower than 1240 px and a step is current, the steps (`.seg6`) shall keep all six bars in six equal columns and show only the current step's name, on one line (`white-space: nowrap`), running over the next columns when wider than its own; every other step's plain name (`.stp-n`) shall be clipped like `.sr-only`, so it stays in the accessibility tree, and its Spec and Plan button (F13) shall be `visibility: hidden`, out of the tab order and out of the pointer's reach; every step's status text stays; when no step is current, every name shows. One test holds every clause.
  Proof: src/renderer/layout.test.ts below 1240 px the steps keep six bars and only the current name
- **W23** (amended) When Atril launches for the first time, it shall run the tutorial over the 26 steps of «Pasos» in that order, after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; a step that is not optional and has no element (start-mode and palette always, mr-tools while no MR is listed) shows centred, and the optional steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
- **W646** (amended) While a card shows a multiSelect question, a question in prose with no options, a permission or a turn end, the card shall show no «Otra…» entry, and its number keys shall press the buttons it has as before, except that on a permission card 2 sends nothing and Escape denies (W76). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx only a question that can take it shows Other
- **W1147** While the window is narrower than 1240 px, the centre column (`.body .col.center`) shall have a top padding of 34 px, so the 22 px «Libretto» tab (W522) sits in a strip of its own above the steps. Ceiling: the rule is read from `styles.css`; the layout is seen in the 900 px photo.
  Proof: src/renderer/layout.test.ts below 1240 px the panel button has its own strip above the steps
- **W1148** When «Cerrar trabajo…» opens its confirmation (W136), that confirmation shall be scrolled into view with `scrollIntoView({ block: 'nearest' })`.
  Proof: src/renderer/closework.test.ts the close confirmation scrolls into view
- **W1149** While the doctor's list of missing tools is open, the window losing focus (`blur`) shall close it, as Escape and a click elsewhere do.
  Proof: src/renderer/doctor.test.ts the tools list closes when the window loses focus
- **W71** (amended) When the person presses «Instalar» on a tool with an install command, Atril shall ask main to install that tool by name and show «Instalando en Terminal…» on it, or the error main answered; while any tool is missing, each time the Atril window regains focus it shall run the doctor again, show the chip only for what is still missing, with the list closed until the person presses the chip again (it closed when the window lost focus, W1149), and put back «Instalar» without state on each tool still missing. One test holds a case for the running text, the error, and the recheck counted before and after a `focus` event.
  Proof: src/renderer/doctor.test.ts install runs in the terminal and rechecks on focus

## Approach

### Summary

Small, separate fixes. `FlowPanel` gets distinct keys. `reopenOnce` stores `openedAt: Date.now()` and `Workspace` keys the terminal (and its `fresh` mark) with it. `AgentCard` gives each button an optional `key` label and handles Escape for a permission. `Tour` drops `optional` from `mr-tools`, adds the Skills step, swaps the quota text while `.foot-err` is in the document. `AssumedDecisions` and `ReviewFindings` render wrapped text. `slugBranch` and `freeName` cut at the last dash. CSS: `--term-edge`, `.term-ask` ceiling and inline descriptions, `.kbd-line` wrap with `.kbd-i` spans, narrow `.seg6` six columns with hidden names, narrow `.col.center` padding, footer summary colour, welcome width. `WorkspaceList` scrolls the confirm into view in an effect on `confirming`; `DoctorChip` listens to `blur` while open.

### The approach

- **Keys.** `warn:${id}`, `assumed:${id}`, `findings:${id}` (renamed from `findings-`), `tests:${id}`.
- **Terminal key.** `${ws.id}:${ws.paneId}:${ws.openedAt ?? ''}` for both the `Terminal` key and the `fresh` mark.
- **Word cut.** `cut(s, max) = s.length <= max ? s : (/^(.*)-/.exec(s.slice(0, max + 1))?.[1] ?? s.slice(0, max))`: the slice keeps one more character so a word that ends exactly at `max` survives; with no dash in it (a first word longer than `max`) the hard cut at `max` applies. `freeName` cuts the base with `cut(slug, 40)` and, for a taken name, `cut(slug, 40 - suffix.length)` before adding `-n`.
- **`openedAt`.** `Math.max(Date.now(), (rec.openedAt ?? 0) + 1)`: two reopens in one millisecond, or under a frozen clock, still differ.
- **Quota text.** Read when the step renders: `document.querySelector('.foot-err')`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| B2: a window-side reopen counter | Misses reopens from the card and composer (W653) and a reload. |
| M10: «Denegar» as 3 | Still a number on a button that sends Escape; Claude Code's 3 is «No, and tell Claude…», which is a different answer. |
| Pulido 1: predict `mr-tools` at «Show me» | The MR screen is not mounted then; nothing to look at. |
| Pulido 3: two forced rows | Reads as two flows; one line is the drawing in the sketch. |
| Pulido 19: drop W523 and show six names | At 900 px the centre is ~520 px: six names do not fit. |

### Risks

| Risk | What catches it |
|---|---|
| A tutorial test walks by the count | Tests walk by title (lesson 8 Dec); counts asserted where W541 says. |
| Inline descriptions crowd a long option | `.ask-text` still wraps; seen in the photo. |
| `blur` fires when a native menu opens | The list closes; clicking the chip opens it again. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert; `openedAt` is an extra optional field.

### Complexity deliberately kept

- The stamp in main for B2: the only key that changes on every reopen path.

## Checklist

- [ ] B1: distinct section keys (W1140), red first
- [ ] B2: `openedAt` on reopen and the terminal's key (W141, W1141), red first
- [ ] M10: `Esc` for deny (W76, W201, W646), red first
- [ ] Tour, footer, welcome (W23, W540–W542, W1142–W1145), red first
- [ ] Whole texts: assumed, findings, names (W851, W1101, F30, I24, W101), red first
- [ ] Layout: terminal edge, card ceiling, shortcuts, narrow steps and tab (W1146, W337, W822, W523, F29, W1147), red first
- [ ] Close confirm and doctor blur (W1148, W1149, W71), red first
- [ ] Gates green; real-app photos `blockers-*.png` in the session scratchpad
- [ ] Landing: `CLAUDE.md` «Last landed», lessons
