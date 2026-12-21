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

- `node scripts/bundle-libretto.mjs main` turns Libretto ca12600 into `resources/libretto` with nothing left to fix by hand: the new `create-pull-request` skill, the `/libretto-pr` command, and the `find-work/scan` and `record-work/worktree-cleanup` tools, still executable.
- Atril's two own payload files are made by code on top of upstream at every resync: `tracker.md` with `WEB-1234`, and `review-work/SKILL.md` at upstream's version (1.4 today, with review classification) plus the `## Review findings` section.
- A test proves the bundle is exactly Libretto at the commit `plugin.json` records, plus Atril's patches; Libretto landing more does not turn it red.
- The Libretto tab shows an accepted review finding as «aceptado».
- A request the guard refuses for its `## Evidence` floor reads «Bloqueado: la MR no lleva sus evidencias» in the work's activity.

## Scope boundaries

In: `scripts/bundle-libretto.mjs`, a new `scripts/libretto-own.mjs` with its test, `resources/libretto/**` regenerated, `src/main/libretto-bundle.test.ts`, `resources/summarise.mjs` (`guardLine`), `src/renderer/flow/findings.ts` and `ReviewFindings.tsx` (spec-flow-status.md), the Spanish entries.

Out: a resync run automatically (by `pnpm dist`, a timer or a hook); changing Libretto itself; Atril reading `## Evidence` or writing it into MRs (the «Demo» upload, W1130, stays); `lock-atril-worktrees`, its own change.

## Constraints

