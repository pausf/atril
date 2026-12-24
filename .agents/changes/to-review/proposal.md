# To review: finished work and its proof on one card

Targets: workspaces
Durable decisions: the ones in Prior decisions below

## The ask

> Quiero que esa aplicación sea mejor […], qué tenga libretto Como harness

> de momento solo codex pero me gusta el 1 2 3

(the «2»: on finishing, one screen with what was promised, the proof of each point, what the reviewer found and what was
assumed, to accept or send back)

> tu sigue haciendo cosas, afinando todo sin parar no me pregunte trabaja 24h

The reading: today a finished work says «terminado» and nothing else. Libretto deletes the change folder when it lands, so
by then the panel shows neither the boxes nor their proof. The card brings them back from git.

## Decision log

### Session 2026-12-24
- Q: a new screen, or a card? → A: a card on the work, above its terminal, as «Mientras no estabas» (assumed; if wrong, the card becomes a screen with the same data)
- Q: what is a row? → A: a box: it is written in plain words and carries its proof; the criteria it closes are inside, one press away (assumed)
- Q: which states show it? → A: a finished agent, open; an agent waiting, folded to one line, since the usual question then is «push?» (assumed)
- Q: what does accepting mean? → A: the person saw this commit: the card goes until the branch has a new one. Nothing is pushed or merged (assumed)
- Q: and sending it back? → A: words to the agent through the composer's path; the box starts with the parts that have no proof (assumed)
- Q: the sidebar's label and «Qué me toca»? → A: the next change (assumed): this one is what the person looks at, that one how they find out
- Q: the reviewer's findings and the assumed decisions, already in the panel while the folder exists? → A: the card shows them only once the change has landed, when the panel no longer can (assumed): each thing shows once
- Q: (spec-reviewer) the card could leave the terminal nothing in a low window? → A: the terminal keeps 216 px, the card shrinks to 64 px, the away card to 15vh and away below 760 px, where both pushed the composer out by 60 px (W1449) (assumed)
- Q: (spec-reviewer) what does «no change folder left» mean, and do merged-in changes count? → A: the panel's own rule, queued ideas never count; only the branch's own line (assumed)
- Q: (spec-reviewer) does «Enviado al agente» outlive the state change? → A: no: the work reading «trabajando» is the confirmation from then on (assumed)
- Q: (spec-reviewer) which spec owns the reader? → A: flow-status, in `spec-flow-status.md` (assumed)

- Q: (drive) a work asking a permission halfway through the build showed «Por revisar» and squeezed the answer? → A: while waiting, only with every part closed, and not in a low window (assumed)

## Outcomes

- Selecting a finished work shows «Por revisar»: each part of the change, whether it has proof, and the proof in the document's words.
- It works after landing, when the change folder is only in git, and then it also shows the reviewer's findings and the assumed decisions.
- «Aceptar» puts the card away until the branch has another commit. «Devolver…» sends the agent what is missing.

## Scope boundaries

**In:** `src/main/flow/review.ts` (new), one line in `src/main/index.ts`, `src/main/flow/report.ts` (carries the new call, so `index.ts` keeps its ceiling), `src/preload/api.ts`, `src/preload/index.ts`, `src/preload/i18n-es.ts`, `src/main/ui.ts` (`reviewed`), `src/renderer/components/ReviewCard.tsx` (new), `src/renderer/components/Workspace.tsx`, `src/renderer/App.tsx`, `src/renderer/styles.css`, `src/renderer/mockApi.ts`, the user map.
**Out:** the sidebar's label, notices and «Qué me toca»; opening or merging the MR from the card; running the proofs again; a work in review mode (someone else's MR); works without Libretto.

## Constraints

- No Claude call but the person's «Enviar». Reading is git and files.
- `src/main/index.ts` holds at most 1106 lines.
- The terminal keeps W337's 180 px.

## Prior decisions

- A landed change is read from the commit that deleted its folder: `git show <commit>^:<path>`. Nothing is copied to `~/.atril`.
- A box with no `Evidence:` line says «sin prueba» even when it is closed: a ticked box is a claim.
- `reviewed` keeps one commit per work, not a list: only the last accepted one matters.

## Task breakdown

- What was promised and proved, read from the folder or from git.
- The card, with its proof, for a finished or waiting work.
- Accept, and send back.

## Verification criteria

- **W1444** While the selected work's agent is `done` and its branch is not merged, when `flow.review` answers a review, the work screen shall show, right under the header and the «Mientras no estabas» card, a region named «Por revisar» with «{n} de {m} partes con prueba» and one row per point: its text and, under it, «Prueba: {evidence}» cut to two lines; a closed box without proof says «Hecha, sin prueba» and an open one «Sin terminar». Pressing a row shall unfold its whole proof, its mutation line and each criterion with its id, text and tests. Criteria no box names shall show in one row, «Sin casilla que lo cierre», with their ids and texts. With `dirty` above 0 it shall say «{n} archivos sin commit» («1 archivo sin commit»). The window asks again when the work, its agent's state or its flow changes, and drops the answer for an earlier one. Ceiling: one test holds a case per clause.
  Proof: src/renderer/review.test.ts a finished work shows each part with its proof
  Proof: src/renderer/review.test.ts a change of the flow reads the work again
- **W1445** While `landed` is true, the card shall also show «Lo que vio el revisor», folded, with the lines `findingsOf(doc)` gives and their states, and «Decisiones que tomó solo», folded, with `assumedOf(doc)`; each only when it has lines. While the change folder exists it shall show neither.
  Proof: src/renderer/review.test.ts a landed work also shows the findings and the assumed decisions
