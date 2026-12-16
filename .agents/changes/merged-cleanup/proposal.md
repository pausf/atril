# merged-cleanup

Tracker: none (Pau, 16 Dec: «When a work is merged and finished, Atril leaves its worktree and its Claude session open»)
Targets: workspaces
Durable decisions: the ones in Prior decisions below

## Ask

Verbatim, the problem:

> When a work is merged and finished, Atril leaves its worktree and its Claude session open. ~/.atril/wt/atril had 51 worktrees (29 GB, about 600 MB each), and most of them still had a `claude` process alive inside a tmux pane long after the work was merged and marked `merged: true` in ~/.atril/workspaces.json.

Brief: find why; when a work is merged, close only that work's tmux session and its processes and `git worktree remove` it without `--force`, never deleting the branch; before removing, check that HEAD is in the default branch the app already uses, `git status --porcelain` is empty, no ignored file of its own is missing from or different in the main checkout (node_modules and build output aside; `bocetos/` and `evals/reports/` are the real cases), HEAD is not detached and the session is stopped (not working, not waiting for Pau's answer). Any failing check keeps the worktree and says why on the work's row in «Terminados» as a plain sentence, the detail under «Ver detalle», with a button when one fixes it. Also: the test suite left orphaned tmux servers, one on Pau's default socket; find which test or helper can do that, make every test kill its server and add a guard that fails a run reaching the default socket, here if it stays small. Ids from W1200.

## Reading

**Root cause.** Nothing in main ever closes a merged work; it was decided that way.

