# Point at the code of an MR

Tracker: none
Targets: mr
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> aparte molaria que cuando vea el c odigo pueda verni señalando linea cosas que nome gusten

> pero la nota que se auna peti a la IA ehh

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

## The reading

What a person does while reading the code of an MR, from the approved sketch: point at a line, or at several, and say something about it, to the people or to the AI; and keep track of what is already read. Taking a proposed change and approving are the next landing.

## Decision log

### Session 2026-12-26
- Q: a note on a line, a comment or a request to the AI? → A: «pero la nota que se auna peti a la IA ehh»: in one's own MR the box offers the AI first, then the comment; in another's only the comment, as M61 does with a thread (assumed)
- Q: several lines at once? → A: yes, with ⇧ on the last one; the comment goes on the last and starts with them quoted, the same on both forges (assumed: GitLab's own way needs a hash per line)
- Q: a line the change takes out? → A: not yet: only lines the file still has (assumed)
- Q: «Visto», in the forge or in Atril? → A: in Atril, by file and content: GitLab has no call for it (assumed)

## Outcomes

Reading the code, a person points at a line, writes, and it lands on that line for everybody, or goes to the agent working on that branch. A file already read is marked, folds, and comes back by itself if it changes.

## Scope boundaries

In: comment and request on lines, the list of files, «Visto». Out: removed lines, GitLab's and GitHub's own multi-line comments, suggested changes, approving, syncing «Visto» with GitHub, the AI writing the comment.

## Constraints

- Nothing reaches the forge or the agent without its own press.
- What people and files say goes to the agent as data, between quotes, its own quote marks out (as M61).
- `src/main/index.ts` and the count of `{ error: string }` in `api.ts` are at their limits: the wiring goes in `talk.ts`.

## Prior decisions

- A comment on a line uses `postLine` (M36). GitLab needs both numbers for a line the change does not touch, so `postLine` takes the old one too.
- The page's answer carries the head of the same request that brings its reviewers. Without it, commenting is not offered.
- After posting, the page reads the threads again: the forge is the one that says where the comment sits.
- «Visto» is a digest of the file's lines, kept with the window's own state, for the last 200 MRs.

## Task breakdown

- a comment on a line, or on several
- the same words for the agent
- the files and which are seen

## Verification criteria

- **M75** In Código, each added or context line shall have on its new number a button «Comentar la línea {n}», drawn on hover and on keyboard focus, one tab stop per file, the up and down arrows moving through its lines; pressing it shall open under that line a box named «Comentar {file}:{n}» with the focus in it. Pressing another line of the same file with ⇧ while the box is open shall take every line from the first to that one, both included, when no hunk starts between them, mark them, name them «{file}:{a}-{b}» and put the box under the last; across hunks it shall take only the new one. Pressing any other line shall move the box there with its words kept. «Cancelar» and Escape shall close it, after M43's question when it holds words; words in it shall count as unsent for M43 and M52. Removed lines and files with no lines shall offer nothing, nor any line when the page came with no head. One test holds a case per clause.
  Proof: src/renderer/mr/lines.test.ts a line takes a comment
- **M76** «Comentar» in that box shall ask main once to post, on the last line, the words after the lines taken, quoted as code when they are more than one. Main shall post through M36's path only for an MR of its latest listing, with the head the page showed, a file, whole positive line numbers and 1 to 60,000 characters, sending GitLab the old number too for a line the change does not touch. When it is posted, the box shall close and the page read the threads again. If the forge's head is another, then it shall say «La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.»; if it refuses the line or fails, then it shall say why; the words shall stay in both. One test holds a case per clause and forge.
  Proof: src/main/forge/onlines.test.ts a comment lands on its line once
  Proof: src/renderer/mr/lines.test.ts a line takes a comment
- **M77** In an MR of Mías the box shall offer first «Que lo haga la IA», that shall ask main to type once to M28's agent, in one line, «En {file}, línea {a}: «{code}». {words}» («líneas {a}-{b}» for several), the code at most 600 characters, with «» and curly quotes out of code and words; then the box shall close and under that line say «Enviado a {branch}». It shall send nothing to the forge. If there is no agent, then it shall say M61's sentence with M34's button; if the agent is gone, M61's; the words shall stay. One test holds a case per clause.
  Proof: src/main/forge/onlines.test.ts a note on a line goes to the agent once
  Proof: src/renderer/mr/lines.test.ts a note on a line goes to the ai
- **M80** Código shall start with the list of files, each with its lines added and removed and, when there are, how many threads that are not resolved it has; pressing one shall take the focus to that file, unfolded. Each file with lines shall have a box «Visto» that folds it when ticked, counted in «{n} de {m} vistos» over the files that have it; its name shall fold and unfold it without touching «Visto». A folded file shall still show its threads that are not resolved. «Visto» shall last when Atril is opened again, and be gone for a file whose lines are others. One test holds a case per clause.
  Proof: src/renderer/mr/seen.test.ts a file is marked as seen

## Approach

### Summary

`threads.ts` posts (it knows every listed MR), `lenses.ts` hands over to the agent; `FileList.tsx` and `range.ts` in the window; `CodeView.tsx` gains the buttons and `Box` a first action.

### Technical context

`CodeView.tsx` draws lines and what `place()` puts after them; `MrPage.tsx` keeps every box in `replies` by an id, which is what M43 reads to ask before leaving; `lenses.ts` has `agentFor`, `send` and the quotes' rule; `threads.ts` answers threads by URL.

### The approach

The box is one more entry of `replies`, with the id `line` and beside it where it points: file and first and last index in the file's lines. The range is worked out over the lines on screen, by a pure function in `src/renderer/mr/range.ts`. The comment's body is built in the window, so its size is checked in main on what is sent. `fixThread` and the new `fixLines` share one function that finds the agent and types. The digest is a short sum of the lines' kinds and text, worked out in the window.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Forges' own multi-line comments | GitLab asks for a hash per end; a quote reads the same in both |
| Main answers the new thread | two shapes per forge to rebuild what one read already gives |
| «Visto» by GitHub's GraphQL | GitLab has nothing alike |

### Risks

| Risk | What catches it |
|---|---|
| A comment on another line after a push | `postLine` compares the head; M76's test |
| Code that carries orders to the agent | quotes out, one line, 600 characters; M77's test |
| A file marked and then changed | the digest; M80's test |

### Validation and rollback

`pnpm check`, mutation of the changed files, a drive against our own GitLab at 1240 and 900 in both themes. Not provable here: a real forge. One revert; the marks are left unread.

### Complexity deliberately kept

None.

## Checklist

- [ ] a comment on a line, or on several · Closes: M75, M76
- [ ] the same words for the agent · waits on box 1 · Closes: M77
- [ ] the files, and which are seen · Closes: M80
