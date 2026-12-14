# reviewer-findings

Tracker: none
Targets: flow-status
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> ★ idea «Hallazgos del work-reviewer en el panel» («Lo que devuelve el revisor en frío, por hallazgo, con su estado (arreglado, parado, no era nuestro): hoy vive solo en la conversación.», `bocetos/ideas.html`).
> Brief: show it in the work's Libretto panel: one row per finding; each finding with its state: fixed, stopped, or «no era nuestro». Pick the most reliable source that costs zero quota: the work-reviewer's subagent transcript, or a section that review-work writes into the change document. You may amend `resources/libretto/skills/review-work/SKILL.md`. Prefer what already exists. No automatic Claude calls. Criterion ids from W1100.

## Decision log

### Session 2026-12-14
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

## Outcomes

When review-work has settled the cold reviewer's findings, the work's Libretto panel lists them, one row each with its state: arreglado, parado or no era nuestro; a clean review says so. The bundled review-work skill writes that list into the change document in a fixed shape, so Atril reads it with no Claude call.

## Scope boundaries

**In:** `src/renderer/flow/findings.ts` (new, the parser), `src/renderer/flow/ReviewFindings.tsx` (new, the section), its mount in `src/renderer/flow/FlowPanel.tsx` (one line), `src/renderer/styles.css` (its own `.ffindings` block, tokens only), `src/preload/i18n-es.ts`; test `src/renderer/flow/findings.test.ts` (new). The skill amendment is in `spec-workspaces.md`.
**Out (named):** reading the subagent transcript or `.agents/lessons.md`; acting on a finding from the panel (no button); findings of earlier changes or after landing (the folder is removed on landing); a count in the sidebar row; a dev snapshot view; syncing the skill to the upstream Libretto repo; `bocetos/novedades.html` and `bocetos/fase1-nucleo.html` (main checkout, not this builder's; the photo goes outside the repo).

## Constraints

- Texts through `t()` with the English text as key and the Spanish entry in `src/preload/i18n-es.ts`; colours only as tokens.
- No new IPC: `flow.docs` already returns `proposal.md`'s text.
- The repo is never written by Atril.
- No call to Claude.

## Prior decisions

- (2026-12-14, reviewer-findings) The review's findings are read from a `## Review findings` section of the current change's `proposal.md`, written by review-work, as `- fixed:|stopped:|not ours: <text>` lines or `Nothing found.` (assumed).
- (2026-12-14, reviewer-findings) The panel shows them read-only, under the assumed decisions, with no foldable part (F30) (assumed).

## Verification criteria

- **W1100** Atril shall read the review findings of the current change's `proposal.md` from the section opened by a line `## Review findings` (trailing spaces allowed) and ended by the next line starting `## ` or the end of the text, where no line inside a code fence opened by ``` or ~~~ counts, heading lines included (only the marker that opened a fence closes it): each line of the section that after optional leading spaces starts with `- ` followed by the tag `fixed:`, `stopped:` or `not ours:` (case-insensitive, one or more spaces between `not` and `ours`) shall be a finding with that state and as text the rest of the line with runs of spaces collapsed, trimmed; a finding with empty text and any other line shall be ignored; findings keep their order and repeats; when the section holds no finding but a line that, trimmed, reads `Nothing found.` (case-insensitive), the result shall be «nothing found»; with no section, or a section with neither, the result shall be none. One test holds a case per clause (no section, a fenced heading, each tag, case, `not  ours`, a fenced finding, a line after the next `## `, an untagged line, empty text, order and a repeat, `Nothing found.`, a section with neither).
  Proof: src/renderer/flow/findings.test.ts the review findings section is parsed
- **W1101** While the selected work's current change has at least one review finding (W1100), the Libretto tab shall show, under the «Cambio:» line and after the assumed decisions section (W851) when it shows, a section with class `ffindings` whose title, not a button, reads «{n} hallazgos del revisor» («1 hallazgo del revisor»), followed by one row per finding in order holding a state label «arreglado», «parado» or «no era nuestro» (class `ff-fixed`, `ff-stopped` or `ff-notours`) and the finding's text on one line with the whole text in its `title`; the section shall hold no button and no `[aria-expanded]`; when W1100's result is none it shall be absent; when the flow watcher announces a rewrite of the document, the rows shall follow the new text. One test holds a case per clause (title plural and singular, placement after `.fassumed` and after the «Cambio:» line, the three labels and classes, `title`, no button, absence, a rewrite).
  Proof: src/renderer/flow/findings.test.ts the panel lists the review findings with their state
- **W1102** While W1100's result for the current change is «nothing found», the `ffindings` section shall show only «El revisor no encontró nada».
  Proof: src/renderer/flow/findings.test.ts a clean review says the reviewer found nothing

## Approach

### Summary
A pure `findings.ts` turns `proposal.md` text into `{ state, text }[]`, `[]` (nothing found) or `null` (no section). `ReviewFindings.tsx` asks `flow.docs(workspaceId)` whenever the panel's `flow` value or the workspace changes, as `AssumedDecisions` does, and renders the section. `FlowPanel` mounts it after `AssumedDecisions`. The bundled review-work skill gets a step that writes the section in the shape the parser reads.

### Technical context
React 19, vitest + jsdom with `mockApi` (`docs`, `pushFlow`). `flow.docs` returns `{ change, files: [{ name, text, mtimeMs }] }` for the newest change folder. Radius: 3 new files, 4 edited.

### The approach
- `findingsOf(text)`: walk lines; track fences as `assumedOf` does; `## Review findings` opens, any other `## ` closes; match `^\s*- (fixed|stopped|not\s+ours):(.*)$/i`.
- `ReviewFindings`: state `items: Finding[] | null`; mounted with `key={workspaceId}`; renders `null` while `items` is null.
- CSS `.ffindings` at the end of `styles.css`: title in `--sub`; rows a grid `auto minmax(0, 1fr)`; labels as small chips: fixed on `--ok-bg`/`--ok-line`, stopped on `--bad-bg` with `--bad-text`, not ours on `--chip` with `--sub`.
- SKILL.md: Step 4 gains a fifth item and the Output names the section; one fenced example opened by `## Review findings` with all three tags, whose body W1103's test parses, and one sentence that W1103's test finds verbatim.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| The work-reviewer's subagent transcript | holds the reviewer's raw findings but not their state, which review-work decides after; matching the agent by type and its last text is brittle |
| `.agents/lessons.md` `6→7` entries | prose with no state field, shared by every change of the repo, and the parallel `lessons-view` change's ground |
| A JSON file beside `proposal.md` | a second file to keep in step; the change document is already read, watched and removed on landing |
| Parse in main and add an IPC | `flow.docs` already brings the text |

### Risks
| Risk | Mitigation |
|---|---|
| An agent writes the section in other words | the skill carries the exact shape and an example, and W1103's test parses that example; an unparsed line is simply not shown, and a section with no parsed line is not taken as a clean review |
| A long list pushes the panel into scroll | one line per finding; named, not capped |
| The `lessons-view` builder edits `FlowPanel.tsx` | one mount line; a one-line conflict at worst |
| The upstream Libretto repo overwrites the bundled skill | named out; the sync is the maintainer's |

### Validation and rollback
W1100–W1102 and W1103 red first, then green; the gates; a photo of the panel: a temp `ATRIL_HOME` with a work on a scratch git repo whose `.agents/changes/demo/proposal.md` holds a `## Review findings` section with the three states. Rollback: one revert.

### Complexity deliberately kept
None.

## Checklist

- [x] Parser and the skill's section · Closes: W1100, W1103
- [x] The panel section · Closes: W1101, W1102
- [x] Photo of the panel (outside the repo)
