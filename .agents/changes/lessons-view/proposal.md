# lessons-view

Tracker: none (idea «Lecciones en Atril», ★ in `bocetos/ideas.html`, local-only)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the brief:

> The Libretto screen gets a view of the selected repo's `.agents/lessons.md`, grouped by phase seam (6→7, 8…). A «Retro» button launches `/libretto-retro` on demand, and only when pressed, starting a work the way Atril already launches skills or commands. With no lessons file, or an empty one, a short empty state. No automatic Claude calls.

## Reading

A **new feature** on the Libretto screen (`src/renderer/libretto/Libretto.tsx`, W111, W653, W730). Today the screen reads only `.agents/changes/` through `librettoState`; nothing in the window reads `.agents/lessons.md`. Main already knows when a folder has a lessons file: `hasLessons(folder)` (W175: `.agents` a real directory and `lessons.md` a regular file, `lstat`, no links).

The ledger's real shape, read from this repo's own `.agents/lessons.md` (256 entries): each entry is a heading `## <date> · <change> · <seam>` followed by one paragraph. The seam is free text: `6→7` (156), `6` (36), `4→5` (21), `real app` (15), `harness` (6), `1` (5), `8` (4), `2`, `7`, `measurement`, `after landing`, `real-app test`, `pending`, `arnés`, `4→6 and 6→7`. Every heading in it has exactly three ` · ` parts. The `retro` skill marks a spent entry by appending a line `Resolved: <date> · <reading>` to it; this file has none yet.

Atril launches Libretto commands by opening a work whose agent gets the command as its first message: Start sends `/libretto:write-spec <name>` (`startQueued`), an MR review `/libretto:libretto-review <url>` (`openmr.ts`), both through `openWorktree({ …, prompt })`. Atril's bundled plugin ships the command as `resources/libretto/commands/libretto-retro.md`, so its name in Claude Code is `/libretto:libretto-retro`.

## Decision log

