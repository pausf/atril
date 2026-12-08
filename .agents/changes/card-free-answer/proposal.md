# card-free-answer

Tracker: none (GitHub issue #25 on pausf/atril, label `dogfood`)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, issue #25 «Question cards have no way to answer in your own words»:

> Claude Code's question selector always offers a last option, "Type something else", for a free answer. Atril's card shows only the numbered options Claude wrote, so when none fits (e.g. "apply the fixes but do not accept that risk") the only path is to pick an option and then send a correction through *Write to the agent*. By then the agent has already acted on the option.
>
> Expected: the card ends with an **Other…** entry that opens a text field and sends that text as the answer to this question (the selector's free-text option), not as a new message after it.

Pau's brief: reuse the existing answer path (`answerAgent`, `answerLanded` in `src/main/status.ts`, and `AgentCard.tsx`); criterion ids W640 and up; tests on their own tmux socket and a temp `ATRIL_HOME`, never the real `~/.atril` or the user's tmux sessions; prove it in the real app with a fake `claude`; PR against main with «Fixes #25», never merged, never pushed anywhere but pausf/atril.

## Reading

A **bug**: something already built (the question card, W75/W76/W200) behaves wrong. Observed: a question card lists only the options Claude wrote; when none fits, the person picks one anyway (the agent acts on it) and corrects afterwards through the composer. Expected: the card's last entry, **Other…**, answers that question in the person's own words through the selector's free-text entry, as the answer and not as a later message. Reproduced by: any `AskUserQuestion` whose options all miss. Governed by `.agents/specs/workspaces/spec.md` (W74–W76, W200, W339–W340). No criterion promised the selector's last entry, so the gap was unowned.

## Decision log

### Session 2026-12-08
- Q: lane? → A: contract lane: a bug in behaviour W75/W76/W200 left unpromised, so the criterion with a red proof comes first (write-spec step 0). No questions asked: the issue, the code and Pau's brief settle every fork (assumed).
- Q: how does Atril select the selector's free-text entry? → A: press the key of the number after the last option (`options.length + 1`), like W75 does for an option, then type the text, then Enter (assumed). If wrong: Claude Code numbers or focuses that entry otherwise (for instance only by arrow keys) and the keys land elsewhere; the change is one function in `answerAgent`, and the drive with a fake cannot tell, see Constraints.
- Q: how is the text delivered? → A: typed as literal characters (`sendText`: `-l` then Enter), one line: line breaks become spaces, controls dropped, as `planReply` (N3) does, because a newline typed into the pane would submit it before the Enter we send (assumed). If wrong: a bracketed paste (`pasteText`) when the selector's input handles it better.
- Q: key for Other… = 1–5 and not only 1–4? → A: yes: Claude Code allows at most 4 options, so Other… is at most the 5th entry (assumed).
- Q: does Other… also appear on `multiSelect`, permission and turn-end cards? → A: no. A multiSelect question stays «Answer in writing below» (W76, W200); permissions and turn ends have no selector entry to type into (assumed). If wrong: a multiSelect free text is its own criterion.
- Q: does Automático (W205) or a numbered Mac reply (N3) ever pick Other…? → A: no. Automático picks by «(Recommended)» as before; a reply past the option count stays literal text (assumed).
- Q: a length cap? → A: 2000 characters, refused beyond it with a sentence, and the field's `maxLength` stops it in the window; main never trusts the window's value (assumed).
- Q: (phase 5 fork) which approach? → A: (A) a new `{ question, other }` shape through the existing `answerAgent`/`answerLanded`, pressing the number `options.length + 1`, typing the line, Enter; the field inline in the card (assumed, recommended: it reuses W339's landing, the refusals and the card's «Sending…»/«Try again» untouched). If wrong: B or C below, inside `answerAgent` only.
  - Rejected (B) reach the entry with Down arrows × n and type: it assumes the cursor starts on the first option and costs n keystrokes with no gain over the digit W75 already relies on.
  - Rejected (C) a new IPC (`status.answerOther`) with its own landing: duplicates W339/W340 and the refusals, and Automático and N3 would then reach two answer paths.
  - Rejected (D) send the text through `compose` (W204) after choosing nothing: it is the bug, a later message and not the selector's answer.
  - Rejected (E) the field in a modal: the card is a strip above the terminal and a row in the sidebar; a modal hides the question being answered.

### Session 2026-12-08, after the cold review
- Q: (cold review: the retry after a failed answer) what does «Try again» do for a free-text answer? → A: Pau, verbatim: "On the retry: Enter alone is only safe if the typed text is visibly in the selector free-text field (read the pane with paneText). If it is there, press Enter; if not, select the free-text option and type it again; never type it twice into the field. Put that in the criterion and test both paths." Written as W648, W650 and W651. The earlier idea (always retype on retry) is dropped.
- Q: (cold review) W644 closes the field when the card moves on, W645 keeps it on an error: which wins? → A: a failed answer leaves the question as next (W648), so `wait.next` does not move and the field stays with its text; only a real move to another question or the end of the wait closes it (assumed).
- Q: (cold review) why does W640 press the digit without Enter? → A: `sendKey` adds an Enter that would confirm the free-text entry while its input is still empty, so the digit goes alone through `pressKey` and `sendText` supplies the Enter after the text (assumed). If wrong: if Claude Code needs Enter to open the input, the text lands before the entry is open; the fix is inside the one branch of `answerAgent`, and only a real Claude Code can tell (see Constraints).
- Q: (cold review) is the 2000 cap measured on the raw, trimmed or one-line text? → A: on the trimmed one-line text, the one that would be typed (assumed).
- Q: (cold review) are «Cancelar» and Escape live while «Sending…»? → A: no, they are disabled too, so nothing closes mid-landing (assumed).
- Q: (cold review) the joined criteria? → A: each says «One test holds a case per clause.» (the repo's own ceiling, W82) and W644's digit guard moves out to its own criterion (W649) (assumed).
- Q: (cold review) does the «Todos» card (`skipMultiSelect`) show Other…? → A: yes: `skipMultiSelect` hides only a multiSelect question, so a plain question shows Other… there too, as in the sidebar row and the strip. All three mounts (`WorkspaceList`, `Workspace`, `AgentsOverview`) pass `latest[id]?.at` as `activityAt`, so the field is keyed the same everywhere (assumed; read from the code).
- Q: (cold review) where does the fake `claude` live and how is it launched? → A: outside the repo, in the session scratchpad, not committed; Atril puts the login shell's PATH first, so the drive launches with `SHELL` pointing at a fake shell that, under `-ilc`, prepends the doubles folder (CLAUDE.md). The drive's result is recorded in the PR description, as `answered-means-working` did (assumed).
- Q: (box 1, found while building) `sendText` is said to drop control bytes: does it? → A: only in its read-only fallback; the normal `-l` send passes a raw `\x03`. Main drops them itself with `CONTROL`, now exported from `tmux.ts` (one word, named in Scope) and not copied; the same hole in `replyToAgent` (N3) predates this and is reported, not fixed (assumed).
- Q: (box 1, found while building) is «whitespace collapsed to one space» enough for the retry's pane read? → A: no: `capture-pane -p` breaks a long line at the pane's width, even mid-word, so both sides have all whitespace removed (assumed). If wrong: a false «not on screen» only retypes, which W651 allows.
- Q: (box 2, found while building) a question in prose has `options: []`: does it get Other…? → A: no. There is no selector entry to type into, and the key would be `1`, which main would press as a real option; Other… needs at least one option (W644, W646) (assumed).
- Q: (box 2, found while building) W647 had no red phase: why? → A: the card already sits outside the buttons that open a workspace, in the row and in «Todos», so the clause was true before the field existed; the test is proved able to fail by sabotaging the clickable container (assumed).
- Q: (box 2) Escape in the field does not stop propagation and focus is not restored after an error → A: accepted: the global Escape handlers belong to modals and panels that are not open together with a card's field in practice, and «Try again» is its own button; reported in phase 7 (assumed).
- Q: (cold review) the `CLAUDE.md` bytes? → A: it is 6950 against W235's 7000. Landing adds a «Last landed» entry and drops the oldest (about even) and this change adds a line under «Untested» (under 250 bytes): the builder trims prose in «Untested with real data» until `wc -c` is under 7000, removing no claim (assumed).

## Outcomes

- A non-multiSelect question card (the sidebar row's, the «Todos» card's and the strip above the terminal's) ends with an **Other…** entry numbered one past the last option. Pressing it, by mouse or by its number key, opens a text field instead of sending.
- Sending the field presses the selector's last entry, types the text there and confirms it, so the agent receives the text as the answer to that question: no option was chosen first, and nothing is written as a later message.
- The send follows the card's existing path: «Sending…» until the answer lands (W339, W340), then «Sent»; a failure reads as the same problem with «Try again».
- «Try again» never types the text twice into the selector's field: when the text is already visible in the pane it only presses Enter, and when it is not it selects the entry and types it again.
- In a call with several questions, an Other… answer moves on to the next question like an option does; on the call's last question it also submits the call.
- Seen in the real app against a fake `claude` that draws a selector with a «Type something else» row and records the keys it receives: the card shows Other…, the field takes the person's words, and the fake's record shows the entry's number, the text and Enter, with no other input.

## Scope boundaries

**In:** `src/main/tmux.ts` (one word: `CONTROL` exported); `src/main/status.ts` (`isChoice`, the free-text branch of `answerAgent`, a small memory of the line typed for a wait, `answerLanded`'s `final` and its failure path); `src/preload/api.ts` (the `QuickChoice` shape); `src/renderer/components/AgentCard.tsx` (the entry, the field, the key handler); `src/renderer/styles.css` (the field, with tokens only); `src/preload/i18n-es.ts` (the new texts); `src/renderer/mockApi.ts` only if its `status.answer` double needs the shape; new cases in `src/main/status.test.ts`, `src/renderer/components/agentcard.test.tsx` and `src/renderer/overview.test.ts` (a case added to the test W82 already cites); the criteria below in `.agents/specs/workspaces/spec.md` at landing; one line under «Untested with real data» in `CLAUDE.md` (under 250 bytes, with the trim named in the Decision log); a real-app photo in `bocetos/novedades/` and the sections of `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`.

**Out:** free text for a multiSelect question; free text on a permission or a turn end (the composer is for those); Automático and numbered Mac replies picking Other…; a multi-line answer; a «Chat about this» entry; remembering a draft across questions or reloads; reading Claude Code's screen for anything but the retry's «is my text there»; the same stale-index weakness for a plain option's «Try again» (it predates this change); the fake `claude` and fake shell (outside the repo).

## Constraints

- **Never proven on a real Claude Code.** The keys (number `options.length + 1` selects the free-text entry, literal text goes into its input, Enter confirms, one more Enter submits the last question) follow how W75 already drives the selector and what Claude Code's own labels say (`Type something else`, id `__other__`, read from the installed 2.1.339 binary, which is bytecode and shows no numbering). The tests and the drive prove Atril's keys, not the selector's reaction; it goes under «Untested with real data» in `CLAUDE.md`. No automatic Claude call: no quota spent.
- W339's «pane changed after the keys» counts the typed text itself, so a selector that ignored Enter would still read as landed. The existing ponytail ceiling in `answerLanded` already says so; the retry's pane read (W650, W651) is the only other place Atril reads Claude Code's screen, and only for a line it typed itself.
- The retry's «is it there» is a whitespace-free substring match over the whole pane, so a line wrapped by the pane still matches and Atril cannot tell which field holds it: any visible occurrence of the line it typed counts. A retry with an edited text (the field keeps the old text on an error, and the person may change it) is a new line, so it follows W640 and may type after whatever the field already holds; the terminal shows it. Named ceiling; reported in phase 7.
- `onKey` on `.ask` takes digits 1–5 for the buttons; typing in the field must never reach it (a digit typed into the answer would press an option).
- The text moves through `sendText`, whose literal send does not drop control bytes, so main drops them (`CONTROL`) and collapses line breaks before it; the window's value is never trusted (`isChoice`, W75). The same hole exists for a Mac reply (`replyToAgent`, N3) and is not touched here.
- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens; an error is `Problem` (what happened, what it stops, one fixing button).
- `CLAUDE.md` is 6950 bytes and W235 caps it at 7000: the line under «Untested» and landing's own «Last landed» entry fit only if the builder trims prose first (Decision log).
- `answerAgent` stays one function: no wait inside it (W339 lives in `answerLanded`).

## Prior decisions

- 2026-12-08, Pau's brief and issue #25: free text goes through the existing answer path, not a new IPC and not the composer (`compose`, W204).
- 2026-12-08: the selector's free-text entry is selected by the number `options.length + 1` pressed alone, its text typed as one literal line then Enter (assumed). If wrong: arrow keys or a bracketed paste, inside `answerAgent` only.
- 2026-12-08: the new choice is `{ question: i, other: text }`; the same `question` index rule as an option (stale index refused, W75).
- 2026-12-08: Other… is on non-multiSelect question cards only, in the row, the «Todos» card and the strip (assumed). Automático and N3 never pick it (assumed).
- 2026-12-08, Pau: a retry of a free-text answer reads the pane (`paneText`); text visibly there → Enter alone, not there → select the entry and type again; never type the text twice into the field (W648, W650, W651).
- 2026-12-08: a failed free-text answer leaves its question as next, so the same choice is accepted again and the field keeps its text (W648) (assumed).
- W75, W76 and W200 are amended below to name the new shape, key 5 and the last entry; none of their other words change.

## Task breakdown

- Tests first, red: main (keys, shaping, refusals, landing, failure, both retry paths) and the card (entry, field, key guard, sending, failure, other cards, row), each watched failing for the reason the bug exists.
- `QuickChoice` and `isChoice`; `answerAgent`'s free-text branch with the memory of the typed line and the retry's pane read; `answerLanded`'s `final` and its failure path.
- The card: the Other… button, the field, the key guard, the same `press` path.
- Texts and Spanish; CSS with tokens.
- Real-app drive with a fake `claude`, photo, docs, `CLAUDE.md` line and trim.

## Verification criteria

- **W640** When the window answers `{ question: i, other: text }` for the question that is next, not multiSelect, with a non-empty `text` and nothing remembered for it from an earlier attempt, main shall press the key of the number `options.length + 1` in that workspace's pane without Enter, type the text there as literal characters, then press Enter, and after the call's last question press Enter once more to submit; it shall remember that question i is answered, as for an option. Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts a free-text answer goes to the last entry of the selector
- **W641** When main types a free-text answer, it shall type the trimmed text on one line, with each run of line breaks turned into one space and every control character except tab dropped, so nothing in the text can act before the Enter that confirms it.
  Proof: src/main/status.test.ts a free-text answer goes to the last entry of the selector
- **W642** If a free-text answer's `other` is not a string, or its trimmed one-line text is empty or longer than 2000 characters, or its question index is stale, or the question is multiSelect, or the state is not `needs-you` (or its wait already answered, W460), then main shall type nothing and answer «Esa opción ya no existe.» for a bad shape, a stale index or a multiSelect question, «Ese agente ya no está esperando una respuesta.» for a state that is not waiting, «No hay nada que enviar.» for an empty text, and «Esa respuesta es demasiado larga.» for one past the cap; a text of 2000 characters is accepted and one of 2001 is refused.
  Proof: src/main/status.test.ts a free-text answer is refused unless it can land
- **W643** When the window answers with a free-text choice, `atril:status:answer` shall answer `{ ok: true }` only once the agent left the prompt (W339), shall read the work `working` until the hook writes again (W460) when it was the call's last question and not when it was an earlier one, and shall still refuse a second answer while one lands. Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts a free-text answer lands like an option
- **W648** If a free-text answer fails after main pressed any key (a key send fails, or the landing times out), then main shall leave that question as next, so the same choice is accepted again and not refused as stale, and shall remember the one-line text it typed for that wait and question until the answer lands or the wait changes. Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts a failed free-text answer keeps its question next
- **W650** When the window sends `{ question: i, other: text }` whose one-line text equals the one W648 remembers for this wait and question, and that text is visible in the pane (read with `paneText`, all whitespace removed on both sides, because `capture-pane` breaks a long line at the pane's width), main shall press Enter alone, and after the call's last question Enter once more, and shall type nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts a retried free-text answer presses Enter when its text is on screen
- **W651** When the window sends `{ question: i, other: text }` and nothing is remembered for it, or what is remembered differs from its one-line text, or the remembered text is not visible in the pane, main shall follow W640 whatever else is on the screen, so a text that happens to appear in the question or the options on a first attempt is never taken for a typed one, and a line is never typed twice into the field.
  Proof: src/main/status.test.ts a retried free-text answer types again when its text is not on screen
- **W644** While a workspace's question card shows a question that has options and is not multiSelect, in the row, the «Todos» card and the strip alike, the card shall end its buttons with «Otra…» numbered one past the last option; pressing it, by mouse or by that number key while the card has focus, shall open a text field with the focus, send nothing, and show «Enviar» (disabled while the text is blank) and «Cancelar»; Escape or «Cancelar» shall close the field without sending; and the field shall close and empty when the card moves to another question or the wait ends, and not when an answer failed (W648). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card ends with Other and opens a field
- **W649** While the field is open, digits typed in it shall never press an option, Enter shall send a non-blank text and nothing otherwise, and while «Sending…» is shown the entries, the field, «Enviar», «Cancelar» and Escape shall all be disabled. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx typing in the field never presses an option
- **W645** When the person sends the field (Enter or «Enviar») with a non-blank text, the card shall answer `{ question: wait.next, other: text }` through the card's answer path, show «Sending…» until main answers, then «Sent»; if main answers an error, the card shall show it as the card's problem with «Try again», keep the field's text, and «Try again» shall send the same text again. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx an Other answer sends the words and keeps them on failure
- **W646** While a card shows a multiSelect question, a question in prose with no options, a permission or a turn end, the card shall show no «Otra…» entry, and its keys 1–4 shall press the buttons it has as before. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx only a question that can take it shows Other
- **W647** While a workspace's question card sits in the sidebar row (W82), opening the field, typing in it, sending it and cancelling shall not open the workspace; the case is added to the test W82 already cites.
  Proof: src/renderer/overview.test.ts a card opens its workspace or answers in place
- **W75** (amended) When the window asks `atril:status:answer(workspaceId, choice)`, main shall re-read that workspace's state and, while it is needs-you and its wait is not one whose answer landed (W460), act by the choice: `{ option: n, question: i }` for a stored question i with option n — type n plus one then Enter, and after the last question of the call also Enter to submit; `{ question: i, other: text }` under W640–W642, W648, W650 and W651; `{ allow: true }` while `kind` is `permission` — type `1` then Enter; `{ deny: true }` while `kind` is `permission` — press Escape; `{ continue: true }` — paste «Sigue con el plan; no hagas nada que no esté en él.» as a bracketed paste then Enter. Any other shape, a stale question index or option, or a state that is not needs-you, shall type nothing and answer «Ese agente ya no está esperando una respuesta.» or «Esa opción ya no existe.»; a gone workspace or pane answers W53's sentence. Main shall remember per session which question is next, starting at 0 on each entry into needs-you. Ceiling: one test holds a case per clause.
  Proof: src/main/status.test.ts each answer shape sends its own keys
- **W76** (amended) While a workspace is needs-you, its row and the strip above its terminal shall show one card by `kind` (W200–W202) instead of today's quick replies; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W200** (amended) For a `question`, the card shall show the next unanswered question, its header and each option as a button with its number, label and description, the option whose label ends «(Recommended)» or «(Recomendado)» marked «Recomendada» without that suffix, and — unless it is multiSelect — a last entry «Otra…» (W644); for `multiSelect` it shows the options without buttons and «Contesta por escrito abajo».
  Proof: src/renderer/components/agentcard.test.tsx a question card answers with its options

## Approach

### Summary

A fourth answer shape, `{ question: i, other: text }`, goes through the path every card answer already takes: `atril:status:answer` → `answerLanded` → `answerAgent`. `answerAgent` validates it like an option, presses the key of `options.length + 1` alone, types the one-line text and Enter (plus the submit Enter on the call's last question), and remembers the line it typed for that wait. A retry of the same line reads the pane: text visible → Enter alone, not visible → the whole sequence again. The card gains a last «Otra…» button that opens an inline field and sends through its existing `press`.

### Technical context

Electron + TypeScript + React 19, pnpm, vitest. Main tests drive real tmux on their own socket with a temp `ATRIL_HOME` (`status.test.ts`: `open`, `wait`, `q`, `spied` record every `send-keys`/`paste-buffer`; a runner that swallows `send-keys` makes a deaf pane for the landing timeout); card tests render `AgentCard` over `mockApi` (`agentcard.test.tsx`, `overview.test.ts`). Gates: `pnpm -s typecheck`, `pnpm -s lint`, `pnpm -s test` (read its own exit code; `--maxWorkers=4` under load, lessons 2026-12-08). Not generated. `AgentCard` is mounted in `WorkspaceList` (row), `Workspace` (strip) and `AgentsOverview` («Todos», `skipMultiSelect`), each with `activityAt={latest[id]?.at}`. Blast radius: `status.ts` (`isChoice`, one branch in `answerAgent`, one small map, one clause and one failure path in `answerLanded`), `api.ts` (one union member), `AgentCard.tsx`, `styles.css`, `i18n-es.ts`, maybe `mockApi.ts`; three test files; at landing `workspaces/spec.md` and `CLAUDE.md`.

### The approach

- **Type and guard.** `QuickChoice` gains `{ question: number; other: string }`. `isChoice` accepts keys `other,question` with an integer `question` and a string `other`; the refusal order is W642's: bad shape, then not waiting (already before it), then stale index or multiSelect («Esa opción ya no existe.»), then an empty one-line text («No hay nada que enviar.», the existing W204 key), then over 2000 characters (new key «That answer is too long.», Spanish «Esa respuesta es demasiado larga.»).
- **Keys, first attempt.** After the checks, `line = other.replace(/[\r\n]+/g, ' ').trim()` (the shaping `planReply` uses, plus dropping `CONTROL` bytes, exported from `tmux.ts`: the literal `-l` send of `sendText` does not drop them, only its read-only fallback does). `typed.set(session, { at: file.at, question, line })`, then `pressKey(pane, String(q.options.length + 1))`, `sendText(pane, line)` (literal `-l`, then Enter), and on the call's last question `pressKey(pane, 'Enter')`; any failed send answers `replyGone()` and leaves `progress` untouched. Only after every send succeeded does `progress.set(...)` move to the next question, as for an option. A `ponytail:` comment at the key line names the assumption and its ceiling.
- **Retry.** If `typed.get(session)` has the same `at`, `question` and `line`, `answerAgent` reads `paneText` and compares with all whitespace removed on both sides: line found → `pressKey(pane, 'Enter')` (and the submit Enter on the last question) and no typing; not found → the first-attempt sequence. A first attempt (nothing remembered, another line or another `at`) never reads the pane, so a line that happens to be on screen cannot skip the typing.
- **Landing.** `answerLanded`'s `final` also holds for `'other' in choice` on the call's last question, so W460's mark is written for it and not for an earlier question. When the landing succeeds it deletes `typed` for that session. When the landing times out for an `other` choice it puts `progress` back on `choice.question` and keeps `typed`, so W648's retry is accepted.
- **Card.** `buttons` stays the options; `AgentCard` adds one «Otra…» entry after them for a non-multiSelect question, numbered `buttons.length + 1`, drawn like an option. `onKey` takes digits up to that number, and returns at once when `e.target` is an input, so typing digits never presses an option; the digit of Other… opens the field. The field's `open` state is keyed by `wait.next` and `activityAt` (reset when either moves or the wait ends); because a failed answer leaves `wait.next` where it was (W648), the field and its text survive an error. Enter or «Enviar» calls `press({ question: wait.next, other: text })`; Escape or «Cancelar» closes it; while `sending`, entries, field, both buttons and Escape are disabled. `press` already shows «Sending…», disables, and on error renders `Problem` with «Try again» (`onFix` presses `result.choice`, which carries the same text). The field stops click and key events from reaching the row (W82/W647).
- **Texts and style.** `t('Other…')`, `t('Your answer')`, `t('Send')`/`t('Cancel')` if absent from the catalog, with Spanish entries; `.ask-other` rules in `styles.css` using only tokens.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| (B) Down arrows × n then type | Assumes the cursor starts on the first option; n extra keystrokes; no more verifiable than the digit W75 already uses. |
| (C) A new IPC with its own landing | Duplicates W339/W340 and the refusals; Automático and N3 would then touch two answer paths. |
| (D) Send through `compose` without choosing | It is the bug: a later message, not the selector's answer. |
| (E) The field in a modal | The card is a strip and a row; a modal hides the question being answered. |
| `pasteText` instead of `sendText` | A bracketed paste into the selector's input is one more thing Claude Code must support; literal typing is what a person does. Revisit if the real selector drops typed text. |
| A retry that always types again | Doubles the text in the field when the first attempt had already typed it; Pau's rule (W650, W651) replaced it. |
| A retry that always presses Enter alone | Submits an empty or wrong field when the first attempt died before typing; the pane read decides. |

### Risks

| Risk | What catches it |
|---|---|
| Claude Code does not number or focus its free-text entry as assumed | Nothing here: the keys are proved, the reaction is not. Named in Constraints, `CLAUDE.md` «Untested», and reported in phase 7 as accepted. The fix would be inside the one branch of `answerAgent`. |
| A digit typed in the field presses an option | W649's test types «2» in the open field and asserts `answer` was not called (forced red without the `target` guard). |
| Using the field in the sidebar row opens the workspace | W647's case clicks, types and presses Enter in the row's field (forced red without the stop). |
| Text with a newline or control byte acts early in the pane | W641's test sends `a\r\nb\x03c\x1b` and asserts the exact `send-keys` (forced red by skipping the collapse). |
| A retry types the text twice, or presses Enter on an empty field | W650 and W651 prove both paths against real tmux; W651 also has a first attempt whose text is already on screen (forced red by reading the pane on a first attempt). |
| A retry after the landing timed out is refused as stale | W648's test makes a deaf pane time out, then sends the same choice again and expects it accepted (forced red without putting `progress` back). |
| An edited retry types after the old text still in the field | Accepted, named in Constraints: the terminal shows it; reported in phase 7. |
| The landing reads «landed» because the typed text changed the pane even if Enter was ignored | Accepted: W339's existing ponytail ceiling; no read of Claude Code's prompt beyond the retry's own line. |
| `CLAUDE.md` crosses 7000 bytes | W235's harness test; the builder trims «Untested» first and runs `wc -c`. |

### Validation and rollback

New tests: in `status.test.ts` one each for W640/W641, W642, W643, W648, W650 and W651; in `agentcard.test.tsx` one each for W644, W645, W646 and W649; one case in `overview.test.ts` for W647. Each is written first and watched red for the reason the bug exists (no `other` shape, no entry). The ones that would pass for the wrong reason, to be forced red on purpose: W643 (drop `'other' in choice` from `final`, and mark an earlier question: the read must stay `needs-you` for it), W649's digit guard (remove the `target` check), W647 (remove the stop), W642's cap at 2000 versus 2001, W641 (skip the collapse), W648 (do not put `progress` back), W651 (read the pane on a first attempt). The real-app drive with a fake `claude` proves the card and the keys end to end, not Claude Code's selector; it is recorded in the PR description. Rollback: one revert, nothing migrates, no stored data changes.

### Complexity deliberately kept

- No wait inside `answerAgent`: W339's landing lives in `answerLanded`, and Automático and N3 rely on `answerAgent`'s immediate answer.
- `sendText` (typed) and not `pasteText`: see the table.
- No draft across questions or reloads: a draft for a question that moved on would answer the wrong one.
- One `isChoice` branch, not a second validator: the window's value stays untrusted in one place.
- One small map (`typed`) in main, keyed like `progress` by the hook's `at`: it is the only way a retry can tell «I typed this» from «this is on screen», and it ends with the wait.

## Checklist

- [x] main takes `{ question, other }` end to end: the type, `isChoice`, the free-text branch of `answerAgent` (number key alone, one-line typed text, Enter, submit Enter on the last question), its refusals and the cap, the memory of the typed line, the retry's pane read (Enter alone when the text is on screen, the whole sequence when not), `answerLanded`'s `final` and its failure path; tests written first and watched red, then every case on real tmux · Closes: W640, W641, W642, W643, W648, W650, W651, W75
- [x] a question card ends with «Otra…», opens its field, sends the words through `press` and shows «Sending…», «Sent» or the problem with «Try again» keeping the text; it shows no «Otra…» on a multiSelect, a permission or a turn end; a typed digit never presses an option, nothing closes mid-«Sending…», and the field never opens the row's workspace; texts with Spanish, tokens in CSS; each guard forced red once (cut as one box: a field whose digits press options is not mergeable alone) · waits on box 1 · Closes: W644, W645, W646, W647, W649, W200, W76
- [x] the real app against a fake `claude` (outside the repo, behind a fake `SHELL`) that draws a selector with a «Type something else» row and records its keys: its record shows the entry's number, the text and Enter and no other input, and a deaf fake that echoes nothing makes the landing time out so the card shows its problem and «Try again» types the text again (W651; W650's Enter-alone path needs the text visible, which also changes the pane and so lands, and rests on box 1's real-tmux test); the photo, `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`, the «Untested» line in `CLAUDE.md` with the trim · waits on box 2 · Closes: the Outcomes' last bullet, proved by the drive and recorded in the PR description, not by a test
