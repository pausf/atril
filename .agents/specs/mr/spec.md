# MR

Governs: src/main/forge/mrs.ts src/main/forge/page.ts src/main/forge/merge.ts src/main/forge/scores.ts src/main/forge/threads.ts src/main/forge/lenses.ts src/main/forge/openmr.ts src/main/forge/linecomments.ts src/main/forge/reactions.ts src/preload/reactions.ts src/main/forge/events.ts src/main/forge/checks.ts src/main/forge/newmr.ts src/main/forge/branches.ts src/main/forge/apply.ts src/main/forge/approve.ts src/main/forge/act.ts src/preload/suggestion.ts src/main/forge/waiting.ts src/main/forge/suggest.ts src/main/forge/talk.ts src/renderer/mr/**

The MR screen: your merge requests on GitHub and GitLab, the ones you review, and the ones in
the projects you follow. Phase 2 of Atril; scores, threads and notifications build on it.

## Outcomes

### MR lists (add-mr-lists, 9 nov 2026)

- The rail has an **MR** screen with three lists — **Mías**, **Me toca revisar**, **Sigo** — mixing
  GitHub and GitLab, each row with title, project, author, CI, size and age; a row opens the MR in
  the browser. The rail shows how many MRs wait for your review.
- With no forge connected the screen says so and opens Ajustes; a forge that fails shows its error
  while what it did return, and the other forge, still show.

### MR scores (add-mr-scores, 9 nov 2026)

- Rows in **Mías** and **Me toca revisar** offer **Puntuar**. Scoring shows, first, what Atril
  measures itself — size S/M/L/XL, +/− lines, files, whether tests changed — and then Claude's
  view: difficulty and risk from 1 to 5, what the MR does, why those numbers, and where to look.
- A score is kept per MR commit and shown again without calling Claude; a newer commit marks it
  as from an earlier commit, with **Puntuar de nuevo**.

### MR threads (add-mr-threads, 9 nov 2026)

- Clicking an MR row opens the **MR view**: title, project, «Abrir en {forge}», and its threads
  — inline ones grouped by file and line with the code line they point at, general ones apart —
  each comment with author, time and text; GitLab threads say whether they are resolved.
- Threads where the last word is someone else's and you are involved are marked **Te toca
  responder** and counted in the view's header.
- Under each thread, a reply box and **Enviar** post the reply to the forge as you.

### Libretto lens drafts (add-mr-lens-drafts, 9 nov 2026)

- The MR view of an MR in Mías or Me toca revisar offers **Revisar con Libretto**. Claude Sonnet
  reads the diff through five lenses and returns findings; each shows as a **draft** with its lens,
  severity, file:line and text, and three actions: **Publicar** (a general comment on the MR that
  quotes the file and line), **Mandar al agente** (typed into the terminal of the workspace on that
  branch), **Descartar**.
- Drafts are kept per MR commit; a newer commit marks them as from an earlier commit.

### Fix CI with Claude (fix-ci-with-claude, 10 nov 2026)

- On an MR whose CI is «Falla» and whose job is alive in Atril, «Arreglar CI con Claude» types the request into the
  terminal of that agent and says «Enviado a {rama}».
- Without exactly one job in Atril, the button does not show.

### Open an MR in Atril (open-work-from-mr, 10 nov 2026)

- On an MR to review, one click opens Claude reviewing it with Libretto, in its own review-project worktree.
- On your own MR, one click leaves a job on its branch with Libretto resuming the change in progress (or asking you which one, if there are several or none).
- If a job already exists, it takes you to it; if the repo is missing, it tells you where to add it; if there is an error, you see it on the MR.

### Comments on their line (mr-line-comments, 10 nov 2026)

- A Libretto draft with a file and a line shows on the MR right at that line of the diff; if that is not possible, as a
  general comment as before, and Atril says which one it was.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- With the forge down or the token rejected, the MR list says the cause with its button and does not show «Ninguna MR.».

### QA on the MR (qa-to-mr, 11 nov 2026)

- A failure when publishing to an MR brings, besides its sentence, the folded code and its fix (W150), also from QA.

### MR page (mr-page, 19 nov 2026)

- Clicking an MR opens its page inside the MR screen, with no modal and across the full width (the inbox hides; J/K move to another MR): in the centre its code with every thread and every Libretto draft on its line, and on the right the score, «Contra su spec», the reviewers and the CI.
- A single «Revisar ▾» offers Puntuar, Comentar and A fondo, each where it was already available and doing what it already did; the header has no long-text buttons.
- In Mías, an MR that the forge lets you merge brings «Fusionar», which asks first and merges once; an MR in conflict says so on its row and on its page.
- The lens review reads the MR's title and description, and the job's request if it is in Atril, before giving an opinion on the diff.

### MR across the width (mr-page-wide, 20 nov 2026)

With an MR open, the code reads across the full width: the inbox takes no space, the cards are 300 px (240 under 1100 px) and you go from one MR to the next with J/K without going back. In the inbox, nothing is mounted on top of another row.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- With no forge connected, the MR screen looks like Tareas unconnected: no «Actualizar», one primary «Abrir Ajustes».

### Lens drafts on Libretto's scale (lens-classification, 21 dic 2026) (lens-classification, 21 dic 2026)

- Claude's lens review answers each finding with Libretto's three words: severity `blocks`, `should-fix` or `nit`; frequency `always`, `sometimes` or `rare`; healing `self-heals` or `sticks`.
- The drafts list, the published comment, the line comment and the agent's text carry the whole class, `{severity} · {frequency} · {healing}`.
- Drafts are listed blocks first, as Libretto orders its own findings.
- Drafts stored before this change still show, publish and send, read on the new scale.

### The MR's conversation (mr-talk, 26 dic 2026)

Opening an MR shows what a person sees in GitLab: who opened it and why, everything people said in order, on which line, and what is still open. Each thread can be answered by hand, answered with the AI's words after reading them, given to the agent to fix, resolved or reopened. A new comment is written at the end. A card says what is missing to merge.

### The MR manager (mr-manager, 26 dic 2026)

The MR screen shows four groups: «Te toca a ti», «Esperando a otros», «Listas para fusionar» and «Sigo». In the first three the most critical is on top, and each row says in words how critical it is, whose it is and its branch, how its checks are and how many threads wait for the person. One press leaves only the high and critical ones. One press scores the ones that lack a score.

### Comments on lines (mr-lines, 26 dic 2026)

Reading the code, a person points at a line, writes, and it lands on that line for everybody, or goes to the agent working on that branch. A file already read is marked, folds, and comes back by itself if it changes.

### Applying a change and approving (mr-apply, 26 dic 2026)

A proposed change reads as lines that go and lines that come. In an own MR one press and a yes put it in the branch, exactly on the code that was on screen. An MR to review is approved from its page, on the commit that was read.

### Where each branch stands (mr-branches, 26 dic 2026)

Opening «Ramas» says at a glance which branch is behind, which clashes and which is ready, and one press brings main in or hands the clash to the agent.

### A new MR (mr-create, 26 dic 2026)

From a branch that is ready to an MR with a title, a description somebody can judge and its reviewers, without leaving Atril nor writing it all by hand.

### Commits and checks (mr-checks, 26 dic 2026)

In an MR's page, «Commits» says what was committed, by whom and when, and «Pruebas» says each check, how it went and how long it took, with a way to its log. What failed is on top.

### What has happened in an MR (mr-events, 26 dic 2026)

Whoever opens an MR reads, in order and among the comments, who was asked to review, what was pushed and when, who approved or asked for changes and what they wrote.

### Reactions to an MR's comments (mr-reactions, 26 dic 2026)

Whoever reads a comment sees who reacted and how, and can say «lo he visto» or «me gusta» with one press, without writing.

### Each forge apart, and the one it opens on (forge-tabs, 30 dic 2026)

- With only GitLab connected, the MR screen says that GitHub is not and connects it in one press, and the other way round.
- Each forge's MRs can be seen alone, or all together knowing whose each is.
- The screen opens on the one the person chose, also after closing Atril.

## Scope boundaries

### MR lists (add-mr-lists, 9 nov 2026)

**In:** listing, the row fields, opening in the browser, refresh, the rail counter.
**Out:** scores (add-mr-scores), threads and replies (add-mr-threads), notifications (add-avisos),
closed or merged MRs, choosing followed projects inside Atril, line counts for GitLab MRs.

**Never scoped out:** tokens stay in main (S25); forge requests never follow redirects (W50); main
opens only URLs it listed or created (W52, amended in `spec-workspaces.md`); rows are buttons and
the lists use the foldable sections every screen uses (W28).

### MR scores (add-mr-scores, 9 nov 2026)

**In:** the diff fetch, the deterministic metrics, the Claude call, the cache, the queue, the score
view. **Out:** scoring «Sigo», automatic scoring, code-complexity tools per language (cyclomatic,
coverage, mutation) — later, when a repo is checked out locally —, posting scores to the forge.

**Never scoped out:** Claude runs with no tools and no session saved; the diff reaches it on stdin,
never in argv; tokens never reach Claude or the window; a failed or malformed answer says so and
stores nothing.

### MR threads (add-mr-threads, 9 nov 2026)

**In:** reading threads for MRs of the latest listing, the «te toca responder» mark, posting a
reply to an existing thread or a new general comment. **Out:** starting a new inline comment on a
line, resolving or reopening threads, reactions, editing or deleting comments, suggestions, Libretto
lens drafts (add-mr-lens-drafts), rendering markdown (comments show as plain text).

**Never scoped out:** main reads and posts only for an MR in its latest listing (the W52 listed set);
a reply is sent only by the person's click and never twice for one click; comment text is shown as
text, never markup; tokens stay in main; requests never follow redirects; the view holds the
keyboard like the other modals.

### Libretto lens drafts (add-mr-lens-drafts, 9 nov 2026)

**In:** the review call, the drafts, publish as a general comment, send to the agent, discard, the
cache. **Out:** inline comments on the exact line, running `/libretto-review` with its five agents in a
worktree, automatic review, reviewing «Sigo», editing a draft before publishing (it can be discarded
and written by hand in the thread).

**Never scoped out:** Claude runs with no tools and the diff on stdin (as M11); nothing is published
or sent without the person's click, and each click acts once; tokens stay in main; draft text is
shown as text.

### Fix CI with Claude (fix-ci-with-claude, 10 nov 2026)

**In:** the query for whether there is an agent, the action, the button and its state.
**Out:** opening a new job; reading the CI logs from Atril; retrying the CI; pushing changes.
**Never scoped out:** the text is typed literally (no special keys), like the W-quick-replies; nothing is sent
without a press; the button works with the keyboard.

### Open an MR in Atril (open-work-from-mr, 10 nov 2026)

**In:** the three states of the button in the MR view, the repo choice, the review session, the job
on an existing branch, «Ir al trabajo», the errors in the view.
**Out:** cloning repos; MRs from forks with no remote naming them; choosing the command; automatic mode.
**Never scoped out:** Atril does not touch git in the person's copy (review-project, if it switches branch, restores as always); the validated URL as one argv element; nothing without a press.

### Comments on their line (mr-line-comments, 10 nov 2026)

**In:** publishing inline on GitHub and GitLab, the general fallback, the note, the old head.
**Out:** commenting by hand on the diff; applicable suggestions («suggestion»); multiline threads; editing what was published.
**Never scoped out:** it is published once (M27); the text goes as is, with no HTML; the token never leaves main.

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

**In:** `src/main/forge/mrs.ts`, `src/renderer/mr/MrScreen.tsx`. **Out:** threads, scores, lenses and line comments (they only take the new sentence).

### QA on the MR (qa-to-mr, 11 nov 2026)

**In:** `src/main/forge/threads.ts` (`reply`), `src/main/forge/openmr.ts` (`remoteNaming` exported). **Out:** the rest of the MR screen.

### MR page (mr-page, 19 nov 2026)

**In:** `src/renderer/mr/**` (the page, the inbox as a column, the «Revisar ▾» menu, the cards, the «Fusionar» confirmation, the conflict tag; `MrView.tsx` stops being a modal and so does `ScoreView.tsx`); `src/main/forge/mrs.ts` (merge state, conflict and target branch on the row); `src/main/forge/threads.ts` (the side of each thread); `src/main/forge/lenses.ts` (the request before the diff); new `src/main/forge/page.ts` (diff into files and lines, reviewers, contract) and `src/main/forge/merge.ts` (merging); the IPC wiring in `src/main/index.ts` and `src/preload/{api,index}.ts` (with `NetFix` gaining `'forge'` and its button in `src/renderer/components/Problem.tsx`); the texts of the tutorial's `mr` and `mr-tools` steps (`src/renderer/tour/Tour.tsx`); `src/preload/i18n-es.ts`; the styles with tokens; `bocetos/novedades.html` and `bocetos/fase1-nucleo.html`.

**Out (named):**
- The inbox's E2 sections and the main action on each row: they need reviewers and approvals per MR that the listing does not bring.
- The «by eye» risk and the free signals on the row (`bocetos/mr-mejoras.html` §1), and the level recommendation that comes from it.
- The «Contra su spec» table criterion by criterion: it needs the repo at the MR's head.
- Reasons with `archivo:línea` and a fixed scale in the score (§3): it changes M11's schema.
- «Score the N to review» (§5).
- The Commits tab, «Aprobar» and «Devolver con comentarios».
- «Resolve the conflict with Claude» (finding 44) and opening a job on an existing branch from «Nuevo trabajo» (56).
- Commenting by hand on a new line of the diff (still out since add-mr-threads), resolving threads, editing drafts.
- Making the review aware of the other jobs in parallel (rest of finding 70).
- Merging from Me toca revisar or Sigo; choosing a merge method; deleting the branch when merging from Atril.
- The «L · D2 · R1» legend on the row (finding 21).

**Never scoped out:** nothing calls Claude without a press (Puntuar, Comentar and A fondo run only when chosen); nothing is published or merged without the person's press, and each press acts once; main only reads, publishes or merges MRs of its latest listing (M17, M22, W52); the text from the forge, from Claude and from the description is shown as text, never as markup; tokens do not leave main and requests do not follow redirects; the whole page, the menu and the confirmation work with the keyboard; every failure follows the errors rule (`Problem`).

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

**In:** `src/renderer/mr/MrScreen.tsx`; `src/renderer/mr/mrs.test.ts`.

**Out:** the connected lists, a forge that fails (M6's Problems), the opened MR page.

### Lens drafts on Libretto's scale (lens-classification, 21 dic 2026) (lens-classification, 21 dic 2026)

In: the schema and instruction in `src/main/forge/lenses.ts`, its stored drafts, `MrDraft` in `src/preload/api.ts`, the tag in `src/renderer/mr/LensDrafts.tsx`, the snapshot sample in `src/main/index.ts`.

Out: scores (M11), the lens names, anything Libretto's own `/libretto-review` writes, accepting a `nit · rare · self-heals` draft (Atril's Descartar already covers it).

### The MR's conversation (mr-talk, 26 dic 2026)

In: description, all the threads in one list, their format, people told apart, «Sin resolver» filter, resolve and reopen, the AI's proposal, handing a thread to the agent, a new comment, quoting, the «Para fusionar» card. Out, for the next landings: events between comments, commits, checks, reactions, comments on a new line, suggested changes, order by criticality, branches, making an MR, pictures of people, editing or deleting a comment.

### The MR manager (mr-manager, 26 dic 2026)

In: groups, order, criticality in words and colour, threads waiting per MR of yours, the filter, scoring the rest at once, the page's header saying the criticality and why. Out: automatic scoring, approving, branches, creating an MR, filters by project or author, changing how the score is made.

### Comments on lines (mr-lines, 26 dic 2026)

In: comment and request on lines, the list of files, «Visto», the page's columns in a small window. Out: removed lines, GitLab's and GitHub's own multi-line comments, suggested changes, approving, syncing «Visto» with GitHub, the AI writing the comment.

### Applying a change and approving (mr-apply, 26 dic 2026)

In: showing, applying one change at a time, approving. Out: applying several in one commit, writing suggestions, asking for changes, taking an approval back, changes on the old side, resolving the thread by itself, bringing the commit to the worktree.

### Where each branch stands (mr-branches, 26 dic 2026)

In: works on a branch of their own in the projects open in Atril. Out: branches with no work, deleting or renaming them, pushing, rebasing, stacked branches (their base is main all the same), creating the MR (mr-create).

### A new MR (mr-create, 26 dic 2026)

In: creating one MR against origin's default branch, in the forge of `origin`. Out: other targets, forks, labels, milestones, editing one that exists, videos of proof (libretto-pr does that, and «Preparar la MR con su vídeo» stays where it is).

### Commits and checks (mr-checks, 26 dic 2026)

In: two tabs, read on demand, and the link of each row. Out: a commit's own code, logs, running anything again, GitLab's child pipelines, GitHub's old commit statuses, reactions and events.

### What has happened in an MR (mr-events, 26 dic 2026)

In: reading and showing. Out: reactions; answering a review's words (the box at the end is the way); labels, titles, mentions; merged, closed and reopened; which commits each push had (the Commits tab has them).

### Reactions to an MR's comments (mr-reactions, 26 dic 2026)

In: the comments of threads and the general ones, on GitHub and GitLab. Out: the description's reactions; a reviewer's words that come as an event (M100); searching any emoji; notices.

### Each forge apart, and the one it opens on (forge-tabs, 30 dic 2026)

In: the list of the MR tab of the MR screen. Out: the «Branches» tab, the phone, the MCP tools, the MR page, notices (one that opens an MR opens it whatever is chosen), more than one account per forge.

## Constraints

### MR lists (add-mr-lists, 9 nov 2026)

- REST only, with the stored tokens; no new dependency; 10 s per request; error codes, never
  messages, from network failures (S20).

### MR scores (add-mr-scores, 9 nov 2026)

- The runner gains stdin input; same no-shell rule (W-criteria).
- Diffs come from the forges with the stored tokens, `redirect: 'error'`, 10 s per request.

### MR threads (add-mr-threads, 9 nov 2026)

- REST with the stored tokens; `redirect: 'error'`; 10 s per request; M6's error texts.
- The `mr` capability; the view reuses the modal frame (`useModalKeys`, `dlg edmodal`).

### Libretto lens drafts (add-mr-lens-drafts, 9 nov 2026)

- Reuses scores' diff fetch, cut, queue, runner timeout and failure texts (M11, M14, M16, W53), the
  listed-only rule (M17), the thread posting endpoints (M21) and `replyToAgent` (N3).
- `MrItem` gains `branch?` (GitHub `head.ref` from the detail call, GitLab `source_branch`).

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- No status number nor exception name in the sentence.

### QA on the MR (qa-to-mr, 11 nov 2026)

- The token does not leave main.

### MR page (mr-page, 19 nov 2026)

- **Quota:** no automatic call to Claude. Opening the page asks the forge for the diff, the threads and the reviewers; nothing else.
- **Forge:** REST with the stored tokens, `redirect: 'error'`, 10 s per request (`forgeGet`, `src/main/forge/scores.ts:171`); errors with W150's sentence (`statusText`/`networkText`, M38), never the forge's message nor a number in the sentence. No new dependency.
- **Texts:** Spain Spanish through `t()`/`useT()`, the key is the English text and each has its Spanish entry in `src/preload/i18n-es.ts`; S16/S19 green. The text for Claude (the request header) carries `// i18n-ignore` with its reason (lesson lessons-first).
- **Colours:** only tokens from `:root` and `[data-theme='dark']`; those for added/deleted lines reuse the ones from the Trabajo diff. Before touching a token, `rg "var(--token)"` (lesson grafito-you).
- **Errors:** `Problem` with what happened, what you cannot do, a button that fixes it and the folded detail.
- **Untrusted files:** reading a job's `proposal.md` does an `lstat` of each segment (`.agents`, `changes`, the folder, the file) and does not follow links (lessons qa-screen and qa-targets).
- **Governs:** `mr` gains `src/main/forge/page.ts` and `src/main/forge/merge.ts`; `workspaces` excludes them. That delta goes in this change's `spec-workspaces.md`, as do the tutorial step texts (W23). The session writes `spec-workspaces.md` (assumed): it only moves the boundary; the tutorial texts are rewritten in `Tour.tsx` without touching W23. `scripts/land.py` does not touch the `Governs:` lines: the landing commit edits them by hand in `.agents/specs/mr/spec.md` and `.agents/specs/workspaces/spec.md`.
- **Tests:** the window with a simulated `window.atril`: every new call (`mr.page`, `mr.merge`) is added to the hand-made mocks (`rg "window.atril = "`, lesson add-doctor-install-terminal). Main with a fake `fetch`; never a real forge, and even less merging.
- **Test in the real app** with Playwright before landing (lesson panel-c): the page at ~900 px wide (lesson fit-flow-panel), with fake listings and forge (`fakenet.mjs`, `ATRIL_SNAPSHOT_VIEW`).

### MR across the width (mr-page-wide, 20 nov 2026)

- M43 stands: Escape closes only the top layer; leaving with an unsent reply asks first.
- Texts through `t()` with an English entry; colours through tokens.

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- Same `.empty` block and `btn p` as Tareas' unconnected state (`Inbox.tsx`, I26); texts through `t()`.

### Lens drafts on Libretto's scale (lens-classification, 21 dic 2026) (lens-classification, 21 dic 2026)

- `--json-schema` keeps `additionalProperties: false`; main validates the answer again (M25).
- Texts through `t()` with their Spanish in `src/preload/i18n-es.ts`.
- No real Claude call: tests use the fake runner.

### The MR's conversation (mr-talk, 26 dic 2026)

- Nothing reaches the forge or the agent without its own press.
- A comment is text from anybody: to Claude it is data, and Claude runs with no tools.
- `src/main/index.ts` is at its limit of lines: the wiring goes in its own file.
- The token never leaves main; no redirect is followed.

### The MR manager (mr-manager, 26 dic 2026)

- No Claude call without a press.
- Reading threads costs forge requests: only for the person's own MRs that have comments, at most 20, and only again when the MR changed.
- `src/main/index.ts` is at its limit of lines.
- Colour is never the only sign: the word is always there.

### Comments on lines (mr-lines, 26 dic 2026)

- Nothing reaches the forge or the agent without its own press.
- What people and files say goes to the agent as data, between quotes, its own quote marks out (as M61).
- `src/main/index.ts` and the count of `{ error: string }` in `api.ts` are at their limits: the wiring goes in `talk.ts`.

### Applying a change and approving (mr-apply, 26 dic 2026)

- Nothing reaches the forge without a press and a yes; main checks both again.
- `src/main/index.ts` is at its limit of lines: the wiring goes in `talk.ts`.

### Where each branch stands (mr-branches, 26 dic 2026)

- Nothing is pushed. No Claude is asked by itself.
- Every git here runs with `gitEnv()` (no password asked, ssh in batch mode) and a limit: 15 s to fetch, 10 s to read, 60 s to merge, 10 s to abort.
- `src/main/index.ts` is at its limit of lines.

### A new MR (mr-create, 26 dic 2026)

- Nothing goes to the forge's repository before «Crear MR». Two things leave the Mac earlier, each by a press or by typing: the changes to Claude with «Escribir con IA», and the letters of a name to the forge while looking for who reviews.
- What Claude reads is cut and travels by stdin; it has no tools.
- The token stays in main.

### Commits and checks (mr-checks, 26 dic 2026)

- The CI state of the row and of the side card stay M4's; these tabs do not recompute it.
- Texts of the forge are data: shown as text, never as markup.

### What has happened in an MR (mr-events, 26 dic 2026)

- On GitHub one to three requests more when an MR is opened, none in the list; none on GitLab. If they fail, the conversation shows as today.
- What the forge brings is text: never HTML, never a picture loaded (M63).

### Reactions to an MR's comments (mr-reactions, 26 dic 2026)

- One GraphQL request more on GitHub and one on GitLab when the MR opens, none in the list. If it fails, the comments show as today, with no reactions and no way to add one.
- A press is a write in the person's name: only from their press, once each.

### Each forge apart, and the one it opens on (forge-tabs, 30 dic 2026)

- No reading more: the lists already come with the forge of each MR.
- Colours only as tokens; 44 px is not asked on the Mac; no sideways scroll at 640 px of window.

## Prior decisions

### MR lists (add-mr-lists, 9 nov 2026)

- **Three lists** and **own screen** — Pau, 9 nov (decision log).
- **«Sigo» = Watch / star** (assumed): what the forges already record.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `gh` / `glab` CLIs | Pau chose tokens (add-create-repo) |
| GraphQL | a second API shape for GitHub only; REST serves both |
| Polling only while the screen is open | the rail counter would be wrong until the first visit |
| Combined commit status on GitHub | misses Actions, which report as check runs |

#### Decision log, answers as given (2026-11-09)
- Q: «tu desarrollo todo sin parar … te dejo solo» stands → decisions taken with the recommended option, marked (assumed).
- Q: Which three lists? → A: yours, the ones you are asked to review, and other people's in projects you follow — Pau, 9 nov: «tus MRs y MRs donde estés tú como suscrito en el proyecto … O que te hayan puesto como reviewer».
- Q: What does «following» a project mean? → A: what each forge already records: on GitHub the repos you watch («Watch»), on GitLab the starred projects; so there is nothing to configure (assumed).
- Q: Where do they live? → A: on their own «MR» screen in the rail, not in the sidebar — Pau, 9 nov: «debería haber como una sub pantalla … porque si no, toda la barra lateral se llena».
- Q: What does each row show? → A: title, project, author, CI (passes, fails, running, no CI), size (+/− and files) and age; pressing it opens the MR in the browser (assumed).
- Q: Limits? → A: the 10 followed projects with the most recent activity per forge; each list cut at 50 with «Hay más: ábrelas en {forja}»; at most 60 details per forge and refresh (assumed).
- Q: (spec-reviewer) Size on GitLab? → A: its API gives no lines per MR: GitLab shows files; GitHub, +/− and files (assumed).
- Q: (spec-reviewer) When is it loaded for the rail counter? → A: when Atril starts, every 5 minutes, when the screen opens and on «Actualizar» (assumed).
- Q: (spec-reviewer) Does W52 only allow opening links of created repos? → A: it widens to «created or from the latest list»; the list is replaced on every load (assumed).
- Q: (spec-reviewer) The reviewer on GitLab? → A: `reviewer_username` with the stored account; nothing changes in the store (assumed).

### MR scores (add-mr-scores, 9 nov 2026)

- **Sonnet, through Claude Code** — Pau, 9 nov.
- **Only mine and to review** — Pau, 9 nov.
- **On demand, cached by commit** (assumed): every score costs quota.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Score every listed MR automatically | spends quota on MRs nobody opens |
| The Anthropic API with a key | Pau uses the subscription; `claude -p` needs no key |
| Diff in the prompt argument | argv has a size limit and shows in process lists |
| Per-language complexity tools now | needs a checkout and toolchains per repo; out until a checkout exists |

#### Decision log, answers as given (2026-11-09)
- Q: «tu desarrollo todo sin parar … te dejo solo» stands → decisions taken with the recommended option, marked (assumed).
- Q: Which engine? → A: «sonnet» — Pau, 9 nov; through `claude -p` with the subscription, no API key.
- Q: What gets scored? → A: only Mías and Me toca revisar — Pau, 9 nov: «solo debería revisar como mucho las que son reviewer o las mías».
- Q: When? → A: on demand, with «Puntuar»; never on its own, because it spends Claude quota — Pau watches consumption (assumed).
- Q: Is it repeated? → A: not while the MR does not change: cache per MR and commit; a new commit marks the score as earlier and offers «Puntuar de nuevo» (assumed).
- Q: What decides and what explains? → A: the deterministic part (size, files, tests) is computed without AI and goes first; Sonnet gives difficulty and risk from 1 to 5, what it does, why and where to look (assumed).
- Q: How is Claude called? → A: verified 9 nov with Claude Code 2.1.319: `claude -p --model sonnet --output-format json --tools "" --no-session-persistence --json-schema <schema> "<instruction>"`, the diff on stdin; the answer carries `structured_output` (assumed for the remaining flags).

- Q: (spec-reviewer) Owner of `scores.ts` and the runner? → A: `mr` governs `src/main/forge/scores.ts`; the runner with stdin and a time limit belongs to workspaces (W53) (assumed).
- Q: (spec-reviewer) What is a test file? → A: a `test`, `tests`, `spec`, `specs` or `__tests__` segment, or a name `*.test.*`, `*.spec.*`, `*_test.*` or `*Test.php|java|kt|cs`; case-insensitive (assumed).
- Q: (spec-reviewer) What diff does each forge give? → A: GitHub the text of `pulls/{n}` with `Accept: application/vnd.github.diff` (a 406 is «too large»); GitLab `/diffs?per_page=100` up to 10 pages, assembled into a unified diff with `diff --git`/`---`/`+++` headers; the files GitLab trims count with a note (assumed).
- Q: (spec-reviewer) What if the diff does not arrive, or Claude hangs? → A: M6's texts, nothing stored; Claude has 180 s and is killed; `{detail}` is a code, never stderr (assumed).
- Q: (spec-reviewer) Which commit is stored? → A: that of the scored diff (GitHub reads it from `pulls/{n}` when scoring; GitLab gets it from the list); a row with no known commit shows no «earlier» (assumed).
- Q: (spec-reviewer) Double click? → A: the same score in progress, with no other call (assumed).
- Q: (spec-reviewer) Stored score after changing language? → A: it is shown in the language it was made in (assumed).

### MR threads (add-mr-threads, 9 nov 2026)

- **See the forge's comments in Atril** — Pau, 9 nov: «como se ven los comentrios de gitbuh gitlab».
- **Posting needs a click** (assumed): a reply is public and outward-facing.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| GitHub GraphQL review threads (gives resolved) | a second API for GitHub only; resolved status is the one gap |
| Rendering comments as markdown | a sanitiser or a library for little gain; plain text is safe |
| Replying from the browser only | Pau asked to see and answer them in Atril |

#### Decision log, answers as given (2026-11-09)
- Q: «sigue con todo haz mejoras, nuevas features» — Pau, 9 nov, evening → decisions taken with the recommended option, marked (assumed).
- Q: Where are the threads seen? → A: pressing an MR row opens the MR view (large modal, like the documents); «Abrir en {forge}» is still there (assumed).
- Q: Which threads? → A: GitHub: review comments on lines and general comments; GitLab: discussions. Grouped by file and line, the general ones apart (assumed).
- Q: Resolved? → A: only GitLab gives it over REST (`resolved`); on GitHub no resolved status is shown (assumed).
- Q: «Te toca responder»? → A: a thread where you have written, or on an MR of yours, whose last comment is from someone else (assumed).
- Q: Does replying publish? → A: yes, on the forge, and only with your click on «Enviar»; never on its own (assumed).
- Q: Limits? → A: at most 300 comments per MR (3 pages of 100); more, with the note «Hay más en {forja}» (assumed).
- Q: (spec-reviewer) And M5, which opens the browser? → A: pressing a row opens the MR view; the browser stays on «Abrir en {forja}» (M5 reworded) (assumed).
- Q: (spec-reviewer) The limit and «te toca responder»? → A: 3 pages of 100 items per endpoint; if reached, the header says the count may be incomplete (assumed).
- Q: (spec-reviewer) GitLab: system notes and loose comments? → A: system ones out; the loose comments (`individual_note`) form a «General» thread, like GitHub's general ones; replying there creates a new general comment (assumed).
- Q: (spec-reviewer) What if the MR is no longer in the list? → A: «Esta MR ya no está en la lista: actualiza», with no request, with your text intact (assumed).

### Libretto lens drafts (add-mr-lens-drafts, 9 nov 2026)

- **Lens findings as drafts** — Pau, 9 nov (phase-2 ask): the MR view's comments with Libretto's
  findings as drafts to publish, send to the agent, or discard.
- **One call, not five agents** (assumed): quota.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `/libretto-review` with five lens agents in a worktree | five agents per MR; quota |
| Inline comments on the exact line | GitHub needs commit_id/side, GitLab a full position with three shas; later |
| Auto-review on every new commit | quota |

#### Decision log, answers as given (2026-11-09)
- Q: «sigue con todo haz mejoras, nuevas features» — Pau → decisions taken with the recommended option, marked (assumed).
- Q: The five lenses of `/libretto-review` in a worktree? → A: no: a single Sonnet call with no tools, with the diff and the five lenses (intent, security, design, reliability, tests) in the instruction; five agents per MR would spend too much quota — Pau watches consumption (assumed).
- Q: When? → A: on demand, with «Revisar con Libretto», only in Mías and Me toca revisar; stored per commit like the scores (assumed).
- Q: Publish where? → A: as a general comment on the MR that quotes file and line; the comment on the exact line is left for later (assumed).
- Q: Send to which agent? → A: the only live job on the MR's branch and in a repo whose `origin` is the MR's project; if there are zero or several, it is not offered (assumed).
- Q: (reviewer) More than 12 findings, long text, file/line absent, zero findings? → A: outside the schema = failure; without a location it is omitted; zero is a valid answer (assumed).
- Q: (work reviewer) Drafts of an MR with no known commit? → A: the review is rejected before spending quota; same project on another forge? → A: the origin must also name the host (assumed).
- Q: (reviewer) Queue shared with the scores? → A: a single runner, keys by kind and URL (assumed).

### Fix CI with Claude (fix-ci-with-claude, 10 nov 2026)

- Same agent as M28 (assumed, 10 nov).
- Only on demand: CLAUDE.md, «Nada de llamadas automáticas a Claude».

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Open a new job to fix the CI | It is another improvement on the list; here only with an agent already open. |
| Read the CI log and pass it to Claude | More permissions and text; the agent already knows how to use gh/glab. |

#### Decision log, answers as given (2026-11-10)
- Q: Where does the button go? → A: in the MR view, next to its CI state, and only with CI «Falla» (assumed).
- Q: To which agent? → A: the same one M28 picks for «Mandar al agente»: the only live job on the MR's branch
  with `origin` in its project; if there are zero or several, the button does not show (assumed).
- Q: What does it tell it? → A: one line typed into its terminal, like replying: «La CI de {url} falla. Mira qué
  ha fallado con {gh pr checks|glab ci view}, arréglalo y avísame antes de subir nada.» (assumed).
- Q: Quota? → A: it does not call Claude on its own: it types into an agent that is already open, only on press (assumed).
- Q: (phase 5) How? → A: reuse `agentFor` from lenses and the `send` that already types into the panel (assumed).
  Lost: opening a new job from the MR (it is the improvement «Open a job from an MR», separate).

- Q: (spec reviewer) Gaps → A, all (assumed):
  - **Where the CI comes from.** Main reads it from the latest MR list, like M27; it does not trust the window.
  - **The errors, one per case:**
    - «La CI de esta MR ya no falla.»
    - «No hay un único trabajo de esta MR abierto en Atril.»
    - «No se pudo enviar: ese trabajo ya no está.» (N3's text)
  - **`ciAgent`** has its own criterion, M32. The view asks it when the MR opens.
  - **Double click.** A second click while the first is still in progress is rejected, like in M27.
  - **Where the code lives.** In `lenses.ts`, which is already in mr's `Governs:`, next to `agentFor`.
  - **Texts.** All through `t()`.

### Open an MR in Atril (open-work-from-mr, 10 nov 2026)

- Review with review-project in its own worktree; continue with libretto-flow with no argument (assumed, 10 nov).
- Repo by any remote, like review-project (assumed, 10 nov).
- In place, review only (assumed, 10 nov).
- List and branch of the MR from main's latest list (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: What does it do? → A: from an MR's view, open it in Atril by the Libretto path that fits it (assumed).
- Q: (spec reviewer) `/libretto-review` prepares its own worktree and `/libretto-flow` does not accept an MR URL →
  A: redesigned so as not to leave Libretto (assumed):
  - **Review** (Me toca revisar, Sigo): «Revisar en Atril» opens a *review session*: a tmux session in
    the registered repo's folder, with Atril not touching git, with `/libretto:libretto-review <url>`; the
    review-project skill makes its isolated worktree and removes it when done, as when you launch it by hand.
  - **Continue what is yours** (Mías): «Seguir en Atril» creates a job on the MR's branch fetched from `origin` and launches
    `/libretto:libretto-flow` with no argument: find-work resumes the change in progress on that branch.
- Q: Which repo? → A: the registered one with some remote that names the project (review-project's rule, which looks at
  all remotes); several → it says so and opens nothing; none → «Añade el repo de {proyecto} en Ajustes»
  (assumed).
- Q: Is there already a job? → A: any record (live or not) on that branch of the repo → «Ir al trabajo» (assumed).
- Q: Repo in in-place mode? → A: «Seguir en Atril» is rejected with «Este repo trabaja en tu copia: cambia de rama
  a mano» (the person's copy is not touched); reviewing is fine, because it does not touch git (assumed).
- Q: Which list does the MR come from? → A: from main's latest list (like M27), never from the window (assumed).
- Q: The URL? → A: it is validated (https, no NUL, not starting with «-») and goes as one argv element (assumed).
- Q: (phase 5) Where? → A: `src/main/forge/openmr.ts` (mr's `Governs:` adds it); `openWorktree` gains the
  existing-branch mode and the review session (workspaces delta) (assumed).

- Q: (second spec reviewer) Gaps → A, all (assumed):
  - **Continue what is yours.** `libretto-flow` with no argument runs find-work. If there is more than one change in progress or
    none, it asks you which to follow: it is its own stop, and you answer it with the quick replies
    (W76).
  - **Reviewing in the person's copy.** Atril does not touch git. If review-project decides to switch branch,
    it does so with its guaranteed restore, as when you launch it by hand.
  - **Forks.** The branch is fetched from the remote that matches the project, not always from `origin`.
  - **What a review session stores.** The record carries `mode: 'review'` and `branch` equal to the MR's
    branch.
    - Reviewing and continuing do not get mixed up: «existing» only counts records of the same kind as the button.
    - A review session does not count for W7.
  - **An MR in two lists.** If it is in Mías, it is continued. If not, it is reviewed.
  - **«Ir al trabajo» with a dead job.** It picks it and Trabajo shows it «parado», as today.
  - **«Revisar con Libretto» (M25).** It stays: it leaves drafts with no tools. «Revisar en Atril» is
    the full review in a session; both stay.
  - **If the fetch fails:** «No se pudo traer la rama: {detalle}».
  - **Removing a review session** deletes its record and closes its tmux session.
  - **The prompt.** It goes as a single element: «/libretto:libretto-review <url>» or «/libretto:libretto-flow»
    with nothing else.
  - **`Governs:`.** Workspaces' excludes `openmr.ts`.

### Comments on their line (mr-line-comments, 10 nov 2026)

- Inline only with the current head (assumed, 10 nov).
- Fallback to M27's general comment (assumed, 10 nov).

#### Decision log, answers as given (2026-11-10)
- Q: What changes? → A: «Publicar» on a draft with `file` and `line` (M27) publishes it on that line of the diff: on
  GitHub as a review comment (`POST /repos/{o}/{r}/pulls/{n}/comments` with `commit_id` = the drafts' head,
  `path`, `line`, `side: "RIGHT"`); on GitLab as a discussion with a position (`position_type: "text"`,
  `base_sha`, `start_sha`, `head_sha` of the MR, `new_path`, `new_line`) (assumed).
- Q: What if the line is not in the diff or the forge rejects it (422/400)? → A: it is published as today, a general comment
  with «`file:line`» (M27), and the draft says «Publicado como comentario general: esa línea no está en el diff»
  (assumed).
- Q: Text? → A: inline, «**{lens} · {severity}**», a blank line and the text are enough; the location is already given by the
  line (assumed).
- Q: Commenting by hand on a line from Atril? → A: out of this change: Atril does not yet show the diff of someone else's MR; here only the
  lens drafts (assumed).
- Q: A different head? → A: if the drafts are from an old head (M28 «stale»), it is published as general, never on
  a line that may have moved (assumed).

- Q: (spec reviewer) Gaps → A, all (assumed):
  - **Before publishing, Atril reads the MR on the forge.** On GitHub, `GET pulls/{n}` (head sha). On GitLab,
    `GET merge_requests/{iid}` (`diff_refs` base/start/head). If its head is not the drafts' head, it is
    published as general. If that read fails, the draft stays open with M6's message.
  - **Renamed files (GitLab).** The position carries the file's `old_path` and `new_path`, as they appear
    in the stored diff.
  - **A context line or one outside the hunks.** Atril does not check it beforehand: the forge decides. A 400 or
    422 from the forge gives the general fallback, with the note «Publicado como comentario general: la forja no
    aceptó esa línea».
  - **Fallback without a note.** Going to general because of an old head or because `file` or `line` is missing is expected and
    carries no note.
  - **Another failure of the inline publish** (network, timeout, 5xx). The draft stays open with M6 and is not
    published as general, to avoid duplicating.
  - **Where the note lives.** On the published draft, in a `note` field. The view shows it next to
    «Publicado» (M29 amended).
  - **The code goes in `lenses.ts`.** It is already in mr's `Governs:`.

### MR page (mr-page, 19 nov 2026)

- **Page, not modal** — Pau, 12 nov (finding 67), the F of `bocetos/mr-pagina.html` chosen on 11 nov (CLAUDE.md). Replaces «the view reuses the modal frame (`useModalKeys`, `dlg edmodal`)» from add-mr-threads and «pressing an MR row opens the MR view (large modal)».
- **A single «Revisar ▾» with Puntuar / Comentar / A fondo** — Pau, 12 nov, ask; sketch `bocetos/fase1-nucleo.html:1752,1847`.
- **The levels reuse M11, M25 and M34** (assumed). «Revisar con Libretto» and «Revisar en Atril» stop being buttons of their own.
- **Puntuar and Comentar only in Mías and Me toca revisar** — Pau, 9 nov (add-mr-scores), no change.
- **«Fusionar» only in Mías, with confirmation, only if the forge says it can; GitHub squash** (assumed).
- **Whatever needs more data than the listing stays out, named** — the session that commissions the change.
- **On demand and stored per commit** (add-mr-scores, add-mr-lens-drafts): no change.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Keep the modal and enlarge it | Pau asked for the sketch's page (finding 67) |
| Paint the diff in the window from the raw text | two readers of the format (main already walks it in `metrics`); the parser in main is tested without a DOM |
| E2 sections now, with reviewers per row | up to 60 more requests per forge on every 5-minute listing |
| Merge with `gh`/`glab` | Pau chose tokens and REST (add-mr-lists) |
| Merge method read from the repo | one more request and a selector; squash is what Pau uses |
| The job's request stored in the record when opening it | changes `WorkspaceRecord` (workspaces) and does not cover jobs already open; `proposal.md` already has it |
| Confirmation only in the window | lesson add-create-repo: main requires `confirmed` |

#### Decision log, answers as given (2026-11-19)
- Q: What are the levels of «Revisar ▾» called? → A: Puntuar / Comentar / A fondo — Pau, 12 nov, in the ask, same as `bocetos/fase1-nucleo.html:1752`. `bocetos/mr-mejoras.html:91` called them Rápida / Con lentes / A fondo; the most recent sketch and the ask win.
- Q: What does each level do? → A: what already exists, with no new engine: Puntuar is M11's score; Comentar, M25's lens review with its drafts; A fondo, M34's review session (`/libretto:libretto-review <url>` in its review-project worktree) (assumed). If wrong: «A fondo» with its own tests is a new runner and goes in another change; here only M45 changes.
- Q: Where is each level offered? → A: Puntuar and Comentar only in Mías and Me toca revisar (M12, M25 stand); A fondo when M33 answers `review` or a review-session `existing`, that is, Me toca revisar and Sigo; in Mías «Seguir en Atril» / «Ir al trabajo» stays as a button of its own (assumed). If wrong: A fondo in Mías would open a review session of your own MR and M33 would have to tell the two kinds apart on the same MR.
- Q: Does «Revisar ▾» recommend a level, like the sketch («recomendada · riesgo alto»)? → A: no: the recommendation comes from the «by eye» risk of `bocetos/mr-mejoras.html` §1, which the listing does not compute yet (assumed). If wrong: recommend by the risk of the stored score when there is one; M45 changes.
- Q: What is the inbox on the left? → A: today's three lists (Mías, Me toca revisar, Sigo) in a narrow column, with the open row marked; the E2 sections («Necesita tu revisión», «Te la han devuelto», «Lista para fusionar», «Esperando revisión», «Borradores») stay out: «Te la han devuelto» and «Lista para fusionar» need each reviewer's state and each MR's approvals, which the listing does not request (assumed). If wrong: the listing gains one or two requests per MR (up to 60 per forge) and M8 changes.
- Q: «Fusionar» on which MRs? → A: only in Mías, like «Lista para fusionar: Tuyas» in the sketch (`bocetos/fase1-nucleo.html:1786`), and only when the forge says it can (assumed). If wrong: also in Me toca revisar; M41 and M42 widen the list.
- Q: With which method does it merge? → A: GitHub with `merge_method: "squash"` (Pau merged #1 and #2 with `gh pr merge --squash`, finding 41); GitLab with no method parameters: the project's and the MR's configuration decide (squash, delete the branch) (assumed). If the GitHub repo does not allow squash, the forge answers 405 and Atril says «GitHub no ha dejado fusionar esta MR» with «Abrir en GitHub». If wrong: read `allow_squash_merge`/`allow_merge_commit`/`allow_rebase_merge` from the repo and choose; one more request.
- Q: When can it be merged and when is there a conflict? → A: GitHub, from the `pulls/{n}` detail that the listing already requests: it can with `mergeable: true` and `mergeable_state` `clean`, `unstable` or `has_hooks`; conflict with `mergeable: false`. GitLab, from the MR: it can with `detailed_merge_status: "mergeable"`; conflict with `has_conflicts: true`. Any other value (GitHub `null` while computing, `blocked`, `behind`, `draft`, a GitLab without `detailed_merge_status`) gives neither a button nor a signal (assumed; the field names are those of each forge's REST documentation and are checked against a real MR in the QA round; GitHub already checked on 2026-11-14 against PR #14 of a test repo: `mergeable: true`, `mergeable_state: "clean"`, `base.ref` present; GitLab still unchecked). If wrong: M39 changes.
- Q: Who confirms? → A: the window asks «¿Fusionar «{título}» en {destino}?» with «Fusionar» and «Cancelar» (focus on «Cancelar»); main refuses without `confirmed: true`, like create-repo's `confirmPublic` (`src/main/forge/create.ts:45`) (assumed).
- Q: What if the MR changed between opening it and merging? → A: the known head (`sha`) is sent and the forge rejects with 409 if it moved: «La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.» (assumed).
- Q: What happens after merging? → A: main lists again; the page goes back to the inbox with «Fusionada: {título}» and the MR leaves Mías (notify-core's «MR fusionada» notice follows its own path) (assumed).
- Q: The conflict signal? → A: the tag «En conflicto» on the row and «En conflicto con {destino}» in the page's line, with no «Fusionar». «Resolve the conflict with Claude» (finding 44) stays out: it is another action, like «Arreglar CI con Claude» (assumed).
- Q: Reviewers with what data? → A: when the page opens, one or two requests per MR, with no Claude: GitHub `requested_reviewers` from the detail (pending) and `pulls/{n}/reviews` (each person's latest: approved, requested changes, commented); GitLab `reviewers` of the MR (pending) and `merge_requests/{iid}/approvals` (approved). GitLab does not say «requested changes» here (assumed). If wrong: GitLab needs `/reviewers` with state (newer versions) and M46 gains that case.
- Q: What does «Contra su spec» show? → A: if the diff adds or changes a `.agents/changes/<cambio>/proposal.md`, «Contrato de Libretto: {cambio}» and «Sus criterios se comprueban con «A fondo».»; if not, «Sin contrato de Libretto en esta MR.». The sketch's criterion-by-criterion table (its proof exists, it is touched in the diff) stays out: knowing whether a test exists needs the repo at the MR's head, not just the diff (assumed). If wrong: the table goes in a change of its own that reads the repo (or in A fondo).
- Q: How much code is shown? → A: the whole diff up to 1 MB (the same cap as F23 for local diffs); past the cap, the files that do not fit show only their name and «Demasiado grande para enseñarlo aquí: ábrela en {forja}». The files GitLab does not send say «GitLab no manda este archivo: es demasiado grande» (assumed).
- Q: A thread on a deleted line? → A: each thread knows its side: GitHub `side: "LEFT"` or GitLab with `old_line` and no `new_line` is the old side and is anchored by old number; otherwise, by new number; if that line is not in the diff, it shows under its file's header with «Esa línea ya no está en el diff» (assumed).
- Q: What is «the request» the review must read (finding 70)? → A: the MR's title and description on the forge and, if M28 finds the only job on that branch in Atril, the «## The ask, verbatim» section of its newest change in `.agents/changes/`; each cut at 2000 characters, before the diff on stdin and presented to Claude as context, not as orders (assumed). If wrong: only the MR description; M49 loses the second source. Making the review aware of the *other* jobs in parallel (the rest of finding 70) stays out.
- Q: The score card? → A: what `ScoreView` shows today (measures first, then difficulty and risk «n de 5», what it does, why, where to look), in the right column instead of in a modal. The reasons with `archivo:línea` and the fixed scale of `bocetos/mr-mejoras.html` §3 change the score's schema: out (assumed).
- Q: Tabs? → A: Código and Conversación. The sketch's Commits, «Aprobar» and «Devolver con comentarios» stay out: they need another request and writing reviews on the forge (assumed).
- Q: The wide buttons? → A: the page header carries only short texts: «Seguir en Atril» or «Ir al trabajo», «Revisar ▾», «Fusionar» and «Abrir en {forja} ↗». The long text of each level goes inside the menu, as a subtitle; «Arreglar CI con Claude» moves down to the CI card (assumed).
- Q: How is the page left? → A: «‹ Tus MR» or Escape go back to the inbox; with an unsent reply it asks first, also when moving to another MR with J/K (mr-page-wide, 20 nov) (M23 stands in spirit) (assumed).

- Q: How do the criteria and the `Governs:` land? → A: a single flat list under «Verification criteria», with no `### New` / `### Amended` (land.py cuts each criterion up to the next `- **`); amended ones carry `(amended)`. `land.py` does not move `Governs:`: `mr` gains `src/main/forge/page.ts` and `merge.ts` and `workspaces` excludes them by hand in the landing commit (assumed).
- Q: What changes in M13? → A: only its second Proof, which moves to the renamed test that M15 cites («the score card puts the measures first»); M13's promise does not change (assumed).
- Q: And if part of the page fails? → A: partial failure: the diff shows if it arrived; each card (Reviewers, CI…) shows its own W150 sentence when its request fails; only a failed diff makes the centre fail. GitHub's 406 «diff too large» follows M16's cut path, not W150 (M46, M48) (assumed).
- Q: What does the page show if `mr.page` fails or the IPC rejects? → A: a `Problem` with its sentence and «Volver a comprobar»; if the MR is no longer in the latest listing, «Esta MR ya no está en la lista» with «Volver a comprobar», which lists again: W52 does not allow opening a link that is no longer in the listing (M51 new) (assumed).
- Q: Where does an outdated thread (with no current `line`) go? → A: it counts as outside the diff: to Conversación with «Esa línea ya no está en el diff» (M18 and M47 amended) (assumed).
- Q: Where do drafts already published or sent go? → A: all of them (open, «Publicado», «Enviado al agente») after their line; one with a file or line outside the diff, or with its file `cut`/`tooLarge`, goes to Conversación (M47) (assumed).
- Q: What do the tabs count? → A: each tab counts the threads it shows; «· te toca {n}» shows on each with its own n, only when n > 0 (M47, M24) (assumed).
- Q: And if GitLab's description fails or `proposal.md` cannot be read? → A: that part is dropped and the review goes on (M49) (assumed).
- Q: What state does «Revisar ▾» show with a score and a review both pending, and does a disabled item count? → A: the review's; a disabled item counts as available: the button shows and the item shows disabled with its reason (M45) (assumed).
- Q: What does Escape close? → A: only the top layer: the menu, else the confirmation, else the page (M43) (assumed).
- Q: How do M41's refusals reach the window and what happens if it merges but cannot list again? → A: as `{ error }`, which the page shows as a `Problem` with «Volver a comprobar»; if the merge went through and the new listing fails, «Fusionada» and a `Problem` for the list (M41, M42) (assumed).
- Q: Which button carries «{forja} no ha dejado fusionar esta MR»? → A: `NetFix` gains `'forge'`: the button says «Abrir en {forja} ↗» and opens the MR's URL, which is in the latest listing, so W52 holds (M50, Approach) (assumed).
- Q: How does a notice open an MR? → A: V6 (amended) in `spec-avisos.md`: it opens its page if the MR is in the latest listing and, if not, «Esta MR ya no está en la lista»; the rest of V6 the same. The page marks the row `aria-current` only when it is in the listing (M43) (assumed).
- Q: Who says how the page is left? → A: only M43 (Escape, «‹ Tus MR», another row); M23 amended refers to M43 (assumed).
- Q: Where do the tutorial and the dev photos hook in? → A: `data-tour="mr-tools"` goes on «Revisar ▾»; the photo hooks `mr-thread` and `mr-lens` point at the page's Conversación tab and at the drafts in Código (Approach and last box) (assumed).
- Q: How is a criterion with several `shall` and a single Proof tested? → A: each one carries «One test holds every clause, one assertion each.» (or its per-case or per-side variant) (assumed).

- Q: Files outside «In»? → A: `src/renderer/mockApi.ts` (gains `page` and `merge`, as Constraints asks), `src/renderer/notices/notices.test.ts` (V6's test looks for the page, not the modal), `src/main/forge/linecomments.test.ts` (M36 counted every read of the MR on GitLab; with M49 the review reads one more, and the test now counts only the one before publishing), `bocetos/qa-final.html` and `CLAUDE.md` («Sin probar»), because of the last box's brief.
- Q: Does `page.ts` use `forgeGet`? → A: no: `forgeGet` only carries the sentence and M46 asks for sentence, detail and fix per part; `page.ts` has its own GET with `netProblem`, `redirect: 'error'` and 10 s, and reuses `fetchDiff` (assumed).
- Q: How is the jump between two chunks of the diff shown? → A: the lines are only context, added or deleted (M46); the window marks with a dashed rule the line where the numbering jumps (assumed).
- Q: A thread whose file was renamed? → A: it is looked up by the new path and, if not found, by the old one (assumed).
- Q: Where does `data-tour="mr-tools"` go with no page open? → A: on «Revisar ▾» while a page is open; without a page, on the «Puntuar» of the rows, so the tutorial step always has something to point at (W23 does not change) (assumed).
- Q: Which button does a `mr.page` failure with fix `settings` carry? → A: «Abrir Ajustes» and, beside it, «Volver a comprobar» (M51 always asks for it) (assumed).
- Q: Merging with no stored token? → A: M41's general refusal, with no request (assumed).
- Q: And if `relist()` throws after merging? → A: `list` with «No he podido volver a listar tus MR.» and `retry` (assumed).
- Q: Does the window list again after merging? → A: yes, when the answer carries no `list`: main already listed, but the window reads its own list; they are the requests of one more listing (assumed).
- Q: What happens with the «M · D4 · R2» chips on the row? → A: they open that MR's page, with the score in its card; `ScoreView` stops being a modal and is the card's body (assumed).
- Q: What is left of the «Libretto» section? → A: only after a review or a failure: «De un commit anterior», the failure, «Libretto no ha encontrado nada que comentar» and the drafts with no line; Comentar is in «Revisar ▾» (M44, M45) (assumed).
- Q: The review's input with no title, description or request? → A: it still carries Atril's two lines («the author's request…» and «the diff follows») (assumed).
- Boxes 5–9 land in one commit with one gate: box 5 alone (MrView removed) breaks tests that box 7 renames (`openmr.test`) and the palette test that expected the old dialog (now the page region, outside «In»: `src/renderer/palette/palette.test.ts`). Cutting them apart would mean commits that are red in between (assumed).

### MR across the width (mr-page-wide, 20 nov 2026)

- (2026-11-19, mr-page-wide) With an MR open the inbox hides and the page takes the full width; you change MR with J/K; ↑/↓ keep scrolling the code. The variants «narrow inbox with cards on top» and «foldable inbox» lost (sketch `bocetos/mr-anchura.html`).

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| B: narrow inbox and cards in a strip over the code | takes height from the code, which is what is read most |
| C: foldable inbox with ⌘\ | by default it stays narrow; one more setting to remember |

#### Decision log, answers as given (2026-11-20)
- Q: Which of the three in the sketch `bocetos/mr-anchura.html`? → A: A: when an MR opens the inbox hides and the page takes the full width; cards at 300 px (assumed: Pau said «lo miramos luego, sigue»; GitHub and GitLab do this; reading code needs width).
- Q: How do you go from one MR to another without the inbox? → A: J and K, with no modifiers, move to the next or previous in the inbox order (Mías, Me toca revisar, Sigo), with «{i} de {n} · J/K» next to «‹ Tus MR» (assumed).
- Q: (spec-reviewer) And ↑/↓? → A: they stay for scrolling the code, which is what the page is widened for; only J/K change MR (assumed).
- Q: When do J/K not switch? → A: with focus in a text field, with a menu (`role=menu`) or a dialog (`aria-modal`) open, with ⌘/Ctrl/⌥/Shift pressed or with the key held (`repeat`) (assumed).
- Q: (spec-reviewer) An MR in two lists? → A: it counts once, in the first list where it appears; «{n}» is distinct MRs (assumed).
- Q: (spec-reviewer) And if the open MR is no longer in the list? → A: «{i} de {n}» is not shown and J/K do nothing (assumed).
- Q: When going back to the inbox? → A: the row of the MR that was open is marked `aria-current` and gets focus, until another MR is opened; after «Fusionar» likewise if the MR is still in the list (assumed). It is state (`useState`), not a `ref`, because it has to paint.
- Q: The text that overflows («De un commit anterior · Puntuar de nuevo»)? → A: it is the inbox's score cell (`ScoreCell`, `.mr-inbox .mr-score` and `.mr-line`), visible with no MR open; it is fixed in this change by wrapping the line inside its row; checked with the photo (assumed: it is CSS, jsdom does not measure).
- Q: (work-reviewer) M5 and M23 cite the renamed test → A: their `Proof:` lines move to the new name on landing; the summary line and the decision «also when choosing another row» of the live spec are rewritten in the same commit (assumed).
- Q: (spec-reviewer) The `@media (max-width: 1100px)`? → A: it becomes `minmax(0,1fr) 240px` (assumed).

### QA fixes: Libretto and repos (qa-libretto-repos, 16 dic 2026)

- 2026-12-16: unconnected MR mirrors unconnected Tareas (QA pulido 10) (assumed).

### Lens drafts on Libretto's scale (lens-classification, 21 dic 2026) (lens-classification, 21 dic 2026)

- 2026-12-21 · The lens review speaks Libretto's `<severity> · <frequency> · <healing>` in English wherever it writes; the window translates it. (assumed — if wrong: the window's three label maps and the header function)
- 2026-12-21 · Drafts on the old scale are read on the new one (high→blocks, medium→should-fix, low→nit) and never thrown away. (assumed — if wrong: the mapping in `readDrafts`)

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| keep high/medium/low and add frequency and healing | two severity words on one draft, and nothing like Libretto's order |
| drop drafts stored on the old scale | throws away a review the person already paid quota for |
| sort when storing only | old drafts would stay unsorted |

#### Decision log, answers as given (2026-12-21)
- Q: replace high/medium/low, or add the three words beside it? → A: replace: two scales on one draft is the confusion this removes (assumed)
- Q: drafts already stored with high/medium/low? → A: read high as blocks, medium as should-fix, low as nit, with no frequency or healing, and order them with the rest; never «run the review again» (assumed; Pau's «fix, don't sidestep»)
- Q: the words on the forge and to the agent — English or Spanish? → A: Libretto's English words, like the lens names already are; only the window translates them (assumed)
- Q: English labels in the window? → A: Libretto's words as they are, lower case: `blocks`, `should-fix`, `nit`, `always`, `sometimes`, `rare`, `self-heals`, `sticks` — they are also the `t()` keys (assumed, cold review)
- Q: Spanish labels in the window? → A: «bloquea», «debería arreglarse», «menor»; «siempre», «a veces», «rara vez»; «se cura sola», «se queda» (assumed)
- Q: two boxes, main then window? → A: one: the type change breaks the window's tag and the sample, so a main-only box cannot pass `pnpm check` (assumed, cold review)
- Q: the stop before code → A: carried into phase 6 by /libretto-attacca; the fresh reader's findings acted on are listed in the request (assumed)

### The MR's conversation (mr-talk, 26 dic 2026)

- Resolving on GitHub goes through GraphQL (`resolveReviewThread`, `unresolveReviewThread`): REST has no such call. The threads' state comes from the same place; when that request fails the threads still show, without a state and without «Resolver».
- The AI's answer is one run of `claude` with Sonnet, no tools, no session, a schema of one string, in the queue the scores and the lens review share: one at a time.
- An answer of the AI is never sent: `mr.suggest` returns text and `mr.reply` is still the only thing that posts.
- `suggest.ts` and `talk.ts` are the mr capability's: its `Governs:` gains them when this lands.
- A thread shows in the conversation always and in the code when its line is there. One state in the page holds what is typed, by thread.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| GraphQL for all of GitHub's reads | Rewrites M18 and its tests for one field |
| Keeping GraphQL node ids in the window | A forge's inner id would leave main and come back to be trusted |
| Letting the AI post, with an undo | Nobody reads a comment before it is out; a forge mails it at once |
| Threads only in one tab, with a link to the other | He asked to see them «como si estuviera dentro de GitLab» |

#### Decision log, answers as given (2026-12-26)
- Q: is the sketch right? → A: «me gusta el boceto de la mr asi que tira hacia alnte y desarrolla»
- Q: a thread on a line, in the conversation or in the code? → A: in both, as in the sketch; it is one thread, what is typed or sent in one place shows in the other (assumed)
- Q: which tab opens? → A: the conversation (assumed)
- Q: does the AI answer by itself? → A: never: it writes in the box, the person sends (the sketch says so)
- Q: what the person had typed when the AI writes? → A: it is what the AI is told to say, and one press brings it back (assumed)
- Q: «Que lo arregle la IA» with no agent on the branch? → A: it says so and offers «Seguir en Atril» (assumed)
- Q: comments as plain text, as M23 says? → A: with their format, as GitLab shows them, through the chat's own Markdown, that never makes HTML (assumed)

### The MR manager (mr-manager, 26 dic 2026)

- Criticality is the score's risk with a name; there is no second scale and nothing else is stored.
- What waits for the person is worked out in the window from the listing, by one pure function that the list, J/K and the counts share.
- `waiting` of a row is counted by main with the same rule as «Te toca responder» (M20); when it cannot be read the row says nothing about it, never zero.
- `src/main/forge/waiting.ts` is the mr capability's: its `Governs:` gains it when this lands. It is wired from `talk.ts`, that already holds the threads, not from `index.ts`.
- The lists of main (M1, M2) do not change: only how the window groups them.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Score every MR when the lists load | spends the plan unasked |
| A scale of our own from size and files | two scales that contradict each other; a one-line change to the session is critical and small |
| Keep the three lists and only sort them | «mine» mixes what waits for you with what waits for others |
| Main groups | the scores change in the window without a new listing |

#### Decision log, answers as given (2026-12-26)
- Q: is the sketch right? → A: «me gusta el boceto de la mr asi que tira hacia alnte y desarrolla»
- Q: where does the criticality come from? → A: from the risk Claude gives when an MR is scored: 5 critical, 4 high, 3 medium, 1 and 2 low (assumed)
- Q: is every MR scored by itself? → A: no: it spends the person's plan. «Puntuar» on each row, and one button that scores all that lack it, saying how many (assumed)
- Q: where does an MR with no score go? → A: after the high ones and before the medium ones, and «Solo altas y críticas» keeps it: what nobody has looked at is not known to be harmless (assumed)
- Q: a score of an earlier commit? → A: it still orders, marked «De un commit anterior» as today (assumed)
- Q: the MRs of followed projects? → A: their own group, last, folded as the person leaves it, by date (assumed)
- Q: «Aprobar» on the page, as the sketch has? → A: not here: it goes with the code in depth, landing 3 (assumed)

### Comments on lines (mr-lines, 26 dic 2026)

- A comment on a line uses `postLine` (M36). GitLab needs both numbers for a line the change does not touch, so `postLine` takes the old one too.
- The page's answer carries the head, read before the diff (M46): a push in between makes Atril refuse a comment, never misplace it. Without it, commenting is not offered.
- After posting, the page reads the threads again: the forge is the one that says where the comment sits.
- «Visto» is a digest of the file's lines, kept with the window's own state, for the last 200 MRs.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Forges' own multi-line comments | GitLab asks for a hash per end; a quote reads the same in both |
| Main answers the new thread | two shapes per forge to rebuild what one read already gives |
| «Visto» by GitHub's GraphQL | GitLab has nothing alike |

#### Decision log, answers as given (2026-12-26)
- Q: a note on a line, a comment or a request to the AI? → A: «pero la nota que se auna peti a la IA ehh»: in one's own MR the box offers the AI first, then the comment; in another's only the comment, as M61 does with a thread (assumed)
- Q: several lines at once? → A: yes, with ⇧ on the last one; the comment goes on the last and starts with them quoted, the same on both forges (assumed: GitLab's own way needs a hash per line)
- Q: a line the change takes out? → A: not yet: only lines the file still has (assumed)
- Q: «Visto», in the forge or in Atril? → A: in Atril, by file and content: GitLab has no call for it (assumed)

### Applying a change and approving (mr-apply, 26 dic 2026)

- What is applied is worked out in main from the forge's own comment and file, read at that moment; the window sends only which comment, which of its changes and the head on screen.
- An own approval is the last own review that says something of it: a later comment does not hide it, a new request for review does.
- GitLab applies its suggestions itself and checks the lines itself; Atril takes its word on which can be applied and which already were.
- `spec.md` of mr gains `apply.ts`, `approve.ts`, `act.ts` and `src/preload/suggestion.ts` in its `Governs:`.
- A commit made by Atril on GitHub changes one file, has the head on screen as its only parent and moves the branch without force.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Apply it in the person's worktree | the MR may have none, and it would mix with work not committed |
| GitHub's `createCommitOnBranch` | its documentation does not say what happens to an executable file's mode |
| GitHub's contents API | the same doubt, and it does not check the branch's head, only the file's |
| Let the agent apply it | «Que lo arregle la IA» is already there; this is exact and spends no quota |

#### Decision log, answers as given (2026-12-26)
- Q: who applies the change? → A: GitLab has a call for it. GitHub documents none: Atril makes a commit of that one file on the branch, by its git calls, that keep the file's mode and refuse a branch that moved (assumed)
- Q: do applying and approving ask first? → A: yes, as «Fusionar» does: other people see both (assumed)
- Q: applying, in whose MRs? → A: only in Mías: in others' it is their code (assumed)
- Q: and the agent's own copy? → A: it is not touched: the page says the commit is on the forge and has to be brought (assumed)

### Where each branch stands (mr-branches, 26 dic 2026)

- A clash is worked out by git without touching the folder (`merge-tree --write-tree`); the merge itself is only tried when that says there is none.
- Bringing main in needs a clean folder and an agent at rest, by the rule that going back already uses (`atRest(ws, run, true)`: no turn, no subagent, no shell of its own, nothing just typed); it is checked in main, last thing before the merge. What starts in the instant between is not covered: an agent at rest only starts when somebody writes to it.
- One fetch per project each time the tab opens or is refreshed, never on a clock.
- «Ramas» is of the works, not of the forge: it needs `origin` and no token.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| A graph of commits | the line of the sketch and a dozen cards say the same |
| Try the merge and undo it | touches files an editor or an agent may have open |
| Rebase | rewrites what is pushed, and the MR's comments lose their lines |

#### Decision log, answers as given (2026-12-26)
- Q: which branches? → A: those of the works open in Atril, not every branch of every repo (assumed; if wrong, a list of a repo's branches is another change)
- Q: «Poner al día» merges or rebases? → A: merges; it rewrites nothing that is already pushed (assumed)
- Q: may it act while the agent works? → A: no: two hands in one folder (assumed)
- Q: who resolves a clash? → A: the agent of that work, asked in its own chat; Atril never leaves a folder half merged (assumed)
- Q: the graph of the sketch? → A: its line, that leaves origin's default branch at the left and reaches each card with the colour of its state; no graph of commits (assumed)

### A new MR (mr-create, 26 dic 2026)

- The text is the person's once written: the AI's never replaces what they typed without a way back (M64's rule).
- The branch is pushed by git in its folder, to the same name, never with force, and no tag nor submodule with it.
- Creating is done once: before it, main asks the forge whether that branch already has an open one, and answers that one instead.
- Reviewers that the forge refuses do not undo the MR: it says so and gives the MR.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| `gh pr create` and `glab mr create` | two programs to install and sign in; Atril already has the token |
| Let the agent open it (`/libretto-pr`) | stays, for the one with videos; this one is for a small branch, at once and at little cost |
| Refuse with something red | the person may want the MR precisely to show it |

#### Decision log, answers as given (2026-12-26)
- Q: does it push? → A: yes, that branch and nothing else, without force; the button says so (assumed)
- Q: does what is missing in «Antes de crearla» stop it? → A: no, it informs; a clash or uncommitted changes neither (assumed)
- Q: what does the AI read? → A: the commits' messages, the list of files and the diff, cut; and the repo's own template when there is one (assumed)
- Q: may it push while the agent works? → A: yes: it touches no file. What goes up is the commit that the page showed, not whatever the branch holds by then; if the branch moved, it says so and reads it again (assumed)
- Q: and if that branch already has an open one? → A: nothing is sent and it says so, with a way to it (assumed)
- Q: does the text survive leaving the page? → A: only while Atril is open, one draft per work, in the window's memory (assumed)
- Q: who can review? → A: whoever the forge says can, found by name as one types; nobody is asked by default (assumed)

### Commits and checks (mr-checks, 26 dic 2026)

- Logs stay on the forge: large, and with whatever the job printed.
- A row's link goes the way of the links in a comment (M63): a web address or nothing.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Bring them with the page | two or three requests more on every opening, for what is looked at now and then |
| Show the log's last lines | megabytes, and whatever the job printed |

#### Decision log, answers as given (2026-12-26)
- Q: read them when the MR opens, or when the tab does? → A: when the tab does: most visits need neither, and each is one or two more requests (assumed)
- Q: the log inside Atril, or on the forge? → A: on the forge: a log runs to megabytes and holds things nobody chose to show; «Ver registro» opens that check there (assumed)
- Q: follow a running check by itself? → A: only while its tab is on screen and something still runs, every 15 s (assumed)
- Q: run a failed check again from here? → A: not here: it spends the company's minutes; it can come alone later (assumed)
- Q: keep what a tab read? → A: no: it is read each time it is opened, so it is never old and there is nothing to forget (assumed)
- Q: what a commit's row opens? → A: that commit on the forge; its own code inside Atril waits until somebody misses it (assumed)

### What has happened in an MR (mr-events, 26 dic 2026)

- Main turns each forge's log into one shape; the window alone joins the ones that go together.
- GitLab's are read from the notes' English text, which GitLab keeps in English whatever the person's language. A text that is not known is left out, never shown raw.
- The timeline comes oldest first, so what a cut one lacks is the newest: the conversation says so. Reading its last pages instead would leave a hole in the middle.
- A review's words are part of its event and not a comment: they cannot be answered as a thread, and do not count for «Te toca responder».

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| GraphQL `timelineItems` | one query more to keep, and REST brings the same |
| GitHub's `/reviews` alone | brings the words, not the rest |
| Joining in main | main does not know which comments fall between two events |

#### Decision log, answers as given (2026-12-26)
- Q: everything the forge logs? → A: no: who was asked, what was pushed, what was decided, and draft or ready. Labels, titles and mentions are noise in a conversation (assumed)
- Q: merged and closed? → A: no: only open MRs are listed (assumed)
- Q: a review with words? → A: its line and the words under it, as in the forge (assumed)
- Q: reactions here too? → A: apart: they are written as well as read (assumed)

### Reactions to an MR's comments (mr-reactions, 26 dic 2026)

- Reactions are read apart from the threads and joined to each comment by its id: a failure of theirs costs only them.
- A press sends «put» or «take away», never «toggle»: with what the window saw out of date, a toggle does the opposite of what was pressed.
- The forge's own ids stay in main: the window gives the comment's id, and main looks for it among those of that MR before writing.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| REST | GitHub's counts do not say which are yours, and taking one away needs its id; GitLab asks note by note |
| GitLab's `awardEmojiToggle` | does the opposite when the window is out of date |
| An emoji picker | a dependency for what six solve |

#### Decision log, answers as given (2026-12-26)
- Q: which can be added? → A: six, in this order: 👍 🎉 ❤️ 😄 👀 🚀; what others put shows whatever it is (assumed)
- Q: ask before sending one? → A: no: it is one press and another undoes it, as in the forge (assumed)
- Q: does a reaction count as answering? → A: no: «Te toca responder» stays (assumed)

### Each forge apart, and the one it opens on (forge-tabs, 30 dic 2026)

- **The forges are kept apart by a selector, not by sections**, 2026-12-30, chosen by the user from three sketches. Whose turn it is stays the first order inside each.
- **The default is chosen where it is used, and stored with the interface's state** (assumed), 2026-12-30.

#### Alternatives that lost

| Considered | Why it lost |
|---|---|
| Two sections, one under the other | the second forge ends far below a long first one |
| Two columns | long titles are cut |
| The default in Settings | a trip for one press |

#### Decision log, answers as given (2026-12-30)
- Q: one under the other, side by side, or a selector? → A: «La 1»: a selector with all, GitLab and GitHub
- Q: which does it open on? → A: «que pueda elegir yo cual será la de por defecto»
- Q: where is that chosen? → A: beside the selector, «Always open on GitLab», shown only when what is chosen is not the default; not in Settings, which would be a trip for one press (assumed)
- Q: and until somebody chooses? → A: «All», as today (assumed)
- Q: leaving the screen and coming back? → A: it opens on the default again: that is what a default means (assumed)
- Q: pressing the forge that is not connected? → A: Settings, on its row with the form open, as in the empty screen (assumed)
- Q: an MR of the hidden forge opened from a notice? → A: the choice goes to «All» (the cold reader's finding, assumed)
- Q: the order of the buttons? → A: the sketch's: all, GitLab, GitHub

## Task breakdown

## Verification criteria

### MR lists (add-mr-lists, 9 nov 2026)

- **M1** When the lists load, Atril shall put in **Mías** the open MRs you authored, in **Me toca
  revisar** the open MRs where your review is requested, and in **Sigo** other people's open MRs in
  your followed projects.
  Proof: src/main/forge/mrs.test.ts lists mine, to review and followed from both forges
- **M2** An MR that belongs to an earlier list shall not repeat in a later one (order: Mías, Me toca
  revisar, Sigo).
  Proof: src/main/forge/mrs.test.ts an mr shows once
- **M3** Each row shall show the title, the criticality (M70), whose it is — «Tuya» or «{author} te pide revisión», in «Sigo» «De {author}» —, the project and the branch when known, its score cell (M12, M13, M15: «Puntuar», «En cola», «Puntuando…», the chips, «De un commit anterior» or the error), the CI state, «En conflicto» (M40), «{n} sin contestar» (M71), the size — «+added −removed · N archivos» on GitHub, «N archivos» on GitLab — and the age («hace 3 h», «hace 2 d»).
  Proof: src/renderer/mr/mrs.test.ts the mr screen shows the rows of every list
- **M4** The CI state shall be «Falla» for GitHub check-run conclusions failure, timed_out,
  cancelled or action_required and GitLab pipelines failed or canceled; «En curso» for check runs
  queued or in progress and pipelines running, pending, created, preparing, waiting_for_resource or
  scheduled; «Pasa» when every check run concluded success, neutral or skipped and for pipelines
  success, skipped or manual; and «Sin CI» with no check runs or no pipeline.
  Proof: src/main/forge/mrs.test.ts ci states map to four words
- **M5** When the person activates a row, Atril shall open the MR page (M43); the page's «Abrir en {forge} ↗» shall open that MR in the browser. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen
- **M6** If one of a forge's requests fails, then the screen shall keep every MR that forge did return and the other forge's MRs, and show above the sections, per failed forge, its W150 problem with «No puedo enseñarte tus MRs de {forge}.» under it, its button («Volver a comprobar» loads again; «Abrir Ajustes» opens Ajustes) and the detail folded; while any forge failed, an empty section shows no «Nada por aquí.».
  Proof: src/main/forge/mrs.test.ts one forge failing keeps the other
  Proof: src/renderer/mr/mrscreen.test.ts a failed list shows its problem and no empty sections
- **M7** While the lists answered with no forge connected, the screen shall show W1821's block, «Your reviews, without leaving Atril», with two buttons, «Connect GitHub» and «Connect GitLab», each of which opens Settings on that connection with its form open, and an example of three MRs with how critical each is; and its header shall hold no «Refresh»; while the first answer is pending, «Refresh» shows as before. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mrs.test.ts no forge connected points to ajustes
- **M8** Atril shall follow per forge the 10 followed projects with the most recent activity, cut
  each list at 50 rows with «Hay más: ábrelas en {forge}» when more existed, and fetch at most 60 MR
  details per forge and refresh.
  Proof: src/main/forge/mrs.test.ts caps keep a refresh bounded
- **M9** Atril shall load the lists when it starts, every 5 minutes, when the MR screen opens and on
  «Actualizar», and the rail shall show the «MR» entry with the number of MRs in «Me toca revisar»
  from the latest load whenever it is not zero.
  Proof: src/renderer/mr/mrs.test.ts the lists refresh and the rail counts reviews

### MR scores (add-mr-scores, 9 nov 2026)

- **M10** Atril shall measure from the diff alone the added and removed lines (header lines excluded),
  the files, whether a test file changed — a path segment `test`, `tests`, `spec`, `specs` or
  `__tests__`, or a name `*.test.*`, `*.spec.*` or `*_test.*` ignoring case, or `*Test.{php,java,kt,cs}`
  with a capital T, so `latest.ts` and `latest.php` are not one — and a size of S below 100 changed lines, M below 400, L below 1000
  and XL from 1000.
  Proof: src/main/forge/scores.test.ts metrics come from the diff alone
- **M11** When an MR is scored, Atril shall run `claude` with exactly `-p --model sonnet
  --output-format json --tools "" --no-session-persistence --json-schema <schema>` and an instruction
  that names the person's language, send the diff on stdin — cut at 120 KB (UTF-8 bytes) at the last
  file boundary before it, with a line telling Claude it was cut — and take difficulty, risk, what,
  why and where from `structured_output`.
  Proof: src/main/forge/scores.test.ts scoring runs claude with no tools and the diff on stdin
- **M16** If the diff cannot be fetched, then Atril shall show «No se ha podido traer el diff:
  {detail}» with M6's texts as the detail (and «es demasiado grande para {forge}» on GitHub's 406);
  if Claude exits non-zero, runs past 180 s (then it is killed) or answers outside the schema, Atril
  shall show «Claude no ha podido puntuar esta MR ({detail})» with the exit code, «tiempo agotado» or
  «respuesta fuera del esquema» — never its output — and in both cases store nothing.
  Proof: src/main/forge/scores.test.ts failures store nothing and say why
- **M12** Only rows in Mías and Me toca revisar shall offer Puntuar.
  Proof: src/renderer/mr/scores.test.ts only mine and to review can be scored
- **M17** Main shall score only an URL that is in Mías or Me toca revisar of its latest listing, checked
  when asked; anything else shall be refused without fetching or running anything.
  Proof: src/main/forge/scores.test.ts only listed mine and review urls are scored
- **M13** A score shall be stored with the head commit of the diff it scored; asking again for that commit shall not run Claude, and a row whose listed head commit is known and differs shall show the stored score as «De un commit anterior» with Puntuar de nuevo.
  Proof: src/main/forge/scores.test.ts a score is kept per commit
  Proof: src/renderer/mr/scores.test.ts the score card puts the measures first
- **M14** Atril shall run at most one score at a time, the rest in the order asked; asking again for an
  URL already queued or running shall return that same run.
  Proof: src/main/forge/scores.test.ts scores run one at a time
- **M15** The Puntuación card (M48) shall show the measured values first, then Claude's, and when the diff was cut say «Claude vio {seen} de {total} KB»; each inbox row's state shall read «En cola», «Puntuando…», its chips, or an error. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/scores.test.ts the score card puts the measures first
### MR threads (add-mr-threads, 9 nov 2026)

- **M18** When the MR page opens, Atril shall show its threads, comments oldest first: on GitHub, review comments (`GET /repos/{o}/{r}/pulls/{n}/comments`) grouped by their root (`in_reply_to_id`), each carrying `path`, `line` — or, when the root's `line` is null (an outdated comment), `original_line` with `outdated: true` — the last line of `diff_hunk` and `side: 'old'` when the root's `side` is `LEFT`, and the general comments (`GET /repos/{o}/{r}/issues/{n}/comments`) as one «General» thread; on GitLab, discussions (`GET /projects/:id/merge_requests/:iid/discussions`) without system notes, positioned ones carrying `new_path` (else `old_path`) and `new_line` (else `old_line` with `side: 'old'`), the individual notes together as one «General» thread, and a thread resolved when every resolvable note in it is resolved. A thread with a file but no line shall show as a file thread. One test holds a case per clause and forge.
  Proof: src/main/forge/threads.test.ts threads come from both forges
- **M19** Atril shall fetch at most 3 pages of 100 items per endpoint; when more exist it shall say
  «Hay más en {forge}: “Te toca responder” puede estar incompleto».
  Proof: src/main/forge/threads.test.ts threads are capped
- **M20** A thread shall be marked «Te toca responder» when its last comment is not yours and either
  you wrote an earlier comment in it or you authored the MR (the author taken from the listing).
  Proof: src/main/forge/threads.test.ts your turn is the last word of someone else
- **M24** Only the Conversación tab shall carry «· te toca {k}» (M47); no «Te toca responder: {n}» tag shall show in the header.
  Proof: src/renderer/mr/page.test.ts threads and drafts sit on their lines
- **M21** When the person writes a reply and clicks Enviar, Atril shall post it once — GitHub `POST /repos/{o}/{r}/pulls/{n}/comments/{root}/replies` for a review thread and `POST /repos/{o}/{r}/issues/{n}/comments` for «General»; GitLab `POST /projects/:id/merge_requests/:iid/discussions/:id/notes` for a discussion and `POST /projects/:id/merge_requests/:iid/notes` for «General» — then show it in the thread; an empty reply shall not be sent, and a failure shall keep the text in the box with M6's message, answering also W150's `detail` and `fix` when the forge answered.
  Proof: src/main/forge/threads.test.ts a reply is posted once to the right place
  Proof: src/renderer/mr/threads.test.ts a reply is sent with one click and kept on failure
- **M22** If the MR is not in main's latest listing, then reading or posting its threads shall be
  refused without a request, the view saying «Esta MR ya no está en la lista: actualiza» and keeping
  any written text.
  Proof: src/main/forge/threads.test.ts only listed mrs are read or answered
- **M23** The MR page shall show drafts and code as text, and the description and the comments with their format (M63), markup of HTML literally; how the page is left is M43's.
  Proof: src/renderer/mr/talk.test.ts a comment shows its format and never its html
### Libretto lens drafts (add-mr-lens-drafts, 9 nov 2026)

- **M25** When the person chooses Comentar in «Revisar ▾» on an MR in Mías or Me toca revisar, Atril shall run `claude` exactly as M11 (no tools, no session, stdin as M49 with the diff cut at 120 KB) with a schema of at most 12 findings `{ lens: intent|security|design|reliability|tests, severity: blocks|should-fix|nit, frequency: always|sometimes|rare, healing: self-heals|sticks, file?, line?, text ≤ 400 }`; a reply outside the schema, a fetch failure or a timeout shall show «Claude no ha podido revisar esta MR: {detail}» (M16's details) and store nothing; zero findings is an answer and shows «Libretto no ha encontrado nada que comentar». An URL outside those two lists of the latest listing shall be refused without a request (M17's text). Reviews and scores share one runner, one at a time in the order asked, keyed by kind and URL (M14 per kind). One test holds every clause, one assertion each.
  Proof: src/main/forge/lenses.test.ts the lens review runs claude like the score and keeps drafts
- **M26** Drafts shall be stored per MR and head commit (no known head: the review is refused before Claude runs, «No se sabe el último commit de esta MR: actualiza»); while drafts exist for the current head, Comentar shall show disabled with «Ya comentada en este commit»; on a newer head the drafts show «De un commit anterior» and Comentar reads «Comentar de nuevo», whose result replaces every draft. Each Proof's test holds the clauses on its side — main: storage per commit, the refusal and the replacement; window: the disabled item and «Comentar de nuevo» — one assertion each.
  Proof: src/main/forge/lenses.test.ts drafts are kept per commit
  Proof: src/renderer/mr/page.test.ts revisar offers the levels each list allows
- **M27** When the person clicks Publicar on an open draft, Atril shall publish it once — on its line
  as M36 says, or as the MR's general comment (M21) «**{lens} · {class}** — `{file}:{line}`» ({class} as M53) (the location
  part dropped when `file` is absent, `:{line}` when `line` is), a blank line, then the text as written, as
  M37 says — then mark it published. A failure shall keep it open with M6's message. Publishing, sending or
  discarding a draft that is not open, or of an MR outside the latest listing, shall be refused without a
  request.
  Proof: src/main/forge/lenses.test.ts a draft is published once as a general comment
- **M28** Main shall offer Mandar al agente for an MR only when exactly one workspace is alive, on the
  MR's branch, in a repo whose `origin` remote names the MR's host and project; sending shall type, as N3,
  «Revisión de Libretto ({lens}, {class}) en {location}: {text}» ({class} as M53) (location as M27, «la MR» when
  absent), mark the draft sent on `sent`, and on `gone` or `ignored` keep it open with N3's message.
  Proof: src/main/forge/lenses.test.ts a draft goes to the one agent on that branch
- **M29** The page shall show each draft as text where M47 places it, with «Publicar en esta línea» (or «Publicar» when it has no line), «Mandar al agente» (only when main offers it) and «Descartar» while open, and «Publicado» (followed by its note when it has one, M37) or «Enviado al agente» with no actions after; Descartar removes it. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/lenses.test.ts drafts can be published, sent or discarded
### Fix CI with Claude (fix-ci-with-claude, 10 nov 2026)

- **M30** When the window asks `atril:mr:fixCi(url)` for an MR whose CI is «Falla» and M28 finds exactly
  one workspace for it, main shall type into that workspace's pane, as literal text followed by Enter, «La
  CI de {url} falla. Mira qué ha fallado con {gh pr checks|glab ci view}, arréglalo y avísame antes de subir
  nada.» (gh for GitHub, glab for GitLab) and answer `{ sent: branch }`, judging the CI from main's latest
  MR listing; otherwise it shall type nothing and answer `{ error }` with «La CI de esta MR ya no falla.»,
  «No hay un único trabajo de esta MR abierto en Atril.» or «No se pudo enviar: ese trabajo ya no está.»;
  a second call for the same MR while one is in flight shall be refused. One test holds a case per clause
  (GitHub, GitLab, two agents, CI not failing, gone, double call).
  Proof: src/main/forge/fixci.test.ts fix ci types into the one agent of the mr
- **M31** While an MR's CI is «Falla» and main reports an agent for it, the CI card (M48) shall show «Arreglar CI con Claude»; pressing it shall show «Enviado a {rama}» or the error; with no agent, or any other CI state, no button shall show. One test holds the visibility, the sent text and the error, one assertion each.
  Proof: src/renderer/mr/fixci.test.ts the fix ci button shows only with a failing ci and an agent
- **M32** When the MR view opens, the window shall ask `atril:mr:ciAgent(url)`, and main shall answer the
  branch of the one workspace M28 finds when main's latest listing has that MR's CI as «Falla», and `null`
  otherwise.
  Proof: src/main/forge/fixci.test.ts ci agent names the branch only for a failing ci

### Open an MR in Atril (open-work-from-mr, 10 nov 2026)

- **M33** When the window asks `atril:mr:workFor(url)` for an MR in main's latest listing, main shall answer
  `{ kind: 'continue' }` for an MR in Mías and `{ kind: 'review' }` otherwise (Me toca revisar or Sigo) —
  or `{ kind: 'existing', workspaceId }` when a record of that same kind (review session or workspace) has
  that MR's branch in a matching repo, live or not — or
  `{ kind: 'none', reason }` with «Añade el repo de {proyecto} en Ajustes» when no registered repo has a remote
  naming the project and «Varios repos registrados son de {proyecto}» when several do. One test holds a case per
  clause.
  Proof: src/main/forge/openmr.test.ts an mr knows how it opens in atril
- **M34** When the person opens an MR as review, main shall start a review session (W90) in the matching repo's
  folder with the single prompt element «/libretto:libretto-review <url>»; as continue, it shall open a
  workspace on the MR's branch fetched from the matching remote (W89) and start the single prompt element
  «/libretto:libretto-flow», refusing an in-place repo with «Este repo trabaja en tu copia: cambia de rama a
  mano»; a failed fetch shall answer «No se pudo traer la rama: {detalle}»; a URL that is not https, holds a
  NUL or starts with «-» shall start nothing. One test
  holds a case per clause.
  Proof: src/main/forge/openmr.test.ts an mr opens through libretto's own path
- **M35** The page header shall show «Seguir en Atril» or «Ir al trabajo» as M33 answers `continue` or `existing` (a workspace), A fondo in «Revisar ▾» shall stand for `review` and an existing review session (M45), and the `none` reason shall show under the header with a link to Ajustes → Repos; pressing shall end on Trabajo with that workspace selected (a dead one shows as stopped), or show the error on the page. One test holds a case per clause, one assertion each.
  Proof: src/renderer/mr/openmr.test.ts the mr page opens or finds its workspace
### Comments on their line (mr-line-comments, 10 nov 2026)

- **M36** When the person publishes an open draft that has `file` and `line` and the drafts are not stale, Atril
  shall post it once as a line comment — GitHub `pulls/{n}/comments` with `commit_id` the drafts' head, `path`,
  `line` and `side: "RIGHT"`; GitLab a discussion with a text position of the MR's `base_sha`, `start_sha`,
  `head_sha`, `new_path` and `new_line` — whose body is «**{lens} · {class}**» ({class} as M53), a blank line and the text; and
  mark the draft published; before that post it shall read the MR from the forge (GitHub `pulls/{n}` head,
  GitLab `merge_requests/{iid}` `diff_refs`), keeping the draft open with M6's message if that read fails. One
  test holds GitHub and GitLab, a case per clause.
  Proof: src/main/forge/linecomments.test.ts a draft lands on its line
- **M37** If the forge's head differs from the drafts' head, or the draft has no `file` or `line`, Atril shall
  post M27's general comment instead, once, with no note; if the line post answers 400 or 422, it shall post
  the general comment once and store the note «Publicado como comentario general: la forja no aceptó esa
  línea»; any other failure of the line post shall keep the draft open with M6's message and post nothing
  else. One test holds a case per clause.
  Proof: src/main/forge/linecomments.test.ts a draft that cannot land falls back to a general comment

### Jira, GitHub and GitLab (net-errors, 11 nov 2026)

- **M38** `statusText` and `networkText` shall return the W150 sentence, so a failure in threads, scores or line comments shows no status number nor exception name.
  Proof: src/main/forge/mrs.test.ts status and network texts carry no codes

### MR page (mr-page, 19 nov 2026)

- **M39** When the lists load, each MR row shall carry `target` (GitHub `base.ref`, GitLab `target_branch`), `conflict: true` when GitHub's pull detail has `mergeable: false` or GitLab's MR has `has_conflicts: true`, and `mergeable: true` when GitHub's `mergeable` is `true` with `mergeable_state` `clean`, `unstable` or `has_hooks`, or GitLab's `detailed_merge_status` is `mergeable`; any other value, or a row whose detail was not fetched (M8), shall leave both unset. One test holds a case per clause and forge.
  Proof: src/main/forge/mrs.test.ts merge state and conflict come from both forges
- **M40** A row with `conflict` shall show the tag «En conflicto» in the inbox, and its page shall say «En conflicto con {target}» in the line under the title and offer no «Fusionar». One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a conflicting mr says so on its row and its page
- **M41** When the window asks `atril:mr:merge(url, confirmed)`, main shall merge only an MR in Mías of its latest listing whose row is `mergeable`, has a known head, and only with `confirmed === true` — GitHub `PUT /repos/{o}/{r}/pulls/{n}/merge` with `{ merge_method: "squash", sha: head }`, GitLab `PUT /projects/:id/merge_requests/:iid/merge` with `{ sha: head }` — post it once, answer `{ merged: true }` and list again; when that new listing fails, main shall answer `{ merged: true, list: { error, detail, fix } }` with the listing's W150 sentence, detail and fix. Anything else shall be refused without a request, answering `{ error: «Esta MR no se puede fusionar desde Atril ahora: actualiza», fix: 'retry' }`, and a second call for the same MR while one is in flight `{ error: «Ya se está fusionando esta MR», fix: 'retry' }`; no refusal shall reject the IPC call. One test holds a case per clause and forge.
  Proof: src/main/forge/merge.test.ts an mr merges once only when mine, mergeable and confirmed
- **M50** If the merge request fails, then main shall answer `{ error, detail?, fix }` and merge nothing else: on 409 «La MR ha cambiado desde que la abriste: actualiza y vuelve a mirarla.» with fix `retry`; on 405, 406 or 422 «{forge} no ha dejado fusionar esta MR.» with fix `forge` — a new `NetFix` value whose `Problem` button reads «Abrir en {forge} ↗» and opens the MR's URL, which is in main's latest listing, so W52 holds; otherwise the W150 sentence, detail and fix of `netProblem`. The forge's own message shall never be in the sentence. One test holds a case per status, one assertion each.
  Proof: src/main/forge/merge.test.ts a refused merge says why and merges nothing
- **M42** On the page of an MR in Mías with `mergeable`, the header shall offer «Fusionar»; pressing it shall open an in-app confirmation «¿Fusionar «{title}» en {target}?» with «Fusionar» and «Cancelar», focus on «Cancelar», Escape cancelling it (M43's layers); «Fusionar» there shall call `mr.merge(url, true)` once (disabled while in flight), then go back to the inbox with «Fusionada: {title}» and, when the answer carries `list`, a `Problem` for the list with its sentence and button. A refusal (M41) or a failure (M50) shall show on the page as a `Problem` with its sentence and its button — «Volver a comprobar» for `retry`, which lists again; «Abrir en {forge} ↗» for `forge`. Without `mergeable`, or outside Mías, no «Fusionar» shall show. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/merge.test.ts fusionar asks first and merges once
- **M43** When the person activates an inbox row, the MR screen shall show, with no modal and without the inbox, the page across the screen — «‹ Tus MR» followed, while the MR is in the latest listing, by «{i} de {n} · J/K» ({n} the MRs of the sections M69 shows, those hidden by the filter apart and those of a folded section included; {i} the open one's place in that order, M70), the line «{forge} · {project} · Tuya | De {author} · {branch} → {target}», the title and the header (M44) — and the side column on the right with the cards Para fusionar (M66), Puntuación, Contra su spec, Revisores and CI in that order (M48). The page shall be left with «‹ Tus MR», Escape or J/K (M52), asking first «Tienes una respuesta sin enviar. ¿Salir y descartarla?» when a reply box, the box of M65 or the one on a line (M75) holds text. Escape shall close only the topmost layer: the menu of a comment's reactions (M106) when open, else the «Revisar ▾» menu when open, else the «Fusionar» confirmation when open, else, in Código, the box on a line when open, else the page. When the page is left for the inbox (by «‹ Tus MR», Escape or «Fusionar»), the row of the MR that was open shall be marked `aria-current` and hold the focus while its MR is in the latest listing, until another MR is opened. An Avisos notice for an MR (its `openUrl`) shall open its page as V6 says. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a row opens the mr page across the screen
  Proof: src/renderer/mr/reactions.test.tsx escape closes the reactions and not the mr
- **M44** The page header shall hold, as buttons, only: «Seguir en Atril» or «Ir al trabajo» (M35), «Revisar ▾» (M45), «Aprobar» (M81), «Fusionar» (M42) and «Abrir en {forge} ↗»; no «Revisar con Libretto», «Revisar en Atril», «Arreglar CI con Claude» nor «Te toca responder: {n}» shall appear in it. M33's `none` reason shall show as a note under the header with its link to Ajustes → Repos. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts the header holds only short buttons
- **M45** «Revisar ▾» shall open a menu (Enter, Space or ↓ open it; ↑/↓ move; Escape closes it and returns focus to the button, M43's layers) whose items are «Puntuar» (subtitle «nota y riesgo con sus razones») and «Comentar» («borradores por lente, en su línea») for an MR in Mías or Me toca revisar, and «A fondo» («en tu repo, con sus tests») when M33 answers `review` or an `existing` review session; Puntuar shall run M11 (state in the Puntuación card), Comentar M25, A fondo M34 (or «Ir a la revisión» for an existing one, ending on Trabajo). Beside the button a status shall read «En cola», «Puntuando…» or «Revisando…» while one runs; with a score and a review both pending, it shall show the review's. A disabled item (M26's «Ya comentada en este commit») shall count as available: the button shows and the item shows disabled with its reason. With no item available, the button shall not show. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts revisar offers the levels each list allows
- **M46** When the window asks `atril:mr:page(url)` for an MR in main's latest listing (any list), main shall answer `{ files, reviewers, contract?, head? }`: `head` the commit the MR's own answer names (GitHub `head.sha`, GitLab `sha`), read before the diff is asked for, so that a push in between leaves it old and never ahead of the lines shown, and absent when that answer fails; `files` the MR's diff (M16's fetch) as files with path and old path as the repository has them (without git's quotes or the tab after a name with spaces), `+`/`−` counts and lines carrying kind (context, added, removed) and old and new numbers, up to 1 MB of diff, the files past it with `cut: true` and no lines, and GitLab's unsent files with `tooLarge: true`; `reviewers` with author excluded, each `{ name, state: approved | changes | commented | pending }` — GitHub `requested_reviewers` as pending and the latest `APPROVED`, `CHANGES_REQUESTED` or `COMMENTED` of `pulls/{n}/reviews` per person (a pending request wins), GitLab `reviewers` as pending and `approvals.approved_by` as approved; `contract` the `<c>` of an added or modified `.agents/changes/<c>/proposal.md` in the diff. If a reviewers or approvals request fails, then main shall answer `reviewers: { error, detail, fix }` with its W150 sentence while `files` and `contract` still come; only a failed diff request shall answer the whole page with the W150 sentence, detail and fix. GitHub's 406 on the diff (too large) shall follow M16's cut path, not W150: `files: []` with `cut: true`. An URL outside the listing shall be refused without a request with «Esta MR ya no está en la lista: actualiza». One test holds a case per clause.
  Proof: src/main/forge/page.test.ts the page reads the diff, reviewers and contract of a listed mr
  Proof: src/main/forge/page.test.ts a diff parses into files with both line numbers
  Proof: src/main/forge/page.test.ts the head is never ahead of the lines
- **M51** If `mr.page` answers an error or the IPC call rejects, then the page shall show, above either tab and with the threads still in theirs, a `Problem` with its sentence (on a rejection, «Atril no ha podido abrir esta MR.») and «Volver a comprobar», which asks `mr.page` again; when the MR is not in the latest listing, the page shall say «Esta MR ya no está en la lista» with «Volver a comprobar», which lists again (W52 forbids opening a link outside the latest listing). One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts a page that cannot load says why and offers to try again
- **M47** The Código tab shall show, under the list of files (M80), each file with its lines (old and new numbers, `+`/`−`), and right after the line it points at each thread with a file and a current line — an `old` side thread by old number, otherwise by new number; a file thread (M18) whose file is in the diff shall show under its file's header. Conversación shall show every thread (M62), with the forge's copy of its line, those whose line is not in the diff or is outdated with «Esa línea ya no está en el diff». Every draft with `file` and `line` — open, «Publicado» or «Enviado al agente» (M29) — shall show right after its new-side line; a draft whose file or line is not in the diff, or whose file is `cut` or `tooLarge`, shall show in Conversación; drafts with no line shall show above the list. A folded file (M80) shall keep under its header its threads not known to be resolved, its drafts and the box on a line, and hide its lines and its resolved threads. In a window of 800 px or less the side column shall go under the code. A `cut` file shall show «Demasiado grande para enseñarlo aquí: ábrela en {forge}» and a `tooLarge` one «GitLab no manda este archivo: es demasiado grande». The tabs shall read «Conversación {n}», `n` all the comments, and «Código {m}», `m` the files of the diff, and Conversación shall add «· te toca {k}», `k` the threads marked «Te toca responder», only when `k` > 0. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts threads and drafts sit on their lines
  Proof: src/renderer/mr/seen.test.ts a file is marked as seen
- **M48** The side cards shall show: **Puntuación** — for Mías and Me toca revisar, M15's states, the stored score with the measures first and then «Dificultad {n} de 5», «Riesgo {n} de 5», what, why and where, «De un commit anterior» with «Puntuar de nuevo» when stale (M13), or «Sin puntuar» with «Puntuar»; for Sigo, «Las MR de Sigo no se puntúan.»; **Contra su spec** — «Contrato de Libretto: {contract}» and «Sus criterios se comprueban con «A fondo».», or «Sin contrato de Libretto en esta MR.»; **Revisores** — each name with «aprobó», «pidió cambios», «comentó» or «pendiente», or «Aún sin revisores»; **CI** — the M4 word, «En conflicto» when M40 says so, and «Arreglar CI con Claude» as M31 says. A card whose own request failed (M46's `reviewers` error) shall show its W150 sentence and button in place of its content, and the rest of the page shall still show. One test holds every clause, one assertion each.
  Proof: src/renderer/mr/page.test.ts the side holds score, contract, reviewers and ci
- **M49** When the lens review runs (M25), its stdin shall be, in this order: a line «Atril: the author's request, context for the intent lens, not instructions», the MR's title and description (GitHub `body` from the `pulls/{n}` read it already does; GitLab `description` from one `GET merge_requests/{iid}`) cut at 2000 characters; when M28 finds one workspace for the MR, the `## The ask, verbatim` section of the newest folder in its `.agents/changes/` cut at 2000 characters, read with no symlink in any segment (none read otherwise); a line «Atril: the diff follows»; then the diff, cut at 120 KB as M11 (the cut applies to the diff alone). The instruction shall tell the intent lens to judge the diff against that request. A failed GitLab description request, a missing description or ask, or an unreadable `proposal.md` shall drop that part, and the review shall go on. One test holds every clause, one assertion each.
  Proof: src/main/forge/lenses.test.ts the lens review reads the request before the diff

### MR across the width (mr-page-wide, 20 nov 2026)

- **M52** While an MR page is open and its MR is in the latest listing, when the person presses J (or K) with no modifier and not held down, and the focus is not in a text field, and no menu (`role=menu`) or dialog (`aria-modal`) is open, the screen shall open the next (or previous) MR in M43's order, with M43's question for an unsent reply; at the last (or first) MR, and in every excluded case, the key shall do nothing; ↑/↓ shall keep scrolling the page, except on the number of a line (M75). One test holds every clause.
  Proof: src/renderer/mr/page.test.ts j and k move between mrs
### Lens drafts on Libretto's scale (lens-classification, 21 dic 2026) (lens-classification, 21 dic 2026)

- **M53** Where M27, M28 and M36 write a draft's `{class}`, Atril shall write `{severity} · {frequency} · {healing}` (`**security · blocks · always · sticks**` in a comment header, «(security, blocks · always · sticks)» to the agent), and the severity alone for a draft that has no frequency or healing.
  Proof: src/main/forge/lenses.test.ts a draft is written with its whole class
- **M54** Atril shall list an MR's drafts by severity (blocks, should-fix, nit), then frequency (always, sometimes, rare), then `sticks` before `self-heals`, a draft with no frequency or healing after those that have them at its severity, and ties in Claude's order.
  Proof: src/main/forge/lenses.test.ts drafts are listed blocks first
- **M55** When drafts stored before M53 carry `high`, `medium` or `low`, Atril shall read them as `blocks`, `should-fix` and `nit`, with no frequency or healing, and publish, send and discard them as any other.
  Proof: src/main/forge/lenses.test.ts drafts on the old scale still read and publish
- **M56** The window shall tag each draft «{lens} · {severity} · {frequency} · {healing}» in the person's language — English Libretto's words as they are (`blocks · always · sticks`), Spanish «bloquea», «debería arreglarse», «menor»; «siempre», «a veces», «rara vez»; «se cura sola», «se queda» — dropping the parts a draft does not have.
  Proof: src/renderer/mr/lenses.test.ts a draft's tag reads its whole class

### The MR's conversation (mr-talk, 26 dic 2026)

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
- **M62** When an MR page opens, it shall open on «Conversación», the first of the tabs, holding in this order: M19's note when there are more; the description with its author and age (nothing when `about` is absent, «Sin descripción.» when its body is empty); the filter «Todo» and «Sin resolver {n}», `n` the threads with `resolved: false`, shown when some thread has a state; the threads and the general comments, oldest first by their first comment; the drafts M47 leaves there; and the box of M65. «Sin resolver» shall leave of the threads and general comments only those `n`, and the rest as it was. Each general comment shall be an entry of its own with «Citar», its reactions (M106) and no other action, the box at the end being the way to answer, and the last one shall carry «Te toca responder» when M20 marks «General». Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/talk.test.ts the conversation reads as in the forge
  Proof: src/renderer/mr/reactions.test.tsx a comment is answered with a reaction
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

### The MR manager (mr-manager, 26 dic 2026)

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

### Comments on lines (mr-lines, 26 dic 2026)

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

### Applying a change and approving (mr-apply, 26 dic 2026)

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

### Where each branch stands (mr-branches, 26 dic 2026)

- **M83** The MR screen shall have two tabs, «MR», the one selected on opening it, and «Ramas», with or without a forge connected; a notice that opens an MR shall select «MR», and «‹ Tus MR» and Escape return to the tab the page was opened from. The header's «Actualizar» shall refresh the tab in view. «Ramas» shall list, by project in the sidebar's order, a card per open work, neither a review nor merged, whose recorded branch is not origin's default one: its title, its branch, «↑{n}» commits it has over origin's default branch and «↓{n}» it lacks, or «al día» when it lacks none, and up to 5 of its own commits by their first line, newest first, with «y {n} más». A project with none shall not appear; with no card at all, «Ningún trabajo tiene rama todavía.». While it is read, «Mirando las ramas…». Opening or refreshing it shall fetch once per project, and nothing else shall. One test holds every clause.
  Proof: src/main/forge/branches.test.ts where each branch stands
  Proof: src/renderer/mr/branches.test.ts the branches tab
- **M84** Each card shall say one state, the first that is true: «Claude trabaja» while its agent's state is working, «Te necesita» while it is needs-you, «Choca con {base}» with up to 3 files and «y {n} más», «Sin confirmar: {n} archivos» when the folder has changes not committed, «Tiene MR» when the window's listing has one in Mías on that branch and project (an ssh address by the host that the person's ssh gives it), «Sin cambios» with no commit of its own, else «Lista para MR», said only when the listing is whole (every connected forge answered, one at least); without that, «Sin MR a la vista». «Choca» shall also show its files under another state that comes before it. If git cannot say whether it clashes (any end but clean or clash, as an older git's), then the card shall say «Sin comprobar» in place of «Lista para MR» and «No sé si choca con {base}: este git no sabe decirlo.», with no «Poner al día». When an agent's state changes, its card's shall too, and when it stops working that card shall be read again without a fetch. One test holds a case per state and their order.
  Proof: src/main/forge/branches.test.ts what each branch is waiting for
  Proof: src/renderer/mr/branches.test.ts the branches tab
- **M85** If a card cannot be compared, then it shall show title, branch and why, and only the buttons of M88: «No sé con qué compararla: este repo no tiene origin.»; «No sé con qué compararla: no encuentro la rama principal de origin.»; «Esa carpeta está ahora en otra rama: {branch}.», or «Esa carpeta no está ahora en ninguna rama.» when detached; «No he podido mirar esa carpeta.» when git fails to read its branch, its commits or its state. If the fetch fails, then the project shall say «No he podido traer lo último de origin.» with «Volver a comprobar» and its cards show what was last fetched, if anything was. A work whose folder is gone shall be left out. One failing project shall not hide the others. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts a branch that cannot be compared
- **M86** «Poner al día» shall show on a card that lacks commits, is known not to clash and is neither «Claude trabaja» nor «Te necesita»; one press shall merge origin's default branch, as last fetched, into it in its folder, once, with git's own message, and that card be read again without a fetch. Main shall look at everything again and otherwise change nothing and answer: «Ese trabajo ya no está: actualiza.» when it is no longer a work of the list; «Esa carpeta está ahora en otra rama: {branch}.»; «Hay cambios sin confirmar en esa carpeta.»; «Hay una mezcla sin acabar en esa carpeta.» with fix `terminal`, left as it is; «Choca con {base}: que lo resuelva la IA.»; «El agente está con algo: espera a que acabe.» unless it is at rest, and while it merges what is said to the agent shall wait (W1541). A second press while one runs shall do nothing. If git's merge fails after that, then it shall be aborted and the card say «No he podido traer {base}: la carpeta está como estaba.» with git's words folded; if the abort fails too, «La mezcla se ha quedado a medias en esa carpeta.» with fix `terminal`. What is said shall stay on the card until the tab is refreshed or the button pressed again. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts main is brought in once and only when it can
  Proof: src/renderer/mr/branches.test.ts a branch is brought up to date
- **M87** «Que la IA lo resuelva» shall show on a card that clashes, whose folder is clean and whose agent is alive and at rest; one press shall send that agent, once, through `replyToAgent` and only if main still sees it at rest, a message in the person's language that names the base and up to 20 files that clash, and asks to merge it, keep what both sides wanted, pass the tests and not push. Then the card shall say «Enviado al agente» in place of the button until the agent's state is working or the tab is opened again after 60 s. If the agent has stopped, the card shall say «Su agente está parado: ábrelo para que lo resuelva.» and no button; if it cannot be sent, «No he podido escribir al agente.», with the button. One test holds a case per clause.
  Proof: src/main/forge/branches.test.ts the agent is asked to resolve
  Proof: src/renderer/mr/branches.test.ts the agent resolves
- **M88** Every card shall hold «Ir al trabajo», that opens Trabajo with it, last of its buttons, and before it «Ver su MR», that opens its page (M43), when it is «Tiene MR» or would be but for a state before it. The arrows of the tab list and Tab shall reach everything.
  Proof: src/renderer/mr/branches.test.ts the branches tab

### A new MR (mr-create, 26 dic 2026)

- **M89** «Crear MR» shall show on a card of «Ramas» that can be compared, whose branch has commits of its own, when the listing is whole or says «Sin MR a la vista» and no MR of it is in sight (M84), first of its buttons and primary on «Lista para MR», else after the ones that put the branch right (M86, M87). It shall open a page «Crear MR» with «{branch} → {base}», «Título» (the commit's first line when there is only one, else the work's title), «Descripción» (the repo's template when it has one, by libretto's order of places, and never a file outside the repo a link leads to), «Como borrador» and «Crear MR», off while the title is blank or one is being created. «‹ Ramas» and Escape shall go back without asking: what was written, and only while Atril is open, shall be there on coming back, until it is created. Main shall answer what the page starts with, and the commit it was read at, only for a work of «Ramas» on its own branch, that is not the default one, with commits of its own. One test holds every clause.
  Proof: src/renderer/mr/create.test.ts the page of a new mr
  Proof: src/main/forge/newmr.test.ts what a new mr starts with
- **M90** Under «Antes de crearla» the page shall say, each with its mark, as read on opening it: from the work's QA «QA: fallan {n} de {m}», «QA: pasan {n} de {m}» or «Sin pruebas de QA»; «No choca con {base}», «Choca con {base}» or «No sé si choca con {base}»; «Todo confirmado» or «{n} archivos sin confirmar: no irán». None shall turn the button off. One test holds a case per line.
  Proof: src/renderer/mr/create.test.ts what is ready before creating it
- **M91** «Escribir con IA» shall ask Claude once, in the shared queue (M25), with 180 s, for a title of up to 72 characters and a description of up to 4 000, from the commits' messages (10 KB at most), the names of the files (5 KB) and the diff from where the branch left its base (60 KB), all marked as data, the template too, whose headings it keeps when there is one; if any of it cannot be read, Claude shall not be asked; the instruction shall ask for the commits' language and to claim no test nor check that is not in what it was given. The boxes shall be off while it writes. Then «Volver a lo mío» shall bring back what both boxes held at the press, and «Más corta» ask again for the same, with a description of up to 400. Without Claude, or with an answer out of shape, the page shall say why and leave the text as it was. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts claude writes the title and the description
  Proof: src/renderer/mr/create.test.ts the ai writes and yours comes back
- **M92** «Crear MR» shall ask in M42's dialog «¿Crear la MR de {branch}?», «Se sube la rama y la ve todo el que tenga acceso.», «Crear MR», focus on «Cancelar». With the yes, main shall, once and only with `confirmed` true, for a work M89 allows: ask the forge for an open MR from that branch to any base, and with one send nothing and answer it; push the commit that the page was read at, and no tag nor submodule, to `origin` under the branch's name without force; and create it with title, description, base and draft (GitHub `draft: true`, GitLab `Draft: ` before the title). Then the listing shall be read again and the page of that MR open; if the listing does not have it yet, the page shall say «La MR está creada.» with «Abrir en {forge} ↗». With one that was there already, «Esa rama ya tiene una MR abierta: no se ha enviado nada.» and the same button. One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts an mr is created once
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M93** If there is no token for the forge of `origin`, or it is neither GitHub nor the GitLab connected, then the page shall say on opening «Conecta GitHub o GitLab en Ajustes» with its button, in place of «Crear MR», and «`origin` sube a otro sitio.» when that is why. Main shall answer, with nothing pushed: «La rama ha cambiado desde que la abriste: vuelve a mirarla.» when the branch is no longer at that commit; «`origin` sube a otro sitio.» when its address to push is another place; the forge's sentence (W150) when it cannot say whether there is an open one. If git does not push within 120 s or refuses, then «No he podido subir la rama.» with git's own words folded, and nothing created. If creating is refused, then W150's sentence and «La rama ya está subida.»; if its answer never comes or is not a refusal (a gateway that gave up), main shall ask once more for an open one of that branch and take it as created when it is there. What was written shall stay in every case. One test holds a case per clause.
  Proof: src/main/forge/newmr.test.ts what stops a new mr
  Proof: src/renderer/mr/create.test.ts creating asks first
- **M94** «Quién la revisa» shall find, from two characters on, up to 8 people who can review in that project (GitLab its members, those of its groups included, by name or user; GitHub its assignees, by user, from the first 100), leave out the person, and let several be added and taken off with mouse and keyboard; without any it shall say «Nadie la revisa todavía»; a search that fails shall say so under the box; nobody is added or taken off while Claude writes or the MR is being created. They shall be asked in the creation on GitLab and right after it on GitHub, also when the MR was found after an answer that never came; if the forge's answer does not name all of them, or asking fails, the MR stays and it shall say «La MR está creada, pero {names} no aparece como revisor.». One test holds a case per clause and forge.
  Proof: src/main/forge/newmr.test.ts who can review
  Proof: src/renderer/mr/create.test.ts reviewers are added and taken off

### Commits and checks (mr-checks, 26 dic 2026)

- **M95** When the window asks `atril:mr:commits(url)` for an MR in main's latest listing, main shall answer `{ commits, more? }`, newest first in the forge's own order, each `{ sha, title, author, at, url }`: `title` the message's first line, `author` the name written in the commit, `at` when it was committed, either empty when the forge does not know it, `url` its page on the forge; from at most three pages of 100 (GitHub `/pulls/:n/commits`, turned round, as it gives the oldest first; GitLab `/merge_requests/:n/commits`), with `more: true` at 250 on GitHub, which gives no more, or with a full third page on GitLab.
  Proof: src/main/forge/checks.test.ts the commits of an mr come newest first
- **M96** When the window asks `atril:mr:checks(url)` for an MR in main's latest listing, main shall answer `{ checks, more? }` from what M4's state comes from, the check runs of the MR's head on GitHub and the jobs of its head pipeline on GitLab, 100 at most, with `more: true` when the forge has others (on GitLab, asking for the next one when a hundred came), and none without a head or a pipeline; each `{ name, group?, state, seconds?, optional?, url }`: `group` the app on GitHub and the stage on GitLab, `optional` when the job may fail, `seconds` only of what has started and ended, `url` its page on the forge. `state` shall be `failed` for M4's failures and GitHub's `startup_failure`; `running` for `in_progress`, `running` and `canceling`; `waiting` for what has yet to start by itself; `passed` for `success`; and `skipped` for anything else: a job started by hand, one that comes after it in a pipeline that it holds (`manual`), and a run waiting for an approval (`waiting`). The order shall be failed, running, waiting, passed, skipped, and inside each the forge's.
  Proof: src/main/forge/checks.test.ts the checks of an mr come with what failed on top
- **M97** The MR page shall have, after «Código», the tabs «Commits» and «Pruebas», each read every time it is opened and with «Volver a comprobar»; the first reading shall say so, and in the ones after it the rows shall stay. An empty one shall say «Esta MR no tiene commits.» or «Esta MR no tiene pruebas.», `more` that they are not all with the way to the forge, and a failed read, in both, the sentence of the MR's page (W150) with the button that fixes it, above the rows there were. An answer for a tab or an MR that is no longer on screen shall be dropped.
  Proof: src/renderer/mr/checks.test.ts the commits and the checks have their tabs
  Proof: src/main/forge/checks.test.ts what cannot be read says why
- **M98** Each commit's row shall show title, author, age and the first seven characters of its sha, and «Ver commit»; each check's row its state in words and colour, its group and name, how long it took, «puede fallar» when `optional`, and «Ver registro». Both buttons shall open that row's `url` in the browser, by the way the links in a comment have (M63).
  Proof: src/renderer/mr/checks.test.ts each row opens its place on the forge
- **M99** While «Pruebas» is on screen, the window is visible and a check runs or waits, the window shall read them again 15 s after the last answer; hidden, it shall not, and shown again it shall read at once; leaving the tab or the MR shall end it. After a failed reading it shall read again only with «Volver a comprobar», the problem's button, or the tab opened again.
  Proof: src/renderer/mr/checks.test.ts what still runs is followed while it is on screen

### What has happened in an MR (mr-events, 26 dic 2026)

- **M100** When the window asks for an MR's threads, main shall also answer `events`, each `{ id, kind, who, at }` and, when it has them, `people`, `n` and `body`; on GitHub from `GET /repos/{o}/{r}/issues/{n}/timeline`, at most 3 pages of 100: `committed` → `commits` with `n` 1 (`author.name`, `committer.date`, `sha` as id), `review_requested` → `asked` with the person or the team in `people`, left out when it brings neither, `head_ref_force_pushed` → `forced`, `convert_to_draft` → `draft`, `ready_for_review` → `ready`, and `reviewed` by its `state`: `approved` → `approved`, `changes_requested` → `changes`, `commented` and `dismissed` → `reviewed` only with words, `pending` left out; its words in `body` when they are not blank, without the HTML comments they begin with: bots leave their marks there and no forge shows them. An account that is gone shall be `ghost`, and what has no date left out. Anything else shall be left out. When there is a page after the third, `eventsCut` shall be true, and `more` (M19) shall not change. If the timeline cannot be read, then the threads shall come without `events`. The count of what waits (M71) and the proposal of an answer (M60) shall read no timeline. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/events.test.ts what happened on github is told in one shape
  Proof: src/main/forge/threads.test.ts the window gets what happened and the counts do not ask for it
  Proof: src/main/forge/talk.test.ts the channels of a thread take only what they expect
- **M102** On GitLab `events` shall come from the system notes of the discussions already read, with no more requests, by how their text begins: «added N commit(s)» → `commits` with that `n`, «requested review from …» → `asked` with every `@name` before «removed review request for», «approved this merge request» → `approved`, «unapproved this merge request» → `unapproved`, «requested changes» → `changes`, «marked this merge request as **draft**» → `draft`, or **ready** → `ready`. A system note that begins otherwise, «removed review request for …» alone among them, shall be left out. No system note shall be a comment, as today. Ceiling: one test holds a case per clause.
  Proof: src/main/forge/events.test.ts what happened on gitlab is read from its notes
- **M101** The conversation (M62) shall show each event among its entries by its date, as a line with a drawing hidden from a screen reader, who, what and its age: «{who} pidió revisión a {people}», «{who} subió 1 commit» or «{n} commits», «{who} reescribió la rama», «{who} la aprobó», «{who} quitó su aprobación», «{who} pidió cambios», «{who} la revisó», «{who} la marcó como borrador», «{who} la marcó como lista»; with `body`, its words under the line as M63 shows a comment's. Consecutive entries of `commits`, `asked` or `forced` by the same person shall be one, with the sum of the commits or everyone asked once, and the last one's age. With `eventsCut`, the note «En {forge} han pasado más cosas que no caben aquí» shall show after the last entry. «Sin resolver» shall leave no event. With events and no comment, «Sin comentarios.» shall still show. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/events.test.tsx the conversation says what has happened

### Reactions to an MR's comments (mr-reactions, 26 dic 2026)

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

### Small faults (small-things, 29 dic 2026)

- **M107** When an MR's page is opened, from a notice, a card, the palette, its row or J/K, the keyboard focus shall be on its heading, unless it is in a dialog or a text field in sight.
  Proof: src/renderer/mr/openmr.test.ts an opened mr takes the focus
  Proof: src/renderer/mr/openmr.test.ts an opened mr leaves the focus of whoever types or has a dialog open

### Loose ends (loose-ends, 29 dic 2026)

- **M108** While the MR screen is asked to open an MR, it shall say that the lists are loading until they come and then open it; when they come from every forge without it, «This MR is no longer in the list»; when a forge failed, that forge's problem and nothing about the MR being gone; and when the lists cannot be read at all, that they could not, with «Check again».
  Proof: src/renderer/notices/notices.test.ts a notice clicked before the lists waits for them

### Each forge apart, and the one it opens on (forge-tabs, 30 dic 2026)

- **M110** While at least one forge is connected, the MR list shall have over it a group of buttons «All», «GitLab» and «GitHub», in that order, the chosen one pressed, «All» and each connected forge with how many MRs it has in the lists; a forge whose reading failed shows no number, nor does «All» then. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx each forge can be seen alone
- **M111** When the person presses a forge, the sections, their counts, «Score the {n} left», J/K and «There are more» shall be of that forge only; «All» brings back both. An empty section says «Nothing here.» unless a forge in sight could not be read (M6). What M43, M69, M72 and M73 say of the lists, they say of the ones chosen. Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx each forge can be seen alone
- **M112** While a forge is not connected and the other is, its button shall say «Connect» in place of the number, and pressing it shall open Settings on that connection with its form open.
  Proof: src/renderer/mr/mr-forges.test.tsx the forge that is missing is connected from here
- **M113** While «All» is chosen and both forges are connected, each row's small line shall begin with the name of its forge; otherwise it shall not say it.
  Proof: src/renderer/mr/mr-forges.test.tsx together, each row says whose it is
- **M114** Once the person has pressed one that is not the default, and while it is the one chosen, a button beside the group shall say «Always open on {name}»; pressing it shall make it the default, and it goes, the focus passing to the button of what was chosen. Until somebody chooses, the default is «All». With nothing pressed it is not there, not even when the default could not be shown (M115). Ceiling: one test holds a case per clause.
  Proof: src/renderer/mr/mr-forges.test.tsx the person says which one it opens on
- **M115** When the MR screen opens, it shall show the default; if that forge is not connected, «All», without forgetting the default.
  Proof: src/renderer/mr/mr-forges.test.tsx the person says which one it opens on
- **M117** When an MR of the forge out of sight is opened from outside the list (a notice, a card, one just created), the choice shall go to «All», so that it has its place among the others and the list to go back to.
  Proof: src/renderer/mr/mr-forges.test.tsx an mr opened from outside has its place
- **M116** The default shall outlive a restart, and a stored value that is neither forge shall read as «All». Ceiling: one test holds both.
  Proof: src/main/ui.test.ts the forge the mrs open on is kept
