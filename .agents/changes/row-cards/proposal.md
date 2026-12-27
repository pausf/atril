# Row cards: a work in the sidebar is one card

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> No me convence lo señalado dame 5 propuestas y madame imagen

(on a photo of a sidebar row: a box inside a box, a blue bar, and the question cut). Shown five, the answer was:

> La 2

## Reading

Proposal 2, «One card»: a white card per work, a thin edge that is darker on the open one, the name and the time above, the whole question when it asks, and below a dot with its state in words.

While it was being built, about the question cards:

> En la pregunta de Claude siempre te sale la recomendada por qué no lo pones tú?

Atril had a tag for it, small and grey, and it knew «(Recommended)» and «(Recomendado)» but not «(Recomendada)»: 9 of the 104 marked questions of this Mac.

## Decision log

### Session 2026-12-26
- Q: which of the five? → A: La 2
- Q: how much of a long question? → A: three lines, and whole in its title: a list of works has to stay a list (assumed)
- Q: the close button, that the picture does not show? → A: over the time when the pointer or the keyboard is on the card, and always on a stopped one (assumed)
- Q: a work that is building? → A: its state and then its step, «Trabajando · Construir · 1 de 3 partes» (assumed)
- Q: the time of a work that did not ask? → A: since it ended; while it works or is stopped, none: Atril does not know since when it works (assumed)

- Q: is the recommended one chosen by itself? → A: only in Automático, as today (W205); otherwise it is marked and the person presses it (assumed)

## Outcomes

At a glance each work is one box that says who it is, how it is in words, and what it wants from the person without opening it. Nothing moves when the pointer goes over it.

## Scope boundaries

- In: the rows of works that are not merged.
- Out: answering from the row; the rows of «Finished»; the headings of the projects.

## Constraints

- Colours only from the tokens of the themes.
- The name of the row for a screen reader keeps the state.

## Prior decisions

- The open work is told by its edge, with no bar of colour and no box inside another (Pau, 26 dic 2026).
- A class of one plain word that a row uses as a state (`live`) is nobody's own style: the chat's live card, called the same, put its box around every row.

## Task breakdown

- The row as a card.
- The chat's live card under a name of its own.

## Verification criteria

- **W1422** (amended) A row that needs the person shall carry no edge or background of its own: its mark and its words say it.
  Proof: src/renderer/projects.test.ts a work is one card
- **W1454** (amended) The row of a work that is not merged shall hold one mark for its state, the first that applies of: a grey dot while it is stopped or paused, an amber dot while `needs-you`, a green ring while its flow is `landed` and it has no accepted commit, a spinner while `working`, a green dot while `done`, and none otherwise; with the state's words («To review» for the ring) as its `title` and as text for a screen reader. Ceiling: one test holds a case per mark and one per pair that can hold at once; any accepted commit clears the ring, so later commits do not bring it back.
  Proof: src/renderer/projects.test.ts a row has one mark with its words
- **W1455** (amended) Beside its mark, the row of a work that is not merged shall say one fact, the first that applies of: the state's words while it is stopped or paused; W800's; W933's line; W914's text; «To review» while its mark is the green ring; the step's name with «{closed} of {total} parts» when it has a checklist, after the state's words while it is `working`; the state's words. While it is `working` with a checklist it shall also show a bar whose width is closed over total. It shall show no repo, model, automatic mode, subagents, clashes or last action. Ceiling: one test holds a case per fact and one per neighbouring pair.
  Proof: src/renderer/projects.test.ts a row says one fact, the most useful first
  Proof: src/renderer/rows.test.ts a row says its step and how far it is
- **W800** (amended) While a workspace in the sidebar is needs-you and not merged and its wait is known, its row shall show inside the row's button the next question's text for a `question`, and as its fact «Asks you»; for a question whose text is not known «Asks you something», for a `permission` «Asks for permission», for any other kind «Finished its turn», and «Sent» once every question of the call is answered, each as its fact; the text whole in its `title`; the row shall show no option, «Otra…», text field or answer button. Ceiling: one test holds a case per clause.
  Proof: src/renderer/components/agentcard.test.tsx a needs-you row is one line that opens the work
