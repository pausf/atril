# tour-skips-missing

Tracker: GitHub pausf/atril#18 (label `dogfood`). Type: **bug** — something already built behaves wrong.
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask (verbatim, issue #18 "Tour shows steps that point at nothing on a first launch")

> The tour has 25 fixed steps (src/renderer/tour/Tour.tsx). On a first launch with no works, six of them (up next, the steps, boxes, subagents, manual or automatic, score and review) have no target on screen: the card floats in the middle over an empty terminal explaining parts that don't exist yet. A missing target yields `box = null` and the step is shown anyway.
>
> Expected: skip (or fold into one summary step) the steps whose target is missing, so the count and the "3 min" promise match what the person can actually see.
>
> Found in a QA tour of the app (finding 3).

Run instruction: full Libretto flow, criterion ids W540 and up, drive the real app with a temp `ATRIL_HOME` to prove a first launch skips them, open a PR against main with "Fixes #18", never merge, never push anywhere but pausf/atril.

## Reading

Bug. Observed (reporter): first launch, no works → six steps point at nothing; the card floats centred over an empty terminal explaining parts that do not exist yet. Expected: those steps are skipped so the count and the "3 min" match what can be seen. Produced by `src/renderer/tour/Tour.tsx`: `measure()` sets `box = null` when `document.querySelector('[data-tour=…]')` finds nothing, and the render path for `box === null` is `.tip.centred`, so the step is shown anyway. W23 *permitted* it: "showing the step centred when it is not [on screen]". The criterion that would have caught it is W23's own clause, which is wrong, so W23 is amended and W540–W542 are new. Owner: `workspaces` (`Governs: src/renderer/**`).

## Decision log

### Session 2026-12-08
- Q: skip the steps with no target, or fold them into one summary step (the issue allows both)? → A: skip them (assumed: smaller, and a summary step is one more card about things that are not there; if wrong, add one centred step after the skipped ones)
- Q: which steps are skippable? → A: only the ones whose target can be absent: next-up, stages, flow-checklist, flow-subagents, mr-tools, doctor. Each gets `optional: true` in `Tour.tsx` (assumed: the issue names the first four plus start-mode and mr-tools; doctor is absent whenever no tool is missing, the same defect)
- Q: start-mode and palette never have an element by design (a dialog and an overlay). Skip them too? → A: no, they stay centred (assumed: skipping a step that can never have a target deletes it from the tour for everyone, and the issue's remedy is "steps whose target is missing"; the issue also lists start-mode, so if Pau wants it gone too, mark it `optional` and drop it from W23's centred clause)
- Q: where is "missing" decided? → A: on the Work screen at the moment "Show me" is pressed (it is always mounted, so the total is right from step 1), and on arrival at a step of another screen (those mount only when visited; today that is mr-tools alone) (assumed)
- Q: approach — the DOM decides (a `querySelector` on the step's `data-tour`), or the app passes state (works, MRs, tools) down to the tour? → A: the DOM decides (assumed: it is the same truth the spotlight already uses, so it cannot drift from what renders; passing state copies every render condition into the tour; if wrong, add a `present` predicate prop per optional step)
- Q: rejected → A: skipping only at arrival with no up-front scan (the total would change mid-tour); the tour reading app state (drift); mounting every screen hidden to scan them (invasive, loads all screens' data on launch); folding into a summary card (decided above)

## Outcomes

- A first launch with no works shows the tour without next-up, stages, flow-checklist, flow-subagents, doctor and mr-tools: each remaining step has its element highlighted, except start-mode and palette, which stay centred by design.
- "Step n of N" and the dots count only the steps that are shown, so N is what the person will actually see.
- Next and Back (and the arrow keys) never land on a skipped step.
- With everything present (works, MRs, a missing tool) the tour is the same 25 steps as today.

## Scope boundaries

In: `src/renderer/tour/Tour.tsx` (an `optional` flag on six steps, the skipping, the count); `src/renderer/tutorial.test.ts`; W23's text and W540–W542 in `workspaces`.

Out, named: folding the skipped steps into a summary card; skipping start-mode or palette; rewriting any step text; making the optional elements appear (no demo data in an empty app); the "3 min" copy in the welcome (it stays one i18n key, and the shorter tour only makes it truer); a "show again when there is something" tour. Never scoped out and honoured: keyboard operation (W25) and the text of every step are untouched.

## Constraints

- Texts go through `t()`/`useT()`; no new string is needed (the count reuses «Step {n} of {total}»).
- Only the Work screen is mounted from launch (`hidden` when another screen is active); Tasks, MR, Libretto, QA, Notices and Settings mount when visited (`App.tsx`), so their elements cannot be checked up front.
- `startAt` (dev snapshots) indexes the full `stepsOf()` list and keeps doing so.
- The real-app proof uses a temp `ATRIL_HOME`, never `~/.atril`, an unlikely CDP port and `attachVerified` (CLAUDE.md).

## Prior decisions

- 2026-11-09 (tour-new-screens): a change that adds a rail screen or a primary control owes W23 a step; W23's proof lists the targets. This change removes none of them.
- 2026-11-10 (expand-tour): tutorial copy is a claim about the code; no copy changes here.
- W23 (existing): start-mode and palette never have an element and show centred. Kept.
- The decisions logged above, 2026-12-08, all assumed (project autonomy rule): skip not fold; six optional steps; start-mode and palette stay; missing decided on Work at start and on arrival elsewhere.
- Stale in W23 and left for the amendment to fix: it says «24 steps» and lists a `flow-changes` target that no longer exists in `Tour.tsx` (25 steps).

## Task breakdown

- Prove it red (the no-works case seeds nothing: `mockApi({}, { tutorialSeen: false })`, so no works, no forge, no tool problems; it asserts the first card reads «Paso 1 de 20», mr-tools is dropped on arrival and the last step reads «Paso 19 de 19»): a first-launch case with no works asserting the six steps never show, and the count.
- Mark the six steps `optional`; skip at start and on arrival; count the shown ones.
- Keep the all-present case at 25 steps (existing test).
- Drive the real app on a temp `ATRIL_HOME`; photo; update `bocetos/novedades.html` and `fase1-nucleo.html`.
- Amend W23, add W540–W542, land.

## Verification criteria

- **W23 (amended)** When Atril launches for the first time, it shall run the tutorial over the 25 steps of «Pasos» in that order, after a welcome whose button reads «Enséñamelo · 3 min», each with its title and a text of two or three sentences (a sentence ends in «.», «?» or «!» before a space or the end), highlighting the step's `data-tour` element when it is on screen; start-mode and palette never have one and show centred, and the steps whose target is missing are skipped (W540). One test holds a case per clause.
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element
- **W540** If a step marked optional (next-up, stages, flow-checklist, flow-subagents, mr-tools, doctor) has no element in the document — for a step on the Work screen, when «Show me» is pressed; for a step on another screen, 300 ms after the tutorial reaches it — then the tutorial shall skip it, going on to the next shown step on Next and to the previous shown one on Back. An element that appears or disappears later is not re-checked.
  Proof: src/renderer/tutorial.test.ts first launch with no works skips the steps with no target
- **W541** While the tutorial runs, the step counter and the dots shall count only the steps not known to be missing, so the last step reads «Paso N de N»; a step found missing on arrival (mr-tools) leaves the count at that moment, so the total may fall once, by that step, and never by any Work step after «Show me».
  Proof: src/renderer/tutorial.test.ts first launch with no works counts only the steps it shows
- **W542** If every optional target is in the document (`document.querySelector` finds it, also inside the hidden Work screen), then the tutorial shall show all 25 steps, each reading «Paso n de 25».
  Proof: src/renderer/tutorial.test.ts first launch runs the tutorial over every element

## Approach

### Summary

`Tour.tsx` learns which steps to skip. Six steps carry `optional: true`. A `gone` set of targets holds the ones found missing; navigation hops over it and the counter counts the rest. "Missing" is a `querySelector` on the step's own `data-tour`, the same truth the spotlight uses.

### Technical context

TypeScript + React 19, tests in vitest + jsdom (`src/renderer/tutorial.test.ts`, mock API in `src/renderer/mockApi.ts`). Gates: `pnpm -s typecheck`, `lint`, `test`. Blast radius: one source file (`src/renderer/tour/Tour.tsx`), one test file, the W23 text in `.agents/specs/workspaces/spec.md` at landing, plus `bocetos/*` (local). No i18n key is added: «Step {n} of {total}» already exists. Only Work is mounted from launch (`App.tsx:431` vs `:497-503`), and `document.querySelector` also finds elements inside a `hidden` Work screen.

### The approach

- `Step` gains `optional?: true`, set on next-up, stages, flow-checklist, flow-subagents, mr-tools, doctor.
- State `gone: ReadonlySet<string>` (targets), mirrored in a ref so the arrival path reads the current set. A pure module-level `hop(i, dir, gone)` returns the next index in a direction that is not in `gone`; first and last steps (rail, appearance) are never optional, so it always lands.
- Pressing «Show me» scans the optional steps whose `screen === 'work'`, puts the missing ones in `gone` and goes to step 0. Total and dots are right from step 1.
- `next` and `prev` record the direction in a ref and call `hop`.
- On arrival, the measure effect already runs at once and again after 300 ms. If the step is optional and the element is still missing at the 300 ms pass, it adds the target to `gone` and hops in the recorded direction. Until then an optional step with no box renders hidden, so no centred card flashes. This is the path for mr-tools (the MR screen mounts only when visited), the only optional step off the Work screen.
- Counter: «Step {n} of {total}» with `n` = steps not in `gone` up to and including the current one, `total` = steps not in `gone`, recomputed live: the total is fixed after «Show me» except for a step found missing on arrival (mr-tools), which lowers it by one at that moment. First launch with nothing: «1 of 20», then «of 19» once the MR step is skipped. Dots map the same set.
- An optional step with no box renders hidden until the 300 ms pass only when its screen is not the current one at arrival; a step whose element is found at the first measure shows at once. `gone` lives in the `Tour` component, which unmounts on close, so Help → Tutorial starts clean; `startAt` skips the scan, so a dev snapshot shows the Work step it was asked for, centred if its element is missing; the arrival pass applies to steps on other screens only (a Work step is decided once, at «Show me»); the direction defaults to forward.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Fold the missing steps into one summary card | One more card about parts that are not there; the issue allows it but skipping is smaller (decision log) |
| Skip only on arrival, no up-front scan | The total would drop mid-tour, so «Step 3 of 25» would become «of 19» later |
| Pass app state (works, MRs, tools) into `Tour` and decide there | Copies every render condition of six elements into the tour; drifts the day one changes |
| Mount every screen hidden to scan them all | Loads every screen's data at launch to answer a question about a card |

### Risks

| Risk | What catches it |
|---|---|
| mr-tools' list arrives after 300 ms, so a step that would have shown is skipped | Accepted: the same race already existed (the step was centred, never highlighted); noted in the report |
| A Work element still loading when «Show me» is pressed counts as missing (the next-up strip, the doctor chip) | Accepted: the welcome card gives the data seconds to arrive; the scan reads the DOM at the press, and an element that shows up later is not re-checked (W540) |
| The first launch total falls once, 20 to 19, at the MR step | Stated in W541 and asserted by the no-works case; the drop is one step on one screen |
| A skipped step leaves the dots or counter wrong | W541's test reads «Paso N de N» on the last step and the dot count |
| Back lands on a skipped step | W540's test walks Back across every skipped step |
| The new test passes without the fix | It is seen red first: today the six steps show centred |

### Validation and rollback

Gates above. New cases in `tutorial.test.ts`: «first launch with no works skips the steps with no target» (W540), «… counts only the steps it shows» (W541); the existing «first launch runs the tutorial over every element» stays and gains an assertion that the total is 25 (W542), which is what stops the skip from passing vacuously. The two new cases are forced red against the unmodified `Tour.tsx` before the fix. Then the real app on a temp `ATRIL_HOME` over CDP: Show me, walk with Next, read the counter and the targets. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

Two places decide "missing" (the scan at start, the 300 ms pass on arrival) instead of one. A single arrival-only rule is simpler but makes the total lie; a single up-front rule cannot see screens that are not mounted. `ponytail:` marks the arrival path.

## Checklist

- [x] The tour skips optional steps whose target is missing: cases in `tutorial.test.ts` seen red against the unmodified `Tour.tsx`, then `optional` on six steps, `gone`/`hop`, the start scan, the 300 ms arrival pass and the shown-only counter and dots · Closes: W23 (amended), W540, W541, W542
- [x] Driven in the real app on a temp `ATRIL_HOME` over CDP: a first launch walks without the six steps and reads «Step 1 of 20» then «of 19» after the MR step and ends on «19 of 19» (the one drop is expected, W541); photo into `bocetos/novedades/`, `novedades.html` and `fase1-nucleo.html` updated · waits on box 1 · Closes: W540, W541 (in the real app)

Evidence, box 2 (2026-12-08): dev Atril on a temp `ATRIL_HOME`, CDP port 47913 with a launch token, attached with `attachVerified`. First launch walked with «Siguiente»: «Paso 1 de 20» … «Paso 10 de 20» (MR) … «Paso 11 de 19» (Avisos) … «Paso 19 de 19» (Apariencia). None of next-up, stages, flow-checklist, flow-subagents, mr-tools or doctor showed; start-mode and palette showed centred; every other step had its spotlight. «Terminar» closed the dialog. Photo of step 1 seen (20 dots). `bocetos/` is not in this worktree (local-only), so `novedades.html` and `fase1-nucleo.html` were not touched: left for Pau's checkout.
