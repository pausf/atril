# compact-needs-you

Tracker: none (finding #40 of the 11 Nov tour, `bocetos/hallazgos.md`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, finding #40 (diseño, media, Trabajo — fila que te necesita):

> En el boceto la fila de SHOP-2630 es compacta, con borde ámbar a la izquierda y «Te pregunta algo · Responder ›» (la 1 de aviso-pregunta.html, la pregunta en un globo, la 8 de preguntas.html). En la app la pregunta entera y las opciones se despliegan dentro de la tarjeta, que pasa a ocupar ~280 px y empuja las demás filas fuera de la vista (con 4 trabajos ya no se ve PF-4870 sin hacer scroll).

Brief: in the sidebar the needs-you row is compact — amber left border, one line «Te pregunta algo · Responder ›» and nothing more; clicking it selects the work, whose strip above the terminal shows the full card with its options and «Otra…». The «Todos» card and the strip keep the full card (they are where you answer). Quick-reply digit keys keep working where the full card shows. Criterion ids from W800.

## Reading

A **design fix** of built things: W76 put the full card (W200–W202, W644) in the sidebar row as well as in the strip; W82 puts it in «Todos». Today's code: `WorkspaceList.tsx` mounts `AgentCard` after the row's `.ws-card` while the work is `needs-you`; `.ws-item.asks .ws-card` joins the two with an amber border and squared bottom corners. The sketches (`fase1-nucleo.html` `.qask`, `aviso-pregunta.html` option 1) put one amber line «Te pregunta algo · Responder ›» inside the row, where the activity line goes, with a dotted underline under «Responder ›».

## Decision log

### Session 2026-12-09
- Q: lane? → A: contract lane: a visible behaviour that replaces what W76 and W644 promise for the row (assumed).
- Q: what does the line say for a permission or an end of turn, which are not questions? → A: one line per kind: a question (multiSelect included) «Te pregunta algo», a permission «Te pide permiso», anything else (end of turn, an unnamed wait) «Ha terminado su turno»; all followed by « · Responder ›» (assumed). If wrong: three keys in one place.
- Q: the question itself, truncated, instead of «Te pregunta algo»? → A: no: the fixed words, with the whole question as the line's `title` (hover); the state label already reads «te necesita» and the strip is where the question is read (assumed).
- Q: a button of its own or part of the row's button? → A: part of the row's button (a `<span>` inside `.ws-row`), so the whole row, line included, selects the work with one click and one focus stop; no nested button (assumed).
- Q: what does the line show once every question of the call is answered (the full card read «Enviado»)? → A: «Enviado», on the same line, until the state changes (assumed).
- Q: the balloon of `preguntas.html` option 8? → A: out: the brief asks for the line and a click that selects (assumed).
- Q: the tour's step says you answer «with the quick replies shown in its row» → A: amended to say the row tells you in one line and you answer above its terminal or from the notification (assumed).
- Q: (spec-reviewer) the Outcomes of quick-replies, ask-card and card-free-answer still describe the row's card → A: left as history: Outcomes are each change's dated record and land.py never rewrites them; the criteria (W76, W644, W647, W309, W800) are the contract (assumed).
- Q: (spec-reviewer) W309 says «no agent card», always true now → A: W309 amended to «no agent card and no W800 line»; its test asserts both (assumed).
- Q: (spec-reviewer) W205 Automático: can a row show the line while Automático answers? → A: no: main's `automatic()` answers inside the poll and returns `working`, so the window never reads `needs-you` for a wait it answers; no criterion needed (assumed).
- Q: (spec-reviewer) the other sides of the border? → A: they keep today's amber tint (`border-color` mixed with `--line`); only the left side is solid `--you` (assumed).
- Q: (spec-reviewer) the row's height? → A: the line takes the activity line's place, so a needs-you row is as tall as a row with an activity line (measured 103 px both in the real window) (assumed).
- Q: (spec-reviewer) the tour's exact text → A: «When an agent needs you, your Mac tells you and its row says so in one line («Reply ›»): answer it from the notification, or open it and answer above its terminal.» in place of the quick-replies sentence; Spanish «…tu Mac te avisa y su fila lo dice en una línea («Responder ›»): contéstale desde la notificación, o ábrelo y contesta encima de su terminal.» The step stays within W23's length (assumed).
- Q: (spec-reviewer) new Spanish keys → A: only `Asks for permission` («Te pide permiso»); «Responder» is the existing `Reply`, «›» a glyph outside `t()`; `Asks you something`, `Finished its turn` and `Sent` exist (assumed).
- Q: W647 says «the sidebar row (W82)», but W82 and its test are the «Todos» card → A: amended to name the «Todos» card; the field no longer exists in the row (assumed).

## Outcomes

- A needs-you row in the sidebar is as tall as a row with an activity line, the line in its place: amber left border, «Te pregunta algo · Responder ›» (or «Te pide permiso» / «Ha terminado su turno»), no question, options, «Otra…» or field.
- Clicking the row, line included, selects the work (from «Todos» it goes to «Uno») and its strip above the terminal shows the full card, which answers by mouse and by digit keys as before.
- «Todos» and the strip are unchanged.

## Scope boundaries

**In:** `src/renderer/components/AgentCard.tsx` (a `compact` mode), `src/renderer/components/WorkspaceList.tsx` (the line inside the row, no card after it), `src/renderer/styles.css` (`.ws-ask`, `.ws-item.asks .ws-card`), `src/preload/i18n-es.ts`, `src/renderer/tour/Tour.tsx` (the step's text); tests `src/renderer/components/agentcard.test.tsx`, `src/renderer/radar.test.ts` (W309: no line, no card) and any test that answered through the row's card; `CLAUDE.md` «Last landed».

**Out:** the «Todos» card (W82), the strip (W76, W337, W340), main's answer path (W75, W339, W640–W651), notifications, «Qué me toca», the balloon of option 8.

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens (`--you`, `--you-text`).
- jsdom has no layout: «one line» and the border are proved by the rules in `styles.css` and seen in the real window.
- W309: a merged work shows no line, as it showed no card. W205: Automático answers before a card would show; nothing changes there.

## Prior decisions

- 2026-12-09: the sidebar row shows one compact line per kind of wait inside its button; the full card lives only in the strip and in «Todos» (assumed).

## Verification criteria

- **W800** While a workspace in the sidebar is needs-you and not merged and its wait is known, its row shall show inside the row's button, in place of its latest activity line, one line «Te pregunta algo · Responder ›» for a `question` (its `title` the next question's text), «Te pide permiso · Responder ›» for a `permission`, «Ha terminado su turno · Responder ›» for any other kind, or «Enviado» once every question of the call is answered, and no line while the work is merged (W309); the row shall show no question text, option, «Otra…», text field or answer button, and its `.ws-item` shall carry the class `asks`. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W801** When the person clicks a needs-you row (its line included), the window shall select that work, from «Todos» too (into «Uno»), send no answer, and show the full card (W76) in the strip above its terminal, where a digit key with the card focused answers it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W802** `styles.css` shall give `.ws-ask` `white-space: nowrap`, `overflow: hidden`, `text-overflow: ellipsis`, `grid-column: 1 / -1` and `color: var(--you-text)`, `.ws-ask u` a dotted underline (`text-decoration-style: dotted`), and `.ws-item.asks .ws-card` a left border `3px solid var(--you)` over its amber-tinted `border-color` and no squared corners (no `border-radius` rule of its own). Ceiling: jsdom has no layout; the rules are read from the file and the single line is seen in the real window.
  Proof: src/renderer/components/agentcard.test.tsx the needs-you row stays one line
- **W309** (amended) While a work's record is `merged`, its row shall show «Merged» in place of its agent state, no agent card and no W800 line even while its agent waits for the person, and no latest-activity line, whatever the hook's last text, in whichever section the row sits; «Cerrar trabajo» behaves as before (W136).
  Proof: src/renderer/radar.test.ts a merged work reads Merged with no agent card
- **W76** (amended) While a workspace is needs-you, the strip above its terminal shall show one card by `kind` (W200–W202) instead of today's quick replies, and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W644** (amended) While a workspace's question card shows a question that has options and is not multiSelect, in the «Todos» card and the strip alike, the card shall end its buttons with «Otra…» numbered one past the last option; pressing it, by mouse or by that number key while the card has focus, shall open a text field with the focus, send nothing, and show «Enviar» (disabled while the text is blank) and «Cancelar»; Escape or «Cancelar» shall close the field without sending; and the field shall close and empty when the card moves to another question or the wait ends, and not when an answer failed (W648). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card ends with Other and opens a field
- **W647** (amended) While a workspace's question card sits in its «Todos» card (W82), opening the field, typing in it, sending it and cancelling shall not open the workspace; the case is added to the test W82 already cites.
  Proof: src/renderer/overview.test.ts a card opens its workspace or answers in place

## Approach

### Summary

`AgentCard` gains a `compact` prop: it keeps its own reading of the wait (status.wait, the activity tick, the cross-card «answered» event, `onShown`) and, when compact, returns a `<span className="ws-ask">` with the kind's words and «Responder ›» instead of the card. `WorkspaceList` mounts it inside `.ws-row` where `.ws-act` goes and drops the card after `.ws-card`. CSS draws the line and the amber left border. The strip and «Todos» keep `AgentCard` as today.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| The balloon of `preguntas.html` option 8 | More UI (hover, pin, close) than the brief asks; the strip already is the answering place. |
| The question itself, truncated | Two words of a long question say less than «Te pregunta algo»; the title still holds it. |
| A separate «Responder ›» button under the row | A second focus stop and a nested-looking control for the same action as the row. |
| A new hook shared by the card and a new line component | Moves the wait reading out of `AgentCard` for one caller; the prop is smaller. |

### Risks

- Tests that answered through the row's card now find no card in the row: they move to the strip or «Todos», never weakened.
- The row's accessible name grows by the line; tests that name a needs-you row exactly may need the new text.

## Checklist

- [x] 1. Tests first, red: W800/W801 in `agentcard.test.tsx` (the app part of W76's test moves to them), W802's CSS rules, `radar.test.ts` W309 selector to `.ws-ask`. Proof: `pnpm -s vitest run src/renderer/components/agentcard.test.tsx src/renderer/radar.test.ts` red, then green.
- [x] 2. Code: `compact` in `AgentCard`, the line in `WorkspaceList`, CSS, Spanish (`Asks for permission`), tour text; full gates green.
- [ ] 3. Real app photo of a needs-you row (if the dev app does not start, W802's real-window clause is reported unverified in phase 7), `CLAUDE.md` «Last landed», land.
