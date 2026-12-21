# lens-classification

Tracker: none
Targets: mr
Durable decisions: the two in Prior decisions below

## The ask, verbatim

> mira las cosas nueva de libretto para meterlo en atril

## Reading

Libretto's lenses and work-reviewer now open every finding with `<severity> · <frequency> · <healing>` (`blocks`/`should-fix`/`nit`, `always`/`sometimes`/`rare`, `self-heals`/`sticks`; review-classification, 17 Dec). Atril's MR lenses (`src/main/forge/lenses.ts`) still ask Claude for high/medium/low. Speak Libretto's scale in the drafts and order them blocks first, so a review in Atril reads like `/libretto-review`.

Not a bug: the lenses work; they speak an older scale than the rest of the flow.

## Decision log

### Session 2026-12-21
- Q: replace high/medium/low, or add the three words beside it? → A: replace: two scales on one draft is the confusion this removes (assumed)
- Q: drafts already stored with high/medium/low? → A: read high as blocks, medium as should-fix, low as nit, with no frequency or healing, and order them with the rest; never «run the review again» (assumed; Pau's «fix, don't sidestep»)
- Q: the words on the forge and to the agent — English or Spanish? → A: Libretto's English words, like the lens names already are; only the window translates them (assumed)
- Q: English labels in the window? → A: Libretto's words as they are, lower case: `blocks`, `should-fix`, `nit`, `always`, `sometimes`, `rare`, `self-heals`, `sticks` — they are also the `t()` keys (assumed, cold review)
- Q: Spanish labels in the window? → A: «bloquea», «debería arreglarse», «menor»; «siempre», «a veces», «rara vez»; «se cura sola», «se queda» (assumed)
- Q: two boxes, main then window? → A: one: the type change breaks the window's tag and the sample, so a main-only box cannot pass `pnpm check` (assumed, cold review)
- Q: the stop before code → A: carried into phase 6 by /libretto-attacca; the fresh reader's findings acted on are listed in the request (assumed)

## Outcomes

- Claude's lens review answers each finding with Libretto's three words: severity `blocks`, `should-fix` or `nit`; frequency `always`, `sometimes` or `rare`; healing `self-heals` or `sticks`.
- The drafts list, the published comment, the line comment and the agent's text carry the whole class, `{severity} · {frequency} · {healing}`.
- Drafts are listed blocks first, as Libretto orders its own findings.
- Drafts stored before this change still show, publish and send, read on the new scale.

## Scope boundaries

In: the schema and instruction in `src/main/forge/lenses.ts`, its stored drafts, `MrDraft` in `src/preload/api.ts`, the tag in `src/renderer/mr/LensDrafts.tsx`, the snapshot sample in `src/main/index.ts`.

Out: scores (M11), the lens names, anything Libretto's own `/libretto-review` writes, accepting a `nit · rare · self-heals` draft (Atril's Descartar already covers it).

## Constraints

- `--json-schema` keeps `additionalProperties: false`; main validates the answer again (M25).
- Texts through `t()` with their Spanish in `src/preload/i18n-es.ts`.
- No real Claude call: tests use the fake runner.

## Prior decisions

- 2026-12-21 · The lens review speaks Libretto's `<severity> · <frequency> · <healing>` in English wherever it writes; the window translates it. (assumed — if wrong: the window's three label maps and the header function)
- 2026-12-21 · Drafts on the old scale are read on the new one (high→blocks, medium→should-fix, low→nit) and never thrown away. (assumed — if wrong: the mapping in `readDrafts`)

## Task breakdown

- the review asks and validates the three words, and writes them wherever a draft is written
- the drafts list in Libretto's order, old drafts included
- the window shows the whole class in Spanish

## Verification criteria

- **M25** (amended) When the person chooses Comentar in «Revisar ▾» on an MR in Mías or Me toca revisar, Atril shall run `claude` exactly as M11 (no tools, no session, stdin as M49 with the diff cut at 120 KB) with a schema of at most 12 findings `{ lens: intent|security|design|reliability|tests, severity: blocks|should-fix|nit, frequency: always|sometimes|rare, healing: self-heals|sticks, file?, line?, text ≤ 400 }`; a reply outside the schema, a fetch failure or a timeout shall show «Claude no ha podido revisar esta MR: {detail}» (M16's details) and store nothing; zero findings is an answer and shows «Libretto no ha encontrado nada que comentar». An URL outside those two lists of the latest listing shall be refused without a request (M17's text). Reviews and scores share one runner, one at a time in the order asked, keyed by kind and URL (M14 per kind). One test holds every clause, one assertion each.
  Proof: src/main/forge/lenses.test.ts the lens review runs claude like the score and keeps drafts
- **M53** Where M27, M28 and M36 write a draft's `{class}`, Atril shall write `{severity} · {frequency} · {healing}` (`**security · blocks · always · sticks**` in a comment header, «(security, blocks · always · sticks)» to the agent), and the severity alone for a draft that has no frequency or healing.
  Proof: src/main/forge/lenses.test.ts a draft is written with its whole class
- **M27** (amended) When the person clicks Publicar on an open draft, Atril shall publish it once — on its line
  as M36 says, or as the MR's general comment (M21) «**{lens} · {class}** — `{file}:{line}`» ({class} as M53) (the location
  part dropped when `file` is absent, `:{line}` when `line` is), a blank line, then the text as written, as
  M37 says — then mark it published. A failure shall keep it open with M6's message. Publishing, sending or
  discarding a draft that is not open, or of an MR outside the latest listing, shall be refused without a
  request.
  Proof: src/main/forge/lenses.test.ts a draft is published once as a general comment
