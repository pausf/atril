# sync-libretto-payload — flow-status

Targets: flow-status

## Outcomes

An accepted finding (review-work 1.4's `nit · rare · self-heals`, accepted with a reason) shows in the Libretto tab as «aceptado», beside «arreglado», «parado» and «no era nuestro».

## Scope boundaries

In: `src/renderer/flow/findings.ts`, `ReviewFindings.tsx`, the `ff-accepted` style and the Spanish entry. Out: showing the finding's class words (`blocks · always · sticks`).

## Constraints

Colours only as tokens; texts through `t()`.

## Prior decisions

Label «aceptado» («accepted»), class `ff-accepted` (assumed, 21 Dec); W1101 amended rather than a new criterion beside it (after the cold read).

## Task breakdown

- parse `accepted:` and show it

## Verification criteria

- **W1100** (amended) Atril shall read the review findings of the current change's `proposal.md` from the section opened by a line `## Review findings` (trailing spaces allowed) and ended by the next line starting `## ` or the end of the text, where no line inside a code fence opened by ``` or ~~~ counts, heading lines included (only the marker that opened a fence closes it): each line of the section that after optional leading spaces starts with `- ` followed by the tag `fixed:`, `stopped:`, `not ours:` or `accepted:` (case-insensitive, one or more spaces between `not` and `ours`) shall be a finding with that state and as text the rest of the line with runs of spaces collapsed, trimmed; a finding with empty text and any other line shall be ignored; findings keep their order and repeats; when the section holds no finding but a line that, trimmed, reads `Nothing found.` (case-insensitive), the result shall be «nothing found»; with no section, or a section with neither, the result shall be none. One test holds a case per clause (no section, a fenced heading, each tag, case, `not  ours`, a fenced finding, a line after the next `## `, an untagged line, empty text, order and a repeat, `Nothing found.`, a section with neither).
  Proof: src/renderer/flow/findings.test.ts the review findings section is parsed
- **W1101** (amended) While the selected work's current change has at least one review finding (W1100), the Libretto tab shall show, under the «Cambio:» line and after the assumed decisions section (W851) when it shows, a section with class `ffindings` whose title, not a button, reads «{n} hallazgos del revisor» («1 hallazgo del revisor»), followed by one row per finding in order holding a state label «arreglado», «parado», «no era nuestro» or «aceptado» (English «fixed», «stopped», «wasn't ours», «accepted»; class `ff-fixed`, `ff-stopped`, `ff-notours` or `ff-accepted`) and the finding's whole text, wrapping onto as many lines as it needs and never cut with an ellipsis, with the whole text in its `title`; the section shall hold no button and no `[aria-expanded]`; when W1100's result is none it shall be absent; when the flow watcher announces a rewrite of the document, the rows shall follow the new text. One test holds a case per clause (title plural and singular, placement after `.fassumed` and after the «Cambio:» line, the four labels and classes, `title`, wrapping, no button, absence, a rewrite).
  Proof: src/renderer/flow/findings.test.ts the panel lists the review findings with their state
