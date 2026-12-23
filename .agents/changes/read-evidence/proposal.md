# Read the proof where Libretto now writes it

Targets: flow-status
Durable decisions: the ones in Prior decisions below

## The ask

> revisa lo ultimo de libretto para meterlo en atril tb la nuevas skills etc

The reading: the bundled payload already equals Libretto main (3d568f6 changes no skill, agent or command since the
bundled 5361bc9). What is missing is in the app: since v0.49.0 `create-pull-request` puts the videos under `## Evidence`,
and Atril only looks under «Demo», so it says «La MR no lleva vídeo de prueba» on an MR that has one; and no button uses
the new `/libretto-pr`.

## Decision log

### Session 2026-12-23
- Q: does an «Evidence» section need its four items for the warning to go? → A: no: the warning is about the video; the guard already refuses fewer than four before the MR exists (assumed; if wrong, W1130 counts items)
- Q: what does the warning's main button do? → A: it asks the work's agent, sending `/libretto:libretto-pr`, only on the press (assumed)
- Q: where does «Abrir en GitHub ↗» go? → A: out of the warning: the MR's page has it, and a warning has one fix and «Volver a comprobar» (assumed; if wrong, it comes back as a third button)
- Q: (spec-reviewer) which buttons does a failed send have, and what if the agent is gone? → A: one, «Volver a intentar», or «Volver a abrir» (W661's `ReplyProblem`) when it is gone (assumed)
- Q: (spec-reviewer) the proof-video outcome in the capability spec? → A: rewritten at landing: a proof section, «Evidence» or «Demo», and «pedírselo al agente» instead of opening the MR
- Q: bundle the open Libretto request (#97)? → A: no: only what is in Libretto's main is bundled (assumed)

## Outcomes

- An MR whose video is under an «Evidence» heading shows no missing-video warning, as one under «Demo» does not.
- The warning offers «Pedírselo al agente»: the work's agent gets `/libretto:libretto-pr`, which records the videos and updates the MR.

## Scope boundaries

**In:** `src/main/flow/proof.ts`, `src/renderer/flow/ProofVideo.tsx`, their tests, `src/preload/i18n-es.ts`; `src/renderer/styles.css` (a warning's buttons keep their left edge and a gap when they wrap); `src/renderer/setup.test.ts` (a test that failed now and then).
**Out:** counting evidences; opening an MR that does not exist yet; a button for `/libretto-converge`; changing Libretto.

## Constraints

- No Claude call without a press. The text goes through `status.compose` (W204), as «Separa en MRs» does.

## Prior decisions

- The warning reads both headings, because MRs opened before Libretto v0.49.0 carry «Demo» and the guard still accepts it.

## Task breakdown

- The «Evidence» heading read as «Demo» is.
- The warning's button that asks the agent.

## Verification criteria

- **W1130** (amended) `hasProofVideo(description)` shall answer `true` when and only when the description holds a proof section — an ATX heading line (`#` to `######` then a space) whose text matches `\b(Demo|Evidence)\b` in any case (so `Demo:`, `Demo-video`, `🎬 Demo` and `Evidence` count, `Demos`, `Demo_1` and `Evidences` do not), running to the next ATX heading of the same or a higher level or the end; or a line that is only `**Demo**`, `**Demo:**`, `**Evidence**` or `**Evidence:**` (spaces around allowed), running to the next ATX heading or the end — inside which a Markdown link or image target `](x)`, an HTML `src="x"` or `href="x"` (single or double quotes), or a bare `http://` or `https://` URL has a path (the part before `?` or `#`) ending in `.gif`, `.mp4`, `.mov` or `.webm` in any case, or starts with `https://github.com/user-attachments/assets/`. A `null` or empty description, a video link outside every proof section, a word like `Demos` or `demonstration`, a proof section with only a `.png`, and a file name in prose (`see x.mp4`) answer `false`; a `## Demo` section closed by a `### Notes` sub-heading holding the video still answers `true` (a lower level does not close it), while one closed by `## Notes` does not. Ceiling: one test holds a case per clause; the evidences are not counted, Libretto's guard does that before the MR exists.
  Proof: src/main/flow/proof.test.ts a demo section with a video link is proof
  Proof: src/main/flow/proof.test.ts an evidence section with a video link is proof
- **W1131** (amended) `createProofCheck({ mrFor, target, readMr })`'s `proof(id, fresh)` shall call `mrFor(id, fresh)`, answer `null` when it answers `null` or `target(url)` is `undefined`; `{ url, forge, video }` with `video = hasProofVideo(description)` when `readMr` answers a state; `{ error, detail, fix? }` as `readMr` gives it when it answers a Problem (`detail` `''` when it has none); and, if `mrFor` or `readMr` throws, `{ error: «No he podido comprobar si la MR lleva vídeo de prueba.», detail: <the thrown message> }`. `mrFor(id, true)` shall list the forges again even when the last listing is under 60 s old, and `mrFor(id)` shall keep W174's reuse. `index.ts` shall register it as `atril:flow:proof` with `qaPublish.mrFor`, `guards.threadTarget` and `createQaHosting`'s `readMr`, each replaced by the fake forge's when `ATRIL_FAKE_QA_FORGE=1`. Ceiling: one test holds a case per clause.
  Proof: src/main/flow/proof.test.ts the answer per work and its failures
  Proof: src/main/qa-publish.test.ts a fresh ask lists the forges again
- **W1132** (amended) When a work is selected and `flow.proof(id, false)` answers `{ video: false }`, the right panel shall show, between its tabs and the tab's content, on both tabs and whatever the work's flow state, a `Problem` with «La MR no lleva vídeo de prueba», «Pídeselo al agente: graba la app haciendo el cambio y los tests en verde, y los enlaza en la descripción de la MR.», a button «Pedírselo al agente» (W1440) and a second «Volver a comprobar» that asks `flow.proof(id, true)`; with `{ video: true }` or `null` it shall show nothing. The window shall ask once per selected work (switching tabs, or the flow changing stage, does not ask again) and on each press, never on the boxes tick, and only the newest ask's answer shows: an answer for a work no longer selected, or older than a later press's, is dropped. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/proofvideo.test.ts an mr without a proof video says so and checks again
  Proof: src/renderer/flow/proofvideo.test.ts a video or no mr shows nothing and the tick does not ask
  Proof: src/renderer/flow/proofvideo.test.ts tabs do not ask again and only the newest answer shows
- **W1440** When «Pedírselo al agente» is pressed, the panel shall call `status.compose(id, '/libretto:libretto-pr')` once, with both buttons disabled until it answers and any check still out dropped; on `{ ok }` it shall replace the sentence with «Enviado. Cuando el agente termine, vuelve a comprobarlo.» and leave «Volver a comprobar» as the only button, until a new check answers; on `{ error }`, or if the call rejects, it shall show that error (a rejection's message) as the warning's title with «La MR sigue sin vídeo de prueba.» and one button: «Volver a intentar», which sends it again, or, when the answer carries `fix: 'reopen'`, «Volver a abrir», which does what W661 does and then shows the warning with its two buttons again. Nothing shall be sent without a press. Ceiling: one test holds a case per clause.
  Proof: src/renderer/flow/proofvideo.test.ts the warning asks the agent for the video
  Proof: src/renderer/flow/proofvideo.test.ts a check still out when the agent is asked does not bring the button back

## Approach

### Summary

Two regular expressions in `proof.ts` accept a second word; `ProofVideo.tsx` gets one `sent` state.

### Technical context

TypeScript, React 19, vitest. Four source files and two test files. `status.compose` pastes into the agent's pane, and every
Atril agent loads the bundled plugin (`--plugin-dir`, `src/main/agent.ts`), so `/libretto:libretto-pr` exists there.

### The approach

`DEMO` and `BOLD` match `Demo|Evidence`; `hasDemoVideo` becomes `hasProofVideo`. The component keeps `sent`
(`'no' | 'sending' | 'yes' | { error }`), reset by every answer to a check, and passes `Problem` its existing props.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Count four evidences as the guard does | An MR with a video and three items would read «no lleva vídeo», which is false. |
| Write «Demo» again in Atril's copy of the skill | It would undo Libretto's rule in the copy, and MRs opened from a terminal would still warn. |

### Risks

| Risk | What catches it |
|---|---|
| The agent is mid-turn | Claude Code queues what is typed, as with the composer (W204). |
| A real Claude Code running `/libretto:libretto-pr` from a paste | Untested with a real agent: said in the MR. |

### Validation and rollback

`pnpm check`, `pnpm mutate` on both files, the app driven with a fake forge. One revert.

### Complexity deliberately kept

None.

## Checklist

- [x] a video under «Evidence» counts as proof · Closes: W1130, W1131
  Evidence: proof.test.ts red then green; driven in the app with a fake MR 41: the warning leaves once the video is under «Evidence» · Mutation: 96.20% (76/79, floor 80), three starting lists, equivalent
- [x] the warning asks the agent · Closes: W1132, W1440
  Evidence: proofvideo.test.ts red then green; driven in the app: the command reaches the work's terminal once per press, buttons 6px apart with and without a detail · Mutation: 89.55% (60/67, floor 80), one then killed by hand, six equivalent (allowlist)

## Review findings
- fixed: a check still out when the agent was asked brought the button back, so the command could be sent twice — it is dropped now, test seen red first
- fixed: the new button spacing halved the bottom padding of warnings with a detail — measured, 13 px with and without
- fixed: two buttons in a notice card were 12 px apart — the card's own rule is gone, 6 px measured