- `setMerged` (`src/main/workspaces.ts:104`) is the only thing a merge does to a work: it writes `merged: true` on the record (W306 from a `merged` notice, `index.ts:575`; W307 by ancestry after a new work's fetch, `markLanded`). It stops nothing and removes nothing.
- The only code that kills a work's session and runs `git worktree remove` is `removeWorkspace` (`src/main/workspaces.ts:394`), reached only from the «Cerrar trabajo» IPC `atril:ws:remove` (`src/main/index.ts:881`) and the forget path. No timer, poll or notice calls it.
- That was a contract decision, twice: finished-means-finished made a merged work read `done` (W332) without touching its agent, and merged-moves-to-finished scoped out «No auto-removal of a merged work» (`.agents/specs/workspaces/spec.md:1149`) and rejected «Main closes a merged work into a history line by itself — stops an agent nobody asked to stop» (spec line 3735). So a merged work's agent kept running in its tmux pane and its worktree (with `node_modules`) stayed until the person pressed «Cerrar trabajo» on each one.

**The tmux leak.** `tmuxArgs()` (`src/main/tmux.ts:8`) answers `[]` (the default socket) when `ATRIL_TMUX_SOCKET` is unset. Every tmux test sets it in `beforeEach` and, in `afterEach`, kills its own server and then deletes the variable (e.g. `src/main/status.test.ts:21-25`, `reply.test.ts`, `activity.test.ts`, `history.test.ts`, which open `feat/b` in `wt/demo`). A test that times out under load leaves its `openWorktree` running; after `afterEach` deleted the variable, that call's `newSession` (`tmux.ts:72`, `new-session -d -s atril-<id> -c … sleep 86400`) reaches the person's default server: exactly the session Pau found. `ATRIL_HOME` had the same hole and was closed in W42 (`src/main/paths.ts`: under vitest a missing path env throws); the socket never got that guard. The orphaned `-L atril-test-*` servers are runs killed before `afterEach` ran (an interrupted gate, a shell timeout): nothing kills a server whose test process died.

Other facts used:

- `removeWorkspace` already refuses a dirty work, kills the session (`kill-session -t =atril-<id>`, only that session), runs `git worktree remove <path>` without `--force`, never deletes the branch, drops the record and the hook's side files and appends the history line (W95). It is reused as is.
- `defaultRef` (`workspaces.ts:76`) is the default branch the app already uses (W300): `git fetch origin` (15 s), then `origin/HEAD`, `origin/main`, `origin/master`.
- `agentState` (`src/main/status.ts:217`) answers `done` for every merged work (W332), so the session check reads it with `merged` dropped: `stopped` without a live pane, else the hook's state (`working`, `needs-you`, `done`, `paused`). A plain turn end with no question already reads `done` (W220, W580).
- `suggestCarry` (`src/main/repos.ts:209`) lists ignored files with `git ls-files -z --others --ignored --exclude-standard --directory` and skips `BUILD_DIRS` and `.DS_Store`.
- Merged works sit in «Terminados» as rows of a second `WorkspaceList` (W561); a problem there is a `Problem` (W130 family).

## Decision log

### Session 2026-12-16
- Q: lane? → A: contract lane: a sweep in main with five checks, a record field, an IPC, a row's problem and a test harness guard (assumed).
- Q: which works does the sweep touch? → A: records with `merged: true` and `mode: 'worktree'` whose folder exists (assumed). In-place works live in the person's own checkout and review sessions have no worktree; a merged work whose folder is gone keeps W133's «Quitar de la lista igualmente».
- Q: what does a passing work become? → A: exactly what «Cerrar trabajo» makes of it: `removeWorkspace` (session killed, `git worktree remove` without `--force`, branch kept, record dropped, history line appended), through the same main path as the IPC so W178 does not read it as a stop (assumed). Rejected: removing the folder but keeping the record, which would leave a row whose folder is gone.
- Q: which base does «HEAD is in the base branch» use? → A: W300's `defaultRef` of the repo, fetched once per repo per sweep; a failed fetch checks against the ref as last fetched; no default ref at all keeps the work with `ahead` (assumed). Ceiling: a squash-merged PR (GitHub squash, mr spec) is never an ancestor, so it is kept with «commits not in the main branch»; the person closes it by hand. Pau asked for this check by name.
- Q: what is «stopped»? → A: no live pane, or a live pane whose hook state (W332 dropped) is `done` or `stopped`; `working`, `needs-you` and `paused` keep the work (assumed). `needs-you` is a question, a permission or a turn end that W220/W580 did not call done; `paused` is the person's own mark (W86).
- Q: which ignored files count? → A: what `git ls-files -z --others --ignored --exclude-standard --directory` lists in the worktree, each folder walked, skipping any path with a `BUILD_DIRS` segment (node_modules, vendor, dist, build, out, target, coverage, …) and `.DS_Store`; a file counts when the main checkout has no regular file at the same path or `cmp -s` says the two differ; a link counts when the checkout has no link with the same target (assumed). Bytes are compared by `cmp`, never read into Atril (as W483's carry).
- Q: in which order, and how many reasons? → A: Pau's order: `ahead`, `dirty`, `ignored`, `detached`, `session`; the first that fails is the one kept and shown (assumed). Once fixed, «Volver a comprobar» shows the next.
- Q: if `removeWorkspace` refuses after every check passed? → A: the work is kept with `failed`, `detail` its error and its detail joined by a newline (assumed). Whether its session is already stopped depends on the step that refused, exactly as for «Cerrar trabajo»: a refusal before `killSession` (state file blocked, repo gone, the dirty re-check) leaves it running, `git worktree remove` refusing leaves it stopped. A record that vanished meanwhile (a concurrent «Cerrar trabajo») gets no mark: marks are written only onto records still there.
- Q: when does the sweep run? → A: once at launch, after a `merged` notice marks a work (W306), every 5 minutes, and for one work on «Volver a comprobar»; sweeps queue, never two at once (assumed). The 5-minute timer is what picks up a session that stops later; no status-poll hook.
- Q: where is the reason kept? → A: on the record, `kept: { why, detail }`, written by the sweep and replaced by each later sweep; the window translates `why` (assumed). Rejected: a translated sentence in the record, which would freeze the language (W48).
- Q: what does the row show? → A: under the merged row, a `Problem`: «Su carpeta sigue aquí: …» with the reason, git's words or the file list under «Ver detalle», «Abrir en Terminal» (W134, at the work's folder) for the git reasons and «Volver a comprobar» for every reason (the only button for `session`) (assumed).
- Q: how does the window learn? → A: after each sweep main sends `atril:history:changed` (W96) and the window lists its works again on that event (assumed).
- Q: (spec-reviewer) was the leak reproduced? → A: no, it is read from the code (assumed). The route holds: once `git worktree add` returns, `openWorktree` reads no `ATRIL_HOME` before `newSession` (`prepare`, `trustFolder` with `ATRIL_CLAUDE_JSON` set file-wide by `test/setup.ts`, `agentArgv`), so a test that timed out during `worktree add` and whose `afterEach` then ran creates its session on the default server before W42 can throw at `writeRecords`. Which test Pau's session came from is not known: `status`, `reply`, `activity` and `history` tests all open `feat/b` in `wt/demo`.
- Q: (spec-reviewer) a kept work whose folder later goes? → A: the sweep drops its `kept` (W1207), so the row shows W133's way out, not «Su carpeta sigue aquí» (assumed).
- Q: (spec-reviewer) which `close` do the proofs use? → A: the real `removeWorkspace` in W1200–W1205; a stub only in W1206 (the refusal). `closeWork` in `index.ts` is the IPC body lifted as is; its wiring is W1211's ceiling (assumed).
- Q: (spec-reviewer) a concurrent «Cerrar trabajo» on the same work? → A: not serialised with the sweep: whichever runs second finds the record gone («That work no longer exists») and the sweep marks nothing (assumed).
- Q: (spec-reviewer) W1207 promised eight things with two proofs? → A: split: W1207 is `sweepMerged`'s scope; W1211 is the queue (`createSweeper`, tested) and the triggers in `index.ts`, whose launch, notice and timer calls are a named ceiling seen in the real app (assumed).
- Q: (spec-reviewer) `test/**` and `vitest.config.ts` belong to no capability? → A: added to workspaces' `Governs:` (assumed).
- Q: (spec-reviewer) English keys? → A: named in W1208 beside the Spanish.
- Q: (spec-reviewer) `bocetos/novedades.html` and `fase1-nucleo.html`? → A: not updated here: the photo goes to the scratchpad by the request's own instruction, and `bocetos/` is local-only (assumed).
- Q: (work-reviewer) `removeWorkspace` wrote back the records it read before a seconds-long `git worktree remove`, so a work opened or marked meanwhile lost its record, now that a sweep reaches it unasked? → A: it re-reads before writing (W1200); seen red with a record written during the removal.
- Q: (work-reviewer) a listed ignored folder that cannot be read threw out of the sweep, so no work got its mark and later works were never checked? → A: that work is kept with `ignored` and the error, the sweep goes on (W1203); a throwing close reads as `failed` (W1206); seen red with a `chmod 000` folder.
- Q: (work-reviewer) a merged live pane with no hook state file reads `working` and is kept forever? → A: kept, on purpose (assumed): `hookState` reads no file as working, and every Atril agent runs Claude Code with Atril's hook; the person closes it with «Cerrar trabajo». Ceiling.
- Q: (work-reviewer) `pty.ts` spawns `tmux attach` through node-pty, outside the guard? → A: left (assumed): attach starts no server, and the pty tests fake node-pty; «the only place main spawns» is corrected to «main's runner».
- Q: (work-reviewer) `paused` and no session had no case? → A: added to W1205's test.
- Q: the tmux leak, here or apart? → A: here: two small pieces (assumed). (1) Under vitest main's runner (`run` in `src/main/run.ts`; node-pty's `tmux attach` in `pty.ts` is not guarded and starts no server) refuses a `tmux` call whose first argument is not `-L` (`tmux -V` aside), as `envPath` does for `ATRIL_HOME` (W42): a late call fails its test or the run instead of reaching the default server. First built in `tmuxArgs()`, it broke 14 tests that drive tmux functions through fake runners and start no process; the guard belongs where a process would start (build, 2026-12-16). (2) Test sockets carry the vitest run's pid (`atril-test-<pid>-<rand>`); a global setup kills, at the start, the servers of runs whose pid is gone, and at the end its own run's servers. Old-format sockets (`atril-test-<rand>`) are never touched.

