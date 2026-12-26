# Your MRs by whose turn it is, the most critical first

Tracker: none
Targets: mr
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> acuerdate que cada MR tiene calficacion de criticidad etc.... enseñame bocetos de como se conetsta como s even los comentarios etc.. el gestor de MR

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

## The reading

Second landing of the approved sketch «Ramas, MR y comentarios en Atril»: the list. Today it says whose MR it is (Mías, Me toca revisar, Sigo); what the person needs to know is what waits for them, and within it what matters most.

## Decision log

### Session 2026-12-26
- Q: is the sketch right? → A: «me gusta el boceto de la mr asi que tira hacia alnte y desarrolla»
- Q: where does the criticality come from? → A: from the risk Claude gives when an MR is scored: 5 critical, 4 high, 3 medium, 1 and 2 low (assumed)
- Q: is every MR scored by itself? → A: no: it spends the person's plan. «Puntuar» on each row, and one button that scores all that lack it, saying how many (assumed)
- Q: where does an MR with no score go? → A: after the high ones and before the medium ones, and «Solo altas y críticas» keeps it: what nobody has looked at is not known to be harmless (assumed)
- Q: a score of an earlier commit? → A: it still orders, marked «De un commit anterior» as today (assumed)
- Q: the MRs of followed projects? → A: their own group, last, folded as the person leaves it, by date (assumed)
- Q: «Aprobar» on the page, as the sketch has? → A: not here: it goes with the code in depth, landing 3 (assumed)

## Outcomes

The MR screen shows four groups: «Te toca a ti», «Esperando a otros», «Listas para fusionar» and «Sigo». In the first three the most critical is on top, and each row says in words how critical it is, whose it is and its branch, how its checks are and how many threads wait for the person. One press leaves only the high and critical ones. One press scores the ones that lack a score.

## Scope boundaries

In: groups, order, criticality in words and colour, threads waiting per MR of yours, the filter, scoring the rest at once, the page's header saying the criticality and why. Out: automatic scoring, approving, branches, creating an MR, filters by project or author, changing how the score is made.

## Constraints

- No Claude call without a press.
- Reading threads costs forge requests: only for the person's own MRs that have comments, at most 20, and only again when the MR changed.
- `src/main/index.ts` is at its limit of lines.
- Colour is never the only sign: the word is always there.

## Prior decisions

- Criticality is the score's risk with a name; there is no second scale and nothing else is stored.
- What waits for the person is worked out in the window from the listing, by one pure function that the list, J/K and the counts share.
- `waiting` of a row is counted by main with the same rule as «Te toca responder» (M20); when it cannot be read the row says nothing about it, never zero.
- `src/main/forge/waiting.ts` is the mr capability's: its `Governs:` gains it when this lands. It is wired from `talk.ts`, that already holds the threads, not from `index.ts`.
- The lists of main (M1, M2) do not change: only how the window groups them.

## Task breakdown

- group by whose turn, ordered by criticality
- count the threads that wait
- filter and score the rest
- the page says how critical it is and why

## Verification criteria

- **M69** The MR screen shall show, in this order, the sections «Te toca a ti», «Esperando a otros», «Listas para fusionar» and «Sigo», each with its count, and an MR in only one: «Te toca a ti» holds every MR of Me toca revisar, and those of Mías that are in conflict, whose CI fails or that have a thread waiting for the person (M71); «Listas para fusionar» the rest of Mías that are `mergeable` with their CI passing or with none; «Esperando a otros» the rest of Mías; «Sigo» those of Sigo. A section with nothing shall show «Nada por aquí.» — while no forge failed (M6) —, and a list that has more in the forge (M8) shall say «Hay más: ábrelas en {forge}» once, under the last section. And «Sigo» with nothing shall not show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/manager.test.ts the mrs are grouped by whose turn it is
- **M70** In the first three sections the rows shall go by criticality — «Crítica» (risk 5), «Alta» (4), no score, «Media» (3), «Baja» (1 or 2) — and then the most recently updated first; «Sigo» by date alone. Each row of the first three shall say its criticality as a word with its colour, or «Sin puntuar»; those of «Sigo», that are never scored (M12), shall say neither. While an MR is scored again it shall keep the criticality it had. J/K and «{i} de {n}» (M43) shall follow the order on screen, a folded section included. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/manager.test.ts the most critical goes first
- **M71** When the lists load, main shall count for each MR of Mías that has comments, 20 at most between both forges and the most recently updated first, the threads that wait for the person by M20's rule, resolved ones apart, and give it as the row's `waiting`; it shall not read again the threads of an MR whose `updatedAt` has not changed, and if they cannot be read, or on GitHub come without their state (M58), then the row shall carry no `waiting` and be asked for again on the next load. An MR with more than what M19 reads shall count what was read. When a reply or a resolution of Atril goes well for an MR, its count shall be forgotten, so that the next load reads it again. A row with `waiting` over 0 shall say «{n} sin contestar». Ceiling: one test holds a case per clause.
  Proof: src/main/forge/waiting.test.ts the threads that wait are counted once per change
  Proof: src/renderer/mr/manager.test.ts the mrs are grouped by whose turn it is
