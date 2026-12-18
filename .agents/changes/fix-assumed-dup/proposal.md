# fix-assumed-dup

Tracker: none
Kind: bug

## Ask (verbatim)

Arreglar las decisiones asumidas duplicadas: en el panel de Libretto la sección «N decisiones asumidas» se repite y crece en cada refresco (vistas 120 copias hermanas en la columna derecha). Causa: en src/renderer/flow/FlowPanel.tsx, BigWarning, AssumedDecisions y NewTests son hermanos con la misma key={workspaceId}; React duplica nodos con keys repetidas. Dar a cada uno una key propia (como ReviewFindings con `findings-${workspaceId}`) y añadir un test que monte el panel, lo refresque varias veces y compruebe que hay una sola sección .fassumed. Comprobar si esto explica el test inestable de src/renderer/flow/findings.test.ts. Abre la PR contra main en pausf/atril con su vídeo de prueba en ## Demo; no la fusiones.

## Reading

Bug. Observed: the «N decisiones asumidas» section repeats and grows on every refresh (120 sibling copies seen in the right column). Expected: exactly one `.fassumed` section. Produced by: three siblings in FlowPanel.tsx sharing `key={workspaceId}` (BigWarning L160, AssumedDecisions L183, NewTests L193). Same class as the lesson of 2026-11 «sibling sections keyed by the same id need their own prefix».

Targets: flow-status
Durable decisions: none

## Decision log

### Session 2026-12-18
- Q: Which siblings get their own key? → A: all three the ask names (BigWarning, AssumedDecisions, NewTests), prefixed like ReviewFindings: `bigwarning-`, `assumed-`, `newtests-` + workspaceId (assumed; if wrong, only the prefix text changes)
- Q: Does the fix have to explain the unstable `findings.test.ts`? → A: it is checked, not promised: the build runs that file repeatedly before and after and reports what it saw; no change to that test unless the duplicate is its cause (assumed; if wrong, the flake stays open and the request says so)
- Q: Is the proof in jsdom enough to show the duplication? → A: yes, if the new test is red on the current keys; if it is not red, the build stops and says so instead of shipping a test that proves nothing (assumed; if wrong, a real-app drive replaces it)
- Q: Are other repeated keys in the panel in scope? → A: only the three siblings in `LibrettoFlow`; a repo-wide key sweep is out (assumed; if wrong, queue it as its own change)
- Q: Which approach? → A: distinct prefixed keys on the three siblings; the other fork (drop the keys and reset state in effects) lost because the keys exist to reset each section's state on a work switch and effects would add code and a frame of the old work's state (assumed; if wrong, swap to effects in the same three components)
- Q: The stop before code → A: answered by the invocation (/libretto-attacca); the run carried the document into phase 6 after acting on the cold reader's findings: W1130 split into W1130–W1132 with «unreviewed» rows and a `.ftests`/`.fbig` clause that cannot pass on zero; Outcome 3 corrected (a switch resets a section, it does not keep state); the test setup named in the Approach; box 2 given a run count, a place for its result and an end; the two minor findings (unbounded «however many», the W850/W851 cross-reference) acted on in the rewording (assumed)

## Outcomes

- Reading the Libretto tab of a work whose change holds assumed decisions, the panel shows exactly one «N decisiones asumidas» section (`.fassumed`) however many times the flow, the boxes or the documents are read again, and never more rows than decisions.
- The same for the «Pruebas nuevas» section (`.ftests`) and the big-code warning: one each at most.
- After selecting another work and coming back, each section shows that work's own data and nothing of the other's, still once (the 2026-11 `assumed.test.ts` lesson stays true: the keys are what reset a section on a switch; its own test is the proof and must stay green).

## Scope boundaries

**In:** `src/renderer/flow/FlowPanel.tsx` (`LibrettoFlow`): a key of its own for `BigWarning`, `AssumedDecisions` and `NewTests`; one new test file `src/renderer/flow/dupkeys.test.ts`; a check of what `findings.test.ts` does under repetition.

**Out (named):** any other component or any other repeated key in the app; changes to what a section says or looks like; rewriting `findings.test.ts` unless the duplicate is proven its cause; a key lint rule.

Never scoped out and respected: nothing here touches a trust boundary, secrets, or data written to disk.

## Constraints

React 19.3: two siblings with one key are a warning and undefined behaviour (duplicated or dropped nodes on update); each child of one parent needs a key unique among its siblings. Keys are not part of the DOM, so the proof counts nodes, not keys. Tests use jsdom and the mock API; texts through `t()`, no new text is added.

## Prior decisions

