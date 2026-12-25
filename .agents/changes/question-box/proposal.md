# question-box

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> mejora la uz de las pregunta que se amas visual
>
> hazme nos boctos con 5 ideas de como se verian als pregunta un diseño chulo
>
> me gusta el comparador y  En tu caja de escribir

## The reading

Of the five sketches (`bocetos/preguntas-ideas.html`) two were chosen, and they fit together: the message box turns into
the question, and when the agent sent something to compare, the comparator opens inside it.

## Decision log

### Session 2026-12-25

- Q: which of the five? → A: «me gusta el comparador y En tu caja de escribir»
- Q: when does the comparator show? → A: when an option brings a `preview`, a field Claude Code already has («mockups, code snippets, or visual comparisons»); Atril invents nothing to fill it. Without one every description is on screen at once, which compares better than one at a time (assumed; if wrong, it shows always, with the description alone)
- Q: does pressing an option send it? → A: without previews yes, as today; in the comparator it shows it, and «Elegir esta» sends. The number keys send in both, as today (assumed)
- Q: «Otra…»? → A: gone where the message box is right below; it stays in «Todos», which has no box (assumed)
- Q: on seeing it: «Uhhh el diseño del comparador de preguntas es feísimo» → A: every option in sight as a card with its drawing, and one press chooses. It replaces the list with one drawing at its side and «Elegir esta» (assumed)
- Q: on seeing that: «lo de comprador está como escrito en ASCII es super raro que tenga siempre diseño el comparador» → A: a drawing is drawn, not written; and only drawings are compared: code or words go in the plain list, and a question that brings nothing shows nothing (assumed)
- Q: free text on a question with previews? → A: refused. Claude Code draws that prompt in another way and nobody has seen whether its number for free text exists there: typed blind, a digit in the text could choose an option (assumed; if a real one takes it, the refusal goes)
- Q: what is written while it asks for a permission, or a question of several answers? → A: it takes the prompt's place: Escape first, then the text. Until now its Enter could say yes (assumed; from the work reviewer)

## Outcomes

- An agent's question is right above where the person writes, in the chat and in the terminal view, as one box with it.
- The options say what each one is at a glance, the recommended one stands out, and the one pressed is marked until the agent has it.
- With several questions the card says which one this is.
- What is written in the box while a question waits is its answer, never a text pasted over the agent's selector.

## Scope boundaries

In: the card in «Uno» (`Workspace.tsx`, `AgentCard.tsx`, `Composer.tsx`, `styles.css`), the hook keeping `preview`
(`resources/claude-hook.mjs`, `status.ts`), and the look of the same card in «Todos».

Out: answering a multiSelect question by pressing (main has no keys for it); asking agents to send previews; the questions
answered earlier in the call.

## Constraints

- Colours only as tokens; texts through `t()`. A preview is an agent's text: shown as text, never as HTML.
- W339, W340, W648–W651 (an answer lands, or says it did not) stay as they are.
- The terminal keeps its floor (W337, W1435).

## Prior decisions

- The question's own place is the message box (Pau, 2026-12-25).
- The comparator shows what the agent sent in `preview`, and only then.
- Free text is not typed into a prompt that has previews until a real one has been seen to take it.
- Rejected: cards side by side, answers as the person's messages, and all the questions in one form (Pau chose the other two).

## Task breakdown

- a question answered from the message box, with its options and its comparator

## Verification criteria

- **W1567** While a workspace is needs-you, its card shall be between the conversation, or the terminal, and the message box, touching the box, and hidden with them while the code is large (F39); and with a question that takes free text, the box's placeholder shall be «O escribe tu respuesta…  ⌘↩ envía»; with one that has a `preview`, the box shall be disabled and say «Elige una de las opciones de arriba». Ceiling: jsdom has no layout; the test reads the order and the placeholder, and the drive measures the gap.
  Proof: src/renderer/components/questionbox.test.tsx the question sits on the message box
- **W1568** When the person sends the message box while the card shows a question that takes free text (it has options, no `preview`, and is not multiSelect), the box shall answer `{ question: next, other: text }` instead of composing, clear itself of what was sent, and only of it, and move the card on once main says ok, and keep the text and show the error under itself with «Volver a intentar» otherwise, which goes when the question changes; with any other wait it shall compose as W204 says. An answer is not a message: it shall not show in the chat as «Sending…» (W1474); while it is on its way the options stay live, and main refuses a second one (W339). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/questionbox.test.tsx what is written answers the question
- **W1569** Where an option of a question that is not multiSelect brings a `preview`, the card, in «Uno» and in «Todos», shall show what each brings, never behind another press: a drawing of boxes made of letters as a sketch, with its strokes as lines with round corners, its words in the window's letter, `[Buy]` as a button and `░▒▓█` as shades; anything else (code, a tree of files, a table, words) as text with its line breaks, out of its code fence. When every `preview` is a drawing of at most 40 columns, the options shall be cards side by side, the drawing on top, in fewer columns when they do not fit; otherwise they shall be the plain list of any question, each with its own below. A question with no `preview` shall show none. What an option shows and says shall be read out with its name. Pressing one, or its number key, shall send it, as in any question (W76). Ceiling: one test holds a case per clause; the layout is seen in the real app.
  Proof: src/renderer/components/questionbox.test.tsx options with something to see are compared
  Proof: src/renderer/components/wireframe.test.ts a drawing made of letters becomes a sketch
  Proof: src/renderer/components/wireframe.test.ts what draws no box is not a sketch
  Proof: src/renderer/quickreplies.test.ts the question card reads in every theme
