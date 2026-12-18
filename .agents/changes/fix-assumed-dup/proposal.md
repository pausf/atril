# fix-assumed-dup

Tracker: none
Kind: bug

## Ask (verbatim)

Arreglar las decisiones asumidas duplicadas: en el panel de Libretto la sección «N decisiones asumidas» se repite y crece en cada refresco (vistas 120 copias hermanas en la columna derecha). Causa: en src/renderer/flow/FlowPanel.tsx, BigWarning, AssumedDecisions y NewTests son hermanos con la misma key={workspaceId}; React duplica nodos con keys repetidas. Dar a cada uno una key propia (como ReviewFindings con `findings-${workspaceId}`) y añadir un test que monte el panel, lo refresque varias veces y compruebe que hay una sola sección .fassumed. Comprobar si esto explica el test inestable de src/renderer/flow/findings.test.ts. Abre la PR contra main en pausf/atril con su vídeo de prueba en ## Demo; no la fusiones.

## Reading

Bug. Observed: the «N decisiones asumidas» section repeats and grows on every refresh (120 sibling copies seen in the right column). Expected: exactly one `.fassumed` section. Produced by: three siblings in FlowPanel.tsx sharing `key={workspaceId}` (BigWarning L160, AssumedDecisions L183, NewTests L193). Same class as the lesson of 2026-11 «sibling sections keyed by the same id need their own prefix».

Targets: flow-status

## Decision log

### Session 2026-12-18
- Q: Which siblings get their own key? → A: all three the ask names (BigWarning, AssumedDecisions, NewTests), prefixed like ReviewFindings: `bigwarning-`, `assumed-`, `newtests-` + workspaceId (assumed; if wrong, only the prefix text changes)
- Q: Does the fix have to explain the unstable `findings.test.ts`? → A: it is checked, not promised: the build runs that file repeatedly before and after and reports what it saw; no change to that test unless the duplicate is its cause (assumed; if wrong, the flake stays open and the request says so)
- Q: Is the proof in jsdom enough to show the duplication? → A: yes, if the new test is red on the current keys; if it is not red, the build stops and says so instead of shipping a test that proves nothing (assumed; if wrong, a real-app drive replaces it)
- Q: Are other repeated keys in the panel in scope? → A: only the three siblings in `LibrettoFlow`; a repo-wide key sweep is out (assumed; if wrong, queue it as its own change)

## Outcomes

- Reading the Libretto tab of a work whose change holds assumed decisions, the panel shows exactly one «N decisiones asumidas» section (`.fassumed`) however many times the flow, the boxes or the documents are read again, and never more rows than decisions.
- The same for the «Pruebas nuevas» section (`.ftests`) and the big-code warning: one each at most.
- The three sections keep their state when the person selects another work and comes back (the 2026-11 `assumed.test.ts` lesson stays true).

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

- **W1130** While the selected work's current change has at least one unreviewed assumed decision (W850), the Libretto tab shall hold exactly one `.fassumed` section, and at most one `.ftests` section, however many times the flow stage, the boxes and the documents of that work are announced again; the rows of `.fassumed` shall be as many as the decisions. After selecting another work and back, the same shall hold. One test holds a case per clause (several refreshes, the counts, the rows, a switch and back).
  Proof: src/renderer/flow/dupkeys.test.ts the assumed decisions section stays single across refreshes
  Proof: src/renderer/flow/dupkeys.test.ts the sections stay single after switching work and back
