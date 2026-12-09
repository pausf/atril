# assumed-counter

Tracker: none
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> Ideas «Contador de «(assumed)»» ★ («El panel cuenta las decisiones asumidas del Decision log y las lista: en modo automático son lo que tienes que revisar al volver.») and «Aceptar o corregir un (assumed)» ★ («Cada decisión «(assumed)» lleva «Vale» o «Corregir»: corregir escribe tu respuesta en el Decision log y avisa al agente.»), `bocetos/ideas.html`.
> Brief: in the right panel, «N decisiones asumidas» with the list (question → answer, one line each, expandable). Each one has «Vale» (marks it reviewed, stored by Atril outside the repo under ATRIL_HOME, keyed by change + question text, so the repo isn't touched) and «Corregir»: a field whose text is sent to the agent through the composer's path (W204), formatted «Sobre «<question>»: <your answer>. Actualiza el Decision log y lo que dependa de ello.» Reviewed ones fold away; the count shows only unreviewed. Parse robustly (lines starting `- Q:` with `(assumed)` in the answer; ignore code fences). Criterion ids from W850.

## Decision log

### Session 2026-12-09
- Q: «Corregir escribe tu respuesta en el Decision log» (idea) or «sent to the agent» (brief)? → A: the agent writes it: Atril only sends the message; the repo is never written by this change (assumed, the brief is the newer word and keeps «Atril never edits while the agent may write», F16).
- Q: Which document is read? → A: the current change's `proposal.md` only, as `flow.docs` already returns it (the newest change folder, the one the panel shows); `spec-*.md` are not read (assumed: the Decision log lives in proposal.md by Libretto's layout). If wrong: parse every file of `docs.files`.
- Q: What is an assumed decision? → A: a line that, after optional leading spaces, starts `- Q:`, has an arrow `→` (or `->`) and holds `(assumed)` after the arrow; lines inside a ``` or ~~~ fence are ignored. Question = the text between `Q:` and the first arrow, trimmed; answer = the text after the arrow, without a leading `A:`, with every `(assumed)` and the spaces before it removed and spaces collapsed, trimmed (assumed). A `- Q:` line with no arrow, or with `(assumed)` only in the question, is not one.
- Q: The same question twice in one document? → A: one entry, with the answer of the last line (assumed: the later line is the newer answer; the key is change + question, so they could not be reviewed apart anyway).
- Q: Where is «reviewed» stored? → A: in `ui.json` under ATRIL_HOME, field `assumedOk: Record<string, true>`, key `<change>\n<question>`, merged key by key like `bigDismissed` (F25's precedent: a panel choice kept in `ui.json`); only `true` values with a non-empty string key survive (assumed). No new IPC. A change name repeated in two repos shares its marks: accepted.
- Q: Where does it sit, and folded? → A: in the Libretto tab, right under the «Cambio:» line, a section `.fassumed`: a plain title «N decisiones asumidas» («1 decisión asumida») that is not a button, then one row per unreviewed decision (assumed). F30 forbids foldable sections, so the section never folds; the list is always shown when there is something unreviewed, and the section is absent with none.
- Q: «One line each, expandable»? → A: each row's text «question → answer» is a button, one line with an ellipsis; pressing it shows the whole text wrapped (`aria-expanded` on that row only), pressing again goes back to one line (assumed). F30 is amended to say a decision row that unwraps is not a foldable section.
- Q: What does «Corregir» look like? → A: it opens, under that row, a one-line text field (label «Tu respuesta») with «Enviar» and «Cancelar»; Enter sends; Escape or «Cancelar» closes it; «Enviar» is disabled while the trimmed text is empty or a send is in flight; only one row's field is open at a time (assumed).
- Q: The message's exact text? → A: `Sobre «<question>»: <text>. Actualiza el Decision log y lo que dependa de ello.`, where `<text>` is the trimmed answer and the «.» after it is left out when the answer already ends in `.`, `!`, `?` or `…` (assumed). Spanish whatever the window's language: words for Claude, not the person (as F25's `SPLIT`).
- Q: After a correction is sent? → A: the row counts as reviewed (stored like «Vale») and folds away, and the section shows «Enviado al agente» until another action (assumed: the agent will rewrite the line; leaving it would ask twice). On failure the field keeps the text and a Problem says what happened, «Claude no ha recibido tu corrección.» and «Reintentar».
- Q: When is the list read again? → A: whenever the panel's `flow` prop is a new object: `useFlow` sets a fresh one on every `flow.onChange` event, and the change folder's watcher (F8) notifies on any write, a Decision log rewrite included; and when the workspace changes (assumed: no timer and no listener of its own).
- Q: (spec-reviewer) The last row corrected removes the section that should carry «Enviado al agente»? → A: the note wins: while it shows, the section stays, with only the note when no unreviewed decision is left (assumed).
- Q: (spec-reviewer) When does «Enviado al agente» go away? → A: on the next press of «Vale» or «Corregir» in the section, or when the selected work changes (the section is mounted per workspace); not on a re-read (assumed).
- Q: (spec-reviewer) A stopped work? → A: «Corregir» is disabled while the work is stopped (FlowPanel's `stopped`, W700): W204 would send nothing; «Vale» still works (assumed).
- Q: (spec-reviewer) `ui.set` rejects on «Vale»? → A: the row stays hidden for as long as the section lives; nothing is said; the next mount reads `ui.json` and shows it again if it was not stored (assumed: a lost mark costs one more «Vale»).
- Q: (spec-reviewer) F30's proof cannot fail on the exception? → A: W851's test also asserts that, with assumed rows shown, every `[aria-expanded]` in the panel is a `.fassumed` row button; F30's own proof is unchanged (assumed).
- Q: (spec-reviewer) W854 and its files sit under workspaces' `Governs:`? → A: the criterion stays in flow-status, as F25's `bigDismissed` did: the field exists for the panel (assumed). If wrong: W854 moves to a `spec-workspaces.md` with no change to its text.

## Outcomes

When the current change's `proposal.md` holds decisions the agent took on its own («(assumed)»), the Libretto panel says how many are still unreviewed and lists them, one line each. «Vale» marks one reviewed, outside the repo, and it leaves the list; «Corregir» sends the person's answer to the agent and leaves the list too.

## Scope boundaries

**In:** `src/renderer/flow/assumed.ts` (new, the parser and the message), `src/renderer/flow/AssumedDecisions.tsx` (new, the section), the mount in `src/renderer/flow/FlowPanel.tsx` (one line, plus passing `stopped` down to `LibrettoFlow`), `src/main/ui.ts` and `UiState` in `src/preload/api.ts` (`assumedOk`), `src/renderer/mockApi.ts` (merges `assumedOk`), `src/renderer/styles.css` (its own `.fassumed` block, tokens only), `src/preload/i18n-es.ts`; tests `src/renderer/flow/assumed.test.ts` (new) and `src/main/ui.test.ts`.
**Out (named):** Atril writing the Decision log itself; reading `spec-*.md`; a count in the sidebar row or «Todos»; un-reviewing a decision; marks per repo; `bocetos/novedades.html` and `bocetos/fase1-nucleo.html` (they live in the main checkout, which this builder does not touch; the photo goes outside the repo).

## Constraints

- Texts through `t()` with the English text as key and the Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: `flow.docs`, `ui.get`/`ui.set` and `status.compose` (W204) already exist.
- The repo is never written: the marks live in `ui.json` under ATRIL_HOME.
- No call to Claude other than the person's own «Enviar».

## Prior decisions

- (2026-12-09, assumed-counter) An assumed decision is a `- Q:` line outside code fences with `(assumed)` after its arrow, read from the current change's `proposal.md` only (assumed).
- (2026-12-09, assumed-counter) «Vale» and a sent correction are stored in `ui.json` as `assumedOk["<change>\n<question>"] = true`; the repo is not touched (assumed).
- (2026-12-09, assumed-counter) «Corregir» does not edit the Decision log: it sends «Sobre «q»: a. Actualiza el Decision log y lo que dependa de ello.» through W204 and the agent rewrites it (assumed).
- (2026-12-09, assumed-counter) The section never folds (F30); each row unwraps on its own (assumed).

## Task breakdown

- Parser, message and the `assumedOk` store.
- The panel section with «Vale» and «Corregir».
- Photo.

## Verification criteria

- **W850** Atril shall read as an assumed decision each line of the current change's `proposal.md` that, after optional leading spaces, starts with `- Q:`, contains an arrow `→` or `->`, and holds `(assumed)` after that arrow, and no line inside a code fence opened by ``` or ~~~ (only the marker that opened a fence closes it); its question shall be the text between `Q:` and the first arrow, trimmed, and its answer the text after that arrow without a leading `A:`, with each `(assumed)` and the spaces before it removed and runs of spaces collapsed, trimmed; when two lines have the same question, only the last line's answer shall be kept, at the first line's position. One test holds a case per clause (fence, no arrow, `(assumed)` only in the question, `->`, leading spaces, a repeated question).
  Proof: src/renderer/flow/assumed.test.ts the decision log is parsed for assumed answers
