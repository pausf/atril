# responsive-work-layout · flow-status

Targets: flow-status

## Outcomes

Below 1240 px the six steps above the work show only the current one («Build 2/4» while building) instead of piling six labels into a narrow column; at 1240 px and up they are as they were.

## Scope boundaries

**In:** F29's sentence about the six segments, so that it no longer contradicts W523; and the `id` (`flow-panel`) that `FlowPanel.tsx`'s aside gains, so the panel button's `aria-controls` (W522) has a target.
**Out (named):** any change to `Steps.tsx`, to what a step says or to the Libretto panel's contents; F13's Spec and Plan buttons are unchanged at 1240 px and up and while they are the current step, and below 1240 px a hidden step's button is out of reach (W523; assumed, the issue asks for the current step only).

**Never scoped out:** a folded step is still read by a screen reader (W523).

## Constraints

- The collapse is CSS over the markup F29 already renders; the criterion that proves it is W523, in `workspaces`, because the rules live in `styles.css`.

## Prior decisions

- (2026-12-08, responsive-work-layout) F29 is amended rather than left to contradict W523: «six segments» holds from 1240 px up (assumed). If wrong: drop W523 and keep six segments at every width.

## Task breakdown

- Amend F29's wording; no code of its own.

## Verification criteria

- **F29** (amended) While the selected workspace has a Libretto change, the centre of Trabajo shall show, above the workspace's repo and title, six segments named Entrada, Spec, Plan, Construir, Revisar and Aterrizar — done ones full, the current one filled closed/total of its checklist with «{closed}/{total}» after its name, pending ones empty — where Spec and Plan are buttons as F13 makes them, and below 1240 px only the current one on screen (W523); and while F25's total applies, its warning line at the top of the panel. The Libretto panel shall not show the stages.
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments above the work
