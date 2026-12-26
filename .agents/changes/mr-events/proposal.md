# What has happened in an MR

Tracker: none
Targets: mr
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

The sketch he approved has, between the comments, lines like «Pediste revisión a Marta y Luis · hace 3 h» and «Subiste 3 commits · hace 2 h». They are the last part of its «Conversación» still to build, with the reactions, which go apart.

## Measured, 2026-12-26

- On four open requests of a public GitHub repository, the words a reviewer wrote when asking for changes came only in the timeline's `reviewed` event. Atril reads review comments and general comments, so **today those words are shown nowhere**.
- In the timeline a commit has no id, no actor and no `created_at`: it has `sha`, `author.name` and `committer.date`. A review has `user` and `submitted_at`. A request has `requested_reviewer` or `requested_team`, and at times neither, when the token cannot see the team. Asking three people makes three events a second apart.
- GitLab writes these as system notes, already inside the discussions Atril reads and drops. Their text is always in English: «added 3 commits», «requested review from @a and @b», «approved this merge request», «unapproved this merge request», «requested changes», «marked this merge request as **draft**» (or **ready**).

## Decision log

### Session 2026-12-26
- Q: everything the forge logs? → A: no: who was asked, what was pushed, what was decided, and draft or ready. Labels, titles and mentions are noise in a conversation (assumed)
- Q: merged and closed? → A: no: only open MRs are listed (assumed)
- Q: a review with words? → A: its line and the words under it, as in the forge (assumed)
- Q: reactions here too? → A: apart: they are written as well as read (assumed)

## Outcomes

Whoever opens an MR reads, in order and among the comments, who was asked to review, what was pushed and when, who approved or asked for changes and what they wrote.

## Scope boundaries

In: reading and showing. Out: reactions; answering a review's words (the box at the end is the way); labels, titles, mentions; merged, closed and reopened; which commits each push had (the Commits tab has them).

## Constraints

- On GitHub one to three requests more when an MR is opened, none in the list; none on GitLab. If they fail, the conversation shows as today.
- What the forge brings is text: never HTML, never a picture loaded (M63).

## Prior decisions

- Main turns each forge's log into one shape; the window alone joins the ones that go together.
- GitLab's are read from the notes' English text, which GitLab keeps in English whatever the person's language. A text that is not known is left out, never shown raw.
- The timeline comes oldest first, so what a cut one lacks is the newest: the conversation says so. Reading its last pages instead would leave a hole in the middle.
- A review's words are part of its event and not a comment: they cannot be answered as a thread, and do not count for «Te toca responder».

## Task breakdown

- what happened on GitHub, read and shown
- what happened on GitLab, read and shown

## Verification criteria

- **M100** When the window asks for an MR's threads, main shall also answer `events`, each `{ id, kind, who, at }` and, when it has them, `people`, `n` and `body`; on GitHub from `GET /repos/{o}/{r}/issues/{n}/timeline`, at most 3 pages of 100: `committed` → `commits` with `n` 1 (`author.name`, `committer.date`, `sha` as id), `review_requested` → `asked` with the person or the team in `people`, left out when it brings neither, `head_ref_force_pushed` → `forced`, `convert_to_draft` → `draft`, `ready_for_review` → `ready`, and `reviewed` by its `state`: `approved` → `approved`, `changes_requested` → `changes`, `commented` and `dismissed` → `reviewed` only with words, `pending` left out; its words in `body` when they are not blank, without the HTML comments they begin with: bots leave their marks there and no forge shows them. An account that is gone shall be `ghost`, and what has no date left out. Anything else shall be left out. When there is a page after the third, `eventsCut` shall be true, and `more` (M19) shall not change. If the timeline cannot be read, then the threads shall come without `events`. The count of what waits (M71) and the proposal of an answer (M60) shall read no timeline. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/events.test.ts what happened on github is told in one shape
  Proof: src/main/forge/threads.test.ts the window gets what happened and the counts do not ask for it
  Proof: src/main/forge/talk.test.ts the channels of a thread take only what they expect
