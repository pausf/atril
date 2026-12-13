# work-report

Tracker: none (idea «Informe del trabajo» ★ in `bocetos/ideas.html`, local-only)
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## Ask

From the queue: export the present-work report as Markdown for the MR. It holds what was done (the change's Outcomes and criteria, each with its `Proof:`), the evidence (boxes closed, commits) and what was not built and why. It is built from what Atril already reads (the change document `.agents/changes/<change>/proposal.md`, its checklist, its `spec-*.md`, the commits) and never calls Claude. The person presses «Copiar informe» on the work's panel, or the work's palette action, gets the Markdown on the clipboard and sees «Copiado». Reuse the clipboard and «Copiado» of PR #49 (copy-diagnostics, open, not on `main`): its shape is copied here, so this change stands alone. Criterion ids from W1040.

## Reading

A **read-only export over existing readers**. The panel's «Cambio: <name>» line already names the newest change (`changeFolders`, `stageOf`); `readDocs` reads its `proposal.md` and `spec-*.md`; `panelBoxes` (`boxRanges` over `workBase`, W303) gives each box's state and closing commit. Nothing lists the work's commits for the window today. PR #49 builds its text in main and writes it with Electron's `clipboard` there, answering the window only `{ copied: true }` or `{ error, detail }`; its card shows «Copiado» as a `role=status` beside the button and a refusal as a `Problem` with «Volver a intentar». The palette's actions are global (W55, W740); none acts on the selected work yet.

## Decision log

### Session 2026-12-13
- Q: lane? → A: contract lane: a new IPC, a report format, a panel control and a palette action (assumed).
- Q: where is the text built and copied? → A: in main, as PR #49 does: the window calls `flow.report(workspaceId)` and gets `{ copied: true }` or `{ error, detail? }`, never the text (assumed).
- Q: which change? → A: the newest change folder, the one the panel's «Cambio:» line names (assumed).
- Q: «what was not built and why»? → A: the text after `**Out:**` in the proposal's `## Scope boundaries`, as written; the report adds no reasons of its own (assumed). If wrong: a second section read from elsewhere.
- Q: which commits? → A: the non-merge commits from the work's base (W303's `workBase`) to `HEAD`, oldest first, as `` `<7-char sha>` <subject> `` (assumed). Merges of the base branch would be noise.
- Q: which language? → A: the headings and fixed lines follow the window's language (main's `t()`); the document's own text is copied as written (assumed).
- Q: where does the button sit? → A: on the Libretto tab's «Cambio:» line, at its right; the report is about that change (assumed).
- Q: (spec-reviewer) F32 forbids buttons on the «Cambio» line? → A: it forbids document buttons; F32 is amended to name «Copiar informe» as the line's only button and `panel.test.ts` asserts exactly that (assumed).
- Q: (spec-reviewer) `{total}`? → A: the number of boxes, not `FlowBoxes.total` (changed lines) (assumed).
- Q: (spec-reviewer) where is «Out:»? → A: anywhere in a line of Scope boundaries, as this repo writes `**In:** … **Out:** …`; the text runs to the section's end (assumed).
- Q: (spec-reviewer) commits merged in from the base? → A: `--first-parent --no-merges`: the work's own commits only (assumed).
- Q: (spec-reviewer) a late answer after switching work? → A: dropped; the new work's button is enabled (assumed).
- Q: (spec-reviewer) PR #49 is not on `main`? → A: its answer shape is restated here; whichever lands second resolves the `clipboard` import (assumed).
- Q: (spec-reviewer) the real-app box closes no criterion? → A: right: it is CLAUDE.md's drive, reading the clipboard with `pbpaste` after a click over CDP (assumed).
- Q: the palette action and «Copiado»? → A: the palette closes on run, so the action shows the work on Trabajo («Uno»), switches the panel to its Libretto tab, opens the drawer on a narrow window and copies through the same state the button uses; «Copiado» shows beside the button (assumed).

## Outcomes

- On a work's Libretto panel, «Copiar informe» beside the change's name puts a Markdown report on the clipboard and says «Copiado».
- The report says what was done (the change's outcomes and every criterion with its proofs), its evidence (boxes closed with their commits, the branch's commits) and what was left out, as the change document wrote it.
- The palette offers «Copiar informe» for the selected work and copies the same report.
- No Claude call, nothing sent to the agent, nothing written in the work.

## Scope boundaries

**In:** `src/main/flow/report.ts` (new) and `src/main/flow/report.test.ts` (new); `src/renderer/flow/FlowPanel.tsx`, `src/renderer/flow/report.test.ts` (new); `src/main/index.ts` (the handler, Electron's `clipboard`); `src/renderer/flow/panel.test.ts` (F32's assertion); `src/preload/api.ts`, `src/preload/index.ts` (`flow.report`); `src/renderer/mockApi.ts`; `src/renderer/App.tsx` and `src/renderer/palette/items.ts` (the palette action); `src/preload/i18n-es.ts`; `src/renderer/styles.css`; `CLAUDE.md` «Last landed». `spec-workspaces.md`: the palette action and W55's amendment.

