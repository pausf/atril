# new-look · flow-status

Targets: flow-status

## Verification criteria

- **F29** (amended) While the selected workspace has a Libretto change, the Libretto panel shall show on top of either tab six segments for Entrada, Spec, Plan, Construir, Revisar and Aterrizar — done ones full, the current one filled closed/total of its checklist, pending ones empty — laid out as W523 says, with «{closed}/{total}» after the current name while building; Spec and Plan are buttons as F13 makes them; and while F25's total applies, its warning line at the top of the panel. The centre shall not show the steps.
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments on top of the panel
- **F13** (amended) When the person clicks the Spec or Plan step (F29), Atril shall open a modal over the app, outside the panel so that hiding the panel does not hide an edit under way, with
  the current change's `proposal.md` (and, for Spec, one more file tab per `spec-*.md`), with the cursor at that
  part's heading — Spec: the first level-2 heading; Plan: `## Approach`, found outside code fences as in F1–F7 — and
  each shall be a button only from its stage on: Spec from Spec, Plan from Plan; Escape or Cerrar shall close it,
  asking first when there are unsaved changes.
  Proof: src/renderer/flow/documents.test.ts stage opens what the agent wrote
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments on top of the panel