## Outcomes

- A merged work that is safe to close goes away by itself: its agent's tmux session ends, its worktree folder is removed with git, its branch stays, and it becomes a line in «Terminados».
- A merged work that is not safe to close keeps its folder and says why on its row in «Terminados», with the detail folded and a button that helps.
- The test suite cannot reach the person's default tmux server, and a killed run's tmux servers are gone by the next run.

## Scope boundaries

**In:** `src/main/cleanup.ts` (new: checks and sweep); `src/main/workspaces.ts` (export `defaultRef`); `src/main/repos.ts` (export `BUILD_DIRS`); `src/main/index.ts` (one close path for the IPC and the sweep, the sweep's triggers, `atril:ws:cleanup`); `src/main/run.ts` (the vitest guard); `src/preload/api.ts` (`Kept`, `WorkspaceRecord.kept`, `WorkspacesApi.cleanup`); `src/preload/index.ts`; `src/preload/i18n-es.ts`; `src/renderer/App.tsx` (list again on history change); `src/renderer/components/WorkspaceList.tsx` (the kept problem); `src/renderer/mockApi.ts` (`workspaces.cleanup`); `src/main/test-helpers.ts` (`tmuxSock`); `test/global-setup.ts` (new), `vitest.config.ts`; tests `src/main/cleanup.test.ts` (new), `src/main/tmux.test.ts`, `src/renderer/history.test.ts`; `CLAUDE.md` «Last landed».

**Out:** in-place and review works; merged works whose folder is gone; deleting branches (never); `--force`; squash-merge detection; killing anything but the work's own session; the status poll; old-format orphan test servers already on the machine.

## Constraints

- Never `git worktree remove --force`, never `git branch -d/-D`; only `kill-session -t =atril-<id>` on Atril's socket.
- Texts through `t()` with Spanish in `src/preload/i18n-es.ts`; colours only as tokens; the reason is a `Problem`.
- Tests use real temp git repos, a temp `ATRIL_HOME` and their own tmux socket, never the default one.

## Prior decisions

- 2026-12-16: supersedes merged-moves-to-finished's «No auto-removal of a merged work»: a merged worktree work that passes five checks is closed by main as «Cerrar trabajo» would (assumed).
- 2026-12-16: «HEAD is in the base branch» is git ancestry against W300's default ref; squash-merged works stay with their reason (assumed).
- 2026-12-16: under vitest the real runner refuses a tmux call without its own socket (assumed).

## Task breakdown

- Tests first, red: the six cases (W1200–W1205), the failed removal (W1206), the sweep's scope and queue (W1207), the row (W1208), the guard (W1209), the reaper (W1210), the queue (W1211).
- Main: `cleanup.ts`, triggers in `index.ts`, the guard.
- Window: the row's problem, re-list on history change, Spanish.
- Real-app photo of a kept work with its reason.

## Verification criteria

- **W1200** When a sweep reaches a work whose record is `merged`, whose mode is `worktree` and whose folder exists, and every check of W1201–W1205 passes, main shall close it through `removeWorkspace`: its tmux session `atril-<id>` and that session's pane process are gone, `git worktree remove <path>` ran without `--force`, the folder is gone, `refs/heads/<branch>` still exists in the repo, its record is dropped (from the records as they are after the removal, so one written meanwhile stays) and its history line appended; other sessions on the same tmux server stay.
  Proof: src/main/cleanup.test.ts a merged clean work is removed, its session closed and its branch kept
  Proof: src/main/cleanup.test.ts a record written while a work is removed survives
- **W1201** If `git merge-base --is-ancestor HEAD <ref>` in the work's folder does not exit 0, where `<ref>` is W300's default ref of the repo (fetched once per repo per sweep), or the repo has no default ref, the sweep shall keep the work with `kept: { why: 'ahead', detail }`, `detail` holding the ref and `git log --oneline <ref>..HEAD` (at most 20 lines), one per line (with no ref: `origin/HEAD, origin/main, origin/master: none`), and leave its folder, session, branch and record otherwise as they were.
  Proof: src/main/cleanup.test.ts commits not in main keep the work with the reason
- **W1202** If `git status --porcelain` in the work's folder prints anything, the sweep shall keep it with `why: 'dirty'` and those lines (at most 20) as `detail`.
  Proof: src/main/cleanup.test.ts uncommitted changes keep the work with the reason
- **W1203** If a file listed by `git ls-files -z --others --ignored --exclude-standard --directory` in the work's folder (each listed folder walked), with no path segment in `BUILD_DIRS` and not named `.DS_Store`, has no regular file at the same path in the repo's checkout or `cmp -s` says the two differ (a link: no link with the same target there), the sweep shall keep the work with `why: 'ignored'` and those paths (at most 20) as `detail`; an ignored file under `node_modules/` or `out/`, or one identical in the checkout, keeps nothing; a listed entry that cannot be read keeps the work with `why: 'ignored'` and the error, and the sweep goes on to the next work.
  Proof: src/main/cleanup.test.ts own ignored files keep the work with the reason
  Proof: src/main/cleanup.test.ts one work that cannot be read does not stop the sweep
- **W1204** If `git symbolic-ref -q HEAD` in the work's folder does not exit 0, the sweep shall keep it with `why: 'detached'` and `HEAD <sha>` as `detail`.
  Proof: src/main/cleanup.test.ts a detached head keeps the work with the reason
- **W1205** If the work's tmux session is listed with a live pane and `agentState` of the work with `merged` dropped is `working`, `needs-you` or `paused`, the sweep shall keep it with `why: 'session'` and that state as `detail`; `done`, `stopped` or no session pass.
  Proof: src/main/cleanup.test.ts an active session keeps the work with the reason
- **W1206** The checks shall run in the order W1201, W1202, W1203, W1204, W1205 and only the first that fails is kept; when every check passed and the close answers an error or throws, the sweep shall keep the work with `why: 'failed'` and `detail` the error and its detail joined by a newline, unless its record is gone by then. Ceiling: one test with a stub close and one work failing two checks.
  Proof: src/main/cleanup.test.ts a refused removal keeps the work with git's words
- **W1207** `sweepMerged(close, only?, run)` shall look only at works with `merged: true`, mode `worktree` and an existing folder (`only` narrows them to one id), run no git and call no close when there is none, and drop `kept` from a merged work whose folder is gone.
  Proof: src/main/cleanup.test.ts the sweep leaves unmerged, in-place and missing works alone
- **W1211** `createSweeper(close, after, run)` shall answer a `sweep(only?)` whose calls run one after another, never two at once, each followed by `after()` (a failed sweep too); main shall make one with `closeWork` (the `atril:ws:remove` body: W178's closing set, the terminal detached, `flow.forget`, plans dropped, then `removeWorkspace`) and `after` sending `atril:history:changed`, and call it at launch, after a `merged` notice marks a work, every 5 minutes, and on `workspaces.cleanup(id)` (`atril:ws:cleanup`, for that id); the window lists its works again on `history.onChange`. Ceiling: the queue and the window are tested; the four triggers in `index.ts` are seen in the real app.
  Proof: src/main/cleanup.test.ts sweeps queue one after another
  Proof: src/renderer/history.test.ts a pushed history change lists the works again
- **W1208** While a merged work's record has `kept`, its row in «Terminados» shall show a `Problem` under its card with the sentence for its `why` (English key → Spanish) — `ahead` «Its folder stays: it has commits that are not in the main branch.» → «Su carpeta sigue aquí: tiene commits que no están en la rama principal.», `dirty` «Its folder stays: it has uncommitted changes.» → «Su carpeta sigue aquí: tiene cambios sin commit.», `ignored` «Its folder stays: it has ignored files your copy does not have the same.» → «Su carpeta sigue aquí: tiene archivos ignorados que tu copia no tiene igual.», `detached` «Its folder stays: it is on no branch (detached HEAD).» → «Su carpeta sigue aquí: no está en ninguna rama (HEAD suelto).», `session` «Its folder stays: its agent is still working or waiting for your answer.» → «Su carpeta sigue aquí: su agente sigue trabajando o espera tu respuesta.», `failed` «Its folder stays: git could not remove it.» → «Su carpeta sigue aquí: git no ha podido quitarla.» — `detail` under «Ver detalle», «Abrir en Terminal» (W134 at the work's folder) for every `why` but `session`, and «Volver a comprobar», which calls `workspaces.cleanup(id)` and is disabled until it answers; a work without `kept`, or not merged, shows none.
  Proof: src/renderer/history.test.ts a kept merged work says why with its detail and buttons
- **W1209** Under vitest, main's real runner shall reject a `tmux` call whose first argument is not `-L` (except `tmux -V`) before any process starts, so a tmux function called while `ATRIL_TMUX_SOCKET` is unset fails its test or the run instead of reaching the default server; a fake runner is never stopped.
  Proof: src/main/tmux.test.ts without its own socket a tmux call throws and starts nothing
- **W1210** `tmuxSock()` shall name sockets `atril-test-<pid>-<rand>` with the vitest run's pid (`ATRIL_TEST_RUN`, set by `test/global-setup.ts` before the workers start; the worker's own pid without it); `reapTestServers(own?)` in `src/main/test-helpers.ts` does the reaping; the run's global setup shall, before the tests, kill the server of every socket in tmux's folder named `atril-test-<pid>-…` whose pid is not a live process, and after them the servers of its own pid; a socket of a live run or of the old `atril-test-<rand>` form is never touched.
  Proof: src/main/tmux.test.ts the reaper kills dead runs' test servers and nothing else