### Session 2026-12-14
- Q: lane? → A: contract lane: a new IPC pair, a new section and a new button that starts an agent; each behaviour gets a criterion with a red proof (assumed).
- Q: launch a work or copy the command? → A: launch a work, as Start does: `openWorktree` with the prompt `/libretto:libretto-retro`, then go to that work (assumed). It is the existing mechanism, it fits cleanly (the retro edits files and those edits land like any work), and copying would leave the person to open a terminal by hand.
- Q: which branch does the retro work get? → A: `retro/<YYYY-MM-DD>` from the repo's default ref, as a new work does; when that branch exists, `retro/<YYYY-MM-DD>-2`, `-3`… (assumed). A repo working in place switches the person's copy as every new work there does.
- Q: grouped how? → A: by the third ` · ` part of each heading, exactly as written (`6→7`, `real app`, `arnés`…); no renaming or merging of seams (assumed). A heading with fewer than three parts goes to a group «Sin fase» (`''`).
- Q: group order? → A: seams that start with a digit first, by that leading number, ties by the seam text (`6` before `6→7`); then the others by their text; «Sin fase» last (assumed).
- Q: entry order inside a group? → A: newest first, which is the reverse of file order: the ledger is append-only (assumed).
- Q: what does an entry show? → A: «dd/mm · <change>» and its body as plain text with its line breaks; an entry with a line starting `Resolved:` carries the tag «resuelta» (assumed).
- Q: groups open or folded? → A: folded (`<details>`), the summary shows the seam and its count, so 256 entries do not bury the queue (assumed).
- Q: where on the screen? → A: a section «Lecciones» at the end of the screen, after «En curso», shown for the selected repo whether or not it has `.agents/changes/` — this very repo has lessons and no changes folder between changes (assumed).
- Q: what is «empty»? → A: no lessons file (W175's rule: a link counts as none), or a file with no `## ` heading. Then «Este repo aún no tiene lecciones.» and no Retro button: a retro over nothing spends quota to say so (assumed).
- Q: a lessons file that cannot be read? → A: main answers `{ error: «No he podido leer las lecciones de este repo.», detail: <errno code> }`; the window shows it as a `Problem` with «No puedo enseñarte sus lecciones.» and «Volver a intentar»; a rejected IPC call the same with W654's folded rejection (assumed).
- Q: when is the file read? → A: with the queue: on entering the screen, on changing repo and on «Actualizar» (assumed). Nothing polls it.
- Q: Claude calls? → A: none but the one the person starts with «Retro» (assumed).
### Session 2026-12-14, after the cold review
- Q: (spec-reviewer) which ledger does the retro work on, and what of a dirty in-place copy? → A: the retro always opens its own worktree (`openWorktree({ …, worktree: true })`, W7's way out), from the default ref, so it reads the ledger as committed there — where the flow's lessons land — and never refuses over, or touches, the person's dirty copy. The screen shows the checkout's file; the two differ only by uncommitted entries (assumed). This also removes the `fix: 'worktree'` refusal that W653 draws no button for.
- Q: (spec-reviewer) which clock names the branch? → A: the local date (`today()`, as `Queued:` uses); the test computes the same local date. A run across midnight is a ceiling, not pinned (assumed).
- Q: (spec-reviewer) where does the section go while the queue is loading or failed? → A: at the end of the screen whatever the queue shows: under its Problem, or alone while it loads (assumed).
- Q: (spec-reviewer) are the three read triggers all of them? → A: no: the lessons are read every time the queue is (`read()`), which also runs after queueing, starting, editing and dropping an idea; the three named are the ones proven (assumed).
- Q: (spec-reviewer) a date that is not `YYYY-MM-DD`? → A: shown as written; «dd/mm» only for an ISO date (assumed).
- Q: (spec-reviewer) the group's shape? → A: `LessonsState = { groups: LessonGroup[] } | { error; detail? }`, `LessonGroup = { seam; lessons: Lesson[] }`, `Lesson = { date; change; seam; text; resolved }` (assumed).
- Q: (spec-reviewer) a rejected `retro` call? → A: «No he podido empezar la retro.» with «No he creado el trabajo.» and «Volver a intentar», as W653 does for a rejected start (assumed).
- Q: (spec-reviewer) what does the photo show, and is Retro pressed? → A: the groups with one opened and the Retro button; Retro is not pressed in the real app — it would start a real `claude` and spend quota (assumed).

## Outcomes

- The Libretto screen shows the selected repo's lessons, grouped by the seam each lesson names, each group folded with its count.
- «Retro» opens a new work whose agent runs `/libretto:libretto-retro` over those lessons, and only when pressed.
- A repo with no lessons, or an empty ledger, says so in one line and offers no Retro.

## Scope boundaries

**In:** `src/main/libretto.ts` (`readLessons`, `startRetro`), `src/main/index.ts` (two IPC handlers), `src/preload/api.ts`, `src/preload/index.ts`, `src/renderer/mockApi.ts`, `src/renderer/libretto/Libretto.tsx` (section and button), `src/renderer/styles.css` (`.lbles`), `src/preload/i18n-es.ts`; tests in `src/main/libretto.test.ts` and `src/renderer/libretto.test.ts`; `CLAUDE.md` «Last landed».

**Out:** writing or editing lessons from Atril; marking an entry resolved by hand; summarising lessons with a model; counting lessons on the repo buttons (W111); a lessons view in the work screen or the flow panel; renaming the bundled command; the `reviewer-findings` change.

## Constraints

- Texts through `t()`/`useT()`, English as the key, Spanish in `src/preload/i18n-es.ts`; colours only as tokens.
- Errors are a `Problem` (W653's shape: what happened, what it stops, one fix, the detail folded).
- Zero quota: reading the ledger is a file read; the only Claude call is the work «Retro» starts.
- W175: a lessons file behind a link is not read.

## Prior decisions

- 2026-12-14: the Libretto screen reads `.agents/lessons.md` of the registered checkout and groups it by the heading's seam, as written (assumed).
- 2026-12-14: «Retro» opens a work on `retro/<date>` whose first message is `/libretto:libretto-retro`; Atril never starts it by itself (assumed).

## Verification criteria

- **W1080** `readLessons(repoPath)` shall answer `{ groups: [] }` when the repo has no lessons file under W175's rule (a missing file, or `.agents` or `lessons.md` a link) or a file with no line starting `## `; otherwise it shall split the file at each line starting `## `, ignore the text before the first, and give each entry `date`, `change` and `seam` from its heading's ` · ` parts (first, middle ones joined by ` · `, last; a heading with fewer than three parts: `date` and `change` from what is there, `seam` `''`), `text` its body with surrounding blank lines trimmed, and `resolved` true exactly when a body line starts with `Resolved:`. Entries are grouped by `seam` as written; groups ordered with digit-led seams first by their leading number then by text, then other seams by text, `''` last; entries in a group newest first (reverse file order). Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts the lessons ledger is read and grouped by seam
- **W1081** If the lessons file exists under W175's rule but cannot be read, `readLessons` shall answer `{ error: «No he podido leer las lecciones de este repo.», detail: <the errno code> }`.
  Proof: src/main/libretto.test.ts an unreadable lessons file says so with its code
- **W1082** `startRetro(repoId)` shall open a work through `openWorktree` with `worktree: true` on branch `retro/<today, local YYYY-MM-DD>`, or the first of `retro/<date>-2`, `-3`… whose local branch does not exist, with agent `claude` and the first message exactly `/libretto:libretto-retro`; a repo that works in place with uncommitted changes still gets its own folder, and its copy stays on its branch with its changes; an unknown repo answers «No hay ningún repo «{id}»» and opens nothing. Ceiling: one test holds a case per clause.
  Proof: src/main/libretto.test.ts a retro opens a work whose first message is the retro command
- **W1083** For the selected repo, the Libretto screen shall show, at its end — after «En curso», after «Este repo no usa Libretto» when it has no changes folder, or after the queue's Problem when it failed to load — a heading «Lecciones» with the number of lessons, and one folded group per seam (`details`, closed) whose summary is the seam («Sin fase» for `''`) and its count; opened, each lesson shows «dd/mm · <change>» (the date as written when it is not `YYYY-MM-DD`), its text with its line breaks, and «resuelta» when `resolved`. It shall read them whenever it reads the queue, at least on entering the screen, on changing repo and on «Actualizar». Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts the Libretto screen shows the repo's lessons grouped by seam
- **W1084** When the selected repo answers `{ groups: [] }`, the section shall show «Este repo aún no tiene lecciones.» and no «Retro» button, also when the queue failed to load.
  Proof: src/renderer/libretto.test.ts a repo without lessons says so and offers no retro
- **W1085** With at least one lesson, the section shall offer «Retro» and the hint «Retro abre un trabajo nuevo que lanza /libretto:libretto-retro sobre estas lecciones.»; pressing it shall call `libretto.retro(repoId)` once (the button disabled until the answer) and, on a work, go to it in Trabajo; on a refusal it shall show W653's `Problem` under the heading with «No he creado el trabajo.» and the refusal's fix; on a rejected call «No he podido empezar la retro.», «No he creado el trabajo.» and «Volver a intentar»; nothing shall call `libretto.retro` without that press. Ceiling: one test holds a case per clause.
  Proof: src/renderer/libretto.test.ts Retro opens a retro work only when pressed
- **W1086** When `libretto.lessons` answers an error or rejects, the section shall show a `Problem` with that error (or «No he podido leer las lecciones de este repo.» and the rejection folded as W654), «No puedo enseñarte sus lecciones.» and «Volver a intentar», which reads them again.
  Proof: src/renderer/libretto.test.ts unreadable lessons read as a problem with try again
- **W1087** The section's rules (`.lbles…`) in `styles.css` shall use only colour tokens.
  Proof: src/renderer/libretto.test.ts the lessons styles use only colour tokens

## Approach

### Summary

Main gets two functions in `libretto.ts`: `readLessons(repoPath)` (W175's `hasLessons`, one `readFile`, a pure parse and sort) and `startRetro(repoId, run)` (free branch name, then `openWorktree` with the retro prompt). `index.ts` wires `atril:libretto:lessons` and `atril:libretto:retro`. The window's `read()` also loads lessons; a `Lessons` block at the end of `Libretto.tsx` renders the groups, the empty state, the problem and the Retro button.

### Technical context

Electron + TypeScript + React 19; vitest with jsdom for the window (`mockApi`), node with real git repos and a private tmux socket for main (`test-helpers`: `makeRegisteredRepo`, `agentSpy`).

### The approach

- **Parse.** `text.split(/^## /m).slice(1)`; heading = first line, parts by ` · `; body = rest trimmed of leading/trailing blank lines.
- **Sort.** Key: `/^\d+/` match → `[0, n, seam]`; `''` → `[2]`; else `[1, seam]`.
- **Types.** `LessonsState = { groups: LessonGroup[] } | { error: string; detail?: string }`; `LessonGroup = { seam: string; lessons: Lesson[] }`; `Lesson = { date; change; seam; text: string; resolved: boolean }` in `src/preload/api.ts`; `LibrettoApi` gains `lessons(repoId)` and `retro(repoId)`.
- **Retro branch.** Loop `n = 2…` checking `git rev-parse --verify --quiet refs/heads/<name>` in the repo; `openWorktree({ repoId, branch, agent: 'claude', prompt: '/libretto:libretto-retro', worktree: true }, run)`.
- **Window.** `lessons` state (`LessonsState | null`), `lessonsError` (`LbError | null`), `retroBusy`, `retroError`; `LbProblem` reused for both problems.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Copy `/libretto:libretto-retro` to the clipboard | Leaves the person to open a terminal in the right folder; Atril already starts commands in a work. |
| Type the command into an existing work's agent | Which work? It would interrupt one that is busy; a retro is its own piece of work. |
| Group in the window | Main already owns parsing repo files; the pure sort is easier to prove on the node side. |
| Show every group open | 156 entries under one seam bury the queue above. |

### Risks

| Risk | What catches it |
|---|---|
| A huge ledger slows the screen | Folded groups render their entries only when opened (`details` content is still in the DOM, but plain text); noted, not paginated. |
| A heading format that drifts | Fewer than three parts land in «Sin fase» instead of vanishing (W1080). |
| `CLAUDE.md` crosses 7000 bytes at landing | `harness.test.ts`; «Last landed» keeps two entries. |

### Validation and rollback

Each criterion's test is written first and seen red. Rollback is a revert; nothing is stored.

### Complexity deliberately kept

- The branch suffix loop: two retros on one day would otherwise fail on «branch exists».

## Checklist

- [x] main: `readLessons` and `startRetro` (W1080–W1082), IPC, preload API and mock, each test red first (W1082's in-place clause seen red without `worktree: true`)
- [x] window: lessons section, empty state, Retro, problems, styles (W1083–W1087), Spanish, each test red first (the rejected-Retro retry seen red by removing its `retry`)
- [ ] the real app: a temp `ATRIL_HOME` with a temp repo and a sample `lessons.md` shows the groups (one opened) and the Retro button, not pressed; photo under the session scratchpad — seen: «Lecciones 6», groups 4→5, 6, 6→7, 8, real app in that order, 6→7 opened newest first with «resuelta» on the resolved entry