- **M102** On GitLab `events` shall come from the system notes of the discussions already read, with no more requests, by how their text begins: «added N commit(s)» → `commits` with that `n`, «requested review from …» → `asked` with every `@name` before «removed review request for», «approved this merge request» → `approved`, «unapproved this merge request» → `unapproved`, «requested changes» → `changes`, «marked this merge request as **draft**» → `draft`, or **ready** → `ready`. A system note that begins otherwise, «removed review request for …» alone among them, shall be left out. No system note shall be a comment, as today. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/events.test.ts what happened on gitlab is read from its notes
- **M101** The conversation (M62) shall show each event among its entries by its date, as a line with a drawing hidden from a screen reader, who, what and its age: «{who} pidió revisión a {people}», «{who} subió 1 commit» or «{n} commits», «{who} reescribió la rama», «{who} la aprobó», «{who} quitó su aprobación», «{who} pidió cambios», «{who} la revisó», «{who} la marcó como borrador», «{who} la marcó como lista»; with `body`, its words under the line as M63 shows a comment's. Consecutive entries of `commits`, `asked` or `forced` by the same person shall be one, with the sum of the commits or everyone asked once, and the last one's age. With `eventsCut`, the note «En {forge} han pasado más cosas que no caben aquí» shall show after the last entry. «Sin resolver» shall leave no event. With events and no comment, «Sin comentarios.» shall still show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/events.test.tsx the conversation says what has happened

## Approach

### Summary
`events.ts` holds two pure functions, one per forge; `threads.ts` calls them with what it reads; `Talk.tsx` puts the lines among the entries.

### Technical context
`src/main/forge/events.ts` is new and `mr`'s: it joins that spec's `Governs:` and the exclusions of `workspaces`. Touched: `src/main/forge/threads.ts` (read; the window's call alone asks for the events), `src/renderer/mr/Talk.tsx` (entries by date), `src/preload/api.ts` (`MrThreads`).

### The approach
`events` is optional in `MrThreads`: absent when it could not be read. The timeline goes in the same `Promise.all` and its failure is swallowed, as that of the states. In the window, the entries are sorted as today and then the neighbours that go together are joined.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| GraphQL `timelineItems` | one query more to keep, and REST brings the same |
| GitHub's `/reviews` alone | brings the words, not the rest |
| Joining in main | main does not know which comments fall between two events |

### Risks
| Risk | What catches it |
|---|---|
| GitLab changes a sentence | the event is not shown; nothing breaks |
| An MR with hundreds of events | the ones that go together are one line; 3 pages, and it says when they were not all |

### Validation and rollback
Tests with bodies copied in shape from public requests; the real app with the double of a forge. One revert.

### Complexity deliberately kept
None.

## Checklist

- [x] what happened on GitHub, read and shown · Closes: M100, M101
  Evidence: red first by mutation, then green: events.test.ts, threads.test.ts, talk.test.ts, renderer events.test.tsx; read on two real public timelines; seen in the app against a GitLab of our own · Mutation: events.ts 100.0% (124/124), Happened.tsx 100.0% (85/85), talk.ts 100.0% (9/9), threads.ts 96.0% (24/25), MrPage.tsx 95.0% (19/20), Talk.tsx 100.0% (34/34); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] what happened on GitLab, read and shown · waits on box 1 · Closes: M102
  Evidence: red first by mutation, then green: events.test.ts, threads.test.ts, talk.test.ts, renderer events.test.tsx; read on two real public timelines; seen in the app against a GitLab of our own · Mutation: events.ts 100.0% (124/124), Happened.tsx 100.0% (85/85), talk.ts 100.0% (9/9), threads.ts 96.0% (24/25), MrPage.tsx 95.0% (19/20), Talk.tsx 100.0% (34/34); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

- «aprobó la MR» in the contract and «la aprobó» on the screen (should-fix · sometimes · sticks): the contract was wrong, it reads as «la revisó» does. Fixed there.
- The marks a bot leaves first are taken off and M100 did not say it (nit · sometimes · sticks): said.
- Nothing held that the window asks for the events (nit · rare · sticks): the channel moved to `talk.ts`, with its case.