## Approach

### Summary

`src/main/cleanup.ts` exports `keepReason(ws, checkout, ref, run)` (the five checks, first failing as `Kept`, or `null`) and `sweepMerged(close, only, run)`, which lists the merged worktree works, resolves each repo's `defaultRef` once, and either closes the work with `close` or writes its `kept` mark (re-reading the records first, as `setMerged`). `index.ts` lifts the `atril:ws:remove` body into `closeWork(id)` and serialises `sweep(only?)` on a promise chain; the triggers call it. The window renders the mark in `WorkspaceList` for merged rows. `test/global-setup.ts` does the reaping; `run` gains the vitest guard.

### The approach

- **Session check** reads `agentState({ ...ws, merged: undefined })`: one reader, the same one the app shows, no new state logic.
- **Ignored walk** uses `readdir(dir, { recursive: true, withFileTypes: true })` per listed folder, filtered by segments; `cmp -s` only for regular files of equal size (`lstat`), different sizes count at once.
- **Kept mark** is rewritten by each sweep, dropped by a sweep that finds the folder gone, and goes with the record.
- **Reaper** lists `${TMUX_TMPDIR ?? '/tmp'}/tmux-<uid>/`, matches `^atril-test-(\d+)-`, checks `process.kill(pid, 0)`, and runs `tmux -L <name> kill-server`; the pid reaches the workers through `ATRIL_TEST_RUN`, set in the global setup.