**Out:** publishing the report on the MR (the person pastes it; a forge write is a change of its own); asking Claude to summarise; reports of older changes than the newest; the reviewer's verdict (it lives in the conversation, not in a file Atril reads); a per-box diff in the report (the MR shows the diff).

## Constraints

- No automatic Claude call; nothing typed to the agent; nothing written under the work.
- The window never receives the report's text (as PR #49).
- Texts through `t()`/`useT()`, Spanish in `src/preload/i18n-es.ts`; colours as tokens only.
- Tests use a temp git repo and a fake clipboard writer; no tmux session.

## Prior decisions

- 2026-12-13: the report is built and copied in main from `readDocs`, `boxRanges` over `workBase` and `git log --first-parent --no-merges`; the window gets only whether it worked (assumed).
- 2026-12-13: «what was not built» is the proposal's `**Out:**` text as written (assumed).

## Task breakdown

- Tests first, red: the Markdown from a fixture change; the copy's answers; the panel button; the palette action.
- Main: `reportText` and `createReport` in `report.ts`; the IPC; `flow.report` in preload.
- Window: the button and its state in `FlowPanel`; the palette action in `items.ts` and `App.tsx`; Spanish; CSS.
- Real-app check over CDP: press the button, read the clipboard.

## Verification criteria