- **W1446** While the selected work's agent is `needs-you` and every point is closed, the card shall show folded, only its title and count, with a button that unfolds it (and then the uncommitted files) and no «Aceptar» nor «Devolver…». With a point still open, in any other state, on a merged branch, or with a `null` review there shall be no card.
  Proof: src/renderer/review.test.ts a waiting work keeps it folded and other states have no card
- **W1447** When «Aceptar» is pressed, the window shall store `reviewed: { [id]: head }` with `ui.set` and take the card away; it shall stay away while `head` is the stored one, also after a restart, and come back when the work finishes with another. `patchUi` shall merge `reviewed` key by key and drop a value that is not a 40- to 64-digit lowercase hex id.
  Proof: src/renderer/review.test.ts accepting puts the card away until another commit
  Proof: src/main/ui.test.ts reviewed commits merge per work
- **W1448** When «Devolver…» is pressed, a text box named «Qué falta» shall open, already holding «Falta la prueba de: «{text}», «{text}».» when some box has no proof, and otherwise empty; «Enviar» shall be disabled while it is blank or a send is out, and shall call `status.compose(id, 'Te devuelvo el trabajo. ' + text)` once; on `{ ok }` the box closes and «Enviado al agente» shows until the agent's state changes, when the card goes (W1446) and the work reads «trabajando»; on an error or a rejection the text stays and the composer's problem shows (W661), with «El trabajo sigue como estaba.». «Cancelar» and Escape close it and send nothing; closing it gives the focus back to «Devolver…». Ceiling: one test holds a case per clause.
  Proof: src/renderer/review.test.ts sending it back tells the agent what is missing
- **W1449** The card's rules (`.review…`) shall use only colour tokens and give it `max-height: 45vh`, `overflow-y: auto`, `flex-shrink: 1` and `min-height: 64px`; while it shows, `.panes` shall keep `min-height: 216px` (W337's 180 px and the terminal's header) `.away` shall be at most `15vh`, and hidden when the window is 760 px high or less, as is the card of a waiting work (the answer comes first), and a waiting work's card shall be at most `25vh`, with `.panes` at `min-height: 286px` (the question strip's 64 px too) and no `.away` beside it, so in a 640 px high window the terminal keeps its 180 px and the card scrolls. Ceiling: jsdom has no layout; the test reads the rules, and the real window is measured at 640 px in the drive.
  Proof: src/renderer/review.test.ts the card leaves the terminal its room
- **W895** (amended) The card (`.away`) shall have `max-height: 30vh` (`15vh` while the «Por revisar» card shows, and hidden then in a window of 760 px or less or beside a waiting work's card, W1449), `overflow-y: auto` and `flex-shrink: 0`, and its rules (`.away…`) shall use only colour tokens, so W337's terminal minimum holds. Ceiling: jsdom has no layout; the test reads the rules from `styles.css`, the real window is seen in the photo.
  Proof: src/renderer/away.test.ts the card scrolls inside itself

## Approach

### Summary

One reader in main turns the change document into parts with proof, from the folder or from the commit that deleted it. One
card in the window draws it.

### Technical context

Electron, TypeScript, React 19, vitest. `listBoxes`, `splitCloses` and `criterionText` already read boxes and ids;
`findingsOf` and `assumedOf` already read the other two lists. `createReport` already has the work, its base and `run`.

### The approach

`src/main/flow/review.ts` exports `readReview`. `createReport` returns `review(id)` beside `copy(id)`. The window's
`ReviewCard` is keyed by work and asks on state and flow changes.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Keep a copy of the document in `~/.atril` before landing | A second truth that goes stale; git already has the text. |
| A row per criterion | EARS sentences read badly at a glance and one proof repeats under each. |
| A screen of its own in the rail | One more place to go; the person is already on the work when it finishes. |

### Risks

| Risk | What catches it |
|---|---|
| A squashed branch has no commit that deleted the folder | `null`, no card; W1441's case. |
| The card pushes the terminal out in a low window | W1449, measured in the drive. |

### Validation and rollback

`pnpm check`, `pnpm mutate` on the new files, the app driven with a landed work. One revert; `reviewed` in `ui.json` is ignored
by an older version.

### Complexity deliberately kept

None.

## Checklist

- [x] a finished work shows each part and its proof, from the folder or from git · Closes: W1441, W1442, W1443, W1444, W1445, W1446, W1449, W895
  Evidence: review.test.ts (main and window) red then green; driven in the app with a landed work: parts, proof and findings read back from git; at 640 px high the terminal keeps 180 px and the composer stays inside · Mutation: review.ts 99.10% (110/111), ReviewCard.tsx 99.07% (212/214), closes.ts 96.91% (188/194), floor 80, survivors killed after
- [x] accept it or send it back · Closes: W1447, W1448
  Evidence: review.test.ts and ui.test.ts red then green; driven in the app: the words reach the agent's terminal, accepting takes the card away · Mutation: ui.ts 90.00% (135/150, floor 80), survivors killed after or in the allowlist

## Review findings
- fixed: with a question on screen, unfolding the card cut 56 px of the terminal at 800 px high — the strip's room is kept too
- fixed: the folded card also showed the uncommitted files — only title and count now
- fixed: closing «Qué falta» lost the keyboard's place — the focus goes back to «Devolver…»
- fixed: a document git could not read left its criteria out in silence — no card instead
- fixed: the two-line cut and the flow change had no test — both have one
