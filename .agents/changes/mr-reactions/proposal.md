# Reactions to an MR's comments

Tracker: none
Targets: mr
Durable decisions: the three in Prior decisions below

## The ask, verbatim

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

The sketch he approved has under a comment the reactions people left, with their count, pressed when one is yours, and one to add another. They are the last piece of its «Conversación».

## Measured, 2026-12-26

- **GitHub**, on public requests: one GraphQL query brings the first 100 general comments and 30 comments of each of the first 100 threads with their `reactionGroups` — the count, `viewerHasReacted`, some logins and `viewerCanReact` — for 32 of the 5000 points an hour. It allows eight: 👍 👎 😄 🎉 😕 ❤️ 🚀 👀. `addReaction` and `removeReaction` take the comment's node id.
- **GitLab**, on public requests: `projects(ids:)` → `mergeRequest(iid:)` → `notes` brings each note's `awardEmoji` with `name`, `emoji` and who, and `userPermissions.awardEmoji`. Any emoji is allowed. Asking for `unicode` fails the whole list when one is the group's own drawing: `emoji` does not. `awardEmojiAdd` and `awardEmojiRemove` take the note's id and the name.
- GitLab's id there is `gid://gitlab/DiffNote/355221395`: the number at its end is the note's id Atril already has.

## Decision log

### Session 2026-12-26
- Q: which can be added? → A: six, in this order: 👍 🎉 ❤️ 😄 👀 🚀; what others put shows whatever it is (assumed)
- Q: ask before sending one? → A: no: it is one press and another undoes it, as in the forge (assumed)
- Q: does a reaction count as answering? → A: no: «Te toca responder» stays (assumed)

## Outcomes

Whoever reads a comment sees who reacted and how, and can say «lo he visto» or «me gusta» with one press, without writing.

## Scope boundaries

In: the comments of threads and the general ones, on GitHub and GitLab. Out: the description's reactions; a reviewer's words that come as an event (M100); searching any emoji; notices.

## Constraints

- One GraphQL request more on GitHub and one on GitLab when the MR opens, none in the list. If it fails, the comments show as today, with no reactions and no way to add one.
- A press is a write in the person's name: only from their press, once each.

## Prior decisions

- Reactions are read apart from the threads and joined to each comment by its id: a failure of theirs costs only them.
- A press sends «put» or «take away», never «toggle»: with what the window saw out of date, a toggle does the opposite of what was pressed.
- The forge's own ids stay in main: the window gives the comment's id, and main looks for it among those of that MR before writing.

## Task breakdown

- the reactions seen
- one put and taken away

## Verification criteria

- **M103** When the window asks for an MR's threads, each comment that can be told shall carry `reactions`, a list of `{ emoji, n, mine, who }` with those that somebody left, most first and, with the same count, in the order of the forge, `who` at most 5 names without the person's; and `canReact` when the forge says that the person can. On GitHub from one GraphQL request; on GitLab from one, its first 100 comments without counting GitLab's own notes, those with no `emoji` as `:name:`. A comment beyond what that request brings shall come without `reactions`. If the request fails or answers `errors`, then no comment shall have any and the threads shall come. The count of what waits (M71) and the proposal of an answer (M60) shall not ask for them. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/reactions.test.ts the reactions of both forges come with their comments
- **M104** When the window asks `atril:mr:react(url, commentId, emoji, on)`, main shall look for that comment in a new reading of M103's and send the forge one order: `addReaction` or `removeReaction` on GitHub, `awardEmojiAdd` or `awardEmojiRemove` on GitLab, none when it is already so; and answer `{ reactions }` as they stand after it, each where it was. If the MR is not in the latest listing, the comment is not there, the emoji is not one of the six nor one the comment has with a name the forge takes, or the forge refuses, then it shall answer an error in the person's language, with nothing written. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/reactions.test.ts a reaction is put and taken away once
- **M105** Each comment with `reactions` shall show them under its words, the emoji and its count, whose name says the emoji, how many and who: the names it has, «tú» last when one is the person's, and «y {n} más» for those not named («👍 9: ana, leo y 7 más», «👍 2: ana y tú»). Without `canReact` they shall be no buttons. A comment with none and without `canReact` shall look as today. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/reactions.test.tsx a comment shows its reactions
- **M106** With `canReact` each shall be a button, pressed when it is the person's, and a press shall put it, or take it away when it is theirs (M104); and a button «Reaccionar» — under the words with the reactions, or, when there is none, beside «Citar», seen with the pointer on the comment or the focus in it — shall open a menu with the six, those of the person's checked, where a press does the same and closes it. While one is being sent, that comment's shall take no other press, in any tab. When the one pressed goes, the focus shall go to «Reaccionar» unless the person has taken it elsewhere. The answer of main shall be what shows; a refusal shall be said under that comment, in a thread as in a general one, and leave its reactions as they were. The menu shall open with the focus on the first, ←/→ move among them, and Escape, Tab or a press outside close it, the focus going back to «Reaccionar» on Escape and after choosing. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/reactions.test.tsx a comment is answered with a reaction
  Proof: src/renderer/mr/reactions.test.tsx a comment sends one reaction at a time, whatever the tab
  Proof: src/renderer/mr/reactions.test.tsx the button that waits is seen with the pointer or the focus in the comment
