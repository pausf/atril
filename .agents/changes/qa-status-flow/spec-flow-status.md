# qa-status-flow — flow-status

## Outcomes

- A queued idea (`Queued:` above the first heading of its `proposal.md`) is never a work's «Cambio»: the stage, the documents, the report and every other reader of the current change skip it.
- «Copiar informe» lists the closed boxes as done and the open boxes as still open; the Outcomes and criteria read as what the change set out to do.

## Verification criteria

- **F12** (amended) Where several change folders exist, Atril shall show the most recently modified one
  and list the others; a queued folder (W1160) is not a change folder for F1–F12, so a workspace whose only folders are queued reads as F6 or F10 say.
  Proof: src/main/flow/stage.test.ts several changes shows the latest and lists the rest
  Proof: src/main/flow/stage.test.ts a queued idea is not the work's change
- **W1160** `changeFolders(dir)` shall leave out every folder whose `proposal.md`, above its first line starting `## `, holds a line `Queued: YYYY-MM-DD` (spaces or tabs around the date allowed), the rule `librettoState` uses for the queue; with `{ queued: true }` it shall list them too, and only `librettoState` asks for that. A folder with no `proposal.md`, or with `Queued:` below its first heading, is listed. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/stage.test.ts change folders leave queued ideas out unless asked
- **W1040** (amended) `reportText` shall return Markdown with, in this order:
  (a) `## Work report: {change}` («Informe del trabajo: {change}»);
  (b) `### What it set out to do` («Qué se proponía») followed by the body of the proposal's `## Outcomes` section as written, then the line `**Criteria**` («Criterios») and one top-level bullet per criterion of `proposal.md` and then of each `spec-*.md` in name order. A criterion starts at a line that begins `- **<capital letters><digits>**` inside that document's `## Verification criteria` section; it ends before the next such line, a blank line, a line starting `#`, or the section's end; each following line that, trimmed, starts `Proof:` becomes a nested bullet `  - Proof: …` under it, and every other line is joined to its text with one space, trimmed;
  (c) `### What was done` («Qué se hizo») followed by one bullet `- <text>` per closed box in checklist order, with `` — `<commit>` `` after it only when it has a closing commit; with boxes and none closed, «No box is closed yet.» («Aún no hay ninguna casilla cerrada.»);
  (d) `### Still open` («Qué falta») followed by one bullet `- [ ] <text>` per box that is not closed, in checklist order; with every box closed, «Nothing: every box is closed.» («Nada: todas las casillas están cerradas.»);
  with no boxes at all, (c) and (d) each read «The change has no checklist yet.» («El cambio aún no tiene casillas.»);
  (e) `### Evidence` («Evidencia»), written exactly as
  ```
  - Boxes closed: 1 of 2
  - Commits (2)
    - `abc1234` feat: one
    - `def5678` fix: two
  ```
  where `{closed} of {total}` («{closed} de {total}», «Casillas cerradas») counts the closed boxes and all the boxes, and with no commits the second bullet reads `- No commits yet.` («Aún no hay commits.»);
  (f) `### What was not built` («Qué no se hizo») followed by the text of the proposal's `## Scope boundaries` section from just after its first `**Out:**` (anywhere in a line) to the section's end, trimmed.
  Sections are cut at `## ` lines outside ``` fences; lines inside a fence are never read as a criterion. A part the documents lack (no `proposal.md`, no Outcomes, no criterion, no `**Out:**`) reads «The change document does not say.» («El documento del cambio no lo dice.») in its place. The fixed texts follow main's language (`t()`). Ceiling: one test holds a case per clause, in English and in Spanish.
  Proof: src/main/flow/report.test.ts the report holds what was done, its evidence and what was left out
  Proof: src/main/flow/report.test.ts a change document without sections says so
  Proof: src/main/flow/report.test.ts the report tells closed boxes from open ones
