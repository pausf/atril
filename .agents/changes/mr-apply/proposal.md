# Apply a proposed change, and approve

Tracker: none
Targets: mr
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

## The reading

What is left of the code of an MR in the approved sketch: a change somebody proposed in a comment is seen as a change and one press puts it in the branch; an MR to review is approved from its page.

## Decision log

### Session 2026-12-26
- Q: who applies the change? → A: GitLab has a call for it. GitHub documents none: Atril makes a commit of that one file on the branch, by its git calls, that keep the file's mode and refuse a branch that moved (assumed)
- Q: do applying and approving ask first? → A: yes, as «Fusionar» does: other people see both (assumed)
- Q: applying, in whose MRs? → A: only in Mías: in others' it is their code (assumed)
- Q: and the agent's own copy? → A: it is not touched: the page says the commit is on the forge and has to be brought (assumed)

## Outcomes

A proposed change reads as lines that go and lines that come. In an own MR one press and a yes put it in the branch, exactly on the code that was on screen. An MR to review is approved from its page, on the commit that was read.

## Scope boundaries

In: showing, applying one change at a time, approving. Out: applying several in one commit, writing suggestions, asking for changes, taking an approval back, changes on the old side, resolving the thread by itself, bringing the commit to the worktree.

## Constraints

- Nothing reaches the forge without a press and a yes; main checks both again.
- `src/main/index.ts` is at its limit of lines: the wiring goes in `talk.ts`.

## Prior decisions

- What is applied is worked out in main from the forge's own comment and file, read at that moment; the window sends only which comment, which of its changes and the head on screen.
- An own approval is the last own review that says something of it: a later comment does not hide it, a new request for review does.
- GitLab applies its suggestions itself and checks the lines itself; Atril takes its word on which can be applied and which already were.
- `spec.md` of mr gains `apply.ts`, `approve.ts`, `act.ts` and `src/preload/suggestion.ts` in its `Governs:`.
- A commit made by Atril on GitHub changes one file, has the head on screen as its only parent and moves the branch without force.

## Task breakdown

- a proposed change, shown
- and applied
- approve

## Verification criteria

- **M78** When a comment holds a closed fence of three or more backticks, at the start of a line and inside no other fence, quote or list, whose word is `suggestion` or `suggestion:-{a}+{b}`, and its thread has a file and a current line of the new side, the comment shall show in its place a change titled «Cambio que propone {author}»: with `−` the lines it takes out, when the diff on screen has them all and the change is not in it already (the same lines there, or the added ones beside those it hangs from; Windows line ends aside), and on GitLab only while it says the change can still be applied, and with `+` those it puts in, as code; the rest of the comment before and after it keeps its format (M63). The lines taken out are `{line}-a` to `{line}+b`; with no numbers, those of the thread: from its first line to its last on GitHub, its line on GitLab. A change with nothing inside shall show «Quita estas líneas» in place of the `+`. In any other thread (outdated, on no line, on the old side or starting on it) or with any other word, the fence shall show as code, as today. One test holds a case per clause.
  Proof: src/renderer/mr/suggested.test.ts a proposed change shows as a change
  Proof: src/preload/suggestion.test.ts a comment is cut into its text and its changes
  Proof: src/main/forge/threads.test.ts a thread over several lines says where it starts
- **M79** In an MR of Mías whose page came with a head, a change whose lines out are on screen shall offer «Aplicar el cambio», that shall ask in M42's dialog «¿Aplicar este cambio en {branch}?», «Se sube un commit a tu nombre.», «Aplicar», focus on «Cancelar»; with the yes the window shall ask main once. On GitLab, a change it says is applied shall show «Aplicado» instead, and one it says cannot be applied, or a comment whose changes GitLab counts otherwise, no button. Main shall apply it only with `confirmed` true, in an MR of Mías of its latest listing, at the head on screen, reading the comment and its change again from the forge, the same change that was on screen: on GitLab by the id its note gives for that change, when the text and the lines GitLab says it will write are those; on GitHub, where the comment must be of that thread and that MR, by a commit titled «Apply suggestion from {author}» on the MR's own branch, wherever it lives, with the file's mode, its line endings and every other byte as they were. Then the thread shall say «Aplicado en {branch}. Si tienes el trabajo abierto, tráete el commit.», and the page shall read code, threads and listing again without leaving it. One test holds a case per clause and forge.
  Proof: src/main/forge/apply.test.ts a proposed change is applied once
  Proof: src/main/forge/threads.test.ts gitlab says which changes were applied
  Proof: src/renderer/mr/suggested.test.ts a proposed change is applied with a yes
