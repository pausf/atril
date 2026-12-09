# rows-and-welcome

Tracker: none (findings #41, #42 and the leftover of #5 of the 11 Nov tour, `bocetos/hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, finding #41 (diseño, media, Trabajo — filas y panel), the parts this change takes:

> - La fila dice «shop-web · claude» (siempre «claude», no aporta) donde el boceto pone el modelo (opus/sonnet) y señales como «✕ Falla un test · Holiday» o «1 sugerencia».
> - Las casillas hechas no se pliegan («✓ 5 casillas hechas antes») ni la actual dice «ahora · HolidayCalendar.php · 3 subagentes».
> - Bajo la terminal el boceto lista los atajos (⌘D dividir, ⌘⇧D, ⌘⇧E, ⌘1…9, ⌘L, ⌘J); la app solo dice «Escribe en la terminal como siempre».
> - La cabecera del boceto enseña «1 herramienta por instalar» y la cuenta de Jira con iniciales; la app, solo «Sin conectar».

Verbatim, finding #42 (diseño, baja, Bienvenida):

> El boceto tiene el icono de Atril y la cadena «Jira → Empezar → agente en su terminal → flujo Libretto → te avisa si te necesita». La app enseña un párrafo sin icono ni cadena.

Leftover of #5: «Jira: sin conectar» shows twice with Jira not connected — the top-right chip (W720) and the sidebar card (I12). Keep one.

Brief: the row names the model, not the agent; one «Jira: sin conectar»; done boxes fold into one line; a line of real work-screen shortcuts under the terminal; the welcome shows the icon and the chain. Criterion ids from W820.

## Reading

A **design fix** of built things. Today's code: `WorkspaceList.tsx` writes `{repoId} · {agent}` (always `claude`, the only `Agent`) then ` · {model}` when the record holds one other than `default`; `SessionChip.tsx` renders «Jira: sin conectar» with no token (W720) while `JiraSummary` in the sidebar says the same (I12) and leads to Tareas, whose «Conecta Jira» button opens the Jira form (W726-W728 in work-inbox); `Boxes.tsx` draws every closed box as its own row (F38); under the terminal there is only the composer, whose placeholder already says «⌘↩ envía»; the tour's welcome (`Tour.tsx`) is a title, one paragraph and two buttons. The «Trabajo» menu (`src/main/menu.ts`) holds ⌘⇧P, ⌘↩, ⌘⇧F, ⌘⇧E, ⌘⇧A, ⌘⌥←, ⌘K, ⌘L, ⌘J and ⌘1…⌘9; there is no ⌘D or ⌘⇧D (W196 says they do nothing). The scope of the not-shown parts of #41 (row signals, subagent descriptions, «ahora · file · n subagentes», diff line numbers, the doctor chip) is out.

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: five visible behaviours, each with a criterion and a red proof (assumed).
- Q: what does the row's second line say when the record has no model or `default`? → A: only the repo (plus « · Revisión» and « · Auto» as today); the model is not guessed from the CLI's default (assumed).
- Q: which «Jira: sin conectar» stays? → A: the sidebar card (I12), because it leads to connecting through Tareas' «Conecta Jira»; the top-right chip shows only with a saved token, as the account (assumed). While the status is still being read or reading it fails, no chip either (as today for «reading»; a failed read was shown as «sin conectar», now nothing) (assumed).
- Q: the tour step «Tu sesión» points at the chip, which may now be missing? → A: it becomes optional (W540's list gains `session`), so with no token it is skipped like the other missing targets; its text drops «, or “Jira: not connected”» and «connect»: «Top right is the Jira account you are signed in with. Click it to go to Settings and replace or delete your token.» / «Arriba a la derecha está la cuenta de Jira con la que entras. Púlsala para ir a Ajustes y reemplazar o borrar tu token.» (assumed). The «Conexiones» step in Ajustes already explains connecting.
- Q: how do the done boxes fold? → A: one row at the top of the timeline, a button «✓ {n} casillas hechas» («✓ 1 casilla hecha»), folded by default, `aria-expanded`; pressed, the closed boxes show under it exactly as F38 draws them today (each its own button with its code); pressed again they hide. No row when there are no closed boxes. The fold is per panel mount, not stored (assumed).
- Q: which shortcuts go under the terminal? → A: only accelerators of the «Trabajo» menu, the six that help on this screen: «⌘1…9 ir a un trabajo · ⌘⇧E ampliar el código · ⌘J panel de Libretto · ⌘L barra lateral · ⌘K buscar · ⌘⇧F modo foco» (assumed). ⌘↩ is already in the composer's placeholder; ⌘⇧A, ⌘⇧P and ⌘⌥← are left out for length (the tour's «Trabajo en marcha» step names them). No ⌘D/⌘⇧D: they do not exist.
- Q: where does the line sit? → A: under the composer, inside the centre column, only while a workspace is selected and the code is not enlarged (the same condition as the composer); one line, cut with «…» if the column is narrow, the full text as `title` (assumed).
- Q: the welcome's paragraph? → A: kept (it is already translated and says what the app is), with the app icon above the title and the chain as a list under the paragraph, as the sketch draws it (assumed). The icon is `build/icon.svg`, imported as a URL; decorative (`alt=""`).
- Q: chain words? → A: «Jira», «Empezar» (the existing `Start` key), «agente en su terminal», «flujo Libretto», «te avisa si te necesita»; English keys «Jira», «Start», «agent in its terminal», «Libretto flow», «tells you if it needs you» (assumed).
### Session 2026-12-09, after the cold review
- Q: (spec-reviewer) I12 does not promise the sidebar's «Jira: sin conectar» text? → A: W824 (in `spec-work-inbox.md`) promises it, with its own proof (assumed).
- Q: (spec-reviewer) «once» on every screen? → A: once on Trabajo, where the sidebar card lives (I12); on the other screens nothing says Jira is not connected, and Tareas itself says it (W726) (assumed).
- Q: (spec-reviewer) a saved token Jira rejects (I29)? → A: the chip shows the account (a token is saved) and the sidebar card keeps its «sin conectar» for any error, as today; changing what the card says for a rejected token is out of scope (assumed).
- Q: (spec-reviewer) the outcome lines that still promise the chip's «Sin conectar» (`settings/spec.md` Outcomes, `workspaces/spec.md` «The top bar's chip reads…»)? → A: edited by hand at landing to say the chip shows only with a token (assumed).
- Q: (spec-reviewer) with a token, «Show me» pressed before the chip loads skips «Tu sesión»? → A: accepted: the status answers in milliseconds from the Keychain; W542's proof waits for the chip before «Show me» (assumed).
- Q: (spec-reviewer) a stored model other than the three? → A: shown as stored; only a missing model or `default` shows none (assumed).
- Q: (spec-reviewer) the tour's «Casillas» step says «pulsa una casilla cerrada»? → A: amended: «From Build on, the checklist is a timeline: the boxes done fold into one line that opens them, and pressing one shows the code that closed it; on the box due now you see the code Claude is writing, refreshed every 3 seconds. If the branch goes past 400 lines, a warning shows at the top: you can ask it to split it into chained MRs or leave it as it is.» / «Desde Construir, el checklist es una línea de tiempo: las casillas hechas se pliegan en una línea que las abre, y al pulsar una ves el código que la cerró; en la que toca ahora ves el que Claude está escribiendo, al día cada 3 segundos. Si la rama pasa de 400 líneas, sale un aviso arriba: puedes pedirle que la separe en MRs encadenadas o dejarla así.» (assumed).
- Q: (spec-reviewer) `fx-fold` already marks «+{n} más»? → A: the new row gets its own class, `fx-done` (assumed).
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: left out: `bocetos/` lives only in the main checkout, which this builder must not touch; photos go to the session scratchpad (assumed).

