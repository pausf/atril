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

In: comment and request on lines, the list of files, «Visto», the page's columns in a small window. Out: removed lines, GitLab's and GitHub's own multi-line comments, suggested changes, approving, syncing «Visto» with GitHub, the AI writing the comment.

## Constraints

- Nothing reaches the forge or the agent without its own press.
- What people and files say goes to the agent as data, between quotes, its own quote marks out (as M61).
- `src/main/index.ts` and the count of `{ error: string }` in `api.ts` are at their limits: the wiring goes in `talk.ts`.

## Prior decisions

- A comment on a line uses `postLine` (M36). GitLab needs both numbers for a line the change does not touch, so `postLine` takes the old one too.
- The page's answer carries the head, read before the diff (M46): a push in between makes Atril refuse a comment, never misplace it. Without it, commenting is not offered.
- After posting, the page reads the threads again: the forge is the one that says where the comment sits.
- «Visto» is a digest of the file's lines, kept with the window's own state, for the last 200 MRs.

## Task breakdown

- a comment on a line, or on several
- the same words for the agent
- the files and which are seen

## Verification criteria

- **M75** In Código, each added or context line shall have on its new number a button «Comentar la línea {n}», drawn on hover and on keyboard focus, one tab stop per file, the up and down arrows moving through its lines; pressing it shall open under that line a box named «Comentar {file}:{n}» with the focus in it. Pressing another line of the same file with ⇧ while the box is open shall take every line from the first to that one, both included, when no hunk starts between them, mark them, name them «{file}:{a}-{b}» and put the box under the last; across hunks it shall take only the new one. Pressing any other line shall move the box there with its words kept. «Cancelar» and Escape shall close it, after M43's question when it holds words; words in it shall count as unsent for M43 and M52. Removed lines and files with no lines shall offer nothing, nor any line when the page came with no head. If the code is read again while it holds words, then the box shall close, the words stay unsent for the next line pointed at, and Código say «El código se ha vuelto a leer: señala la línea otra vez. Tus palabras siguen ahí.» One test holds a case per clause.
  Proof: src/renderer/mr/lines.test.ts a line takes a comment
  Proof: src/renderer/mr/lines.test.ts code read again lets go of the line and keeps the words
- **M76** «Comentar» in that box, disabled while it holds no words, shall ask main once to post, on the last line, the words after the lines taken, quoted as code when they are more than one. Main shall post through M36's path only for an MR of its latest listing, with the head the page showed, a file, whole positive line numbers and 1 to 60,000 characters, sending GitLab the old number too for a line the change does not touch. When it is posted, the box shall close and the page read the threads again; if they cannot be read, then the ones there shall stay and under that line it shall say «Publicado. Lo verás aquí cuando vuelvas a abrir la MR.» If the forge's head is another, then it shall say «La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.»; if it refuses the line or fails, then it shall say why; the words shall stay in both. One test holds a case per clause and forge.
  Proof: src/main/forge/onlines.test.ts a comment lands on its line once
  Proof: src/renderer/mr/lines.test.ts a line takes a comment
- **M77** In an MR of Mías the box shall offer first «Que lo haga la IA», disabled while it holds no words, that shall ask main to type once to M28's agent, in one line, «En {file}, línea {a}: «{code}». {words}» («líneas {a}-{b}» for several), the code at most 600 characters, with «» and curly quotes out of code and words, and no control character reaching the terminal; then the box shall close and under that line say «Enviado a {branch}». It shall send nothing to the forge. If there is no single workspace for the MR (M28), then it shall say «No hay un único trabajo de esta MR abierto en Atril.», with «Seguir en Atril» (M34) only when M33 answers `continue`; if its agent is gone, «No se pudo enviar: ese trabajo ya no está»; if the words pass 4,000 characters, «Escribe qué quieres que haga, en 4.000 caracteres como mucho», sending nothing; the words shall stay. One test holds a case per clause.
  Proof: src/main/forge/onlines.test.ts a note on a line goes to the agent once
  Proof: src/main/forge/onlines.test.ts nothing in the code acts on the terminal
  Proof: src/renderer/mr/lines.test.ts a note on a line goes to the ai
