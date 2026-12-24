# To review: what a work promised and proved

Targets: flow-status

## Outcomes

- What a work promised, and what proved each part, can be read while its change is in progress and after it has landed.

## Scope boundaries

**In:** `src/main/flow/review.ts` (new) and its test; `src/main/flow/report.ts` (`review`). **Out:** the card (workspaces).

## Constraints

- Git and files only; no copy of the document outside the repo.

## Prior decisions

- A landed change is read from the commit that deleted its folder, on the branch's own line.

## Task breakdown

- Read the change document into parts with proof.

## Verification criteria

- **W1441** `readReview(path, base, run)` shall answer `null` when the work's current change (the one the panel reads, W1160: queued ideas never count) has no checklist, or when there is none and W1442 finds none; otherwise `{ change, landed, head, dirty, points, loose, doc }`: `head` the full commit id of HEAD, `dirty` the number of paths `git status --porcelain` lists, `points` one per box of the checklist in its order with `text` (without its `Closes:`), `closed`, `proof` as F52 reads it and `criteria` (`{ id, text, tests }`) in the order its `Closes:` names them, `loose` the criteria no box names, and `doc` the text of `proposal.md`. Criteria come from `proposal.md` and then each `spec-*.md`; `tests` are their `Proof:` lines without the word. An id no document of the change defines shall be left out.
  Proof: src/main/flow/review.test.ts a change in progress gives its parts with their proof
- **W1442** When the work has no current change (only queued ideas, or nothing, in `.agents/changes`), `readReview` shall take the newest commit of `base..HEAD` on the branch's own line (`--first-parent --no-merges`) that deleted a `.agents/changes/<name>/proposal.md` holding a checklist and no `Queued:` mark, read that file and the change's `spec-*.md` deleted by the same commit as they were in its parent, and answer with `landed: true`. A deleted queue capture, a deletion before `base`, a change that arrived by merging the base, and a renamed folder that still exists shall not count. Ceiling: a landing made on a branch merged into this one is not found.
  Proof: src/main/flow/review.test.ts a landed change is read back from git
  Proof: src/main/flow/review.test.ts a change that came in with a merge of the base is not this work
  Proof: src/main/flow/review.test.ts a newer change still being written hides the landed one, a queued idea does not
- **W1443** `flow.review(id)` shall answer `readReview` for that work, and `null` for a work Atril does not know, one in review mode, or when git or a file cannot be read.
  Proof: src/main/flow/review.test.ts an unknown work or a failed read has no review