- **M28** (amended) Main shall offer Mandar al agente for an MR only when exactly one workspace is alive, on the
  MR's branch, in a repo whose `origin` remote names the MR's host and project; sending shall type, as N3,
  «Revisión de Libretto ({lens}, {class}) en {location}: {text}» ({class} as M53) (location as M27, «la MR» when
  absent), mark the draft sent on `sent`, and on `gone` or `ignored` keep it open with N3's message.
  Proof: src/main/forge/lenses.test.ts a draft goes to the one agent on that branch
- **M36** (amended) When the person publishes an open draft that has `file` and `line` and the drafts are not stale, Atril
  shall post it once as a line comment — GitHub `pulls/{n}/comments` with `commit_id` the drafts' head, `path`,
  `line` and `side: "RIGHT"`; GitLab a discussion with a text position of the MR's `base_sha`, `start_sha`,
  `head_sha`, `new_path` and `new_line` — whose body is «**{lens} · {class}**» ({class} as M53), a blank line and the text; and
  mark the draft published; before that post it shall read the MR from the forge (GitHub `pulls/{n}` head,
  GitLab `merge_requests/{iid}` `diff_refs`), keeping the draft open with M6's message if that read fails. One
  test holds GitHub and GitLab, a case per clause.
  Proof: src/main/forge/linecomments.test.ts a draft lands on its line
- **M54** Atril shall list an MR's drafts by severity (blocks, should-fix, nit), then frequency (always, sometimes, rare), then `sticks` before `self-heals`, a draft with no frequency or healing after those that have them at its severity, and ties in Claude's order.
  Proof: src/main/forge/lenses.test.ts drafts are listed blocks first
- **M55** When drafts stored before M53 carry `high`, `medium` or `low`, Atril shall read them as `blocks`, `should-fix` and `nit`, with no frequency or healing, and publish, send and discard them as any other.
  Proof: src/main/forge/lenses.test.ts drafts on the old scale still read and publish
- **M56** The window shall tag each draft «{lens} · {severity} · {frequency} · {healing}» in the person's language — English Libretto's words as they are (`blocks · always · sticks`), Spanish «bloquea», «debería arreglarse», «menor»; «siempre», «a veces», «rara vez»; «se cura sola», «se queda» — dropping the parts a draft does not have.
  Proof: src/renderer/mr/lenses.test.ts a draft's tag reads its whole class

## Approach

### Summary

Swap the severity enum for Libretto's three words in the type, the schema, the instruction and the validator; one `classOf(d)` writes the class for the three places a draft is written; `readDrafts` maps the old words and `view` sorts a copy; the window maps the words to labels.

### Technical context

`src/main/forge/lenses.ts` (schema, validator, `commentBody`, `lineBody`, the agent text, `readDrafts`, `view`), `src/preload/api.ts` (`LensSeverity`, `MrDraft`), `src/renderer/mr/LensDrafts.tsx` (tag), `src/preload/i18n-es.ts`, `src/main/index.ts` (snapshot sample). Tests: `src/main/forge/lenses.test.ts` with a fake `claude` and forge, `src/renderer/mr/lenses.test.ts`.

### The approach

- `LensSeverity = 'blocks' | 'should-fix' | 'nit'`, new `LensFrequency`, `LensHealing`; `MrDraft` gains optional `frequency` and `healing` (optional only for old drafts; the schema requires them).
- `classOf(d)` = `[severity, frequency, healing].filter(Boolean).join(' · ')`, used in `commentBody`, `lineBody` and the agent text.
- `readDrafts` maps `high|medium|low` per M55 on read; nothing is rewritten on disk until the next write.
- `view` returns `[...drafts].sort(byClass)` — `Array.prototype.sort` is stable, so ties keep Claude's order.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| keep high/medium/low and add frequency and healing | two severity words on one draft, and nothing like Libretto's order |
| drop drafts stored on the old scale | throws away a review the person already paid quota for |
| sort when storing only | old drafts would stay unsorted |

### Risks

| Risk | Caught by |
|---|---|
| Claude answers the old words from habit | the schema enum refuses them; M25's test sends `high` and reads the refusal |
| an old draft breaks the window | M55 reads one through view, publish and send |

### Validation and rollback

`lenses.test.ts` red first for M25, M53–M55; renderer test for M56; `pnpm check`; `pnpm mutate` on the changed lines. Rollback: revert; drafts written on the new scale would then fail the old validator only for new reviews, stored ones are shown as stored.

### Complexity deliberately kept

The old-word mapping on read: without it, a person's existing drafts would show untranslated words or break the tag.

## Checklist

- [x] the review asks, validates and writes the class, lists blocks first, reads old drafts, and the window and the snapshot sample show it · Closes: M25, M27, M28, M36, M53, M54, M55, M56
  Evidence: pnpm check green; the 13 touched tests red first (schema refused the new words), then green; the sort and the old-word mapping removed by hand turn M54 and M55 red; real app (snapshot view mr-lens) shows «Tests · debería arreglarse · a veces · se queda» · Mutation: 100% on the changed lines — lenses.ts 39/39, LensDrafts.tsx 18/18 (floor 80), no survivor; i18n-es.ts and the dev snapshot sample in index.ts are data, not scored (their 8 and 35 mutants are strings, the labels proved by M56); the whole lenses.ts reads 84.8% with 92 survivors, all on lines older than this change