- **W851** While the selected work's current change has at least one assumed decision (W850) not marked reviewed for that change, the Libretto tab shall show under the «Cambio:» line a section with class `fassumed` whose title, not a button, reads «{n} decisiones asumidas» («1 decisión asumida») with n the unreviewed count, followed by one row per unreviewed decision whose text button reads «{question} → {answer}» on one line and, when pressed, shows its whole text (`aria-expanded` true) until pressed again; with none unreviewed and no «Enviado al agente» note (W853) showing, the section shall be absent; every `[aria-expanded]` element in the panel shall be such a row button. One test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts the panel counts and lists the unreviewed assumed decisions
- **W852** When the person presses «Vale» on a decision's row, the window shall store `assumedOk["<change>\n<question>"] = true` through `ui.set`, the row shall leave the list and the count shall drop by one; on the next read of the panel a decision so marked shall not be shown, while the same question under another change name still is. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts Vale marks a decision reviewed outside the repo
- **W853** When the person presses «Corregir» on a decision's row (disabled while the work is stopped), the row shall open a text field labelled «Tu respuesta» with «Enviar» (disabled while the trimmed text is empty) and «Cancelar»; «Enviar» or Enter shall send through `status.compose` (W204) the text «Sobre «{question}»: {answer}. Actualiza el Decision log y lo que dependa de ello.» with the trimmed answer and no «.» added after an answer ending in `.`, `!`, `?` or `…`; on success the decision shall be stored as reviewed (W852) and leave the list and the section shall show «Enviado al agente» (with no title when no decision is left) until the next «Vale» or «Corregir» press or another work is selected; on failure the field shall keep its text and show a Problem with the error, «Claude no ha recibido tu corrección.» and «Reintentar»; «Cancelar» or Escape shall close the field sending nothing. One test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts Corregir sends the answer to the agent
  Proof: src/renderer/flow/assumed.test.ts a failed correction keeps its text and the note leaves with the work
