# The proof, to be touched

Tracker: none
Targets: workspaces
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> muestrame en el boceto omo se veria el emulador , chrome, video , todos lo tipos de mensaje en el chat con interacciones

> me gusta mucho desarolla todo esto

## Reading

Fourth landing of the visual conversation (visual-chat, box 4): in a run's card, a criterion can be tried again by itself, and a screen that changed since the run before is compared with a slider. «Pedir que lo arregle» is already there (W1514).

## Decision log

### Session 2026-12-26

- Q: compare with what? → A: with the last capture the QA before took of the same screen in the same criterion, which Atril keeps when a new one is asked for; not with the base branch, which would need another app running (assumed). If wrong: it says nothing of a first QA.
- Q: which captures, when a criterion has several that changed? → A: the last one, where the criterion ends; the others are a press away, in the captures (assumed)
- Q: a video with its moments? → A: not here: no QA records one, and nothing says what its moments are. A video that a message names already plays (W1509) (assumed)
- Q: «Repetir esta prueba» on every row? → A: on those that failed or were not tried; one that passes is tried with all of them (assumed)
- Q: asked again in the middle of a test? → A: what the report says at that moment is kept; at worst a pair is missing, never a false one (assumed)
- Q: where does «Antes» live? → A: `$ATRIL_HOME/qa/<id>.before/`, one run only, gone with the work (assumed)

## Outcomes

- The person sees a test failing in the conversation, has it fixed, presses «Repetir esta prueba», and only that one is tried.
- When it comes back, the row shows the screen before and after, one over the other, and they drag, or press the arrows, to see what changed.

## Scope boundaries

In: the run's card, in the conversation and in «Todas las pruebas» (it is the same one). Out: comparing with the base branch or in the MR; more than one run back; videos; marking on the picture what changed.

## Constraints

- Captures are a model's files: only a plain file of the QA's folder, up to 2 MB, that a valid step names (W114).
- What is kept is at most one picture per criterion and screen.
- Colours by token, both themes, keyboard, no motion.

## Prior decisions

