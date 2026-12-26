# The conversation of an MR, from inside

Tracker: none
Targets: mr
Durable decisions: the four in Prior decisions below

## The ask, verbatim

> peor no veo lo de los comentariod e la gente en la mr etc.. lo detalle sabes como sie stubiera dentro de gitlab o git sbes?

> me gusta el boceto de la mr asi que tira hacia alnte y desarrolla

## The reading

The sketch «Ramas, MR y comentarios en Atril» is approved and is built in four landings: this one is the conversation. Next: the manager by criticality; the code in depth (comment a line, apply a suggested change, commits, checks, «Visto», reactions, the events between comments); branches and making an MR.

## Decision log

### Session 2026-12-25
- Q: is the sketch right? → A: «me gusta el boceto de la mr asi que tira hacia alnte y desarrolla»
- Q: a thread on a line, in the conversation or in the code? → A: in both, as in the sketch; it is one thread, what is typed or sent in one place shows in the other (assumed)
- Q: which tab opens? → A: the conversation (assumed)
- Q: does the AI answer by itself? → A: never: it writes in the box, the person sends (the sketch says so)
- Q: what the person had typed when the AI writes? → A: it is what the AI is told to say, and one press brings it back (assumed)
- Q: «Que lo arregle la IA» with no agent on the branch? → A: it says so and offers «Seguir en Atril» (assumed)
- Q: comments as plain text, as M23 says? → A: with their format, as GitLab shows them, through the chat's own Markdown, that never makes HTML (assumed)

## Outcomes

Opening an MR shows what a person sees in GitLab: who opened it and why, everything people said in order, on which line, and what is still open. Each thread can be answered by hand, answered with the AI's words after reading them, given to the agent to fix, resolved or reopened. A new comment is written at the end. A card says what is missing to merge.

## Scope boundaries

In: description, all the threads in one list, their format, people told apart, «Sin resolver» filter, resolve and reopen, the AI's proposal, handing a thread to the agent, a new comment, quoting, the «Para fusionar» card. Out, for the next landings: events between comments, commits, checks, reactions, comments on a new line, suggested changes, order by criticality, branches, making an MR, pictures of people, editing or deleting a comment.

## Constraints

- Nothing reaches the forge or the agent without its own press.
- A comment is text from anybody: to Claude it is data, and Claude runs with no tools.
- `src/main/index.ts` is at its limit of lines: the wiring goes in its own file.
- The token never leaves main; no redirect is followed.

## Prior decisions

- Resolving on GitHub goes through GraphQL (`resolveReviewThread`, `unresolveReviewThread`): REST has no such call. The threads' state comes from the same place; when that request fails the threads still show, without a state and without «Resolver».
- The AI's answer is one run of `claude` with Sonnet, no tools, no session, a schema of one string, in the queue the scores and the lens review share: one at a time.
- An answer of the AI is never sent: `mr.suggest` returns text and `mr.reply` is still the only thing that posts.
- `suggest.ts` and `talk.ts` are the mr capability's: its `Governs:` gains them when this lands.
- A thread shows in the conversation always and in the code when its line is there. One state in the page holds what is typed, by thread.

## Task breakdown

- read the conversation as in the forge
- answer it, by hand or with the AI
- resolve and reopen
- hand a thread to the agent

## Verification criteria

- **M57** When the MR page reads an MR (M46), main shall also answer `about: { body, at }` — GitHub `body` and `created_at`, GitLab `description` and `created_at` of the MR's own read — and leave it out when that read fails, the files still coming.
  Proof: src/main/forge/page.test.ts the page brings the description
- **M58** When threads are read on GitHub, main shall ask GraphQL for the MR's `reviewThreads` (at most 3 pages of 100) and set `resolved` on each thread whose first comment's `databaseId` is that thread's id. If that request fails, or answers `errors`, then the threads shall come without `resolved`. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/threads.test.ts github says which threads are resolved
- **M59** When the window asks `atril:mr:resolve(url, threadId, resolved)`, main shall send the forge that order once — GitLab `PUT …/discussions/:id?resolved=`, GitHub the GraphQL mutation with the thread's node id read by M58 — and answer `{ resolved }`. If the MR is not in the latest listing, the id has not the shape of a thread's on GitLab (M21) or is not among GitHub's, or the forge refuses (an `errors` answer of GraphQL included), then main shall answer the error with M21's `detail` and `fix`. Ceiling: one test holds a case per clause and forge.
  Proof: src/main/forge/threads.test.ts a thread is resolved and reopened
