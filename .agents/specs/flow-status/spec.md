# Flow status

Governs: src/main/flow/** src/renderer/flow/**

## Outcomes

- The right panel shows the selected workspace's **stage**, its checklist (closed / total,
  and the first open box), and the file it read them from.
- The stage updates by itself when the agent writes the files, without a manual refresh.
- A workspace with no Libretto change shows "sin Libretto" and nothing invented.

### Flow documents (add-flow-documents, 9 nov 2026)

- In the Libretto panel, **Spec**, **Plan** and the **Checklist** are buttons once their stage is
  reached; each opens a **large modal over the app** with the change's files as tabs and an
  editor — line numbers, markdown colours, an outline of the sections — at that section,
  following the file live. The terminal stays as it is underneath.
- While the agent waits for the person or has stopped, the person types straight into the
  editor; **⌘S** (or Guardar in the status bar) saves; a tab with unsaved changes shows a dot.
  While the agent works the editor is read-only and says so. The saved file is what Libretto
  reads from disk at its next step; nothing else tells the agent.

### File changes (add-file-changes, 9 nov 2026)

- From the **Construir** stage on, the Libretto panel shows **Cambios**: every file the workspace
  changed against its base — committed, uncommitted and new — with its status (A, M, D) and its
  +/− lines, plus the total; it refreshes while Claude works.
- **Construir** becomes a button («Construir · ver N archivos») and each file in the list is a
  button; both open a read-only **diff modal**: the files on the left, the selected file's diff
  in green and red with line numbers, the counts in the status bar.

### Large branches (add-split-large-branch, 9 nov 2026)

- «Cambios» shows the total as a warning past 400 lines, saying Atril asked Claude to propose a split.

### Subagent detail (add-subagent-detail, 10 nov 2026)

Each subagent in the panel can be pressed and opens its log as a read-only terminal, live
while it works.

### Panel without scroll (fit-flow-panel, 10 nov 2026)

- The six stages take a single row: icons joined by a line; the current one carries its name beneath;
  the others say it on hover and to a screen reader. Spec, Plan and Construir still
  open what they open today (F13, F20).
- Checklist, Cambios, Otros cambios and Subagentes fold when their title is pressed, with their count
  in view; Atril remembers how you left them; Otros cambios starts folded.
- Cambios shows at most 8 files; with more, «+N más» opens the diff of the ninth.
- A normal work (3/7, 12 files, 3 subagents) fits in the panel without scroll in a window 900 px tall,
  Pau's (his screenshots: 2880×1768 at 2x).

### Code per box (panel-c, 11 nov 2026)

- While the agent builds, the panel shows which step it is at, which boxes it closed with which code, and the code it is
  writing now, and that code can be seen large in the centre.

### Subagents as branches (subagent-branches, 11 nov 2026)

- It shows which subagents work for the box being built, what each does and for how long, without a separate
  section.

### Faster panel (fast-panel, 11 nov 2026)

- Choosing a work shows its boxes, and opening a box's code, without redoing all the git work each time.
- The agents' state costs one process per round, not two per work.
- At rest, Atril launches far fewer processes.

### Diff without header (diff-header, 11 nov 2026)

- A box's code starts at its first `@@`: every visible line is code.

### Quiet panel (quiet-panel, 11 nov 2026)

- With a work chosen and nothing changing, the panel launches no process; when a file is touched or a commit is made, the next round shows it.

### Panel never blank (flow-empty, 11 nov 2026)

- The panel is never blank: it either says it is reading, or shows the boxes, or says why there are none yet.

### Collision radar (radar, 11 nov 2026)

- Twelve watchers fit at once: the radar and the panel do not evict each other with several works.

### Responsive work layout (responsive-work-layout, 8 dic 2026)

Below 1240 px the six steps above the work show only the current one («Build 2/4» while building) instead of piling six labels into a narrow column; at 1240 px and up they are as they were.

### Doc edit conflict (doc-edit-conflict, 9 dic 2026)

When a flow document changes on disk while the person has unsaved edits in it, Atril says so in a Problem above the editor, never writes over the file, keeps the person's text in the editor, and offers «Copiar mi texto» and «Volver a cargar». A save with nothing changed on disk saves as before.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

The right panel shows the subagents of a stopped work as cut off: «✕» and «cortado», no clock running, and their modal stops asking for the log.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

The checklist's done boxes fold into one «✓ N casillas hechas» line that opens them, so the current box sits near the top of the panel.

### Assumed decisions (assumed-counter, 9 dic 2026)

When the current change's `proposal.md` holds decisions the agent took on its own («(assumed)»), the Libretto panel says how many are still unreviewed and lists them, one line each. «Vale» marks one reviewed, outside the repo, and it leaves the list; «Corregir» sends the person's answer to the agent and leaves the list too.

### Casilla actual y lo que la cierra (current-box-closes, 9 dic 2026)

- The current box in the right panel reads «Cierra W640, W641» under its text; the ids are buttons.
- Hovering an id shows its criterion's EARS text; pressing it shows the text under the line, pressing again hides it.
- A box without `Closes:`, with prose after it, or whose ids no document defines shows nothing broken: no line, or ids without text.
- No `Closes:` segment shows twice: the box's own text no longer carries it.

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

- `land.py` lands a criterion that mentions «(amended» in its prose as a new criterion, and still replaces the existing one for a real `**ID** (amended…)` marker.
- First run, no work chosen: the Libretto tab reads one line saying what will appear there.

### Work report (work-report, 13 dic 2026)

- On a work's Libretto panel, «Copiar informe» beside the change's name puts a Markdown report on the clipboard and says «Copiado».
- The report says what was done (the change's outcomes and every criterion with its proofs), its evidence (boxes closed with their commits, the branch's commits) and what was left out, as the change document wrote it.
- The palette offers «Copiar informe» for the selected work and copies the same report.
- No Claude call, nothing sent to the agent, nothing written in the work.

### Reviewer findings (reviewer-findings, 14 dic 2026)

When review-work has settled the cold reviewer's findings, the work's Libretto panel lists them, one row each with its state: arreglado, parado or no era nuestro; a clean review says so. The bundled review-work skill writes that list into the change document in a fixed shape, so Atril reads it with no Claude call.

### Red seen, green seen (red-green-seen, 16 dic 2026)

- From Construir on, the Libretto panel lists the work's new test files under «Pruebas nuevas», each with a dot that tells what the agent's own test runs showed: red then green, only green, or red and not green yet; no dot when no run named it.
- The dot is evidence read from the agent's transcripts (the command, whether it failed, and the runner's output), not what the agent says it did.
- Nothing is called, sent or written to read it.

### QA status and flow (qa-status-flow, 16 dic 2026)

- A queued idea (`Queued:` above the first heading of its `proposal.md`) is never a work's «Cambio»: the stage, the documents, the report and every other reader of the current change skip it.
- «Copiar informe» lists the closed boxes as done and the open boxes as still open; the Outcomes and criteria read as what the change set out to do.

### Final QA blockers (qa-blockers, 16 dic 2026)

The Libretto panel shows each of its sections once, whatever the refreshes, and they leave with their work. Assumed decisions and review findings show their whole text, the assumed answer on its own line.

### Proof video (proof-video, 17 dic 2026)

- On a work whose open MR's description has no «Evidence» or «Demo» section with a video link, the Libretto panel says «La MR no lleva vídeo de prueba», what to do about it, and offers to ask the agent for it and to check again.
- With a proof video in the MR, or with no open MR, nothing is shown.
- A session records a drive of the real app to `<out>.mp4` and `<out>.gif` with `scripts/cdp-record.mjs`, inside the same safe launch `CLAUDE.md` asks for, and `CLAUDE.md` says how in a few lines.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

An accepted finding (review-work 1.4's `nit · rare · self-heals`, accepted with a reason) shows in the Libretto tab as «aceptado», beside «arreglado», «parado» and «no era nuestro».

### What proved each done box (show-box-evidence, 22 dic 2026)

- With the done boxes unfolded, the person reads what proved each one without opening its code or the document.
- A change with no such lines looks as it does today.

### The contract on the Jira task (spec-to-jira, 22 dic 2026)

- From a work started on a Jira task, one press leaves its contract as a comment on that task; pressing again after an edit updates that same comment.
- A work with no task has no button.
- When it cannot be published, the person reads why and has one button that fixes it, where a button can.

### Proof under Evidence (read-evidence, 23 dic 2026)

- An MR whose video is under an «Evidence» heading shows no missing-video warning, as one under «Demo» does not.
- The warning offers «Pedírselo al agente»: the work's agent gets `/libretto:libretto-pr`, which records the videos and updates the MR.

### Finished work to review (to-review, 24 dic 2026)

- What a work promised, and what proved each part, can be read while its change is in progress and after it has landed.

### Who works for the agent (see-subagents, 25 dic 2026)

- A subagent opens in the right panel, not in a window over the conversation.

### Taking a message out of the conversation (chat-out, 26 dic 2026)

The person's words, from a message of the agent, are in the work's Jira task as a comment that reads well there.

### Atril at rest costs little (calm, 30 dic 2026)

- With the window hidden nobody asks for the boxes, and coming back shows them at once.

### QA with the dock (dock-qa, 31 dic 2026)

The files that changed are the work's own.

## Scope boundaries

**In:** reading `.agents/changes/*/` in a workspace and deriving the stage.

**Out:** writing any Libretto file; running `libretto`; stages the files cannot show.
`review-work` and `present-work` leave nothing on disk that tells them apart from building,
so they are **not** shown as their own stages in this phase — the sketch's eight dots
become the six below. Showing them needs a signal from the agent session (phase 3).

### Flow documents (add-flow-documents, 9 nov 2026)

**In:** the document view, live reading, editing and saving `proposal.md` and `spec-*.md` of the
workspace's current change. **Out:** other changes' folders, the capability specs under
`.agents/specs/`, creating or deleting files, telling the agent what changed (the person replies
in the terminal), rich-text editing, a diff of the person's edit.

**Never scoped out:** main refuses a save while the agent is working, for any name that is not
`proposal.md` or `spec-<name>.md` directly in the current change folder, and when the file changed
on disk since it was read — and writes atomically, so a crash never leaves half a file; the file's
text is never rendered as HTML; the view is keyboard-operable (Escape closes, the buttons are
native).

### File changes (add-file-changes, 9 nov 2026)

**In:** the list, its live refresh, the diff modal. **Out:** staging, reverting or editing files
from Atril, comments on lines (phase 2's MR review), word-level diffs, renames shown as such
(a rename shows as D + A).

**Never scoped out:** main reads only paths that git lists as changed in that workspace; the diff
text is rendered as text, never markup; the modal holds the keyboard like the document modal.

### Large branches (add-split-large-branch, 9 nov 2026)

**In:** the warning. **Out:** anything else in the panel.

### Subagent detail (add-subagent-detail, 10 nov 2026)

**In:** the row as a button, the modal, the refresh, the terminal style. **Out:** writing to the
subagent, stopping it, searching the log, colours per tool.

**Never scoped out:** keyboard (focus, Tab inside, Esc), the content as text.

### Panel without scroll (fit-flow-panel, 10 nov 2026)

**In:** the stages row, the four foldable sections, Cambios' cap, removing the header sentence.

**Out:** the Zen, Partitura, Río, Programa and Esfera designs (they stay in `bocetos/fase2-nucleo.html`); a
setting to pick the design; the Actividad tab; the subagent modal.

**Never scoped out:** each stage keeps its name and its state as accessible text (W22); the sections
fold with the keyboard; nothing that can be opened today stops being openable: at most it is one click away
(unfolding its section).

### Code per box (panel-c, 11 nov 2026)

**In:** steps as six segments with a name above the title, timeline of boxes with their code, the live segment, «Ampliar» to the centre and ⌘⇧E.
**Out:** subagents as branches (`panel-c-subagents`); QA as its own screen (`qa-screen`); the question balloon (`ask-balloon`); editing code; commenting on lines.
**Never scoped out:** the diff as text (never HTML); literal paths to git (F24); the 1 MB cut (F23); keyboard and
accessible names; colour tokens.

### Subagents as branches (subagent-branches, 11 nov 2026)

**In:** the branches under the box, the last action on hover, removing the section.
**Out:** assigning subagents to specific boxes (all hang from the current one); changing F28's modal.
**Never scoped out:** keyboard (each branch is a button); texts through `t()`; tokens; the log as text.

### Faster panel (fast-panel, 11 nov 2026)

**In:** `src/main/flow/boxes.ts`, `src/main/flow/changes.ts`, `src/main/flow/watch.ts` (if the key is needed), `src/main/status.ts`, `src/main/tmux.ts`, `src/main/activity.ts`, `src/main/workspaces.ts` (`listWorkspaces` with the tmux snapshot). **Out:** changing the Mac's antivirus or git; rewriting the panel; MR and Jira polling.

### Diff without header (diff-header, 11 nov 2026)

**In:** `src/renderer/flow/DiffText.tsx`. **Out:** syntax highlighting; wrapping long lines.

### Quiet panel (quiet-panel, 11 nov 2026)

**In:** `src/main/flow/boxes.ts` (the saved answer), one watcher per work in `src/main/flow/` (next to `watch.ts`), closed with `flow.forget`. **Out:** the agents' state (W163 already left it at one call); MR, Jira, activity.

### Panel never blank (flow-empty, 11 nov 2026)

**In:** `src/renderer/flow/FlowPanel.tsx`, i18n. **Out:** opening the spec from here (the document buttons already do).

### Collision radar (radar, 11 nov 2026)

**In:** `src/main/flow/quiet.ts`. **Out:** the rest of the watcher.

### Responsive work layout (responsive-work-layout, 8 dic 2026)

**In:** F29's sentence about the six segments, so that it no longer contradicts W523; and the `id` (`flow-panel`) that `FlowPanel.tsx`'s aside gains, so the panel button's `aria-controls` (W522) has a target.
**Out (named):** any change to `Steps.tsx`, to what a step says or to the Libretto panel's contents; F13's Spec and Plan buttons are unchanged at 1240 px and up and while they are the current step, and below 1240 px a hidden step's button is out of reach (W523; assumed, the issue asks for the current step only).

**Never scoped out:** a folded step is still read by a screen reader (W523).

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

**In:** `src/renderer/flow/{FlowPanel,Subagents,Branches,SubagentModal}.tsx`, `src/renderer/flow/subagents.test.ts`.
**Out:** a duration for a cut subagent; anything in main.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

**In:** `src/renderer/flow/Boxes.tsx`, `src/renderer/flow/boxes.test.ts`, the fold row's rule in `src/renderer/styles.css`.
The fold row's class is `fx-done`, not the pending row's `fx-fold`.
**Out:** storing the fold; «ahora · file · n subagentes» on the current box; the pending boxes' «+{n} más».

### Assumed decisions (assumed-counter, 9 dic 2026)

**In:** `src/renderer/flow/assumed.ts` (new, the parser and the message), `src/renderer/flow/AssumedDecisions.tsx` (new, the section), the mount in `src/renderer/flow/FlowPanel.tsx` (one line, plus passing `stopped` down to `LibrettoFlow`), `src/main/ui.ts` and `UiState` in `src/preload/api.ts` (`assumedOk`), `src/renderer/mockApi.ts` (merges `assumedOk`), `src/renderer/styles.css` (its own `.fassumed` block, tokens only), `src/preload/i18n-es.ts`; tests `src/renderer/flow/assumed.test.ts` (new) and `src/main/ui.test.ts`.
**Out (named):** Atril writing the Decision log itself; reading `spec-*.md`; a count in the sidebar row or «Todos»; un-reviewing a decision; marks per repo; `bocetos/novedades.html` and `bocetos/fase1-nucleo.html` (they live in the main checkout, which this builder does not touch; the photo goes outside the repo).

### Casilla actual y lo que la cierra (current-box-closes, 9 dic 2026)

**In:** `src/main/flow/closes.ts` (new), `src/main/flow/boxes.ts`, `src/preload/api.ts` (`FlowBox`), `src/renderer/flow/Boxes.tsx`, `src/renderer/styles.css` (new rules use colour tokens only), `src/preload/i18n-es.ts`.

**Out:** `Closes:` on closed or pending boxes; marking which criteria a commit proved; editing criteria from the panel; reading `Closes:` for the Libretto screen's `firstOpen`; criteria outside the work's own folder; a live refresh of uncommitted spec edits.

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

**In:** `scripts/land.py` (the marker regex), `scripts/land.test.ts` (new), `src/renderer/flow/FlowPanel.tsx`, `src/renderer/flow/flowempty.test.ts`, `src/preload/i18n-es.ts`, `.agents/specs/workspaces/spec.md` (Governs line only: already edited in phase 2, so box 2 does not redo it), `CLAUDE.md` (Last landed).

**Out:** the Actividad tab's empty state; any other land.py behaviour; the no-work state of other screens.

### Work report (work-report, 13 dic 2026)

**In:** `src/main/flow/report.ts` (new) and `src/main/flow/report.test.ts` (new); `src/renderer/flow/FlowPanel.tsx`, `src/renderer/flow/report.test.ts` (new); `src/main/index.ts` (the handler, Electron's `clipboard`); `src/renderer/flow/panel.test.ts` (F32's assertion); `src/preload/api.ts`, `src/preload/index.ts` (`flow.report`); `src/renderer/mockApi.ts`; `src/renderer/App.tsx` and `src/renderer/palette/items.ts` (the palette action); `src/preload/i18n-es.ts`; `src/renderer/styles.css`; `CLAUDE.md` «Last landed». `spec-workspaces.md`: the palette action and W55's amendment.

**Out:** publishing the report on the MR (the person pastes it; a forge write is a change of its own); asking Claude to summarise; reports of older changes than the newest; the reviewer's verdict (it lives in the conversation, not in a file Atril reads); a per-box diff in the report (the MR shows the diff).

### Reviewer findings (reviewer-findings, 14 dic 2026)

**In:** `src/renderer/flow/findings.ts` (new, the parser), `src/renderer/flow/ReviewFindings.tsx` (new, the section), its mount in `src/renderer/flow/FlowPanel.tsx` (one line), `src/renderer/styles.css` (its own `.ffindings` block, tokens only), `src/preload/i18n-es.ts`; test `src/renderer/flow/findings.test.ts` (new). The skill amendment is in `spec-workspaces.md`.
**Out (named):** reading the subagent transcript or `.agents/lessons.md`; acting on a finding from the panel (no button); findings of earlier changes or after landing (the folder is removed on landing); a count in the sidebar row; a dev snapshot view; syncing the skill to the upstream Libretto repo; `bocetos/novedades.html` and `bocetos/fase1-nucleo.html` (main checkout, not this builder's; the photo goes outside the repo).

### Red seen, green seen (red-green-seen, 16 dic 2026)

**In:** `src/main/flow/redgreen.ts` (new: new test files, test runs, verdicts); `src/main/index.ts` (`atril:flow:tests`); `src/preload/api.ts` (`FlowApi.tests`, `NewTest`, `TestSeen`); `src/preload/index.ts`; `src/preload/i18n-es.ts`; `src/renderer/flow/NewTests.tsx` (new); `src/renderer/flow/FlowPanel.tsx`; `src/renderer/mockApi.ts` (`flow.tests`); `src/renderer/styles.css` (`--ok` in each palette block, `.ftests` rules); tests `src/main/flow/redgreen.test.ts` and `src/renderer/flow/newtests.test.ts` (new); `CLAUDE.md` «Last landed» and «Untested with real data».

**Out:** the hook, the activity log and the state file; PR #47's `PostToolUseFailure`; test cases inside a file; tests changed but not added; runs outside the agent's transcript (the person's terminal, CI, background shells whose output Claude Code did not return); any notice, card or message to the agent; storing anything on disk.

**Limits:**

- **Per file, not per test case.** A new `it(...)` in a file that already existed is not tracked, and a file is red when any of its cases failed.
- **Only what the transcript holds.** Runs in the person's terminal, in CI, or in a background shell whose output Claude Code never returned are not seen; nor is history from before the hook listed the session's transcripts (W92).
- **Runners that do not name the file on a failure line** read as never red: PHPUnit (its failure lines name the class and the line, its `FAILURES!` names no file), mocha (test titles only), Go (`--- FAIL: TestX` and `ok  <package>` name no file; a Go test file gets a dot only when the command names it). vitest, jest and pytest are covered.
- **Red is «a run failed naming this file»,** not «failed for the right reason»: a test file that does not compile reads red as well.
- **Green from a passing run that only names the file in its command** counts even if the runner then filtered it out.
- **Name collisions:** a bare file name in the output (`x.test.ts`) names every new file with that name.
- **The 4 MiB cap** on a saved full output: a failure line past it is not seen; when Claude Code's saved file is gone, only the 2 KB preview is read.
- **The output format of Claude Code's transcripts** (`tool_use`/`tool_result`, `is_error`, the saved-output sentence) is internal to Claude Code and was taken from this session's own output and Atril's existing readers, not from a published schema: listed under «Untested with real data».

### Final QA blockers (qa-blockers, 16 dic 2026)

**In:** `src/renderer/flow/FlowPanel.tsx` (section keys), `src/renderer/flow/AssumedDecisions.tsx` (whole question and answer, no unwrapping button), `src/renderer/flow/ReviewFindings.tsx` (wrapping text), their CSS in `src/renderer/styles.css`; tests `src/renderer/flow/assumed.test.ts`, `src/renderer/flow/findings.test.ts`, `src/renderer/flow/subagents.test.ts` (F30), `src/renderer/flow/panel.test.ts` (F29).
**Out:** what is parsed (W850, W1100); «Vale» and «Corregir»'s behaviour (W852, W853).

### Proof video (proof-video, 17 dic 2026)

**In:** `src/main/flow/proof.ts` (new: `hasDemoVideo`, `createProofCheck`); `src/main/index.ts` (`atril:flow:proof`, wired to `qaPublish.mrFor` and the same hosting and target, the fake forge's when `ATRIL_FAKE_QA_FORGE=1`); `src/preload/api.ts` (`FlowApi.proof`, `ProofVideo`); `src/preload/index.ts`; `src/preload/i18n-es.ts`; `src/renderer/flow/ProofVideo.tsx` (new); `src/renderer/flow/FlowPanel.tsx`; `src/renderer/mockApi.ts` (`flow.proof`); `src/main/qa-publish.ts` (`mrFor(id, fresh?)`); the `index.ts`, preload and mockApi lines are wiring under `workspaces`' `Governs:`, as W1041's; tests `src/main/flow/proof.test.ts`, `src/renderer/flow/proofvideo.test.ts`; `resources/libretto/skills/**` (the four files of Libretto's proof rule, synced). The recorder is in `spec-workspaces.md`.

**Out:** writing or hosting a video from Atril (Libretto's `proof host` and the agent do that); checking that the video shows the right thing; MRs in «Revisar» or «Siguiendo»; a notice, a card or a message to the agent; a badge in the MR screen; polling.

**Limits:**

- **A link is trusted by its shape.** A dead link or a video of something else passes.
- **Only the description.** A video posted as an MR comment does not count.
- **The first «Demo» section that has a video wins;** several Demo sections are each searched.
- **A new MR can take a minute to show:** the ask on selection reuses W174's listing when it is under 60 s old.
- **Setext headings** (`Demo` underlined with `===`) and a `## Demo` inside a code fence are not told apart from prose and code: the first does not open a section, the second does.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

In: `src/renderer/flow/findings.ts`, `ReviewFindings.tsx`, the `ff-accepted` style and the Spanish entry. Out: showing the finding's class words (`blocks · always · sticks`).

### What proved each done box (show-box-evidence, 22 dic 2026)

**In:** `src/main/flow/checklist.ts`, `src/main/flow/boxes.ts`, `FlowBox` in `src/preload/api.ts`, `src/renderer/flow/Boxes.tsx`, `styles.css`, Spanish texts, the user map.
**Out (named):** judging or colouring the score; the evidence of finished works in the history; the copied report; a warning for a closed box with no evidence.

### The contract on the Jira task (spec-to-jira, 22 dic 2026)

**In:** `src/main/flow/tojira.ts` (new), the criteria reader in `src/main/flow/report.ts`, the work's record and the flow API in `src/preload/`, one IPC handler, `src/renderer/flow/FlowPanel.tsx`, Spanish texts, the user map, and work-inbox's scope line that still says Atril never creates or comments on issues.
**Out (named):** posting by itself; creating or splitting tasks (`split-po-task`); the task's description or status; reading comments back; a link to the comment; the palette.

### Proof under Evidence (read-evidence, 23 dic 2026)

**In:** `src/main/flow/proof.ts`, `src/renderer/flow/ProofVideo.tsx`, their tests, `src/preload/i18n-es.ts`; `src/renderer/styles.css` (a warning's buttons keep their left edge and a gap when they wrap); `src/renderer/setup.test.ts` (a test that failed now and then).
**Out:** counting evidences; opening an MR that does not exist yet; a button for `/libretto-converge`; changing Libretto.

### Finished work to review (to-review, 24 dic 2026)

**In:** `src/main/flow/review.ts` (new) and its test; `src/main/flow/report.ts` (`review`). **Out:** the card (workspaces).

### Who works for the agent (see-subagents, 25 dic 2026)

In: what pressing a branch does. Out: the branches themselves (F27) and their peek (F41).

### Taking a message out of the conversation (chat-out, 26 dic 2026)

- Out: editing or deleting that comment; pictures; mentions.

### Atril at rest costs little (calm, 30 dic 2026)

In: when they are asked. Out: how they are worked out (F46).

### QA with the dock (dock-qa, 31 dic 2026)

In: the change list. Out: how it is shown.

## Constraints

- Libretto's layout and checklist rule exactly as `find-work` defines them: the checklist is
  the workspaces spec's `## Checklist` when it holds a box, else `tasks.md`, else `plan.md`; a box
  is a line matching `^\s*[-*]\s+\[( |x|X)\]`; boxes inside a code fence do not count; in
  the workspaces spec only boxes under `## Checklist` count.
- Watching: `fs.watch` on the workspace root (non-recursive) to see `.agents/` appear, and
  on `.agents/changes/` once it exists, debounced 500 ms.
- **Base** is the base commit in the workspace record (workspaces spec, Vocabulary).
- **Which change:** with several folders under `.agents/changes/`, the panel shows the one
  modified most recently and lists the others by name.
- **Old layout:** a change with no the workspaces spec gets its stage from its checklist alone
  (Construir or Terminado sin aterrizar), else Entrada.

### Flow documents (add-flow-documents, 9 nov 2026)

- The current change and its folder come from `stageOf` (F12's most recent change).
- The agent state comes from main's status tracker (W14–W16, W26).
- No new dependency.

### File changes (add-file-changes, 9 nov 2026)

- git only, through the runner (W-criteria); no new dependency.
- Reuses the document modal's look (F13–F17) and the workspace's `baseCommit` (W5).

### Large branches (add-split-large-branch, 9 nov 2026)

- Uses the total F20 already shows.

### Subagent detail (add-subagent-detail, 10 nov 2026)

Reuses `useModalKeys` and the `modal`/`dlg edmodal` classes; monospace with the terminal's tokens.

### Panel without scroll (fit-flow-panel, 10 nov 2026)

- Existing `FoldSection` and `useFolded`; stable section ids to remember the state.
- Texts through `t()` with their English; colours only as tokens.
- `a11y.test.ts` already requires each `.stg` to carry done/current/pending as text.

### Faster panel (fast-panel, 11 nov 2026)

- Nothing is shown stale: a new commit, a checklist change or a file touched in the open segment shows on the next round.
- Caches live in main's memory and are emptied when a work is closed.

### Diff without header (diff-header, 11 nov 2026)

- The diff stays text, never markup (F37).

### Quiet panel (quiet-panel, 11 nov 2026)

- Nothing is shown more than 30 s stale even if the watcher fails; with the watcher fine, nothing is shown stale.
- `.git/objects`, `node_modules` and the like wake nothing that did not need waking: notices are filtered by path.

### Panel never blank (flow-empty, 11 nov 2026)

- Texts through `t()`.

### Collision radar (radar, 11 nov 2026)

- Nothing else changes in F46–F47.

### Responsive work layout (responsive-work-layout, 8 dic 2026)

- The collapse is CSS over the markup F29 already renders; the criterion that proves it is W523, in `workspaces`, because the rules live in `styles.css`.

### Doc edit conflict (doc-edit-conflict, 9 dic 2026)

- Texts through `t()` with the Spanish in `src/preload/i18n-es.ts`; the message is the shared `Problem` component (no new colours).
- Tests on the mock API and a temp workspace; no tmux, no real app needed.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

- «Stopped» is the workspaces capability's test (W700): `stateOf` answers `stopped`, passed in as a prop.

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- jsdom has no layout: «near the top» is proved by the DOM order (the fold row, then the current box) and seen in the real window.

### Assumed decisions (assumed-counter, 9 dic 2026)

- Texts through `t()` with the English text as key and the Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: `flow.docs`, `ui.get`/`ui.set` and `status.compose` (W204) already exist.
- The repo is never written: the marks live in `ui.json` under ATRIL_HOME.
- No call to Claude other than the person's own «Enviar».

### Casilla actual y lo que la cierra (current-box-closes, 9 dic 2026)

- Files are read in main only; the window gets plain data (`FlowBox`).
- Parsing never throws: a malformed line, a missing file or an unreadable `.agents/specs` gives no `closes` or ids without text.
- Texts through `t()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours as tokens; no markdown renderer: the criterion text is shown as React text.
- Box identity across commits (`keys` in `boxes.ts`) stays the raw line, so existing ranges do not move.
- Tests on their own tmux socket where tmux is used and a temp `ATRIL_HOME`; this change needs neither.

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

- Text through `t()`, English as key, Spanish in `src/preload/i18n-es.ts`; no new colours.
- The land test runs in a temp folder and never touches the repo's `.agents`.

### Work report (work-report, 13 dic 2026)

- No automatic Claude call; nothing typed to the agent; nothing written under the work.
- The window never receives the report's text (as PR #49).
- Texts through `t()`/`useT()`, Spanish in `src/preload/i18n-es.ts`; colours as tokens only.
- Tests use a temp git repo and a fake clipboard writer; no tmux session.

### Reviewer findings (reviewer-findings, 14 dic 2026)

- Texts through `t()` with the English text as key and the Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: `flow.docs` already returns `proposal.md`'s text.
- The repo is never written by Atril.
- No call to Claude.

### Red seen, green seen (red-green-seen, 16 dic 2026)

- No Claude call (CLAUDE.md «Quota»); nothing is sent to an agent.
- Transcript contents never leave main's memory and are never written: only test file paths are kept.
- Texts through `t()` with the English key and the Spanish in `src/preload/i18n-es.ts`; colours only as tokens; the error is a `Problem`.
- Tests use a temp `ATRIL_HOME` and fixture transcripts; none reads a real transcript.

### Proof video (proof-video, 17 dic 2026)

- No Claude call; nothing sent to an agent. Reading the MR uses the token only in main (S-rules), as `readMr` already does.
- Texts through `t()` with the English key and the Spanish in `src/preload/i18n-es.ts`; colours only as tokens (the section reuses `Problem`, no new CSS); errors as `Problem`.
- Tests use mocks for the forge and `mockApi` for the window; none reaches a forge.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

Colours only as tokens; texts through `t()`.

### What proved each done box (show-box-evidence, 22 dic 2026)

- The text comes from a file an agent wrote: it is drawn as text, never as HTML or Markdown.
- Counting boxes and matching them across commits (F36) stay as they are: the closing line is not part of a box's text.

### The contract on the Jira task (spec-to-jira, 22 dic 2026)

- The token stays in main; no error or answer carries it.
- `src/main/index.ts` may not pass 1106 lines (it has 1103).
- Jira Cloud's API (read 22 Dec in Atlassian's OpenAPI file): `POST /rest/api/3/issue/{key}/comment` answers 201 with the comment's `id`; `PUT …/comment/{id}` answers 200, and 404 when the comment or the task is not there. In its document format a text node may not be empty and a list needs an item.

### Proof under Evidence (read-evidence, 23 dic 2026)

- No Claude call without a press. The text goes through `status.compose` (W204), as «Separa en MRs» does.

### Finished work to review (to-review, 24 dic 2026)

- Git and files only; no copy of the document outside the repo.

### Who works for the agent (see-subagents, 25 dic 2026)

- F27's names, order and clock do not change.

### Taking a message out of the conversation (chat-out, 26 dic 2026)

- The task is the one in the work's record, never one the window names.

### Atril at rest costs little (calm, 30 dic 2026)

- In sight, everything as until now.

### QA with the dock (dock-qa, 31 dic 2026)

As in `proposal.md`.

## Prior decisions

- **The flow is the spine of every piece of work** — Pau, 9 nov: «tiene que combinar la dos
  cosas, para que sea un flujo en un app».
- **Read-only, from files** — the app never decides the stage; Libretto does, by writing its
  files.

### Flow documents (add-flow-documents, 9 nov 2026)

- **See and correct what the agent wrote** — Pau, 9 nov: «si tú le das al libreto y le das encima
  del spec o del plan, que puedas ver lo que ha escrito la IA … el plan lo ves bien y puedas
  modificarlo antes de que tire al siguiente» → «dale» to: read live, edit only while it waits.
- **Edit only while the agent waits** (assumed): the agent and the person never write one file
  at once; the mtime check catches the rest.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A markdown library (react-markdown, marked) | a new dependency for five constructs; marked returns HTML that would need sanitising |
| A code editor component (CodeMirror, Monaco) | the right tool for a big editor, but hundreds of KB for markdown colouring; the overlay does it in one file — revisit if Pau wants search, multi-cursor or folding |
| A read view plus an Editar button | Pau: «que sea visualmente mas como un editor para poder editar» |
| Tabs in the centre next to the terminal (sketched, also full width) | Pau: «no cabe todo en … la parte de la terminal, yo pensaba mas como un modal» |
| Editing only the section you read | splicing a section back into the file is where edits get lost; the whole file is honest |
| Locking the file while the person edits | the agent does not know about the lock; the state gate plus the mtime check cover it |
| Edit any time, last writer wins | the agent's next write silently erases the person's correction |

#### Decision log, answers as given (2026-11-09)
- Q: (proposal) see and edit spec and plan from the panel; edit only while the agent waits → A: «dale».
- Q: «No le preguntes, tú sigue» stands → the rest taken with the recommended option, marked (assumed).
- Q: What is seen when each stage is pressed? → A: Spec = `proposal.md` from the top to `## Approach` plus each `spec-*.md`; Plan = `## Approach`; Checklist = `## Checklist`; a stage with nothing written cannot be pressed (assumed).
- Q: What is edited? → A: the whole file of the tab you are looking at (`proposal.md` or a `spec-*.md`), as text; reading is by sections, editing is the file (assumed).
- Q: When can it be edited? → A: with the agent in «te necesita» or stopped; not while working. Main checks it on save, not only the window (assumed).
- Q: And if Claude changes the file while you edit it? → A: nothing is saved and it warns «Claude ha cambiado el archivo mientras editabas: vuelve a abrirlo» (assumed).
- Q: Markdown with a library? → A: no: a minimal reader (headings, lists, boxes, code blocks, bold) that only produces React text, never HTML (assumed).

- Q: (spec-reviewer) the live notice only fires if the stage changes → A: the watcher's key adds the last modification of the change folder, so any write notifies; same 1 s limit as F8 (assumed).
- Q: (spec-reviewer) Which state decides whether it can be saved? → A: one freshly read in main at save time (`agentState`), not the last poll; in the window, Editar is only disabled if the known state is «trabajando» (assumed).
- Q: (spec-reviewer) And a «te necesita» for a permission mid-turn? → A: accepted: it can be edited; what Claude writes afterwards is protected by the mtime check, and the agent rereads the file when Libretto needs it or when you ask in the terminal (assumed).
- Q: (spec-reviewer) What decides whether a stage is a button? → A: the stage of F1–F5: Spec from when the stage is Spec or later, Plan from Plan, Checklist when there is a checklist; sections are cut with the same rules as `stage.ts` (headings `^##\s+…\b`, not counting those inside a code block) (assumed).
- Q: (spec-reviewer) What does each refusal say and what happens to your text? → A: «Claude está escribiendo: no se ha guardado», «Ese archivo no se puede editar desde Atril», «Claude ha cambiado el archivo mientras editabas: copia tu texto y vuelve a abrirlo»; your text stays in the editor (assumed).
- Q: (spec-reviewer) Which change is it saved to? → A: the one that was read: the save carries the change name, validated (`^[a-z0-9-]+$`, existing folder) (assumed).

- Q: (Pau, after the sketch) «lo de espec y plan que sea visualmente mas omo un editor para poder editar etc...» → A: tabs in the central area next to the terminal, an editor with line numbers, markdown colours and a section outline; typed into directly (no Editar button), read-only while Claude works, ⌘S saves, a dot on the tab with unsaved changes; sketch in `fase1-nucleo.html?doc=plan`.
- Q: (Pau) «que se vea mas grande ahora mismo todo se ve minuculo lo de spec y plan» → A: opening a document makes the editor take the full width (the sidebar and the Libretto panel are hidden; «⤡ Salir de pantalla completa» or Esc bring them back), 15 px font.
- Q: (Pau) «si la spec y plan no nos gusta como lo hacemos ya que pasa directamente a construir» → A: it does not go straight: Libretto stops before code with a question; but the hook marked that question as «trabajando» and Atril hid it; fixed in `spec-workspaces.md` (W44).
- Q: (Pau) «no me sterminal de convencer no cabe todo en el la parte de la terminal, yo pensaba mas como un modal» → A: a large modal (94 % of the width, 88 % of the height), dark, over the app: stage title, the change, tabs per file and Cerrar; inside, the same editor (outline, line numbers, colours, status bar, ⌘S); Esc or Cerrar leave and, with unsaved changes, ask first. The terminal is untouched.

### File changes (add-file-changes, 9 nov 2026)

- **See what Claude is changing** — Pau, 9 nov: «molaria un seccion en flujo de libreto donde se
  pueda ver lo cambios de fichero ue se va haciendo» and «se deberia ver en el momento de
  contruir … y que se pueda abrir en modal».
- **Polling, not a file watcher on the whole tree** (assumed): a recursive watcher over a
  worktree with `node_modules` costs more than a 3 s `git diff --numstat`.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A recursive `fs.watch` on the worktree | fires for `node_modules`, builds and caches; polling git is cheaper and exact |
| Letting the renderer pass any path to diff | main would read whatever the renderer names; the list is the boundary |
| A side-by-side diff | needs twice the width; unified is what `git diff` and review tools show |

#### Decision log, answers as given (2026-11-09)
- Q: (Pau) «los cambios se deberia ver en el momento de contruir no? y que se pueda abrir en modal y ver los cambios» → A: the list appears from Construir; «Construir» is a button that opens the changes modal; sketch in `fase1-nucleo.html?diff=`.
- Q: «tu desarrollo todo sin parar … te dejo solo» stands → the rest taken with the recommended option, marked (assumed).
- Q: What are the changes compared against? → A: against the work's base commit (W5's), including committed, uncommitted and new untracked files that git does not ignore (assumed).
- Q: How does it update live? → A: the window asks for the list again every 3 s while the panel shows Construir or later, and when the stage changes; `git diff --numstat` is cheap (assumed).
- Q: Can the diff of any path be requested? → A: no: main only gives the diff of a file that is in that work's change list (assumed).
- Q: And a huge or binary diff? → A: cut at 1 MB with a notice; a binary says «Archivo binario» (assumed).

- Q: (spec-reviewer) Renames, T and U? → A: `--no-renames`: a rename is D + A; T and U count as M; paths read with `-z` (assumed).
- Q: (spec-reviewer) Is «Total» lines or files? → A: lines added + deleted («512 líneas»); the button says «ver N archivos» (assumed).
- Q: (spec-reviewer) From which stage? → A: Construir, Terminado and Aterrizado; before that, Construir is not a button and there is no section (assumed).
- Q: (spec-reviewer) Does the modal update by itself? → A: no: it is a snapshot with its time and an «Actualizar» button; the panel's list does refresh every 3 s, without asking again while a request is still in flight (assumed).
- Q: (spec-reviewer) Untracked binary? → A: a zero byte in the first 8000 bytes, git's rule; counts 0 and 0 (assumed).

### Large branches (add-split-large-branch, 9 nov 2026)

- **400 lines** (proposal.md).

### Subagent detail (add-subagent-detail, 10 nov 2026)

- F27 changes only in that each row is a button: it goes as `(amended)` (assumed).
- When `endedAt` arrives the log is requested one last time; if the entry disappears (W64), the modal closes; a subagent with no file yet says «Sin registro de este subagente» just like one with no path (assumed).
- 1 s polling only with the modal open and the subagent without `endedAt` (assumed).

### Panel without scroll (fit-flow-panel, 10 nov 2026)

- Design 0 chosen by Pau among six in `bocetos/fase2-nucleo.html` (10 nov).
- A single view, no setting to change it: Pau, «probar en el boceto», and then he chose 0 (10 nov).
- 8 files as Cambios' cap (assumed, 10 nov): with more, the diff modal already lists all.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Designs 1–5 of `fase2-nucleo.html` | Pau chose 0. |
| A separate `Stepper` component | Only one view would use it; it is CSS over what exists. |
| Internal scroll only in Cambios | It still hides things; the cap with «+N más» says so. |

#### Decision log, answers as given (2026-11-10)
- Q: Which design? → A: «nada queda con el 0 · Acordado es el que me gusta … implementa con ese».
- Q: The sentence «Dónde va cada trabajo, leído de sus archivos.»? → A: it goes: the panel says it by itself
  and it is two lines (assumed).
- Q: Count of each folded section? → A: Checklist «3/7», Cambios and Otros cambios their number,
  Subagentes its number of entries (assumed).
- Q: What does «+N más» open? → A: the diff modal at the ninth file, with all of them in its list (assumed).
- Q: (phase 5) How? → A: reuse `FoldSection` (it already remembers its state) and CSS for the stages
  row; no new components except those that come out on their own (assumed). Lost: a generic
  «stepper» component (a single view uses it).

- Q: (spec reviewer) Gaps → A, all (assumed):
  - F20 is amended: Cambios lists per F31 and the total adds up all the files.
  - Construir made a button carries as text «Construir · ver N archivos», instead of its state.
  - The Checklist count is a new string, «{closed}/{total}», and `FoldSection.count` accepts text.
  - Checklist, Cambios and Subagentes start open.
  - «Recordado» is tested by unmounting and mounting again.
  - What is folded stays one click away: open the section.
  - The header sentence disappears (F29).
  - That no scroll is needed cannot be proved by jsdom: it is seen in the photo, and is named as a ceiling.

- Q: (photo) At 900 px Subagentes was cut off → A: Cambios rows on one line, «Leído de» to the
  `title` of «Ver checklist», which becomes a link next to Siguiente; target 900 px, not 1080 (assumed).

### Code per box (panel-c, 11 nov 2026)

- Segments by commits that mark boxes (assumed, 11 nov).
- Ampliar replaces the terminal in the centre, it does not open a window (assumed, 11 nov).
- Same 3 s poll (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| one segment per commit | it does not say which box each code closes: what Libretto brings |
| read which files each box touches from the plan text | the plan does not always say; commits do |
| a separate window for the large code | another window to manage; the centre is already there |

#### Decision log, answers as given (2026-11-11)
- Q: Which code belongs to which box? → A: the commits that mark boxes (`- [ ]` → `- [x]` in the checklist of
  `proposal.md`) cut the branch into segments: the code of a closed box is the diff between the commit that closed the
  previous one (or the base) and its own; that of the current box, the diff between the last commit that closed a box (or
  the base) and the working tree, uncommitted included. Never `.agents/` (assumed).
- Q: Several boxes in one commit? → A: they share a segment; each shows the same code (assumed).
- Q: Live how? → A: the same 3 s poll that «Cambios» (F22) uses today, for the current segment (assumed).
- Q: Steps? → A: six joined circles; done ones with ✓, the current one a ring that fills with closed boxes/total,
  pending ones with their number; name on hover; Spec and Plan are buttons (F13); below «{Etapa} · {c} de {t}
  casillas» (or only the stage without a checklist) and the «Spec» and «Plan» buttons of F32 (assumed).
- Q: What is removed? → A: the stages row of F29, the Checklist and Cambios sections (F20, F30, F31) and the modal of F21
  as main entry: «ver archivos» becomes «Ampliar». The large-branch warning (F25) stays as a line under
  the steps (assumed).
- Q: How many boxes in view? → A: all closed ones folded on their line (pressing opens its code), the current one
  open with its code, and of the pending ones the first 3 and «+{n} más» (assumed).
- Q: Ampliar? → A: «⤢ Ampliar» above each code and ⌘⇧D (menu Trabajo → Ampliar código) put that code in the
  centre, in place of the terminal, with its files on top (like F21's modal: list, diff, text only) and «Volver al
  terminal ⌘⇧D»; the panel keeps the steps. Escape also goes back (assumed).

- Q: Where do the steps go? → A: Pau: «me quedo con lo 6 tramos con nombre», above «WEB-3535 ◌ trabajando», in the
  centre (the C of `bocetos/pasos-arriba.html`); the panel starts with the boxes. Replaces the circles with a ring.
- Q: ⌘⇧D? → A: it is already «Dividir abajo»; expanding is ⌘⇧E (Trabajo → Ampliar código), free (assumed).
- Q: Ampliar in Todos, in focus or outside Trabajo? → A: only in Trabajo with «Uno» and a work selected; in focus
  too (assumed).
- Q: What identifies a box across commits? → A: its text; the index is the order in the current checklist. A
  box whose text changes counts as new from that commit (assumed).
- Q: A box marked without a commit? → A: it shows closed and shares the current segment (the uncommitted) (assumed).
- Q: No commits, no checklist, `tasks.md` or Aterrizado? → A: with no checklist there is no timeline (the segments
  are there, with their stage); `tasks.md` is read like the proposal (`readChecklist`); at Aterrizado there is no folder:
  no timeline (assumed).
- Q: A file outside the segment? → A: empty string, like `fileDiff` (assumed).
- Q: F21, F22, F26, F31? → A: F21: its modal becomes the large view (amended in F39); F22: the 3 s heartbeat
  asks for the timeline (amended in F38); F26: «Checklist» stops being something that opens (Spec and Plan remain); F31:
  with no «Cambios» section, it is withdrawn with F20 (assumed).
- Q: F25's total? → A: the timeline also returns the branch's total lines (as `listChanges` does today)
  (assumed).
- Q: Terminal on expand? → A: it is hidden, not unmounted; on return, focus goes back to the terminal; Escape in the
  large view does not reach xterm (assumed).

### Subagents as branches (subagent-branches, 11 nov 2026)

- All live subagents hang from the current box (assumed, 11 nov).
- Last action only on hover or focus (assumed, 11 nov).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| assign each subagent to its box | the hook does not know which box it works for |
| last action always visible | polling each subagent's log every second, for nothing |

#### Decision log, answers as given (2026-11-11)
- Q: Where? → A: under the current box of the timeline (F38), before its code; one branch per subagent
  with its description (or its type), its type, a dot that pulses while it works or «✓» when done, and its duration; the
  «Subagentes» section disappears (assumed).
- Q: Its last action? → A: on hover or on arriving by keyboard, the description is swapped for the last
  line of its log (F28), requested at that moment; with no log, the description stays (assumed).
- Q: Pressing? → A: opens F28's modal, as today (assumed).
- Q: No current box (no checklist or all closed)? → A: the branches hang from the «Cambio: …» line (assumed).

- Q: And QA, which also folds? → A: QA stays foldable until it has its screen (`qa-screen`); F30 speaks only
  of QA (assumed).
- Q: No Libretto change? → A: the branches hang from a «Subagentes» line at the top of the panel (assumed).
- Q: Accessible? → A: each branch carries in its accessible name «trabajando · {d}» or «terminado · {d}» (assumed).
- Q: «Once»? → A: one request each time the pointer or focus enters; if it arrives after leaving, it is
  ignored (assumed).
- Q: Which line? → A: the last non-empty line of F28's log without its prefix (`⏺ `, `⎿ `, `> `); if it is a
  thinking one, «Pensando…»; if the log is empty, the description (assumed).
- Q: Who owns what? → A: `FlowPanel` stays owner of the entries, the 1 s clock and the modal; it passes them to
  `Boxes`, which paints `Branches` inside the current box; `Subagents.tsx` keeps the modal and `duration()`
  and stops painting the section; the test «subagents show in the panel» is rewritten like F27's (assumed).

### Faster panel (fast-panel, 11 nov 2026)

- Spawning is expensive on the person's Mac (~125 ms): Atril counts processes; what does not change is kept in memory with a key that changes when it should.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| One long git process (`git cat-file --batch`) | more code and state; the cache removes most without it |
| Polling less often | new things would take longer to show; the cache does not delay them |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) Which segments are saved? → A: only those closed by a commit (with `to`); the open segment and those marked only in the working tree are always listed, with their uncommitted changes (assumed).
- Q: (cold review) Exactly which key? → A: folder, change, `baseCommit`, `HEAD`, and of the checklist file that is read (`proposal.md`, `tasks.md` or `plan.md`) its path, `mtimeMs` and size; two edits in the same millisecond with the same size remain an accepted risk (assumed).
- Q: (cold review) When is it emptied? → A: on closing or forgetting the work (`flow.forget`), and the cache never holds more than the open works (assumed).
- Q: (cold review) `useFlow.ts` → A: out: the saving is in main (assumed).
- Q: What is fixed? → A: the three measured causes: the box plan cached, a single tmux call per round, and less polling at rest (assumed).
- Q: With which key the plan cache? → A: folder, `HEAD`, change name and the checklist document's modification date; segments already closed by a commit never change (assumed).
- Q: How long to wait to batch file notices? → A: 200 ms (assumed).

### Diff without header (diff-header, 11 nov 2026)

- None new.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Removing them in main | the same text is used by others (drafts, copy); it is a decision about how it looks |

#### Decision log, answers as given (2026-11-11)
- Q: Also in «Ampliar»? → A: yes: there the file is also named above (assumed).
- Q: And the cut on the right? → A: there is already horizontal scroll (`overflow: auto`); macOS hides the bar until used. Not touched (assumed).

### Quiet panel (quiet-panel, 11 nov 2026)

- On the person's Mac each process is expensive: the panel only asks git when a file or a ref changed, or 30 s have passed.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Compare `git status --porcelain` every round | it is one process per round: exactly what is to be removed |
| Polling less (every 10 s) | new things would take longer to show; the watcher sees it at once |

#### Decision log, answers as given (2026-11-11)
- Q: (cold review) Which notices count? → A: a single rule for every work: any path of the work counts except those containing `/node_modules/` or inside a git folder; inside a git folder only `HEAD`, `index`, `packed-refs`, `refs/**` and `logs/**` count. For a worktree its folder, its git folder (`worktrees/<nombre>`) and the common one are watched; in your copy, the folder and its `.git` already inside (assumed).
- Q: (cold review) And if `git diff` itself rewrites `index`? → A: the version is read before computing and saved with the answer: its own rewrite costs at most one more computation, after which git leaves `index` alone (assumed).
- Q: (cold review) How many watchers? → A: they open when a work's boxes are requested, at most 4 at once; the fifth closes the one unused for longest. They close on closing or forgetting the work (assumed).
- Q: (cold review) The output of a build (`dist/`, `.next/`)? → A: it counts as a change; accepted risk: during that time the panel computes as today (assumed).
- Q: How is it known that nothing changed without launching git? → A: a file watcher (FSEvents, recursive `fs.watch`) over the work's folder and over the git folder of its branch (`HEAD`, `refs`, `logs`); any notice marks the work as changed (assumed).
- Q: And if the watcher misses a notice? → A: at most 30 s later it is computed again anyway (assumed).

### Panel never blank (flow-empty, 11 nov 2026)

- None new.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| An animated skeleton | more code for the same thing: one sentence is enough |

#### Decision log, answers as given (2026-11-11)
- Q: (while building) the flow's `null` is also an answer (review work) → A: `useFlow` gives `undefined` while waiting; only that shows «Leyendo…» (assumed).
- Q: What does the panel say with no boxes? → A: which step it is at and when the boxes appear; without a button, because there is nothing to fix (assumed).

### Responsive work layout (responsive-work-layout, 8 dic 2026)

- (2026-12-08, responsive-work-layout) F29 is amended rather than left to contradict W523: «six segments» holds from 1240 px up (assumed). If wrong: drop W523 and keep six segments at every width.

### Doc edit conflict (doc-edit-conflict, 9 dic 2026)

#### Alternatives that lost

- Comparing contents in main (send the loaded text along): more bytes per save for the same answer the mtime already gives.
- «Guardar el mío encima»: the audit asks never to overwrite; copying and pasting after a reload reaches the same end knowingly.

#### Decision log, answers as given (2026-12-09)
- Q: Does main already refuse the save? → A: yes: F16 compares the mtime the draft started from with the file's and writes nothing when they differ. What is missing is the window's side: it only shows a sentence («copia tu texto y vuelve a abrirlo») with no way to copy or reload, and nothing tells the person before they press Guardar. The change keeps the mtime check (no content comparison) (assumed: keep it simple, it already works).
- Q: How does the window tell a conflict from another refusal? → A: main answers `{ conflict: true }` instead of the sentence; F16 is amended (assumed: a typed answer, like the skills editor's `{ conflict, disk }` in K19).
- Q: A deleted file? → A: counts as a conflict too, as today (`!current`) (assumed).
- Q: Only on save, or as soon as the window knows? → A: both: when the documents reload (F14 already re-reads them within a second) and a file with an unsaved draft now has another mtime than the draft started from, the message shows straight away, so the person learns before typing more (assumed).
- Q: Can the person save over it anyway? → A: no: Guardar is off while the message shows; the way out is «Copiar mi texto» then «Volver a cargar» and paste. No «Save mine over it» (assumed: the audit asks never to overwrite; one fewer button).
- Q: What does «Copiar mi texto» do to the message? → A: it copies the draft to the clipboard and its label turns «Copiado»; the message and the text stay, the choice is still «Volver a cargar» or closing (assumed).
- Q: The old sentence's key? → A: removed from `i18n-es.ts` once nothing uses it (assumed).
- Q: (spec-reviewer) W ids in flow-status, whose criteria are all `F`? → A: W671+ as the brief asked, the next free range past the highest id in `.agents/specs` (W651) plus 20 so a concurrent change keeps its own; no `W67x` exists in any spec (assumed).
- Q: (spec-reviewer) What does the window do when the file is deleted? → A: its tab goes with the reload, but the editor keeps the draft on screen with the same Problem until «Volver a cargar», which then opens `proposal.md`; closing still asks about unsaved changes (W674, assumed).
- Q: (spec-reviewer) The Problem's «Ver detalle»? → A: none: there is no technical code to show (assumed).
- Q: (spec-reviewer) A clipboard write that fails, and «Copiado» across tabs? → A: a failed write leaves the label «Copiar mi texto» and throws nothing; «Copiado» belongs to the open file and resets on a tab change or a reload (assumed).
- Q: (spec-reviewer) Several `shall` on one proof? → A: kept, ceiling named: each criterion's test holds every clause of it, one assertion per clause.
- Q: (work-reviewer) A reload that finds no documents at all (the change folder gone) with a draft open? → A: the same as a deleted file: the draft and the Problem stay; W674 widened, proof extended (assumed).
- Q: (work-reviewer) Missing assertions for «no Ver detalle» and «Copiado» resetting? → A: added to W671's and W672's tests.

### Stopped looks stopped (stopped-looks-stopped, 9 dic 2026)

- (2026-12-09, stopped-looks-stopped) A cut subagent shows «cortado» with no duration (assumed).

### Rows and welcome (rows-and-welcome, 9 dic 2026)

- (2026-12-09, rows-and-welcome) Done boxes fold behind one button, folded by default, per panel mount (assumed).

### Assumed decisions (assumed-counter, 9 dic 2026)

- (2026-12-09, assumed-counter) An assumed decision is a `- Q:` line outside code fences with `(assumed)` after its arrow, read from the current change's `proposal.md` only (assumed).
- (2026-12-09, assumed-counter) «Vale» and a sent correction are stored in `ui.json` as `assumedOk["<change>\n<question>"] = true`; the repo is not touched (assumed).
- (2026-12-09, assumed-counter) «Corregir» does not edit the Decision log: it sends «Sobre «q»: a. Actualiza el Decision log y lo que dependa de ello.» through W204 and the agent rewrites it (assumed).
- (2026-12-09, assumed-counter) The section never folds (F30); each row unwraps on its own (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Parse in main and add an IPC | `flow.docs` already brings the text; a new IPC is surface for no gain |
| A separate `assumed.json` under ATRIL_HOME | `ui.json` already holds per-panel choices (F25) with a tested merge |
| Atril writing the answer into the Decision log | writes the repo while the agent may write it (F16's conflict); the brief sends it to the agent |
| A foldable section | F30 forbids it |

#### Decision log, answers as given (2026-12-09)
- Q: «Corregir escribe tu respuesta en el Decision log» (idea) or «sent to the agent» (brief)? → A: the agent writes it: Atril only sends the message; the repo is never written by this change (assumed, the brief is the newer word and keeps «Atril never edits while the agent may write», F16).
- Q: Which document is read? → A: the current change's `proposal.md` only, as `flow.docs` already returns it (the newest change folder, the one the panel shows); `spec-*.md` are not read (assumed: the Decision log lives in proposal.md by Libretto's layout). If wrong: parse every file of `docs.files`.
- Q: What is an assumed decision? → A: a line that, after optional leading spaces, starts `- Q:`, has an arrow `→` (or `->`) and holds `(assumed)` after the arrow; lines inside a ``` or ~~~ fence are ignored. Question = the text between `Q:` and the first arrow, trimmed; answer = the text after the arrow, without a leading `A:`, with every `(assumed)` and the spaces before it removed and spaces collapsed, trimmed (assumed). A `- Q:` line with no arrow, or with `(assumed)` only in the question, is not one.
- Q: The same question twice in one document? → A: one entry, with the answer of the last line (assumed: the later line is the newer answer; the key is change + question, so they could not be reviewed apart anyway).
- Q: Where is «reviewed» stored? → A: in `ui.json` under ATRIL_HOME, field `assumedOk: Record<string, true>`, key `<change>\n<question>`, merged key by key like `bigDismissed` (F25's precedent: a panel choice kept in `ui.json`); only `true` values with a non-empty string key survive (assumed). No new IPC. A change name repeated in two repos shares its marks: accepted.
- Q: Where does it sit, and folded? → A: in the Libretto tab, right under the «Cambio:» line, a section `.fassumed`: a plain title «N decisiones asumidas» («1 decisión asumida») that is not a button, then one row per unreviewed decision (assumed). F30 forbids foldable sections, so the section never folds; the list is always shown when there is something unreviewed, and the section is absent with none.
- Q: «One line each, expandable»? → A: each row's text «question → answer» is a button, one line with an ellipsis; pressing it shows the whole text wrapped (`aria-expanded` on that row only), pressing again goes back to one line (assumed). F30 is amended to say a decision row that unwraps is not a foldable section.
- Q: What does «Corregir» look like? → A: it opens, under that row, a one-line text field (label «Tu respuesta») with «Enviar» and «Cancelar»; Enter sends; Escape or «Cancelar» closes it; «Enviar» is disabled while the trimmed text is empty or a send is in flight; only one row's field is open at a time (assumed).
- Q: The message's exact text? → A: `Sobre «<question>»: <text>. Actualiza el Decision log y lo que dependa de ello.`, where `<text>` is the trimmed answer and the «.» after it is left out when the answer already ends in `.`, `!`, `?` or `…` (assumed). Spanish whatever the window's language: words for Claude, not the person (as F25's `SPLIT`).
- Q: After a correction is sent? → A: the row counts as reviewed (stored like «Vale») and folds away, and the section shows «Enviado al agente» until another action (assumed: the agent will rewrite the line; leaving it would ask twice). On failure the field keeps the text and a Problem says what happened, «Claude no ha recibido tu corrección.» and «Reintentar».
- Q: When is the list read again? → A: whenever the panel's `flow` prop is a new object: `useFlow` sets a fresh one on every `flow.onChange` event, and the change folder's watcher (F8) notifies on any write, a Decision log rewrite included; and when the workspace changes (assumed: no timer and no listener of its own).
- Q: (spec-reviewer) The last row corrected removes the section that should carry «Enviado al agente»? → A: the note wins: while it shows, the section stays, with only the note when no unreviewed decision is left (assumed).
- Q: (spec-reviewer) When does «Enviado al agente» go away? → A: on the next press of «Vale» or «Corregir» in the section, or when the selected work changes (the section is mounted per workspace); not on a re-read (assumed).
- Q: (spec-reviewer) A stopped work? → A: «Corregir» is disabled while the work is stopped (FlowPanel's `stopped`, W700): W204 would send nothing; «Vale» still works (assumed).
- Q: (spec-reviewer) `ui.set` rejects on «Vale»? → A: the row stays hidden for as long as the section lives; nothing is said; the next mount reads `ui.json` and shows it again if it was not stored (assumed: a lost mark costs one more «Vale»).
- Q: (spec-reviewer) F30's proof cannot fail on the exception? → A: W851's test also asserts that, with assumed rows shown, every `[aria-expanded]` in the panel is a `.fassumed` row button; F30's own proof is unchanged (assumed).
- Q: (spec-reviewer) W854 and its files sit under workspaces' `Governs:`? → A: the criterion stays in flow-status, as F25's `bigDismissed` did: the field exists for the panel (assumed). If wrong: W854 moves to a `spec-workspaces.md` with no change to its text.

### Casilla actual y lo que la cierra (current-box-closes, 9 dic 2026)

- 2026-12-09, Pau's brief: ids from W970; read from the proposal, or the specs for amended criteria; no `Closes:` → nothing extra.
- 2026-12-09: current box only; segment removed from the text; both hover and click (all assumed, Decision log).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| (B) the window reads the proposal | No file access in the window; a second parser drifting from `checklist.ts`. |
| (C) read specs for every box every poll | Only the current box shows it; the plan cache already bounds the cost. |
| Keep the `Closes:` segment in the box text | It would show twice. |
| Hover only | Not reachable by keyboard or touch. |

#### Decision log, answers as given (2026-12-09)
- Q: lane? → A: contract lane: new behaviour in a screen whose boxes F36 already specs; nobody could be sure what «Closes» parses to without writing it down (assumed).
- Q: how is a `Closes:` segment recognised? → A: the last segment of the box line, split on ` · `, that starts with `Closes:` and holds at least one id (so `… · Closes: W1 · waits on box 2` also counts: write-tasks allows either order); its ids are the tokens matching `^[A-Z]{1,3}\d+$` after splitting on commas and whitespace, in order, without repeats; everything else in the segment (prose, «(amended)») is ignored. A segment with no id is not a `Closes:` (the box keeps its text). Removing it takes one adjacent ` · ` with it: the one before it, or the one after when it is the first segment (assumed). If wrong: the id shape widens in one regex.
- Q: does the box text keep the segment? → A: no, when it had ids it is removed from the text main sends for every box (the line «Cierra…» replaces it); the matching key across commits stays the raw line, so F36's «matched by its text» holds for the raw line and its `text` field is the one amended (W977) (assumed).
- Q: which boxes show it? → A: the current box only, the one that already shows branches and code; closed and pending boxes stay one line (assumed).
- Q: where does the criterion's text come from? → A: first the same change's `proposal.md` (`## Verification criteria` or anywhere: a line `- **ID** …` and its indented continuation lines up to the next `- **`, heading or blank line); an id not there, from the first such block in `.agents/specs/*/spec.md` of the work's folder (amended ones live there, W76 in `workspaces`); else no text. Spec files are read in capability-name order. A criterion with a blank line inside is cut there, accepted (assumed).
- Q: what is shown of a block? → A: its text without the `Proof:` line and a leading «amended» label, whitespace collapsed first, then cut to 400 characters including the final «…» (assumed).
- Q: the shape sent? → A: `FlowBox.closes?: { id: string; text?: string }[]` (assumed).
- Q: second press on another id? → A: the note switches to that id; the same id hides it; ids are separated by «, » after a `Closes` label (assumed).
- Q: capability and ids? → A: the criteria land on flow-status with W ids (the repo's ids are global); `src/preload/**`, `i18n-es.ts` and `styles.css` are plumbing for the same feature, no other capability's behaviour changes (assumed).
- Q: hover or click? → A: both: the id is a button whose `title` is the text (hover) and whose press shows it as a note under the line, a second press hides it (assumed; keyboard and touch have no hover).
- Q: refresh? → A: the criteria are read with the plan, so they follow the plan cache's key (HEAD, checklist file mtime and size). An edit to a spec file, or to `proposal.md` while the checklist source is `tasks.md`, shows on the next commit or checklist change (assumed, accepted).
- Q: (phase 5 fork) which approach? → A: (A) a pure `closes.ts` in `src/main/flow/` parsing the line and the criteria, called by `boxes.ts` for the current box only, shipped as `FlowBox.closes`. Rejected below.
  - Rejected (B) the renderer reads the proposal itself: it has no file access, and a second parse would drift from `checklist.ts`'s rules.
  - Rejected (C) read the spec files for every box on every poll: the current box is the only one shown, and the plan cache already bounds the work.

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

- 2026-12-13: marker is `**ID** (amended…)`; test through the real script in a temp folder; line in the Libretto tab only (all assumed, Decision log).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `--self-test` flag in land.py | A second code path in a script that runs on import. |
| Show the line in both tabs | Actividad has its own empty state. |

#### Decision log, answers as given (2026-12-13)
- Q: lane? → A: contract lane: the amendment marker's exact shape is a contract (assumed).
- Q: why does W1000 (flow-status, whose criteria are F-numbered) carry a W id? → A: the repo's ids are global and Pau's brief says start at W1000; `current-box-closes` did the same (W970 on flow-status). `land.py` appends it to flow-status as is; F49/F50's text stays unchanged (assumed).
- Q: «no other line of the tab» and the subagent branches? → A: reading A: the tab body is that one line. `useSubagentView(null)` returns `view: null`, so no branches can exist with no work chosen; the early return drops nothing real (assumed, read in `Subagents.tsx`).
- Q: locale of the proof? → A: Spanish, like every test in `flowempty.test.ts` (the mock's default); the English key is the `t()` argument (assumed).
- Q: a prose mention whose id already exists in the capability? → A: it is a new criterion, so the existing `assert f'**{k}**' not in s` refuses it with «{k} already in {cap}» and a non-zero exit: an id clash is the author's error, not an amendment. Tested (assumed).
- Q: what is removed from an amended block? → A: only ` (amended…)` after the id, up to the first `)`: `- **W1** (amended) text` lands as `- **W1** text`. `(amended W661 (x))` reads to the first `)`; two spaces before the marker is prose. Both accepted (assumed).
- Q: which land.py lands this change? → A: the fixed one, run from this worktree (assumed).
- Q: what counts as an amendment? → A: the marker `(amended` directly after the bold id, as every landed amendment writes it (`- **W86** (amended) …`, `- **W660** (amended W661…)`): `^- \*\*ID\*\* \(amended[^)]*\)`. The word anywhere else in the first line, or on a later line, is prose (assumed). If wrong: the regex widens in one place.
- Q: how is the script checked? → A: a vitest file `scripts/land.test.ts`, like the other `scripts/*.test.ts`: it makes a temp folder with a small spec and change, runs `python3 <repo>/scripts/land.py` there (the script reads paths relative to its cwd) and reads the spec back. No `--self-test` mode: the script stays untouched apart from the regex (assumed).
- Q: capability of the land.py criterion? → A: `workspaces`, whose Governs already lists `scripts/cdp-drive.mjs`; this change adds `scripts/land.py scripts/land.test.ts` to that line, in the same commit, and the criterion goes in `spec-workspaces.md` (assumed).
- Q: where does the empty-panel text show? → A: in the Libretto tab only, when `workspaceId` is null; the Actividad tab keeps its own empty state. It is the same `empty` class as F49's line (assumed).
- Q: text? → A: English key «Here you will see the steps, the boxes and the code of the work you choose.», Spanish «Aquí verás los pasos, las casillas y el código del trabajo que elijas.» (assumed).
- Q: approach? → A: (A) the regex plus one early `return` in `LibrettoFlow`. Rejected: a `--self-test` flag (adds a code path to a script that otherwise runs on import); showing the line in every tab (Actividad has its own).

### Work report (work-report, 13 dic 2026)

- 2026-12-13: the report is built and copied in main from `readDocs`, `boxRanges` over `workBase` and `git log --first-parent --no-merges`; the window gets only whether it worked (assumed).
- 2026-12-13: «what was not built» is the proposal's `**Out:**` text as written (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Build the text in the window and write `navigator.clipboard` (as `DocModal`) | The window would need the commits and specs over new IPCs; PR #49 set the precedent of main building and copying. |
| Ask Claude to write the report | The ask forbids it and it spends quota. |
| A palette action that copies without showing the work | The palette closes on run, so «Copiado» would show nowhere. |
| A new «Informe» tab in the panel | A third tab for a one-shot export; the change line already names the subject. |

#### Decision log, answers as given (2026-12-13)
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

### Reviewer findings (reviewer-findings, 14 dic 2026)

- (2026-12-14, reviewer-findings) The review's findings are read from a `## Review findings` section of the current change's `proposal.md`, written by review-work, as `- fixed:|stopped:|not ours: <text>` lines or `Nothing found.` (assumed).
- (2026-12-14, reviewer-findings) The panel shows them read-only, under the assumed decisions, with no foldable part (F30) (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| The work-reviewer's subagent transcript | holds the reviewer's raw findings but not their state, which review-work decides after; matching the agent by type and its last text is brittle |
| `.agents/lessons.md` `6→7` entries | prose with no state field, shared by every change of the repo, and the parallel `lessons-view` change's ground |
| A JSON file beside `proposal.md` | a second file to keep in step; the change document is already read, watched and removed on landing |
| Parse in main and add an IPC | `flow.docs` already brings the text |

#### Decision log, answers as given (2026-12-14)
- Q: Which source? → A: a `## Review findings` section that review-work writes into the change's `proposal.md`, read through the existing `flow.docs` (assumed). The subagent transcript holds only the reviewer's raw verdict: the state (fixed, stopped, not ours) is decided afterwards by review-work's Step 4, so it is in no transcript; and `.agents/lessons.md` gets one `6→7` entry per finding but in free prose with no state field, is shared by every change of the repo, and is what the parallel `lessons-view` change reads. The change document is already read (W850's `flow.docs`), already watched (F8), and is per change.
- Q: What does review-work write? → A: one line per finding, in the order they came back, under `## Review findings` at the end of `proposal.md`: `- fixed: <finding> — <what was done>`, `- stopped: <finding> — <what failed>`, `- not ours: <finding> — <the decision it needs>`; the single line `Nothing found.` for a clean review (assumed). The three tags are review-work's own three outcomes (Step 4 and its Output). The section is written once the fix pass ends, rewritten whole, never appended across passes (assumed: there is one fix pass, no re-review).
- Q: How strict is the parser? → A: the section runs from a line `## Review findings` (trailing spaces allowed, exactly one space after `##`) to the next line starting `## ` or the end; inside a code fence (``` or ~~~, only the opening marker closes, as W850) no line counts, heading lines included; inside the section, a line that after optional leading spaces starts `- ` then `fixed:`, `stopped:` or `not ours:` (tag case-insensitive, any spaces between `not` and `ours`) is a finding; its text is the rest of the line with runs of spaces collapsed, trimmed; a finding with empty text and every other line is ignored; order kept, no dedupe (assumed). No section → nothing.
- Q: (spec-reviewer) What makes «nothing found»? → A: a section with no finding and a line that, trimmed, reads `Nothing found.` (case-insensitive); a section with neither is shown as nothing, like no section (assumed: words in another shape are not a clean review, and an unparsed line is not shown).
- Q: (spec-reviewer) Old-layout changes with no `proposal.md`, and a reviewer that never returned? → A: the skill writes the section only where `proposal.md` exists, the only file the panel reads; a reviewer that failed twice is written as a `- stopped:` line, since Step 2 already calls it a stopped item (assumed).
- Q: (spec-reviewer) How does W1103's test read the skill's example when fenced lines are ignored? → A: it takes the body of the fenced block in SKILL.md whose first line is `## Review findings`, without its fence lines, and parses that; the instruction's clauses are pinned as one sentence the test finds verbatim (assumed).
- Q: The tag in Spanish? → A: «arreglado», «parado», «no era nuestro» (the idea's words), a small label before the text (assumed).
- Q: Where in the panel? → A: in the Libretto tab, under the «Cambio:» line and after the assumed decisions (W851), a section `.ffindings` with a plain title (not a button) «{n} hallazgos del revisor» («1 hallazgo del revisor»), then one row per finding: the state label, then the text on one line with an ellipsis and its whole text in `title` (assumed). No button and no `aria-expanded` in it, so F30 holds unchanged.
- Q: A clean review? → A: the section shows only «El revisor no encontró nada» (assumed: «nothing found» is a statement, not an absence, review-work Step 3).
- Q: When is it read again? → A: as W851: whenever the panel's `flow` prop is a new object (any write in the change folder, F8) or the workspace changes (assumed).
- Q: Does Atril write the section? → A: never; it only reads (assumed, F16: Atril never edits while the agent may write).
- Q: Who governs the skill amendment? → A: `resources/**` is under workspaces' `Governs:`, so W1103 lives in `spec-workspaces.md`; its proof is in the renderer's test because only the renderer may import the parser (eslint boundary) (assumed).

### Red seen, green seen (red-green-seen, 16 dic 2026)

- 2026-12-16: a test's red and green are read from the work's transcripts (Bash `tool_use` + `tool_result`), not from hook events or the activity log (assumed).
- 2026-12-16: a new test is a test-named file added against W303's base or untracked, per file (assumed).
- 2026-12-16: three dots (red then green, only green, red not yet green) and no dot when no run named the file (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Hook `PostToolUse` / PR #47's `PostToolUseFailure` | `origin/main` has no failure event; neither carries output that names the file without writing it to disk (A1). |
| The activity log's `✗ … falló` | 60 chars of the command, no output, and it never fires on `origin/main`. |
| Per test case (`it` titles) | Runner-specific parsing of titles and nesting; the file is what the branch adds and what all runners print. |
| Re-read whole transcripts on each ask | Transcripts reach hundreds of MiB; cost already reads incrementally. |
| Treat a passing file line inside a failed run as green | Needs a pass marker per runner (`✓`, `PASS`, `.`); a run that passed whole is the plain evidence. |

#### Decision log, answers as given (2026-12-16)
- Q: lane? → A: contract lane: a listing rule, a parsing rule, a verdict rule, an IPC and a panel section (assumed).
- Q: which signal? → A: the transcripts, not the hook nor the activity log (assumed). The hook on `origin/main` never sees a failed Bash call (no `PostToolUseFailure`), and neither hook nor log keeps any output, so neither can name the failing file; capturing output in the hook would write test output to disk, against A1's «never file contents or command output». Main reads the transcripts in memory and keeps only test file paths.
- Q: what is a test run? → A: a Bash `tool_use` whose command, with every `'…'` and `"…"` string removed and cut into segments at `;`, `&`, `|` and newlines, has a segment whose first word (after any `NAME=value` words, compared by its last path segment so `./vendor/bin/phpunit` counts) is a runner (`vitest`, `jest`, `pytest`, `phpunit`, `mocha`, or `go` followed by `test`), or is a launcher (`npx`, `bunx`, `pnpm`, `npm`, `yarn`, `bun`, `uv`, `poetry`, `python`, `python3`) and the segment holds a runner word or the word `test` (assumed). `pnpm -s typecheck` is not one (`test` is not a word there); `npm run test:unit` and `python -m pytest` are; `git commit -m "add vitest case"` and `rg vitest src` are not (their first word is no runner nor launcher).
- Q: did a run fail? → A: its `tool_result` has `is_error: true` (assumed). A run with no result yet counts nothing, and neither does a result whose text starts with `Command running in background` (a background start, whose output Claude Code returns later through another tool, if at all) (assumed, from the shape in `src/main/agent.test.ts`).
- Q: a run's text? → A: the result's `content`: a string as is, or its `text` blocks joined by newlines; when that text holds `Full output saved to: <path>` and `<path>` lies inside `<main transcript without .jsonl>/tool-results/` and `lstat` calls it a regular file, its first 4 MiB are read instead (assumed). Without that, a whole-suite run (the gate) shows only a 2 KB preview, which rarely names the new file.
- Q: which files does a run name? → A: every token of the command and of the text (ANSI colour codes removed) made of `[A-Za-z0-9_@.+/-]` whose last path segment is a test file name (rule below); a token names a new file `F` when it equals `F`, ends with `/F` (an absolute path), or `F` ends with `/<token>` (a runner rooted in a sub-folder, or a bare file name) (assumed).
- Q: red for a file? → A: a failed run with a line of its text that names the file and, once that line's test-file tokens are removed, still carries the word `FAIL`, `FAILED` or `failed` or one of `✗`, `×`, `✕` (so `src/failed-login.test.ts` alone is no failure word) (vitest `FAIL  src/x.test.ts > …` and `❯ src/x.test.ts (3 tests | 1 failed)`, jest `FAIL src/x.test.ts`, pytest `FAILED tests/test_x.py::test_a`) (assumed).
- Q: green for a file? → A: a run that did not fail and names the file in its command or its text (assumed). A failed run that names the file only on lines without a failure word is neither red nor green for it: another file failed, and «this one passed» is read only from runs that passed whole.
- Q: the verdict? → A: the runs that are red or green for the file, in order of their result line's `timestamp` (a line without one takes the previous line's in that file; equal times keep reading order): `red-green` when the last is green and an earlier one was red; `green` when all are green; `red` when the last is red; nothing when there is none (assumed). The brief names two dots; a third, red-only, says «seen red, not green yet» instead of hiding a failing test, which is the evidence the idea is after (assumed).
- Q: what is a new test? → A: a file, per file and not per test case, that `git diff --name-only --no-renames --diff-filter=A <workBase>` (working tree against W303's base, committed or not) or `git ls-files --others --exclude-standard` lists, whose last segment matches a test file name: `.test.` or `.spec.` before its last extension, `_test.<ext>`, `test_*.py` (those three ignoring case), or `Test.php|java|kt|cs` (case-sensitive, the M10 xUnit rule) (assumed). A file under `tests/` that is not named as a test (a fixture) is not one. A test case added to a file that already existed is not tracked (limit).
- Q: which transcripts? → A: each `.jsonl` path in `$ATRIL_HOME/transcripts/<session>`, then each `.jsonl` in `<path without .jsonl>/subagents/`, as cost reads them (W93): Libretto's builders often run in subagents (assumed).
- Q: how much is read? → A: incrementally, like cost: per session, main keeps each file's offset (at a line's end), the Bash test calls still waiting for their result, and per run only `{ at, failed, names, red }` (test file paths); only bytes appended since the last ask are read; a file that shrank makes main forget that whole session (every file's offset and run) and read it again (assumed). Nothing is written to disk.
- Q: where does it show? → A: in the Libretto panel, from Construir on (F38's stages), after the boxes: a «Pruebas nuevas» section, one row per new test file (its file name, the path in `title`) with the dot before it; no section without new test files (assumed).
- Q: the dots? → A: `red-green` a dot half `--bad`, half `--ok`, named «Vista en rojo y luego en verde»; `green` a solid `--ok` dot, «Solo vista en verde»; `red` a solid `--bad` dot, «Vista en rojo, aún no en verde»; none: no dot, the row named «{file}: aún no se ha ejecutado» (assumed). `--ok` is a new token (a solid green; the palettes only had `--ok-bg` and `--ok-line`), defined in every palette block beside `--bad`.
- Q: when does it refresh? → A: the window asks again on each boxes answer (`useBoxes`'s `tick`, every 3 s), never twice at once (assumed); the git listing is reused through `quietly` while nothing in the work changed, and the transcript read only reads what was appended.
- Q: a failure? → A: a git listing that fails answers `{ error, detail }`, shown as a `Problem`: «No he podido leer las pruebas nuevas de este trabajo.», cant «Sus puntos rojo y verde no se ven hasta que se lean.», fix «Volver a intentar» (asks again), git's stderr under «Ver detalle» (assumed). The next answer replaces it: with files, the list; with no files or `null`, nothing (assumed). An unreadable or missing transcript is not a failure: it has no runs.
- Q: the same as M10's test files? → A: no, on purpose: M10 (mr) also counts any file under `test/`, `tests/`, `__tests__/`, which would list fixtures as tests here; W1120 names only test-named files (assumed).
- Q: where is the panel's condition? → A: the stage only (Construir, Terminado, Aterrizado), with or without a checklist: tests are often written before the checklist's boxes close, and `useBoxes` ticks in those stages whether or not there are boxes (assumed).
- Q: overlap with PR #47 (`agent-going-round`, unmerged)? → A: #47 registers `PostToolUseFailure` in the hook and keeps a failing-command streak in the state file. This change reads transcripts and touches neither the hook nor the state file, so it does not depend on #47 and #47 does not change its answer; the two only meet as lines in `src/main/index.ts`, `src/preload/api.ts`, `src/preload/i18n-es.ts` and `src/renderer/styles.css` (assumed).

- Q: (spec-reviewer) a background Bash start reads as a passing run? → A: no: a result starting `Command running in background` counts nothing (W1121).
- Q: (spec-reviewer) `git commit -m "vitest …"` or `rg vitest x.test.ts` as a test run? → A: no: quoted strings go, and the runner or launcher must be a segment's first word (W1121).
- Q: (spec-reviewer) `failed` inside a file name? → A: the line's test-file tokens are removed before looking for the failure word (W1122).
- Q: (spec-reviewer) a shrunk transcript forgets what? → A: the whole session, every file (W1124, Decision log, Approach agree).
- Q: (spec-reviewer) «only appended bytes» is not observable? → A: W1124 now names it: bytes overwritten in place before the offset do not change the answer.
- Q: (spec-reviewer) who answers `null`? → A: `tests(id, run)` in `redgreen.ts` resolves the work itself, so its test reaches it.
- Q: (spec-reviewer) stage or timeline? → A: the stage only, with or without a checklist (W1125).
- Q: (spec-reviewer) after an error, an empty answer? → A: nothing replaces the Problem (W1126).
- Q: (spec-reviewer) a timestamp-less line across asks? → A: each file keeps its last timestamp across asks (Approach).
- Q: (spec-reviewer) how is the photo seeded, and CLAUDE.md? → A: a real main reading a seeded temp `ATRIL_HOME`; a landing box holds CLAUDE.md.

- Q: (work-reviewer) a rejected `flow.tests` left `busy` set forever and showed nothing? → A: a rejection now ends the ask and shows the same Problem with the rejection as detail (W1126); seen red without the handler.
- Q: (work-reviewer) «Volver a intentar» ignored while a poll ask hangs? → A: the press always asks, and only the newest ask's answer shows (W1126); seen red with the press going through the busy guard.
- Q: (work-reviewer) a linked folder inside `tool-results/`? → A: refused: the real path must stay inside (W1121); seen red without the check.
- Q: (work-reviewer) error → `null`, Aterrizado and an unreadable transcript had no assertion? → A: added; all three green at once (the code already did it, the proof was missing).
- Q: (work-reviewer) `useBoxes` has the same rejection gap? → A: noted, not fixed here: F38 is another change's.

### Final QA blockers (qa-blockers, 16 dic 2026)

- (2026-12-16, qa-blockers) Sibling sections of the panel carry distinct key prefixes: `warn:`, `assumed:`, `findings:`, `tests:` (assumed).
- (2026-12-16, qa-blockers) An assumed decision shows its question and its answer whole, wrapping, never cut (assumed).

### Proof video (proof-video, 17 dic 2026)

- 2026-12-17: a «Demo» section is an ATX heading holding the word `Demo` or a `**Demo**` line, to the next heading of the same or higher level (assumed).
- 2026-12-17: a video link is a link, image, `src`/`href` or bare URL ending `.gif|.mp4|.mov|.webm`, or a GitHub `user-attachments/assets` URL (assumed).
- 2026-12-17: asked on selection and on «Volver a comprobar» only, never polled; the press lists the forges again (assumed).
- 2026-12-17: the line lives above the panel's tabs, in every flow state (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A badge in the MR screen's rows | The ask is about a work going to review; the work's panel is where its agent's output is judged. |
| Polling with the boxes tick | Each ask may list both forges (W174's 60-s cache) and reads the MR: a forge call every 3 s per open panel. |
| Any `.mp4` anywhere in the description | Pau asked for a «Demo» section; it also keeps a release note mentioning a file from counting. |
| A Markdown parser (remark) | A new dependency for one heading and a few link shapes. |

#### Decision log, answers as given (2026-12-17)
- Q: lane? → A: contract lane: a detection rule, an IPC, a panel section and a recording script (assumed).
- Q: which capability? → A: `flow-status` for the check and the panel line (its section lives in `LibrettoFlow`, its main code in `src/main/flow/proof.ts`); `workspaces` for `scripts/cdp-record.mjs` and `CLAUDE.md`, in `spec-workspaces.md`, as `cdp-drive.mjs` is there (assumed).
- Q: what is a «Demo» section? → A: an ATX heading (`#` to `######`) whose text holds the word `Demo` (any case), or a line that is only `**Demo**` (optionally with a trailing `:`); it runs to the next ATX heading of the same or a higher level (any ATX heading for the bold form) or the end (assumed). Libretto's `proof host` prints a «Demo» heading; GitHub and GitLab both render ATX headings.
- Q: what is a video link? → A: inside that section, a Markdown link or image target `](x)`, an HTML `src="x"`/`href="x"` (single or double quotes), or a bare `http(s)://` URL, whose path (before `?` or `#`) ends in `.gif`, `.mp4`, `.mov` or `.webm` (any case), or that is a `https://github.com/user-attachments/assets/<id>` URL (GitHub's drag-and-drop video has no extension) (assumed). Relative `/uploads/…/x.mp4` targets count: GitLab writes them so. A file name in prose (`see x.mp4`) does not.
- Q: which MR? → A: `mrFor(id)`'s, unchanged: open MRs in «Mías» only; no MR, nothing shown (assumed).
- Q: when is it asked? → A: when the work is selected and on «Volver a comprobar»; not on the 3-s tick, because each ask may list the forges and read the MR (assumed). An MR edited elsewhere shows its new state on the next selection or press.
- Q: where does the ask state live? → A: in `FlowPanel`, above the tabs, keyed by work: the line shows on both tabs and in every flow state (no change yet, `sin-libretto`, any stage), so switching tabs or stages does not ask again (assumed). A review session has no MR of its own: `mrFor` already answers `null`.
- Q: (spec-reviewer) an MR opened in the last minute answers `null` from W174's 60-s listing? → A: the ask on selection keeps W174's cache; «Volver a comprobar» lists again (`mrFor(id, true)`) (assumed). A `null` shows nothing and has no button: an MR opened while the work is selected shows on the next selection after the listing ages (limit).
- Q: (spec-reviewer) the word `Demo`? → A: `\bDemo\b`, ASCII word boundary, any case: `Demo:`, `Demo-video` and `🎬 Demo` count, `Demos` and `Demo_1` do not; Setext headings do not (limit) (assumed). The shape Libretto's `proof host` prints is the other change's; this rule accepts any heading holding the word.
- Q: (spec-reviewer) who governs the `index.ts`, preload and mockApi lines? → A: `workspaces`, as wiring only, as W1041 did; the behaviour is `flow-status`'s (assumed).
- Q: (work-reviewer) `CLAUDE.md` rewritten beyond the recipe? → A: yes, on purpose: `harness.test.ts` caps it at 7000 bytes, so the Photos and fake-`claude` rules and «Next» 3 were condensed to make room; no rule was dropped.
- Q: (work-reviewer) the dogfood video is not in the checkout? → A: it lives in `bocetos/novedades/` (local-only, gitignored), with its `ffprobe`; the real encode is proven there.
- Q: (work-reviewer) the `ATRIL_FAKE_QA_FORGE` wiring in `index.ts` has no test? → A: wiring only, like W1041's; the real-app video exercises it (MR 41's description read, then re-read after «Volver a comprobar»).
- Q: (coordinator) Libretto's payload? → A: `resources/libretto/skills/{record-work/forge.md,record-work/SKILL.md,build-and-check/SKILL.md,present-work/SKILL.md}` copied byte for byte from Libretto's `proof-video` branch; the `CLAUDE.md` section is named «Recording recipe», the words `build-and-check` points at.
- Q: what does the line say? → A: what «La MR no lleva vídeo de prueba», cant «Graba la app haciendo el cambio (o los tests y el lint en verde) y enlaza el gif o el mp4 bajo un título «Demo» en su descripción.», fix «Abrir en {forge} ↗» opening the MR, alt «Volver a comprobar» (assumed).
- Q: where in the panel? → A: superseded by the next-but-one answer: above the tabs (assumed).
- Q: a failure? → A: a `{ error, detail }` from main or a rejected ask: Problem with main's text (or «No he podido comprobar si la MR lleva vídeo de prueba.»), cant «El aviso del vídeo que falta no se ve hasta que se pueda leer.», «Volver a comprobar», detail folded (assumed).
- Q: the recorder? → A: `scripts/cdp-record.mjs` exports `launch()` (the safe launch done once, in code) and `record(page, out, drive)` (Page.startScreencast frames → ffmpeg concat with each frame's real duration → `<out>.mp4` and `<out>.gif`); a drive script imports both (assumed). A CLI wrapper is left out: each drive is its own few lines of Playwright.
- Q: does the recorder test run ffmpeg? → A: no: the unit tests cover the frame timing, the ffmpeg arguments and the fake shell; the real encode is proven by the dogfood video and its `ffprobe` (assumed). The repo has no CI and the recorder is a dev tool.

### Libretto payload synced by code (sync-libretto-payload, 22 dic 2026) (sync-libretto-payload, 21 dic 2026)

Label «aceptado» («accepted»), class `ff-accepted` (assumed, 21 Dec); W1101 amended rather than a new criterion beside it (after the cold read).

### What proved each done box (show-box-evidence, 22 dic 2026)

- (2026-12-22, show-box-evidence) The mutation score is shown as the document writes it, never judged by Atril (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Ask main for the evidence when a box is opened | One more request, and it hides what should be one glance away |
| Render it as Markdown | The text is an agent's; plain text is enough and safe |

#### Decision log, answers as given (2026-12-22)
- Q: where does it show? → A: in the panel's timeline, under each closed box, once «✓ n casillas hechas» is unfolded (assumed; if wrong, move it inside the box's own fold)
- Q: how much of it? → A: two lines at most for each of the two paragraphs while the box is folded, all of it when the box is open (assumed)
- Q: is the mutation score judged? → A: no: it is shown as written, with no colour, because the floor is the project's (assumed)
- Q: approach? → A: the checklist reader keeps the text beside each box and it travels in `FlowBox` (assumed). Rejected: a second read from the window when a box is opened: one more request for text main already holds

### The contract on the Jira task (spec-to-jira, 22 dic 2026)

- (2026-12-22, spec-to-jira) Atril writes the contract to Jira only when the person presses the button (assumed).
- (2026-12-22, spec-to-jira) One comment per work and change, found by the id kept in the work's record. Ceiling: a record that is lost, or a second Mac, posts a new one (assumed).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Post on approval, as the first note said | An outward write the person did not press |
| Write it in the task's description | It would overwrite the product owner's own words |
| Find the comment by its title | Extra requests, and it could edit another person's |

#### Decision log, answers as given (2026-12-22)
- Q: does it post by itself when the stop before code is approved? → A: no: the person presses a button. Other people read the task, so what is written there leaves when the person says so (assumed; if wrong, call the same function from the approval)
- Q: how is the comment found again? → A: its id is kept in the work's record, with the change it is for (assumed). Rejected: looking for it among the task's comments: more requests, and a guess
- Q: what goes in it? → A: the criteria without their `Proof:` lines, and the checklist: the task's readers do not open the repo's tests (assumed)
- Q: in which language? → A: the window's, like «Copiar informe»; the criteria go as written (assumed)
- Q: only after the stop before code is approved? → A: no: from the moment the change has criteria; the button is the approval to publish (assumed)
- Q: where is the button? → A: on the panel's «Cambio:» line, beside «Copiar informe», naming the task (assumed)

### Proof under Evidence (read-evidence, 23 dic 2026)

- The warning reads both headings, because MRs opened before Libretto v0.49.0 carry «Demo» and the guard still accepts it.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Count four evidences as the guard does | An MR with a video and three items would read «no lleva vídeo», which is false. |
| Write «Demo» again in Atril's copy of the skill | It would undo Libretto's rule in the copy, and MRs opened from a terminal would still warn. |

#### Decision log, answers as given (2026-12-23)
- Q: does an «Evidence» section need its four items for the warning to go? → A: no: the warning is about the video; the guard already refuses fewer than four before the MR exists (assumed; if wrong, W1130 counts items)
- Q: what does the warning's main button do? → A: it asks the work's agent, sending `/libretto:libretto-pr`, only on the press (assumed)
- Q: where does «Abrir en GitHub ↗» go? → A: out of the warning: the MR's page has it, and a warning has one fix and «Volver a comprobar» (assumed; if wrong, it comes back as a third button)
- Q: (spec-reviewer) which buttons does a failed send have, and what if the agent is gone? → A: one, «Volver a intentar», or «Volver a abrir» (W661's `ReplyProblem`) when it is gone (assumed)
- Q: (spec-reviewer) the proof-video outcome in the capability spec? → A: rewritten at landing: a proof section, «Evidence» or «Demo», and «pedírselo al agente» instead of opening the MR
- Q: bundle the open Libretto request (#97)? → A: no: only what is in Libretto's main is bundled (assumed)

### Finished work to review (to-review, 24 dic 2026)

- A landed change is read from the commit that deleted its folder, on the branch's own line.

### Who works for the agent (see-subagents, 25 dic 2026)

- One reader of a subagent: the «Subagentes» tab (W1526). The terminal-like modal is retired.

### Taking a message out of the conversation (chat-out, 26 dic 2026)

- The contract's own comment (F56) is never touched by this one.

### Atril at rest costs little (calm, 30 dic 2026)

- **Hidden, the panel asks nothing**, 2026-12-30: no notice comes from it.

### QA with the dock (dock-qa, 31 dic 2026)

None new.

## Task breakdown

- Checklist reader with Libretto's rule.
- Stage derivation.
- Watcher with debounce, pushing changes to the renderer.

## Verification criteria

Stages, in order: **Entrada · Spec · Plan · Construir · Terminado sin aterrizar ·
Aterrizado**.

- **F1** Where a change's the workspaces spec has no `## Verification criteria` heading, Atril
  shall show the stage Entrada.
  Proof: src/main/flow/stage.test.ts proposal without criteria is entrada
- **F2** Where it has `## Verification criteria` and no `## Approach`, Atril shall show Spec.
  Proof: src/main/flow/stage.test.ts criteria without approach is spec
- **F3** Where it has `## Approach` and its checklist holds no box, Atril shall show Plan.
  Proof: src/main/flow/stage.test.ts approach without boxes is plan
- **F4** Where its checklist holds at least one open box, Atril shall show Construir with
  closed / total and the first open box.
  Proof: src/main/flow/stage.test.ts open boxes is construir with counts
- **F5** Where every box is closed and the change folder still exists, Atril shall show
  Terminado sin aterrizar.
  Proof: src/main/flow/stage.test.ts all boxes closed is finished not landed
- **F6** Where the workspace has `.agents/`, no change folder, and commits ahead of its base
  commit, Atril shall show Aterrizado.
  Proof: src/main/flow/stage.test.ts no folder with commits ahead is landed
- **F7** The checklist reader shall ignore boxes inside a code fence, and in the workspaces spec
  boxes outside `## Checklist`.
  Proof: src/main/flow/checklist.test.ts fenced and out of section boxes do not count
- **F8** When a change's files change on disk, Atril shall update the stage within one
  second.
  Proof: src/main/flow/watch.test.ts file change updates the stage
- **F9** If a workspace has no `.agents/` directory, then Atril shall show "sin Libretto".
  Proof: src/main/flow/stage.test.ts no changes folder is sin libretto
- **F10** Where the workspace has `.agents/` but no change folder and no commits ahead of its
  base commit, Atril shall show Entrada.
  Proof: src/main/flow/stage.test.ts fresh workspace with agents dir is entrada
- **F11** When `.agents/` appears in a workspace that showed "sin Libretto", Atril shall show
  its stage within one second.
  Proof: src/main/flow/watch.test.ts agents dir appearing leaves sin libretto
- **F12** Where several change folders exist, Atril shall show the most recently modified one
  and list the others; a queued folder (W1160) is not a change folder for F1–F12, so a workspace whose only folders are queued reads as F6 or F10 say.
  Proof: src/main/flow/stage.test.ts several changes shows the latest and lists the rest
  Proof: src/main/flow/stage.test.ts a queued idea is not the work's change
### Flow documents (add-flow-documents, 9 nov 2026)

- **F13** When the person clicks the Spec or Plan step (F29), Atril shall open a modal over the app, outside the panel so that hiding the panel does not hide an edit under way, with
  the current change's `proposal.md` (and, for Spec, one more file tab per `spec-*.md`), with the cursor at that
  part's heading — Spec: the first level-2 heading; Plan: `## Approach`, found outside code fences as in F1–F7 — and
  each shall be a button only from its stage on: Spec from Spec, Plan from Plan; Escape or Cerrar shall close it,
  asking first when there are unsaved changes.
  Proof: src/renderer/flow/documents.test.ts stage opens what the agent wrote
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments on top of the panel
- **F14** While a document is open with no unsaved changes, it shall show the file's new
  text within one second of the agent changing it, even when the stage does not change.
  Proof: src/main/flow/document.test.ts an edit inside a stage still notifies
  Proof: src/renderer/flow/documents.test.ts document view follows the file live
- **F15** While the agent's known state is working, the editor shall be read-only and its status
  bar shall say «solo lectura · Claude está escribiendo»; otherwise the person shall type into it,
  its file tab shall show a dot while there are unsaved changes, and ⌘S or Guardar shall save the whole
  file; if the save is refused, the person's text shall stay in the editor with the reason shown
  above it.
  Proof: src/renderer/flow/documents.test.ts edit only while the agent waits
- **F16** If a save arrives while the agent's state read at that moment is working («Claude está
  escribiendo: no se ha guardado»), or names a change that is not a folder under
  `.agents/changes/` or a file other than `proposal.md` or `spec-<name>.md` directly in it («Ese
  archivo no se puede editar desde Atril»), then Atril shall write nothing and return that message; if the
  file is gone or its mtime differs from the one it was read with, Atril shall write nothing and return
  `{ conflict: true }`; otherwise it shall replace the file atomically.
  Proof: src/main/flow/document.test.ts save refuses unless it is safe
- **F17** The editor's colouring shall build headings, list markers, boxes, code and bold as
  React text nodes, so markup in the file (`<script>`, `<img onerror>`) shows as literal characters.
  Proof: src/renderer/flow/documents.test.ts markdown renders as text only

### File changes (add-file-changes, 9 nov 2026)

- **F18** The change list shall contain every file that differs from the workspace's base commit — committed, uncommitted, and untracked-but-not-ignored — each with its status (A, M or D; a rename as D of the old path and A of the new) and its added and removed line counts (0 and 0 for a binary file, tracked or untracked), and never another worktree that lives inside it.
  Proof: src/main/flow/changes.test.ts lists committed, uncommitted and untracked changes
  Proof: src/main/flow/changes.test.ts another worktree inside is not a changed file
- **F19** If the diff is asked for a path that is not in that workspace's change list, then Atril
  shall return no text without running any git command for that path.
  Proof: src/main/flow/changes.test.ts diff only for a listed file
- **F23** If a file's diff is longer than 1 MB (UTF-8 bytes), then Atril shall cut it at the last
  line break before 1 MB and end it with the line «Diff recortado a 1 MB».
  Proof: src/main/flow/changes.test.ts a huge diff is cut at 1 MB
- **F24** Atril shall pass every listed name to git as a literal path (no glob or `:(` magic), and
  shall count an untracked symbolic link as one line without opening its target.
  Proof: src/main/flow/changes.test.ts names are literal and links are not followed
- **F20** The Libretto panel shall show no «Cambios» section, no list of the branch's files and no «ver N
  archivos» button.
  Proof: src/renderer/flow/changes.test.ts the panel shows no list of changes
- **F21** A box's code shall be seen only in the panel (F38) and large in the centre (F39); no diff modal
  shall open from the panel.
  Proof: src/renderer/flow/boxes.test.ts the code can be seen large in the centre
- **F22** While the stage is Construir or later, Atril shall ask for the boxes (F36) every 3 seconds with the window in sight, not while it is hidden and at once on coming back,
  skipping a tick while the previous request has not answered, and keep a slower answer for the same workspace, box
  and file instead of dropping it.
  Proof: src/renderer/flow/boxes.test.ts the live diff shows even when it answers slower than the 3 s poll
  Proof: src/renderer/flow/boxes.test.ts hidden, nobody asks for the boxes
### Large branches (add-split-large-branch, 9 nov 2026)

- **F25** While the branch totals more than the hook's threshold (400) and the person has not chosen «Dejarla así» for that threshold, the top of the Libretto panel shall show a warning element (class `fbig`) reading «⚠ N líneas: rama grande (más de 400).» with «Separar en MRs encadenadas», which sends the agent «Separa esta rama en MRs encadenadas.» through the composer's path (W204), and «Dejarla así», which stores `bigDismissed[workspaceId] = k` in `ui.json` and hides the warning until the branch passes the next threshold.
  Proof: src/renderer/flow/changes.test.ts a large branch offers to split it from the warning
### Automatic or manual mode (add-auto-mode, 9 nov 2026)

- **F26** In an automatic workspace, Spec and Plan shall open read-only whatever the agent's state (an
  exception to F15; the large code view already is), with the status bar «solo lectura · modo automático» in place
  of F15's.
  Proof: src/renderer/flow/documents.test.ts automatic documents are read-only
### Subagents (add-subagents-view, 10 nov 2026)

- **F27** While the selected workspace has subagent entries, the panel shall show them as branches under
  the current box of the timeline (F38) — or under the «Cambio» line when there is no current box, or under a «Subagentes» line at the top of the panel when there is no change — newest
  `startedAt` first, each a button labelled with its description (or its type), its type when a description is
  shown, a live dot while it runs or «✓» when it ended, and «{d}» (F27's durations, refreshed every second while
  any runs), its accessible name ending in «trabajando · {d}» or «terminado · {d}»; while the workspace is stopped (W700), an entry with no `endedAt` shall show «✕» instead of the dot and «cortado» instead of «{d}», its accessible name ending in «cortado», and no clock shall refresh; no «Subagentes» section shall show. One test holds a case per clause.
  Proof: src/renderer/flow/subagents.test.ts subagents hang from the current box
  Proof: src/renderer/flow/subagents.test.ts a stopped work's subagents read cut off
### Subagent detail (add-subagent-detail, 10 nov 2026)

- **F28** When a subagent branch (F27) is pressed, the panel shall open the «Subagentes» tab on it (W1526, W1527), and no modal shall open.
  Proof: src/renderer/flow/subagents.test.ts a branch opens the subagents' tab
### Panel without scroll (fit-flow-panel, 10 nov 2026)

- **F29** While the selected workspace has a Libretto change, the Libretto panel shall show on top of either tab six segments for Entrada, Spec, Plan, Construir, Revisar and Aterrizar — done ones full, the current one filled closed/total of its checklist, pending ones empty — laid out as W523 says, with «{closed}/{total}» after the current name while building; Spec and Plan are buttons as F13 makes them; and while F25's total applies, its warning line at the top of the panel. The centre shall not show the steps.
  Proof: src/renderer/flow/panel.test.ts the steps show as six named segments on top of the panel
- **F30** The Libretto panel shall have no foldable sections.
  Proof: src/renderer/flow/subagents.test.ts the panel has no foldable sections
- **F31** The Libretto panel shall show no list of the branch's files and no «+{n} más» files button.
  Proof: src/renderer/flow/changes.test.ts the panel shows no list of changes
### Documents in view (show-doc-buttons, 10 nov 2026)

- **F32** The Spec and Plan steps (F29) shall be buttons named «Spec» and «Plan» with a document icon, each
  only from the stage F13 makes it a button on, opening the same document; the panel's «Cambio» line shall carry no
  document buttons: its only button is W1042's «Copiar informe».
  Proof: src/renderer/flow/panel.test.ts the documents read as buttons next to the change
### Live QA (add-qa-lab, 10 nov 2026)

- **F33** The Libretto panel shall show no QA section; QA lives in its own screen (W113).
  Proof: src/renderer/flow/qa.test.ts the panel shows no qa section
### Cost per work (cost-per-work, 10 nov 2026)

- **F34** The Libretto panel shall show no text with «$», «≈» or «tokens» for the selected workspace outside the «Subagentes» tab, which says how many each subagent used (W1526) and never money.
  Proof: src/renderer/flow/cost.test.ts the panel shows no cost
  Proof: src/renderer/chat/team.test.ts the tab tells one subagent whole
### Question card (ask-card, 10 nov 2026)

- **F35** While the flow state's `others` is not empty, the panel shall show «{n} cambios más en este repo» (n its
  length; «1 cambio más en este repo» for one) with a button «Ver en Libretto» that stores that workspace's repo as the Libretto repo (W104) and opens the
  Libretto screen, and no list of their names; with `others` empty, it shall show neither.
  Proof: src/renderer/flow/panel.test.ts other changes lead to Libretto

### Code per box (panel-c, 11 nov 2026)

- **F36** Main shall split a workspace's commits since its base by the commits that turn checklist boxes of its
  current change (proposal or `tasks.md`, as `readChecklist` finds it) from `[ ]` to `[x]`, returning per box its
  index in the current checklist, text, state (closed, current = the first open box, pending) and, for closed and
  current boxes, the files changed in its range with +/− counts and the closing commit's short id — closed: from the
  previous closing commit (or the base) to its own; current: from the last closing commit (or the base) to the working
  tree, uncommitted changes included — and the branch's total added plus removed lines; a box is matched across
  commits by its text; a box marked but not committed shows closed with the current range; boxes closed in one
  commit share its range; paths under `.agents/` are left out; with no change folder or no checklist it shall return
  no boxes. One test holds a case per clause.
  Proof: src/main/flow/boxes.test.ts each box gets the code that closed it
- **F37** When the window asks the diff of a box's file, main shall answer the diff of that file over that box's
  range as text, with F23's cut and F24's literal paths, and an empty string for a file outside the range.
  Proof: src/main/flow/boxes.test.ts a box's file diff covers only its range
- **F38** While the stage is Construir or later and there is a checklist, the panel shall show it as a timeline:
  when there are closed boxes, first one button «✓ {n} casillas hechas» («✓ 1 casilla hecha» for one), folded by default with `aria-expanded`, which when pressed shows the closed boxes under it — each a button, folded, that opens its files and diff — and when pressed again hides them; then the current box open with its files and the
  diff of its first file; the first 3 pending boxes greyed and «+{n} más» for the rest; the timeline asked again as
  F22 says while it shows. Ceiling: the fold's clauses (singular, plural, folded, open, folded again, absent with no closed box) are one test.
  Proof: src/renderer/flow/boxes.test.ts the checklist shows each box with its code
  Proof: src/renderer/flow/boxes.test.ts done boxes fold into one line
- **F39** When the person presses «⤢ Ampliar» on a box's code, the centre shall show that box's files and the chosen
  file's diff as text in place of the terminal, which stays mounted but hidden, with «Volver a la terminal ⌘⇧E»;
  pressing it shall bring the terminal back with its focus.
  Proof: src/renderer/flow/boxes.test.ts the code can be seen large in the centre
- **F40** Trabajo → Ampliar código (⌘⇧E) shall open the current box's code as F39 and, pressed again, close it;
  Escape in the large view shall close it and not reach the terminal; the menu item shall be disabled unless Trabajo
  shows «Uno» with a workspace selected.
  Proof: src/renderer/flow/boxes.test.ts the large code opens and closes from the menu and the keyboard

### Subagents as branches (subagent-branches, 11 nov 2026)

- **F41** Each time the pointer enters a branch or the branch takes focus (both together counting as one entry), the panel shall ask that subagent's log
  once and show its last non-empty line without its F28 prefix (`⏺ `, `⎿ `, `> `), or «Pensando…» for a thinking
  line, in place of the description until the pointer leaves or focus moves; an answer arriving after that is
  ignored; an empty log keeps the description.
  Proof: src/renderer/flow/subagents.test.ts a branch shows what its subagent did last

### Faster panel (fast-panel, 11 nov 2026)

- **F42** When `boxDiff` is asked for a file of a box closed by a commit and the plan key is unchanged since the last `boxRanges`, the flow shall run exactly two git commands: one reading `HEAD` and the file's diff over that range — no `log`, `show` or listing.
  Proof: src/main/flow/boxes.test.ts a closed box's diff costs two git commands once planned
- **F43** When `boxRanges` is asked again with the plan key unchanged, the flow shall run no `git log`, no `git show` and no listing of a range closed by a commit; the whole branch and every range without a commit are listed again, so an uncommitted edit shows on the next read.
  Proof: src/main/flow/boxes.test.ts a second read with nothing new reuses the closed ranges
  Proof: src/main/flow/boxes.test.ts an uncommitted edit shows on the next read
- **F44** When `HEAD`, the base commit, or the checklist file's path, mtime or size changes, the next `boxRanges` or `boxDiff` shall plan again; closing or forgetting a workspace drops its cached plans.
  Proof: src/main/flow/boxes.test.ts a new commit or checklist edit plans again

### Diff without header (diff-header, 11 nov 2026)

- **F45** The diff shown for a box's file, small or large, shall leave out git's header lines — `diff --git`, `index`, `new file mode`, `deleted file mode`, `similarity`, `rename from`/`rename to`, `---` and `+++` before the first `@@` — and keep every `@@`, added, removed and context line in order, coloured as added or removed even when it starts with `---` or `+++`; a diff with no hunk (a pure rename, a mode change, a binary file) keeps its informative lines.
  Proof: src/renderer/flow/difftext.test.ts a box diff starts at its first hunk

### Quiet panel (quiet-panel, 11 nov 2026)

- **F46** While no counted path (see the Decision log's rule) of the workspace has changed since the version read at the start of the last `boxRanges` answer for the same folder, base and change, and that answer is under 30 s old by the module's clock, `boxRanges` shall return that answer running no process.
  Proof: src/main/flow/quiet.test.ts nothing changed costs no process
  Proof: src/main/flow/quiet.test.ts an answer older than thirty seconds is computed again
- **F47** When a file of the workspace is written or a commit is made, a `boxRanges` asked one second later or more shall compute again and show it.
  Proof: src/main/flow/quiet.test.ts an edit or a commit is seen on the next read
- **F48** At most forty workspaces shall have a watcher open; one more, asked, shall take the place of the least recently asked only if that one has not been asked for 30 s, and else shall have none and compute on each ask; closing or forgetting a workspace shall close its watcher and drop its saved answer.
  Proof: src/main/flow/quiet.test.ts watchers are bounded and close with their work
  Proof: src/main/reads.test.ts past forty works only those without a watcher are computed again
### Panel never blank (flow-empty, 11 nov 2026)

- **F49** While a workspace is selected and its flow has not answered yet, the Libretto tab shall show «Leyendo el flujo de este trabajo…».
  Proof: src/renderer/flow/flowempty.test.ts the panel says it is reading
- **F50** While the stage is `intake`, `spec` or `plan`, or it is `build` with no boxes, the Libretto tab shall show, under the change line, «Aún no hay casillas: salen cuando el plan tenga su checklist.»; at `intake` with no change it shall say «Este trabajo aún no tiene cambio de Libretto: lo crea el primer paso.»; and when main answers no flow at all (a review session) and there are no subagents, «Este trabajo no sigue el flujo de Libretto.».
  Proof: src/renderer/flow/flowempty.test.ts before the checklist the panel says why there are no boxes
- **F59** While the stage is `landed`, the Libretto tab shall say «Este trabajo no tiene ningún cambio de Libretto abierto. Lo que ha tocado está en «Código».»
  Proof: src/renderer/flow/flowempty.test.ts a work whose change has landed says where to look

### Fewer go-on cards (fewer-go-on-cards, 26 nov 2026)

- **F51** While the agent's state is `done`, the document editor's status bar shall say «✎ editable · Claude ha terminado».
  Proof: src/renderer/flow/documents.test.ts a done agent's document is editable

### Doc edit conflict (doc-edit-conflict, 9 dic 2026)

- **W671** When a save of the open file is answered `{ conflict: true }`, or the documents reload while that file has unsaved changes and its mtime is no longer the one the draft started from, the document modal shall show above the editor a Problem «El archivo ha cambiado en el disco mientras editabas.» with «Guardar ahora pisaría esa versión, así que no se guarda hasta que elijas. Tu texto sigue aquí.» and the buttons «Copiar mi texto» and «Volver a cargar», and no «Ver detalle»; while it shows, the editor shall keep the person's text, Guardar shall be disabled and ⌘S shall call no save.
  Proof: src/renderer/flow/documents.test.ts a file changed on disk is never overwritten
- **W672** When the person presses «Copiar mi texto», Atril shall write the editor's text to the clipboard and the button shall read «Copiado» until the open file changes or a reload, with the message and the text left as they were; if the write fails, the label shall stay «Copiar mi texto» and nothing shall throw.
  Proof: src/renderer/flow/documents.test.ts copy my text keeps the conflict open
- **W673** When the person presses «Volver a cargar», Atril shall drop that file's unsaved text, read the documents again and show the file as it is on disk, with the message gone; a later edit and save shall send the mtime just read.
  Proof: src/renderer/flow/documents.test.ts reload shows the file on disk
- **W674** When the documents reload without a file that has unsaved changes open in the editor, or with no documents at all, the editor shall keep the person's text with W671's Problem and Guardar disabled; «Volver a cargar» shall then drop that text and open `proposal.md`.
  Proof: src/renderer/flow/documents.test.ts a file deleted on disk keeps the text

Each test holds every clause of its criterion, one assertion per clause (the ceiling of joining them). The failed clipboard write of W672 is shown by the code (`then(…, () => undefined)`), not by a test (ceiling named).

Saving with nothing changed on disk stays F15 as it is, under its own proof (`edit only while the agent waits`).

### Assumed decisions (assumed-counter, 9 dic 2026)

- **W850** Atril shall read as an assumed decision each line of the current change's `proposal.md` that, after optional leading spaces, starts with `- Q:`, contains an arrow `→` or `->`, and holds `(assumed)` after that arrow, and no line inside a code fence opened by ``` or ~~~ (only the marker that opened a fence closes it); its question shall be the text between `Q:` and the first arrow, trimmed, and its answer the text after that arrow without a leading `A:`, with each `(assumed)` and the spaces before it removed and runs of spaces collapsed, trimmed; when two lines have the same question, only the last line's answer shall be kept, at the first line's position. One test holds a case per clause (fence, no arrow, `(assumed)` only in the question, `->`, leading spaces, a repeated question).
  Proof: src/renderer/flow/assumed.test.ts the decision log is parsed for assumed answers
- **W851** While the selected work's current change has at least one assumed decision (W850) not marked reviewed for that change, the Libretto tab shall show under the «Cambio:» line a section with class `fassumed` whose title, not a button, reads «{n} decisiones asumidas» («1 decisión asumida») with n the unreviewed count, followed by one row per unreviewed decision holding its whole question (`.fa-q`), then its whole answer on its own line (`.fa-a`, «→ {answer}»), both wrapping and never cut with an ellipsis, then «Vale» and «Corregir»; with none unreviewed and no «Enviado al agente» note (W853) showing, the section shall be absent; the section shall hold no `[aria-expanded]`. One test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts the panel counts and lists the unreviewed assumed decisions
- **W852** When the person presses «Vale» on a decision's row, the window shall store `assumedOk["<change>\n<question>"] = true` through `ui.set`, the row shall leave the list and the count shall drop by one; on the next read of the panel a decision so marked shall not be shown, while the same question under another change name still is. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts Vale marks a decision reviewed outside the repo
- **W853** When the person presses «Corregir» on a decision's row (disabled while the work is stopped), the row shall open a text field labelled «Tu respuesta» with «Enviar» (disabled while the trimmed text is empty) and «Cancelar»; «Enviar» or Enter shall send through `status.compose` (W204) the text «Sobre «{question}»: {answer}. Actualiza el Decision log y lo que dependa de ello.» with the trimmed answer and no «.» added after an answer ending in `.`, `!`, `?` or `…`; on success the decision shall be stored as reviewed (W852) and leave the list and the section shall show «Enviado al agente» (with no title when no decision is left) until the next «Vale» or «Corregir» press or another work is selected; on failure the field shall keep its text and show a Problem with the error, «Claude no ha recibido tu corrección.» and «Reintentar»; «Cancelar» or Escape shall close the field sending nothing. One test holds a case per clause.
  Proof: src/renderer/flow/assumed.test.ts Corregir sends the answer to the agent
  Proof: src/renderer/flow/assumed.test.ts a failed correction keeps its text and the note leaves with the work
- **W854** `ui.json` shall keep `assumedOk` as a map of non-empty string keys to `true`, merging each patch key by key with what is stored and dropping any other value.
  Proof: src/main/ui.test.ts remembers reviewed assumed decisions key by key

### Casilla actual y lo que la cierra (current-box-closes, 9 dic 2026)

- **W970** When the last segment of a checklist box's line, split on ` · `, starts with `Closes:` and holds at least one criterion id (a token matching `^[A-Z]{1,3}\d+$` after splitting on commas and whitespace), main shall send the box's `closes` as `{ id, text? }[]` in that order without repeats when it is the current box. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/closes.test.ts the Closes segment gives its ids
- **W971** If a box line has no `Closes:` segment, or its segment holds no id (empty, prose only), main shall send the text unchanged, and a box that is closed or pending shall carry no `closes`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/closes.test.ts a line without usable ids stays as it was
- **W977** When a box line's `Closes:` segment held at least one id, main shall send that box's text, whichever its state, without the segment and without one adjacent ` · ` (the one before it, or after it when it is the first segment).
  Proof: src/main/flow/closes.test.ts the Closes segment leaves the text
- **W972** When the current box has ids, main shall give each one the text of its criterion block in the same change's `proposal.md`: from its `- **ID**` line to the next `- **` line, heading or blank line, without the `Proof:` line and a leading «amended» label, whitespace collapsed and cut to 400 characters including the final «…».
  Proof: src/main/flow/boxes.test.ts the current box's ids carry their criteria from the proposal
- **W973** When an id of the current box is not defined in the change's `proposal.md`, main shall take the first `- **ID**` block of the work's `.agents/specs/*/spec.md` files in capability-name order, and when no file defines it, shall send the id with no text; a missing or unreadable `.agents/specs` is the same as no definition.
  Proof: src/main/flow/boxes.test.ts an id outside the proposal is read from the specs or left without text
- **W974** When the checklist document changes (its modification date or size), the next read of the boxes shall carry the new ids and criterion texts, and while it did not change, the criteria are not read again, observed as an uncommitted edit of a spec file's criterion not showing. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/boxes.test.ts criteria follow the checklist's key
- **W975** While the current box has ids, the right panel shall show under its text «Cierra {ids}» (English «Closes {ids}»), each id a button whose `title` is its criterion's text; the ids are separated by «, »; pressing a button shall show that text under the line (replacing another id's note), pressing it again hide it; an id with no text shall be plain text and no button.
  Proof: src/renderer/flow/boxes.test.ts the current box says what it closes
- **W976** While the current box has no `closes`, and for every closed and pending box, the panel shall draw no «Cierra» line and no note.
  Proof: src/renderer/flow/boxes.test.ts a box without Closes draws nothing extra

### Land and empty panel (land-fix-empty-panel, 13 dic 2026)

- **W1000** While no workspace is selected, the Libretto tab shall show «Aquí verás los pasos, las casillas y el código del trabajo que elijas.» and nothing else (no «Leyendo…», no «no sigue el flujo»); with a workspace selected the line is not shown. Ceiling: one test holds a case per clause: `workspaces: []`, then a list with one work, unselected, then that work selected.
  Proof: src/renderer/flow/flowempty.test.ts with no work chosen the panel says what will appear

### Work report (work-report, 13 dic 2026)

- **W1040** `reportText` shall return Markdown with, in this order:
  (a) `## Work report: {change}` («Informe del trabajo: {change}»);
  (b) `### What it set out to do` («Qué se proponía») followed by the body of the proposal's `## Outcomes` section as written, then the line `**Criteria**` («Criterios») and one top-level bullet per criterion of `proposal.md` and then of each `spec-*.md` in name order. A criterion starts at a line that begins `- **<capital letters><digits>**` inside that document's `## Verification criteria` section; it ends before the next such line, a blank line, a line starting `#`, or the section's end; each following line that, trimmed, starts with `Proof` and a colon becomes a nested bullet, the same text after `  - `, under it, and every other line is joined to its text with one space, trimmed;
  (c) `### What was done` («Qué se hizo») followed by one bullet `- <text>` per closed box in checklist order, with `` — `<commit>` `` after it only when it has a closing commit; with boxes and none closed, «No box is closed yet.» («Aún no hay ninguna casilla cerrada.»);
  (d) `### Still open` («Qué falta») followed by one bullet `- [ ] <text>` per box whose state is not `closed` (`current` and `pending`, the panel's boxes, F36), in checklist order; with every box closed, «Nothing: every box is closed.» («Nada: todas las casillas están cerradas.»);
  with no boxes at all, (c) and (d) each read «The change has no checklist yet.» («El cambio aún no tiene casillas.»);
  (e) `### Evidence` («Evidencia»), written exactly as
  ```
  - Boxes closed: 1 of 2
  - Commits (2)
    - `abc1234` feat: one
    - `def5678` fix: two
  ```
  where `{closed} of {total}` («{closed} de {total}», «Casillas cerradas») counts the closed boxes and all the boxes, with no boxes the first bullet reads `- Boxes closed: 0 of 0`; no box is listed under Evidence any more (they are in (c) and (d)); and with no commits the second bullet reads `- No commits yet.` («Aún no hay commits.»);
  (f) `### What was not built` («Qué no se hizo») followed by the text of the proposal's `## Scope boundaries` section from just after its first `**Out:**` (anywhere in a line) to the section's end, trimmed.
  Sections are cut at `## ` lines outside ``` fences; lines inside a fence are never read as a criterion. A part the documents lack (no `proposal.md`, no Outcomes, no criterion, no `**Out:**`) reads «The change document does not say.» («El documento del cambio no lo dice.») in its place. The fixed texts follow main's language (`t()`). Ceiling: one test holds a case per clause, in English and in Spanish.
  Proof: src/main/flow/report.test.ts the report holds what was done, its evidence and what was left out
  Proof: src/main/flow/report.test.ts a change document without sections says so
  Proof: src/main/flow/report.test.ts the report tells closed boxes from open ones
- **W1041** When the window calls `flow.report(workspaceId)`, main shall find that work as the flow panel does (`flowWorkspace`: a review session is not one), take its newest change folder (the panel's «Cambio:»), build W1040 from that folder's `proposal.md` and `spec-*.md`, its boxes as the panel reads them over W303's base, and the work's own commits — `git log --first-parent --no-merges --reverse` from that base to `HEAD`, so commits brought in by merging the base branch are left out — each as its sha cut to 7 characters and its subject; write it to the clipboard and answer `{ copied: true }`; the window never receives the text. It shall answer `{ error: «I could not copy the report.» («No he podido copiar el informe.»), detail }` and not write the clipboard when the work is not found (detail «no work <id>»), it has no change folder (detail «no change in .agents/changes»), `git log` exits non-zero (detail its stderr, trimmed), or reading or writing throws (detail the message). It runs only `git` (no `claude`), sends nothing to the agent and leaves the work's tree as it was (`git status --porcelain` unchanged). The handler lives in `src/main/index.ts` (workspaces' `Governs:`) as wiring only, as W854's field did for the panel (assumed). Ceiling: one test holds a case per clause.
  Proof: src/main/flow/report.test.ts copying writes the clipboard and answers only whether it worked
  Proof: src/main/flow/report.test.ts a copy that cannot be made says why and leaves the clipboard alone
- **W1042** While the Libretto tab shows the «Cambio: <name>» line of a work, that line shall carry a «Copiar informe» button («Copy report») at its right. Pressing it calls `flow.report` for that work once and disables the button until the answer, clearing the previous answer; `{ copied: true }` shows «Copiado» as a `role=status` beside the button until the next press or another work; an error shows, as its own block directly after the «Cambio:» line and before W851's section, a `Problem` with the error as its title, «Tu portapapeles sigue como estaba.» («Your clipboard is as it was.»), «Volver a intentar» that asks again, and the detail folded under «Ver detalle»; a rejected call shows the same `Problem` with «No he podido copiar el informe.» and the rejection's own words as the detail. Selecting another work clears the answer and enables the button, and an answer that arrives for a work no longer selected is dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/report.test.ts the panel copies the report and says so
  Proof: src/renderer/flow/report.test.ts a report that cannot be copied shows a problem with the detail folded

### Reviewer findings (reviewer-findings, 14 dic 2026)

- **W1100** Atril shall read the review findings of the current change's `proposal.md` from the section opened by a line `## Review findings` (trailing spaces allowed) and ended by the next line starting `## ` or the end of the text, where no line inside a code fence opened by ``` or ~~~ counts, heading lines included (only the marker that opened a fence closes it): each line of the section that after optional leading spaces starts with `- ` followed by the tag `fixed:`, `stopped:`, `not ours:` or `accepted:` (case-insensitive, one or more spaces between `not` and `ours`) shall be a finding with that state and as text the rest of the line with runs of spaces collapsed, trimmed; a finding with empty text and any other line shall be ignored; findings keep their order and repeats; when the section holds no finding but a line that, trimmed, reads `Nothing found.` (case-insensitive), the result shall be «nothing found»; with no section, or a section with neither, the result shall be none. One test holds a case per clause (no section, a fenced heading, each tag, case, `not  ours`, a fenced finding, a line after the next `## `, an untagged line, empty text, order and a repeat, `Nothing found.`, a section with neither).
  Proof: src/renderer/flow/findings.test.ts the review findings section is parsed
- **W1101** While the selected work's current change has at least one review finding (W1100), the Libretto tab shall show, under the «Cambio:» line and after the assumed decisions section (W851) when it shows, a section with class `ffindings` whose title, not a button, reads «{n} hallazgos del revisor» («1 hallazgo del revisor»), followed by one row per finding in order holding a state label «arreglado», «parado», «no era nuestro» or «aceptado» (English «fixed», «stopped», «wasn't ours», «accepted»; class `ff-fixed`, `ff-stopped`, `ff-notours` or `ff-accepted`) and the finding's whole text, wrapping onto as many lines as it needs and never cut with an ellipsis, with the whole text in its `title`; the section shall hold no button and no `[aria-expanded]`; when W1100's result is none it shall be absent; when the flow watcher announces a rewrite of the document, the rows shall follow the new text. One test holds a case per clause (title plural and singular, placement after `.fassumed` and after the «Cambio:» line, the four labels and classes, `title`, wrapping, no button, absence, a rewrite).
  Proof: src/renderer/flow/findings.test.ts the panel lists the review findings with their state
