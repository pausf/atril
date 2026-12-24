# The subagents in the conversation: the panel's part

Targets: flow-status

## Outcomes

- A subagent opens in the right panel, not in a window over the conversation.

## Scope boundaries

In: what pressing a branch does. Out: the branches themselves (F27) and their peek (F41).

## Constraints

- F27's names, order and clock do not change.

## Prior decisions

- One reader of a subagent: the «Subagentes» tab (W1526). The terminal-like modal is retired.

## Task breakdown

1. The branches open the tab; the modal goes.

## Verification criteria

- **F28** (amended) When a subagent branch (F27) is pressed, the panel shall open the «Subagentes» tab on it (W1526, W1527), and no modal shall open.
  Proof: src/renderer/flow/subagents.test.ts a branch opens the subagents' tab
- **F34** (amended) The Libretto panel shall show no text with «$», «≈» or «tokens» for the selected workspace outside the «Subagentes» tab, which says how many each subagent used (W1526) and never money.
  Proof: src/renderer/flow/cost.test.ts the panel shows no cost
  Proof: src/renderer/chat/team.test.ts the tab tells one subagent whole