- **M72** «Solo altas y críticas» shall be a pressed-or-not button that leaves in the first three sections only «Crítica», «Alta» and «Sin puntuar», each of the three saying at its foot «{n} más, menos críticas» for those it hides, and then not «Nada por aquí.»; a section's count shall be of all it holds; J/K shall pass over the hidden ones, the one that is open apart; its state shall last while Atril is open. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/manager.test.ts only the high and critical ones
- **M73** While some MR of Mías or Me toca revisar has no score and none is being worked out for it, the screen shall offer «Puntuar las {n} que faltan», with the note «Usa tu plan de Claude»; pressing it shall ask for each of them once, in the order on screen; loading or opening the screen shall ask for no score. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/manager.test.ts the ones with no score are scored at once
- **M74** Where an MR has a score, its page shall show the criticality beside the title and a line «Por qué es {criticality}» with Claude's reason, as plain text, under the header; with no score neither shall show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/manager.test.ts the page says how critical it is and why
- **M3** (amended) Each row shall show the title, the criticality (M70), whose it is — «Tuya» or «{author} te pide revisión», in «Sigo» «De {author}» —, the project and the branch when known, its score cell (M12, M13, M15: «Puntuar», «En cola», «Puntuando…», the chips, «De un commit anterior» or the error), the CI state, «En conflicto» (M40), «{n} sin contestar» (M71), the size — «+added −removed · N archivos» on GitHub, «N archivos» on GitLab — and the age («hace 3 h», «hace 2 d»).
  Proof: src/renderer/mr/mrs.test.ts the mr screen shows the rows of every list
- **M6** (amended) If one of a forge's requests fails, then the screen shall keep every MR that forge did return and the other forge's MRs, and show above the sections, per failed forge, its W150 problem with «No puedo enseñarte tus MRs de {forge}.» under it, its button («Volver a comprobar» loads again; «Abrir Ajustes» opens Ajustes) and the detail folded; while any forge failed, an empty section shows no «Nada por aquí.».
  Proof: src/main/forge/mrs.test.ts one forge failing keeps the other
  Proof: src/renderer/mr/mrscreen.test.ts a failed list shows its problem and no empty sections