- **M80** Código shall start with the list of files, each with its lines added and removed and, when there are, how many of the threads that file shows are unresolved (`resolved: false`); pressing one shall take the focus to that file, unfolded. Each file with lines shall have a box «Visto» that folds it when ticked, counted in «{n} de {m} vistos» over the files that have it; its name shall fold and unfold it without touching «Visto». A folded file shall show what M47 says. «Visto» shall last when Atril is opened again, for the last 200 MRs marked, and be gone for a file whose lines are others. One test holds a case per clause.
  Proof: src/renderer/mr/seen.test.ts a file is marked as seen
  Proof: src/main/ui.test.ts the seen files are kept for the last 200 mrs
- **M43** (amended) When the person activates an inbox row, the MR screen shall show, with no modal and without the inbox, the page across the screen — «‹ Tus MR» followed, while the MR is in the latest listing, by «{i} de {n} · J/K» ({n} the MRs of the sections M69 shows, those hidden by the filter apart and those of a folded section included; {i} the open one's place in that order, M70), the line «{forge} · {project} · Tuya | De {author} · {branch} → {target}», the title and the header (M44) — and the side column on the right with the cards Para fusionar (M66), Puntuación, Contra su spec, Revisores and CI in that order (M48). The page shall be left with «‹ Tus MR», Escape or J/K (M52), asking first «Tienes una respuesta sin enviar. ¿Salir y descartarla?» when a reply box, the box of M65 or the one on a line (M75) holds text. Escape shall close only the topmost layer: the «Revisar ▾» menu when open, else the «Fusionar» confirmation when open, else, in Código, the box on a line when open, else the page. When the page is left for the inbox (by «‹ Tus MR», Escape or «Fusionar»), the row of the MR that was open shall be marked `aria-current` and hold the focus while its MR is in the latest listing, until another MR is opened. An Avisos notice for an MR (its `openUrl`) shall open its page as V6 says. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen
- **M46** (amended) When the window asks `atril:mr:page(url)` for an MR in main's latest listing (any list), main shall answer `{ files, reviewers, contract?, head? }`: `head` the commit the MR's own answer names (GitHub `head.sha`, GitLab `sha`), read before the diff is asked for, so that a push in between leaves it old and never ahead of the lines shown, and absent when that answer fails; `files` the MR's diff (M16's fetch) as files with path and old path as the repository has them (without git's quotes or the tab after a name with spaces), `+`/`−` counts and lines carrying kind (context, added, removed) and old and new numbers, up to 1 MB of diff, the files past it with `cut: true` and no lines, and GitLab's unsent files with `tooLarge: true`; `reviewers` with author excluded, each `{ name, state: approved | changes | commented | pending }` — GitHub `requested_reviewers` as pending and the latest `APPROVED`, `CHANGES_REQUESTED` or `COMMENTED` of `pulls/{n}/reviews` per person (a pending request wins), GitLab `reviewers` as pending and `approvals.approved_by` as approved; `contract` the `<c>` of an added or modified `.agents/changes/<c>/proposal.md` in the diff. If a reviewers or approvals request fails, then main shall answer `reviewers: { error, detail, fix }` with its W150 sentence while `files` and `contract` still come; only a failed diff request shall answer the whole page with the W150 sentence, detail and fix. GitHub's 406 on the diff (too large) shall follow M16's cut path, not W150: `files: []` with `cut: true`. An URL outside the listing shall be refused without a request with «Esta MR ya no está en la lista: actualiza». One test holds a case per clause.
  Proof: src/main/forge/page.test.ts the page reads the diff, reviewers and contract of a listed mr
  Proof: src/main/forge/page.test.ts a diff parses into files with both line numbers
  Proof: src/main/forge/page.test.ts the head is never ahead of the lines
- **M47** (amended) The Código tab shall show, under the list of files (M80), each file with its lines (old and new numbers, `+`/`−`), and right after the line it points at each thread with a file and a current line — an `old` side thread by old number, otherwise by new number; a file thread (M18) whose file is in the diff shall show under its file's header. Conversación shall show every thread (M62), with the forge's copy of its line, those whose line is not in the diff or is outdated with «Esa línea ya no está en el diff». Every draft with `file` and `line` — open, «Publicado» or «Enviado al agente» (M29) — shall show right after its new-side line; a draft whose file or line is not in the diff, or whose file is `cut` or `tooLarge`, shall show in Conversación; drafts with no line shall show above the list. A folded file (M80) shall keep under its header its threads not known to be resolved, its drafts and the box on a line, and hide its lines and its resolved threads. In a window of 800 px or less the side column shall go under the code. A `cut` file shall show «Demasiado grande para enseñarlo aquí: ábrela en {forge}» and a `tooLarge` one «GitLab no manda este archivo: es demasiado grande». The tabs shall read «Conversación {n}», `n` all the comments, and «Código {m}», `m` the files of the diff, and Conversación shall add «· te toca {k}», `k` the threads marked «Te toca responder», only when `k` > 0. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts threads and drafts sit on their lines
  Proof: src/renderer/mr/seen.test.ts a file is marked as seen
- **M52** (amended) While an MR page is open and its MR is in the latest listing, when the person presses J (or K) with no modifier and not held down, and the focus is not in a text field, and no menu (`role=menu`) or dialog (`aria-modal`) is open, the screen shall open the next (or previous) MR in M43's order, with M43's question for an unsent reply; at the last (or first) MR, and in every excluded case, the key shall do nothing; ↑/↓ shall keep scrolling the page, except on the number of a line (M75). One test holds every clause.
  Proof: src/renderer/mr/page.test.ts j and k move between mrs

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
| A comment on another line after a push | the head is read before the diff and `postLine` compares it; M46's and M76's tests |
| The page read again under an open box | what is pointed at belongs to one reading of the file; M75's test |
| Code that carries orders to the agent, or keys to its terminal | quotes out, one line, 600 characters; control characters dropped where Atril types; M77's tests |
| A file marked and then changed | the digest; M80's test |

### Validation and rollback

`pnpm check`, mutation of the changed files, a drive against our own GitLab at 1240 and 900 in both themes. Not provable here: a real forge. One revert; the marks are left unread.

### Complexity deliberately kept

None.

## Checklist

- [x] a comment on a line, or on several · Closes: M75, M76, M43, M46, M52
  Evidence: whole unit project, 1035 passed; driven in the app in both themes · Mutation: lenses.ts 100.0% (50/50), linecomments.ts 100.0% (7/7), page.ts 94.7% (71/75), talk.ts 100.0% (88/88), threads.ts 100.0% (42/42), tmux.ts 100.0% (10/10), ui.ts 100.0% (24/24), CodeView.tsx 98.7% (151/153), FileList.tsx 100.0% (24/24), LineBox.tsx 100.0% (38/38), MrPage.tsx 91.0% (131/144), range.ts 100.0% (88/88), ui.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the same words for the agent · waits on box 1 · Closes: M77
  Evidence: whole unit project, 1035 passed; driven in the app in both themes · Mutation: lenses.ts 100.0% (50/50), linecomments.ts 100.0% (7/7), page.ts 94.7% (71/75), talk.ts 100.0% (88/88), threads.ts 100.0% (42/42), tmux.ts 100.0% (10/10), ui.ts 100.0% (24/24), CodeView.tsx 98.7% (151/153), FileList.tsx 100.0% (24/24), LineBox.tsx 100.0% (38/38), MrPage.tsx 91.0% (131/144), range.ts 100.0% (88/88), ui.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] the files, and which are seen · Closes: M80, M47
  Evidence: whole unit project, 1035 passed; driven in the app in both themes · Mutation: lenses.ts 100.0% (50/50), linecomments.ts 100.0% (7/7), page.ts 94.7% (71/75), talk.ts 100.0% (88/88), threads.ts 100.0% (42/42), tmux.ts 100.0% (10/10), ui.ts 100.0% (24/24), CodeView.tsx 98.7% (151/153), FileList.tsx 100.0% (24/24), LineBox.tsx 100.0% (38/38), MrPage.tsx 91.0% (131/144), range.ts 100.0% (88/88), ui.tsx 100.0% (11/11); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reader ran the eleven proofs (green) and probed the page being read again. All fixed, each with its test, except the last, which is only declared:
- blocks · rare: with a box open, reading the page again could close the window when the file came back shorter.
- blocks · rare: or put the comment, and the request to the AI, on other code than the one pointed at.
- blocks · rare: control bytes in a line of code reached the agent's terminal as typed. Fixed where Atril types, so every caller gains it.
- nit · always: nothing proved that a folded file keeps its drafts and its open box.
- nit · sometimes: the side column goes under the code in a small window and no criterion said so.
- question: a file with spaces or accents in its name. It was so: git's tab and quotes stayed in the path.
- question: whether GitLab can name the new commit while it still answers the old lines. Its `sha` comes with the diff it has stored; not seen on a real GitLab.
