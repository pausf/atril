# new-look · flow-status

Targets: flow-status

## Verification criteria

- **F29** (amended) While the selected workspace has a Libretto change, the Libretto panel shall show on top of either tab six segments for Entrada, Spec, Plan, Construir, Revisar and Aterrizar — done ones full, the current one filled closed/total of its checklist, pending ones empty — laid out as W523 says, with «{closed}/{total}» after the current name while building; Spec and Plan are buttons as F13 makes them; and while F25's total applies, its warning line at the top of the panel. The centre shall not show the steps.
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments on top of the panel