- 2026-11 lesson (add-assumed… `assumed.test.ts`): sibling sections keyed by the same id need their own prefix; `ReviewFindings` already uses `findings-${workspaceId}`. Same fix, same naming.
- Assumed (2026-12-18, attacca): the prefixes are `bigwarning-`, `assumed-`, `newtests-`; if wrong, rename only.
- Assumed (2026-12-18, attacca): the `findings.test.ts` link is investigated and reported, not promised; if wrong, the flake stays open.
- Assumed (2026-12-18, attacca): only `LibrettoFlow`'s siblings are in scope; if wrong, queue a sweep.
- Ceiling: the proof is jsdom + mock API; a real Electron refresh was not driven by the test (the demo does it).

## Task breakdown

- Prove the duplicate: a test that mounts the panel with assumed decisions, a building stage and a big checklist, refreshes it several times, and counts `.fassumed`, `.ftests`.
- Give the three siblings their own keys.
- Run `findings.test.ts` repeatedly before and after, and say what it showed.

## Verification criteria

- **W1130** While the selected work's current change has at least one unreviewed assumed decision (W851), the Libretto tab shall hold exactly one `.fassumed` section with one row per unreviewed decision, however many times the work's stage is announced again, its boxes are read again (F38's 3-s tick) and its `proposal.md` is rewritten.
  Proof: src/renderer/flow/dupkeys.test.ts the assumed decisions section stays single across refreshes
- **W1131** While the stage is Construir and `flow.tests` answers at least one file and the boxes' `total` is above `WARN_AT`, the Libretto tab shall hold exactly one `.ftests` section with one row per file and exactly one `.fbig` warning, however many times the stage is announced again and the boxes are read again; a test that finds no `.ftests` or no `.fbig` before the refreshes fails, so that zero never satisfies it.
  Proof: src/renderer/flow/dupkeys.test.ts the tests and big-code sections stay single across refreshes
- **W1132** When the person selects a second work whose change holds other assumed decisions and then the first again, the Libretto tab shall show once the decisions of the selected work only, each time.
  Proof: src/renderer/flow/dupkeys.test.ts the sections stay single and follow the work after switching and back

## Approach

### Summary

Three siblings in `LibrettoFlow` share `key={workspaceId}`. Give each a key of its own, with the prefix style `ReviewFindings` already uses, and prove it with one test that refreshes the panel and counts sections.

### Technical context

TypeScript, React 19.3, vitest 5 + Testing Library in jsdom, through `App` with `mockApi` (as `assumed.test.ts` and `findings.test.ts` do). Gates: `pnpm -s typecheck`, `lint`, `test`. Blast radius: 1 source file (`FlowPanel.tsx`, 3 lines), 1 new test file, the spec on landing.

### The approach

In `FlowPanel.tsx`: `BigWarning key={`bigwarning-${workspaceId}`}`, `AssumedDecisions key={`assumed-${workspaceId}`}`, `NewTests key={`newtests-${workspaceId}`}`. The new `dupkeys.test.ts` goes through `App` and `mockApi` with fake timers (as `newtests.test.ts` does): a work at stage `construir` whose `proposal.md` holds two unreviewed assumed decisions, `boxes` with `total` = `WARN_AT + 1` (imported from `./warn`) and `tests` answering two files. It first asserts `.fassumed`, `.ftests` and `.fbig` are each present once (so zero cannot pass), then repeats five times: `api.pushFlow` of the same stage, a rewritten `docs` answer, and `advanceTimersByTimeAsync(3000)`; and asserts the counts again. A second case selects a second work with a different decision and goes back. `assumed.test.ts` is the existing proof that a switch resets state and is re-run, not changed. Written first, seen red on the current keys (the build stops if it is not red). Then `findings.test.ts` is run repeatedly before and after.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Drop the three keys, reset state with effects on `workspaceId` | The keys are what resets each section's state on a work switch (2026-11 lesson); effects add code and a frame of the old work's state |
| One wrapper element with a single key around the three | Changes the DOM shape the sections' CSS and the tour rely on, for no gain |

### Risks

| Risk | Mitigation |
|---|---|
| The new test passes on the old keys (jsdom does not reproduce the duplicate) | The build runs it against the old keys first and stops if it is green |
| A distinct key changes remount behaviour on switch | The same test switches work and back; `assumed.test.ts` stays green |
| `findings.test.ts` is flaky for another reason | Reported as found, not claimed fixed |

### Validation and rollback

Gates above plus the new test red first. The test that could pass for the wrong reason is the new one: it must be seen red on the old keys. Rollback: one revert, nothing migrates.

### Complexity deliberately kept

None.

## Checklist

- [ ] the three siblings keyed apart, proved by `dupkeys.test.ts` seen red on the old keys (the red output pasted in the closing Evidence line; if it is green on the old keys the box stays open and the run stops without a request) · Closes: W1130, W1131, W1132
- [ ] `findings.test.ts` run 10 times before and 10 after the fix (`pnpm exec vitest run src/renderer/flow/findings.test.ts`), the pass counts written in this box's Evidence line and in the request's description under «findings.test.ts»; no change to that file unless a failure shows the duplicate as its cause · waits on box 1 · Closes: none (an investigation the ask requested; W1130–W1132 are closed by box 1)