### The alternatives it beat

| Considered | Why it lost |
|---|---|
| Close merged works from the 1-s status poll | Five git calls per merged work per second; the timer and the triggers are enough. |
| Keep the record and only remove the folder | A row whose folder is gone; W133's «forget» would be the next thing the person sees. |
| Show every failing reason at once | One sentence reads plainly; the next appears after «Volver a comprobar». |
| Fix the leak by never deleting `ATRIL_TMUX_SOCKET` in `afterEach` | A late call would then reach the next test's server, or none; the throw is what W42 chose for `ATRIL_HOME`. |

### Risks

- First launch after landing closes every merged work on Pau's Mac that passes the checks, at once (the 51 worktrees): intended, and each goes through «Cerrar trabajo»'s own refusals.
- `git fetch` per repo per sweep: 15 s timeout each, at most every 5 minutes, only when a merged worktree work exists.

## Checklist

- [x] 1. Tests first, seen red: `src/main/cleanup.test.ts` (W1200–W1207, W1211), `src/renderer/history.test.ts` (W1207, W1208), `src/main/tmux.test.ts` (W1209, W1210).
- [x] 2. `src/main/cleanup.ts`, exports in `workspaces.ts`/`repos.ts`, `Kept` in `api.ts`.
- [x] 3. `createSweeper`; `index.ts`: `closeWork`, triggers, `atril:ws:cleanup`; preload and mock.
- [x] 4. Window: kept `Problem` in `WorkspaceList`, re-list in `App`, Spanish entries.
- [x] 5. Guard in `run`, `tmuxSock` with the run pid, `test/global-setup.ts`, `vitest.config.ts`.
- [x] 6. Gates; real-app photo of a kept work; cold work-reviewer; lessons; land with CLAUDE.md «Last landed».