- Q: does the per-screen header change? → A: no; another change (one-screen-header) owns `.whead`; this one touches `Workspace.tsx` only below the composer.

## Outcomes

- A work's row reads «shop-web · opus» (or only «shop-web» with no model chosen), never «claude».
- With Jira not connected, «Jira: sin conectar» shows once, in the sidebar; the top bar shows the account only when connected; the tour skips «Tu sesión» when there is no chip.
- The checklist's done boxes fold into one «✓ N casillas hechas» line that opens them; the current box shows near the top without scrolling.
- Under the terminal, one line lists real shortcuts of the work screen.
- The tour's welcome shows the Atril icon and the chain «Jira → Empezar → agente en su terminal → flujo Libretto → te avisa si te necesita».

## Scope boundaries

**In:** `src/renderer/components/WorkspaceList.tsx` (the meta line), `src/renderer/components/SessionChip.tsx`, `src/renderer/tour/Tour.tsx` (session step flag and text, welcome), `src/renderer/components/Shortcuts.tsx` (new), `src/renderer/components/Workspace.tsx` (one line under the composer), `src/renderer/flow/Boxes.tsx` (fold; F38 in `spec-flow-status.md`), `src/renderer/styles.css` (welcome icon and chain, shortcuts line, fold row; tokens only), `src/preload/i18n-es.ts`; tests `src/renderer/sidebar.test.ts`, `src/renderer/settings/settings.test.ts` (W720's case), `src/renderer/doctor.test.ts` (it waited for the chip's text), `src/renderer/tutorial.test.ts`, `src/renderer/flow/boxes.test.ts`, `src/renderer/components/workspace.test.tsx`; `CLAUDE.md` «Last landed».