- **W1102** While W1100's result for the current change is «nothing found», the `ffindings` section shall show only «El revisor no encontró nada».
  Proof: src/renderer/flow/findings.test.ts a clean review says the reviewer found nothing

### Red seen, green seen (red-green-seen, 16 dic 2026)

- **W1120** When asked for a work's new tests, main shall list the repo-relative paths that `git diff --name-only --no-renames --diff-filter=A <base>` (W303's base against the working tree) or `git ls-files --others --exclude-standard` print in the work's folder, keep those whose last segment has `.test.` or `.spec.` before its last extension, ends `_test.<ext>`, or starts `test_` and ends `.py` (all three ignoring case), or ends `Test.php`, `Test.java`, `Test.kt` or `Test.cs` (case-sensitive), and answer them once each, sorted by `localeCompare`; a file added and deleted again, a modified test file and a non-test file under `tests/` are not listed. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts new tests are the test files added since the base
- **W1121** A test run shall be an assistant `tool_use` block named `Bash` whose `input.command`, with `'…'` and `"…"` strings removed and cut at `;`, `&`, `|` and newlines, has a segment whose first word after any `NAME=value` words, by its last path segment, is `vitest`, `jest`, `pytest`, `phpunit`, `mocha`, or `go` followed by `test`, or is `npx`, `bunx`, `pnpm`, `npm`, `yarn`, `bun`, `uv`, `poetry`, `python` or `python3` with one of those runner words or the word `test` later in the segment, paired with the `tool_result` of the same `tool_use_id` in the same file whose text does not start with `Command running in background`; it failed when that result has `is_error: true`; its text is the result's `content` (a string, or its `text` blocks joined by newlines), replaced by the first 4 MiB (4 194 304 bytes) of the file named after `Full output saved to: ` when that file lies inside `<main transcript without .jsonl>/tool-results/`, `lstat` calls it a regular file, and its real path (links resolved) lies inside that folder's real path. Runs are read from each `.jsonl` listed in `$ATRIL_HOME/transcripts/<session>` and each `.jsonl` in its `subagents/` folder; any other tool, a non-test command (`rg vitest x.test.ts`, `git commit -m "vitest x.test.ts"`), a background start, a result with no matching call, and a saved-output path outside that folder, that is a link, or that passes through a linked folder count nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts a test run is a bash test command and its result
- **W1122** A run shall name a new file `F` when a token of its command or its text (ANSI `ESC[…m` codes removed), a maximal run of `[A-Za-z0-9_@.+/-]`, equals `F`, ends with `/F`, or is such that `F` ends with `/<token>`. A run shall be red for `F` when it failed and a line of its text names `F` and, with that line's tokens that are test file names removed, holds the word `FAIL`, `FAILED` or `failed` or the sign `✗`, `×` or `✕`; green for `F` when it did not fail and its command or text names `F`; a failed run that names `F` only on lines with none of those words is neither. Ceiling: one test holds a case per clause, with vitest, jest and pytest output and a file named `failed-login.test.ts`.
  Proof: src/main/flow/redgreen.test.ts a run is red or green for the files it names
