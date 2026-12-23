# short-window-card

Tracker: none
Targets: workspaces
Durable decisions: the one in Prior decisions below

## The ask, verbatim

> mejora el diseño y todo para que sea usable etc. continua

## Reading

In a 960×700 window the card above the terminal shows one of its four answers: the terminal keeps 180 px (W337) while the agent is stopped waiting for that answer, and the card is squeezed to 98 px of the 208 it needs. The rest is behind a scroll nothing announces.

## Decision log

### Session 2026-12-23
- Q: who gives way in a short window? → A: the terminal, only while a card shows: its agent is stopped and it is read-only (assumed). Rejected: a higher ceiling for the card, which changes nothing, because what squeezes it is the terminal's floor
- Q: what else can go? → A: the line of shortcuts under the composer, only then (assumed); they stay in ⌘K and the menu
- Q: and the «Libretto» tab at the top edge? → A: it stays: W522 put it there so nothing sits over the drawer

## Outcomes

- In a 960×700 window, a question with three options and «Other…» shows its four answers without scrolling, and so does a permission with its two.

## Scope boundaries

**In:** two rules in `src/renderer/styles.css` W337's sentence about the terminal's floor and W822's about when the line of shortcuts shows.
**Out (named):** windows 800 px high or more; the «Todos» cards; a card that needs more than 32vh, which still scrolls; the «Libretto» tab (W522).

## Constraints

- CSS only: the card is told apart by the `.ask` that `.term-ask` holds, so an empty strip changes nothing.

## Prior decisions

- (2026-12-23, short-window-card) While a card waits in a short window, the terminal gives way to the answer, not the other way round: its agent is stopped. Amends W337's 180 px floor for that case only.

## Task breakdown

- The card's answers are in view in a short window.

## Verification criteria

- **W337** (amended) The strip above the terminal (`.term-ask`) shall shrink down to `min-height: 64px`, grow at most to `max-height: 32vh`, and scroll with `overflow-y: auto`, and the terminal (`.xterm-host`) shall keep `min-height: 180px` except as W1435 says; inside the strip, the card's question text (`.term-ask .ask-q`) shall scroll on its own past `max-height: 8lh`, so its buttons and a problem stay in view under it, and an option's description (`.term-ask .ask-desc`) shall sit on its label's line (`flex-basis: auto`). Ceiling: the proof reads the rules from `styles.css`; the layout they produce is watched in the real-app drive.
  Proof: src/renderer/quickreplies.test.ts a tall card scrolls inside itself and the terminal keeps its height
- **W822** (amended) While a workspace is selected and its code is not enlarged, Trabajo shall show under the composer the line «⌘1…9 trabajos · ⌘⇧E código · ⌘J panel · ⌘L lista · ⌘K buscar · ⌘⇧F foco», each key in a `<kbd>` inside a `nowrap` span with its label, its whole text as `title`, wrapping between those spans and never ending in an ellipsis; every key it shows shall be an accelerator of the «Trabajo» menu (⌘1…9 meaning ⌘1 to ⌘9); with no workspace selected, or while the code is enlarged (F39), it shall not show, nor in a short window with a card (W1435). Ceiling: one test holds a case per clause; the single line at 1440×900 is seen in the drive.
  Proof: src/renderer/components/workspace.test.tsx the line under the terminal lists only real shortcuts
- **W1435** While the window is under 800 px high and the strip holds a card (`.term-ask .ask`), the terminal's floor shall be `min-height: 96px` and the line of shortcuts (`.kbd-line`) shall be hidden; at 800 px or more, or with no card, neither shall change. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures at 960×700 that every answer of a question with three options and of a permission is inside the strip.
  Proof: src/renderer/quickreplies.test.ts in a short window the terminal gives way to the card

## Approach

One `@media (max-height: 799px)` block with two `:has(.term-ask .ask)` rules. No state, no measuring in code.

| Considered | Why it lost |
|---|---|
| A higher `max-height` for the card | The card is under its ceiling already (98 of 224 px); the terminal's floor is what squeezes it |
| Hide the terminal while a card shows | Its last lines are often what the question is about |

Risk: the terminal changes height when a card comes and goes, so tmux redraws once. It already does when the card appears at any height.

Rollback: one revert.

## Checklist

- [x] The card's answers are in view in a short window · Closes: W337, W822, W1435
  Evidence: quickreplies test red, then green; measured in the app: at 960×700 the strip went from 98 of 208 px to 208 of 208, the terminal keeps 111 px; the permission's 118 px fit too, with both answers; at 1440×900 nothing moved
  Mutation: not run — the change is CSS only