- **W1040** `reportText` shall return Markdown with, in this order:
  (a) `## Work report: {change}` («Informe del trabajo: {change}»);
  (b) `### What was done` («Qué se hizo») followed by the body of the proposal's `## Outcomes` section as written, then the line `**Criteria**` («Criterios») and one top-level bullet per criterion of `proposal.md` and then of each `spec-*.md` in name order. A criterion starts at a line that begins `- **<capital letters><digits>**` inside that document's `## Verification criteria` section; it ends before the next such line, a blank line, a line starting `#`, or the section's end; each following line that, trimmed, starts `Proof:` becomes a nested bullet `  - Proof: …` under it, and every other line is joined to its text with one space, trimmed.
  (c) `### Evidence` («Evidencia»), written exactly as
  ```
  - Boxes closed: 1 of 2
    - [x] first box — `abc1234`
    - [ ] second box
  - Commits (2)
    - `abc1234` feat: one
    - `def5678` fix: two
  ```
  where `{closed} of {total}` («{closed} de {total}», «Casillas cerradas») counts the closed boxes and all the boxes, a closed box gets ``  — `<commit>` `` only when it has a closing commit, and with no commits the second bullet reads `- No commits yet.` («Aún no hay commits.»); with no boxes the first bullet reads `- Boxes closed: 0 of 0` with no nested bullets;
  (d) `### What was not built` («Qué no se hizo») followed by the text of the proposal's `## Scope boundaries` section from just after its first `**Out:**` (anywhere in a line) to the section's end, trimmed.
  Sections are cut at `## ` lines outside ``` fences; lines inside a fence are never read as a criterion. A part the documents lack (no `proposal.md`, no Outcomes, no criterion, no `**Out:**`) reads «The change document does not say.» («El documento del cambio no lo dice.») in its place. The fixed texts follow main's language (`t()`). Ceiling: one test holds a case per clause, in English and in Spanish.
  Proof: src/main/flow/report.test.ts the report holds what was done, its evidence and what was left out
  Proof: src/main/flow/report.test.ts a change document without sections says so
- **W1041** When the window calls `flow.report(workspaceId)`, main shall find that work as the flow panel does (`flowWorkspace`: a review session is not one), take its newest change folder (the panel's «Cambio:»), build W1040 from that folder's `proposal.md` and `spec-*.md`, its boxes as the panel reads them over W303's base, and the work's own commits — `git log --first-parent --no-merges --reverse` from that base to `HEAD`, so commits brought in by merging the base branch are left out — each as its sha cut to 7 characters and its subject; write it to the clipboard and answer `{ copied: true }`; the window never receives the text. It shall answer `{ error: «I could not copy the report.» («No he podido copiar el informe.»), detail }` and not write the clipboard when the work is not found (detail «no work <id>»), it has no change folder (detail «no change in .agents/changes»), `git log` exits non-zero (detail its stderr, trimmed), or reading or writing throws (detail the message). It runs only `git` (no `claude`), sends nothing to the agent and leaves the work's tree as it was (`git status --porcelain` unchanged). The handler lives in `src/main/index.ts` (workspaces' `Governs:`) as wiring only, as W854's field did for the panel (assumed). Ceiling: one test holds a case per clause.
  Proof: src/main/flow/report.test.ts copying writes the clipboard and answers only whether it worked
  Proof: src/main/flow/report.test.ts a copy that cannot be made says why and leaves the clipboard alone
- **W1042** While the Libretto tab shows the «Cambio: <name>» line of a work, that line shall carry a «Copiar informe» button («Copy report») at its right. Pressing it calls `flow.report` for that work once and disables the button until the answer, clearing the previous answer; `{ copied: true }` shows «Copiado» as a `role=status` beside the button until the next press or another work; an error shows, as its own block directly after the «Cambio:» line and before W851's section, a `Problem` with the error as its title, «Tu portapapeles sigue como estaba.» («Your clipboard is as it was.»), «Volver a intentar» that asks again, and the detail folded under «Ver detalle»; a rejected call shows the same `Problem` with «No he podido copiar el informe.» and the rejection's own words as the detail. Selecting another work clears the answer and enables the button, and an answer that arrives for a work no longer selected is dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/report.test.ts the panel copies the report and says so
  Proof: src/renderer/flow/report.test.ts a report that cannot be copied shows a problem with the detail folded
- **F32** (amended) The Spec and Plan steps (F29) shall be buttons named «Spec» and «Plan» with a document icon, each
  only from the stage F13 makes it a button on, opening the same document; the panel's «Cambio» line shall carry no
  document buttons: its only button is W1042's «Copiar informe».
  Proof: src/renderer/flow/panel.test.ts the documents read as buttons next to the change

## Approach

### Summary

Main gets one pure formatter and one copy function beside the other flow readers; the window gets one button on the change line, whose state lives in `FlowPanel` so the palette can trigger it too.

### Technical context

Electron + TypeScript + React 19; vitest (node with a temp git repo for main, jsdom with `mockApi` for the window). `readDocs` already returns `{ change, files: [{ name, text }] }` for the newest change, proposal first, then `spec-*.md` sorted.

### The approach

- **Formatter.** `reportText({ change, docs, boxes, commits }, t)` in `src/main/flow/report.ts`: `section(doc, name)` cuts a `## ` section (fences respected for criteria); criteria are parsed line by line from each doc's `## Verification criteria`.
- **Copy.** `createReport({ find, base, run, write })` returns `copy(id)`: `find` is `flowWorkspace`, `base` is `workBase`, `write` is Electron's `clipboard.writeText`. It reads `readDocs(ws.path)` (no docs → «no change»), `boxRanges(ws.path, base, change, run)` and `git log --first-parent --no-merges --reverse --format=%H%x1f%s <base>..HEAD`, builds and writes; any throw becomes the error answer.
- **IPC.** `atril:flow:report` in `index.ts`; `flow.report` in preload and `mockApi`.
- **Window.** `FlowPanel` owns `{ busy, answer }` for the selected work (reset on a work change) and a `copyReport()`; the button and its answer render on the «Cambio:» line through a small `ReportCopy` component in `FlowPanel.tsx`. A `reportAsk` number prop from `App` (bumped by the palette) switches the tab to Libretto and calls `copyReport()` when it changes after mount, unless a copy is waiting. A request id kept in a ref drops an answer for a work no longer selected.
- **Palette.** `PaletteSources.copyReport?: () => void`; when set, `paletteItems` adds `action:copy-report` after W740's actions. `App` sets it only while a work is selected and its flow has a change: it opens the work («Uno», Trabajo), opens the drawer and bumps `reportAsk`.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Build the text in the window and write `navigator.clipboard` (as `DocModal`) | The window would need the commits and specs over new IPCs; PR #49 set the precedent of main building and copying. |
| Ask Claude to write the report | The ask forbids it and it spends quota. |
| A palette action that copies without showing the work | The palette closes on run, so «Copiado» would show nowhere. |
| A new «Informe» tab in the panel | A third tab for a one-shot export; the change line already names the subject. |

### Risks

| Risk | What catches it |
|---|---|
| A proposal written in another layout (`tasks.md`) has no Outcomes | W1040's «does not say» line instead of an empty section. |
| A long branch makes a long report | Accepted: it is pasted by hand into an MR. |
| PR #49 also adds `clipboard` to `index.ts`'s import | A one-line merge conflict, resolved by whichever lands second. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert: nothing is stored.

### Complexity deliberately kept

- The `reportAsk` counter: without it the palette cannot reach the panel's state and its «Copiado».

## Checklist

- [x] main: `reportText` (W1040) and `createReport` with the IPC (W1041), tests red first
- [x] window: the panel button (W1042, F32) and the palette action (W1043, W55), Spanish, CSS, tests red first
- [x] the real app (no criterion; CLAUDE.md's drive): press «Copiar informe» over CDP, read the clipboard with `pbpaste`; photo under the session scratchpad, since `bocetos/` lives in the main checkout. Seen: a hand-seeded stopped work on a scratch repo, «Copiado» beside the button and the clipboard holding the whole report (outcomes, two criteria with proofs, «Casillas cerradas: 1 de 2» with the closing commit, two commits, the Out text). The palette's run was not seen for real: ⌘K is a native menu accelerator that CDP key presses do not reach; jsdom covers it