- **M43** (amended) When the person activates an inbox row, the MR screen shall show, with no modal and without the inbox, the page across the screen — «‹ Tus MR» followed, while the MR is in the latest listing, by «{i} de {n} · J/K» ({n} the MRs of the sections M69 shows, those hidden by the filter apart and those of a folded section included; {i} the open one's place in that order, M70), the line «{forge} · {project} · Tuya | De {author} · {branch} → {target}», the title and the header (M44) — and the side column on the right with the cards Para fusionar (M66), Puntuación, Contra su spec, Revisores and CI in that order (M48). The page shall be left with «‹ Tus MR», Escape or J/K (M52), asking first «Tienes una respuesta sin enviar. ¿Salir y descartarla?» when a reply box or the box of M65 holds text. Escape shall close only the topmost layer: the «Revisar ▾» menu when open, else the «Fusionar» confirmation when open, else the page. When the page is left for the inbox (by «‹ Tus MR», Escape or «Fusionar»), the row of the MR that was open shall be marked `aria-current` and hold the focus while its MR is in the latest listing, until another MR is opened. An Avisos notice for an MR (its `openUrl`) shall open its page as V6 says. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen

## Approach

### Summary

A pure module, `src/renderer/mr/groups.ts`, turns the listing and the scores into ordered groups; `MrScreen` draws them. Main adds one number per row.

### Technical context

`MrScreen.tsx` draws three `FoldSection`s from `MrLists` and works out J/K from their order; `useMrs.tsx` holds lists and scores for the whole app and is where the filter's state lives. `listMrs` (`mrs.ts`) builds rows; `threads.ts` already knows whose turn a thread is. Tests: `mrs.test.ts`, `mrscreen.test.ts`, `scores.test.ts`, `page.test.ts` name the old sections and change with them. Texts «Mías», «Me toca revisar» in the tour and the user map change too.

### The approach

`criticality(score)` → `critical | high | medium | low | undefined`; `groupsOf(result, scores)` → `[{ id, rows }]`, sorted by `RANK` then date. `src/main/forge/waiting.ts`: `createWaiting(read)` keeps `Map<url, { at, n }>`, and `fill(lists)` sets `waiting` on the rows of Mías with notes, six at a time as `pool` does; it wraps `listMrs` where main calls it. On GitHub the search counts only general comments, so a row's `notes` gains the detail's `review_comments` when it comes. `Criticality.tsx` draws the word; tokens `--crit-*` in both themes at 4.5:1.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Score every MR when the lists load | spends the plan unasked |
| A scale of our own from size and files | two scales that contradict each other; a one-line change to the session is critical and small |
| Keep the three lists and only sort them | «mine» mixes what waits for you with what waits for others |
| Main groups | the scores change in the window without a new listing |

### Risks

| Risk | What catches it |
|---|---|
| A critical MR hidden by the filter because it has no score | M72 keeps those with none; its test |
| Counting threads slows the list or eats the forge's limit | 20 at most, six at a time, cached by `updatedAt`; M71's test counts the requests |
| A failure read as «nobody waits» | no `waiting` on failure; M71's test |

### Validation and rollback

`pnpm check`, mutation on `groups.ts`, `waiting.ts` and the components, a drive in the real app against our own GitLab with six MRs at 1240 and 900 in both themes. One revert; nothing is stored.

### Complexity deliberately kept

None.

## Checklist

- [x] four groups by whose turn, the threads that wait counted, the most critical first · Closes: M69, M70, M71, M3, M43 but for the filter
  Evidence: manager.test.ts, waiting.test.ts, groups and mrs tests red first, then green; the unit project 1011 green; driven in the real app at three sizes and both themes · Mutation: mrs.ts 100.0% (15/15), talk.ts 100.0% (42/42), Criticality.tsx 100.0% (10/10), MrPage.tsx 90.9% (10/11), MrScreen.tsx 98.0% (145/148), groups.ts 100.0% (81/81), useMrs.tsx 89.3% (25/28), Tour.tsx 100.0% (10/10), waiting.ts 95.9% (47/49); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] only the high and critical ones, and scoring the rest at once · waits on box 1 · Closes: M72, M73, the filter in M43
  Evidence: manager.test.ts, waiting.test.ts, groups and mrs tests red first, then green; the unit project 1011 green; driven in the real app at three sizes and both themes · Mutation: mrs.ts 100.0% (15/15), talk.ts 100.0% (42/42), Criticality.tsx 100.0% (10/10), MrPage.tsx 90.9% (10/11), MrScreen.tsx 98.0% (145/148), groups.ts 100.0% (81/81), useMrs.tsx 89.3% (25/28), Tour.tsx 100.0% (10/10), waiting.ts 95.9% (47/49); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the page says how critical it is and why · waits on box 1 · Closes: M74
  Evidence: manager.test.ts, waiting.test.ts, groups and mrs tests red first, then green; the unit project 1011 green; driven in the real app at three sizes and both themes · Mutation: mrs.ts 100.0% (15/15), talk.ts 100.0% (42/42), Criticality.tsx 100.0% (10/10), MrPage.tsx 90.9% (10/11), MrScreen.tsx 98.0% (145/148), groups.ts 100.0% (81/81), useMrs.tsx 89.3% (25/28), Tour.tsx 100.0% (10/10), waiting.ts 95.9% (47/49); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Spec review

A cold reader found fourteen things, all settled above: M43 would have been replaced by its own summary, M69 forgot M6 and M8, M73 forbade three existing ways of scoring, «Sigo» would have read «Sin puntuar», and seven forks (how the filter counts, what a folded section does, a score made again, what «20» counts, a state GitHub did not send, a resolution from Atril, the score cell).

## Review findings

A cold reader ran the eight proofs (green) and found three things and a doubt, all fixed:
- blocks · rare: a forge answering a page instead of data while counting lost the whole listing; that count is left out now.
- should-fix · sometimes: «Puntuar las que faltan» left out the ones whose scoring had failed; its test expected it.
- nit · always: M6 still named the old empty text; amended here.
- A thread resolved while its MR was being read kept the old count; what is read before is no longer kept.