- Plain Node `.mjs`, no new dependency; the bundle script stays the one way the payload changes (W151's precedent: the copy is regenerated).
- Never a work identifier in the repo (`.githooks/pre-push`); the tracker patch must not name upstream's key.
- Tests that read `~/gitrepos/libretto-automata` skip when it is absent, as W1404 does; such a test spawns `git`, so it goes in `SLOW`.

## Prior decisions

- W151: Atril pins the reviewers' models when bundling, never in the copy.
- W1404/W1405 become W1410–W1412: the five-file byte check grows to the whole payload, compared with the recorded commit rather than the checkout's working tree (assumed, 21 Dec: the queued ask was that the old check went red each time Libretto landed).
- Everything in the Decision log marked (assumed), with what changes if wrong.

## Task breakdown

- resync with own patches made by code, and the whole-bundle check
- the tools keep their exec bit
- the panel reads `accepted`
- the guard's evidence refusal reads as such

## Verification criteria

- **W1410** Where `~/gitrepos/libretto-automata` holds the commit `resources/libretto/.claude-plugin/plugin.json` records as `version`, every file of Libretto's `skills`, `commands`, `LICENSE`, `THIRD-PARTY.md` and `licenses` at that commit shall be in the bundle byte-identical, `agents/<name>.md` shall equal `pinModels(<upstream>, <name>)`, the two files of W1411 and W1412 shall equal their patch of upstream, and the bundle shall hold no other file but `.claude-plugin/plugin.json`, `hooks/hooks.json` and `bin/`. Replaces W1404.
  Proof: src/main/libretto-bundle.test.ts the bundle is libretto at its recorded commit plus atril's patches
- **W1411** The tracker patch shall take the first `[A-Z][A-Z0-9]+-[0-9]+` of `skills/find-work/tracker.md`, replace every whole-word occurrence of that key's prefix followed by `-<digits>` with `WEB-1234` and every other whole-word occurrence of the prefix with `WEB`, and change nothing else; if the file holds no such key, then it shall throw. Replaces W1405's first half.
  Proof: scripts/libretto-own.test.ts the tracker patch swaps the upstream key for WEB-1234
- **W1412** The review-work patch shall insert Atril's paragraph before the one line `## Output` of `skills/review-work/SKILL.md`, the paragraph naming the tags `- fixed:`, `- stopped:`, `- not ours:` and `- accepted:` and the line `Nothing found.`; if that line is absent or repeated, then it shall throw naming the file. Replaces W1405's second half.
  Proof: scripts/libretto-own.test.ts the review-work patch adds the findings section or refuses
- **W1413** Every file of the payload whose upstream git mode is 100755 shall be tracked in `resources/libretto` with mode 100755.
  Proof: src/main/libretto-bundle.test.ts the payload's tools stay executable
- **W1414** When the guard's refusal on stderr mentions `## Evidence`, the activity line shall read «Bloqueado: la MR no lleva sus evidencias» (English «Blocked: the MR lacks its evidence»), ahead of W1402's `## Demo` reading. Amends W1402 and W1403.
  Proof: src/main/activity.test.ts the evidence refusal reads as missing evidence
- **W1415** Where the maintainer's checkout holds the recorded commit, the string constant `proofMissing` of its `cmd/libretto/guard.go`, read through `guardLine`, shall give W1414's line.
  Proof: src/main/activity.test.ts the real guard refusals read as their block lines

## Approach

### Summary

The resync stays one command, but Atril's edits to the payload stop being frozen files: two pure functions patch the staged upstream copy, the same way `pinModels` already pins the reviewers' models. A test then rebuilds the expected bundle from the commit `plugin.json` records and compares it with `resources/libretto`, byte by byte and mode by mode. Two small readers follow the new upstream formats: `accepted:` findings and the `## Evidence` guard refusal.

### Technical context

Node 24 `.mjs` scripts, vitest (`unit` and `slow`; anything spawning `git` goes in `SLOW` in `vitest.config.ts`), `pnpm check` as the gate. Generated: everything under `resources/libretto/` but `bin/` (dist-time). Files: `scripts/libretto-own.mjs` + test (new), `scripts/bundle-libretto.mjs`, `src/main/libretto-bundle.test.ts`, `resources/summarise.mjs`, `src/main/activity.test.ts`, `src/renderer/flow/findings.ts`, `ReviewFindings.tsx`, `styles.css`, `src/preload/i18n-es.ts`, `vitest.config.ts`, `test/split-titles.json` if a split file changes; plus the regenerated payload (~10 files).

### The approach

- `scripts/libretto-own.mjs` exports `patchTracker(text)` (W1411), `patchReviewWork(text)` (W1412, Atril's paragraph as a constant, inserted before the single `## Output` line) and `OWN = { 'skills/find-work/tracker.md': patchTracker, 'skills/review-work/SKILL.md': patchReviewWork }`.
- `bundle-libretto.mjs` applies `OWN` to the stage right after `pinModels`, so a run writes the final files and nothing is restored by hand.
- `libretto-bundle.test.ts`: reads `version` from `plugin.json`; skips when the checkout is absent or lacks that commit; lists `git ls-tree -r <sha>` over the payload items; for each blob compares `git show <sha>:<path>`, transformed by `pinModels` or `OWN` when it applies, with the bundled bytes; checks the bundle has no extra file (W1410); compares the upstream mode with `git ls-files -s resources/libretto` in Atril (W1413).
- `guardLine` checks `## Evidence` before `## Demo` (W1414); the activity test reads `proofMissing` from `git show <sha>:cmd/libretto/guard.go` (W1415).
- `findings.ts` adds the `accepted` tag, `ReviewFindings.tsx` its label and class (W1416).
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
| The first key in tracker.md is not the example one | W1411's test on a fixture; `.githooks/pre-push` still refuses any listed identifier |
| `proofMissing` renamed upstream | W1415's test fails (not skips) when the commit is present but the constant is not |
| The bundle check skips on a machine without the checkout | Accepted: it runs on the maintainer's machine, where resyncs happen |

### Validation and rollback

New tests: `scripts/libretto-own.test.ts` (W1411, W1412), the two in `libretto-bundle.test.ts` (W1410, W1413), two in `activity.test.ts` (W1414, W1415), one in `findings.test.ts` (W1416). Forced red before believed: W1410 by editing one bundled byte, W1413 by `chmod -x` on `scan`. W1410 passes for the wrong reason if it skips: the run must show it executed (not skipped) here. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

The tracker patch derives the key from the text instead of naming it: naming it is simpler and would publish a work identifier.

## Checklist

- [ ] Atril's own payload files made by code, the payload resynced to ca12600 and checked whole against its recorded commit, tools still executable · Closes: W1410, W1411, W1412, W1413
- [ ] an accepted review finding reads «aceptado» in the Libretto tab · independent · Closes: W1100 (amended), W1416
- [ ] the guard's evidence refusal reads as missing evidence · waits on box 1 · Closes: W1414, W1415