`src/renderer/inbox/Inbox.tsx` is not changed (W824 proves today's text). At landing, the two outcome lines named in the Decision log.

**Out:** `bocetos/` (main checkout only); the per-screen header (`.whead`, its «repo · agent» line: one-screen-header owns it); row signals («✕ Falla un test», «1 sugerencia»), subagent descriptions, «ahora · file · n subagentes», diff line numbers, the doctor chip; the Setup card («Primeros pasos»); the sidebar's Jira card (I12) and Tareas' «Conecta Jira» (W726).

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- jsdom has no layout: «one line» and «visible without scrolling» are proved by the DOM and CSS rules, and seen in the real window.
- Every key the shortcuts line names must be an accelerator of `menuTemplate`'s «Trabajo» menu: the test checks it, so the line cannot promise a key that does not exist.

## Prior decisions

- 2026-12-09: the row names the model only when one was chosen; never the agent (assumed).
- 2026-12-09: the top-bar session chip shows only with a saved Jira token; the sidebar card is the one «sin conectar» (assumed).
- 2026-12-09: «Tu sesión» is an optional tour step (assumed).
- 2026-12-09: done boxes fold behind one «✓ N casillas hechas» button, folded by default (assumed).
- 2026-12-09: the shortcuts line lists six «Trabajo» menu accelerators (assumed).

## Verification criteria

- **W820** A workspace row's second line shall read its repo, then « · Revisión» for a review session, then « · {model}» when the record holds a model other than `default` (`opus`, `sonnet`, `haiku`), then « · Auto» when the work is automatic; it shall never show the agent's name. A record with no model or `default` shows no model. Ceiling: one test holds a case per clause.
  Proof: src/renderer/sidebar.test.ts a row names its model, never the agent
- **W720** (amended) While no Jira token is saved, while the status is being read, or if reading it fails, the top bar shall show no session chip; with a token it shall show the account, with its avatar or initials and its «Jira» tag, and open Ajustes on click. (The one «Jira: sin conectar» is the sidebar's, I12.) Ceiling: one test holds both states.
  Proof: src/renderer/settings/settings.test.ts top bar falls back to initials, and shows no chip when nothing is connected
- **W540** (amended) If a step marked optional (next-up, stages, flow-checklist, flow-subagents, mr-tools, doctor, session) has no element in the document — for a step on the Work screen, when «Show me» is pressed; for a step on another screen, 300 ms after the tutorial reaches it — then the tutorial shall skip it, going on to the next shown step on Next and to the previous shown one on Back. An element that appears or disappears later is not re-checked.
  Proof: src/renderer/tutorial.test.ts first launch with no works skips the steps with no target
  Proof: src/renderer/tutorial.test.ts without Jira the session step is skipped
- **W821** The tutorial's «Tu sesión» step shall read «Arriba a la derecha está la cuenta de Jira con la que entras. Púlsala para ir a Ajustes y reemplazar o borrar tu token.» (English key «Top right is the Jira account you are signed in with. Click it to go to Settings and replace or delete your token.»); when Jira is not connected the tutorial shall not show it (W540) and shall count one step less than with Jira (W541). Ceiling: one test holds a case per clause (the text with a token, the step absent and the total one lower without).
  Proof: src/renderer/tutorial.test.ts without Jira the session step is skipped
- **W822** While a workspace is selected and its code is not enlarged, Trabajo shall show under the composer one line «⌘1…9 ir a un trabajo · ⌘⇧E ampliar el código · ⌘J panel de Libretto · ⌘L barra lateral · ⌘K buscar · ⌘⇧F modo foco», each key in a `<kbd>`, its whole text as `title`, styled `white-space: nowrap` with `text-overflow: ellipsis`; every key it shows shall be an accelerator of the «Trabajo» menu (⌘1…9 meaning ⌘1 to ⌘9); with no workspace selected, or while the code is enlarged (F39), it shall not show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/workspace.test.tsx the line under the terminal lists only real shortcuts
- **W823** The tutorial's welcome shall show, in this order, the Atril icon (an image of `build/icon.svg` with empty `alt`), the title «Bienvenido a Atril», the paragraph «Tus tareas de Jira, tus agentes de Claude y el flujo de Libretto, en una sola ventana. Te enseño cada pieza en tres minutos.», and the chain «Jira → Empezar → agente en su terminal → flujo Libretto → te avisa si te necesita» as an ordered list of five items «Jira», «Empezar», «agente en su terminal», «flujo Libretto», «te avisa si te necesita», items 2–5 starting with a «→» hidden from screen readers (their accessible text is the words alone), then «Saltar» and «Enséñamelo · 3 min». Ceiling: one test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts the welcome shows the icon and the chain

## Approach

### Summary

Five small window changes, no main or IPC change. The row drops `{w.agent}`. `SessionChip` returns null unless `status.saved`. The tour's `session` step gets `optional: true` and a new text. `Boxes` renders one fold row for the closed boxes and the closed boxes only when it is open. A new `Shortcuts` component renders the line from literal `t()` calls and `<kbd>`s; `Workspace` mounts it under the composer. The tour welcome imports `build/icon.svg?url` and renders an `<ol className="flowmini">`.

### Technical context

Electron + TypeScript + React 19, vitest + jsdom for the window (`mockApi`, `workspace` helpers; `mockApi`'s Jira status defaults to a saved token). Vite turns `?url` imports into a URL string in the app and in vitest.

### The approach

- **Row.** `{w.repoId}{review}{model}{auto}` with the separators as today, minus `· {agent}`.
- **Chip.** `if (status === null || !status.saved) return null`; the `.catch` sets `{ saved: false }` as today, so a failed read shows nothing.
- **Tour.** `session` step: `optional: true`, new English key and Spanish entry; the `flow-checklist` step's new text; the old keys leave the catalog.
- **Boxes.** `const [open, setOpen] = useState(false)`; first `<li className="fx-done"><button aria-expanded aria-controls>✓ {n} casillas hechas</button></li>` when n > 0; closed boxes render only when `open`. Plural via two keys («✓ 1 box done», «✓ {n} boxes done»).
- **Shortcuts.** `<p className="kbd-line" title={text}>` built from pairs `[key, t('label')]` joined by « · »; the test reads the `<kbd>` texts, maps ⌘/⇧/digits to `CmdOrCtrl`/`Shift`/digits and checks each against `menuTemplate(...)`'s «Trabajo» submenu accelerators.
- **Welcome.** `<img className="welcome-icon" src={iconUrl} alt="" />` before the `h4`; `<ol className="flowmini">` of five `<li>`, items 2–5 starting with `<span aria-hidden>→</span>`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep the chip, drop the sidebar card | The card is what leads to connecting (Tareas' «Conecta Jira»); the chip only opened Ajustes, and the finding asked for the account at the top. |
| Point the tour's session step at the sidebar card when unconnected | The text says «arriba a la derecha»; two targets for one step is a special case for a step whose subject is absent. |
| Show «claude · opus» | «claude» is always the same; it says nothing. |
| A static shortcuts text in i18n | Could drift from the menu; the test against `menuTemplate` keeps it honest. |
| Store the fold state | Nothing asked for it; per mount is enough. |

### Risks

| Risk | What catches it |
|---|---|
| A test waited for the chip's «Jira: sin conectar» to know the bar rendered | `doctor.test.ts` changed to wait for the status call; the full suite. |
| Box tests index rows by position | `boxes.test.ts` and `subagents.test.ts` re-run; F38's proof is updated for the fold row. |
| `?url` import fails in vitest or the packaged app | The welcome test reads the `src`; the real-app photo shows the icon. |
| `CLAUDE.md` crosses 7000 bytes at landing | `harness.test.ts`; «Last landed» keeps two entries. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert of the branch: no stored data changes.

### Complexity deliberately kept

- `SessionChip` keeps its avatar and initials code for the connected case.

## Checklist

- [x] row (W820), chip (W720, `doctor.test.ts` waits for the status instead of the chip), sidebar text (W824), tour session step (W540, W821, W542's proof waits for the chip), each test red first
- [x] done boxes fold (F38) with its class `fx-done` and the «Casillas» tour text, test red first
- [x] shortcuts line (W822) and welcome (W823), each test red first; Spanish entries
- [ ] the real app: Trabajo with a work row, the fold and the shortcuts line, and the welcome; photos under the session scratchpad
- [ ] landing: land.py, the two outcome lines by hand, `CLAUDE.md` «Last landed»