- **M43** (amended) When the person activates an inbox row, the MR screen shall show, with no modal and without the inbox, the page across the screen — «‹ Tus MR» followed, while the MR is in the latest listing, by «{i} de {n} · J/K» ({n} the MRs of the sections M69 shows, those hidden by the filter apart and those of a folded section included; {i} the open one's place in that order, M70), the line «{forge} · {project} · Tuya | De {author} · {branch} → {target}», the title and the header (M44) — and the side column on the right with the cards Para fusionar (M66), Puntuación, Contra su spec, Revisores and CI in that order (M48). The page shall be left with «‹ Tus MR», Escape or J/K (M52), asking first «Tienes una respuesta sin enviar. ¿Salir y descartarla?» when a reply box, the box of M65 or the one on a line (M75) holds text. Escape shall close only the topmost layer: the menu of a comment's reactions (M106) when open, else the «Revisar ▾» menu when open, else the «Fusionar» confirmation when open, else, in Código, the box on a line when open, else the page. When the page is left for the inbox (by «‹ Tus MR», Escape or «Fusionar»), the row of the MR that was open shall be marked `aria-current` and hold the focus while its MR is in the latest listing, until another MR is opened. An Avisos notice for an MR (its `openUrl`) shall open its page as V6 says. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen
  Proof: src/renderer/mr/reactions.test.tsx escape closes the reactions and not the mr
- **M62** (amended) When an MR page opens, it shall open on «Conversación», the first of the tabs, holding in this order: M19's note when there are more; the description with its author and age (nothing when `about` is absent, «Sin descripción.» when its body is empty); the filter «Todo» and «Sin resolver {n}», `n` the threads with `resolved: false`, shown when some thread has a state; the threads and the general comments, oldest first by their first comment; the drafts M47 leaves there; and the box of M65. «Sin resolver» shall leave of the threads and general comments only those `n`, and the rest as it was. Each general comment shall be an entry of its own with «Citar», its reactions (M106) and no other action, the box at the end being the way to answer, and the last one shall carry «Te toca responder» when M20 marks «General». Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts the conversation reads as in the forge
  Proof: src/renderer/mr/reactions.test.tsx a comment is answered with a reaction

## Approach

### Summary
`reactions.ts` in main reads and writes them with GraphQL on both forges; `threads.ts` joins them to the comments; `Reactions.tsx` draws them under a comment.

### Technical context
`src/main/forge/threads.ts` has the session, `graphql` for GitHub and `states`, which looks for a thread's node id as this needs. New: `src/main/forge/reactions.ts`, `mr`'s, joining its `Governs:` and the exclusions of `workspaces`. GitLab's GraphQL is at `{site}/api/graphql`. Touched: `Comment.tsx`, `Talk.tsx`, `MrPage.tsx`, `talk.ts` (the channel), `api.ts`.

### The approach
One function per forge gives `Map<comment id, { node, can, reactions }>`; the same map serves to show and to write. The menu has `role=menu`, so J/K (M52) already do nothing while it is open; its Escape is stopped there and does not reach the screen. After writing, main applies the change to what it read, without reading again.

### The alternatives it beat
| Considered | Why it lost |
|---|---|
| REST | GitHub's counts do not say which are yours, and taking one away needs its id; GitLab asks note by note |
| GitLab's `awardEmojiToggle` | does the opposite when the window is out of date |
| An emoji picker | a dependency for what six solve |

### Risks
| Risk | What catches it |
|---|---|
| An old GitLab without those fields | the request answers `errors`: no reactions, the rest as before |
| Two presses in a row | that comment's buttons wait for the first |

### Validation and rollback
Tests with bodies copied in shape from public requests; the real app against our own GitLab. One revert.

### Complexity deliberately kept
None.

## Checklist

- [x] the reactions seen, on both forges · Closes: M103, M105
  Evidence: reactions.test.ts and reactions.test.tsx red, then green; driven in the real app with our own GitLab at 1240 and 900, light and dark · Mutation: reactions.ts 99.2% (129/130), reactions.ts 100.0% (0/0), Happened.tsx 100.0% (10/10), talk.ts 100.0% (24/24), threads.ts 98.9% (88/89), MrPage.tsx 91.2% (31/34), Reactions.tsx 98.4% (123/125), Talk.tsx 100.0% (1/1); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] one put and taken away · waits on box 1 · Closes: M104, M106, M43, M62
  Evidence: reactions.test.ts and reactions.test.tsx red, then green; driven in the real app with our own GitLab at 1240 and 900, light and dark · Mutation: reactions.ts 99.2% (129/130), reactions.ts 100.0% (0/0), Happened.tsx 100.0% (10/10), talk.ts 100.0% (24/24), threads.ts 98.9% (88/89), MrPage.tsx 91.2% (31/34), Reactions.tsx 98.4% (123/125), Talk.tsx 100.0% (1/1); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

- Taking away the last one left the focus nowhere (should-fix · sometimes · sticks): it goes to «Reaccionar».
- A press between two of the six left Escape to the MR (should-fix · rare · sticks): the menu takes the focus itself.
- Changing tab forgot that one was being sent (should-fix · rare · self-heals): the page remembers it.
- On GitHub 👎 or 😕 could be put on a comment without them (nit · rare · self-heals): refused, as M104 says.
- Nothing held that the waiting button is seen with the focus in the comment (nit · always · sticks): its case.
