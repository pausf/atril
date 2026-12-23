# tidy-all-and-repos

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> mejora el diseño y todo para que sea usable etc. continua

## Reading

In «Todos» every card stretches to the tallest of its line, so a permission with two buttons is half empty next to a question with four answers; and at 960 px a branch name breaks into two lines beside its state. In Ajustes → Repos, «Quitar el repo» comes first among the row's buttons and weighs the same as the harmless ones.

## Decision log

### Session 2026-12-23
- Q: how tall is a card? → A: as tall as what it holds; cards of one line share their top edge (assumed). Rejected: packing cards in columns, which breaks W224's order when read by lines
- Q: a branch that does not fit? → A: one line cut with «…», the whole name as its tooltip (assumed)
- Q: «Quitar el repo»? → A: last in the row and drawn as a quiet link; its words and what it does stay (assumed)

## Outcomes

- In «Todos» no card has an empty block under its content, and each branch name takes one line.
- In Ajustes → Repos the button that removes a repo is the last and the least prominent of its row.

## Scope boundaries

**In:** `src/renderer/components/AgentsOverview.tsx` (the name's `title`), `src/renderer/settings/Repos.tsx` (the order and class of one button), `src/renderer/styles.css`.
**Out (named):** the order of the cards (W224); asking before removing a repo; the repo's path, which is cut on the left so its folder shows; «＋ Añadir repo…» and «＋ Crear repo…».

## Constraints

- Colours only from the tokens; the quiet link keeps the contrast of `--sub`, already used for text.

## Prior decisions

- (2026-12-23, tidy-all-and-repos) A «Todos» card is as tall as its content; packing them in columns was rejected because it breaks the sidebar's order (W224).

## Task breakdown

- The cards of «Todos» fit their content, and removing a repo is the quiet last choice.

## Verification criteria

- **W1436** Each «Todos» card shall be as tall as its content (`.ov-grid` with `align-items: start`), and its branch shall take one line, cut with an ellipsis when it does not fit, with the whole name as its `title`. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, and the drive measures the cards at 1440×900 and 960×700.
  Proof: src/renderer/overview.test.ts a card fits its content and its branch takes one line

## Approach

Two CSS declarations on the grid and the name, one attribute, and one button moved with the existing `linklike` class.

| Considered | Why it lost |
|---|---|
| CSS columns or masonry | Cards read top to bottom, so the order no longer matches the sidebar's (W224) |
| Hide «Quitar el repo» in a menu | One more press and a new piece for a single action |

Risk: a link is a smaller target than a pill; it keeps 4 px of vertical padding.

Rollback: one revert.

## Checklist

- [x] The cards of «Todos» fit their content, and removing a repo is the quiet last choice · Closes: W1436, S35
  Evidence: overview and repos tests red, then green; `pnpm check` green; seen in the app at 960×700: the permission card ends under «Denegar», «feat/holiday-calen…» takes one line, «Quitar el repo» is last and all four controls fit one line
  Mutation: not run — one attribute, one button moved, CSS