- **W1123** For each new file, main shall order the runs that are red or green for it by their result line's `timestamp` (a line without one takes the last timestamp read before it in the same file, across asks; equal times keep the order read) and answer `red-green` when the last is green and an earlier one is red, `green` when every one is green, `red` when the last is red, and `null` when there is none. Ceiling: one test holds a case per verdict, one with runs from a subagent's transcript between the main transcript's.
  Proof: src/main/flow/redgreen.test.ts the verdict is the order of red and green
- **W1124** `flow.tests(workspaceId)` (`atril:flow:tests`, handled by `redgreen.ts`'s `tests(id, run)`) shall answer `{ files: [{ path, seen }] }` for a work in the flow (`flowWorkspace`, base by W303's `workBase`), `null` for an unknown id or a review, and `{ error, detail }` when a git listing exits non-zero, with `error` «No he podido leer las pruebas nuevas de este trabajo.» and `detail` git's stderr; a missing or unreadable transcript, or none listed, gives every file `seen: null`. On a second ask main shall read only the bytes appended to each transcript since the first: bytes before that point overwritten in place (same size) do not change the answer, while appended runs do; a transcript that shrank makes main forget every run of that session and read all its files again from the start. Main shall write nothing under `$ATRIL_HOME`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/redgreen.test.ts the answer reads only what was appended
- **W1125** While the stage is Construir, Terminado or Aterrizado, with or without a checklist, when `flow.tests` answers at least one file, the Libretto panel shall show after the boxes a section named «Pruebas nuevas» with one row per file in the answer's order: its last path segment, the whole path as `title`, and before it a dot `.rg.both` named «Vista en rojo y luego en verde» for `red-green`, `.rg.green` «Solo vista en verde» for `green`, `.rg.red` «Vista en rojo, aún no en verde» for `red`, and no dot with the row named «{file}: aún no se ha ejecutado» for `null`; `.rg.both` is half `--bad` and half `--ok`, `.rg.green` `--ok`, `.rg.red` `--bad`, and `--ok` is defined in `:root`, `[data-theme='dark']` and both Grafito blocks. With no files, a `null` answer, or in an earlier stage, there is no section. The window shall ask again on each boxes answer (F38's 3-s `tick`) and never while an ask is pending. Ceiling: one test holds a case per clause; the colours are read from `styles.css`.
  Proof: src/renderer/flow/newtests.test.ts new tests show a dot per verdict
  Proof: src/renderer/flow/newtests.test.ts there is no section without files, outside the flow or before construir