- **W1570** While an answer to a card is on its way or sent, the option pressed shall carry a check in place of its number and the others shall fade; if it fails, none shall. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/questionbox.test.tsx the option pressed is marked until it lands
- **W1571** Where a call has more than one question, the card shall say «{n} de {total}» for the one due now, and nothing with one.
  Proof: src/renderer/components/questionbox.test.tsx a call with several questions says which one this is
- **W76** (amended) While a workspace is needs-you, the place over its message box shall show one card by `kind` (W200–W202) instead of today's quick replies, and its sidebar row shall show W800's line instead of a card; pressing a button, by mouse or with keys 1–5 while the card has focus, shall send it (W75, through W339) and show «Sending…» (W340) until main answers, then «Enviado», disabling the card until the state changes, or show the error and keep it live; «Otra…» opens its field instead of sending (W644); on a `permission` card, key 1 allows, Escape denies and 2 sends nothing (W201). Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a card answers by mouse and by number keys
- **W801** (amended) When the person clicks a needs-you row (its line included), the window shall select that work, from «Todos» too (into «Uno»), send no answer, and show the full card (W76) over its message box, where a digit key with the card focused answers it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W1449** (amended) The card's rules (`.review…`) shall use only colour tokens and give it `max-height: 45vh`, `overflow-y: auto`, `flex-shrink: 1` and `min-height: 64px`; while it shows, `.panes` shall keep `min-height: 216px` (W337's 180 px and the terminal's header) except as W1435 says, `.away` shall be at most `15vh`, and hidden when the window is 760 px high or less, as is the card of a waiting work (the answer comes first), and a waiting work's card shall be at most `25vh` with no `.away` beside it. Ceiling: jsdom has no layout; the test reads the rules, and the real window is measured at 640 px in the drive.
  Proof: src/renderer/review.test.ts the card leaves the terminal its room
- **W1572** When a text is composed (W204), or written in the Mac's notice (N3), for a workspace whose wait is an unanswered question with options, main shall never write it over the options: for one that is not multiSelect, the notice's text shall go as its answer (W642) and the composed one be refused with «Contesta antes a su pregunta.»; for a multiSelect one, and for a permission, main shall press Escape, wait until the pane changes and write it then, or write nothing and answer «La respuesta no llegó al agente: su pregunta sigue en pantalla.» if it does not in 2 s. Over a permission the box shall say «O dile qué hacer en su lugar…  ⌘↩ envía». Ceiling: one test holds a case per clause; Claude Code closing its prompt with Escape and taking the text after is untested with a real one.
  Proof: src/main/status-free-text.test.ts a message never lands on a question's options
  Proof: src/main/status-free-text.test.ts a message takes the place of a permission and of a question of several answers
- **W74** (amended) When the hook gets a PreToolUse for `AskUserQuestion`, it shall add to the needs-you state every question of the call in order as `{ question, header, options: [{ label, description, preview? }], multiSelect }`, labels and descriptions whole with whitespace collapsed, and `preview` only when it is a non-blank string, as it came and cut at 8000 characters; the stored questions shall stay while the state stays needs-you (a later Notification or Stop included) and go when it leaves needs-you. Ceiling: one test holds a case per clause.
  Proof: src/main/agent-hook-waits.test.ts the hook keeps every question and what a permission is for
  Proof: src/main/agent-hook-waits.test.ts the hook keeps what an option shows
- **W200** (amended) For a `question`, the card shall show the next unanswered question, its header and each option as a button with its number, label and description, the option whose label ends «(Recommended)» or «(Recomendado)» marked «Recomendada» without that suffix, and, in «Todos», a last entry «Otra…» as W644 says; for `multiSelect` it shows the options without buttons and «Contesta por escrito abajo». Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card answers with its options
- **W337** (amended) The card's place (`.term-ask`) shall shrink down to `min-height: 64px`, grow at most to `max-height: 44vh`, and scroll with `overflow-y: auto`, and the terminal (`.xterm-host`) shall keep `min-height: 180px` except as W1435 says, its place (`.panes`) never under it and its header while a card shows (222 px); inside it, the card's question text (`.term-ask .ask-q`) shall scroll on its own past `max-height: 8lh`, and an option's description shall sit under its label. Ceiling: the proof reads the rules from `styles.css`; the layout they produce is watched in the real-app drive.
  Proof: src/renderer/quickreplies.test.ts a tall card scrolls inside itself and the terminal keeps its height