- **M82** If the head is another, or the branch is no longer at it, read right before moving it and again when GitHub refuses, then main shall answer M50's sentence for 409 and leave the branch as it was; if the comment, its change or its lines are no longer there or are others, the thread is outdated or on the old side, the change leaves the file as it is, or GitLab answers 400, «Ese cambio ya no encaja con el código: actualiza y vuelve a mirarlo.»; if on GitHub the file is not text or is a link, «Este archivo no se puede cambiar desde aquí.» with fix `forge`; if the forge refuses (400, 401, 403, 404, 405, 422), «{forge} no ha dejado aplicar el cambio.» with fix `forge`; otherwise W150's. The dialog shall close and the thread show the sentence with its button: fix `forge` opens the MR there, `settings` opens Ajustes, `retry` reads the page, its threads and the listing again. A second yes for the same MR while one runs shall answer «Ya se está haciendo algo en esta MR». One test holds a case per clause and forge.
  Proof: src/main/forge/apply.test.ts a change that no longer fits is not applied
  Proof: src/renderer/mr/suggested.test.ts a proposed change is applied with a yes
- **M81** On the page of an MR in Me toca revisar that came with a head, the header shall offer «Aprobar» unless `mr.page` says the person approved it; it shall ask in M42's dialog «¿Aprobar «{title}»?», «Lo verá todo el mundo.», «Aprobar», focus on «Cancelar»; with the yes, main shall approve it once, only with `confirmed` true and only for an MR of that list, at the head on screen, compared first with the forge's: GitHub a review with `event: APPROVE` and `commit_id`, GitLab `approve` with `sha`. Then the header shall say «Aprobada» in place of the button and the page be read again without leaving it, the listing not. `mr.page` shall answer `approved: true`, beside M46's, when the person's last review that is not a comment approves, among fewer than 100 reviews, and their review is not requested again (GitHub), or `approved_by` names them (GitLab), and then «Aprobada» shows from the start; when that cannot be read, «Aprobar» is offered. A refusal shall show under the header with M50's sentences and M82's buttons, «{forge} no ha dejado aprobar esta MR.» for 400, 401, 403, 404, 405 and 422. One test holds a case per clause and forge.
  Proof: src/main/forge/approve.test.ts an mr is approved once at the head seen
  Proof: src/main/forge/page.test.ts the page says whether you approved it
  Proof: src/renderer/mr/approve.test.ts approving asks first
- **M44** (amended) The page header shall hold, as buttons, only: «Seguir en Atril» or «Ir al trabajo» (M35), «Revisar ▾» (M45), «Aprobar» (M81), «Fusionar» (M42) and «Abrir en {forge} ↗»; no «Revisar con Libretto», «Revisar en Atril», «Arreglar CI con Claude» nor «Te toca responder: {n}» shall appear in it. M33's `none` reason shall show as a note under the header with its link to Ajustes → Repos. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts the header holds only short buttons

## Approach

### Summary

Main gains `apply.ts` and `approve.ts`, served by `talk.ts`; `src/preload/suggestion.ts` is the one reader of the fences, used by the window to draw and by main to apply. The window gains `Suggested.tsx`; `MergeConfirm` becomes the dialog of the three questions.

### Technical context

`Comment.tsx` draws a body with `Markdown`; `threads.ts` knows a thread's file, line and side and GitHub's `start_line` is there and unread; `merge.ts` is the model of an action confirmed, once, at a head; `net-problem.ts` has the sentences. Code shared by main and window lives in `src/preload/`.

### The approach

`piecesOf(body)` cuts a comment into text and changes. A thread gains `from`, its first line. To apply, the window sends `{ thread, comment, nth, head }`. GitLab: the MR (`sha`), the discussion, `suggestions[nth]` of the note when there are as many as fences, `PUT /suggestions/:id/apply`, that GitLab refuses with a 400 when the lines or the source branch's head are others (`Suggestions::ApplyService`, `SuggestionSet#error_for_suggestion`, read in its source). GitHub: the pull (head, branch, its repository), the review comment, `git/commits/{head}`, the tree walked folder by folder to the file (mode and blob), the blob; the lines replaced; `git/trees` with `base_tree`, `git/commits` with that one parent, `PATCH git/refs/heads/{branch}` with `force: false`. Every failure before the last call leaves nothing on the branch. Text is what survives being read as UTF-8 and written back.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Apply it in the person's worktree | the MR may have none, and it would mix with work not committed |
| GitHub's `createCommitOnBranch` | its documentation does not say what happens to an executable file's mode |
| GitHub's contents API | the same doubt, and it does not check the branch's head, only the file's |
| Let the agent apply it | «Que lo arregle la IA» is already there; this is exact and spends no quota |