- **W1126** An `{ error, detail }` answer, or an ask that rejects (then with «No he podido leer las pruebas nuevas de este trabajo.» and the rejection's text as `detail`), shall show in that section's place a `Problem` with main's text, «Sus puntos rojo y verde no se ven hasta que se lean.», «Volver a intentar», which asks main again at once even while a poll's ask is pending (only the newest ask's answer shows), and `detail` under «Ver detalle»; the next answer replaces it: with files, by the list; with no files or `null`, by nothing. While a list is on screen, an error or a rejection shall leave it there. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/newtests.test.ts a failed listing shows a problem that retries
  Proof: src/renderer/flow/newtests.test.ts an error then a null answer leaves nothing, and a rejected ask is a problem
  Proof: src/renderer/flow/newtests.test.ts volver a intentar asks at once even while a poll ask is pending
  Proof: src/renderer/flow/newtests.test.ts a list on screen outlives an answer that git could not give
### QA status and flow (qa-status-flow, 16 dic 2026)

- **W1160** `changeFolders(dir)` shall leave out every folder whose `proposal.md` is queued by `isQueued(text)`, exported from `stage.ts` and the only definition (`librettoState` and `startQueued` use it too): the text before its first line starting `## ` (the whole text when it has none; a fence is not looked at, as today) holds a line `Queued: YYYY-MM-DD` with only spaces or tabs around the date. With `{ queued: true }` it shall list them too, and only `librettoState` asks for that. A folder with no `proposal.md`, or with `Queued:` below its first heading, is listed. Every reader of a work's current change takes it from `changeFolders` (stage, documents `readDocs`, the report W1041, QA criteria, the «while away» card, the lens review's ask, the panel's `currentChange`). Ceiling: one test holds a case per clause.
  Proof: src/main/flow/stage.test.ts change folders leave queued ideas out unless asked
  Proof: src/main/flow/report.test.ts a queued idea is never the reported change

### Final QA blockers (qa-blockers, 16 dic 2026)

- **W1150** While a work is selected, the Libretto panel shall show at most one each of the big-branch warning (F25), the assumed decisions section (`.fassumed`), the review findings section (`.ffindings`) and the new tests section (`.ftests`), however many times the panel refreshes (F38's 3-s tick, flow watcher events), and «Vale» on a decision shall remove that decision's only row; when another work is selected, none of the previous work's sections shall remain. Ceiling: one test holds a case per clause, with ten ticks.
  Proof: src/renderer/flow/assumed.test.ts each panel section shows once across refreshes and leaves with its work

### Proof video (proof-video, 17 dic 2026)

- **W1130** `hasProofVideo(description)` shall answer `true` when and only when the description holds a proof section — an ATX heading line (`#` to `######` then a space) whose text matches `\b(Demo|Evidence)\b` in any case (so `Demo:`, `Demo-video`, `🎬 Demo` and `Evidence` count, `Demos`, `Demo_1` and `Evidences` do not), running to the next ATX heading of the same or a higher level or the end; or a line that is only `**Demo**`, `**Demo:**`, `**Evidence**` or `**Evidence:**` (spaces around allowed), running to the next ATX heading or the end — inside which a Markdown link or image target `](x)`, an HTML `src="x"` or `href="x"` (single or double quotes), or a bare `http://` or `https://` URL has a path (the part before `?` or `#`) ending in `.gif`, `.mp4`, `.mov` or `.webm` in any case, or starts with `https://github.com/user-attachments/assets/`. A `null` or empty description, a video link outside every proof section, a word like `Demos` or `demonstration`, a proof section with only a `.png`, and a file name in prose (`see x.mp4`) answer `false`; a `## Demo` section closed by a `### Notes` sub-heading holding the video still answers `true` (a lower level does not close it), while one closed by `## Notes` does not. Ceiling: one test holds a case per clause; the evidences are not counted, Libretto's guard does that before the MR exists.
  Proof: src/main/flow/proof.test.ts a demo section with a video link is proof
  Proof: src/main/flow/proof.test.ts an evidence section with a video link is proof
- **W1131** `createProofCheck({ mrFor, target, readMr })`'s `proof(id, fresh)` shall call `mrFor(id, fresh)`, answer `null` when it answers `null` or `target(url)` is `undefined`; `{ url, forge, video }` with `video = hasProofVideo(description)` when `readMr` answers a state; `{ error, detail, fix? }` as `readMr` gives it when it answers a Problem (`detail` `''` when it has none); and, if `mrFor` or `readMr` throws, `{ error: «No he podido comprobar si la MR lleva vídeo de prueba.», detail: <the thrown message> }`. `mrFor(id, true)` shall list the forges again even when the last listing is under 60 s old, and `mrFor(id)` shall keep W174's reuse. `index.ts` shall register it as `atril:flow:proof` with `qaPublish.mrFor`, `guards.threadTarget` and `createQaHosting`'s `readMr`, each replaced by the fake forge's when `ATRIL_FAKE_QA_FORGE=1`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/proof.test.ts the answer per work and its failures
  Proof: src/main/qa-publish.test.ts a fresh ask lists the forges again
- **W1132** When a work is selected and `flow.proof(id, false)` answers `{ video: false }`, the right panel shall show, between its tabs and the tab's content, on both tabs and whatever the work's flow state, a `Problem` with «La MR no lleva vídeo de prueba», «Pídeselo al agente: graba la app haciendo el cambio y los tests en verde, y los enlaza en la descripción de la MR.», a button «Pedírselo al agente» (W1440) and a second «Volver a comprobar» that asks `flow.proof(id, true)`; with `{ video: true }` or `null` it shall show nothing. The window shall ask once per selected work (switching tabs, or the flow changing stage, does not ask again) and on each press, never on the boxes tick, and only the newest ask's answer shows: an answer for a work no longer selected, or older than a later press's, is dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/proofvideo.test.ts an mr without a proof video says so and checks again
  Proof: src/renderer/flow/proofvideo.test.ts a video or no mr shows nothing and the tick does not ask
  Proof: src/renderer/flow/proofvideo.test.ts tabs do not ask again and only the newest answer shows
- **W1133** If `flow.proof` answers `{ error, detail }` or rejects, then the panel shall show in that place a `Problem` with main's text (or «No he podido comprobar si la MR lleva vídeo de prueba.» for a rejection, its message as detail), «El aviso del vídeo que falta no se ve hasta que se pueda leer.», «Volver a comprobar» that asks `flow.proof(id, true)`, and the detail under «Ver detalle»; the next answer replaces it. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/proofvideo.test.ts a failed check is a problem that checks again

### What proved each done box (show-box-evidence, 22 dic 2026)

- **F52** When one of the indented lines right below a closed box of the checklist starts with `Evidence:`, main shall send with that box `proof.evidence`: the text after `Evidence:` joined by single spaces with the indented lines that follow it. The lines below a box end at the first blank line, line without indent, box or code fence; and, where that text holds ` · Mutation: `, `proof.evidence` shall be what comes before the last one and `proof.mutation` what comes after. An open box, a closed box with no such line and an `Evidence:` whose joined text is empty shall send no `proof`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/checklist.test.ts a closed box carries the line that proved it
  Proof: src/main/flow/boxes.test.ts the proof of a closed box reaches the window
- **F53** While the done boxes are unfolded (F38), the panel shall show under each closed box with `proof` one paragraph `p.fx-ev` with «Prueba: {evidence}» and, when there is `mutation`, a second `p.fx-ev` with «Mutación: {mutation}», as plain text; the paragraphs shall carry the class `cut`, and the paragraph's whole text, label included, as `title`, only while that box is folded; a box with no `proof` shall show none. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/boxes.test.ts a done box says what proved it
- **F54** `styles.css` shall limit `.fx-ev.cut` to two lines (`display: -webkit-box`, `-webkit-box-orient: vertical`, `-webkit-line-clamp: 2`, `overflow: hidden`) and give `.fx-ev` `overflow-wrap: anywhere`. Ceiling: jsdom has no layout; the drive sees the two lines.
  Proof: src/renderer/flow/boxes.test.ts a done box says what proved it

### The contract on the Jira task (spec-to-jira, 22 dic 2026)

- **F55** `contractDoc` shall return a Jira document (`type: 'doc'`, `version: 1`) in the window's language with, in this order: a level 3 heading «Contrato de {change}»; a paragraph «Publicado desde Atril.»; a level 4 heading «Criterios» and a bullet list with one item per criterion W1040(b) lists, in its order, its id in `strong` and then its text, without its `Proof:` lines; and, when the change has a checklist, a level 4 heading «Casillas» and a bullet list with one item per box in order, «✓ {text}» when closed and «☐ {text}» when not, the text without its `Closes:`. Inside a text, `**` and backtick marks shall be dropped. It shall hold no empty text node. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts the contract reads as a Jira document
- **F56** When the window calls `flow.toJira(workspaceId)`, main shall take the work as W1041 does and its newest change folder, and send F55's document as `{ body }` to `POST /rest/api/3/issue/{jiraKey}/comment` of the saved site; on success it shall keep the comment's id under that change's name in the record's `jiraComments`, leaving the other changes' ids, and answer `{ key }`. While the record holds an id for that change, it shall send it to `PUT …/comment/{id}` instead and, only if that answers 404, `POST` a new one and keep its id. A call for a work whose publishing still waits shall send nothing of its own and get that same answer. An id that cannot be saved shall still answer `{ key }`: the contract is in Jira. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts publishing posts once and then updates the same comment
- **F57** If the work is not found (said as one with no task), has no Jira task whose key has a key's form (`KEY_RE`), has no change folder or its change has no criteria, or Jira is not connected, then main shall send nothing and answer `{ error }` with a sentence for each («Este trabajo no tiene tarea de Jira.», «Este trabajo aún no tiene un cambio de Libretto.», «El cambio aún no tiene criterios que publicar.», «Conecta Jira en Ajustes.» with `fix: 'settings'`; the second and third with `fix: 'retry'`). If Jira refuses or cannot be reached, it shall answer W150's problem for Jira (`error`, `detail`, `fix`) and leave the record as it was; if Jira's success carries no `id` as text, it shall answer «Jira no ha devuelto el comentario.» and leave the record as it was. No answer shall hold the token or the e-mail. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/tojira.test.ts a contract that cannot be published says why and keeps the record
- **F58** While the «Cambio: <name>» line shows for a work with a `jiraKey`, it shall carry a button «Publicar en {KEY}» after «Copiar informe»; with no `jiraKey` it shall not. Pressing it shall call `flow.toJira` once for that work and disable it until the answer; `{ key }` shall show «Publicado» as a `role=status` until the next press or another work; an error shall show, after the line, a `Problem` with it, «El contrato no ha llegado a Jira.», the detail folded, and the button of its `fix`: «Abrir Ajustes» opens Ajustes, `retry` asks again, none for no `fix`; a rejected call shall show «No he podido publicar el contrato.» with the rejection's words as detail and «Volver a comprobar». The answer for a work no longer selected shall be dropped. When the change's name and the buttons do not fit in one line, the buttons go to the next, never cutting the name below 60% of the line. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/tojira.test.ts the panel publishes the contract on the task

### Proof under Evidence (read-evidence, 23 dic 2026)

- **W1440** When «Pedírselo al agente» is pressed, the panel shall call `status.compose(id, '/libretto:libretto-pr')` once, with both buttons disabled until it answers and any check still out dropped; on `{ ok }` it shall replace the sentence with «Enviado. Cuando el agente termine, vuelve a comprobarlo.» and leave «Volver a comprobar» as the only button, until a new check answers; on `{ error }`, or if the call rejects, it shall show that error (a rejection's message) as the warning's title with «La MR sigue sin vídeo de prueba.» and one button: «Volver a intentar», which sends it again, or, when the answer carries `fix: 'reopen'`, «Volver a abrir», which does what W661 does and then shows the warning with its two buttons again. Nothing shall be sent without a press. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/proofvideo.test.ts the warning asks the agent for the video
  Proof: src/renderer/flow/proofvideo.test.ts a check still out when the agent is asked does not bring the button back

### Finished work to review (to-review, 24 dic 2026)

- **W1441** `readReview(path, base, run)` shall answer `null` when the work's current change (the one the panel reads, W1160: queued ideas never count) has no checklist, or when there is none and W1442 finds none; otherwise `{ change, landed, head, dirty, points, loose, doc }`: `head` the full commit id of HEAD, `dirty` the number of paths `git status --porcelain` lists, `points` one per box of the checklist in its order with `text` (without its `Closes:`), `closed`, `proof` as F52 reads it and `criteria` (`{ id, text, tests }`) in the order its `Closes:` names them, `loose` the criteria no box names, and `doc` the text of `proposal.md`. Criteria come from `proposal.md` and then each `spec-*.md`; `tests` are their `Proof:` lines without the word. An id no document of the change defines shall be left out.
  Proof: src/main/flow/review.test.ts a change in progress gives its parts with their proof
- **W1442** When the work has no current change (only queued ideas, or nothing, in `.agents/changes`), `readReview` shall take the newest commit of `base..HEAD` on the branch's own line (`--first-parent --no-merges`) that deleted a `.agents/changes/<name>/proposal.md` holding a checklist and no `Queued:` mark, read that file and the change's `spec-*.md` deleted by the same commit as they were in its parent, and answer with `landed: true`. A deleted queue capture, a deletion before `base`, a change that arrived by merging the base, and a renamed folder that still exists shall not count. Ceiling: a landing made on a branch merged into this one is not found.
  Proof: src/main/flow/review.test.ts a landed change is read back from git
  Proof: src/main/flow/review.test.ts a change that came in with a merge of the base is not this work
  Proof: src/main/flow/review.test.ts a newer change still being written hides the landed one, a queued idea does not
- **W1443** `flow.review(id)` shall answer `readReview` for that work, and `null` for a work Atril does not know, one in review mode, or when git or a file cannot be read.
  Proof: src/main/flow/review.test.ts an unknown work or a failed read has no review

### Taking a message out of the conversation (chat-out, 26 dic 2026)

- **F60** When the window asks main to post words in the work's task, main shall add one new comment to it, with its paragraphs, headings, code blocks, lists of one level, bulleted or numbered, bold and code in a line as Jira's own, and everything else as it was written; for a work with no task, without credentials, or with words that are empty or over 30,000 characters, it shall send nothing and say why. A second press with the same words while they are being sent shall not add another; other words shall.
  Proof: src/main/flow/comment.test.ts a message becomes a comment of the work's task

### Slow git (slow-git, 29 dic 2026)

- **W1796** When reading the panel's boxes or its new tests fails, the panel shall keep what it showed and ask again at its next turn.
  Proof: src/renderer/flow/newtests.test.ts a read that fails keeps what was shown and is asked again