- **W854** `ui.json` shall keep `assumedOk` as a map of non-empty string keys to `true`, merging each patch key by key with what is stored and dropping any other value.
  Proof: src/main/ui.test.ts remembers reviewed assumed decisions key by key
- **F30** (amended) The Libretto panel shall have no foldable sections; a decision row of W851 that unwraps its own text is not a section.
  Proof: src/renderer/flow/subagents.test.ts the panel has no foldable sections

## Approach

### Summary
A pure module `assumed.ts` turns `proposal.md` text into `{ question, answer }[]` and builds the correction message. `AssumedDecisions.tsx` asks `flow.docs(workspaceId)` and `ui.get()` whenever the panel's `flow` value or the workspace changes, filters out keys in `assumedOk`, and renders the section; «Vale» patches `ui.set({ assumedOk: { [key]: true } })` and hides the row at once; «Corregir» sends through `status.compose` and, on `ok`, does the same as «Vale». `FlowPanel` mounts it under the change line with one line. `ui.ts` gains `assumedOk` in `clean` and in the key-by-key merge, as `bigDismissed`.

### Technical context
React 19, vitest + jsdom with `mockApi` (`docs`, `ui` stored state, `statusApi.compose`). `flow.docs` returns `{ change, files: [{ name, text, mtimeMs }] }` for the newest change folder. `ui.ts` serialises patches. Radius: 2 new files, 6 edited.

### The approach
- `assumedOf(text)`: walk lines, toggle on a line whose trimmed start is ``` or ~~~; match `^\s*- Q:(.*)$`; split at the first `→` or `->`; require `(assumed)` in the right side; dedupe with a `Map` keyed by question (insertion order kept, value overwritten).
- `correction(question, answer)`: the W853 string.
- `Assumed` component: state `{ change, items }`, `ok: Set<string>`, `open: string | null` (field), `wide: Set<string>` (unwrapped rows), `sent`, `failed`. Mounted with `key={workspaceId}`.
- CSS `.fassumed` block at the end of `styles.css`: title in secondary colour, rows as a grid `1fr auto auto`, text button with `text-overflow: ellipsis`, `.wide` wraps.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| Parse in main and add an IPC | `flow.docs` already brings the text; a new IPC is surface for no gain |
| A separate `assumed.json` under ATRIL_HOME | `ui.json` already holds per-panel choices (F25) with a tested merge |
| Atril writing the answer into the Decision log | writes the repo while the agent may write it (F16's conflict); the brief sends it to the agent |
| A foldable section | F30 forbids it |

### Risks
| Risk | Mitigation |
|---|---|
| A long list pushes the panel into scroll | rows are one line; reviewed ones leave; named, not capped |
| The other builder edits `FlowPanel.tsx` | one mount line and a new file; the merge is a one-line conflict at worst |
| A marked question reappears after the agent rewrites it with other words | it is a new decision, shown again: intended |

### Validation and rollback
W850–W854 red first, then green; the gates; a photo of the panel: a temp `ATRIL_HOME` with a work on a scratch git repo whose `.agents/changes/demo/proposal.md` holds three `(assumed)` lines. Rollback: one revert.

### Complexity deliberately kept
None.

## Checklist

- [x] Parser, message and `assumedOk` in `ui.json` · Closes: W850, W854
- [x] The panel section with «Vale» and «Corregir» · Closes: W851, W852, W853, F30
- [x] Photo of the panel (outside the repo)