- **W802** (amended) `styles.css` shall show a row's question over up to three lines, and what a row that needs the person says as its fact in one line, in `--you-text`. Ceiling: jsdom has no layout; the rules are read from the file and the lines are seen in the real window.
  Proof: src/renderer/components/agentcard.test.tsx what needs you is amber and one line
  Proof: src/renderer/projects.test.ts a work is one card
- **W1461** (amended) `styles.css` shall make the row of a work that is not merged one box with a 1 px `--line` edge over `--card`, whose only change when it is the selected one is a `--sub` edge; give its name and its fact one line each, cut with an ellipsis; and put `.ws-close` over the place of its time, `visibility: hidden` unless its row is hovered, holds the keyboard's focus or carries `over`, when the time is hidden instead. No rule of another part shall style `.live`. Ceiling: jsdom loads no stylesheet; the test reads the rules and the drive measures the rows.
  Proof: src/renderer/projects.test.ts a work is one card
- **W1673** While a work that is not merged is `done` and its last activity is known, its row shall say how long ago that was, as W1425 does for one that waits.
  Proof: src/renderer/rows.test.ts a row that ended says since when
- **W1681** Atril shall take as the recommended option one whose label ends in «Recommended», «Recomendado» or «Recomendada» between round or square brackets, in any case, and shall show it without them.
  Proof: src/preload/recommended.test.ts the recommended option is known however it is marked
- **W1682** The recommended option of a question shall have a darker edge and the word «Recommended», which a screen reader says after its name; where several can be chosen, the word alone.
  Proof: src/renderer/components/agentcard.test.tsx a question card answers with its options
  Proof: src/renderer/components/questionbox.test.tsx options with something to see are compared

## Approach

### Summary

The markup stays: a card with the row's button and the close button. The grid of the row changes (name and time, question, mark and words, bar), and the card gets the edge. The chat's live card is renamed `.on-air`.

### Technical context

React 19 and one `styles.css`; `WorkspaceList.tsx`, `AgentCard.tsx` (its compact form), `Mark.tsx`, `chat/Live.tsx`. Tests with jsdom, and the stylesheet read as text.

### The approach

A question renders `.ws-ask` and `.ws-says`; anything else that waits renders only `.ws-ask.only`, that sits where the fact does. `Waited`, the clock of a waiting row, is also used for one that ended.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| the other four proposals | the person chose this one |
| a close button that keeps its own place | it takes 24 px of every name for something used once per work |

### Risks

| Risk | What catches it |
|---|---|
| taller rows push works out of sight | a question takes three lines at most; five works fit at 700 px, seen in the drive |
| something else was styled by `.live` | the guard on the stylesheet, and the tests of the live card |

### Validation and rollback

Red first in the three test files; five works in the real app, light and dark, 1240 and 900 wide; that nothing moves on hover is measured. Rollback: one revert.

### Complexity deliberately kept

None.

## Review findings

A cold reviewer ran the proofs, all green, and found four things. All fixed.

- blocks · sometimes · sticks: a row at rest hid its mark with `display: none`, and with it the state for a screen reader → it is only out of sight.
- should-fix · always · sticks: the rows of «Finished» changed too → their measures are theirs again.
- should-fix · sometimes · sticks: on a stuck row the spinner had a line of its own → the stuck line carries a dot, and the spinner is out of sight.
- nit · sometimes · self-heals: a long name was cut a little more under the pointer → its place for the close button is always kept.

## Checklist

- [x] a work in the sidebar is one card with its state in words · Closes: W1422, W1454, W1455, W800, W802, W1461, W1673
  Evidence: driven in the app with eight works, light and dark, 1240 and 900 wide; the proofs red, then green · Mutation: status.ts 100.0% (7/7), recommended.ts 100.0% (18/18), Live.tsx 100.0% (3/3), AgentCard.tsx 100.0% (52/52), WorkspaceList.tsx 100.0% (43/43), stop.ts 100.0% (3/3); survivors justified in the allowlist
- [x] the recommended answer is always known and seen · Closes: W1681, W1682
  Evidence: driven in the app with eight works, light and dark, 1240 and 900 wide; the proofs red, then green · Mutation: status.ts 100.0% (7/7), recommended.ts 100.0% (18/18), Live.tsx 100.0% (3/3), AgentCard.tsx 100.0% (52/52), WorkspaceList.tsx 100.0% (43/43), stop.ts 100.0% (3/3); survivors justified in the allowlist
