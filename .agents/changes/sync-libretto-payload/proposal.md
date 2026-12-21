# sync-libretto-payload

Tracker: none
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask, verbatim

> en atril van habiendo cmbios de skills etc

Asked back: "¿Quieres que Atril coja automáticamente los cambios de skills de Libretto (en vez de sincronizarlos a mano en cada rama)…?" Answer: "si".

Asked again 21 Dec, the scope given with it:

> vale pues sigue hacia delante pero ten en cuenta esto [the BettaTech «Software Factory» notes: critical rules as deterministic code, not Markdown] es bastante importante para nuestro atril y libretto, y por cierto vigita libretto que se han hecho nueevas cosas actualiza atril con lo nuevo de libretto

## Reading

Atril bundles a copy of the Libretto payload (`resources/libretto`: skills, agents, commands), synced by hand from Libretto `main` (e.g. in `session-guard`) while Libretto keeps changing. Atril should pick those changes up without a manual sync per branch.

Seen 18 Dec while opening #63: `src/main/libretto-bundle.test.ts` «the synced skills match libretto» compares the bundle with the local `~/gitrepos/libretto-automata` checkout, so it goes red on `session-guard` every time Libretto lands a skill change (record-work 1.10 → 1.13).

## Decision log

### Session 2026-12-21
- Q: pick Libretto's changes up automatically, or keep one resync command? → A: one command run by hand (`node scripts/bundle-libretto.mjs <ref>`); the bundle is checked against the commit it records, so Libretto moving never turns a branch red. If wrong: a resync inside `pnpm dist` (assumed)
- Q: how does the tracker patch avoid naming upstream's real project key? → A: it reads the key from the file itself (the first `ABC-123` shape) and swaps it; the key never appears in Atril (assumed)
- Q: where does Atril's findings section go in upstream's review-work? → A: right before its one `## Output` heading; no such heading fails the bundle (assumed)
- Q: label for an accepted finding? → A: «aceptado», class `ff-accepted` (assumed)
- Q: the exec bit in the packaged app? → A: proved in the repo (git mode 100755) only; the `.dmg` joins «Untested with real data», as `pnpm dist` is not run here (assumed)
- Q: the guard's new refusal, in the activity feed? → A: «Bloqueado: la MR no lleva sus evidencias» (assumed)
- Q: how are the own patches made? → A: two pure functions in `scripts/libretto-own.mjs` applied to the staged upstream copy, like `pinModels`; rejected: frozen copies (drift silently, as review-work 1.3 did) and `.patch` files for `git apply` (break on any nearby upstream edit, and their context lines would carry upstream's real key into the repo) (assumed)
- Q: the stop before code → A: carried by /libretto-attacca; the review-spec findings acted on are listed in the request (assumed)

## Outcomes

- `node scripts/bundle-libretto.mjs main` turns Libretto main (5361bc9 on 22 Dec) into `resources/libretto` with nothing left to fix by hand: the new `create-pull-request` skill, the `/libretto-pr` command, and the `find-work/scan` and `record-work/worktree-cleanup` tools, still executable.
- Atril's two own payload files are made by code on top of upstream at every resync: `tracker.md` with `WEB-1234`, and `review-work/SKILL.md` at upstream's version (1.4 today, with review classification) plus the `## Review findings` section.
- A test proves the bundle is exactly Libretto at the commit `plugin.json` records, plus Atril's patches; Libretto landing more does not turn it red.
- The Libretto tab shows an accepted review finding as «aceptado».
- A request the guard refuses for its `## Evidence` floor reads «Bloqueado: la MR no lleva sus evidencias» in the work's activity.

## Scope boundaries

In: `scripts/bundle-libretto.mjs`, a new `scripts/libretto-own.mjs` with its test, `resources/libretto/**` regenerated, `src/main/libretto-bundle.test.ts`, `resources/summarise.mjs` (`guardLine`), `src/renderer/flow/findings.ts` and `ReviewFindings.tsx` (spec-flow-status.md), the Spanish entries.

The landing adds `scripts/libretto-own.mjs` and `scripts/libretto-own.test.ts` to workspaces' `Governs:`, beside `scripts/bundle-libretto.mjs`. The old tests «the synced skills match libretto» and «the bundle keeps atril's own two payload files» are replaced by W1404's and W1405's in box 1; W1103's test gains the fourth finding in box 1, as the paragraph changes there.

Out: a resync run automatically (by `pnpm dist`, a timer or a hook); changing Libretto itself; Atril reading `## Evidence` or writing it into MRs (the «Demo» upload, W1130, stays); `lock-atril-worktrees`, its own change.

## Constraints

- Plain Node `.mjs`, no new dependency; the bundle script stays the one way the payload changes (W151's precedent: the copy is regenerated).
- Never a work identifier in the repo (`.githooks/pre-push`); the tracker patch must not name upstream's key.
- Tests that read `~/gitrepos/libretto-automata` skip when it is absent, as W1404 does; such a test spawns `git`, so it goes in `SLOW`.

## Prior decisions

- W151: Atril pins the reviewers' models when bundling, never in the copy.
- W1404 and W1405 are amended: the five-file byte check grows to the whole payload, compared with the recorded commit rather than the checkout's working tree (assumed, 21 Dec: the queued ask was that the old check went red each time Libretto landed). W1405 swaps only the prefix, so upstream's two distinct example keys stay distinct (assumed, after the cold read).
- Everything in the Decision log marked (assumed), with what changes if wrong.

## Task breakdown

- resync with own patches made by code, and the whole-bundle check
- the tools keep their exec bit
- the panel reads `accepted`
- the guard's evidence refusal reads as such

## Verification criteria

- **W1404** (amended) Where `~/gitrepos/libretto-automata` holds the commit `resources/libretto/.claude-plugin/plugin.json` records as `version`, every file Libretto's `skills`, `agents`, `commands`, `LICENSE`, `THIRD-PARTY.md` and `licenses` hold at that commit (dotfiles included) shall be in the bundle at the same path: `agents/<name>.md` equal to `pinModels(<upstream>, <name>)`, the two files of W1405 and W1412 equal to their patch of upstream, every other one byte-identical; and the bundle shall hold no further file but `.claude-plugin/plugin.json`, `hooks/hooks.json` and what is under `bin/`. Libretto landing commits past the recorded one shall not change this check's result.
  Proof: src/main/libretto-bundle.test.ts the bundle is libretto at its recorded commit plus atril's patches
- **W1405** (amended) The tracker patch shall take the first `[A-Z][A-Z0-9]+-[0-9]+` of `skills/find-work/tracker.md` and replace every whole-word occurrence of that key's prefix with `WEB`, changing nothing else; if the file holds no such key, or the prefix still appears in any case or inside another word after the swap, then it shall throw.
  Proof: scripts/libretto-own.test.ts the tracker patch swaps the upstream prefix for WEB
- **W1103** (amended) The bundled `resources/libretto/skills/review-work/SKILL.md` shall contain, verbatim, the sentence «Once the fix pass ends, write the section `## Review findings` at the end of the change's `proposal.md`, replacing any earlier one: one line per finding, in the order they came back, starting `- fixed:`, `- stopped:`, `- not ours:` or `- accepted:`, or the single line `Nothing found.` when the reviewer returned nothing found; a reviewer that did not return twice is one `- stopped:` line; a change with no `proposal.md` gets no section.»; and it shall carry a fenced block whose first line is `## Review findings` and whose body, without its fence lines, W1100's parser reads as four findings, `fixed`, `stopped`, `not ours` and `accepted` in that order.
  Proof: src/renderer/flow/findings.test.ts the bundled review-work skill writes the section the panel reads
- **W1412** The review-work patch shall insert Atril's paragraph (W1103's sentence and example) before the one line `## Output` of `skills/review-work/SKILL.md`; if that line is absent or repeated, then it shall throw naming the file.
  Proof: scripts/libretto-own.test.ts the review-work patch adds the findings section or refuses
- **W1413** Every file of the payload shall be tracked in `resources/libretto` with the git mode it has upstream at the recorded commit (100755 or 100644), in both directions.
  Proof: src/main/libretto-bundle.test.ts the payload's tools stay executable
- **W1402** (amended) When PreToolUse reports a Bash command whose text holds `gh`, `glab`, `git` or `rm` as a whole word and the hook's
  `libretto` (W1401's order, `<resources>/libretto` as the plugin root) answers `guard` for that payload with exit 2
  within 5 s, the activity line shall read «Bloqueado: la MR no lleva sus evidencias» when its stderr mentions
  `## Evidence`, else «Bloqueado: la MR no lleva vídeo de prueba» when it mentions `## Demo`, else «Bloqueado: borraría un cambio sin commit», kind `fail`, in place of A2's «Ejecutando …»; any other
  answer, a timeout or no `libretto` leaves A2's line; any other command never runs `libretto`.
  Proof: src/main/activity.test.ts a blocked request reaches the work as a block
  Proof: src/main/activity.test.ts a command the guard lets through keeps its line
  Proof: src/main/activity.test.ts the evidence refusal reads as missing evidence
- **W1403** (amended) The activity feed shall show «Bloqueado: la MR no lleva sus evidencias», «Bloqueado: la MR no lleva vídeo de prueba» and «Bloqueado: borraría un
  cambio sin commit» in English as «Blocked: the MR lacks its evidence», «Blocked: the MR has no proof video» and «Blocked: it would delete an uncommitted
  change».
  Proof: src/main/activity.test.ts the block lines are localised
- **W1415** Where the maintainer's checkout holds the recorded commit, the string constant `proofMissing` of its `cmd/libretto/guard.go`, read through `guardLine`, shall give «Bloqueado: la MR no lleva sus evidencias».
  Proof: src/main/activity.test.ts the real guard refusals read as their block lines

## Approach

### Summary

The resync stays one command, but Atril's edits to the payload stop being frozen files: two pure functions patch the staged upstream copy, the same way `pinModels` already pins the reviewers' models. A test then rebuilds the expected bundle from the commit `plugin.json` records and compares it with `resources/libretto`, byte by byte and mode by mode. Two small readers follow the new upstream formats: `accepted:` findings and the `## Evidence` guard refusal.

### Technical context

Node 24 `.mjs` scripts, vitest (`unit` and `slow`; anything spawning `git` goes in `SLOW` in `vitest.config.ts`), `pnpm check` as the gate. Generated: everything under `resources/libretto/` but `bin/` (dist-time). Files: `scripts/libretto-own.mjs` + test (new), `scripts/bundle-libretto.mjs`, `src/main/libretto-bundle.test.ts`, `resources/summarise.mjs`, `src/main/activity.test.ts`, `src/renderer/flow/findings.ts`, `ReviewFindings.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `vitest.config.ts`, `test/split-titles.json` if a split file changes; plus the regenerated payload (~10 files).

### The approach

- `scripts/libretto-own.mjs` exports `patchTracker(text)` (W1405), `patchReviewWork(text)` (W1412, Atril's paragraph as a constant, inserted before the single `## Output` line) and `OWN = { 'skills/find-work/tracker.md': patchTracker, 'skills/review-work/SKILL.md': patchReviewWork }`.
- `bundle-libretto.mjs` applies `OWN` to the stage right after `pinModels`, so a run writes the final files and nothing is restored by hand.
- `libretto-bundle.test.ts`: reads `version` from `plugin.json`; skips when the checkout is absent or lacks that commit; lists `git ls-tree -r <sha>` over the payload items; for each blob compares `git show <sha>:<path>`, transformed by `pinModels` or `OWN` when it applies, with the bundled bytes; checks the bundle has no extra file (W1404); compares the upstream mode with `git ls-files -s resources/libretto` in Atril (W1413).
- `guardLine` checks `## Evidence` before `## Demo` (W1402); the activity test reads `proofMissing` from `git show <sha>:cmd/libretto/guard.go` (W1415).
- `findings.ts` adds the `accepted` tag, `ReviewFindings.tsx` its label and class (W1100, W1101).
- Finally `node scripts/bundle-libretto.mjs main` at ca12600.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep the two files as frozen copies, checked by a test | That is today: review-work sat at 1.3 while upstream moved to 1.4, and the check could not see it |
| `.patch` files applied with `git apply` | Context-based: breaks on any nearby upstream edit; its context lines would also put upstream's real project key in the public repo |
| Compare the bundle with the checkout's working tree (W1404 today) | Red on every branch each time Libretto lands, which is the queued complaint |
| Resync inside `pnpm dist` | Out of scope (assumed); the recorded-commit check makes it safe to add later |

### Risks

| Risk | Mitigation |
|---|---|
| Upstream renames or repeats `## Output` | `patchReviewWork` throws naming the file, so the bundle fails instead of shipping without the section (W1412's test) |
| The first key in tracker.md is not the example one | W1405's test on a fixture; `.githooks/pre-push` still refuses any listed identifier |
| `proofMissing` renamed upstream | W1415's test fails (not skips) when the commit is present but the constant is not |
| The bundle check skips on a machine without the checkout | Accepted: it runs on the maintainer's machine, where resyncs happen |

### Validation and rollback

New tests: `scripts/libretto-own.test.ts` (W1405, W1412), the two in `libretto-bundle.test.ts` (W1404, W1413), two in `activity.test.ts` (W1402, W1415), one in `findings.test.ts` (W1100, W1101). Forced red before believed: W1404 by editing one bundled byte, W1413 by `chmod -x` on `scan`. W1404 passes for the wrong reason if it skips: the run must show it executed (not skipped) here. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The tracker patch derives the key from the text instead of naming it: naming it is simpler and would publish a work identifier.

## Checklist

- [x] Atril's own payload files made by code, the payload resynced to 5361bc9 and checked whole against its recorded commit, modes kept, an accepted finding read and shown · Closes: W1404, W1405, W1103, W1412, W1413, W1100 (amended), W1101 (amended)
  Evidence: pnpm check all green; libretto-own, findings and bundle tests red then green; W1404 forced red by one byte in forge.md, W1413 by chmod -x on scan, both green again; resync left tracker.md byte-identical · Mutation: 100% (67/67, floor 80) findings.ts; libretto-own.mjs not run — Stryker mutates src/ only, proven by its tests
- [x] the guard's evidence refusal reads as missing evidence · waits on box 1 · Closes: W1402, W1403, W1415
  Evidence: pnpm check all green (one load flake in subagents.test.ts, 3/3 green alone, green on rerun); the three activity tests red then green, the real-guard one reading guard.go at ca12600 · Mutation: 100% (137/137, floor 80) activity-i18n.ts, after the work review: i18n.test.ts's three source scans skip on Stryker's instrumented copy, and 12 older survivors killed by «every hook line reads in english, and only a whole line matches»