- «Antes» is what the QA before saw, kept by Atril when another is asked for, never the base branch (assumed, 2026-12-26).
- A criterion, its `view` and the platform (its file's name, or the only one of the run) tell that two captures are of the same screen: never an iPhone over an Android. A step without `view` is not compared (assumed, 2026-12-26).

## Task breakdown

- Keep the captures of the run before, and answer the pair.
- Try one again, and the slider.

## Verification criteria

- **W1637** When a QA launch (W84) has passed every check and is about to start its agent, or a test asked for again (W116) is about to be typed in the pane there is, main shall keep in `$ATRIL_HOME/qa/<id>.before/` the captures of the report there is then: for each criterion asked for (all, or the one), the last capture (W114's valid steps, up to 2 MB) of each screen. A screen is a `view` and a platform: the one the file's name starts with (`chrome-`, `android-`, `ios-`) or, without it, the only one the QA was launched on; a capture with neither, older than the launch on those devices, or written after another criterion was asked for by itself is of no screen. What was kept of the criteria asked for shall be gone first, and of no other. A test of one criterion that has to launch the QA keeps once, that one only; an ask that is refused shall keep nothing and remove nothing. A failure to keep them shall not stop the QA. The folder shall go when the work is dropped or removed.
  Proof: src/main/qa-before.test.ts the captures of the run before are kept, one per criterion and screen
  Proof: src/main/qa-before.test.ts no pair is of two devices nor of two criteria
  Proof: src/main/qa-before.test.ts a launch on the same device leaves since when as it was
- **W1638** When `atril:qa:before` (work, criterion) is asked, main shall look, for each screen of that criterion, only at its last capture in the report, and answer `{ before, now }`, two data URLs, for the last of them in the order of the steps that has a kept one that is not byte for byte the same; null if there is none, if the work is not recorded, or if the criterion is not one of its change. It shall read nothing that is not a plain file of those two folders.
  Proof: src/main/qa-before.test.ts a criterion answers its screen before and now only when it changed
- **W1639** Each row that fails or was not tried shall have, unfolded, «Repetir esta prueba», which asks to test only that criterion (W116) and leaves only that one waiting: its button shall read «Probando…» until the report has it again, and the header and «Volver a probar» shall be as W1514 has them while anything waits. While something is being sent, or any of the run waits, none of those buttons shall do anything, and they shall say so with `aria-disabled`. What fails shall be said as in the rest of the card. A row that is unfolded shall stay so when its result comes, and the one asked again shall keep its button when it passes.
  Proof: src/renderer/qa/compare.test.tsx one test is tried again by itself
- **W1640** When a row is unfolded and W1638 answers a pair, the row shall show both pictures one over the other, «Antes» at the left of a line and «Después» at its right, the line in the middle at first and moved by a native range named «Comparar antes y después», with the pointer or the arrows; it shall be asked again when the report changes. With no pair, or if a picture cannot be drawn, there shall be nothing in its place.
  Proof: src/renderer/qa/compare.test.tsx the screen before and after are compared with a slider

## Approach

`src/main/qa-before.ts` has `keepBefore(id, criterion)`, called by `launchQa` just before the split and by `qaRetest` just before it types in a live pane; when there is none, it hands the criterion to `launchQa`, the only one that keeps then; and `beforeOf(id, criterion)`. Both read the report with the reader W114 already has. The names it writes are its own (`c-<criterion>/<platform>.<view>.png`), never the model's. `Row` in `QaRun.tsx` gets the button and a small component `Compare`: two `<img>` in one box, the upper one cut with `clip-path: inset()` by the value of an `<input type="range">` over them.

| Considered | Why it lost |
|---|---|
| the base branch, launched apart | another app, another device and more plan, for every test |
| git-like history of every run | gigabytes, for a look at the last change |
| a library of sliders | a range and one line of CSS |

| Risk | What catches it |
|---|---|
| the agent writes over the capture while it is copied | kept before it is told anything |
| two sizes, from two devices | the upper one is fitted into the box of the lower; seen in the real app |
| the folder grows | one run, one per screen, gone with the work |

Rollback: revert; `<id>.before` folders stay until their works are removed by hand.

## Checklist

- [x] the run before is kept, and a pair is answered · Closes: W1637, W1638
  Evidence: qa-before.test.ts and compare.test.tsx red, then green; driven in the real app; cold review fixed · Mutation: qa-before.ts 99.1% (115/116), qa-entries.ts 98.3% (116/118), qa-ipc.ts 100.0% (1/1), qa-profile.ts 100.0% (12/12), qa-report.ts 100.0% (3/3), qa.ts 100.0% (10/10), workspaces.ts 100.0% (11/11), Compare.tsx 100.0% (24/24), QaRun.tsx 100.0% (66/66); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] tried again by itself, and compared · waits on box 1 · Closes: W1639, W1640
  Evidence: qa-before.test.ts and compare.test.tsx red, then green; driven in the real app; cold review fixed · Mutation: qa-before.ts 99.1% (115/116), qa-entries.ts 98.3% (116/118), qa-ipc.ts 100.0% (1/1), qa-profile.ts 100.0% (12/12), qa-report.ts 100.0% (3/3), qa.ts 100.0% (10/10), workspaces.ts 100.0% (11/11), Compare.tsx 100.0% (24/24), QaRun.tsx 100.0% (66/66); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

Cold review, 2026-12-26: every proof passed; four findings, all fixed.

- should-fix · sometimes · sticks: a capture of an iPhone over one of an Android, when the runs were on one device each and the names say none. Now the platform of the run is part of the screen, and one older than the launch on it is of none.
- should-fix · sometimes · sticks: when the test asked again passed, its row folded, the comparison was gone and so was the focus. Now what is unfolded stays, with its button.
- should-fix · rare · sticks: a test of one criterion that writes over another's file made a false pair in the other. Now what is written after another is asked for is not taken as its own.
- nit · sometimes · sticks: «Antes» was stretched when the sizes differ. Now it is fitted whole.
