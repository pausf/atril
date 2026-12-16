# qa-blockers · flow-status

Targets: flow-status

## Outcomes

The Libretto panel shows each of its sections once, whatever the refreshes, and they leave with their work. Assumed decisions and review findings show their whole text, the assumed answer on its own line.

## Scope boundaries

**In:** `src/renderer/flow/FlowPanel.tsx` (section keys), `src/renderer/flow/AssumedDecisions.tsx` (whole question and answer, no unwrapping button), `src/renderer/flow/ReviewFindings.tsx` (wrapping text), their CSS in `src/renderer/styles.css`; tests `src/renderer/flow/assumed.test.ts`, `src/renderer/flow/findings.test.ts`, `src/renderer/flow/subagents.test.ts` (F30), `src/renderer/flow/panel.test.ts` (F29).
**Out:** what is parsed (W850, W1100); «Vale» and «Corregir»'s behaviour (W852, W853).

## Prior decisions

- (2026-12-16, qa-blockers) Sibling sections of the panel carry distinct key prefixes: `warn:`, `assumed:`, `findings:`, `tests:` (assumed).
- (2026-12-16, qa-blockers) An assumed decision shows its question and its answer whole, wrapping, never cut (assumed).

## Verification criteria

- **W1140** While a work is selected, the Libretto panel shall show at most one each of the big-branch warning (F25), the assumed decisions section (`.fassumed`), the review findings section (`.ffindings`) and the new tests section (`.ftests`), however many times the panel refreshes (F38's 3-s tick, flow watcher events), and «Vale» on a decision shall remove that decision's only row; when another work is selected, none of the previous work's sections shall remain. Ceiling: one test holds a case per clause, with ten ticks.
  Proof: src/renderer/flow/assumed.test.ts each panel section shows once across refreshes and leaves with its work
- **W851** (amended) While the selected work's current change has at least one assumed decision (W850) not marked reviewed for that change, the Libretto tab shall show under the «Cambio:» line a section with class `fassumed` whose title, not a button, reads «{n} decisiones asumidas» («1 decisión asumida») with n the unreviewed count, followed by one row per unreviewed decision holding its whole question (`.fa-q`), then its whole answer on its own line (`.fa-a`, «→ {answer}»), both wrapping and never cut with an ellipsis, then «Vale» and «Corregir»; with none unreviewed and no «Enviado al agente» note (W853) showing, the section shall be absent; the section shall hold no `[aria-expanded]`. One test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts the panel counts and lists the unreviewed assumed decisions
- **W1101** (amended) While the selected work's current change has at least one review finding (W1100), the Libretto tab shall show, under the «Cambio:» line and after the assumed decisions section (W851) when it shows, a section with class `ffindings` whose title, not a button, reads «{n} hallazgos del revisor» («1 hallazgo del revisor»), followed by one row per finding in order holding a state label «arreglado», «parado» or «no era nuestro» (class `ff-fixed`, `ff-stopped` or `ff-notours`) and the finding's whole text, wrapping onto as many lines as it needs and never cut with an ellipsis, with the whole text in its `title`; the section shall hold no button and no `[aria-expanded]`; when W1100's result is none it shall be absent; when the flow watcher announces a rewrite of the document, the rows shall follow the new text. One test holds a case per clause (title plural and singular, placement after `.fassumed` and after the «Cambio:» line, the three labels and classes, `title`, wrapping, no button, absence, a rewrite).
  Proof: src/renderer/flow/findings.test.ts the panel lists the review findings with their state
- **F30** (amended) The Libretto panel shall have no foldable sections.
  Proof: src/renderer/flow/subagents.test.ts the panel has no foldable sections
- **F29** (amended) While the selected workspace has a Libretto change, the centre of Trabajo shall show, above the workspace's repo and title, six segments named Entrada, Spec, Plan, Construir, Revisar and Aterrizar — done ones full, the current one filled closed/total of its checklist with «{closed}/{total}» after its name, pending ones empty — where Spec and Plan are buttons as F13 makes them, and below 1240 px laid out as W523 says; and while F25's total applies, its warning line at the top of the panel. The Libretto panel shall not show the stages.
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments above the work