- **W642** (amended) If a free-text answer's `other` is not a string, or its trimmed one-line text is empty or longer than 2000 characters, or its question index is stale, or the question is multiSelect or has an option with a `preview`, or the state is not `needs-you` (or its wait already answered, W460), then main shall type nothing and answer «Esa opción ya no existe.» for a bad shape, a stale index or a multiSelect question, «Esa pregunta solo se contesta con una de sus opciones.» for one with a `preview`, «Ese agente ya no está esperando una respuesta.» for a state that is not waiting, «No hay nada que enviar.» for an empty text, and «Esa respuesta es demasiado larga.» for one past the cap; a text of 2000 characters is accepted and one of 2001 is refused. Ceiling: one test holds a case per clause.
  Proof: src/main/status-free-text.test.ts a free-text answer is refused unless it can land
  Proof: src/main/status-free-text.test.ts a message never lands on a question's options
- **W644** (amended) While a workspace's card in «Todos» shows a question that takes free text (W1568), it shall end its buttons with «Otra…» numbered one past the last option; pressing it, by mouse or by that number key while the card has focus, shall open a text field with the focus, send nothing, and show «Enviar» (disabled while the text is blank) and «Cancelar»; Escape or «Cancelar» shall close the field without sending; and the field shall close and empty when the card moves to another question or the wait ends, and not when an answer failed (W648). In «Uno» there shall be no «Otra…», and that number key shall put the focus in the message box. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a question card ends with Other and opens a field
  Proof: src/renderer/components/questionbox.test.tsx the question sits on the message box
- **W1435** (amended) While the window is under 800 px high and the card's place holds a card, the terminal's floor shall be `min-height: 96px` and its place's `138px`; at 800 px or more, or with no card, it shall not change. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures at 960×700 that every answer of a question with three options and of a permission can be reached.
  Proof: src/renderer/quickreplies.test.ts in a short window the terminal gives way to the card

## Approach

### Summary

The card moves from inside the pane to just above the message box, in the same column, and its corners join the box's. The
message box learns from the card which question takes free text, and sends its text there as W645's answer.

### Technical context

React 19, vitest with jsdom, `styles.css` with tokens. Blast radius: `Workspace.tsx`, `AgentCard.tsx`, `Composer.tsx`,
`styles.css`, `claude-hook.mjs`, `status.ts`, `api.ts`, `i18n-es.ts`, their tests, `.agents/user-map.md`.

### The approach

- `Workspace` renders `.term-ask` after `.panes` and before `Composer`, and holds `asks: number | null`: the index of the question on screen that takes free text, told by the card with `onAsks`.
- `takesText(q)`, next to the card: options, no `preview`, not multiSelect. The card offers «Otra…» with it in «Todos»; `Composer` gets `asks` and sends `status.answer` with it, then tells the cards with the same event they use between them.
- The option pressed is read from the choice the card already keeps for «Volver a intentar».
- The comparator is the same option buttons laid as cards, each with its `<pre>`. No new component library, no Markdown.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Moving the options into `Composer` itself | «Todos» shows the same card with no box; two cards to keep alike |
| Rendering the preview as Markdown | a drawing in plain characters loses its shape |
| A list, and one drawing at its side | built first; the person found it very ugly: one option in sight at a time and two presses to answer |
| The comparator always, with the description alone | hides two of three descriptions that fit on screen |

### Risks

| Risk | What catches it |
|---|---|
| A real prompt with previews numbers its options in another way | W339's answer says it did not land; listed as untested with real data |
| The box sends to a question that has just changed | main refuses a stale index (W642) and the text stays |

### Validation and rollback

`pnpm check`, mutation on the touched files, and the real app at 1440, 960×700 and both themes with a seeded question of
each kind. One revert; a stored `preview` is ignored by the version before.

### Complexity deliberately kept

None.

## Checklist

- [x] a question answered from the message box, with its options and its comparator · Closes: W1567, W1568, W1569, W1570, W1571, W1572, W74, W76, W200, W337, W642, W644, W801, W1435, W1449
  Evidence: the tests of the question green, each red first; driven in the real app at 1440x900, 1440x860, 960x700 and 1240x640 in both themes: the card touches the box and nothing overflows · Mutation: status.ts 98.9% (92/93), takes-text.ts 100% (17/17), AgentCard.tsx 98.5% (194/197), Composer.tsx 100% (69/69), Workspace.tsx 93.3% (14/15), wireframe.ts 98.6% (218/221), floor 80, every survivor justified in the allowlist; the hook by hand, 3 of 3 red

## Review findings

Cold spec-reviewer, 2026-12-25: 7 findings, all in the criteria before the code was done. Cold work-reviewer, same day: 6 findings and one question, all fixed, each with its test. A second cold review, of the comparator: 2 findings (a drawing read out as the button's name, a tab counted as one column) and 2 questions, all fixed, with their tests; the drawings were then redrawn as sketches at the person's word.
