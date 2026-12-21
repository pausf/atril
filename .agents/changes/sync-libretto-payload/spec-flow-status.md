# sync-libretto-payload — flow-status

Targets: flow-status

## Outcomes

An accepted finding (review-work 1.4's `nit · rare · self-heals`, accepted with a reason) shows in the Libretto tab as «aceptado», beside «arreglado», «parado» and «no era nuestro».

## Scope boundaries

In: `src/renderer/flow/findings.ts`, `ReviewFindings.tsx`, the `ff-accepted` style and the Spanish entry. Out: showing the finding's class words (`blocks · always · sticks`).

## Constraints

Colours only as tokens; texts through `t()`.

## Prior decisions

Label «aceptado», class `ff-accepted` (assumed, 21 Dec).

## Task breakdown

- parse `accepted:` and show it

## Verification criteria

- **W1100** (amended) Atril shall read the review findings of the current change's `proposal.md` from the section opened by a line `## Review findings` (trailing spaces allowed) and ended by the next line starting `## ` or the end of the text, where no line inside a code fence opened by ``` or ~~~ counts, heading lines included (only the marker that opened a fence closes it): each line of the section that after optional leading spaces starts with `- ` followed by the tag `fixed:`, `stopped:`, `not ours:` or `accepted:` (case-insensitive, one or more spaces between `not` and `ours`) shall be a finding with that state and as text the rest of the line with runs of spaces collapsed, trimmed; a finding with empty text and any other line shall be ignored; findings keep their order and repeats; when the section holds no finding but a line that, trimmed, reads `Nothing found.` (case-insensitive), the result shall be «nothing found»; with no section, or a section with neither, the result shall be none. One test holds a case per clause (no section, a fenced heading, each tag, case, `not  ours`, a fenced finding, a line after the next `## `, an untagged line, empty text, order and a repeat, `Nothing found.`, a section with neither).
  Proof: src/renderer/flow/findings.test.ts the review findings section is parsed
- **W1416** While a review finding of W1100 has the state accepted, its W1101 row shall hold the label «aceptado» with class `ff-accepted`.
  Proof: src/renderer/flow/findings.test.ts an accepted finding reads as accepted