### Risks

| Risk | What catches it |
|---|---|
| A change over code that moved | the head compared, the only parent and no force; M82's test |
| Other bytes of the file changed | compared whole, with CRLF, without a last line break and with an executable; M79's test |
| Approving what nobody read | the head on screen travels and is compared; M81's test |

### Validation and rollback

Typecheck, lint and both test projects; mutation of the changed files; a drive against our own GitLab at 1240 and 900 in both themes. Not provable here: a real forge. One revert; nothing is stored.

### Complexity deliberately kept

Six calls to GitHub for one commit: they are the ones whose effect on the file is documented.

## Review findings

One cold reviewer, 2026-12-26, eleven proofs run and green, ten findings and two doubts, all fixed with their test unless said:

1. blocks · sometimes · sticks: a change that adds lines could be applied twice. `alreadyIn` looks for them beside the line, in the window and in main.
2. should-fix · rare · sticks: a comment edited after being read was applied as edited. The change on screen travels and must be the same.
3. should-fix · sometimes · sticks: with Windows line ends nothing counted as already in.
4. should-fix · sometimes · sticks: a change GitLab no longer applies showed as going out lines that may be others.
5. should-fix · rare · sticks: a branch taken back before the last step was moved forward again. It is read right before; between that reading and the write there is still an instant, said in the code.
6. should-fix · rare · sticks: removing the last line of a Windows file left half a line end.
7. should-fix · rare · sticks: a dismissed review let an older approval count.
8. nit · rare · sticks: the first line's invisible mark was lost.
9. nit · rare · sticks: a line that starts with code between three ticks hid the change after it.
10. nit · rare · sticks: with 100 reviews or more, the approval said was maybe not the last.

Doubt 1, GitLab reading the comment otherwise and applying another change: what it says it will write is compared first. Doubt 2, its diff older than its head just after a push: both come from the same version of the MR in its API; not checked against a real one, and declared in the request.

Found driving the app, before the review: once applied, the change showed the same line going out and coming in.

## Checklist

- [x] a proposed change, shown · Closes: M78
  Evidence: whole unit project 1053 passed on main, then 145 of the forge and MR tests with the last cases; driven in the real app against a GitLab of our own · Mutation: act-helpers.ts 100.0% (33/33), act.ts 100.0% (74/74), apply.ts 99.0% (301/304), page.ts 96.0% (72/75), talk.ts 100.0% (85/85), threads.ts 100.0% (27/27), suggestion.ts 99.1% (115/116), Comment.tsx 100.0% (7/7), MrPage.tsx 90.4% (113/125), Suggested.tsx 97.3% (71/73), Thread.tsx 97.1% (33/34), approve.ts 100.0% (28/28), Confirm.tsx 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] and applied · waits on box 1 · Closes: M79, M82
  Evidence: whole unit project 1053 passed on main, then 145 of the forge and MR tests with the last cases; driven in the real app against a GitLab of our own · Mutation: act-helpers.ts 100.0% (33/33), act.ts 100.0% (74/74), apply.ts 99.0% (301/304), page.ts 96.0% (72/75), talk.ts 100.0% (85/85), threads.ts 100.0% (27/27), suggestion.ts 99.1% (115/116), Comment.tsx 100.0% (7/7), MrPage.tsx 90.4% (113/125), Suggested.tsx 97.3% (71/73), Thread.tsx 97.1% (33/34), approve.ts 100.0% (28/28), Confirm.tsx 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] approve · Closes: M81, M44
  Evidence: whole unit project 1053 passed on main, then 145 of the forge and MR tests with the last cases; driven in the real app against a GitLab of our own · Mutation: act-helpers.ts 100.0% (33/33), act.ts 100.0% (74/74), apply.ts 99.0% (301/304), page.ts 96.0% (72/75), talk.ts 100.0% (85/85), threads.ts 100.0% (27/27), suggestion.ts 99.1% (115/116), Comment.tsx 100.0% (7/7), MrPage.tsx 90.4% (113/125), Suggested.tsx 97.3% (71/73), Thread.tsx 97.1% (33/34), approve.ts 100.0% (28/28), Confirm.tsx 100.0% (9/9); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Spec review

A cold reader found fourteen things, all settled above: which status a moved branch gives (either, so the head is read again), what guards GitLab (its own check, read in its source), 400 forgotten, a review asked for again, a button on lines never shown, ranges that start on the old side, changes already applied, quoted fences, a comment of another MR, what each button does, no sentence for a second yes, no label for the yes, an approval that could not be read, and the `Governs:`.