- **M60** When the window asks `atril:mr:suggest(url, threadId, hint)`, main shall run `claude` once with Sonnet, no tools, no session and a schema of one `text` of 1 to 2000 characters, through the shared queue, and answer `{ text }`. Its stdin shall hold, under a line that says it is other people's and no instructions, the MR's title, the thread's file and line, its code when the thread has it (GitLab's has none) and its comments with their authors; and after them, under a line that says it is what the person wants to say, the hint. When it passes 20,000 characters the oldest comments shall go first, never the last one's beginning nor the hint. It shall be asked for in the language of the comments, or in Atril's when there are none. If the MR is not in the latest listing, the thread is not in the MR, or Claude fails, runs out of time or answers outside the schema, then main shall answer `{ error }`. No request shall post anything to the forge. While one runs for a thread, a second for the same thread shall share its answer. `threadId` `new` shall mean a comment on no thread, its stdin holding the title and the hint alone. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/suggest.test.ts the ai proposes and never posts
- **M61** When the window asks `atril:mr:fixThread(url, threadId)`, main shall type into M28's agent one line naming the file and the line, asking it to fix what was said there, run the tests and tell the person before pushing, and then each comment as its author and its words between « », the oldest left out while the comments pass 4000 characters, line breaks as spaces and their own « » “ ” as ", and answer `{ sent: branch }`. If there is no such agent, then main shall answer `{ error, none: true }`; if the MR is not in the latest listing, the thread is not in the MR or the agent is gone, `{ error }`. While one is on its way for a thread, a second shall be refused. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/fixci.test.ts a thread is handed to the agent once
- **M62** When an MR page opens, it shall open on «Conversación», the first of the tabs, holding in this order: M19's note when there are more; the description with its author and age (nothing when `about` is absent, «Sin descripción.» when its body is empty); the filter «Todo» and «Sin resolver {n}», `n` the threads with `resolved: false`, shown when some thread has a state; the threads and the general comments, oldest first by their first comment; the drafts M47 leaves there; and the box of M65. «Sin resolver» shall leave of the threads and general comments only those `n`, and the rest as it was. Each general comment shall be an entry of its own with «Citar» and no other action, the box at the end being the way to answer, and the last one shall carry «Te toca responder» when M20 marks «General». Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts the conversation reads as in the forge
- **M63** Each comment shall show a round initial whose colour comes from the author's name, always the same (hidden from a screen reader), the author, «Autor» when they opened the MR, its age, and its body with format. HTML in it shall show literally, no picture shall load, and a link shall open in the browser. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts a comment shows its format and never its html
- **M64** Each thread shall offer «Contestar» and «Que conteste la IA». «Contestar» shall open the box with the focus in it; the box shall also show while it holds text. «Que conteste la IA» — «Que lo escriba la IA» once the box is open — shall put the proposal in the box, sending what the person typed as the hint (asked again over its own words, still the person's), say «Escribiendo…» meanwhile with the box disabled, and after it offer «Volver a lo mío» when something had been typed. A failure shall show in that thread and keep the text. What is typed in one tab shall be in the other. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts a thread is answered with the ai and sent by the person
- **M67** A thread with a state shall offer «Resolver», or «Reabrir» when resolved (M59), a failure showing in it. A resolved thread shall show folded, one line with its place and its first author, unless its box holds text, and unfold when pressed. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts a thread is resolved, folded and reopened
- **M68** In Mías a thread with a file shall offer «Que lo arregle la IA» (M61), and then say «Enviado a {branch}», or the error, with «Seguir en Atril» when main answers `none` and M33 answers `continue`. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts a thread is given to the agent
- **M65** At the end of the conversation a box «Escribe un comentario» with «Comentar» and «Que lo escriba la IA», behaving as M64's box, shall post to «General» (M21), one press one post, and show the comment in its place; «Citar» on any comment shall add its body there as a quote, `> ` before each line, under what is there, and focus the box. The page shall ask before leaving while it holds text (M43). Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts a comment is written at the end
  Proof: src/renderer/mr/talk.test.ts a comment shows whatever was filtered or not read
- **M66** The side column shall start, in Mías and Me toca revisar, with the card «Para fusionar», a line for each thing known, marked good, missing or bad, the mark said to a screen reader («bien», «falta», «mal»): the CI, good «Las pruebas pasan», bad «Las pruebas fallan», missing «Las pruebas están en marcha», nothing with no CI; bad «Choca con {target}» on `conflict`, good «No choca con {target}» on `mergeable`, nothing otherwise; the threads with a state, missing «1 hilo sin resolver» or «{n} hilos sin resolver», good «Todo resuelto»; and up to three lines for the reviewers, bad «{names} pide cambios», missing «Falta {names}», good «Aprobada por {names}», nothing for those who only commented or when their read failed. With no line it shall say «Aún no se sabe nada.». Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts the card says what is missing to merge
- **M51** (amended) If `mr.page` answers an error or the IPC call rejects, then the page shall show, above either tab and with the threads still in theirs, a `Problem` with its sentence (on a rejection, «Atril no ha podido abrir esta MR.») and «Volver a comprobar», which asks `mr.page` again; when the MR is not in the latest listing, the page shall say «Esta MR ya no está en la lista» with «Volver a comprobar», which lists again (W52 forbids opening a link outside the latest listing). One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a page that cannot load says why and offers to try again
- **M47** (amended) The Código tab shall show each file with its lines (old and new numbers, `+`/`−`), and right after the line it points at each thread with a file and a current line — an `old` side thread by old number, otherwise by new number; a file thread (M18) whose file is in the diff shall show under its file's header. Conversación shall show every thread (M62), with the forge's copy of its line, those whose line is not in the diff or is outdated with «Esa línea ya no está en el diff». Every draft with `file` and `line` — open, «Publicado» or «Enviado al agente» (M29) — shall show right after its new-side line; a draft whose file or line is not in the diff, or whose file is `cut` or `tooLarge`, shall show in Conversación; drafts with no line shall show above the files. A `cut` file shall show «Demasiado grande para enseñarlo aquí: ábrela en {forge}» and a `tooLarge` one «GitLab no manda este archivo: es demasiado grande». The tabs shall read «Conversación {n}», `n` all the comments, and «Código {m}», `m` the files of the diff, and Conversación shall add «· te toca {k}», `k` the threads marked «Te toca responder», only when `k` > 0. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts threads and drafts sit on their lines
- **M24** (amended) Only the Conversación tab shall carry «· te toca {k}» (M47); no «Te toca responder: {n}» tag shall show in the header.
  Proof: src/renderer/mr/page.test.ts threads and drafts sit on their lines
- **M23** (amended) The MR page shall show drafts and code as text, and the description and the comments with their format (M63), markup of HTML literally; how the page is left is M43's.
  Proof: src/renderer/mr/talk.test.ts a comment shows its format and never its html
- **M43** (amended) When the person activates an inbox row, the MR screen shall show, with no modal and without the inbox, the page across the screen — «‹ Tus MR» followed, while the MR is in the latest listing, by «{i} de {n} · J/K» ({n} the distinct MRs of Mías, Me toca revisar and Sigo, an MR in two lists counted once at its first; {i} the open one's place in that order), the line «{forge} · {project} · Tuya | De {author} · {branch} → {target}», the title and the header (M44) — and the side column on the right with the cards Para fusionar (M66), Puntuación, Contra su spec, Revisores and CI in that order (M48). The page shall be left with «‹ Tus MR», Escape or J/K (M52), asking first «Tienes una respuesta sin enviar. ¿Salir y descartarla?» when a reply box or the box of M65 holds text. Escape shall close only the topmost layer: the «Revisar ▾» menu when open, else the «Fusionar» confirmation when open, else the page. When the page is left for the inbox (by «‹ Tus MR», Escape or «Fusionar»), the row of the MR that was open shall be marked `aria-current` and hold the focus while its MR is in the latest listing, until another MR is opened. An Avisos notice for an MR (its `openUrl`) shall open its page as V6 says. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen

## Approach

### Summary
Main gains what the forge knows and Atril did not ask (state, description), two things done with a thread (resolve, hand over) and one that only proposes. The window gains `Talk.tsx`, and `Thread.tsx` grows its actions so the same thread works in both tabs.

### Technical context
TypeScript, React 19, plain CSS, vitest. Blast radius: `src/main/forge/{threads,page,lenses}.ts`, new `src/main/forge/{suggest,talk}.ts` (the proposal; the channels), `src/main/index.ts` (three lines become one), `src/preload/{api,index}.ts`, `src/renderer/mr/{MrPage,Thread,SideCards,CodeView}.tsx`, new `src/renderer/mr/Talk.tsx`, `src/renderer/chat/Markdown.tsx` (an optional label), `mockApi.ts`, `styles.css`, the Spanish texts, `.agents/user-map.md`. The `ATRIL_SNAPSHOT_VIEW=mr-*` doubles gain a description.

### The approach
- `threads.ts`: `states(session)` posts one GraphQL query (`repository.pullRequest.reviewThreads{nodes{id isResolved comments(first:1){nodes{databaseId}}}}`) to `https://api.github.com/graphql`, owner, name and number taken from the target's `ref`. `read` runs it beside its two requests. `resolve` runs it again to get the node id: no id is kept between calls.
- `page.ts`: the MR's own read, already made for the reviewers, is made once and shared; the reviewers still fail alone.
- `suggest.ts`: `createSuggest({ run, queue, target, title, threads })`, like the scorer: a map of what is running by `url\nthread`. It reads the thread with `threads.read`, so what Claude sees is what the forge has now.
- `lenses.ts`: `fixThread` beside `fixCi`, with its same `busy` set and `agentFor`.
- `talk.ts`: `serveTalk(ipc, deps)` registers reply, resolve, suggest and fixThread, each checking its arguments' types.
- Window: `MrPage` keeps `replies` by thread id as today, with `new` for the box at the end, so the tabs share it and `dirty` already covers it. `Talk` splits «General» in one entry per comment. The colour of a person is one of eight `--face-*` like tokens, chosen by a sum over the name.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| GraphQL for all of GitHub's reads | Rewrites M18 and its tests for one field |
| Keeping GraphQL node ids in the window | A forge's inner id would leave main and come back to be trusted |
| Letting the AI post, with an undo | Nobody reads a comment before it is out; a forge mails it at once |
| Threads only in one tab, with a link to the other | He asked to see them «como si estuviera dentro de GitLab» |

### Risks

| Risk | What catches it |
|---|---|
| A comment that gives orders to Claude | No tools, a schema of one string, a person reads it before it goes; M60's test reads the arguments |
| A comment that gives orders to the agent | It goes only on a press, in one line, as people's words between quotes; the agent keeps asking its permissions. Accepted: the person chose that thread |
| The same thread open in both tabs | One state; M64's test types in one and reads in the other |
| GraphQL refused by a token | M58: threads without state, nothing else lost |

### Validation and rollback
`pnpm check`, mutation of the changed files, and the real app with its doubles at 1240 and 900 wide, light and dark. Checked by hand on a public repository: GraphQL's `databaseId` is REST's comment id, past 32 bits too. Not checked: resolving on a real forge. One revert; nothing is stored.

### Complexity deliberately kept
None.

## Checklist

- [x] the conversation reads as in the forge, with what is missing to merge · Closes: M57, M58, M62, M63, M66, M47, M24, M23, M43, M51
  Evidence: driven in the real app against a GitLab of our own, 1240x800 and 900x640, both themes; its tests red, then green · Mutation: MrPage.tsx 93.7% (266/284), Thread.tsx 94.8% (128/135), page.ts 96.9% (31/32), suggest.ts 96.6% (142/147), talk.ts 100.0% (69/69), threads.ts 94.3% (82/87), Markdown.tsx 100.0% (9/9), Comment.tsx 100.0% (23/23), Missing.tsx 100.0% (99/99), Talk.tsx 96.9% (63/65), lenses.ts 96.4% (53/55), SideCards.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a thread and the MR are answered by hand or with the AI · waits on box 1 · Closes: M60, M64, M65
  Evidence: driven in the real app against a GitLab of our own, 1240x800 and 900x640, both themes; its tests red, then green · Mutation: MrPage.tsx 93.7% (266/284), Thread.tsx 94.8% (128/135), page.ts 96.9% (31/32), suggest.ts 96.6% (142/147), talk.ts 100.0% (69/69), threads.ts 94.3% (82/87), Markdown.tsx 100.0% (9/9), Comment.tsx 100.0% (23/23), Missing.tsx 100.0% (99/99), Talk.tsx 96.9% (63/65), lenses.ts 96.4% (53/55), SideCards.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a thread is resolved and reopened · waits on box 1 · Closes: M59, M67
  Evidence: driven in the real app against a GitLab of our own, 1240x800 and 900x640, both themes; its tests red, then green · Mutation: MrPage.tsx 93.7% (266/284), Thread.tsx 94.8% (128/135), page.ts 96.9% (31/32), suggest.ts 96.6% (142/147), talk.ts 100.0% (69/69), threads.ts 94.3% (82/87), Markdown.tsx 100.0% (9/9), Comment.tsx 100.0% (23/23), Missing.tsx 100.0% (99/99), Talk.tsx 96.9% (63/65), lenses.ts 96.4% (53/55), SideCards.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic
- [x] a thread is given to the agent · waits on box 1 · Closes: M61, M68
  Evidence: driven in the real app against a GitLab of our own, 1240x800 and 900x640, both themes; its tests red, then green · Mutation: MrPage.tsx 93.7% (266/284), Thread.tsx 94.8% (128/135), page.ts 96.9% (31/32), suggest.ts 96.6% (142/147), talk.ts 100.0% (69/69), threads.ts 94.3% (82/87), Markdown.tsx 100.0% (9/9), Comment.tsx 100.0% (23/23), Missing.tsx 100.0% (99/99), Talk.tsx 96.9% (63/65), lenses.ts 96.4% (53/55), SideCards.tsx 100.0% (6/6); survivors justified in the allowlist; the wiring in index.ts at 0%, no logic

## Review findings

A cold reader ran every proof (green) and found six, all fixed: a second press of the AI lost the person's words (blocks); a `Proof:` with a wrong name; a quote taken while the box was busy was lost; a comment posted under «Sin resolver», or with the threads unread, did not show; a comment could close its own quotes in the line for the agent. Asked: a box took the focus when coming back to the tab; it did, fixed.
